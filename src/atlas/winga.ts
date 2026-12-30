// How long Winga mail takes, the same in every game (World Lore Q&A › Travel, T13, T15, T16, T18 and T19). The rule is "winga_mail"
// in world/travel.json, and where a Winga can fly is in world/paths.json, the one list of paths that travellers use too
// (T17). HusbandOutWorld has the same steps in Python (tools/winga_mail.py, whose first lines say the rule in words), for
// the days it publishes to the games: change both. `wrongDays` checks this one against the examples the rule carries.
//
//   const mail = post(world, travel, paths);
//   mail.days('sanbi', 'forway')     // 3 days one way
//   mail.answer('sanbi', 'forway')   // 6 days until an answer is back
//   mail.line('sanbi', 'forway')     // the way it flies on the map, from door to door
//   mail.nearest('cruro')            // 'tastyleaf': Winga mail flies only between embassies, so Cruro's waits there
//   mail.held('sanbi', 'forway', 379386, storms(rule, W, climateAt))   // the days that storms take, for a letter that leaves then
import type { Said } from '../people/adventurers.ts';
import type { Climate, Kind, makeWeather } from './weather.ts';

export interface WingaRule {
  circles_per_day: number;
  min_days: number;
  same_town_days: number;
  same_town_answer_days: number;
  price: number;
  max_weight: number;
  since: number;
  leaves: string;
  /** What each storm on the way costs a letter, in days, and the weather that counts as one. */
  storm_days: number;
  held_by: Kind[];
  keeps: (Said & { q?: string })[];
  /** Towns with no embassy that get mail all the same, each with the place in it that Wingas fly to. */
  outposts: Record<string, string>;
  rest_stops: RestStop[];
  /** Ways that only some letters take, such as the castle's mood from Bahyum's village to Tolerideme. */
  own_lines?: OwnLine[];
  examples: [from: string, to: string, circles: number, days: number][];
  way_examples?: [from: string, to: string, circles: number, days: number][];
  nearest_examples: [place: string, embassy: string][];
  /** `leaves` is a day counted as the weather counts it (weather/README.md), and `days` has the storms in it. */
  storm_examples?: [from: string, to: string, leaves: number, days: number][];
}
export interface OwnLine {
  from: string;
  to: string;
  carries: string;
  for: string;
}
/** Where Wingas rest: a village, an inn, a lighthouse (`of` is its village), a Sunpathing Tower, something else that stands there (`name`), or a small Winga Rest by a road circle. */
export interface RestStop {
  id: string;
  kind: 'village' | 'inn' | 'lighthouse' | 'tower' | 'landmark' | 'winga-rest';
  /** The road circles or places of the way that it is for. */
  by: Stop[];
  of?: string;
  name?: string;
  x?: number;
  y?: number;
  status?: 'proposed';
}
/** One stretch of world/paths.json: who can go along it, and the spots of a straight flight, which count as circles. */
export interface Stretch {
  id: string;
  a: Stop;
  b: Stop;
  on: string;
  roads: string[];
  who: string[];
  points?: Spot[];
  /** The way a boat takes (world/README.md), and the numbers of the corners it reaches over land. */
  line?: Spot[];
  dry?: number[];
}
export interface MailRules {
  winga_mail: WingaRule;
}
export interface MailWorld {
  places: { id: string; name: string; kind: string; x: number; y: number; in?: string; off_map?: unknown }[];
  unnamed: { id: string; x: number; y: number }[];
  circles: { id: number; x: number; y: number }[];
  /** The lanes past the map's edge have a `to` that is on no road. */
  lanes: { from: string; to?: string }[];
}
type Stop = string | number; // a place by its id, a road circle by its number
type Spot = [x: number, y: number];

/** Does the weather of a day keep a Winga from flying over a spot of the map? */
export type Storms = (day: number, at: Spot) => boolean;
/** Noon's weather is the day's. */
const NOON = 8;
export const storms =
  (
    rule: Pick<WingaRule, 'held_by'>,
    weather: ReturnType<typeof makeWeather>,
    climateAt: (at: Spot) => Climate,
  ): Storms =>
  (day, at) =>
    rule.held_by.includes(weather.at(day, NOON, at[0], at[1], climateAt(at)).kind);

