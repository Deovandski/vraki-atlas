// How good a shop's spot is: among the houses of its town and clear of the water, or not. Without a screen.
import type { Point } from '../atlas/model.ts';
import { inside } from '../atlas/districts.ts';
import { FRONTS } from '../atlas/pixel/shops.ts';
import { CELL, type ViewData } from '../atlas/pixel/view.ts';

/** `dry` is how far the water is from the shop's walls, in the picture's units (99 when there is none near), `houses` how
 *  many houses stand around it, and `open` how much of the land around it is fields and woods (0 to 1). `level` sums it
 *  up: 0 is a street among the houses, 1 and 2 have fewer of them, 3 is right beside the houses, and 4 is no place for a
 *  shop: against the water, or alone in a field. */
export interface Stand {
  dry: number;
  houses: number;
  open: number;
  level: 0 | 1 | 2 | 3 | 4;
}
/** A shape of a layout's `ground`. */
export interface Ground {
  kind: string;
  closed?: boolean;
  points: Point[];
}
/** What each level asks for. A town with its houses wall to wall asks for more of them than a village on a lane. */
const LEVELS = [
  { dry: 12, packed: 10, village: 3, open: 0.4 },
  { dry: 12, packed: 5, village: 2, open: 0.55 },
  { dry: 8, packed: 2, village: 1, open: 0.7 },
] as const;
/** Where a town's shops stand together by its market culture, they are a street of their own: other shops count as
 *  houses, and the houses people live in may be this much farther away. */
const TOGETHER = 100;
/** Level 3: this far from the water at least, with this many houses within a short walk. */
const BESIDE = { dry: 8, packed: 5, village: 2, walk: 60 };

/** Reads a town once, and then says how any spot in its picture is. `homes` is where its houses are drawn, and `ground` is
 *  the layout's own. The picture and the layout don't draw a shore at the same spot everywhere, and Vraki-Wanderer goes by
 *  the layout, so a shop has to be on land in both. */
export function stands(view: ViewData, homes: Point[], ground: Ground[] = [], together = false): (at: Point) => Stand {
  const { from, scale } = view.frame,
    rings = (test: (g: Ground) => boolean) => ground.filter((g) => g.closed && test(g)).map((g) => g.points),
    seas = rings((g) => g.kind === 'water'),
    isles = rings((g) => g.kind === 'island'),
    // a shop is about this many units of the picture wide, so all of it stays out
    wet = ([x, y]: Point) =>
      [-4, 0, 4].some((i) =>
        [-4, 0, 4].some((j) => {
          const p: Point = [from[0] + (x + i) / scale, from[1] + (y + j) / scale];
          return seas.some((ring) => inside(p, ring)) && !isles.some((ring) => inside(p, ring));
        }),
      );
  const grid = view.walk.map((row) => row.replace(/(\d+)([a-z])/g, (_, n: string, l: string) => l.repeat(Number(n)))),
    cell = (x: number, y: number) => grid[Math.floor(y / CELL)]?.[Math.floor(x / CELL)] ?? 'x',
    grown = grid.reduce((n, row) => n + row.split('f').length - 1, 0) > 400,
    packed = grown && homes.length >= 200,
    // an inn or a guild is a house too, and another shop isn't
    lived = [...homes, ...view.points.filter((p) => p.tall > 12 && !(p.kind in FRONTS)).map((p) => p.at)],
    built = together ? [...lived, ...view.points.filter((p) => p.kind in FRONTS).map((p) => p.at)] : lived;
  return ([x, y]) => {
    let dry = 99,
      land = 0,
      wild = 0;
    for (let v = y - 40; v <= y + 40; v += CELL)
      for (let u = x - 40; u <= x + 40; u += CELL) {
        const l = cell(u, v);
        if (l === 'w')
          dry = Math.min(dry, Math.hypot(Math.max(0, Math.abs(u - x) - 10), v > y ? v - y : Math.max(0, y - v - 14)));
        if (Math.abs(u - x) > 30 || v < y - 30 || v > y + 22 || l === 'w' || l === 'x') continue;
        land++;
        if (l === 'o') wild++;
      }
    if (dry && wet([x, y])) dry = 0;
    // a house across a river isn't near
    const across = ([u, v]: Point) => {
      const n = Math.ceil(Math.hypot(u - x, v - y) / 3);
      for (let i = 1; i < n; i++) if (cell(x + ((u - x) * i) / n, y + ((v - y) * i) / n) === 'w') return true;
      return false;
    };
    // and one that the shop would push aside doesn't count
    const within = (r: number, of = built) =>
        of.filter(
          (h) =>
            Math.hypot(h[0] - x, (h[1] - y) * 1.2) < r &&
            (Math.abs(h[0] - x) > 15 || Math.abs(h[1] - y) > 12) &&
            !across(h),
        ).length,
      houses = within(36),
      beside =
        dry >= BESIDE.dry &&
        within(together ? TOGETHER : BESIDE.walk, lived) >= (packed ? BESIDE.packed : BESIDE.village),
      open = wild / Math.max(1, land),
      level = LEVELS.findIndex(
        (l) =>
          dry >= l.dry &&
          (!together || beside) &&
          houses >= (packed && !together ? l.packed : l.village) &&
          (!grown || open <= l.open),
      );
    return { dry: Math.round(dry), houses, open, level: (level >= 0 ? level : beside ? 3 : 4) as Stand['level'] };
  };
}
