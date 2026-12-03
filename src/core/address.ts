/**
 * Address arithmetic: the address string is the big-endian hexadecimal form of
 * the location number, whose digits are the pixel palette indices (bitsPerPixel
 * bits per pixel, pixels in row-major order).
 *
 * Because the mapping is a straight base conversion, it is bijective:
 *  - every address decodes to exactly one image,
 *  - every image has exactly one address,
 *  - address ± 1 changes the last pixels first (lexicographic neighbours).
 */

import { AddressError, type AddressSegment, type Universe } from './types.ts';

const HEX = '0123456789abcdef';
const HEX_CODES = new Int8Array(128).fill(-1);
for (let i = 0; i < 16; i++) {
  HEX_CODES[HEX.charCodeAt(i)] = i;
  HEX_CODES[HEX.toUpperCase().charCodeAt(i)] = i;
}

const SEGMENT_KEYS: readonly { key: AddressSegment['key']; label: string; fraction: number }[] = [
  { key: 'hexagon', label: 'Lục giác', fraction: 0.05 },
  { key: 'wall', label: 'Vách', fraction: 0.1 },
  { key: 'shelf', label: 'Kệ', fraction: 0.15 },
  { key: 'volume', label: 'Tập', fraction: 0.2 },
  { key: 'page', label: 'Trang', fraction: 0.5 },
];

export function padBitsOf(u: Universe): number {
  return (4 - ((u.pixelCount * u.bitsPerPixel) % 4)) % 4;
}

/** digits -> canonical lowercase hex address */
export function digitsToAddress(u: Universe, digits: ArrayLike<number>): string {
  const bpp = u.bitsPerPixel;
  const count = u.pixelCount;
  if (digits.length !== count) throw new Error('digit buffer size mismatch');
  const out: string[] = [];
  let acc = 0;
  let accBits = padBitsOf(u);
  for (let i = 0; i < count; i++) {
    const digit = digits[i];
    if (!Number.isInteger(digit) || digit < 0 || digit >= u.paletteSize) throw new Error(`invalid digit at index ${i}`);
    acc = (acc << bpp) | digit;
    accBits += bpp;
    while (accBits >= 4) {
      accBits -= 4;
      out.push(HEX[(acc >> accBits) & 0xf]);
    }
    acc &= (1 << accBits) - 1;
  }
  if (accBits > 0) out.push(HEX[(acc << (4 - accBits)) & 0xf]);
  return out.join('');
}

function nibblesOf(hex: string): Uint8Array {
  const nibbles = new Uint8Array(hex.length);
  for (let i = 0; i < hex.length; i++) {
    const code = hex.charCodeAt(i);
    const v = code < 128 ? HEX_CODES[code] : -1;
    if (v < 0) {
      throw new AddressError('alphabet', `Ký tự không hợp lệ ở vị trí ${i + 1}: “${hex[i]}”.`);
    }
    nibbles[i] = v;
  }
  return nibbles;
}

/** canonical hex address -> digits */
export function addressToDigits(u: Universe, hex: string): Uint16Array {
  if (hex.length !== u.addressLength) {
    throw new AddressError(
      'length',
      `Địa chỉ phải dài đúng ${u.addressLength.toLocaleString('vi-VN')} ký tự hex (nhận ${hex.length.toLocaleString('vi-VN')}).`,
    );
  }
  const nibbles = nibblesOf(hex);
  const bpp = u.bitsPerPixel;
  const count = u.pixelCount;
  const digits = new Uint16Array(count);
  const pad = padBitsOf(u);

  // leading pad bits must be zero for the address to be canonical
  if (pad > 0) {
    const leading = nibbles[0] >> (4 - pad);
    if (leading !== 0) {
      throw new AddressError('canonical', 'Địa chỉ không ở dạng chuẩn (bit đệm khác 0).');
    }
  }

  let bitPos = pad;
  for (let i = 0; i < count; i++) {
    let value = 0;
    let left = bpp;
    while (left > 0) {
      const nibbleIndex = bitPos >> 2;
      const inNibble = bitPos & 3;
      const available = 4 - inNibble;
      const take = left < available ? left : available;
      const shift = available - take;
      value = (value << take) | ((nibbles[nibbleIndex] >> shift) & ((1 << take) - 1));
      left -= take;
      bitPos += take;
    }
    digits[i] = value;
  }
  return digits;
}

/**
 * Normalise free-form pasted text into a canonical address.
 * Accepts the canonical string with any whitespace / separators (dots, dashes,
 * colons, underscores, bullets) and upper or lower case.
 */
export function normalizeAddress(u: Universe, input: string): string {
  const cleaned = input
    .replace(/[\s._\-–—:/·•|,]+/g, '')
    .replace(/^0x/i, '')
    .toLowerCase();
  if (!cleaned) throw new AddressError('empty', 'Địa chỉ trống.');
  if (cleaned.length !== u.addressLength) {
    throw new AddressError(
      'length',
      `Địa chỉ dài ${cleaned.length.toLocaleString('vi-VN')} ký tự, nhưng ${u.name} cần đúng ${u.addressLength.toLocaleString('vi-VN')} ký tự hex.`,
    );
  }
  // validates the alphabet and canonical padding
  addressToDigits(u, cleaned);
  return cleaned;
}

