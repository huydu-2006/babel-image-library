/**
 * Public engine surface (importable from the app, the CLI and the library build).
 * Nothing here touches the DOM.
 */

export * from '../core/types.ts';
export * from '../core/palette.ts';
export * from '../core/address.ts';
export * from '../core/mapper.ts';
export * from '../core/decode.ts';

import { addToDigits, addressToDigits, digitsToAddress, normalizeAddress } from '../core/address.ts';
import { fitImage, type FitMode } from '../core/decode.ts';
import { rgbaToDigits } from '../core/mapper.ts';
import type { Universe } from '../core/types.ts';

export const ENGINE_VERSION = '1.0.0';

/** The location `delta` steps away from `address`, modulo the size of the library. */
export function stepAddress(universe: Universe, address: string, delta = 1): string {
  const digits = addressToDigits(universe, normalizeAddress(universe, address));
  addToDigits(universe, digits, delta);
  return digitsToAddress(universe, digits);
}

/**
 * The exact location of an arbitrary RGBA image in a universe.
 * The same deterministic resample + quantise path the upload search uses.
 */
export function locateRgba(
  universe: Universe,
  rgba: ArrayLike<number>,
  width: number,
  height: number,
  mode: FitMode = 'stretch',
): string {
  const data = rgba instanceof Uint8ClampedArray ? rgba : Uint8ClampedArray.from(rgba);
  const fit = fitImage({ width, height, data }, universe.width, universe.height, mode);
  return digitsToAddress(universe, rgbaToDigits(universe, fit.data));
}
