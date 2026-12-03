import { describe, expect, it } from 'vitest';
import { digitsToRgba, paletteColor, rgbaToDigits } from '../src/core/mapper.ts';
import { digitsToAddress, addressToDigits, digitsEqual, landmarkDigits, randomDigits } from '../src/core/address.ts';
import { UNIVERSES, getUniverse, resolveUniverse } from '../src/core/palette.ts';

describe('pixel mapping', () => {
  it('renders and re-reads every universe losslessly', () => {
    for (const u of UNIVERSES) {
      const digits = randomDigits(u);
      const rgba = digitsToRgba(u, digits);
      expect(rgba).toHaveLength(u.pixelCount * 4);
      for (let i = 0; i < rgba.length; i += 4) expect(rgba[i + 3]).toBe(255);
      expect(digitsEqual(rgbaToDigits(u, rgba), digits)).toBe(true);
    }
  });

  it('renders landmark colours', () => {
    const lumen = getUniverse('lumen')!;
    const black = digitsToRgba(lumen, landmarkDigits(lumen, 'void'));
    expect([black[0], black[1], black[2], black[3]]).toEqual([0, 0, 0, 255]);
    const white = digitsToRgba(lumen, landmarkDigits(lumen, 'white'));
    expect([white[0], white[1], white[2]]).toEqual([255, 255, 255]);

    const noir = getUniverse('noir')!;
    const noirWhite = digitsToRgba(noir, landmarkDigits(noir, 'white'));
    expect([noirWhite[0], noirWhite[1], noirWhite[2]]).toEqual([255, 255, 255]);
  });

  it('maps exact palette colours back to their index', () => {
    for (const u of UNIVERSES.filter((x) => !x.heavy)) {
      for (const index of [0, 1, Math.floor(u.paletteSize / 2), u.paletteSize - 1]) {
        const rgba = new Uint8ClampedArray(u.pixelCount * 4);
        const [r, g, b] = paletteColor(u, index);
        for (let i = 0; i < u.pixelCount; i++) {
          rgba[i * 4] = r;
          rgba[i * 4 + 1] = g;
          rgba[i * 4 + 2] = b;
          rgba[i * 4 + 3] = 255;
        }
        const digits = rgbaToDigits(u, rgba);
        expect(digits[0]).toBe(index);
        expect(digits[u.pixelCount - 1]).toBe(index);
      }
    }
  });

  it('is deterministic and round-trips through the address', () => {
    const u = getUniverse('atlas')!;
    const digits = randomDigits(u);
    const a = digitsToRgba(u, digits);
    const b = digitsToRgba(u, digits);
    expect(Array.from(a)).toEqual(Array.from(b));
    const address = digitsToAddress(u, digits);
    expect(digitsEqual(rgbaToDigits(u, digitsToRgba(u, addressToDigits(u, address))), digits)).toBe(true);
  });

  it('validates buffer sizes', () => {
    const u = getUniverse('lumen')!;
    expect(() => digitsToRgba(u, new Uint16Array(1))).toThrow();
    expect(() => rgbaToDigits(u, new Uint8ClampedArray(3))).toThrow();
    expect(() => rgbaToDigits(u, new Uint8ClampedArray(u.pixelCount * 4), new Uint16Array(1))).toThrow();
  });

  it('quantizes separate custom palettes that share a universe ID', () => {
    const def = { id: 'custom', name: 'Custom', tagline: '', width: 1, height: 1 };
    const red = resolveUniverse({ ...def, palette: { kind: 'rgb', levels: [1, 0, 0] } });
    const green = resolveUniverse({ ...def, palette: { kind: 'rgb', levels: [0, 1, 0] } });
    expect(rgbaToDigits(red, [255, 0, 0, 255])[0]).toBe(1);
    expect(rgbaToDigits(green, [255, 0, 0, 255])[0]).toBe(0);
    expect(rgbaToDigits(green, [0, 255, 0, 255])[0]).toBe(1);
  });
});
