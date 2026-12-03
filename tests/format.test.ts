import { describe, expect, it } from 'vitest';
import { magnitudeParts, roman, shortHex, charCount } from '../src/ui/format.ts';
import { formatMagnitude, UNIVERSES } from '../src/core/palette.ts';

describe('display formatting', () => {
  it('reports the log10 itself as the exponent', () => {
    expect(magnitudeParts(5548.5848)).toEqual({ mantissa: '10', exponent: '5.549' });
    expect(magnitudeParts(1233.0188)).toEqual({ mantissa: '10', exponent: '1.233' });
    expect(magnitudeParts(961754.7125)).toEqual({ mantissa: '10', exponent: '961.755' });
  });

  it('formats small magnitudes as plain grouped numbers', () => {
    expect(magnitudeParts(3)).toEqual({ mantissa: '1.000', exponent: '' });
    expect(formatMagnitude(3)).toBe('1.000');
  });

  it('agrees between the two magnitude helpers', () => {
    for (const u of UNIVERSES) {
      const parts = magnitudeParts(u.magnitudeLog10);
      expect(formatMagnitude(u.magnitudeLog10)).toContain(parts.exponent);
    }
  });

  it('renders roman numerals for shelf indices', () => {
    expect([1, 4, 6, 9, 14, 40].map(roman)).toEqual(['I', 'IV', 'VI', 'IX', 'XIV', 'XL']);
  });

  it('shortens only long hex', () => {
    expect(shortHex('abc')).toBe('abc');
    expect(shortHex('a'.repeat(40))).toBe(`${'a'.repeat(10)}…${'a'.repeat(8)}`);
  });

  it('counts characters in the local format', () => {
    expect(charCount(4608)).toBe('4.608 ký tự');
  });
});
