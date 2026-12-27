// The shapes of the zones: is a spot in one, and how far is it from a border.
import type { Point } from '../atlas/model.ts';

export const edges = (ring: Point[]): [Point, Point][] => ring.map((p, i) => [p, ring[(i + 1) % ring.length]]);

/** Even-odd: a hole's ring counts out what its outer ring counted in. */
export function inside(x: number, y: number, shapes: Point[][]): boolean {
  let hit = false;
  for (const ring of shapes)
    for (const [[x1, y1], [x2, y2]] of edges(ring))
      if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) hit = !hit;
  return hit;
}

/** How far a spot is from the nearest border of a shape. */
export function distance(x: number, y: number, shapes: Point[][]): number {
  let best = Infinity;
  for (const ring of shapes)
    for (const [[x1, y1], [x2, y2]] of edges(ring)) {
      const dx = x2 - x1,
        dy = y2 - y1,
        t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - x1 - t * dx, y - y1 - t * dy));
    }
  return best;
}
