import { describe, expect, it } from 'vitest';
import { compositeOnColor, decimateCrop, fitImage, resampleArea, type RgbaImage } from '../src/core/decode.ts';
import { getUniverse } from '../src/core/palette.ts';
import { rgbaToDigits } from '../src/core/mapper.ts';
import { digitsToAddress } from '../src/core/address.ts';

function solid(w: number, h: number, rgb: [number, number, number]): RgbaImage {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = rgb[0];
    data[i * 4 + 1] = rgb[1];
    data[i * 4 + 2] = rgb[2];
    data[i * 4 + 3] = 255;
  }
  return { width: w, height: h, data };
}

function pixel(img: RgbaImage, x: number, y: number): [number, number, number, number] {
  const o = (y * img.width + x) * 4;
  return [img.data[o], img.data[o + 1], img.data[o + 2], img.data[o + 3]];
}

describe('deterministic resampling', () => {
  it('keeps a solid colour when upscaling', () => {
    const src = solid(2, 2, [10, 20, 30]);
    const out = resampleArea(src, 8, 8, { x: 0, y: 0, width: 2, height: 2 });
    for (const [r, g, b, a] of [pixel(out, 0, 0), pixel(out, 7, 7), pixel(out, 3, 5)]) {
      expect([r, g, b, a]).toEqual([10, 20, 30, 255]);
    }
  });

  it('area-averages when downscaling', () => {
    const src: RgbaImage = {
      width: 2,
      height: 2,
      data: Uint8ClampedArray.from([0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 255, 0, 0, 0, 255]),
    };
    const out = resampleArea(src, 1, 1, { x: 0, y: 0, width: 2, height: 2 });
    const [r, g, b] = pixel(out, 0, 0);
    expect(Math.abs(r - 128)).toBeLessThanOrEqual(1);
    expect(r).toBe(g);
    expect(g).toBe(b);
  });

  it('is deterministic', () => {
    const src = solid(37, 19, [90, 40, 200]);
    const a = resampleArea(src, 48, 48, { x: 3, y: 2, width: 30, height: 15 });
    const b = resampleArea(src, 48, 48, { x: 3, y: 2, width: 30, height: 15 });
    expect(Array.from(a.data)).toEqual(Array.from(b.data));
  });

  it('cover crops the centre and fills the grid', () => {
    const src = solid(80, 20, [255, 0, 0]);
    const out = fitImage(src, 20, 20, 'cover');
    expect(out.width).toBe(20);
    expect(out.height).toBe(20);
    expect(out.crop).toEqual({ x: 30, y: 0, width: 20, height: 20 });
    expect(pixel(out, 0, 0)).toEqual([255, 0, 0, 255]);
  });

  it('keeps the fractional centre and area for a very thin cover crop', () => {
    const src = solid(1, 2, [0, 0, 0]);
    src.data.set([255, 255, 255, 255], 4);
    const out = fitImage(src, 4, 1, 'cover');
    expect(out.crop).toEqual({ x: 0, y: 0.875, width: 1, height: 0.25 });
    expect(pixel(out, 0, 0)).toEqual([128, 128, 128, 255]);
    expect(pixel(out, 3, 0)).toEqual([128, 128, 128, 255]);
  });

  it('contain letterboxes on black', () => {
    const src = solid(40, 20, [255, 255, 255]);
    const out = fitImage(src, 20, 20, 'contain');
    expect(pixel(out, 10, 0)).toEqual([0, 0, 0, 255]); // letterbox row
    expect(pixel(out, 10, 10)).toEqual([255, 255, 255, 255]); // content row
  });

  it('stretch maps the whole source', () => {
    const src = solid(30, 10, [1, 2, 3]);
    const out = fitImage(src, 16, 16, 'stretch');
    expect(out.crop).toEqual({ x: 0, y: 0, width: 30, height: 10 });
    expect(pixel(out, 0, 0)).toEqual([1, 2, 3, 255]);
  });

  it('composites transparency over the background', () => {
    const src: RgbaImage = {
      width: 1,
      height: 1,
      data: Uint8ClampedArray.from([255, 0, 0, 0]),
    };
    expect(pixel(compositeOnColor(src, [0, 0, 0]), 0, 0)).toEqual([0, 0, 0, 255]);
  });

  it('search on a rendered image finds the same location', () => {
    // render a simple synthetic image through a universe, then "search" it back
    const u = getUniverse('lumen')!;
    const src = solid(96, 96, [12, 200, 45]);
    const fit = fitImage(src, u.width, u.height, 'cover');
    const digits = rgbaToDigits(u, fit.data);
    const address = digitsToAddress(u, digits);
    // the quantised image is stable: searching the quantised image yields the same address
    const quantised: RgbaImage = { width: u.width, height: u.height, data: new Uint8ClampedArray(u.pixelCount * 4) };
    const lut = u.paletteLut;
    for (let i = 0; i < u.pixelCount; i++) {
      const o = digits[i] * 4;
      quantised.data[i * 4] = lut[o];
      quantised.data[i * 4 + 1] = lut[o + 1];
      quantised.data[i * 4 + 2] = lut[o + 2];
      quantised.data[i * 4 + 3] = 255;
    }
    const again = digitsToAddress(u, rgbaToDigits(u, fitImage(quantised, u.width, u.height, 'stretch').data));
    expect(again).toBe(address);
  });
});