/** The days that storms take from a letter that leaves on `day`: for each day lost, how many days it has flown by then.
 *  A Winga waits when there is a storm at noon over a stop it would fly that day. The day after, it flies whatever the
 *  weather, so no letter takes more than twice its days (World Lore Q&A › Travel, Q22). */
export function heldUp(
  stops: Spot[],
  rule: Pick<WingaRule, 'circles_per_day' | 'storm_days'>,
  day: number,
  bad: Storms,
): number[] {
  const { circles_per_day: pace, storm_days: costs } = rule,
    lost: number[] = [];
  for (let flown = 0; flown * pace < stops.length; flown++)
    if (stops.slice(flown * pace, (flown + 1) * pace).some((at) => bad(day + flown + lost.length, at)))
      lost.push(...Array<number>(costs).fill(flown));
  return lost;
}

export interface Post {
  /** Every named city and village on this side of the map's edge, with an embassy or not. */
  towns: string[];
  /** The towns with an embassy, the only ones Winga mail flies between. */
  embassies: string[];
  /** Those, and the outposts: every town a letter can fly to. */
  posts: string[];
  /** The town whose embassy keeps a place's letters: itself when it has one. */
  nearest(place: string): string | undefined;
  /** Road circles a Winga flies over between two towns, by the way with the fewest. A straight flight has spots that count as one each. */
  circles(from: string, to: string): number | undefined;
  /** The whole way, by its stops: a place, a road circle by its number, or "x,y" for a spot of a straight flight. */
  way(from: string, to: string): Stop[];
  /** Does any Winga fly over this place or road circle? */
  flies(stop: Stop): boolean;
  /** The whole way on the map, from door to door: by the road circles, and right to the rest stops beside them. */
  line(from: string, to: string): Spot[];
  /** Every piece of a way that some letter takes, each once, and whether it goes straight through the air, with no road under it. */
  net(): { from: Spot; to: Spot; air: boolean }[];
  /** The ways that only some letters take, and how long they are. No other letter for a town without an embassy flies there. */
  own: (OwnLine & { circles: number; days: number })[];
  /** The rest stops along a way, by the number of the stop on it that each is beside. */
  resting(way: Stop[], kinds?: RestStop['kind'][]): Map<number, RestStop>;
  /** Where on a way a Winga can rest: at the rest stops, and in the towns with an embassy. */
  rests: Spot[];
  /** Where a rest stop is. */
  spot(stop: RestStop): Spot;
  /** Days one way, or undefined where a place gets no mail. */
  days(from: string, to: string): number | undefined;
  /** The road circles and the spots in the air that a letter flies over, which make its days (heldUp). */
  stops(from: string, to: string): Spot[];
  /** The days that storms take from a letter which leaves on that day (heldUp). It lands that many days later. */
  held(from: string, to: string, day: number, bad: Storms): number[];
  /** Days until an answer is back. */
  answer(from: string, to: string): number | undefined;
}

/** The best way to a stop: its road circles, how far that is on the map, and the stop before it. */
interface Best {
  circles: number;
  far: number;
  before: Stop | null;
}

