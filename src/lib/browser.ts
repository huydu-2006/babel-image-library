/**
 * Browser-only helpers: canvas rendering, file decoding, thumbnails, data URLs,
 * and the upload-search client that runs the heavy pass in a worker when the
 * browser supports it.
 *
 * The engine itself (src/core) never touches the DOM.
 */

import type { FitMode, RgbaImage } from '../core/decode.ts';
import { digitsToRgba } from '../core/mapper.ts';
import { getUniverse } from '../core/palette.ts';
import { locateFromRgba, type LocatePayload } from './locate.ts';
import type { LocateResponse } from './locate.worker.ts';
import type { Universe } from '../core/types.ts';

function imageDataOf(rgba: Uint8ClampedArray, width: number, height: number): ImageData {
  return new ImageData(rgba as unknown as Uint8ClampedArray<ArrayBuffer>, width, height);
}

export function renderDigitsToCanvas(u: Universe, digits: ArrayLike<number>, canvas: HTMLCanvasElement | OffscreenCanvas): Uint8ClampedArray {
  const rgba = digitsToRgba(u, digits);
  const target = canvas as HTMLCanvasElement;
  target.width = u.width;
  target.height = u.height;
  const ctx = target.getContext('2d') as CanvasRenderingContext2D | null;
  if (!ctx) throw new Error('Canvas 2D không khả dụng.');
  ctx.putImageData(imageDataOf(rgba, u.width, u.height), 0, 0);
  return rgba;
}

function canvasFromRgba(img: RgbaImage): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D không khả dụng.');
  ctx.putImageData(imageDataOf(img.data, img.width, img.height), 0, 0);
  return canvas;
}

export function rgbaToDataURL(img: RgbaImage, type = 'image/png'): string {
  return canvasFromRgba(img).toDataURL(type);
}

export function digitsToDataURL(u: Universe, digits: ArrayLike<number>): string {
  return rgbaToDataURL({ width: u.width, height: u.height, data: digitsToRgba(u, digits) });
}

/** Small PNG for history strips / bookmarks (never the full plate). */
export function digitsToThumbnail(u: Universe, digits: ArrayLike<number>, maxSide = 64): string {
  const full = canvasFromRgba({ width: u.width, height: u.height, data: digitsToRgba(u, digits) });
  const scale = Math.min(1, maxSide / Math.max(u.width, u.height));
  const w = Math.max(1, Math.round(u.width * scale));
  const h = Math.max(1, Math.round(u.height * scale));
  const thumb = document.createElement('canvas');
  thumb.width = w;
  thumb.height = h;
  const ctx = thumb.getContext('2d');
  if (!ctx) return full.toDataURL('image/png');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(full, 0, 0, w, h);
  return thumb.toDataURL('image/png');
}

async function decodeViaBitmap(source: Blob, signal?: AbortSignal): Promise<RgbaImage> {
  const bitmap = await createImageBitmap(source);
  try {
    signal?.throwIfAborted();
    const { width, height } = bitmap;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D không khả dụng.');
    ctx.drawImage(bitmap, 0, 0);
    const data = ctx.getImageData(0, 0, width, height).data;
    return { width, height, data };
  } finally {
    bitmap.close();
  }
}

/**
 * Fallback for formats `createImageBitmap` refuses (SVG in some browsers, HEIC in
 * Safari, …): let the browser's own <img> decoder draw it, then read the pixels.
 * The resampling stays ours, so determinism is unchanged.
 */
async function decodeViaImageElement(source: Blob, signal?: AbortSignal): Promise<RgbaImage> {
  const url = URL.createObjectURL(source);
  const image = new Image();
  const stopLoading = () => image.removeAttribute('src');
  signal?.addEventListener('abort', stopLoading, { once: true });
  try {
    signal?.throwIfAborted();
    image.src = url;
    await image.decode();
    signal?.throwIfAborted();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    if (!width || !height) throw new Error('Ảnh không có kích thước.');
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D không khả dụng.');
    ctx.drawImage(image, 0, 0);
    return { width, height, data: ctx.getImageData(0, 0, width, height).data };
  } finally {
    signal?.removeEventListener('abort', stopLoading);
    URL.revokeObjectURL(url);
  }
}

/** Decode any browser-supported image file/blob into raw RGBA at its native size. */
export async function decodeImageSource(source: Blob, signal?: AbortSignal): Promise<RgbaImage> {
  signal?.throwIfAborted();
  try {
    return await decodeViaBitmap(source, signal);
  } catch {
    signal?.throwIfAborted();
    return decodeViaImageElement(source, signal);
  }
}

/** Main-thread path: decode -> deterministic fit -> quantise -> address. */
export async function locateImage(u: Universe, file: Blob, mode: FitMode = 'stretch', signal?: AbortSignal): Promise<LocatePayload> {
  const source = await decodeImageSource(file, signal);
  signal?.throwIfAborted();
  return locateFromRgba(u, source, mode);
}

export interface LocateRuntimeResult extends LocatePayload {
  viaWorker: boolean;
  milliseconds: number;
}

const WORKER_TIMEOUT_MS = 30_000;

async function locateInWorker(u: Universe, file: Blob, mode: FitMode, signal?: AbortSignal): Promise<LocatePayload> {
  const worker = new Worker(new URL('./locate.worker.ts', import.meta.url), { type: 'module' });
  let timer: number | undefined;
  let abort: (() => void) | undefined;

  try {
    return await new Promise<LocatePayload>((resolve, reject) => {
      timer = window.setTimeout(() => reject(new Error('Worker quá thời gian.')), WORKER_TIMEOUT_MS);
      abort = () => reject(signal?.reason);
      signal?.addEventListener('abort', abort, { once: true });
      worker.onmessage = (event: MessageEvent<LocateResponse>) => {
        if (event.data.ok) resolve(event.data.payload);
        else reject(new Error(event.data.error));
      };
      worker.onerror = (event) => {
        event.preventDefault();
        reject(new Error(event.message || 'Worker lỗi.'));
      };
      worker.onmessageerror = () => reject(new Error('Không đọc được kết quả từ worker.'));
      worker.postMessage({ file, universeId: u.id, mode });
    });
  } finally {
    window.clearTimeout(timer);
    if (abort) signal?.removeEventListener('abort', abort);
    worker.terminate();
  }
}

/**
 * Upload search with a worker when available, main thread otherwise.
 * Both paths share `locateFromRgba` and return the same address for the same decoded pixels.
 */
export async function locateImageAsync(
  u: Universe,
  file: Blob,
  mode: FitMode = 'stretch',
  signal?: AbortSignal,
): Promise<LocateRuntimeResult> {
  signal?.throwIfAborted();
  const started = performance.now();
  if (typeof Worker === 'function' && getUniverse(u.id) === u) {
    try {
      const payload = await locateInWorker(u, file, mode, signal);
      signal?.throwIfAborted();
      return { ...payload, viaWorker: true, milliseconds: performance.now() - started };
    } catch {
      signal?.throwIfAborted();
    }
  }
  const payload = await locateImage(u, file, mode, signal);
  return { ...payload, viaWorker: false, milliseconds: performance.now() - started };
}
