// The regions of the world map: the waters, the land, the economic regions, and where each creature and plant lives. None
// of them has a border of its own. Each names zones, and its outline is those zones put together, so a zone that is
// reshaped takes them along. No page in here, so it can be tested.
//
// The names come from the World Lore (HusbandOutWorld's water-regions.json, habitats.json and world-map.json), through
// tools/data/steps/regions.ts.
import { covers, placeSpot } from './actions.ts';
import { keyOf, type Atlas, type Point } from './model.ts';

export interface Region {
  id: string;
  name: string;
  color: string;
  /** Where its name stands. */
  label?: Point;
  zones?: string[];
  /** Cities with the round area around each. */
  towns?: string[];
  /** The few with a border of their own: the coast and the edge of the desert. */
  shapes?: Point[][];
}
export interface Water extends Region {
  /** How much Hash there is, 1 the most. */
  band: number;
}
export interface Land extends Region {
  kind: string;
  tag: string;
}
export interface Creature {
  id: string;
  name: string;
  group: 'Fauna' | 'Flora' | 'Beasts';
  category: string;
  tags: string[];
  /** Where it lives, and where it is found too: a land, an area, or water:<id>. */
  main: string[];
  also: string[];
  /** The lands past the edge of the map, as places. */
  edge?: string[];
}
export interface Regions {
  water: Water[];
  bands: { n: number; name: string; color: string }[];
  economy: Region[];
  lands: Land[];
  /** The rest of the ground that creatures live on. */
  areas: Region[];
  creatures: Creature[];
  /** How far places are from each other, and how high the ground is, where the map says so. */
  distances: { km: number; x: number; y: number }[];
  heights: { km: number; x: number; y: number }[];
  /** How far the area of a city reaches. */
  around: Record<string, number>;
}
/** The kinds of land, in the order they are offered. */
export const LANDS = ['forests', 'highlands', 'lowlands', 'open-land', 'swamps'] as const;
export const GROUPS = { Fauna: '#f0b44c', Flora: '#6fd27e', Beasts: '#ef6f6f' } as const;
/** The layers that are regions. */
export const REGIONAL = ['water', 'economy', 'lands', 'creatures'] as const;
export type Regional = (typeof REGIONAL)[number];

const corner = (p: Point): string => `${p[0]},${p[1]}`;
const area = (ring: Point[]): number =>
  ring.reduce((sum, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return sum + a[0] * b[1] - b[0] * a[1];
  }, 0) / 2;

/** Several zones as one shape. Neighbours share every corner, so a border between two of them is there twice and goes. */
export function join(shapes: Point[][][]): Point[][] {
  const left = new Map<string, [Point, Point]>();
  for (const ring of shapes.flat())
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length],
        [p, q] = [corner(a), corner(b)],
        key = p < q ? `${p} ${q}` : `${q} ${p}`;
      if (!left.delete(key)) left.set(key, [a, b]);
    });
  const at = new Map<string, Point[]>(),
    put = (a: Point, b: Point): void => {
      const known = at.get(corner(a));
      if (known) known.push(b);
      else at.set(corner(a), [b]);
    },
    take = (a: Point, b: Point): void => {
      const rest = at.get(corner(a))!;
      rest.splice(
        rest.findIndex((p) => corner(p) === corner(b)),
        1,
      );
      if (!rest.length) at.delete(corner(a));
    };
  for (const [a, b] of left.values()) {
    put(a, b);
    put(b, a);
  }
  const out: Point[][] = [];
  for (const first of left.values()) {
    let here = first[0];
    const ring: Point[] = [];
    for (let next = at.get(corner(here))?.[0]; next; next = at.get(corner(here))?.[0]) {
      take(here, next);
      take(next, here);
      ring.push(here);
      here = next;
    }
    // Without the corners on a straight line, which a border that is gone left behind.
    const kept = ring.filter((p, i) => {
      const a = ring[(i || ring.length) - 1],
        b = ring[(i + 1) % ring.length];
      return (a[0] - p[0]) * (b[1] - p[1]) !== (a[1] - p[1]) * (b[0] - p[0]);
    });
    if (kept.length > 2) out.push(kept);
  }
  return out.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
}
/** The area around a city, as a shape. */
const around = ([x, y]: Point, r: number, n = 24): Point[] =>
  Array.from({ length: n }, (_, i) => [
    Math.round(x + r * Math.cos((2 * Math.PI * i) / n)),
    Math.round(y + r * Math.sin((2 * Math.PI * i) / n)),
  ]);

const drawn = new WeakMap<Atlas, { revision: number; shapes: Map<string, Point[][]> }>();
/** The outline of a region on the map as it is now, worked out once per change of the map. */
export function outline(atlas: Atlas, all: Regions, of: Region): Point[][] {
  let kept = drawn.get(atlas);
  if (kept?.revision !== atlas.revision) drawn.set(atlas, (kept = { revision: atlas.revision, shapes: new Map() }));
  const key = JSON.stringify([of.zones, of.towns, of.shapes?.length && of.id]),
    known = kept.shapes.get(key);
  if (known) return known;
  const zones = (of.zones ?? []).map((id) => (atlas.get(keyOf('zones', id))?.shapes ?? []) as Point[][]),
    towns = (of.towns ?? []).flatMap((id) => {
      const spot = placeSpot(atlas, id);
      return spot ? [around(spot, all.around[id] ?? 80)] : [];
    }),
    shape = [...(of.shapes ?? []), ...join(zones), ...towns];
  kept.shapes.set(key, shape);
  return shape;
}

/** The ground a creature's line names: a land, an area, or water:<id>. */
export const groundOf = (all: Regions, ref: string): Region | undefined =>
  ref.startsWith('water:')
    ? all.water.find((w) => w.id === ref.slice(6))
    : (all.lands.find((l) => l.id === ref) ?? all.areas.find((a) => a.id === ref));

/** The regions of a layer that are on the map. The lands are one kind at a time, because the lowlands hold the forests. */
export const shownOf = (all: Regions, layer: 'water' | 'economy' | 'lands', kind: string): Region[] =>
  layer === 'lands' ? all.lands.filter((l) => l.kind === kind) : all[layer];
/** The one of these regions a spot is in. */
export const regionAt = (atlas: Atlas, all: Regions, of: Region[], at: Point): Region | undefined =>
  of.find((r) => covers(outline(atlas, all, r), at));
/** What lives in a region: at home there, and found there too. */
export function livesIn(all: Regions, region: Region): { main: Creature[]; also: Creature[] } {
  const refs = [region.id, `water:${region.id}`],
    tag = (region as Land).tag,
    main = all.creatures.filter((c) => c.main.some((r) => refs.includes(r)) || (tag && c.tags.includes(tag)));
  return { main, also: all.creatures.filter((c) => c.also.some((r) => refs.includes(r)) && !main.includes(c)) };
}
