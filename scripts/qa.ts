/**
 * Headless QA for the Babel Image Library.
 *
 *   npx vite preview --port 4173 &   (serves ./dist)
 *   npx tsx scripts/qa.ts
 *
 * Checks behaviour (routing, stepping, random, slideshow, bookmarks, upload
 * search, the Babel universe, the embed view), captures the review screenshots
 * into .impeccable/review/, and fails on any console error, page error or
 * failed request.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import puppeteer, { type ElementHandle, type Page } from 'puppeteer-core';
import { encodePng } from '../cli/png.ts';

const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = process.env.BABEL_URL ?? 'http://localhost:4173';
const REVIEW = '.impeccable/review';

mkdirSync(REVIEW, { recursive: true });
mkdirSync('qa', { recursive: true });

/** a deliberately non-square upload, so stretch and cover must differ */
function writeWideSample(): void {
  const width = 240;
  const height = 90;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      const band = Math.floor(x / 30) % 2 === Math.floor(y / 22) % 2;
      rgba[o] = band ? 24 + Math.round((x / width) * 190) : 230;
      rgba[o + 1] = band ? 90 : Math.round((y / height) * 150);
      rgba[o + 2] = band ? 190 : 40;
      rgba[o + 3] = 255;
    }
  }
  writeFileSync('qa/sample-wide.png', encodePng(rgba, width, height));
}
writeWideSample();
writeFileSync('qa/not-an-image.bin', 'this is definitely not an image');
writeFileSync(
  'qa/sample-vector.svg',
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90"><rect width="160" height="90" fill="#c9a35c"/><circle cx="80" cy="45" r="28" fill="#060910"/></svg>',
);

let failures = 0;
let checks = 0;
const started = Date.now();

function check(condition: boolean, label: string, detail?: unknown): void {
  checks++;
  if (condition) {
    console.log(`  ok   ${label}`);
  } else {
    failures++;
    console.error(`  FAIL ${label}${detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`);
  }
}

function section(title: string): void {
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  console.log(`\n[${seconds}s] ${title}`);
}

async function guard(label: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
  } catch (error) {
    checks++;
    failures++;
    console.error(`  FAIL ${label} — ${error instanceof Error ? error.message.split('\n')[0] : String(error)}`);
  }
}

async function hashOf(page: Page): Promise<string> {
  return page.evaluate(() => window.location.hash);
}

async function waitForHashChange(page: Page, from: string, timeout = 8000): Promise<string> {
  await page.waitForFunction((previous) => window.location.hash !== previous, { timeout }, from);
  return hashOf(page);
}

async function clickByText(page: Page, text: string): Promise<void> {
  const clicked = await page.evaluate((needle) => {
    const button = [...document.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes(needle));
    if (!button) return false;
    button.click();
    return true;
  }, text);
  if (!clicked) throw new Error(`no button containing “${text}”`);
}

