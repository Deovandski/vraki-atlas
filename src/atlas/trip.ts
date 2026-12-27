// The trip planner's sums: from anywhere to anywhere on the world map, with the days and the cost. The rules are
// HusbandOutWorld's content/travel.json and nothing here makes one up. It was the lore site's travel planner first
// (site/js/travel-planner.js there), and it gives the same answers. No screen code, so tools/test-trip.ts can check it.
import type { Point } from './model.ts';

// ---- the rules, as content/travel.json has them
interface Ruled {
  status?: string;
  q?: string;
}
export interface TripWay extends Ruled {
  id: string;
  name: string;
  water_name?: string;
  /** How many seats of the shared wagon it costs. */
  fare: number;
  escort?: number;
  egua?: boolean;
  /** On foot: the water is crossed by the shared boat. */
  land_only?: boolean;
  bunk?: boolean;
  extra_night_every?: number;
}
export interface Crossing extends Ruled {
  id: string;
  name: string;
  place: string;
  person: number;
  wagon?: number;
  wagon_ways?: string[];
  /** The roads on either side, by the place at their other end. */
  sides?: string[][];
  sides_status?: string;
  sides_q?: string;
  walk_free?: boolean;
  walk_name?: string;
  walk_minutes_to?: number[] | Record<string, number>;
}
export interface TripRules {
  stage: { days_per_circle: number; nights_per_circle: number };
  fares: {
    main: number;
    other: number;
    main_roads: [string, string][];
    main_roads_status?: string;
    main_roads_q?: string;
  };
  ways: TripWay[];
  private_only?: { places: string[]; walk_status?: string; walk_q?: string };
  eguas: Ruled & {
    kinds: { id: string; name: string; fare: number }[];
    upkeep: number;
    fare_status?: string;
    fare_q?: string;
  };
  nights: Ruled & { tiers: { id: string; name: string; price: number }[]; road_markup: number };
  food: Ruled & { per_day: number };
  off_road: Ruled & { km_per_day: number; join_km: number };
  balls: { id: string; name: string; pearls: number }[];
  crossings?: Crossing[];
}

// ---- the map, as the planner needs it
export interface TripPlace {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  /** The city a landmark is in. */
  in?: string;
  off_map?: boolean;
}
export type Water = 'sea' | 'lake' | 'swamp';
export interface TripCircle {
  id: string;
  x: number;
  y: number;
  /** By boat. */
  water?: Water;
  /** How dangerous it is: bandits and nature from 1 to 3, and the Hash band, where 1 has the most of it. */
  danger?: [number, number, number];
}
export interface TripRoad {
  from: string;
  to: string;
  ids: string[];
  /** A road between the kingdoms, where a seat costs less. */
  main?: boolean;
  /** No Shared Boat and no Shared Wagon goes along it. */
  private?: boolean;
  /** It leaves the map at its last circle. */
  lane?: boolean;
}
export interface Inn {
  id: string;
  name: string;
  circle: string;
}
export interface TripMap {
  kmPerPixel: number;
  places: TripPlace[];
  circles: TripCircle[];
  roads: TripRoad[];
  inns: Inn[];
  /** Where a road ends at a city, by "city~circle": its points from the circle to the gate. */
  gates: Record<string, Point[]>;
}

/** One end of a trip: a place, or any spot. */
export interface End {
  place?: TripPlace;
  x: number;
  y: number;
}
/** "p:sanbi" is a place, "c:125" a circle and "e:whiteland@3" where a lane leaves the map. */
export type Node = `${'p' | 'c' | 'e'}:${string}`;
const PLACE = 'p',
  CIRCLE = 'c',
  EDGE = 'e';
const node = (kind: 'p' | 'c' | 'e', id: string): Node => `${kind}:${id}`;
export const idIn = (n: Node): string => n.slice(2).split('@')[0];
const isCircle = (n: Node): boolean => n[0] === CIRCLE;

interface Road extends TripRoad {
  n: number;
  /** Not a road: a place that sits on a circle. */
  link?: true;
}
interface Step {
  node: Node;
  road: Road;
}
export interface Path {
  steps: Step[];
  first?: Node;
  last?: Node;
  /** The walk to the first road and from the last one. */
  kmStart: number;
  kmEnd: number;
  /** Straight across, without any road. */
  direct?: true;
  /** A private boat takes a shorter way, where no shared one goes. */
  shorter?: boolean;
}
/** No shared boat makes this trip. */
export const NO_SHARED = 'no shared boat';

