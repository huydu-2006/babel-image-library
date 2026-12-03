import { describe, expect, it } from 'vitest';
import {
  addressToDigits,
  digitsEqual,
  digitsToAddress,
  normalizeAddress,
  isCanonicalAddress,
  randomDigits,
  segmentAddress,
  addToDigits,
  landmarkDigits,
  zeros,
  maxDigits,
  shortenAddress,
  digitsFromBytes,
} from '../src/core/address.ts';
import { resolveUniverse, UNIVERSES, getUniverse, defaultUniverse } from '../src/core/palette.ts';
import { AddressError } from '../src/core/types.ts';

describe('address <-> digits', () => {
  it('keeps a canonical address length per universe', () => {
    for (const u of UNIVERSES) {
      const digits = randomDigits(u);
      const address = digitsToAddress(u, digits);
      expect(address).toHaveLength(u.addressLength);
      expect(address).toMatch(/^[0-9a-f]+$/);
      expect(digitsEqual(addressToDigits(u, address), digits)).toBe(true);
    }
  });

  it('round-trips landmarks', () => {
    for (const u of UNIVERSES.filter((x) => !x.heavy)) {
      for (const kind of ['void', 'white', 'chess', 'gradient', 'scanline'] as const) {
        const digits = landmarkDigits(u, kind);
        expect(digitsEqual(addressToDigits(u, digitsToAddress(u, digits)), digits)).toBe(true);
      }
    }
  });

  it('round-trips digitsFromBytes deterministically', () => {
    const u = getUniverse('aurora')!;
    const bytes = Uint8Array.from({ length: 7000 }, (_, i) => (i * 37 + 11) & 0xff);
    const a = digitsFromBytes(u, bytes);
    const b = digitsFromBytes(u, bytes);
    expect(digitsEqual(a, b)).toBe(true);
    expect(digitsEqual(addressToDigits(u, digitsToAddress(u, a)), a)).toBe(true);
  });

  it('handles a padded address space (bits not divisible by 4)', () => {
    const u = resolveUniverse({
      id: 'tiny',
      name: 'Tiny',
      tagline: 'test',
      width: 3,
      height: 3,
      palette: { kind: 'gray', bits: 1 },
    });
    // 9 pixels x 1 bit = 9 bits -> 3 hex chars with 3 pad bits
    expect(u.addressLength).toBe(3);
    const digits = new Uint16Array([1, 0, 1, 1, 0, 0, 1, 1, 1]);
    const address = digitsToAddress(u, digits);
    expect(address).toHaveLength(3);
    expect(digitsEqual(addressToDigits(u, address), digits)).toBe(true);
    // leading pad bits must be zero: 0b111 -> '7' uses pad bits, must be rejected
    expect(() => addressToDigits(u, '7ff')).toThrow(AddressError);
  });

  it('rejects wrong length, bad alphabet, and non-canonical padding', () => {
    const u = defaultUniverse();
    expect(() => addressToDigits(u, 'abc')).toThrow(AddressError);
    expect(() => addressToDigits(u, 'z'.repeat(u.addressLength))).toThrow(AddressError);
    const u3 = resolveUniverse({
      id: 'tiny2',
      name: 'Tiny2',
      tagline: 'test',
      width: 1,
      height: 1,
      palette: { kind: 'gray', bits: 1 },
    });
    expect(u3.addressLength).toBe(1);
    expect(() => addressToDigits(u3, 'f')).toThrow(AddressError);
  });

  it('normalises pasted text with separators and upper case', () => {
    const u = defaultUniverse();
    const hex = 'a1b2c3d4e5';
    const padded = hex
      .padEnd(u.addressLength, '0')
      .replace(/(.{4})/g, '$1 ')
      .toUpperCase();
    expect(normalizeAddress(u, padded)).toBe(hex.padEnd(u.addressLength, '0'));
    expect(normalizeAddress(u, `0x${hex.padEnd(u.addressLength, '0')}`)).toBe(hex.padEnd(u.addressLength, '0'));
    expect(isCanonicalAddress(u, hex.padEnd(u.addressLength, '0'))).toBe(true);
    expect(isCanonicalAddress(u, hex.toUpperCase().padEnd(u.addressLength, '0'))).toBe(false);
    expect(() => normalizeAddress(u, '')).toThrow(AddressError);
  });

  it('shortens only long addresses', () => {
    expect(shortenAddress('abc')).toBe('abc');
    const long = 'a'.repeat(100);
    expect(shortenAddress(long, 4, 4)).toBe('aaaa…aaaa');
  });
});