export function post(world: MailWorld, rules: MailRules, stretches: Stretch[]): Post {
  const rule = rules.winga_mail,
    places = new Map(world.places.map((p) => [p.id, p])),
    spots = new Map<Stop, Spot>([...world.places, ...world.unnamed, ...world.circles].map((s) => [s.id, [s.x, s.y]]));
  // A straight flight can go by a rest stop that is nowhere else on the map, such as a tribe's hut in Cruro.
  for (const s of rule.rest_stops) if (s.x !== undefined && s.y !== undefined) spots.set(s.id, [s.x, s.y]);
  const piece = (a: Stop | Spot, b: Stop | Spot) => [String(a), String(b)].sort().join(' ');
  type Roads = Map<Stop, Set<Stop>>;
  const near: Roads = new Map(), // for whoever travels
    flown: Roads = new Map(), // where Wingas fly
    air = new Set<string>(), // stops between which there is no road
    counts = new Set<Stop>(world.circles.map((c) => c.id)); // what adds to the length of a way: circles, and spots in the air
  const join = (roads: Roads, a: Stop, b: Stop) => {
    for (const [x, y] of [
      [a, b],
      [b, a],
    ])
      roads.set(x, (roads.get(x) ?? new Set()).add(y));
  };
  const lanes = new Set(world.lanes.flatMap((l) => (l.to ? [`${l.from}~${l.to}`] : [])));
  for (const s of stretches) {
    if (s.on !== 'air' && !s.roads.every((r) => lanes.has(r))) join(near, s.a, s.b);
    if (!s.who.includes('winga')) continue;
    const between = (s.points ?? []).map((at) => {
      const id = `${at[0]},${at[1]}`;
      spots.set(id, at);
      counts.add(id);
      return id;
    });
    const way = [s.a, ...between, s.b];
    for (let i = 1; i < way.length; i++) {
      join(flown, way[i - 1], way[i]);
      if (s.on === 'air') air.add(piece(way[i - 1], way[i]));
    }
  }
  const outposts = rule.outposts;
  for (const [town, at] of Object.entries(outposts)) join(flown, town, at);
  const away = (a: Stop, b: Stop) => {
    const [p, q] = [spots.get(a), spots.get(b)];
    return p && q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0;
  };
  const circles = world.circles.filter((c) => near.has(c.id));
  for (const p of world.places) {
    if (near.has(p.id) || p.off_map || p.in || !['city', 'village'].includes(p.kind)) continue;
    let best = circles[0],
      far = Infinity;
    for (const c of circles) {
      const d = away(c.id, p.id);
      if (d < far || (d === far && c.id < best.id)) {
        best = c;
        far = d;
      }
    }
    if (best) join(near, p.id, best.id);
  }
  // The fewest circles first, then the shorter way on the map. A town isn't a circle, so going through one adds nothing.
  const known = new Map<Roads, Map<Stop, Map<Stop, Best>>>([
    [near, new Map()],
    [flown, new Map()],
  ]);
  const from = (start: Stop, roads: Roads) => {
    const ways = known.get(roads)!,
      done = ways.get(start);
    if (done) return done;
    const best = new Map<Stop, Best>([[start, { circles: 0, far: 0, before: null }]]),
      open = new Set<Stop>([start]);
    const sooner = (a: Best, b: Best) => a.circles < b.circles || (a.circles === b.circles && a.far < b.far);
    while (open.size) {
      let at: Stop | undefined;
      for (const s of open) if (at === undefined || sooner(best.get(s)!, best.get(at)!)) at = s;
      open.delete(at!);
      const here = best.get(at!)!;
      for (const to of roads.get(at!) ?? []) {
        const next: Best = {
          circles: here.circles + (counts.has(to) ? 1 : 0),
          far: here.far + away(at!, to),
          before: at!,
        };
        const old = best.get(to);
        if (old && !sooner(next, old)) continue;
        best.set(to, next);
        open.add(to);
      }
    }
    ways.set(start, best);
    return best;
  };
  const town = (id: string) => places.get(id)?.in ?? id; // a landmark is in its city
  const count = (a: string, b: string) => from(town(a), flown).get(town(b))?.circles;
  const way = (a: string, b: string) => {
    const best = from(town(a), flown),
      out: Stop[] = [];
    if (best.has(town(b)))
      for (let at: Stop | null = town(b); at !== null; at = best.get(at)?.before ?? null) out.unshift(at);
    return out;
  };
  const stops = (a: string, b: string) => way(a, b).flatMap((at) => (counts.has(at) ? [spots.get(at)!] : []));
  const spot = (s: RestStop): Spot =>
    s.x === undefined || s.y === undefined ? spots.get(s.kind === 'winga-rest' ? s.by[0] : s.id)! : [s.x, s.y];
  // A rest stop is for one stop of a way, the nearest to it, and a stop of the way has one, the tower before the others.
  const resting = (stops: Stop[], kinds?: RestStop['kind'][]) => {
    const out = new Map<number, RestStop>(),
      far = (s: RestStop, i: number) => {
        const [[x, y], [u, v]] = [spot(s), spots.get(stops[i])!];
        return (s.kind === 'tower' ? 0 : 1e4) + Math.hypot(x - u, y - v);
      };
    for (const s of rule.rest_stops) {
      if (!spot(s) || (kinds && !kinds.includes(s.kind))) continue;
      let at = -1;
      stops.forEach((stop, i) => {
        if (s.by.includes(stop) && spots.has(stop) && (at < 0 || far(s, i) < far(s, at))) at = i;
      });
      const other = out.get(at);
      if (at >= 0 && (!other || far(s, at) < far(other, at))) out.set(at, s);
    }
    return out;
  };
  // The mail of an outpost starts and ends at its own place, not in the middle of the town. On the way a Winga goes right
  // to where it rests, and the road circle beside it still counts for the days (Deovandski, 2026-12-30: "actually have that
  // go into the towers where the wynga themselves goes there").
  const legs = (a: string, b: string): { stop: Stop; at: Spot }[] => {
    const all = way(a, b).filter((at) => !(at in outposts)),
      rest = resting(all);
    return all.map((stop, i) => {
      const s = i && i < all.length - 1 ? rest.get(i) : undefined;
      return { stop, at: s ? spot(s) : spots.get(stop)! };
    });
  };
  const line = (a: string, b: string) => legs(a, b).map((l) => l.at);
  const embassies = [
    ...new Set(['forway', ...world.places.flatMap((p) => (p.id.endsWith('-embassy') && p.in ? [p.in] : []))]),
  ].sort();
  const posts = [...embassies, ...Object.keys(outposts)].sort();
  const nearest = (place: string) => {
    const a = town(place);
    if (posts.includes(a) || !places.has(a)) return posts.find((e) => e === a);
    const trip = from(a, near);
    return embassies
      .filter((e) => trip.has(e))
      .sort((e, f) => trip.get(e)!.circles - trip.get(f)!.circles || away(a, e) - away(a, f))[0]; // by name when both are the same
  };
  const flight = (n: number) => Math.max(rule.min_days, Math.ceil(n / rule.circles_per_day));
  const days = (a: string, b: string) => {
    if (![a, b].every((x) => posts.includes(town(x)))) return undefined;
    if (town(a) === town(b)) return rule.same_town_days;
    const n = count(a, b);
    return n === undefined ? undefined : flight(n);
  };
  const own = (rule.own_lines ?? []).flatMap((l) => {
    const n = count(l.from, l.to);
    return n === undefined ? [] : [{ ...l, circles: n, days: flight(n) }];
  });
  return {
    towns: [...near.keys()].filter((k): k is string => typeof k === 'string' && places.has(k)).sort(),
    embassies,
    posts,
    nearest,
    circles: count,
    way,
    flies: (stop) => flown.has(stop),
    line,
    net: () => {
      const pieces = new Map<string, { from: Spot; to: Spot; air: boolean }>(),
        pairs = posts.flatMap((a, i) => posts.slice(i + 1).map((b) => [a, b]));
      for (const [a, b] of [...pairs, ...own.map((l) => [l.from, l.to])])
        legs(a, b).forEach((q, i, all) => {
          if (!i) return;
          const p = all[i - 1];
          pieces.set(piece(p.at, q.at), { from: p.at, to: q.at, air: air.has(piece(p.stop, q.stop)) });
        });
      return [...pieces.values()];
    },
    own,
    stops,
    held: (a, b, day, bad) => heldUp(stops(a, b), rule, day, bad),
    resting,
    rests: [...rule.rest_stops.map(spot), ...posts.flatMap((id) => (spots.has(id) ? [spots.get(id)!] : []))].filter(
      Boolean,
    ),
    spot,
    days,
    answer: (a, b) => {
      const n = days(a, b);
      return n === undefined ? n : 2 * n || rule.same_town_answer_days;
    },
  };
}

/** The same for its examples with a storm, which need the weather. */
export const wrongStorms = (mail: Post, rule: WingaRule, bad: Storms): string[] =>
  (rule.storm_examples ?? []).flatMap(([a, b, leaves, days]) => {
    const here = (mail.days(a, b) ?? NaN) + mail.held(a, b, leaves, bad).length;
    return here === days ? [] : [`${a} to ${b}, leaving on day ${leaves}: ${here} days here, ${days} in the rule`];
  });

/** The rule's own examples that this port gets wrong. */
export const wrongDays = (mail: Post, rule: WingaRule): string[] => [
  ...[...rule.examples, ...(rule.way_examples ?? [])].flatMap(([a, b, circles, days]) =>
    mail.circles(a, b) === circles && mail.days(a, b) === days
      ? []
      : [
          `${a} to ${b}: ${mail.circles(a, b)} circles and ${mail.days(a, b)} days here, ${circles} and ${days} in the rule`,
        ],
  ),
  ...rule.nearest_examples.flatMap(([place, embassy]) =>
    mail.nearest(place) === embassy
      ? []
      : [`${place}: its mail is at ${mail.nearest(place)} here, and at ${embassy} in the rule`],
  ),
];
