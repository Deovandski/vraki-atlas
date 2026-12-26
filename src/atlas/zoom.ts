// The zoom of The Lenders of Vraki, for "Dynamic" on the Detailed View: nothing of a town from afar, its picture closer by, and
// a town inside its mountain opens last. No screen code; src/scripts/atlas/details.ts uses it.
// These are the game's own numbers and rules (The-Lenders-of-Vraki, game/scripts/map/town_layer.gd and map_view.gd; the
// villages' sizes are in its tools/town-views.ts). They show here what the game does, so change both.
import type { Point } from './model.ts';
import { VILLAGE } from './towns.ts';

/** The map's zoom at which pictures begin to show, and are there. A village's is small on the map, so it waits. */
const SHOWS = { city: [0.72, 1.1], village: [1.2, 2] } as const;
/** How wide a picture is when the town opens: it begins, and is done. */
const OPENS = [430, 600] as const;
/** How close the map goes where no town is. */
const NEAREST = 1.6;
/** One of a picture's 640 dots is at most this large, and at least this large once one is in the town. */
const DOT = 2.6,
  DOT_INSIDE = 1.3,
  DOTS = 640;
/** Where villages stand close together their pictures are smaller, but not less than this. */
const CROWDED = 20;

const step = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** How many pixels one of the game's own units is in a window this large (its game/scripts/autoload/screen_fit.gd). Its zoom is in those. */
export function gameUnit(w: number, h: number): number {
  const wide = w > h,
    k = Math.min(w / (wide ? 720 : 360), h / (wide ? 400 : 640)) || 1;
  return wide ? Math.max(Math.min(k, 1), Math.min(k * 0.8, 1.5)) : k;
}
/** How much of a town's picture there is at this zoom, and how far a town inside its mountain has opened: 0 to 1. */
export const seenAt = (village: boolean, k: number): number => {
  const [from, to] = SHOWS[village ? 'village' : 'city'];
  return step(from, to, k);
};
export const openAt = (wide: number, k: number): number => step(...OPENS, wide * k);

/** A named village's size in the game: less where another one is near. */
export function crowded(at: Point, villages: Point[], [w, h]: Point): Point {
  const next = Math.min(...villages.map(([x, y]) => Math.hypot(x - at[0], y - at[1])).filter((d) => d > 0));
  const wide = Math.max(CROWDED, Math.min(VILLAGE.village, next * 1.6));
  return [wide, (wide * h) / w];
}

/** A place on the map as the zoom needs it: its spot, and its picture's middle and size. */
export interface Lies {
  id: string;
  spot: Point;
  at: Point;
  size: Point;
}
const nearestOf = (t: Lies): number => (DOT * DOTS) / t.size[0];
const has = (t: Lies, [x, y]: Point): boolean =>
  Math.abs(x - t.at[0]) <= t.size[0] / 2 && Math.abs(y - t.at[1]) <= t.size[1] / 2;

/** How close one can get where this part of the map is on the screen: closer where a town can be seen. */
export function closest(towns: Iterable<Lies>, [x0, y0, x1, y1]: [number, number, number, number]): number {
  let most = NEAREST;
  for (const t of towns) {
    const [w, h] = t.size,
      less = h * 0.15,
      a = w / 2 - less,
      b = h / 2 - less;
    if (t.at[0] + a > x0 && t.at[0] - a < x1 && t.at[1] + b > y0 && t.at[1] - b < y1)
      most = Math.max(most, nearestOf(t));
  }
  return most;
}
/** The zoom that fills a view with the town. */
function filling(t: Lies, [w, h]: Point): number {
  const near = nearestOf(t);
  return Math.min(near, Math.max((near * DOT_INSIDE) / DOT, w / (t.size[0] * 0.86), h / (t.size[1] * 0.86)));
}
/** The point to look at for a town: its pin from afar, its picture close up. */
const lookAt = (t: Lies, k: number): Point => (t.size[0] * k < OPENS[0] ? t.spot : t.at);

/** One step closer or further away, for the buttons over the map. Close to a town, a step closer goes into it. */
export function stepTo(
  towns: Iterable<Lies>,
  chosen: string | null,
  view: Point,
  from: { at: Point; k: number },
  closer: boolean,
): { at: Point; k: number } {
  if (!closer) return { at: from.at, k: from.k / 2 };
  const k = from.k * 2;
  let best = (Math.hypot(...view) * 0.35) / from.k,
    near: Lies | undefined;
  const reach = best;
  for (const t of towns) {
    const d = Math.max(0, Math.hypot(from.at[0] - t.at[0], from.at[1] - t.at[1]) - t.size[1] / 2);
    if (t.id === chosen && d < reach) {
      near = t;
      break;
    }
    if (d < best) {
      best = d;
      near = t;
    }
  }
  if (!near || k < SHOWS.city[1]) return { at: from.at, k: Math.min(k, Math.max(NEAREST, from.k)) };
  const fill = filling(near, view);
  if (near.size[0] * k > OPENS[1] * 0.8 && from.k < fill * 0.95) return { at: lookAt(near, fill), k: fill };
  const to = Math.min(k, nearestOf(near));
  return { at: has(near, from.at) ? from.at : lookAt(near, to), k: to };
}
