// The Detailed View on the world map: where a place's picture goes on it, and how large. No screen code: tools/data.ts
// writes the list of pictures (`details` in public/data/drafts.json), and src/scripts/atlas/details.ts puts them on the map.
import { placeSpot } from './actions.ts';
import type { Atlas, Point } from './model.ts';

/** One picture of a place. A point of its layout is at (point - from) x scale on it, in units of which it has `size`. */
export interface Detail { file: string; from: Point; scale: number; size: Point;
  /** A town inside its mountain is seen from outside; this is the picture of what's in there. */
  inside?: string }
/** By kind of picture (pixel, minimal, …), then by place. */
export type Details = Record<string, Record<string, Detail>>;

/** Where the picture's middle is on the world map, its size there, and the least it is on the screen, in pixels across. */
export interface Town { at: Point; size: Point; least: number }

/** A village is a dot on the world map (460 m on a map of 1.5 km a unit), so its picture has a size that can be read instead of its true one. */
export const VILLAGE = { village: 44, unnamed: 28 };

export function townOf(atlas: Atlas, id: string, { from, scale, size }: Omit<Detail, 'file' | 'inside'>): Town | null {
  const frame = atlas.frame(id), spot = placeSpot(atlas, id);
  if (!frame || !spot) return null;
  if (frame.space === 'local') {
    const unnamed = id.startsWith('unnamed-'), w = unnamed ? VILLAGE.unnamed : VILLAGE.village;
    return { at: spot, size: [w, (w * size[1]) / size[0]], least: unnamed ? 16 : 26 };
  }
  const middle: Point = [from[0] + size[0] / 2 / scale, from[1] + size[1] / 2 / scale], [w, h] = [size[0] / scale, size[1] / scale];
  if (frame.space === 'world') return { at: middle, size: [w, h], least: 60 };
  const m = frame.on_map as number[] | undefined; // a picture turned and stretched onto the map: it stays upright here, at the same size
  if (!m) return null;
  const by = Math.sqrt(Math.abs(m[0] * m[4] - m[1] * m[3]));
  return { at: [m[0] * middle[0] + m[1] * middle[1] + m[2], m[3] * middle[0] + m[4] * middle[1] + m[5]], size: [w * by, h * by], least: 60 };
}

/** How solid a picture is at a pixel, 0 to 1: it fades out towards a rounded border, so it lies on the map without an edge. */
export function fade(x: number, y: number, w: number, h: number): number {
  const u = ((x + 0.5) / w) * 2 - 1, v = ((y + 0.5) / h) * 2 - 1, out = (u ** 4 + v ** 4) ** 0.25; // 0 in the middle, 1 on the border
  const t = Math.min(1, Math.max(0, (1 - out) / 0.32));
  return t * t * (3 - 2 * t);
}

/** How many places with a layout have a picture of this kind. Pixel art is drawn from the layout, so it's never missing. */
export function counted(atlas: Atlas, details: Details, kind: string): { have: string[]; of: number } {
  const all = atlas.layouts();
  return { have: kind === 'pixel' ? all : all.filter((id) => details[kind]?.[id]), of: all.length };
}
/** The warning of a kind of picture that some places don't have (Deovandski's words, 2026-12-25). */
export const MISSING = '(!) Several missing artwork';
