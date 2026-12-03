/**
 * Dependency-free codec for non-interlaced PNGs.
 * Used by the CLI so the engine can be exercised without a browser.
 */

import { deflateSync, inflateSync } from 'node:zlib';

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out, 4, 8 + data.length);
  view.setUint32(8 + data.length, crc);
  return out;
}

/** Encode RGBA bytes as an 8-bit RGBA PNG (filter type 0 on every row). */
export function encodePng(rgba: ArrayLike<number>, width: number, height: number): Uint8Array {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      width > 0x7fffffff || height > 0x7fffffff) {
    throw new Error('encodePng: invalid PNG dimensions');
  }
  if (rgba.length !== width * height * 4) throw new Error('encodePng: RGBA buffer mismatch');
  const raw = new Uint8Array(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < width; x++) {
      const s = (y * width + x) * 4;
      const d = rowStart + 1 + x * 4;
      raw[d] = rgba[s];
      raw[d + 1] = rgba[s + 1];
      raw[d + 2] = rgba[s + 2];
      raw[d + 3] = rgba[s + 3];
    }
  }
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width);
  dv.setUint32(4, height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  const parts = [SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', new Uint8Array(idat)), chunk('IEND', new Uint8Array(0))];
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export interface DecodedPng {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const DEPTHS: Record<number, readonly number[]> = {
  0: [1, 2, 4, 8, 16],
  2: [8, 16],
  3: [1, 2, 4, 8],
  4: [8, 16],
  6: [8, 16],
};

/** Decode non-interlaced grayscale, truecolor or indexed PNGs into RGBA bytes. */
export function decodePng(bytes: Uint8Array): DecodedPng {
  for (let i = 0; i < 8; i++) {
    if (bytes[i] !== SIGNATURE[i]) throw new Error('Not a PNG file.');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 8;
  let colorType = 6;
  let interlace = 0;
  let palette: Uint8Array | null = null;
  let transparency: Uint8Array | null = null;
  let ended = false;
  const idat: Uint8Array[] = [];

  while (offset < bytes.length) {
    if (bytes.length - offset < 12) throw new Error('Truncated PNG chunk.');
    const length = view.getUint32(offset);
    const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > bytes.length) throw new Error(`Truncated PNG chunk ${type}.`);
    if (crc32(bytes, offset + 4, dataEnd) !== view.getUint32(dataEnd)) throw new Error(`Invalid PNG checksum for ${type}.`);
    if (offset === 8 && type !== 'IHDR') throw new Error('PNG must start with IHDR.');
    if (type === 'IHDR') {
      if (offset !== 8 || length !== 13) throw new Error('Invalid PNG IHDR.');
      width = view.getUint32(dataStart);
      height = view.getUint32(dataStart + 4);
      bitDepth = bytes[dataStart + 8];
      colorType = bytes[dataStart + 9];
      if (bytes[dataStart + 10] !== 0 || bytes[dataStart + 11] !== 0) throw new Error('Unsupported PNG encoding.');
      interlace = bytes[dataStart + 12];
    } else if (type === 'PLTE') {
      if (length === 0 || length > 768 || length % 3 !== 0) throw new Error('Invalid PNG palette.');
      palette = bytes.subarray(dataStart, dataEnd);
    } else if (type === 'tRNS') {
      transparency = bytes.subarray(dataStart, dataEnd);
    } else if (type === 'IDAT') {
      idat.push(bytes.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      if (length !== 0) throw new Error('Invalid PNG IEND.');
      ended = true;
      break;
    }
    offset = dataEnd + 4;
  }
  if (interlace !== 0) throw new Error('Interlaced PNG is not supported.');
  if (!width || !height || width > 0x7fffffff || height > 0x7fffffff) throw new Error('Invalid PNG dimensions.');
  if (!ended || idat.length === 0) throw new Error('Incomplete PNG.');
  if (!DEPTHS[colorType]?.includes(bitDepth)) throw new Error('Unsupported PNG colour type or bit depth.');
  if (colorType === 3 && (!palette || palette.length / 3 > 2 ** bitDepth)) throw new Error('Invalid indexed PNG palette.');
  let transparentColor: number[] = [];
  if (transparency) {
    if (colorType === 3 && palette) {
      if (transparency.length > palette.length / 3) throw new Error('Invalid PNG transparency table.');
    } else {
      const sampleCount = colorType === 0 ? 1 : colorType === 2 ? 3 : 0;
      if (!sampleCount || transparency.length !== sampleCount * 2) throw new Error('Invalid PNG transparent colour.');
      const colors = new DataView(transparency.buffer, transparency.byteOffset, transparency.byteLength);
      transparentColor = Array.from({ length: sampleCount }, (_, index) => colors.getUint16(index * 2));
    }
  }

  const channels = CHANNELS[colorType];
  const bpp = Math.max(1, Math.ceil((channels * bitDepth) / 8));
  const rowBytes = Math.ceil((width * channels * bitDepth) / 8);
  const stride = rowBytes + 1;
  const rawLength = height * stride;
  if (!Number.isSafeInteger(rawLength) || !Number.isSafeInteger(width * height * 4)) throw new Error('PNG is too large.');

  const compressed = new Uint8Array(idat.reduce((n, c) => n + c.length, 0));
  let p = 0;
  for (const c of idat) {
    compressed.set(c, p);
    p += c.length;
  }
  const raw = inflateSync(compressed, { maxOutputLength: rawLength });
  if (raw.length !== rawLength) throw new Error('PNG scanline length does not match its dimensions.');

  const out = new Uint8ClampedArray(width * height * 4);
  let prevRow = new Uint8Array(rowBytes);
  let curRow = new Uint8Array(rowBytes);
  const toByte = (value: number) => {
    if (bitDepth === 16) return value >>> 8;
    return bitDepth === 8 ? value : Math.round((value * 255) / ((1 << bitDepth) - 1));
  };

  for (let y = 0; y < height; y++) {
    const filter = raw[y * stride];
    const srcStart = y * stride + 1;
    for (let i = 0; i < rowBytes; i++) {
      const x = raw[srcStart + i];
      const a = i >= bpp ? curRow[i - bpp] : 0;
      const b = prevRow[i];
      const c = i >= bpp ? prevRow[i - bpp] : 0;
      let value = x;
      switch (filter) {
        case 0:
          value = x;
          break;
        case 1:
          value = (x + a) & 0xff;
          break;
        case 2:
          value = (x + b) & 0xff;
          break;
        case 3:
          value = (x + ((a + b) >> 1)) & 0xff;
          break;
        case 4:
          value = (x + paeth(a, b, c)) & 0xff;
          break;
        default:
          throw new Error(`Unsupported PNG filter ${filter}.`);
      }
      curRow[i] = value;
    }

    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (colorType === 3 && palette) {
        const index = sample(curRow, x, bitDepth);
        const entry = index * 3;
        if (entry >= palette.length) throw new Error('PNG palette index out of range.');
        out[o] = palette[entry];
        out[o + 1] = palette[entry + 1];
        out[o + 2] = palette[entry + 2];
        out[o + 3] = transparency?.[index] ?? 255;
      } else if (colorType === 0 || colorType === 4) {
        const gray = sample(curRow, x * channels, bitDepth);
        const v = toByte(gray);
        out[o] = v;
        out[o + 1] = v;
        out[o + 2] = v;
        const alpha = gray === transparentColor[0] ? 0 : 255;
        out[o + 3] = colorType === 4 ? toByte(sample(curRow, x * channels + 1, bitDepth)) : alpha;
      } else {
        const i = x * channels;
        const r = sample(curRow, i, bitDepth);
        const g = sample(curRow, i + 1, bitDepth);
        const b = sample(curRow, i + 2, bitDepth);
        out[o] = toByte(r);
        out[o + 1] = toByte(g);
        out[o + 2] = toByte(b);
        const isTransparent = r === transparentColor[0] && g === transparentColor[1] && b === transparentColor[2];
        const alpha = isTransparent ? 0 : 255;
        out[o + 3] = colorType === 6 ? toByte(sample(curRow, i + 3, bitDepth)) : alpha;
      }
    }

    [prevRow, curRow] = [curRow, prevRow];
  }

  return { width, height, data: out };
}

/** Read the raw sample so palette indices and transparent-color keys keep their original values. */
function sample(row: Uint8Array, index: number, bitDepth: number): number {
  if (bitDepth === 8) return row[index];
  if (bitDepth === 16) return (row[index * 2] << 8) | row[index * 2 + 1];
  // sub-byte depths (1, 2, 4) — only used for grey / palette images
  const bitIndex = index * bitDepth;
  const byteIndex = Math.floor(bitIndex / 8);
  const shift = 8 - bitDepth - (bitIndex & 7);
  return (row[byteIndex] >> shift) & ((1 << bitDepth) - 1);
}
