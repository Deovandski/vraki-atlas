// Where the roads of the world meet the streets of a town: `gates` in drafts/layouts/<town>.json. A road ends at a gate
// and a boat at a dock, not at the town's marker. A village has none: it is one dot, and its road ends there. No screen
// code, so tools/test-gates.ts can check it, and tools/data/steps/gates.ts can stop the build when a road has no gate.
import { keyOf, splitKey, type Atlas, type Item, type Point } from './model.ts';

export interface Gate extends Item {
  id: string;
  /** road: by land. dock: by boat. */
  kind: 'road' | 'dock';
  name: string;
  at: Point;
  /** The stretches of HusbandOutWorld's content/paths.json that end here: "sanbi~125" is Sanbi to road circle 125. */
  joins: string[];
  /** The street of the layout that starts here, when one is drawn. */
  way: string | null;
  /** Corners of the painted road between a circle and the gate, by the circle's number. */
  bends?: Record<string, Point[]>;
}
/** The end of a road at a town: its corners from the road circle to the gate, and whether the town is reached by land. */
export interface WayIn {
  points: Point[];
  land: boolean;
}

/** The way into a town from a road circle, or nothing when it has no gate for it. */
export function wayIn(atlas: Atlas, town: string, circle: number): WayIn | null {
  const join = `${town}~${circle}`;
  for (const [, it] of atlas.all(`layout:${town}/gates`)) {
    const g = it as Gate;
    if (g.joins.includes(join)) return { points: [...(g.bends?.[circle] ?? []), g.at], land: g.kind === 'road' };
  }
  return null;
}
/** Every gate on the map, with the key it has in its town's layout. */
export const allGates = (atlas: Atlas): [string, Gate][] =>
  atlas
    .all('places')
    .filter(([, p]) => p.kind === 'city')
    .flatMap(([key]) => atlas.all(`layout:${splitKey(key).id}/gates`) as [string, Gate][]);

/** A road from place to place, by the numbers of its circles. */
export interface Road {
  from: string;
  to: string;
  ids: number[];
}
/** The line of a road on the world map, gate to gate. An end with no gate is the place's own dot, and one that is off the
 *  map is left out. */
export function roadLine(atlas: Atlas, road: Road): Point[] {
  const spot = (key: string): Point[] => {
    const it = atlas.get(key);
    return typeof it?.x === 'number' && typeof it.y === 'number' ? [[it.x, it.y]] : [];
  };
  const end = (place: string, circle: number | undefined): Point[] =>
    (circle === undefined ? undefined : wayIn(atlas, place, circle)?.points) ?? spot(keyOf('places', place));
  return [
    ...end(road.from, road.ids[0]).reverse(),
    ...road.ids.flatMap((id) => spot(keyOf('circles', id))),
    ...end(road.to, road.ids.at(-1)),
  ];
}

/** A small road to a village that no road between towns reaches: `small_roads` in content/world-map.json. It has a length
 *  and no circles, so nothing is counted on it. */
export interface SmallRoad {
  /** The village at its end. */
  id: string;
  /** The place or the road circle it leaves from. */
  to: string | number;
  kind: 'trail' | 'bridge' | 'boat';
  /** Its corners, from the road to the village, whose own dot is left out. */
  points: Point[];
}
/** Its line, up to the village's dot as it stands now. */
export function smallRoadLine(atlas: Atlas, road: SmallRoad): Point[] {
  const end = atlas.get(keyOf('places', road.id)) ?? atlas.get(keyOf('unnamed', road.id));
  return end ? [...road.points, [Number(end.x), Number(end.y)]] : [];
}

interface Stretch {
  id: string;
  a: string | number;
  b: string | number;
  on: string;
  who: string[];
}
interface Town {
  id: string;
  kind: string;
  ways?: Item[];
  gates?: Item[];
}
/** What is wrong with the gates, in words: a road that reaches a city and finds none, or a gate that names a road or a
 *  street that isn't there. Wingas fly over the walls, so a way only they take needs no gate. */
export function gateProblems(towns: Town[], paths: Stretch[]): string[] {
  const out: string[] = [],
    known = new Set(paths.map((s) => s.id)),
    joined = new Map<string, string>();
  for (const t of towns)
    for (const g of (t.gates ?? []) as Gate[]) {
      const what = `${t.id}: the gate ${g.id}`;
      for (const j of g.joins) {
        if (!known.has(j)) out.push(`${what} joins ${j}, which isn't in content/paths.json.`);
        else if (!j.startsWith(`${t.id}~`)) out.push(`${what} joins ${j}, a road of another town.`);
        if (joined.has(j)) out.push(`${what} joins ${j}, and so does ${joined.get(j)}.`);
        joined.set(j, g.id);
      }
      if (g.way && !t.ways?.some((w) => w.id === g.way))
        out.push(`${what} opens on ${g.way}, a street the layout lacks.`);
      for (const c of Object.keys(g.bends ?? {}))
        if (!g.joins.includes(`${t.id}~${c}`)) out.push(`${what} has bends for circle ${c}, which it doesn't join.`);
    }
  const cities = new Set(towns.filter((t) => t.kind === 'city').map((t) => t.id));
  for (const s of paths) {
    if (s.on === 'air' || s.who.every((w) => w === 'winga')) continue;
    for (const end of [s.a, s.b])
      if (typeof end === 'string' && cities.has(end) && !joined.has(s.id))
        out.push(`${end}: the road ${s.id} has no gate. Add it to a gate's "joins" in drafts/layouts/${end}.json.`);
  }
  return out;
}
