// How long Winga mail takes, the same in every game (World Lore Q&A › Travel, T13). The rule is "winga_mail" in
// HusbandOutWorld's content/travel.json, which tools/data.ts copies: it's changed there, with its World Lore lines. This is
// a port of tools/winga_mail.py there, whose first lines say the rule in words: change both. `wrongDays` checks it
// against the examples the rule carries.
//
//   const mail = post(world, travel);
//   mail.days('sanbi', 'forway')     // 3 days one way
//   mail.answer('sanbi', 'forway')   // 6 days until an answer is back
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
  examples: [from: string, to: string, circles: number, days: number][];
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
  /** Road circles between two places, by the way with the fewest. */
  circles(from: string, to: string): number | undefined;
  /** Days one way, or undefined where a place has no embassy. */
  days(from: string, to: string): number | undefined;
  /** Days until an answer is back. */
  answer(from: string, to: string): number | undefined;
}

export function post(world: MailWorld, rules: MailRules): Post {
  const rule = rules.winga_mail,
    places = new Map(world.places.map((p) => [p.id, p]));
  const near = new Map<Stop, Set<Stop>>(),
    ways = new Map<Stop, Map<Stop, number>>();
  const join = (a: Stop, b: Stop) => {
    for (const [x, y] of [
      [a, b],
      [b, a],
    ])
      near.set(x, (near.get(x) ?? new Set()).add(y));
  };
  for (const r of world.routes) {
    const way: Stop[] = [r.from, ...r.ids, r.to];
    for (let i = 1; i < way.length; i++) join(way[i - 1], way[i]);
  }
  const circles = world.circles.filter((c) => near.has(c.id));
  for (const p of world.places) {
    if (near.has(p.id) || p.off_map || p.in || !['city', 'village'].includes(p.kind)) continue;
    let best = circles[0],
      far = Infinity;
    for (const c of circles) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < far || (d === far && c.id < best.id)) {
        best = c;
        far = d;
      }
    }
    if (best) join(p.id, best.id);
  }
  // Only circles count, so a town is reached for nothing: it goes to the front of the line.
  const from = (start: Stop) => {
    const known = ways.get(start);
    if (known) return known;
    const best = new Map<Stop, number>([[start, 0]]),
      line: Stop[] = [start],
      done = new Set<Stop>();
    while (line.length) {
      const at = line.shift()!;
      if (done.has(at)) continue;
      done.add(at);
      for (const to of near.get(at) ?? []) {
        const n = best.get(at)! + (typeof to === 'number' ? 1 : 0);
        if (n >= (best.get(to) ?? Infinity)) continue;
        best.set(to, n);
        if (typeof to === 'number') line.push(to);
        else line.unshift(to);
      }
    }
    ways.set(start, best);
    return best;
  };
  const town = (id: string) => places.get(id)?.in ?? id; // a landmark is in its city
  const count = (a: string, b: string) => from(town(a)).get(town(b));
  const embassies = [
    ...new Set(['forway', ...world.places.flatMap((p) => (p.id.endsWith('-embassy') && p.in ? [p.in] : []))]),
  ].sort();
  const nearest = (place: string) => {
    const a = town(place),
      at = places.get(a);
    if (embassies.includes(a) || !at) return embassies.find((e) => e === a);
    const far = (e: string) => Math.hypot(places.get(e)!.x - at.x, places.get(e)!.y - at.y);
    return embassies
      .filter((e) => count(a, e) !== undefined)
      .sort((e, f) => count(a, e)! - count(a, f)! || far(e) - far(f))[0]; // by name when both are the same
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
    days,
    answer: (a, b) => {
      const n = days(a, b);
      return n === undefined ? n : 2 * n || rule.same_town_answer_days;
    },
  };
}

/** The rule's own examples that this port gets wrong. */
export const wrongDays = (mail: Post, rule: WingaRule): string[] => [
  ...rule.examples.flatMap(([a, b, circles, days]) =>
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
