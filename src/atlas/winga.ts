// How long Winga mail takes, the same in every game (World Lore Q&A › Travel, T13 and T15). The rule is "winga_mail" in
// HusbandOutWorld's content/travel.json, which tools/data.ts copies: it's changed there, with its World Lore lines. This is
// a port of tools/winga_mail.py there, whose first lines say the rule in words: change both. `wrongDays` checks it
// against the examples the rule carries.
//
//   const mail = post(world, travel);
//   mail.days('sanbi', 'forway')     // 3 days one way
//   mail.answer('sanbi', 'forway')   // 6 days until an answer is back
//   mail.way('sanbi', 'forway')      // the road circles it flies over: never the open ocean
//   mail.nearest('cruro')            // 'tastyleaf': Winga mail flies only between embassies, so Cruro's waits there
import type { Said } from '../people/adventurers.ts';

export interface WingaRule {
  circles_per_day: number;
  min_days: number;
  same_town_days: number;
  same_town_answer_days: number;
  price: number;
  max_weight: number;
  since: number;
  leaves: string;
  keeps: (Said & { q?: string })[];
  /** The road circles farther from land than a Winga flies, and the places it goes round. Older copies have neither. */
  open_ocean?: number[];
  goes_round?: string[];
  examples: [from: string, to: string, circles: number, days: number][];
  way_examples?: [from: string, to: string, circles: number, days: number][];
  nearest_examples: [place: string, embassy: string][];
}
export interface MailRules {
  winga_mail: WingaRule;
}
export interface MailWorld {
  places: { id: string; name: string; kind: string; x: number; y: number; in?: string; off_map?: unknown }[];
  circles: { id: number; x: number; y: number }[];
  routes: { from: string; to: string; ids: number[] }[];
}
type Stop = string | number; // a town by its id, a road circle by its number

export interface Post {
  /** Every named city and village on this side of the map's edge, with an embassy or not. */
  towns: string[];
  /** The towns with an embassy, the only ones Winga mail flies between. */
  embassies: string[];
  /** The town whose embassy keeps a place's letters: itself when it has one. */
  nearest(place: string): string | undefined;
  /** Road circles a Winga flies over between two towns: along the roads and the coast, by the way with the fewest. */
  circles(from: string, to: string): number | undefined;
  /** Those circles, in order. */
  way(from: string, to: string): number[];
  /** Days one way, or undefined where a place has no embassy. */
  days(from: string, to: string): number | undefined;
  /** Days until an answer is back. */
  answer(from: string, to: string): number | undefined;
}

/** The best way to a stop: its road circles, how far that is on the map, and the stop before it. */
interface Best {
  circles: number;
  far: number;
  before: Stop | null;
}

export function post(world: MailWorld, rules: MailRules): Post {
  const rule = rules.winga_mail,
    places = new Map(world.places.map((p) => [p.id, p])),
    spots = new Map<Stop, { x: number; y: number }>([...world.places, ...world.circles].map((s) => [s.id, s]));
  type Roads = Map<Stop, Set<Stop>>;
  const near: Roads = new Map(), // for whoever travels
    flown: Roads = new Map(); // where Wingas fly
  const join = (roads: Roads, a: Stop, b: Stop) => {
    for (const [x, y] of [
      [a, b],
      [b, a],
    ])
      roads.set(x, (roads.get(x) ?? new Set()).add(y));
  };
  const never = new Set<Stop>(rule.open_ocean ?? []),
    round = new Set(rule.goes_round ?? []);
  for (const r of world.routes) {
    const way: Stop[] = [r.from, ...r.ids, r.to];
    for (let i = 1; i < way.length; i++) {
      const [a, b] = [way[i - 1], way[i]];
      join(near, a, b);
      if (!never.has(a) && !never.has(b) && !round.has(r.from) && !round.has(r.to)) join(flown, a, b);
    }
  }
  const away = (a: Stop, b: Stop) => {
    const [p, q] = [spots.get(a), spots.get(b)];
    return p && q ? Math.hypot(p.x - q.x, p.y - q.y) : 0;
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
          circles: here.circles + (typeof to === 'number' ? 1 : 0),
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
      out: number[] = [];
    for (let at: Stop | null = town(b); at !== null; at = best.get(at)?.before ?? null)
      if (typeof at === 'number') out.unshift(at);
    return out;
  };
  const embassies = [
    ...new Set(['forway', ...world.places.flatMap((p) => (p.id.endsWith('-embassy') && p.in ? [p.in] : []))]),
  ].sort();
  const nearest = (place: string) => {
    const a = town(place);
    if (embassies.includes(a) || !places.has(a)) return embassies.find((e) => e === a);
    const trip = from(a, near);
    return embassies
      .filter((e) => trip.has(e))
      .sort((e, f) => trip.get(e)!.circles - trip.get(f)!.circles || away(a, e) - away(a, f))[0]; // by name when both are the same
  };
  const days = (a: string, b: string) => {
    if (![a, b].every((x) => embassies.includes(town(x)))) return undefined;
    if (town(a) === town(b)) return rule.same_town_days;
    const n = count(a, b);
    return n === undefined ? undefined : Math.max(rule.min_days, Math.ceil(n / rule.circles_per_day));
  };
  return {
    towns: [...near.keys()].filter((k) => typeof k === 'string').sort(),
    embassies,
    nearest,
    circles: count,
    way,
    days,
    answer: (a, b) => {
      const n = days(a, b);
      return n === undefined ? n : 2 * n || rule.same_town_answer_days;
    },
  };
}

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
