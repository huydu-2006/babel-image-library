import { describe, expect, it } from 'vitest';
import { UNIVERSES, getUniverse } from '../src/core/palette.ts';
import { addressToDigits, digitsToAddress, randomDigits } from '../src/core/address.ts';
import { digitsToRgba } from '../src/core/mapper.ts';
import { locateFromRgba, colorDeltaBetween, countDistinctColors } from '../src/lib/locate.ts';

describe('upload location pipeline', () => {
  it('finds the exact address of a rendered plate', () => {
    for (const u of UNIVERSES.filter((x) => !x.heavy)) {
      const digits = randomDigits(u);
      const rgba = digitsToRgba(u, digits);
      const located = locateFromRgba(u, { width: u.width, height: u.height, data: rgba }, 'stretch');
      expect(located.address).toBe(digitsToAddress(u, digits));
      expect(located.colorDelta).toBe(0);
      expect(located.distinctColors).toBe(new Set(Array.from(digits)).size);
      expect(located.sourceWidth).toBe(u.width);
      expect(located.crop).toEqual({ x: 0, y: 0, width: u.width, height: u.height });
    }
  });

  it('reports the crop rectangle for cover', () => {
    const u = getUniverse('lumen')!;
    const rgba = digitsToRgba(u, randomDigits(u));
    const wide = { width: u.width * 2, height: u.height, data: new Uint8ClampedArray(u.width * 2 * u.height * 4) };
    for (let y = 0; y < wide.height; y++) {
      for (let x = 0; x < wide.width; x++) {
        const s = (((y * u.width) + Math.min(u.width - 1, Math.floor(x / 2))) * 4);
        const d = (y * wide.width + x) * 4;
        wide.data[d] = rgba[s];
        wide.data[d + 1] = rgba[s + 1];
        wide.data[d + 2] = rgba[s + 2];
        wide.data[d + 3] = 255;
      }
    }
    const located = locateFromRgba(u, wide, 'cover');
    // a 2:1 source into a square grid keeps the centred square
    expect(located.crop).toEqual({ x: 24, y: 0, width: u.width, height: u.height });
    expect(located.address).toBe(digitsToAddress(u, addressToDigits(u, located.address)));
  });

  it('counts distance and colours', () => {
    const a = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]);
    const b = new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255]);
    expect(colorDeltaBetween(a, b, 2)).toBeCloseTo((0 + 0 + 0 + 255 + 255 + 255) / 6, 5);
    expect(countDistinctColors(Uint16Array.from([1, 1, 2, 3, 3]))).toBe(3);
  });
});
