/**
 * Pure upload-search pipeline shared by the main thread and the worker:
 * fit an RGBA source onto the grid, quantise it, and derive the address plus the
 * measurements the UI reports. No DOM, no worker APIs — deterministic.
 */

import { digitsToAddress } from '../core/address.ts';
import { fitImage, type FitMode, type RgbaImage } from '../core/decode.ts';
import { digitsToRgba, rgbaToDigits } from '../core/mapper.ts';
import type { Universe } from '../core/types.ts';

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LocatePayload {
  digits: Uint16Array;
  address: string;
  /** native dimensions of the uploaded image */
  sourceWidth: number;
  sourceHeight: number;
  /** the source rectangle that ended up inside the grid */
  crop: CropRect;
  /** mean absolute per-channel difference between fitted and quantised, 0..255 */
  colorDelta: number;
  /** how many palette entries the quantised image actually uses */
  distinctColors: number;
}

/** Mean |Δ| per channel between two RGBA buffers of the same size. */
export function colorDeltaBetween(a: ArrayLike<number>, b: ArrayLike<number>, pixels: number): number {
  let total = 0;
  for (let i = 0; i < pixels; i++) {
    const o = i * 4;
    total += Math.abs(a[o] - b[o]) + Math.abs(a[o + 1] - b[o + 1]) + Math.abs(a[o + 2] - b[o + 2]);
  }
  return total / (pixels * 3);
}

export function countDistinctColors(digits: ArrayLike<number>): number {
  const seen = new Set<number>();
  for (let i = 0; i < digits.length; i++) seen.add(digits[i]);
  return seen.size;
}

/**
 * The exact location of an image in a universe, plus the numbers shown next to it.
 * The address belongs to the quantised image, never to the uploaded file.
 */
export function locateFromRgba(universe: Universe, source: RgbaImage, mode: FitMode = 'stretch'): LocatePayload {
  const fit = fitImage(source, universe.width, universe.height, mode);
  const digits = rgbaToDigits(universe, fit.data);
  const quantized = digitsToRgba(universe, digits);
  return {
    digits,
    address: digitsToAddress(universe, digits),
    sourceWidth: source.width,
    sourceHeight: source.height,
    crop: { ...fit.crop },
    colorDelta: colorDeltaBetween(fit.data, quantized, universe.pixelCount),
    distinctColors: countDistinctColors(digits),
  };
}
