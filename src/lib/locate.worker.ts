/**
 * Worker that decodes the upload and computes its location off the main thread,
 * so a 12-megapixel photo does not freeze the page.
 *
 * Falls back to the main thread automatically when OffscreenCanvas or
 * createImageBitmap is unavailable in workers (see browser.ts).
 */

import { getUniverse } from '../core/palette.ts';
import { locateFromRgba, type LocatePayload } from './locate.ts';
import type { FitMode, RgbaImage } from '../core/decode.ts';

export interface LocateRequest {
  file: Blob;
  universeId: string;
  mode: FitMode;
}

export type LocateResponse = { ok: true; payload: LocatePayload } | { ok: false; error: string };

interface WorkerScope {
  onmessage: ((event: MessageEvent<LocateRequest>) => void) | null;
  postMessage: (message: LocateResponse, transfer?: Transferable[]) => void;
}

const scope = self as unknown as WorkerScope;

async function decodeInWorker(file: Blob): Promise<RgbaImage> {
  if (typeof createImageBitmap !== 'function') throw new Error('createImageBitmap không khả dụng trong worker.');
  if (typeof OffscreenCanvas === 'undefined') throw new Error('OffscreenCanvas không khả dụng trong worker.');
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;
  try {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D không khả dụng trong worker.');
    context.drawImage(bitmap, 0, 0);
    const data = context.getImageData(0, 0, width, height).data;
    return { width, height, data };
  } finally {
    bitmap.close();
  }
}

scope.onmessage = (event: MessageEvent<LocateRequest>) => {
  const request = event.data;
  void (async () => {
    try {
      const universe = getUniverse(request.universeId);
      if (!universe) throw new Error(`Kệ không tồn tại: ${request.universeId}`);
      const source = await decodeInWorker(request.file);
      const payload = locateFromRgba(universe, source, request.mode);
      scope.postMessage({ ok: true, payload }, [payload.digits.buffer]);
    } catch (error) {
      scope.postMessage({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  })();
};
