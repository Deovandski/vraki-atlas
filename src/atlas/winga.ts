// How long Winga mail takes, the same in every game (World Lore Q&A › Travel, T13). The rule is "winga_mail" in
// HusbandOutWorld's content/travel.json, which tools/data.ts copies: it's changed there, with its World Lore lines. This is
// a port of tools/winga_mail.py there, whose first lines say the rule in words: change both. `wrongDays` checks it
// against the examples the rule carries.
//
//   const mail = post(world, travel);
//   mail.days('sanbi', 'forway')     // 3 days one way
//   mail.answer('sanbi', 'forway')   // 6 days until an answer is back
import type { Said } from '../people/adventurers.ts';

export interface WingaRule {
  circles_per_day: number; min_days: number; same_town_days: number; same_town_answer_days: number; off_road_km_per_day: number;
  price: number; max_weight: number; since: number; leaves: string;
  keeps: (Said & { q?: string })[];
  examples: [from: string, to: string, circles: number, days: number][];
}
export interface MailRules { winga_mail: WingaRule; off_road: { join_km: number } }
export interface MailWorld {
  places: { id: string; name: string; kind: string; x: number; y: number; in?: string; off_map?: unknown }[];
  circles: { id: number; x: number; y: number }[];
  routes: { from: string; to: string; ids: number[] }[];
  scale?: { km_per_px?: number };
}
type Stop = string | number; // a town by its id, a road circle by its number

export interface Post {
  /** The towns a letter can be counted to: every named city and village on this side of the map's edge. */
  towns: string[];
  /** The towns with an embassy. */
  embassies: string[];
  /** Road circles between two places, by the way with the fewest. */
  circles(from: string, to: string): number | undefined;
  /** Days one way. */
  days(from: string, to: string): number | undefined;
  /** Days until an answer is back. */
  answer(from: string, to: string): number | undefined;
}

export function post(world: MailWorld, rules: MailRules): Post {
  const rule = rules.winga_mail, px = world.scale?.km_per_px ?? 1.5, places = new Map(world.places.map((p) => [p.id, p]));
  const near = new Map<Stop, Set<Stop>>(), off = new Map<string, number>(), ways = new Map<Stop, Map<Stop, number>>();
  const join = (a: Stop, b: Stop) => { for (const [x, y] of [[a, b], [b, a]]) near.set(x, (near.get(x) ?? new Set()).add(y)); };
  for (const r of world.routes) { const way: Stop[] = [r.from, ...r.ids, r.to]; for (let i = 1; i < way.length; i++) join(way[i - 1], way[i]); }
  const circles = world.circles.filter((c) => near.has(c.id));
  for (const p of world.places) {
    if (near.has(p.id) || p.off_map || p.in || !['city', 'village'].includes(p.kind)) continue;
    let best = circles[0], far = Infinity;
    for (const c of circles) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < far || (d === far && c.id < best.id)) { best = c; far = d; } }
    if (!best) continue;
    join(p.id, best.id);
    if (far * px > rules.off_road.join_km) off.set(p.id, (far * px) / rule.off_road_km_per_day);
  }
  // Only circles count, so a town is reached for nothing: it goes to the front of the line.
  const from = (start: Stop) => {
    const known = ways.get(start);
    if (known) return known;
    const best = new Map<Stop, number>([[start, 0]]), line: Stop[] = [start], done = new Set<Stop>();
    while (line.length) {
      const at = line.shift()!;
      if (done.has(at)) continue;
      done.add(at);
      for (const to of near.get(at) ?? []) {
        const n = best.get(at)! + (typeof to === 'number' ? 1 : 0);
        if (n >= (best.get(to) ?? Infinity)) continue;
        best.set(to, n);
        if (typeof to === 'number') line.push(to); else line.unshift(to);
      }
    }
    ways.set(start, best);
    return best;
  };
  const town = (id: string) => places.get(id)?.in ?? id; // a landmark is in its city
  const count = (a: string, b: string) => from(town(a)).get(town(b));
  const days = (a: string, b: string) => {
    if (town(a) === town(b)) return rule.same_town_days;
    const n = count(a, b);
    return n === undefined ? undefined : Math.max(rule.min_days, Math.ceil(n / rule.circles_per_day + (off.get(town(a)) ?? 0) + (off.get(town(b)) ?? 0) - 1e-9));
  };
  return {
    towns: [...near.keys()].filter((k) => typeof k === 'string').sort(),
    embassies: [...new Set(['forway', ...world.places.flatMap((p) => (p.id.endsWith('-embassy') && p.in ? [p.in] : []))])].sort(),
    circles: count,
    days,
    answer: (a, b) => { const n = days(a, b); return n === undefined ? n : 2 * n || rule.same_town_answer_days; },
  };
}

/** The rule's own examples that this port gets wrong. */
export const wrongDays = (mail: Post, rule: WingaRule): string[] => rule.examples.flatMap(([a, b, circles, days]) =>
  (mail.circles(a, b) === circles && mail.days(a, b) === days ? [] : [`${a} to ${b}: ${mail.circles(a, b)} circles and ${mail.days(a, b)} days here, ${circles} and ${days} in the rule`]));