export class Roads {
  readonly map: TripMap;
  readonly rules: TripRules;
  readonly place = new Map<string, TripPlace>();
  readonly circle = new Map<string, TripCircle>();
  readonly at = new Map<Node, { x: number; y: number }>();
  readonly inns = new Map<string, Inn[]>();
  private joined = new Map<Node, Step[]>();
  private roads: Road[] = [];
  /** Where the lanes to a land past the edge leave the map. */
  private edges = new Map<string, Node[]>();

  constructor(map: TripMap, rules: TripRules) {
    this.map = map;
    this.rules = rules;
    for (const p of map.places) this.place.set(p.id, p);
    for (const c of map.circles) {
      this.circle.set(c.id, c);
      this.at.set(node(CIRCLE, c.id), c);
    }
    for (const i of map.inns) this.inns.set(i.circle, [...(this.inns.get(i.circle) ?? []), i]);
    for (const r of map.roads) {
      const road: Road = { ...r, n: this.roads.length },
        from = node(PLACE, r.from);
      // Each lane has an end of its own: two lanes to the same land don't meet there, or a trip could leave the map by
      // one and come back by the other.
      const to = r.lane ? node(EDGE, `${r.to}@${road.n}`) : node(PLACE, r.to),
        chain = [from, ...r.ids.map((id) => node(CIRCLE, id)), to];
      this.roads.push(road);
      for (let i = 1; i < chain.length; i++) this.link(chain[i - 1], chain[i], road);
      this.at.set(from, this.place.get(r.from)!);
      if (r.lane) {
        this.at.set(to, this.circle.get(r.ids.at(-1)!) ?? this.place.get(r.to)!);
        this.edges.set(r.to, [...(this.edges.get(r.to) ?? []), to]);
      } else this.at.set(to, this.place.get(r.to)!);
    }
    this.seat();
  }
  private link(a: Node, b: Node, road: Road): void {
    for (const [from, to] of [
      [a, b],
      [b, a],
    ])
      this.joined.set(from, [...(this.joined.get(from) ?? []), { node: to, road }]);
  }
  /** A place that a lane leaves from, and that no road ends at (Byblood), sits on its nearest road circle. */
  private seat(): void {
    const on = new Set<Node>();
    for (const r of this.roads)
      if (!r.lane)
        for (const n of [node(PLACE, r.from), node(PLACE, r.to), ...r.ids.map((id) => node(CIRCLE, id))]) on.add(n);
    for (const r of [...this.roads]) {
      const from = node(PLACE, r.from);
      if (!r.lane || on.has(from)) continue;
      const p = this.place.get(r.from)!;
      let best: Node | undefined,
        near = Infinity;
      for (const n of on) {
        const far = isCircle(n) ? this.km(this.at.get(n)!, p) : Infinity;
        if (far < near) [best, near] = [n, far];
      }
      if (!best) continue;
      const link: Road = { from: r.from, to: r.from, ids: [], link: true, n: this.roads.length };
      this.roads.push(link);
      this.link(from, best, link);
      on.add(from);
    }
  }
  km(a: { x: number; y: number }, b: { x: number; y: number }): number {
    return Math.hypot(a.x - b.x, a.y - b.y) * this.map.kmPerPixel;
  }
  /** Does a road end at this place? */
  reaches = (p: TripPlace | undefined): boolean => !!p && this.joined.has(node(PLACE, p.id));

  /** Where an end of the trip joins the roads, and how far it is to walk there. */
  private attach(end: End): { node: Node; km: number }[] {
    const p = end.place;
    if (p) {
      if (p.off_map) return (this.edges.get(p.id) ?? []).map((n) => ({ node: n, km: 0 }));
      if (this.reaches(p)) return [{ node: node(PLACE, p.id), km: 0 }];
      const city = p.in && this.place.get(p.in);
      if (city) return this.attach({ place: city, x: city.x, y: city.y });
    }
    const all = [...this.at]
      .filter(([n]) => n[0] !== EDGE && this.joined.has(n))
      .map(([n, at]) => ({ node: n, km: this.km(end, at) }))
      .sort((a, b) => a.km - b.km);
    if (all.length && all[0].km <= this.rules.off_road.join_km) return [{ node: all[0].node, km: 0 }];
    return all.slice(0, 4);
  }

