/**
 * Deterministic resampling used by the upload search and by the CLI.
 *
 * Canvas `drawImage` resampling differs between browsers, which would make the
 * "where does my image live" answer machine-dependent. So we only use the canvas
 * to decode the file into its native pixels, then fit those pixels in plain JS.
 * Use an integer box filter when each output pixel maps to a whole square block
 * of source pixels, and calculate fractional coverage for other layouts.
 */

import { clampByte } from './palette.ts';

export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

export type FitMode = 'stretch' | 'cover' | 'contain';

type Rgb = readonly [number, number, number];

const BLACK: Rgb = [0, 0, 0];

/** Composite RGBA over an opaque colour (default black) — uploads may be transparent. */
export function compositeOnColor(img: RgbaImage, color: Rgb = BLACK): RgbaImage {
  const { width, height, data } = img;
  const out = new Uint8ClampedArray(width * height * 4);
  const [br, bg, bb] = color;
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    const a = data[o + 3] / 255;
    out[o] = clampByte(Math.round(data[o] * a + br * (1 - a)));
    out[o + 1] = clampByte(Math.round(data[o + 1] * a + bg * (1 - a)));
    out[o + 2] = clampByte(Math.round(data[o + 2] * a + bb * (1 - a)));
    out[o + 3] = 255;
  }
  return { width, height, data: out };
}

interface Span {
  start: number;
  end: number;
}

/** Dest-axis sampling spans in source coordinates. */
function axisSpans(srcSize: number, dstSize: number, cropStart: number, cropSize: number): Span[] {
  const spans: Span[] = new Array(dstSize);
  const step = cropSize / dstSize;
  const lo = Math.max(0, Math.floor(cropStart));
  const hi = Math.min(srcSize, Math.ceil(cropStart + cropSize));
  for (let d = 0; d < dstSize; d++) {
    const a = cropStart + d * step;
    const b = a + step;
    let start = Math.max(lo, Math.floor(a));
    let end = Math.min(hi, Math.ceil(b));
    if (end <= start) {
      start = Math.min(srcSize - 1, Math.max(0, Math.floor(a)));
      end = start + 1;
    }
    spans[d] = { start, end };
  }
  return spans;
}

/**
 * Area-average resample of a sub-rectangle of `src` into `dstW x dstH`.
 * Colours are averaged premultiplied by alpha and then composited over
 * `background`, so transparency never bleeds dark fringes. Fractional edges are
 * weighted by coverage; the result is deterministic.
 */
export function resampleArea(
  src: RgbaImage,
  dstW: number,
  dstH: number,
  crop: { x: number; y: number; width: number; height: number },
  background: Rgb = BLACK,
): RgbaImage {
  const { data, width: srcW, height: srcH } = src;
  const out = new Uint8ClampedArray(dstW * dstH * 4);
  const xSpans = axisSpans(srcW, dstW, crop.x, crop.width);
  const ySpans = axisSpans(srcH, dstH, crop.y, crop.height);
  const stepX = crop.width / dstW;
  const stepY = crop.height / dstH;
  const [br, bg, bb] = background;

  for (let dy = 0; dy < dstH; dy++) {
    const y0 = crop.y + dy * stepY;
    const y1 = y0 + stepY;
    const { start: sy0, end: sy1 } = ySpans[dy];
    for (let dx = 0; dx < dstW; dx++) {
      const x0 = crop.x + dx * stepX;
      const x1 = x0 + stepX;
      const { start: sx0, end: sx1 } = xSpans[dx];
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let wsum = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        const wy = Math.min(sy + 1, y1) - Math.max(sy, y0);
        if (wy <= 0) continue;
        for (let sx = sx0; sx < sx1; sx++) {
          const wx = Math.min(sx + 1, x1) - Math.max(sx, x0);
          if (wx <= 0) continue;
          const w = wx * wy;
          const o = (sy * srcW + sx) * 4;
          const alpha = data[o + 3];
          r += data[o] * alpha * w;
          g += data[o + 1] * alpha * w;
          b += data[o + 2] * alpha * w;
          a += alpha * w;
          wsum += w;
        }
      }
      const o = (dy * dstW + dx) * 4;
      if (wsum === 0 || a === 0) {
        out[o] = br;
        out[o + 1] = bg;
        out[o + 2] = bb;
        out[o + 3] = 255;
      } else {
        const scale = 255 * wsum;
        const alphaAvg = a / scale;
        out[o] = clampByte(Math.round(r / scale + br * (1 - alphaAvg)));
        out[o + 1] = clampByte(Math.round(g / scale + bg * (1 - alphaAvg)));
        out[o + 2] = clampByte(Math.round(b / scale + bb * (1 - alphaAvg)));
        out[o + 3] = 255;
      }
    }
  }
  return { width: dstW, height: dstH, data: out };
}

/**
 * Integer box decimation of a crop. Output pixels are opaque, already
 * composited over `background`.
 */
