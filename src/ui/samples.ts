import { digitsFromBytes, randomDigits } from '../core/address.ts';
import { digitsToThumbnail } from '../lib/browser.ts';
import type { Universe } from '../core/types.ts';

/** A stable, arbitrary location per universe: the sample plates never change between visits. */
export function sampleDigits(u: Universe): Uint16Array {
  let seed = 2166136261;
  for (let i = 0; i < u.id.length; i++) {
    seed ^= u.id.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const needed = Math.ceil((u.pixelCount * u.bitsPerPixel) / 8) + 1;
  const bytes = new Uint8Array(needed);
  let state = seed >>> 0;
  for (let i = 0; i < needed; i++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    bytes[i] = state & 0xff;
  }
  return digitsFromBytes(u, bytes);
}

const thumbCache = new Map<string, string>();

/** Sample thumbnails are generated once per session and reused in every list. */
export function sampleThumbnail(u: Universe, maxSide = 96): string {
  const key = `${u.id}:${maxSide}`;
  let cached = thumbCache.get(key);
  if (!cached) {
    cached = digitsToThumbnail(u, sampleDigits(u), maxSide);
    thumbCache.set(key, cached);
  }
  return cached;
}

export function liveThumbnail(u: Universe, digits: ArrayLike<number>, maxSide = 64): string {
  return digitsToThumbnail(u, digits, maxSide);
}

export function freshRandom(u: Universe): Uint16Array {
  return randomDigits(u);
}

/** Small inline description used under the plate. */
export function plateStem(u: Universe): string {
  return `${u.width}×${u.height} · ${u.paletteSize.toLocaleString('vi-VN')} màu · ${u.bitsPerPixel} bit/điểm ảnh`;
}
