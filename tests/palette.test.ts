import { describe, expect, it } from 'vitest';
import {
  buildPaletteLut,
  buildQuantizeTables,
  expandLevel,
  formatMagnitude,
  paletteBits,
  paletteLevels,
  quantizeChannel,
  resolveUniverse,
  UNIVERSES,
  getUniverse,
} from '../src/core/palette.ts';

describe('palette', () => {
  it('derives sizes correctly', () => {
    const lumen = getUniverse('lumen')!;
    expect(lumen.bitsPerPixel).toBe(8);
    expect(lumen.paletteSize).toBe(256);
    expect(lumen.gray).toBe(false);
    expect(lumen.paletteLut).toHaveLength(256 * 4);

    const noir = getUniverse('noir')!;
    expect(noir.bitsPerPixel).toBe(1);
    expect(noir.paletteSize).toBe(2);
    expect(noir.gray).toBe(true);

    const atlas = getUniverse('atlas')!;
    expect(atlas.bitsPerPixel).toBe(12);
    expect(atlas.paletteSize).toBe(4096);

    const babel = getUniverse('babel')!;
    expect(babel.width * babel.height).toBe(266240);
    expect(babel.magnitudeLog10).toBeGreaterThan(900_000);
  });

  it('expands and quantises each level exactly', () => {
    for (const bits of [1, 2, 3, 4, 5]) {
      const max = (1 << bits) - 1;
      for (let i = 0; i <= max; i++) {
        const byte = expandLevel(i, bits);
        expect(quantizeChannel(byte, bits)).toBe(i);
      }
      expect(expandLevel(0, bits)).toBe(0);
      expect(expandLevel(max, bits)).toBe(255);
    }
  });

  it('builds an RGB cube palette', () => {
    const u = resolveUniverse({
      id: 'cube',
      name: 'Cube',
      tagline: 'test',
      width: 2,
      height: 1,
      palette: { kind: 'rgb', levels: [1, 1, 1] },
    });
    const lut = u.paletteLut;
    expect(lut).toHaveLength(8 * 4);
    // bits are packed r|g|b, most significant first: digit 0 black, 7 white, 4 red
    expect([lut[0], lut[1], lut[2], lut[3]]).toEqual([0, 0, 0, 255]);
    expect([lut[7 * 4], lut[7 * 4 + 1], lut[7 * 4 + 2], lut[7 * 4 + 3]]).toEqual([255, 255, 255, 255]);
    expect([lut[4 * 4], lut[4 * 4 + 1], lut[4 * 4 + 2]]).toEqual([255, 0, 0]);
    expect([lut[1 * 4], lut[1 * 4 + 1], lut[1 * 4 + 2]]).toEqual([0, 0, 255]);
  });

  it('builds grey ramps with equal channels', () => {
    const lut = buildPaletteLut({ kind: 'gray', bits: 4 });
    expect(lut).toHaveLength(16 * 4);
    for (let i = 0; i < 16; i++) {
      expect(lut[i * 4]).toBe(lut[i * 4 + 1]);
      expect(lut[i * 4 + 1]).toBe(lut[i * 4 + 2]);
      expect(lut[i * 4 + 3]).toBe(255);
    }
  });

  it('quantise tables are 256 long and monotonic', () => {
    for (const u of UNIVERSES) {
      const t = buildQuantizeTables(u.palette);
      expect(t.r).toHaveLength(256);
      for (let v = 1; v < 256; v++) {
        expect(t.r[v]).toBeGreaterThanOrEqual(t.r[v - 1]);
      }
    }
  });

  it('palette helpers agree', () => {
    for (const u of UNIVERSES) {
      expect(paletteBits(u.palette)).toBe(u.bitsPerPixel);
      expect(paletteLevels(u.palette)).toEqual(u.levels);
    }
  });

  it('formats magnitudes', () => {
    expect(formatMagnitude(3)).toBe('1.000');
    expect(formatMagnitude(5548)).toMatch(/^10\^/);
  });
});
