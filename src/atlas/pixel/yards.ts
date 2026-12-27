// The ground a great building keeps to itself: a castle inside its ring wall, or a palace inside its moat. Streets that
// would run through it go round it instead, and nothing else is built there.
import type { Point } from '../model.ts';
import { Mask, type Canvas } from './canvas.ts';
import type { Yard } from './landmarks.ts';
import { WATERS, paintWater } from './nature.ts';
import { STREET } from './seasons.ts';

export interface Ground { all: Mask; road: Mask; water: Mask; bridges: Mask; paving: Mask; at: Point; yard: Yard }
/** What is where in a yard whose middle is at `at`. */
export function groundOf(yard: Yard, [x, y]: Point, w: number, h: number): Ground {
  const blank = () => new Mask(w, h), round = (rx: number, ry: number) => blank().dot(x, y, rx, ry), all = round(yard.rx, yard.ry);
  if (!yard.moat) return { all, road: all.grow(4).not(all), water: blank(), bridges: blank(), paving: blank(), at: [x, y], yard };
  const paving = round(...yard.moat.quarters), k = Math.SQRT1_2, spans = blank();
  for (const [i, j] of CORNERS) spans.line([[x + i * k * (yard.moat.quarters[0] - 3), y + j * k * (yard.moat.quarters[1] - 3)], [x + i * k * (yard.rx + 7), y + j * k * (yard.ry + 7)]], 7);
  const bridges = spans.not(paving);
  return { all: all.or(bridges), road: blank(), water: all.not(paving).not(bridges), bridges, paving, at: [x, y], yard };
}
/** The quarters, clockwise from the north west, as everywhere in Forway. */
const CORNERS: Point[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const QUARTERS: [string, string][] = [['d98a4a', 'a8622e'], ['c8453a', '8f2b28'], ['4a6fc8', '2f4a94'], ['2f8a45', '1d5c33']];

/** Paints a moat and what is inside it. */
export function paintYard(c: Canvas, g: Ground, roll: () => number): void {
  if (!g.yard.moat) return;
  c.dyed(STREET, () => paved(c, g, g.yard.moat!, roll));
}
function paved(c: Canvas, g: Ground, moat: NonNullable<Yard['moat']>, roll: () => number): void {
  const [x, y] = g.at, which = (X: number, Y: number) => (Y < y ? (X < x ? 0 : 1) : X < x ? 3 : 2);
  c.fill(g.all.grow(2), '8b9bb4'); c.fill(g.all.grow(1), 'c0cbdc'); paintWater(c, g.water, WATERS.fresh, roll);
  QUARTERS.forEach(([light, dark], n) => {
    const part = g.paving.where((X, Y) => which(X, Y) === n), bridge = g.bridges.where((X, Y) => which(X, Y) === n);
    c.fill(part, light); c.speckle(part, [dark], 0.05, [1, 3], roll);
    c.fill(bridge.grow(1).not(g.paving), dark); c.fill(bridge, light); c.fill(bridge.where((X, Y) => (((X - x) * CORNERS[n][0] + (Y - y) * CORNERS[n][1]) | 0) % 4 === 0), dark); // the steps
  });
  const white = new Mask(c.w, c.h).dot(x, y, ...moat.pavement); c.fill(white, 'e8e2f0'); c.fill(white.not(white.shrink(1)), 'b8b4cc'); c.speckle(white.shrink(1), ['d0ccde'], 0.06, [1, 2], roll);
}