describe('optimised path (alpha-aware + integer decimation)', () => {
  it('composites a single semi-transparent pixel over black correctly', () => {
    const src: RgbaImage = { width: 1, height: 1, data: Uint8ClampedArray.from([255, 0, 0, 128]) };
    const out = resampleArea(src, 1, 1, { x: 0, y: 0, width: 1, height: 1 });
    expect(Array.from(pixel(out, 0, 0))).toEqual([128, 0, 0, 255]);
  });

  it('averages mixed opaque and transparent pixels against the background', () => {
    const src: RgbaImage = {
      width: 2,
      height: 1,
      data: Uint8ClampedArray.from([0, 0, 0, 255, 0, 0, 0, 0]),
    };
    const out = fitImage(src, 1, 1, 'stretch', [255, 255, 255]);
    // half opaque black, half fully transparent over white
    expect(Array.from(pixel(out, 0, 0))).toEqual([128, 128, 128, 255]);
  });

  it('decimates with a box filter and keeps a solid colour exact', () => {
    const src = solid(400, 300, [12, 200, 45]);
    const decimated = decimateCrop(src, { x: 0, y: 0, width: 400, height: 300 }, 11);
    expect(decimated.width).toBe(Math.ceil(400 / 11));
    expect(decimated.height).toBe(Math.ceil(300 / 11));
    for (const [r, g, b, a] of [pixel(decimated, 0, 0), pixel(decimated, 5, 5)]) {
      expect([r, g, b, a]).toEqual([12, 200, 45, 255]);
    }
  });

  it('is deterministic for a large source with fractional coverage', () => {
    const src = solid(900, 700, [90, 40, 200]);
    const a = fitImage(src, 48, 48, 'cover');
    const b = fitImage(src, 48, 48, 'cover');
    expect(Array.from(a.data)).toEqual(Array.from(b.data));
  });

  it.each([4, 5])('keeps distinct pixels in a %i× nearest-upscaled plate', (scale) => {
    const src = solid(2 * scale, scale, [0, 0, 0]);
    for (let y = 0; y < src.height; y++) {
      for (let x = scale; x < src.width; x++) {
        src.data.set([255, 255, 255, 255], (y * src.width + x) * 4);
      }
    }
    const out = fitImage(src, 2, 1, 'stretch');
    expect(Array.from(out.data)).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });

  it('weights a partial edge block by the area it actually covers', () => {
    const src = solid(5, 5, [0, 0, 0]);
    src.data.set([255, 255, 255, 255], (5 * 5 - 1) * 4);
    expect(pixel(fitImage(src, 1, 1), 0, 0)).toEqual([10, 10, 10, 255]);
  });
});
