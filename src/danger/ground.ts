// The ground under every road circle: its zone, its lands, whose factions the official map puts there, and how dangerous it
// is in 1039 A.G. Worked out once from world/ when the site is built (tools/data.ts), so the page
// doesn't have to. The rules are the map's own, and HusbandOutWorld has them too (tools/zones.py): a zone's levels are its circles', except where
// 'danger' › 'circles' in its world-map.json says otherwise.
import type { Point } from '../atlas/model.ts';

type Shapes = Point[][];
export interface LoreZone {
  id: string;
  kind: string;
  hash: number;
  nature: number;
  bandits: number;
  table: string;
  shapes: Shapes;
}
interface Area {
  zones?: string[];
  reach?: string[];
  town?: string;
  village?: string;
  r?: number;
}
export interface LoreMap {
  size: Point;
  places: { id: string; x: number; y: number }[];
  circles: { id: number; x: number; y: number; look: string; zone?: string }[];
  routes: { from: string; to: string; via?: string; ids: number[] }[];
  factions: { id: string; gone?: boolean; areas: Area[] }[];
  danger: {
    places: Record<string, { r: number; bandits: number; nature: number; hash?: number }>;
    circles: Record<string, { bandits?: number; nature?: number; hash?: number }>;
  };
}
export interface Habitats {
  areas: { id: string; name: string; zones?: string[]; towns?: string[]; shapes?: Shapes }[];
  entries: { name: string; main: string[]; also: string[] }[];
}

/** One road circle. `on` is who the official map puts there in 1039: 1 holds the ground, 0 only reaches into it. */
export interface Spot {
  zone: string;
  table: string;
  lands: string[];
  /** Cities whose round area it is in. */
  towns: string[];
  bandits: number;
  nature: number;
  hash: number;
  on: Record<string, 0 | 1>;
  /** The towns at the ends of its roads, and how many circles out of each it is (the first is 1). */
  ends: Record<string, number>;
  roads: [string, string][];
}
export interface Ground {
  spots: Record<string, Spot>;
  /** Every city with levels of its own: its zone, and its levels in 1039. */
  towns: Record<string, { zone: string; bandits: number; nature: number; hash: number }>;
  /** The names of the World Lore's lands, and which of them each creature and plant lives on. */
  lands: Record<string, string>;
  lives: Record<string, { main: string[]; also: string[] }>;
  /** Holds of drafts/factions.json that stand in 1039 where the official map doesn't have that faction. */
  differ: string[];
}

const WATER = ['fresh', 'salt'];
/** A boat circle stands in its water's zone. */
const LOOKS: Record<string, string> = { 'deep blue': 'salt', teal: 'fresh', 'deep green': 'swamp' };

/** Even-odd: a hole's ring counts out what its outer ring counted in. */
export function inside([x, y]: Point, shapes: Shapes): boolean {
  let hit = false;
  for (const ring of shapes)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[j],
        [x2, y2] = ring[i];
      if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) hit = !hit;
    }
  return hit;
}
export function distance([x, y]: Point, shapes: Shapes): number {
  let best = Infinity;
  for (const ring of shapes)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[j],
        dx = ring[i][0] - x1,
        dy = ring[i][1] - y1;
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - x1 - t * dx, y - y1 - t * dy));
    }
  return best;
}
const round = ({ x, y }: { x: number; y: number }, r: number): Shapes => [
  Array.from({ length: 24 }, (_, i): Point => [
    Math.round(x + r * Math.cos((Math.PI * i) / 12)),
    Math.round(y + r * Math.sin((Math.PI * i) / 12)),
  ]),
];