export function isCanonicalAddress(u: Universe, input: string): boolean {
  try {
    return normalizeAddress(u, input) === input;
  } catch {
    return false;
  }
}

/** Split an address into the five cosmetic Borges segments. */
export function segmentAddress(u: Universe, hex: string): AddressSegment[] {
  if (hex.length !== u.addressLength) {
    throw new AddressError('length', `Địa chỉ dài ${hex.length}, cần ${u.addressLength} ký tự.`);
  }
  const total = hex.length;
  const segments: AddressSegment[] = [];
  let start = 0;
  let cumulative = 0;
  for (let i = 0; i < SEGMENT_KEYS.length; i++) {
    cumulative += SEGMENT_KEYS[i].fraction;
    const isLast = i === SEGMENT_KEYS.length - 1;
    const want = isLast ? total : Math.round(total * cumulative);
    const end = Math.max(start, Math.min(total, want));
    segments.push({
      key: SEGMENT_KEYS[i].key,
      label: SEGMENT_KEYS[i].label,
      start,
      end,
      chars: hex.slice(start, end),
    });
    start = end;
  }
  return segments;
}

/** Shorten an address for compact display only. */
export function shortenAddress(hex: string, head = 18, tail = 18): string {
  if (hex.length <= head + tail + 1) return hex;
  return `${hex.slice(0, head)}…${hex.slice(-tail)}`;
}

const BASE = (u: Universe): number => u.paletteSize;

/**
 * Add `delta` to the location, in place, modulo the size of the library.
 * Works for any safe integer delta.
 */
export function addToDigits(u: Universe, digits: Uint16Array, delta: number): void {
  if (!Number.isSafeInteger(delta)) throw new Error('delta must be a safe integer');
  const base = BASE(u);
  let carry = delta;
  let i = digits.length - 1;
  while (carry !== 0 && i >= 0) {
    const step = ((carry % base) + base) % base;
    const value = digits[i] + step;
    carry = Math.floor(carry / base) + Math.floor(value / base);
    digits[i] = value % base;
    i--;
  }
}

export function stepDigits(u: Universe, digits: Uint16Array, delta: number): void {
  addToDigits(u, digits, delta);
}

const MASK = new Map<number, number>();

function maskFor(bits: number): number {
  let m = MASK.get(bits);
  if (m === undefined) {
    m = (1 << bits) - 1;
    MASK.set(bits, m);
  }
  return m;
}

const CRYPTO_CHUNK = 65_536;

function fillRandom(bytes: Uint8Array): void {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.getRandomValues === 'function') {
    // getRandomValues is capped at 64 KiB per call
    for (let offset = 0; offset < bytes.length; offset += CRYPTO_CHUNK) {
      c.getRandomValues(bytes.subarray(offset, Math.min(bytes.length, offset + CRYPTO_CHUNK)));
    }
    return;
  }
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
}

export function digitsFromBytes(u: Universe, bytes: Uint8Array): Uint16Array {
  const digits = new Uint16Array(u.pixelCount);
  const bpp = u.bitsPerPixel;
  const mask = maskFor(bpp);
  let bitPos = 0;
  for (let i = 0; i < digits.length; i++) {
    let value = 0;
    let left = bpp;
    while (left > 0) {
      const byteIndex = bitPos >> 3;
      const inByte = bitPos & 7;
      const available = 8 - inByte;
      const take = left < available ? left : available;
      const shift = available - take;
      value = (value << take) | ((bytes[byteIndex] ?? 0) >> shift) & ((1 << take) - 1);
      left -= take;
      bitPos += take;
    }
    digits[i] = value & mask;
  }
  return digits;
}

/** Uniformly random location: every image is equally likely. */
export function randomDigits(u: Universe): Uint16Array {
  const needed = Math.ceil((u.pixelCount * u.bitsPerPixel) / 8) + 1;
  const bytes = new Uint8Array(needed);
  fillRandom(bytes);
  return digitsFromBytes(u, bytes);
}

export function randomAddress(u: Universe): string {
  return digitsToAddress(u, randomDigits(u));
}

export function zeros(u: Universe): Uint16Array {
  return new Uint16Array(u.pixelCount);
}

export function maxDigits(u: Universe): Uint16Array {
  const digits = new Uint16Array(u.pixelCount);
  digits.fill(u.paletteSize - 1);
  return digits;
}

export function digitsEqual(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function digitsDifference(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length) throw new Error('length mismatch');
  let count = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) count++;
  return count;
}

/**
 * A small, stable set of "interesting" locations used for the empty states and
 * for the universes page: all-black, all-white, chess and gradient patterns.
 */
export function landmarkDigits(u: Universe, kind: 'void' | 'white' | 'chess' | 'gradient' | 'scanline'): Uint16Array {
  const digits = new Uint16Array(u.pixelCount);
  const last = u.paletteSize - 1;
  const { width } = u;
  for (let i = 0; i < digits.length; i++) {
    const x = i % width;
    const y = (i / width) | 0;
    switch (kind) {
      case 'void':
        digits[i] = 0;
        break;
      case 'white':
        digits[i] = last;
        break;
      case 'chess':
        digits[i] = (x + y) & 1 ? last : 0;
        break;
      case 'gradient':
        digits[i] = Math.round((x / (width - 1 || 1)) * last);
        break;
      case 'scanline':
        digits[i] = y & 1 ? last : 0;
        break;
    }
  }
  return digits;
}
