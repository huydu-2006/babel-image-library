import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION, locateRgba, stepAddress, digitsToRgba, getUniverse, randomAddress, addressToDigits } from '../src/lib/index.ts';

describe('public engine surface', () => {
  it('exports a version and steps addresses', () => {
    expect(ENGINE_VERSION).toBe('1.0.0');
    const u = getUniverse('silver')!;
    const address = randomAddress(u);
    const next = stepAddress(u, address, 1);
    expect(next).not.toBe(address);
    expect(stepAddress(u, next, -1)).toBe(address);
  });

  it('finds the location of a rendered plate', () => {
    const u = getUniverse('aurora')!;
    for (const address of [randomAddress(u), randomAddress(u)]) {
      const rgba = digitsToRgba(u, addressToDigits(u, address));
      expect(locateRgba(u, rgba, u.width, u.height, 'stretch')).toBe(address);
    }
  });
});
