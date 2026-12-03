import { describe, expect, it } from 'vitest';
import { decodePng, encodePng } from '../cli/png.ts';

describe('PNG codec', () => {
  it('round-trips RGBA pixels', () => {
    const width = 13;
    const height = 7;
    const rgba = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      rgba[i * 4] = (i * 7) & 0xff;
      rgba[i * 4 + 1] = (i * 13) & 0xff;
      rgba[i * 4 + 2] = (i * 29) & 0xff;
      rgba[i * 4 + 3] = 255;
    }
    const png = encodePng(rgba, width, height);
    expect(Array.from(png.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    const decoded = decodePng(png);
    expect(decoded.width).toBe(width);
    expect(decoded.height).toBe(height);
    expect(Array.from(decoded.data)).toEqual(Array.from(rgba));
  });

  it('rejects non-PNG bytes', () => {
    expect(() => decodePng(Uint8Array.from([1, 2, 3, 4]))).toThrow();
  });

  it('keeps packed palette indices and their transparency values', () => {
    // Two 1-bit indices, with a red opaque entry and a green translucent entry.
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABAQMAAADO7O3JAAAABlBMVEX/AAAA/wDSh+9xAAAAAnRSTlP/QJNrcdoAAAAKSURBVHicY3AAAABCAEEpN/TvAAAAAElFTkSuQmCC', 'base64');
    expect(Array.from(decodePng(png).data)).toEqual([255, 0, 0, 255, 0, 255, 0, 64]);
  });

  it('compares a packed grayscale transparent key before expanding it', () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABAgAAAACb+Tj3AAAAAnRSTlMAAQGU/a4AAAAKSURBVHicY0gAAABiAGGxmHnyAAAAAElFTkSuQmCC', 'base64');
    expect(Array.from(decodePng(png).data)).toEqual([85, 85, 85, 0, 170, 170, 170, 255]);
  });

  it('compares all 16 bits of a truecolor transparent key', () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABEAIAAAAr0DSeAAAABnRSTlMTETIzRFVFf40PAAAAEklEQVR4nGMQFjQydgkVFgKRAAzoAkZpFsbfAAAAAElFTkSuQmCC', 'base64');
    expect(Array.from(decodePng(png).data)).toEqual([19, 50, 68, 0, 19, 50, 68, 255]);
  });

  it('rejects a missing end chunk and a bad checksum', () => {
    const png = encodePng([255, 0, 0, 128], 1, 1);
    expect(() => decodePng(png.slice(0, -12))).toThrow('Incomplete PNG');
    png[png.length - 1] ^= 1;
    expect(() => decodePng(png)).toThrow('checksum');
  });
});
