/**
 * Core types for the Image Library of Babel.
 *
 * A universe is a fixed pixel grid plus a fixed palette. Its address space is
 * `paletteSize ^ pixelCount`, which is exactly the set of every possible image
 * of that grid in that palette. The address string is the big-endian hexadecimal
 * rendering of that number — therefore address <-> image is a bijection.
 */

export type PaletteSpec =
  | { kind: 'rgb'; levels: readonly [number, number, number] }
  | { kind: 'gray'; bits: number };

export interface UniverseDefinition {
  /** stable url-safe id, e.g. "lumen" */
  id: string;
  /** display name */
  name: string;
  /** one-line description */
  tagline: string;
  width: number;
  height: number;
  palette: PaletteSpec;
  /** true when rendering is expensive on low-end devices */
  heavy?: boolean;
}

export interface Universe extends UniverseDefinition {
  /** bits used by one pixel (digit) */
  bitsPerPixel: number;
  /** number of palette entries = 2 ** bitsPerPixel */
  paletteSize: number;
  /** width * height */
  pixelCount: number;
  /** digits of the address string: ceil(pixelCount * bitsPerPixel / 4) */
  addressLength: number;
  /** per-channel bit depths, grey is replicated on all three channels */
  levels: readonly [number, number, number];
  gray: boolean;
  /** paletteSize * 4 RGBA bytes */
  paletteLut: Uint8Array;
  /** log10 of the number of distinct images in this universe */
  magnitudeLog10: number;
}

export type SegmentKey = 'hexagon' | 'wall' | 'shelf' | 'volume' | 'page';

export interface AddressSegment {
  key: SegmentKey;
  /** Vietnamese label, the Borges term */
  label: string;
  start: number;
  end: number;
  chars: string;
}

export class AddressError extends Error {
  readonly code: 'length' | 'alphabet' | 'canonical' | 'empty';
  constructor(code: AddressError['code'], message: string) {
    super(message);
    this.name = 'AddressError';
    this.code = code;
  }
}