export function groundOf(
  world: LoreMap,
  zones: LoreZone[],
  habitats: Habitats,
  touch: number,
  holds: { faction: string; ground: string; in1039: boolean }[],
): Ground {
  const zone = new Map(zones.map((z) => [z.id, z])),
    place = new Map(world.places.map((p) => [p.id, p])),
    danger = world.danger;
  const area = (id: string) => round(place.get(id)!, danger.places[id].r);
  const areas = Object.keys(danger.places).map((id) => [id, area(id)] as const);
  // A land is its zones, its cities, or an outline of its own.
  const near = (at: Point, land: Habitats['areas'][number], in_: string) => {
    if (land.shapes) return inside(at, land.shapes) || distance(at, land.shapes) <= touch;
    if (land.towns?.some((t) => inside(at, area(t)) || distance(at, area(t)) <= touch)) return true;
    // Two zones of one land share a border that isn't the land's edge, but a circle that near is on the land either way.
    return !!land.zones?.some(
      (id) => id === in_ || inside(at, zone.get(id)!.shapes) || distance(at, zone.get(id)!.shapes) <= touch,
    );
  };
  const spots: Ground['spots'] = {};
  for (const c of world.circles) {
    const at: Point = [c.x, c.y],
      kind = LOOKS[c.look];
    const may = zones.filter((z) => (kind ? z.kind === kind : !WATER.includes(z.kind)));
    const z =
      (c.zone && zone.get(c.zone)) ||
      may.find((it) => inside(at, it.shapes)) ||
      may.reduce((a, b) => (distance(at, b.shapes) < distance(at, a.shapes) ? b : a));
    // Whose ground it is goes by where the spot lies, not by the zone its road counts in: a boat may hug the shore.
    const under = zones.filter((it) => inside(at, it.shapes)).map((it) => it.id),
      own = danger.circles[c.id] ?? {},
      on: Spot['on'] = {};
    for (const f of world.factions)
      if (!f.gone)
        for (const a of f.areas) {
          const holds = a.village
            ? inside(at, round(place.get(a.village)!, a.r!))
            : a.town
              ? inside(at, area(a.town))
              : under.some((id) => a.zones?.includes(id));
          if (holds) on[f.id] = 1;
          else if (under.some((id) => a.reach?.includes(id))) on[f.id] ??= 0;
        }
    spots[c.id] = {
      zone: z.id,
      table: z.table,
      lands: habitats.areas
        .filter((l) => near(at, l, under[0]))
        .map((l) => l.id)
        .sort(),
      towns: areas.filter(([, s]) => inside(at, s)).map(([id]) => id),
      bandits: own.bandits ?? z.bandits,
      nature: own.nature ?? z.nature,
      hash: own.hash ?? z.hash,
      on,
      ends: {},
      roads: [],
    };
  }
  for (const r of world.routes)
    r.ids.forEach((id, k) => {
      const s = spots[id];
      s.roads.push([r.from, r.to]);
      for (const [town, steps] of [
        [r.from, k + 1],
        [r.to, r.ids.length - k],
      ] as const)
        s.ends[town] = Math.min(s.ends[town] ?? Infinity, steps);
    });
  const official = (faction: string, ground: string) =>
    world.factions
      .find((f) => f.id === faction)
      ?.areas.some((a) =>
        ground.startsWith('place:')
          ? a.town === ground.slice(6)
          : a.zones?.includes(ground) || a.reach?.includes(ground),
      );
  const real = new Set(habitats.areas.map((a) => a.id));
  return {
    spots,
    towns: Object.fromEntries(
      Object.entries(danger.places).map(([id, p]) => {
        const p0 = place.get(id)!,
          z = zones.find((it) => inside([p0.x, p0.y], it.shapes))!;
        return [id, { zone: z.id, bandits: p.bandits, nature: p.nature, hash: p.hash ?? z.hash }];
      }),
    ),
    lands: Object.fromEntries(habitats.areas.map((a) => [a.id, a.name])),
    lives: Object.fromEntries(
      habitats.entries.map((e) => [
        e.name,
        { main: e.main.filter((l) => real.has(l)), also: e.also.filter((l) => real.has(l)) },
      ]),
    ),
    differ: holds
      .filter((h) => h.in1039 && !official(h.faction, h.ground))
      .map((h) => `${h.faction}@${h.ground}`)
      .sort(),
  };
}
