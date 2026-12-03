/**
 * Babel CLI — the library without a browser.
 *
 *   npm run cli -- info
 *   npm run cli -- random --universe noir --out out.png
 *   npm run cli -- render --universe lumen --address <hex> --out out.png [--scale 6]
 *   npm run cli -- search --universe atlas --input photo.png [--mode cover] [--out quantized.png]
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { encodePng, decodePng } from './png.ts';
import {
  UNIVERSES,
  getUniverse,
  describeUniverse,
} from '../src/core/palette.ts';
import type { Universe } from '../src/core/types.ts';
import {
  addressToDigits,
  digitsToAddress,
  normalizeAddress,
  randomDigits,
  shortenAddress,
} from '../src/core/address.ts';
import { digitsToRgba, rgbaToDigits } from '../src/core/mapper.ts';
import { fitImage, type FitMode } from '../src/core/decode.ts';

const HELP = `Babel Image Library — CLI

Usage:
  babel info
  babel random  --universe <id> [--out <file.png>] [--scale <n>]
  babel render  --address <hex> [--universe <id>] [--out <file.png>] [--scale <n>]
  babel search  --input <file.png> [--universe <id>] [--mode stretch|cover|contain]
                [--out <quantized.png>]

Options:
  --universe <id>   ${UNIVERSES.map((u) => u.id).join(' | ')} (default: lumen)
  --address <hex>   canonical hex address, length depends on the universe
  --input <file>    a PNG file whose exact location is wanted
  --out <file>      write a PNG
  --scale <n>       nearest-neighbour upscale factor for the written PNG (default 1)
  --json            machine readable output
  --help            this text
`;

interface Args {
  command: string;
  universe: Universe;
  address?: string;
  input?: string;
  out?: string;
  mode: FitMode;
  scale: number;
  json: boolean;
}

function parseArgs(argv: string[]): Args {
  const command = argv[0] ?? 'help';
  const flags = new Map<string, string>();
  for (let i = 1; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) throw new Error(`Tham số không hợp lệ: ${arg}`);
    const key = arg.slice(2);
    if (key === 'json') {
      flags.set(key, 'true');
      continue;
    }
    if (!['universe', 'address', 'input', 'out', 'mode', 'scale'].includes(key)) {
      throw new Error(`Tuỳ chọn không hợp lệ: --${key}`);
    }
    const value = argv[++i];
    if (value === undefined || value.startsWith('--')) throw new Error(`Thiếu giá trị cho --${key}`);
    flags.set(key, value);
  }
  const universe = getUniverse(flags.get('universe') ?? 'lumen');
  if (!universe) {
    throw new Error(`Universe không tồn tại: ${flags.get('universe')}. Chọn: ${UNIVERSES.map((u) => u.id).join(', ')}`);
  }
  const modeFlag = flags.get('mode') ?? 'stretch';
  if (modeFlag !== 'stretch' && modeFlag !== 'cover' && modeFlag !== 'contain') {
    throw new Error(`--mode phải là stretch, cover hoặc contain (nhận ${modeFlag}).`);
  }
  const scale = Number(flags.get('scale') ?? '1');
  if (!Number.isSafeInteger(scale) || scale < 1) throw new Error('--scale phải là số nguyên an toàn >= 1.');
  return {
    command,
    universe,
    address: flags.get('address'),
    input: flags.get('input'),
    out: flags.get('out'),
    mode: modeFlag,
    scale,
    json: flags.get('json') === 'true' || (!process.stdout.isTTY && command !== 'help'),
  };
}

function nearestUpscale(rgba: Uint8ClampedArray, width: number, height: number, scale: number) {
  if (scale === 1) return { rgba, width, height };
  const w = width * scale;
  const h = height * scale;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const sy = (y / scale) | 0;
    for (let x = 0; x < w; x++) {
      const sx = (x / scale) | 0;
      const s = (sy * width + sx) * 4;
      const d = (y * w + x) * 4;
      out[d] = rgba[s];
      out[d + 1] = rgba[s + 1];
      out[d + 2] = rgba[s + 2];
      out[d + 3] = rgba[s + 3];
    }
  }
  return { rgba: out, width: w, height: h };
}

function writePng(path: string, rgba: Uint8ClampedArray, width: number, height: number, scale: number): void {
  const up = nearestUpscale(rgba, width, height, scale);
  writeFileSync(path, encodePng(up.rgba, up.width, up.height));
}

function report(payload: Record<string, unknown>, json: boolean, human: string): void {
  if (json) {
    process.stdout.write(`${JSON.stringify(payload)}\n`);
  } else {
    process.stdout.write(`${human}\n`);
  }
}

function run(): void {
  const argv = process.argv.slice(2);
  if (argv.includes('--help')) {
    process.stdout.write(HELP);
    return;
  }
  const args = parseArgs(argv);
  const { universe: u } = args;

  switch (args.command) {
    case 'help':
      process.stdout.write(HELP);
      return;

    case 'info':
      report(
        {
          engine: 'babel-image-library',
          universes: UNIVERSES.map((x) => ({
            id: x.id,
            name: x.name,
            width: x.width,
            height: x.height,
            paletteSize: x.paletteSize,
            bitsPerPixel: x.bitsPerPixel,
            addressLength: x.addressLength,
            imagesLog10: x.magnitudeLog10,
          })),
        },
        args.json,
        UNIVERSES.map(
          (x) =>
            `${x.id.padEnd(7)} ${String(x.width).padStart(3)}×${String(x.height).padEnd(3)}  ${String(x.paletteSize).padStart(4)} màu  ` +
            `${String(x.addressLength).padStart(7)} hex  ~10^${x.magnitudeLog10.toFixed(0)} ảnh  ${describeUniverse(x)}`,
        ).join('\n'),
      );
      return;

    case 'random': {
      const digits = randomDigits(u);
      const address = digitsToAddress(u, digits);
      if (args.out) writePng(args.out, digitsToRgba(u, digits), u.width, u.height, args.scale);
      report(
        { universe: u.id, address, addressLength: u.addressLength, file: args.out ?? null },
        args.json,
        `${u.name}: ${address}${args.out ? `\n→ ${args.out}` : ''}`,
      );
      return;
    }

    case 'render': {
      if (!args.address) throw new Error('Thiếu --address (hoặc dùng lệnh random).');
      const address = normalizeAddress(u, args.address);
      const digits = addressToDigits(u, address);
      if (args.out) writePng(args.out, digitsToRgba(u, digits), u.width, u.height, args.scale);
      report(
        { universe: u.id, address, addressLength: u.addressLength, file: args.out ?? null },
        args.json,
        `${u.name} @ ${shortenAddress(address)}${args.out ? `\n→ ${args.out}` : ''}`,
      );
      return;
    }

    case 'search': {
      if (!args.input) throw new Error('Thiếu --input <file.png>.');
      const png = decodePng(new Uint8Array(readFileSync(args.input)));
      const fit = fitImage({ width: png.width, height: png.height, data: png.data }, u.width, u.height, args.mode);
      const digits = rgbaToDigits(u, fit.data);
      const address = digitsToAddress(u, digits);
      if (args.out) writePng(args.out, digitsToRgba(u, digits), u.width, u.height, args.scale);
      report(
        {
          universe: u.id,
          address,
          addressLength: u.addressLength,
          input: { width: png.width, height: png.height },
          crop: fit.crop,
          mode: args.mode,
          file: args.out ?? null,
        },
        args.json,
        `Tìm thấy vị trí chính xác trong ${u.name}:\n${address}${args.out ? `\n→ ${args.out}` : ''}`,
      );
      return;
    }

    default:
      throw new Error(`Lệnh không tồn tại: ${args.command}\n\n${HELP}`);
  }
}

try {
  run();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`babel: ${message}\n`);
  process.exitCode = 1;
}

export {};
