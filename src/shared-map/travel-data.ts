// What the trip planner reads beside map.json: the travel rules, and what the map file doesn't say about its own roads
// and circles (public/data/map-travel.json, which tools/data/steps/map.ts writes). And the two put together, as
// src/atlas/trip.ts takes them. No page in here, so it can be tested.
import type { Gate, Road } from '../atlas/gates.ts';
import type { Item, Point } from '../atlas/model.ts';
import { kingdomRoute, type Travel } from '../atlas/travel.ts';
import type { Inn, TripMap, TripPlace, TripRules, Water } from '../atlas/trip.ts';
import type { World } from '../scripts/atlas/app.ts';
import type { Data } from '../scripts/atlas/draw-danger.ts';
import type { MapData } from './data.ts';
import type { Names } from './names.ts';

export interface TravelData {
  rules: TripRules;
  /** The roads and lanes with a stretch that no Shared Boat goes along, as "from~to". */
  private: string[];
  /** Road inns by their nearest circle. */
  inns: Inn[];
  /** Bandits, nature and the Hash band of each circle. */
  danger: Record<string, [number, number, number]>;
}
interface Stretch {
  on: string;
  who: string[];
  roads: string[];
}
const RULES = ['stage', 'fares', 'ways', 'private_only', 'eguas', 'nights', 'food', 'off_road', 'balls', 'crossings'];
/** How a circle that is travelled by boat looks on the map (World Lore Q&A › World Map, M31). */
const WATER: Record<string, Water> = { 'deep blue': 'sea', teal: 'lake', 'deep green': 'swamp' };
/** The furthest that a road inn lies from its circle, in units of the map. */
const NEAR = 60;

/** The road inns the World Lore names (Places to Sleep, P4): the points of interest called an inn, a rest or a camp that
 *  lie by a road circle. */
function innsOf({ places, circles, routes, lanes }: World): Inn[] {
  const on = new Set([...routes, ...lanes].flatMap((r) => r.ids.map(String))),
    by = circles.filter((c) => on.has(String(c.id)));
  return places
    .filter((p) => p.kind === 'poi' && !p.off_map && / inn| rest|camp/.test(String(p.name).toLowerCase()))
    .flatMap((p) => {
      const far = (c: Item) => Math.hypot(Number(c.x) - Number(p.x), Number(c.y) - Number(p.y)),
        near = by.reduce((a, b) => (far(b) < far(a) ? b : a));
      return far(near) <= NEAR ? [{ id: String(p.id), name: String(p.name), circle: String(near.id) }] : [];
    });
}
/** Leaves out what explains a rule and what only the makers need. */
const bare = (it: unknown): unknown =>
  Array.isArray(it)
    ? it.map(bare)
    : it && typeof it === 'object'
      ? Object.fromEntries(
          Object.entries(it)
            .filter(([k]) => !['about', 't', '_about'].includes(k))
            .map(([k, v]) => [k, bare(v)]),
        )
      : it;

export function travelFor(from: {
  travel: Travel;
  paths: Stretch[];
  world: World;
  ground: Data['ground'];
}): TravelData {
  const { travel, paths, world, ground } = from;
  return {
    rules: bare(Object.fromEntries(Object.entries(travel).filter(([k]) => RULES.includes(k)))) as TripRules,
    private: [
      ...new Set(paths.filter((s) => s.on !== 'air' && !s.who.includes('shared')).flatMap((s) => s.roads)),
    ].sort(),
    inns: innsOf(world),
    danger: Object.fromEntries(
      Object.entries(ground.spots).map(([id, { bandits, nature, hash }]) => [
        id,
        [bandits ?? 0, nature ?? 0, hash ?? 0],
      ]),
    ),
  };
}

/** The roads for the planner. A lane that only branches off another one into the open sea goes nowhere, so it is left out. */
export function tripMap({ world, travel, drafts }: MapData, more: TravelData): TripMap {
  const roadOf = (r: Road & { via?: string }, lane?: true) => ({
    from: r.from,
    to: r.to,
    ids: r.ids.map(String),
    main: !lane && kingdomRoute(travel, r),
    private: more.private.includes(`${r.from}~${r.to}`),
    lane,
  });
  const gates: Record<string, Point[]> = {};
  for (const { id, gates: all } of drafts.layouts as unknown as { id: string; gates?: Gate[] }[])
    for (const g of all ?? [])
      for (const join of g.joins)
        if (join.startsWith(`${id}~`)) gates[join] = [...(g.bends?.[join.slice(id.length + 1)] ?? []), g.at];
  return {
    kmPerPixel: world.scale.km_per_px,
    places: world.places as unknown as TripPlace[],
    circles: world.circles.map((c) => ({
      id: String(c.id),
      x: Number(c.x),
      y: Number(c.y),
      water: WATER[String(c.look)],
      danger: more.danger[String(c.id)],
    })),
    roads: [
      ...world.routes.map((r) => roadOf(r)),
      ...world.lanes.filter((l) => l.from && l.to).map((l) => roadOf(l, true)),
    ],
    inns: more.inns,
    gates,
  };
}

/** The names that only the planner shows, in English, with the keys a page translates them by. */
export function travelNames({ rules }: TravelData): Names {
  const { ways, eguas, nights, balls, crossings = [] } = rules;
  return Object.fromEntries([
    ...ways.flatMap((w) => [
      [`ways/${w.id}`, w.name],
      ...(w.water_name
        ? [
            [`ways/${w.id}/water`, w.water_name],
            [`ways/${w.id}/both`, `${w.name} / ${w.water_name.split(' ').at(-1)}`],
          ]
        : []),
    ]),
    ...eguas.kinds.map((k) => [`eguas/${k.id}`, k.name]),
    ...nights.tiers.map((t) => [`inns/${t.id}`, t.name]),
    ...balls.map((b) => [`balls/${b.id}`, b.name]),
    ...crossings.flatMap((x) => [
      [`crossings/${x.id}`, x.name],
      ...(x.walk_name ? [[`crossings/${x.id}/walk`, x.walk_name]] : []),
    ]),
  ]);
}
