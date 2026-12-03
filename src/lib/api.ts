/**
 * window.babel — the engine, exposed to the page for embeds, consoles and tests.
 */

import {
  addressToDigits,
  digitsToAddress,
  normalizeAddress,
  randomAddress,
} from '../core/address.ts';
import { digitsToRgba } from '../core/mapper.ts';
import type { FitMode } from '../core/decode.ts';
import { UNIVERSES, getUniverse } from '../core/palette.ts';
import { ENGINE_VERSION, locateRgba, stepAddress } from './index.ts';
import type { Universe } from '../core/types.ts';

export interface UniverseSummary {
  id: string;
  name: string;
  width: number;
  height: number;
  paletteSize: number;
  bitsPerPixel: number;
  addressLength: number;
  imagesLog10: number;
}

export interface RenderedPlate {
  universe: string;
  width: number;
  height: number;
  address: string;
  /** RGBA bytes, width * height * 4 */
  data: Uint8ClampedArray;
}

function universeSummary(universe: Universe): UniverseSummary {
  return {
    id: universe.id,
    name: universe.name,
    width: universe.width,
    height: universe.height,
    paletteSize: universe.paletteSize,
    bitsPerPixel: universe.bitsPerPixel,
    addressLength: universe.addressLength,
    imagesLog10: universe.magnitudeLog10,
  };
}

function requireUniverse(id: string): Universe {
  const universe = getUniverse(id);
  if (!universe) throw new Error(`Kệ không tồn tại: ${id}. Các kệ: ${UNIVERSES.map((u) => u.id).join(', ')}.`);
  return universe;
}

function createApi() {
  return {
    version: ENGINE_VERSION,
    universes: UNIVERSES.map(universeSummary),

    getUniverse(id: string): UniverseSummary | null {
      const universe = getUniverse(id);
      return universe ? universeSummary(universe) : null;
    },

    randomAddress(id = 'lumen'): string {
      return randomAddress(requireUniverse(id));
    },

    addressToDigits(id: string, address: string): Uint16Array {
      const universe = requireUniverse(id);
      return addressToDigits(universe, normalizeAddress(universe, address));
    },

    digitsToAddress(id: string, digits: ArrayLike<number>): string {
      return digitsToAddress(requireUniverse(id), digits);
    },

    step(id: string, address: string, delta = 1): string {
      return stepAddress(requireUniverse(id), address, delta);
    },

    render(id: string, address: string): RenderedPlate {
      const universe = requireUniverse(id);
      const canonical = normalizeAddress(universe, address);
      const digits = addressToDigits(universe, canonical);
      return {
        universe: universe.id,
        width: universe.width,
        height: universe.height,
        address: canonical,
        data: digitsToRgba(universe, digits),
      };
    },

    toDataURL(id: string, address: string, scale = 1): string {
      const universe = requireUniverse(id);
      const canonical = normalizeAddress(universe, address);
      const digits = addressToDigits(universe, canonical);
      const source = document.createElement('canvas');
      source.width = universe.width;
      source.height = universe.height;
      const sourceContext = source.getContext('2d');
      if (!sourceContext) throw new Error('Canvas 2D không khả dụng.');
      sourceContext.putImageData(
        new ImageData(digitsToRgba(universe, digits) as unknown as Uint8ClampedArray<ArrayBuffer>, universe.width, universe.height),
        0,
        0,
      );
      const factor = Math.max(1, Math.floor(scale));
      if (factor === 1) return source.toDataURL('image/png');
      const scaled = document.createElement('canvas');
      scaled.width = universe.width * factor;
      scaled.height = universe.height * factor;
      const context = scaled.getContext('2d');
      if (!context) return source.toDataURL('image/png');
      context.imageSmoothingEnabled = false;
      context.drawImage(source, 0, 0, scaled.width, scaled.height);
      return scaled.toDataURL('image/png');
    },

    locationOfRgba(
      id: string,
      rgba: Uint8ClampedArray | number[],
      width: number,
      height: number,
      mode: FitMode = 'stretch',
    ): { universe: string; address: string; addressLength: number } {
      const universe = requireUniverse(id);
      return {
        universe: universe.id,
        address: locateRgba(universe, rgba, width, height, mode),
        addressLength: universe.addressLength,
      };
    },
  };
}

export type BabelApi = ReturnType<typeof createApi>;

export function installApi(): void {
  const target = window as unknown as { babel: BabelApi };
  target.babel = createApi();
}