export function decimateCrop(
  src: RgbaImage,
  crop: { x: number; y: number; width: number; height: number },
  factor: number,
  background: Rgb = BLACK,
): RgbaImage {
  const f = Math.max(1, Math.floor(factor));
  const { data, width: srcW, height: srcH } = src;
  const cropX = Math.max(0, Math.min(srcW - 1, Math.floor(crop.x)));
  const cropY = Math.max(0, Math.min(srcH - 1, Math.floor(crop.y)));
  const cropW = Math.max(1, Math.min(srcW - cropX, Math.round(crop.width)));
  const cropH = Math.max(1, Math.min(srcH - cropY, Math.round(crop.height)));
  const outW = Math.ceil(cropW / f);
  const outH = Math.ceil(cropH / f);
  const out = new Uint8ClampedArray(outW * outH * 4);
  const [br, bg, bb] = background;

  for (let oy = 0; oy < outH; oy++) {
    const y0 = cropY + oy * f;
    const y1 = Math.min(cropY + cropH, y0 + f);
    for (let ox = 0; ox < outW; ox++) {
      const x0 = cropX + ox * f;
      const x1 = Math.min(cropX + cropW, x0 + f);
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let sumA = 0;
      let count = 0;
      for (let y = y0; y < y1; y++) {
        let o = (y * srcW + x0) * 4;
        for (let x = x0; x < x1; x++, o += 4) {
          const alpha = data[o + 3];
          sumR += data[o] * alpha;
          sumG += data[o + 1] * alpha;
          sumB += data[o + 2] * alpha;
          sumA += alpha;
          count++;
        }
      }
      const target = (oy * outW + ox) * 4;
      if (count === 0 || sumA === 0) {
        out[target] = br;
        out[target + 1] = bg;
        out[target + 2] = bb;
      } else {
        const scale = 255 * count;
        const alphaAvg = sumA / scale;
        out[target] = clampByte(Math.round(sumR / scale + br * (1 - alphaAvg)));
        out[target + 1] = clampByte(Math.round(sumG / scale + bg * (1 - alphaAvg)));
        out[target + 2] = clampByte(Math.round(sumB / scale + bb * (1 - alphaAvg)));
      }
      out[target + 3] = 255;
    }
  }
  return { width: outW, height: outH, data: out };
}

export interface FitResult extends RgbaImage {
  /** the source rectangle that ended up inside the grid (for the UI note) */
  crop: { x: number; y: number; width: number; height: number };
}

function resampleCrop(
  src: RgbaImage,
  crop: { x: number; y: number; width: number; height: number },
  dw: number,
  dh: number,
  background: Rgb,
): RgbaImage {
  const factor = crop.width / dw;
  if (factor >= 2 && Number.isInteger(factor) && crop.height === dh * factor &&
      Number.isInteger(crop.x) && Number.isInteger(crop.y)) {
    return decimateCrop(src, crop, factor, background);
  }
  return resampleArea(src, dw, dh, crop, background);
}

/**
 * Fit an arbitrary image into a universe grid.
 * - stretch: the whole image is squeezed/pulled onto the grid (default for search)
 * - cover: fill the grid, crop the overflow, centred
 * - contain: whole image visible, letterboxed on the background
 */
export function fitImage(
  src: RgbaImage,
  dw: number,
  dh: number,
  mode: FitMode = 'stretch',
  background: Rgb = BLACK,
): FitResult {
  const { width: sw, height: sh } = src;
  if (!Number.isSafeInteger(sw) || !Number.isSafeInteger(sh) || sw < 1 || sh < 1) {
    throw new Error('source dimensions must be positive integers');
  }
  if (src.data.length !== sw * sh * 4) throw new Error('source buffer size mismatch');
  if (!Number.isSafeInteger(dw) || !Number.isSafeInteger(dh) || dw < 1 || dh < 1) {
    throw new Error('destination dimensions must be positive integers');
  }
  if (mode !== 'stretch' && mode !== 'cover' && mode !== 'contain') throw new Error('invalid fit mode');

  if (mode === 'stretch') {
    const crop = { x: 0, y: 0, width: sw, height: sh };
    return { ...resampleCrop(src, crop, dw, dh, background), crop };
  }

  if (mode === 'cover') {
    const cropW = Math.min(sw, (sh * dw) / dh);
    const cropH = Math.min(sh, (sw * dh) / dw);
    const crop = {
      x: (sw - cropW) / 2,
      y: (sh - cropH) / 2,
      width: cropW,
      height: cropH,
    };
    return { ...resampleCrop(src, crop, dw, dh, background), crop };
  }

  // contain: letterbox
  const scale = Math.min(dw / sw, dh / sh);
  const cw = Math.max(1, Math.round(sw * scale));
  const ch = Math.max(1, Math.round(sh * scale));
  const inner = resampleCrop(src, { x: 0, y: 0, width: sw, height: sh }, cw, ch, background);
  const out = new Uint8ClampedArray(dw * dh * 4);
  const [br, bg, bb] = background;
  for (let i = 0; i < dw * dh; i++) {
    out[i * 4] = br;
    out[i * 4 + 1] = bg;
    out[i * 4 + 2] = bb;
    out[i * 4 + 3] = 255;
  }
  const ox = Math.floor((dw - cw) / 2);
  const oy = Math.floor((dh - ch) / 2);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const s = (y * cw + x) * 4;
      const d = ((y + oy) * dw + (x + ox)) * 4;
      out[d] = inner.data[s];
      out[d + 1] = inner.data[s + 1];
      out[d + 2] = inner.data[s + 2];
      out[d + 3] = 255;
    }
  }
  return { width: dw, height: dh, data: out, crop: { x: 0, y: 0, width: sw, height: sh } };
}