async function run(): Promise<void> {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    protocolTimeout: 30_000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'],
  });

  const page = await browser.newPage();
  page.setDefaultTimeout(12_000);
  page.setDefaultNavigationTimeout(20_000);
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('requestfailed', (request) => failedRequests.push(`${request.url()} ${request.failure()?.errorText ?? ''}`));

  let api: Record<string, any> | null = null;

  // ---------------------------------------------------------------- landing
  section('Landing / explorer');
  await guard('landing', async () => {
    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /^#\/u\/lumen\/[0-9a-f]{4608}$/.test(window.location.hash), { timeout: 12_000 });
    check(true, 'home redirects to a canonical lumen address');

    const canvasInfo = await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      if (!canvas) return null;
      const context = canvas.getContext('2d');
      if (!context) return null;
      const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const colors = new Set<number>();
      for (let i = 0; i < data.length; i += 4) colors.add((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
      return { width: canvas.width, height: canvas.height, colors: colors.size };
    });
    check(canvasInfo?.width === 48 && canvasInfo?.height === 48, 'plate renders at 48×48', canvasInfo);
    check((canvasInfo?.colors ?? 0) > 24, 'plate has real image content', canvasInfo);

    api = await page.evaluate(() => {
      const babel = (window as unknown as { babel: any }).babel;
      if (!babel) return null;
      const universe = babel.getUniverse('lumen');
      const address = babel.randomAddress('lumen');
      const first = babel.render('lumen', address);
      const second = babel.render('lumen', address);
      let identical = true;
      for (let i = 0; i < first.data.length; i++) {
        if (first.data[i] !== second.data[i]) {
          identical = false;
          break;
        }
      }
      return {
        version: babel.version,
        universeCount: babel.universes.length,
        width: first.width,
        height: first.height,
        pixels: first.data.length,
        identical,
        addressLength: address.length,
        roundTrip: babel.step('lumen', babel.step('lumen', address, 1), -1) === address,
        universe,
      };
    });
    check(!!api, 'window.babel exists');
    check(api?.universeCount === 6, 'engine exposes six universes', api?.universeCount);
    check(api?.pixels === 48 * 48 * 4, 'render() returns a full RGBA buffer', api?.pixels);
    check(api?.identical === true, 'render() is deterministic');
    check(api?.roundTrip === true, 'step(+1) then step(-1) is the identity');
    check(api?.addressLength === 4608, 'lumen addresses are 4608 hex chars', api?.addressLength);

    const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    check(noOverflow, 'no horizontal overflow at 1440px');
    await page.screenshot({ path: `${REVIEW}/desktop.png` });
  });

  // ------------------------------------------------------------- navigation
  section('Stepping, random, slideshow, bookmarks');
  await guard('stepping', async () => {
    const before = await hashOf(page);
    await page.click('button[aria-label*="Bảng sau"]');
    const afterNext = await waitForHashChange(page, before);
    check(afterNext !== before, 'next button changes the address');
    await page.click('button[aria-label*="Bảng trước"]');
    const afterPrev = await waitForHashChange(page, afterNext);
    check(afterPrev === before, 'previous button returns to the exact address', { before, afterPrev });

    const beforeKeyboard = await hashOf(page);
    await page.keyboard.press('ArrowRight');
    const afterKeyboard = await waitForHashChange(page, beforeKeyboard);
    check(afterKeyboard !== beforeKeyboard, 'ArrowRight steps forward');
    await page.keyboard.press('ArrowLeft');
    await waitForHashChange(page, afterKeyboard);
  });

  await guard('keyboard space', async () => {
    const beforeSpace = await hashOf(page);
    await page.evaluate(() => {
      const button = [...document.querySelectorAll('button')].find((b) => (b.textContent ?? '').includes('Ngẫu nhiên'));
      (button as HTMLButtonElement | undefined)?.focus();
    });
    await page.keyboard.press(' ');
    const afterSpace = await waitForHashChange(page, beforeSpace);
    const slideshowRunning = await page.evaluate(() =>
      [...document.querySelectorAll('button')].some((b) => (b.textContent ?? '').trim() === 'Dừng'),
    );
    check(
      afterSpace !== beforeSpace && !slideshowRunning,
      'Space activates the focused control instead of the slideshow',
      { changed: afterSpace !== beforeSpace, slideshowRunning },
    );
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  });

  await guard('random + slideshow', async () => {
    const beforeRandom = await hashOf(page);
    await clickByText(page, 'Ngẫu nhiên');
    const afterRandom = await waitForHashChange(page, beforeRandom);
    check(afterRandom !== beforeRandom, 'random button jumps to a new address');

    const beforeShow = await hashOf(page);
    await clickByText(page, 'Chạy');
    await page.waitForFunction((previous) => window.location.hash !== previous, { timeout: 12_000 }, beforeShow);
    const playingHash = await hashOf(page);
    check(playingHash !== beforeShow, 'slideshow advances the location');
    await clickByText(page, 'Dừng');
  });

  await guard('bookmarks + history', async () => {
    await clickByText(page, 'Đánh dấu');
    const bookmarks = await page.evaluate(() => {
      const raw = window.localStorage.getItem('babel:v1:bookmarks');
      return raw ? (JSON.parse(raw) as { address: string; thumb: string }[]) : [];
    });
    check(bookmarks.length === 1 && bookmarks[0].thumb.startsWith('data:image/png'), 'bookmark is stored with a thumbnail');

    const history = await page.evaluate(() => {
      const raw = window.localStorage.getItem('babel:v1:history');
      return raw ? (JSON.parse(raw) as unknown[]) : [];
    });
    check(history.length >= 2, 'history remembers the visited plates', history.length);
    await new Promise((resolve) => setTimeout(resolve, 3400)); // let the bookmark toast expire
  });

  await guard('address jump', async () => {
    const currentHash = await hashOf(page);
    const currentAddress = currentHash.split('/').at(-1) ?? '';
    const pasted = `  ${currentAddress.toUpperCase().replace(/(.{64})/g, '$1 ')}  `;
    await page.evaluate((value) => {
      const textarea = document.querySelector<HTMLTextAreaElement>('#jump-input');
      if (!textarea) return;
      const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      setter?.call(textarea, value);
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    }, pasted);
    await new Promise((resolve) => setTimeout(resolve, 200));
    await page.evaluate(() => {
      document.querySelector<HTMLFormElement>('form.jump')?.requestSubmit();
    });
    await new Promise((resolve) => setTimeout(resolve, 500));
    const errorText = await page.evaluate(() => document.querySelector('.jump__error')?.textContent ?? null);
    check(errorText === null, 'pasted address with spaces and upper case is accepted', errorText);
  });

  // ---------------------------------------------------------------- search
  section('Upload search');
  await guard('upload search', async () => {
    await page.goto(`${BASE}/#/search`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.dropzone');
    const input = await page.$('input[type=file]');
    check(!!input, 'file input exists');
    await page.focus('input[type=file]');
    const focusRing = await page.evaluate(() => {
      const dropzone = document.querySelector('.dropzone');
      return dropzone ? getComputedStyle(dropzone).outlineWidth : null;
    });
    check(focusRing === '2px', 'upload dropzone shows a keyboard focus ring', focusRing);
    await input!.uploadFile('qa/sample-wide.png');
    await page.waitForSelector('.result__title', { timeout: 20_000 });
    const searchResult = await page.evaluate(() => {
      const hex = document.querySelector('.result__hex')?.textContent ?? '';
      const stats = [...document.querySelectorAll('.result__stats dd')].map((node) => node.textContent);
      const images = document.querySelectorAll('.duo img, .duo canvas').length;
      return { length: hex.length, hex, stats, images };
    });
    check(searchResult.length === 4608, 'search returns a lumen address', searchResult.length);
    check(searchResult.images >= 2, 'source and quantised plates are shown', searchResult.images);
    check(searchResult.stats.length === 4, 'search reports four measurements', searchResult.stats);

    const workerInfo = await page.evaluate(
      () => (window as unknown as { babel?: { lastUploadSearch?: { viaWorker: boolean; milliseconds: number } } }).babel?.lastUploadSearch ?? null,
    );
    check(workerInfo?.viaWorker === true, 'upload search runs in a worker', workerInfo);

    await page.evaluate(() => {
      const probe = document.createElement('input');
      probe.type = 'file';
      probe.id = 'qa-thread-input';
      document.body.appendChild(probe);
    });
    const probeInput = (await page.$('#qa-thread-input')) as ElementHandle<HTMLInputElement> | null;
    await probeInput!.uploadFile('qa/sample-wide.png');
    const parity = await page.evaluate(async () => {
      const input = document.querySelector<HTMLInputElement>('#qa-thread-input');
      const file = input?.files?.[0];
      if (!file) return { equal: false, mainAddress: '', uiAddress: 'missing file' };
      const bitmap = await createImageBitmap(file);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d');
      if (!context) return { equal: false, mainAddress: '', uiAddress: 'no canvas' };
      context.drawImage(bitmap, 0, 0);
      const data = context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      const mainAddress = (window as unknown as { babel: any }).babel.locationOfRgba('lumen', data, bitmap.width, bitmap.height, 'stretch').address;
      const uiAddress = document.querySelector('.result__hex')?.textContent ?? '';
      input?.remove();
      return { equal: mainAddress === uiAddress, mainAddress, uiAddress };
    });
    check(parity.equal, 'worker and main-thread paths agree on the address', parity);

    const firstAddress = searchResult.hex;
    await clickByText(page, 'Phủ kín');
    await page.waitForFunction(
      (previous) => {
        const hex = document.querySelector('.result__hex')?.textContent ?? '';
        return hex.length > 0 && hex !== previous;
      },
      { timeout: 20_000 },
      firstAddress,
    );
    check(true, 'switching fit mode recomputes the location');

    await page.evaluate(() => document.querySelector('.result')?.scrollIntoView({ block: 'start' }));
    await new Promise((resolve) => setTimeout(resolve, 250));
    await page.screenshot({ path: `${REVIEW}/desktop-search.png` });

    const addressBeforeOpen = await page.evaluate(() => document.querySelector('.result__hex')?.textContent ?? '');
    await clickByText(page, 'Mở bảng này');
    await page.waitForFunction((previous) => window.location.hash.includes(previous), { timeout: 10_000 }, addressBeforeOpen);
    check(true, 'opening the found location navigates to the viewer');

    const selfSearch = await page.evaluate(async () => {
      const babel = (window as unknown as { babel: any }).babel;
      const address = babel.randomAddress('atlas');
      const rendered = babel.render('atlas', address);
      return babel.locationOfRgba('atlas', rendered.data, rendered.width, rendered.height, 'stretch').address === address;
    });
    check(selfSearch === true, 'a rendered plate finds its own exact address (atlas)');
  });

  await guard('search helpers', async () => {
    await page.goto(`${BASE}/#/search`, { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.dropzone');
    await clickByText(page, 'Tìm vị trí một bảng mẫu');
    await page.waitForSelector('.result__title', { timeout: 20000 });
    const sampleLength = await page.evaluate(() => (document.querySelector('.result__hex')?.textContent ?? '').length);
    check(sampleLength === 4608, 'sample button generates a plate and locates it', sampleLength);

    await page.goto(`${BASE}/#/search`, { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.dropzone');
    const vectorInput = (await page.$('input[type=file]')) as ElementHandle<HTMLInputElement> | null;
    await vectorInput!.uploadFile('qa/sample-vector.svg');
    await page.waitForSelector('.result__title', { timeout: 20000 });
    const vectorLength = await page.evaluate(() => (document.querySelector('.result__hex')?.textContent ?? '').length);
    check(vectorLength === 4608, 'SVG uploads decode through the image fallback', vectorLength);

    const badInput = (await page.$('input[type=file]')) as ElementHandle<HTMLInputElement> | null;
    await badInput!.uploadFile('qa/not-an-image.bin');
    await page.waitForSelector('.form-error', { timeout: 15000 });
    const badState = await page.evaluate(() => ({
      error: document.querySelector('.form-error')?.textContent ?? '',
      toast: document.querySelector('.toast')?.textContent ?? '',
      result: !!document.querySelector('.result__title'),
    }));
    check(
      badState.error.includes('not-an-image.bin') &&
        (badState.error.includes('Không đọc được') || badState.error.includes('không phải ảnh')) &&
        badState.error.includes('PNG'),
      'unreadable upload names the file and explains what to try',
      badState,
    );
    check(badState.toast.length > 0, 'unreadable upload also raises a toast', badState.toast);
    check(!badState.result, 'unreadable upload replaces the previous result');
  });

  await guard('search options during a pending upload', async () => {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.dropzone');
    await page.evaluate(() => {
      const postMessage = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (message: unknown) {
        window.setTimeout(() => postMessage.call(this, message), 500);
      };
    });
    const input = (await page.$('input[type=file]')) as ElementHandle<HTMLInputElement>;
    await input.uploadFile('qa/sample-wide.png');
    await page.waitForSelector('.dropzone[aria-busy="true"]');
    await page.select('.field__select', 'silver');
    await clickByText(page, 'Vừa khung');
    await page.waitForSelector('.result__title');
    const activeSearch = await page.evaluate(() => {
      const babel = (window as unknown as { babel: any }).babel;
      return {
        result: babel.lastUploadSearch,
        length: document.querySelector('.result__hex')?.textContent?.length,
        busy: document.querySelector('.dropzone')?.getAttribute('aria-busy'),
      };
    });
    check(
      activeSearch.result?.universe === 'silver' && activeSearch.result.mode === 'contain' &&
        activeSearch.length === 2304 && activeSearch.busy === 'false',
      'the result follows shelf and fit changes made before the first search finishes',
      activeSearch,
    );

    await input.uploadFile('qa/sample-wide.png');
    await page.waitForSelector('.dropzone[aria-busy="true"]');
    await input.uploadFile('qa/not-an-image.bin');
    await page.waitForSelector('.form-error');
    const replacement = await page.evaluate(() => ({
      error: document.querySelector('.form-error')?.textContent,
      result: document.querySelector('.result__hex')?.textContent,
      busy: document.querySelector('.dropzone')?.getAttribute('aria-busy'),
    }));
    check(
      replacement.error?.includes('not-an-image.bin') === true && !replacement.result && replacement.busy === 'false',
      'a newer unreadable upload supersedes an earlier pending upload',
    );
  });

  await guard('drop and search an upscaled PNG without a MIME type', async () => {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.dropzone');
    const expected = await page.evaluate(async () => {
      const babel = (window as unknown as { babel: any }).babel;
      const address = '00ff'.repeat(1152);
      const blob = await (await fetch(babel.toDataURL('lumen', address, 5))).blob();
      const transfer = new DataTransfer();
      transfer.items.add(new File([blob], 'upscaled.dat'));
      Object.defineProperty(window, 'Worker', { value: undefined, configurable: true });
      document.querySelector('.dropzone')?.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }));
      return address;
    });
    await page.waitForFunction(() => (document.querySelector<HTMLImageElement>('.duo__image')?.naturalWidth ?? 0) > 0);
    const actual = await page.evaluate(() => ({
      address: document.querySelector('.result__hex')?.textContent,
      viaWorker: (window as unknown as { babel: any }).babel.lastUploadSearch?.viaWorker,
    }));
    check(actual.address === expected && actual.viaWorker === false, 'dropped 5× PNG returns its original address without Worker support');
  });

  // ----------------------------------------------------------------- pages
  section('Shelves and about');
  await guard('shelves page', async () => {
    await page.goto(`${BASE}/#/universes`, { waitUntil: 'domcontentloaded' });
    const shelfRows = await page.evaluate(() => document.querySelectorAll('.shelf-row').length);
    check(shelfRows === 6, 'universes page lists six shelves', shelfRows);
    await page.screenshot({ path: `${REVIEW}/universes.png` });
  });

  await guard('about page', async () => {
    await page.goto(`${BASE}/#/about`, { waitUntil: 'domcontentloaded' });
    const aboutText = await page.evaluate(() => document.body.innerText);
    check(aboutText.includes('Một địa chỉ, một bức ảnh'), 'about page explains the bijection');
    check(aboutText.includes('iframe'), 'about page documents the embed');
    const externalFonts = await page.evaluate(() =>
      [...document.querySelectorAll('link[rel="stylesheet"], script[src]')].some((node) => {
        const url = (node as HTMLLinkElement).href ?? (node as HTMLScriptElement).src;
        return /^https?:/.test(url) && !url.startsWith(window.location.origin);
      }),
    );
    check(!externalFonts, 'no external stylesheet or script is requested');
    await page.screenshot({ path: `${REVIEW}/about.png`, fullPage: true });
  });

  // ----------------------------------------------------------------- babel
  section('Babel universe (640×416, 798 720 hex)');
  await guard('babel universe', async () => {
    await page.goto(`${BASE}/#/u/babel/random`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () =>
        document.querySelector('canvas')?.width === 640 &&
        /^#\/u\/babel\/[0-9a-f]{798720}$/.test(window.location.hash),
      { timeout: 30_000 },
    );
    check(true, 'babel renders and produces a canonical 798 720-char address');
    const babelOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    check(babelOverflow, 'babel page does not overflow horizontally');
    await page.screenshot({ path: `${REVIEW}/babel.png` });
  });

  await guard('shelf switching', async () => {
    await page.goto(`${BASE}/#/u/lumen/random`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /^#\/u\/lumen\/[0-9a-f]{4608}$/.test(window.location.hash), { timeout: 15000 });
    const ledgerRows = await page.evaluate(() => document.querySelectorAll('.ledger__row').length);
    check(ledgerRows === 5, 'address ledger shows the five Borges segments', ledgerRows);

    await page.evaluate(() => {
      const button = [...document.querySelectorAll<HTMLButtonElement>('.shelf')].find((b) =>
        (b.textContent ?? '').includes('Noir'),
      );
      button?.click();
    });
    await page.waitForFunction(
      () => /^#\/u\/noir\/[0-9a-f]{1024}$/.test(window.location.hash) && document.querySelector('canvas')?.width === 64,
      { timeout: 20000 },
    );
    check(
      await page.evaluate(() => !document.body.innerText.includes('Một bảng bị lỗi')),
      'switching shelf from the explorer does not crash',
    );

    const babelAddress = await page.evaluate(() => (window as unknown as { babel: any }).babel.randomAddress('babel'));
    await page.goto(`${BASE}/#/u/babel/${babelAddress}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('canvas')?.width === 640, { timeout: 20000 });
    check(
      await page.evaluate(() => !document.body.innerText.includes('Một bảng bị lỗi')),
      'navigating to another shelf while mounted does not crash',
    );

    const beforeStep = await page.evaluate(() => window.location.hash.slice(-32));
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction((previous) => window.location.hash.slice(-32) !== previous, { timeout: 20000 }, beforeStep);
    check(true, 'the babel shelf steps with the keyboard');
  });

  // ----------------------------------------------------------------- embed
  section('Embed');
  await guard('embed', async () => {
    const embedAddress = await page.evaluate(() => {
      const babel = (window as unknown as { babel: any }).babel;
      return babel.randomAddress('lumen');
    });
    await page.goto(`${BASE}/#/embed/lumen/${embedAddress}`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('canvas');
    const embedInfo = await page.evaluate(() => ({
      header: !!document.querySelector('.masthead'),
      canvas: document.querySelector('canvas')?.width,
      link: document.querySelector('.embed__link')?.getAttribute('href') ?? '',
    }));
    check(!embedInfo.header, 'embed hides the masthead');
    check(embedInfo.canvas === 48, 'embed renders the plate');
    check(embedInfo.link.includes(embedAddress), 'embed links back to the full viewer');
    await page.screenshot({ path: `${REVIEW}/embed.png` });

    await page.goto(`${BASE}/#/embed/lumen/random`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => /^#\/embed\/lumen\/[0-9a-f]{4608}$/.test(window.location.hash), { timeout: 20000 });
    const embedRandom = await page.evaluate(() => ({
      header: !!document.querySelector('.masthead'),
      canvas: document.querySelector('canvas')?.width,
    }));
    check(!embedRandom.header && embedRandom.canvas === 48, 'embed/random stays inside the embed', embedRandom);
  });

  // ----------------------------------------------------------------- mobile
  section('Mobile');
  await guard('mobile', async () => {
    const mobile = await browser.newPage();
    await mobile.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    mobile.setDefaultTimeout(12_000);
    await mobile.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
    await mobile.waitForFunction(() => /^#\/u\/lumen\/[0-9a-f]{4608}$/.test(window.location.hash), { timeout: 15_000 });
    const mobileOverflow = await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    check(mobileOverflow, 'no horizontal overflow at 390px');
    const mobileActions = await mobile.evaluate(() =>
      [...document.querySelectorAll('.stage-head__actions button')].filter((button) => {
        const rect = button.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      }).length,
    );
    check(mobileActions === 2, 'share actions stay reachable on mobile', mobileActions);
    await mobile.screenshot({ path: `${REVIEW}/mobile-explorer.png` });
    await mobile.goto(`${BASE}/#/search`, { waitUntil: 'domcontentloaded' });
    await mobile.screenshot({ path: `${REVIEW}/mobile-search.png` });
  });

  // ----------------------------------------------------------------- errors
  section('Console hygiene');
  check(consoleErrors.length === 0, 'no console errors', consoleErrors.slice(0, 5));
  check(pageErrors.length === 0, 'no uncaught page errors', pageErrors.slice(0, 5));
  check(failedRequests.length === 0, 'no failed requests', failedRequests.slice(0, 5));

  await browser.close();

  console.log(`\n${checks - failures}/${checks} checks passed in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  if (failures > 0) process.exitCode = 1;
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
