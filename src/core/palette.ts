/**
 * Palette construction and quantisation.
 *
 * Every palette in the library is a uniform cube (or a uniform grey ramp), which
 * makes quantisation exact and cheap: a channel of `bits` depth has `2**bits`
 * levels and the nearest level of a byte value is just a rounding. This keeps
 * the upload -> location path deterministic and identical in every browser.
 */

import type { PaletteSpec, Universe, UniverseDefinition } from './types.ts';

export const clampByte = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

/** Expand a palette level index back to a 0..255 byte. */
export function expandLevel(index: number, bits: number): number {
  if (bits <= 0) return 0;
  const max = (1 << bits) - 1;
  return Math.round((index * 255) / max);
}

/** Nearest palette level index for a 0..255 channel value. */
export function quantizeChannel(value: number, bits: number): number {
  if (bits <= 0) return 0;
  const max = (1 << bits) - 1;
  return Math.round((clampByte(value) * max) / 255);
}

export function paletteBits(spec: PaletteSpec): number {
  return spec.kind === 'gray' ? spec.bits : spec.levels[0] + spec.levels[1] + spec.levels[2];
}

export function paletteLevels(spec: PaletteSpec): readonly [number, number, number] {
  return spec.kind === 'gray' ? [spec.bits, spec.bits, spec.bits] : spec.levels;
}

/** Build the flat RGBA lookup table for a palette. */
export function buildPaletteLut(spec: PaletteSpec): Uint8Array {
  const bits = paletteBits(spec);
  const size = 1 << bits;
  const lut = new Uint8Array(size * 4);

  if (spec.kind === 'gray') {
    for (let i = 0; i < size; i++) {
      const v = expandLevel(i, spec.bits);
      lut[i * 4] = v;
      lut[i * 4 + 1] = v;
      lut[i * 4 + 2] = v;
      lut[i * 4 + 3] = 255;
    }
    return lut;
  }

  const [lr, lg, lb] = spec.levels;
  const gm = (1 << lg) - 1;
  const bm = (1 << lb) - 1;
  for (let d = 0; d < size; d++) {
    const ri = d >> (lg + lb);
    const gi = (d >> lb) & gm;
    const bi = d & bm;
    lut[d * 4] = expandLevel(ri, lr);
    lut[d * 4 + 1] = expandLevel(gi, lg);
    lut[d * 4 + 2] = expandLevel(bi, lb);
    lut[d * 4 + 3] = 255;
  }
  return lut;
}

/** Per-channel byte -> level index tables, precomputed for speed. */
export interface QuantizeTables {
  r: Uint8Array;
  g: Uint8Array;
  b: Uint8Array;
}

export function buildQuantizeTables(spec: PaletteSpec): QuantizeTables {
  const levels = paletteLevels(spec);
  const table = (bits: number): Uint8Array => {
    const t = new Uint8Array(256);
    for (let v = 0; v < 256; v++) t[v] = quantizeChannel(v, bits);
    return t;
  };
  return { r: table(levels[0]), g: table(levels[1]), b: table(levels[2]) };
}

export const UNIVERSE_DEFINITIONS: readonly UniverseDefinition[] = [
  {
    id: 'lumen',
    name: 'Lumen',
    tagline: 'Kệ mặc định — 48×48, 256 màu.',
    width: 48,
    height: 48,
    palette: { kind: 'rgb', levels: [3, 3, 2] },
  },
  {
    id: 'noir',
    name: 'Noir',
    tagline: 'Đơn sắc 1-bit — 64×64, chỉ hai màu.',
    width: 64,
    height: 64,
    palette: { kind: 'gray', bits: 1 },
  },
  {
    id: 'silver',
    name: 'Silver',
    tagline: 'Thang xám 16 bậc — 48×48.',
    width: 48,
    height: 48,
    palette: { kind: 'gray', bits: 4 },
  },
  {
    id: 'aurora',
    name: 'Aurora',
    tagline: 'Bảng màu 64 màu — 96×96, nhiều sắc độ hơn.',
    width: 96,
    height: 96,
    palette: { kind: 'rgb', levels: [2, 2, 2] },
  },
  {
    id: 'atlas',
    name: 'Atlas',
    tagline: '4096 màu — 128×128, dành cho ảnh thật.',
    width: 128,
    height: 128,
    palette: { kind: 'rgb', levels: [4, 4, 4] },
  },
  {
    id: 'babel',
    name: 'Babel',
    tagline: 'Đúng kích thước Babel Image Archives — 640×416, 4096 màu.',
    width: 640,
    height: 416,
    palette: { kind: 'rgb', levels: [4, 4, 4] },
    heavy: true,
  },
];

const LN_10 = Math.log(10);

export function resolveUniverse(def: UniverseDefinition): Universe {
  const bitsPerPixel = paletteBits(def.palette);
  const paletteSize = 1 << bitsPerPixel;
  const pixelCount = def.width * def.height;
  const addressLength = Math.ceil((pixelCount * bitsPerPixel) / 4);
  return {
    ...def,
    bitsPerPixel,
    paletteSize,
    pixelCount,
    addressLength,
    levels: paletteLevels(def.palette),
    gray: def.palette.kind === 'gray',
    paletteLut: buildPaletteLut(def.palette),
    magnitudeLog10: (pixelCount * bitsPerPixel * Math.LN2) / LN_10,
  };
}

export const UNIVERSES: readonly Universe[] = UNIVERSE_DEFINITIONS.map(resolveUniverse);

const BY_ID = new Map(UNIVERSES.map((u) => [u.id, u]));

export function getUniverse(id: string | null | undefined): Universe | undefined {
  if (!id) return undefined;
  return BY_ID.get(id.toLowerCase());
}

export function defaultUniverse(): Universe {
  return BY_ID.get('lumen')!;
}

/** Format a magnitude like 10^5.549 for display. */
export function formatMagnitude(log10: number): string {
  if (log10 < 6) return Math.round(10 ** log10).toLocaleString('vi-VN');
  const rounded = log10 >= 1000 ? Math.round(log10) : Math.round(log10 * 10) / 10;
  return `10^${rounded.toLocaleString('vi-VN')}`;
}

export function describeUniverse(u: Universe): string {
  return `${u.width}×${u.height} · ${u.paletteSize.toLocaleString('vi-VN')} màu · ${u.bitsPerPixel} bit/điểm ảnh`;
}