  /** The way for one way to travel. On the shared boat, which a walker takes over the water too, it keeps off the roads
   *  where only private boats go, and off the water around the places they are kept from. */
  trip(from: End, to: End, way: TripWay): Path | typeof NO_SHARED | null {
    const any = this.find(from, to),
      none = this.rules.private_only?.places ?? [],
      there = ({ place }: End) => !!place && (none.includes(place.id) || none.includes(place.in ?? '')),
      closed = (p: Path) =>
        p.steps.some(
          (s) =>
            s.road.private ||
            ((there(from) || there(to)) && isCircle(s.node) && !!this.circle.get(idIn(s.node))!.water),
        ),
      days = (p: Path) => p.steps.filter((s) => isCircle(s.node) && !s.road.link).length;
    if (!any || !(way.id === 'shared' || way.land_only) || !closed(any)) return any;
    const round = this.find(from, to, true);
    if (!round || round.direct || closed(round)) return NO_SHARED;
    return { ...round, shorter: days(round) > days(any) };
  }

  /** The fewest days: each circle is a day's stage, and the walk off the road goes by its own pace. Then the fewest turns
   *  onto another road between towns, and then the lower fare. */
  find(from: End, to: End, shared = false): Path | null {
    const { fares, off_road } = this.rules,
      perDay = off_road.km_per_day,
      starts = this.attach(from),
      ends = this.attach(to);
    if (!starts.length || !ends.length) return null;
    const goal = new Map<Node, number>();
    for (const e of ends) goal.set(e.node, Math.min(goal.get(e.node) ?? Infinity, e.km));
    // A state is a node and the road it was reached by, so that leaving a road at a circle that two of them share
    // counts as a turn.
    interface State {
      node: Node;
      road?: Road;
      before?: State;
      kmStart: number;
      cost: number;
    }
    const DAY = 1e6,
      TURN = 1e3,
      best = new Map<string, State>(),
      done = new Set<string>(),
      open: string[] = [],
      idOf = (n: Node, road?: Road) => `${n}|${road?.n ?? ''}`,
      offer = (it: State) => {
        const id = idOf(it.node, it.road),
          was = best.get(id);
        if (was && was.cost <= it.cost) return;
        best.set(id, it);
        open.push(id);
      };
    for (const s of starts) offer({ node: s.node, kmStart: s.km, cost: (s.km / perDay) * DAY });
    while (open.length) {
      open.sort((a, b) => best.get(a)!.cost - best.get(b)!.cost);
      const id = open.shift()!;
      if (done.has(id)) continue;
      done.add(id);
      const here = best.get(id)!;
      for (const { node: next, road } of this.joined.get(here.node) ?? []) {
        if (done.has(idOf(next, road)) || (shared && road.private)) continue;
        const into = isCircle(next) && !road.link,
          turns = here.road && here.road !== road && isCircle(here.node) && !road.link && !here.road.link;
        offer({
          node: next,
          road,
          before: here,
          kmStart: here.kmStart,
          cost: here.cost + (into ? DAY + (road.main ? fares.main : fares.other) : 0) + (turns ? TURN : 0),
        });
      }
    }
    let end: State | undefined,
      least = Infinity;
    for (const s of best.values()) {
      const km = goal.get(s.node);
      if (km === undefined) continue;
      const cost = s.cost + (km / perDay) * DAY;
      if (cost < least) [end, least] = [s, cost];
    }
    // Two spots off the roads: straight across can beat the walk to a road and back.
    const straight =
      !this.reaches(from.place) && !this.reaches(to.place) && !to.place?.off_map ? this.km(from, to) : Infinity;
    if ((straight / perDay) * DAY < least) return { steps: [], kmStart: straight, kmEnd: 0, direct: true };
    if (!end) return null;
    const steps: Step[] = [],
      last = end.node,
      { kmStart } = end;
    let at = end;
    for (; at.before; at = at.before) steps.unshift({ node: at.node, road: at.road! });
    return { first: at.node, steps, kmStart, kmEnd: goal.get(last)!, last };
  }

  /** The roads of a path in order, each with its circles. */
  legs(path: Path): Leg[] {
    const legs: Leg[] = [];
    for (const { node: n, road } of path.steps) {
      if (road.link) continue; // sitting on a circle, not travelling to it
      let leg = legs.at(-1);
      if (leg?.road !== road) legs.push((leg = { road, circles: [], start: n }));
      if (isCircle(n)) leg.circles.push(this.circle.get(idIn(n))!);
      else leg.end = n;
    }
    // A road that is left at its first circle, straight into its town, is one leg and not two.
    const out: Leg[] = [];
    for (const leg of legs)
      if (leg.circles.length || !out.length) out.push(leg);
      else out.at(-1)!.end = leg.end;
    let at = path.first!;
    for (const leg of out) {
      leg.start = at;
      at = leg.end ?? node(CIRCLE, leg.circles.at(-1)!.id);
    }
    return out;
  }
}
export interface Leg {
  road: TripRoad;
  circles: TripCircle[];
  start: Node;
  /** The town it ends at, or the edge of the map. */
  end?: Node;
}