describe('address arithmetic', () => {
  it('increments the low-order digit first', () => {
    const u = defaultUniverse();
    const digits = zeros(u);
    const before = digitsToAddress(u, digits);
    addToDigits(u, digits, 1);
    expect(digits[digits.length - 1]).toBe(1);
    expect(before.slice(0, -1)).toBe(digitsToAddress(u, digits).slice(0, -1));
    expect(digitsToAddress(u, digits).at(-1)).toBe('1');
  });

  it('wraps modulo the size of the library', () => {
    const u = defaultUniverse();
    const digits = zeros(u);
    addToDigits(u, digits, -1);
    expect(digitsEqual(digits, maxDigits(u))).toBe(true);
    addToDigits(u, digits, 1);
    expect(digitsEqual(digits, zeros(u))).toBe(true);
  });

  it('+1 then -1 is identity', () => {
    for (const u of UNIVERSES.filter((x) => !x.heavy)) {
      const digits = randomDigits(u);
      const copy = Uint16Array.from(digits);
      addToDigits(u, digits, 1);
      addToDigits(u, digits, -1);
      expect(digitsEqual(digits, copy)).toBe(true);
    }
  });

  it('supports larger jumps', () => {
    const u = defaultUniverse();
    const digits = zeros(u);
    addToDigits(u, digits, 1000);
    const address = digitsToAddress(u, digits);
    const back = addressToDigits(u, address);
    addToDigits(u, back, -1000);
    expect(digitsEqual(back, zeros(u))).toBe(true);
  });

  it('keeps the last digit exact at the safe integer limit', () => {
    const u = defaultUniverse();
    const digits = zeros(u);
    digits[digits.length - 1] = 4;
    addToDigits(u, digits, Number.MAX_SAFE_INTEGER);
    expect(digits.at(-1)).toBe(3);
    addToDigits(u, digits, -Number.MAX_SAFE_INTEGER);
    expect(digits.at(-1)).toBe(4);
    expect(digits.slice(0, -1).every((digit) => digit === 0)).toBe(true);
  });

  it('address ordering matches digit ordering', () => {
    const u = getUniverse('silver')!;
    const digits = randomDigits(u);
    digits[digits.length - 1] = 0;
    const a = digitsToAddress(u, digits);
    addToDigits(u, digits, 1);
    const b = digitsToAddress(u, digits);
    // same prefix, the last hex character advanced (bpp 4 -> one hex char per pixel)
    expect(b.slice(0, -1)).toBe(a.slice(0, -1));
  });
});

describe('segments', () => {
  it('survives tiny address spaces without losing characters', () => {
    const tiny = resolveUniverse({
      id: 'tiny-seg',
      name: 'Tiny',
      tagline: 'test',
      width: 3,
      height: 1,
      palette: { kind: 'gray', bits: 1 },
    });
    expect(tiny.addressLength).toBe(1);
    const segments = segmentAddress(tiny, '1');
    expect(segments.map((s) => s.chars).join('')).toBe('1');
    expect(segments[0].start).toBe(0);
    expect(segments.at(-1)!.end).toBe(1);
    for (let i = 1; i < segments.length; i++) expect(segments[i].start).toBe(segments[i - 1].end);
  });

  it('covers the whole address exactly once', () => {
    for (const u of UNIVERSES) {
      const hex = digitsToAddress(u, randomDigits(u));
      const segments = segmentAddress(u, hex);
      expect(segments).toHaveLength(5);
      expect(segments.map((s) => s.chars).join('')).toBe(hex);
      expect(segments[0].start).toBe(0);
      expect(segments.at(-1)!.end).toBe(hex.length);
      for (let i = 1; i < segments.length; i++) {
        expect(segments[i].start).toBe(segments[i - 1].end);
        expect(segments[i].end).toBeGreaterThan(segments[i].start);
      }
    }
  });
});
