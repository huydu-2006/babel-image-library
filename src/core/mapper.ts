/**
 * Pixel <-> digit mapping. Pure functions: no DOM, no canvas.
 * They are shared by the browser renderer, the upload decoder and the CLI.
 */

import { buildQuantizeTables, type QuantizeTables } from './palette.ts';
import type { Universe } from './types.ts';

const quantizeCache = new WeakMap<Universe, QuantizeTables>();

function tablesFor(u: Universe): QuantizeTables {
  let t = quantizeCache.get(u);
  if (!t) {
    t = buildQuantizeTables(u.palette);
    quantizeCache.set(u, t);
  }
  return t;
}

/** digits -> RGBA byte buffer (length pixelCount * 4). */
export function digitsToRgba(u: Universe, digits: ArrayLike<number>, out?: Uint8ClampedArray): Uint8ClampedArray {
  const count = u.pixelCount;
  const rgba = out ?? new Uint8ClampedArray(count * 4);
  if (digits.length !== count) throw new Error('digit buffer size mismatch');
  if (rgba.length !== count * 4) throw new Error('buffer size mismatch');
  const lut = u.paletteLut;
  for (let i = 0; i < count; i++) {
    const d = digits[i] * 4;
    const o = i * 4;
    rgba[o] = lut[d];
    rgba[o + 1] = lut[d + 1];
    rgba[o + 2] = lut[d + 2];
    rgba[o + 3] = 255;
  }
  return rgba;
}

/** RGBA byte buffer -> digits (nearest palette colour, deterministic). */
export function rgbaToDigits(u: Universe, rgba: ArrayLike<number>, out?: Uint16Array): Uint16Array {
  const count = u.pixelCount;
  if (rgba.length < count * 4) throw new Error('buffer too small');
  const digits = out ?? new Uint16Array(count);
  if (digits.length !== count) throw new Error('digit buffer size mismatch');

  if (u.gray) {
    const maxLevel = (1 << u.bitsPerPixel) - 1;
    for (let i = 0; i < count; i++) {
      const o = i * 4;
      // Rec. 709 luma weights scaled by 10000
      const luma = (rgba[o] * 2126 + rgba[o + 1] * 7152 + rgba[o + 2] * 722) / 10000;
      digits[i] = Math.round((luma * maxLevel) / 255);
    }
    return digits;
  }

  const { r: qr, g: qg, b: qb } = tablesFor(u);
  const [, lg, lb] = u.levels;
  const shiftR = lg + lb;
  const shiftB = lb;
  for (let i = 0; i < count; i++) {
    const o = i * 4;
    digits[i] = (qr[rgba[o]] << shiftR) | (qg[rgba[o + 1]] << shiftB) | qb[rgba[o + 2]];
  }
  return digits;
}

/** Convenience: one palette index -> [r, g, b]. */
export function paletteColor(u: Universe, index: number): [number, number, number] {
  const o = (index & (u.paletteSize - 1)) * 4;
  return [u.paletteLut[o], u.paletteLut[o + 1], u.paletteLut[o + 2]];
}