export interface Paid {
  id: string;
  name: string;
  person: number;
  wagon: number;
  /** On foot, by a way of its own that is free. */
  walk: boolean;
  walk_name: string;
  minutes: number;
  up: boolean;
  pearls: number;
  q?: string;
}
/** The fees that are paid at a place on the way: a trip pays one each time it comes in by a road of one side and leaves
 *  by a road of the other. */
function crossingsOf(rules: TripRules, legs: Leg[], way: TripWay, people: number): Paid[] {
  return (rules.crossings ?? []).flatMap((x) => {
    const side = ({ from, to }: TripRoad): number => {
      const other = from === x.place ? to : to === x.place ? from : '';
      return (x.sides ?? []).findIndex((s) => s.includes(other));
    };
    return legs.slice(1).flatMap((leg, i) => {
      const a = side(legs[i].road),
        b = side(leg.road);
      if (legs[i].end !== node(PLACE, x.place) || a < 0 || b < 0 || a === b) return [];
      const walk = !!x.walk_free && !!way.land_only && !way.fare,
        wagon = x.wagon && x.wagon_ways?.includes(way.id) ? x.wagon : 0,
        person = walk ? 0 : x.person,
        to = x.walk_minutes_to as Record<number, number> | undefined;
      return {
        id: x.id,
        name: x.name,
        person,
        wagon,
        walk,
        walk_name: walk ? (x.walk_name ?? '') : '',
        minutes: walk ? Number(to?.[b] ?? 0) : 0,
        up: walk && b < a,
        pearls: person * people + wagon,
        q: x.status === 'proposed' ? x.q : x.sides_status === 'proposed' ? x.sides_q : undefined,
      };
    });
  });
}

export interface Asked {
  way: string;
  egua: string;
  people: number;
  /** A kind of inn, or 'camp'. */
  sleep: string;
  food: boolean;
  /** Days a circle takes: a campaign's own pace. */
  pace: number;
}
export interface Trip {
  path: Path;
  legs: Leg[];
  way: TripWay;
  people: number;
  circles: string[];
  water: Record<Water, number>;
  /** What it walks away from the roads. */
  km: number;
  days: number;
  nights: number;
  inns: Inn[];
  cost: Record<Cost, number>;
  crossings: Paid[];
  /** The worst on the way: bandits, nature, and the lowest Hash band. */
  danger: [number, number, number];
  /** The questions that still wait for Deovandski and that these numbers stand on. */
  open: string[];
}
export type Cost = 'fares' | 'escort' | 'inns' | 'upkeep' | 'food' | 'crossings' | 'total';

