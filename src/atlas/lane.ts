// The chevrons that ride along a trip on the map. The line can be thousands of screens long for somebody who is close to
// one street of it, so only the part that is on the screen is worked out. No screen code.
import type { Point } from './model.ts';

export interface Riding {
  /** The part of the map on the screen. */
  box: [number, number, number, number];
  /** Between two chevrons, and how large one is, both in units of the map. */
  gap: number;
  size: number;
  /** How far the first one has come, less than one gap. */
  shift: number;
  /** How much of the line is drawn so far, 0 to 1. */
  shown: number;
}
export const lengthOf = (points: Point[]): number =>
  points.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - points[i][0], p[1] - points[i][1]), 0);

/** The first part of a line, 0 to 1. */
export function cut(points: Point[], part: number): Point[] {
  if (part >= 1) return points;
  let left = lengthOf(points) * part;
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long >= left) {
      const k = long ? left / long : 0;
      return [...out, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]];
    }
    out.push(b);
    left -= long;
  }
  return out;
}

/** The part of a straight line that is inside a box, from 0 to 1, or nothing. */
function within([x0, y0]: Point, [x1, y1]: Point, box: Riding['box']): [number, number] | null {
  let from = 0,
    to = 1;
  for (const [d, low, high] of [
    [x1 - x0, box[0] - x0, box[2] - x0],
    [y1 - y0, box[1] - y0, box[3] - y0],
  ]) {
    if (!d) {
      if (low > 0 || high < 0) return null;
      continue;
    }
    from = Math.max(from, Math.min(low / d, high / d));
    to = Math.min(to, Math.max(low / d, high / d));
  }
  return from <= to ? [from, to] : null;
}

/** The chevrons as one SVG path. They grow at the start and shrink at the end, so that none of them jumps. */
export function chevrons(points: Point[], { box, gap, size, shift, shown }: Riding): string {
  const length = lengthOf(points) * shown,
    out: string[] = [],
    n = (v: number) => v.toFixed(2);
  let gone = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]),
      seen = within(a, b, [box[0] - size, box[1] - size, box[2] + size, box[3] + size]);
    if (seen) {
      const dx = (b[0] - a[0]) / long,
        dy = (b[1] - a[1]) / long,
        last = Math.min(length, gone + seen[1] * long);
      for (let k = Math.ceil((gone + seen[0] * long - shift) / gap); k * gap + shift < last; k++) {
        const at = k * gap + shift,
          big = size * Math.max(0, Math.min(1, at / gap, (length - at) / gap));
        if (at < 0 || !big) continue;
        const x = a[0] + dx * (at - gone),
          y = a[1] + dy * (at - gone),
          corner = (along: number, aside: number) =>
            `${n(x + (dx * along - dy * aside) * big)} ${n(y + (dy * along + dx * aside) * big)}`;
        out.push(`M${corner(-1, -1.4)}L${corner(0.6, 0)}L${corner(-1, 1.4)}`);
      }
    }
    gone += long;
  }
  return out.join('');
}
