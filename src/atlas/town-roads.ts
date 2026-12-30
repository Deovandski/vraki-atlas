// The roads of a town: how wide each one is and what it is made of (`width` and `surface` on a way in
// drafts/layouts/), and where its street lamps stand (`lamps`).
// The city views don't use them, because their streets are drawn wider than life. A game where somebody walks does. No
// screen code, so tools/test-town-roads.ts can check it.
import type { Item, Layout, Point } from './model.ts';

/** What a road can be made of. The ids are in the games: never rename one. */
export const SURFACES: Record<string, { words: string; looks: string }> = {
  cobblestone: { words: 'Cobblestone', looks: 'large flat stones, no two alike, set in grey mortar' },
  dirt: { words: 'Dirt', looks: 'trodden earth, with nothing laid on it' },
};
/** The ways that somebody on foot or on a wagon goes along. */
const ROADS = ['main-street', 'main-road', 'ring-road', 'street', 'lane', 'trail'];
const BASES = ['drawn', 'stated', 'proposed'];

interface Way extends Item {
  id: string;
  kind: string;
  points: Point[];
  closed?: boolean;
  width?: number;
  surface?: string;
  surface_basis?: string;
  /** About how many metres from one street lamp to the next, down the middle of the road. */
  lamps?: number;
  lamps_basis?: string;
}
/** The street lamps of one road: where each one stands, in the units of the layout, and where its front looks. */
export interface Lamps {
  place: string;
  way: string;
  model: string;
  at: [number, number, number][];
}
export const isRoad = (way: Item): boolean => ROADS.includes(String(way.kind));
export const waysOf = (layout: Layout): Way[] => (layout.ways as Way[] | undefined) ?? [];

/** What is wrong with the roads of a layout, in words. A road that says nothing about itself is fine. */
export function roadProblems(layout: Layout): string[] {
  const wrong: string[] = [],
    told = (layout.roads ?? {}) as Record<string, { basis?: string; source?: string; model?: string } | undefined>,
    ways = waysOf(layout);
  for (const w of ways) {
    const say = (what: string) => wrong.push(`${layout.id}/${w.id} ${what}`);
    if (w.width !== undefined && !(w.width > 0)) say(`is ${w.width} metres wide.`);
    if (w.surface !== undefined && !(w.surface in SURFACES))
      say(`is made of "${w.surface}", which is not in SURFACES.`);
    if (w.surface !== undefined && !BASES.includes(w.surface_basis ?? ''))
      say('says what it is made of, but not how sure that is ("surface_basis").');
    if (w.lamps !== undefined && !(w.lamps >= 2 && w.width! > 0))
      say(`has a street lamp every ${w.lamps} metres: that has to be 2 or more, on a road with a width.`);
    if (w.lamps !== undefined && !BASES.includes(w.lamps_basis ?? ''))
      say('has street lamps, but doesn\'t say how sure that is ("lamps_basis").');
  }
  if (ways.some((w) => w.lamps !== undefined)) {
    if (!told.lamps?.model) wrong.push(`${layout.id}: "roads.lamps" needs the model of its street lamps.`);
    if (!layout.frame.metres_per_unit) wrong.push(`${layout.id} has street lamps, but no "metres_per_unit".`);
  }
  for (const [key, one] of Object.entries(told))
    if (!BASES.includes(one?.basis ?? '') || !one?.source)
      wrong.push(`${layout.id}: "roads.${key}" needs a basis and a source.`);
  if (ways.some((w) => w.surface) && !told.surface)
    wrong.push(`${layout.id} has no source for what its roads are made of.`);
  return wrong;
}

/** How much room a lamp leaves beside the edge of another road, in metres: half of its garden, and a bit. */
const ROOM = 1;
const apart = ([x, y]: Point, [a, b]: Point, [c, d]: Point): number => {
  const [u, v] = [c - a, d - b],
    k = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1)));
  return Math.hypot(x - a - k * u, y - b - k * v);
};
/** Where the street lamps of a town stand. They are equally far apart on each road, so the last one isn't left over. There
 *  is none where another road crosses or ends, so that a carriage can turn, and none where `wet` says that the spot lies
 *  in water: a road can be drawn over the edge of a bay. */
export function lampsOf(layout: Layout, wet: (at: Point) => boolean): Lamps[] {
  const metres = layout.frame.metres_per_unit ?? 0,
    model = (layout.roads as { lamps?: { model: string } } | undefined)?.lamps?.model ?? '',
    line = (w: Way): Point[] => (w.closed ? [...w.points, w.points[0]] : w.points),
    roads = waysOf(layout).filter(isRoad) as Way[];
  return roads.flatMap((w): Lamps[] => {
    if (!w.lamps || !metres) return [];
    const points = line(w),
      long = points.slice(1).map((q, i) => Math.hypot(q[0] - points[i][0], q[1] - points[i][1])),
      whole = long.reduce((a, b) => a + b, 0),
      many = Math.max(1, Math.round((whole * metres) / w.lamps)),
      at: [number, number, number][] = [];
    for (let i = 0; i < many; i++) {
      // A road that goes round has its first lamp where it begins. Any other keeps half a step free at both ends.
      let left = ((i + (w.closed ? 0 : 0.5)) * whole) / many,
        k = 0;
      while (k < long.length - 1 && left > long[k]) left -= long[k++];
      const [[a, b], [c, d]] = [points[k], points[k + 1]],
        part = left / (long[k] || 1),
        spot: Point = [a + (c - a) * part, b + (d - b) * part],
        free = roads.every((o) => {
          if (o === w) return true;
          const all = line(o),
            near = Math.min(...all.slice(1).map((q, n) => apart(spot, all[n], q))) * metres;
          return near >= (o.width ?? 0) / 2 + ROOM;
        }),
        faces = Math.round((Math.atan2(c - a, b - d) * 180) / Math.PI + 360) % 360;
      if (free && !wet(spot)) at.push([Math.round(spot[0] * 1000) / 1000, Math.round(spot[1] * 1000) / 1000, faces]);
    }
    return [{ place: layout.id, way: w.id, model, at }];
  });
}