/** The days, the nights and the money of a path. */
export function priced(roads: Roads, path: Path, asked: Asked): Trip {
  const { rules } = roads,
    { fares, nights, eguas, food, off_road, stage } = rules,
    way = rules.ways.find((w) => w.id === asked.way) ?? rules.ways[0],
    shared = rules.ways.find((w) => w.id === 'shared')!,
    egua = eguas.kinds.find((k) => k.id === asked.egua) ?? eguas.kinds[0],
    tier = nights.tiers.find((t) => t.id === asked.sleep),
    people = Math.max(1, Math.min(99, Math.floor(Number(asked.people)) || 1)),
    pace = Math.max(1, Number(asked.pace) || 1),
    open = new Set<string | undefined>(),
    wait = (it: Ruled): void => void (it.status === 'proposed' && open.add(it.q)),
    circles: string[] = [],
    water = { sea: 0, lake: 0, swamp: 0 },
    inns: Inn[] = [],
    danger: [number, number, number] = [0, 0, 0];
  let fare = 0,
    land = 0,
    beds = 0;
  wait(way);
  for (const s of path.steps) {
    if (!isCircle(s.node) || s.road.link) continue;
    const c = roads.circle.get(idIn(s.node))!,
      seat = s.road.main ? fares.main : fares.other;
    if (s.road.main) wait({ status: fares.main_roads_status, q: fares.main_roads_q });
    if (way.egua) wait({ status: eguas.fare_status, q: eguas.fare_q });
    fare += seat * (way.land_only && c.water ? shared.fare : way.egua ? egua.fare : way.fare);
    circles.push(c.id);
    if (c.danger) {
      const [bandits, nature, hash] = c.danger;
      danger[0] = Math.max(danger[0], bandits);
      danger[1] = Math.max(danger[1], nature);
      if (hash) danger[2] = danger[2] ? Math.min(danger[2], hash) : hash;
    }
    if (c.water) {
      water[c.water]++;
      continue;
    }
    land++;
    const here = roads.inns.get(c.id);
    if (!here) continue;
    inns.push(...here);
    if (tier && !way.bunk) {
      beds += tier.price * (tier.id === 'pearl' ? 1 : nights.road_markup) * people;
      wait(nights);
    }
  }
  const km = path.kmStart + path.kmEnd;
  if (km > 0) wait(off_road);
  if (asked.food) wait(food);
  const off = km > 0 ? Math.ceil(km / off_road.km_per_day) : 0,
    extra = way.extra_night_every ? Math.floor(land / way.extra_night_every) : 0,
    days = circles.length * stage.days_per_circle * pace + extra + off,
    asleep = circles.length * stage.nights_per_circle * pace + extra + off,
    legs = path.direct ? [] : roads.legs(path),
    crossings = crossingsOf(rules, legs, way, people);
  for (const x of crossings) open.add(x.q);
  const cost = {
    fares: Math.round(fare * people),
    escort: (way.escort ?? 0) * circles.length,
    inns: Math.round(beds),
    upkeep: way.egua ? eguas.upkeep * asleep * people : 0,
    food: asked.food ? food.per_day * days * people : 0,
    crossings: crossings.reduce((n, x) => n + x.pearls, 0),
  };
  const { private_only } = rules;
  if (path.shorter && way.land_only) wait({ status: private_only?.walk_status, q: private_only?.walk_q });
  return {
    path,
    legs,
    way,
    people,
    circles,
    water,
    km: Math.round(km),
    days,
    nights: asleep,
    inns,
    cost: { ...cost, total: Object.values(cost).reduce((a, b) => a + b, 0) },
    crossings,
    danger,
    open: [...open].filter((q) => q !== undefined).sort(),
  };
}

// ---- the line on the map
/** Two circles on either side of a town that are no further apart than this are neighbours. */
const PASS_BY = 100;
/** Where the trip goes on the map. A road ends at a city's gate, so the line comes in by one gate and leaves by another. A
 *  town that the trip only passes by isn't turned into: the line goes from circle to circle, as the road does. */
export function lineOfTrip(roads: Roads, path: Path, from: End, to: End): Point[] {
  if (path.direct)
    return apart([
      [from.x, from.y],
      [to.x, to.y],
    ]);
  const { at, map } = roads,
    spot = (n: Node): Point => [at.get(n)!.x, at.get(n)!.y],
    far = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]),
    nodes = [path.first!, ...path.steps.map((s) => s.node)],
    is = (end: End, n: Node) => !!end.place && n === node(PLACE, end.place.id),
    points: Point[] = is(from, nodes[0]) ? [] : [[from.x, from.y]];
  nodes.forEach((n, i) => {
    const before = nodes[i - 1] as Node | undefined,
      after = nodes[i + 1] as Node | undefined,
      between = before && after && isCircle(before) && isCircle(after);
    if (n[0] === PLACE && between && far(spot(before), spot(after)) <= PASS_BY) return;
    let missing = !before && !after;
    const gate = (circle: Node | undefined): Point[] => {
      if (!circle) return [];
      const way = n[0] === PLACE && isCircle(circle) ? map.gates[`${idIn(n)}~${idIn(circle)}`] : undefined;
      if (!way) missing = true;
      // On the way through, a gate right beside its circle would only make a kink.
      return !way || (before && after && way.length === 1 && far(way[0], spot(circle)) < 20) ? [] : way;
    };
    const comes = gate(before),
      goes = gate(after);
    points.push(...comes, ...(missing ? [spot(n)] : []), ...[...goes].reverse());
  });
  if (path.kmEnd || (to.place?.in && !is(to, nodes.at(-1)!))) points.push([to.x, to.y]);
  return apart(points);
}
/** Without a point that lies on the one before it. */
const apart = (points: Point[]): Point[] =>
  points.filter((p, i) => !i || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]);
