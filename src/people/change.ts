// Changes the people of a region that is already approved (people/changes.json): some lay flat for a while, some lose
// their home, some turn out to have a trade the first list didn't have, and a village can have a nature of its own.
// Everybody keeps their number, name, family and home, so a borrower in a saved game is still the same person. The same rules always give the same people.
import { RACES, alive, at, isGrown, type Person, type People, type Step } from './file.ts';
import type { Region } from './make.ts';

type Pair = [number, number];
export interface NewTrade {
  trade: string;
  tier: number;
  from: Record<string, number>;
  villages?: number;
  places?: Record<string, number>;
  only?: string[];
  regions?: string[];
  why: string;
}
export interface Changes {
  flat: { laying: string; street: string; kinds: Record<string, Pair>; places: Record<string, Pair>; vice: string };
  villages: { places: string[]; traits: string[]; flip: number; get: number; trades: NewTrade[] }[];
  trades: NewTrade[];
}
/** What isn't a trade has tier 0. */
export const LAYING = 0,
  STREET = 1;

function dice(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  return { roll: (n: number) => next() % n, in100: (p: number) => next() % 1000 < Math.round(p * 10) };
}
const words = (text: string) => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};

/** Out of 100 grown people in a place, how many lay flat and how many live on the street. */
export const shares = (region: Region, { flat }: Changes): Pair[] =>
  region.places.map((p) => flat.places[p.id] ?? (p.in && flat.places[p.in]) ?? flat.kinds[p.like] ?? [0, 0]);

export function change(before: People, region: Region, rules: Changes, seed = 1039): People {
  const t = before.tables,
    tables = { ...t, trades: [...t.trades], vices: [...t.vices] };
  if (t.vices.includes(rules.flat.vice)) throw new Error(`${region.name} has these changes already.`);
  const all = before.all.map((p): Person => ({
      ...p,
      traits: [...p.traits] as Pair,
      trades: p.trades.map(([y, j]): Step => [y, j]),
    })),
    SORE = RACES.indexOf('sorefaries'),
    places = region.places,
    n = places.length;
  const trait = (w: string) => t.traits.indexOf(w),
    vice = (w: string) => t.vices.indexOf(w),
    tier = (j: number) => tables.trades[j]?.tier ?? 0;

  // New trades: a job somebody had turns out to be another one. A child in a parent's trade usually follows them there.
  const was = t.trades.map(() => [] as { trade: number; rule: NewTrade; of100: number }[]);
  for (const rule of [
    ...rules.trades,
    ...rules.villages.flatMap((v) => v.trades.map((x) => ({ ...x, only: v.places }))),
  ]) {
    if (rule.regions && !rule.regions.includes(region.id)) continue;
    if (
      rule.only &&
      !rule.only.some((id) => places.some((p) => p.id === id)) &&
      t.trades.some((x) => x.name === rule.trade)
    )
      continue;
    const known = t.trades.findIndex((x) => x.name === rule.trade),
      trade = known >= 0 ? known : tables.trades.push({ name: rule.trade, tier: rule.tier }) - 1;
    for (const [from, of100] of Object.entries(rule.from)) {
      const j = t.trades.findIndex((x) => x.name === from);
      if (j < 0) throw new Error(`There is no trade "${from}".`);
      was[j].push({ trade, rule, of100 });
    }
  }
  const became = new Map<string, number>();
  all.forEach((p, i) => {
    const d = dice(seed ^ words('trades') ^ Math.imul(i + 1, 0x9e3779b1));
    p.trades = p.trades.map(([y, j]): Step => {
      const home = at(p.homes, y),
        place = places[home];
      if (!place) return [y, j];
      const parent = [p.mother, p.father].map((q) => became.get(`${q} ${j}`)).find((x) => x !== undefined);
      let k = d.roll(1000),
        to = j;
      for (const { trade, rule, of100 } of was[j]) {
        const here = rule.only
            ? Number(rule.only.includes(place.id))
            : (rule.places?.[place.id] ?? (/village/.test(place.like) ? (rule.villages ?? 1) : 1)),
          share = Math.min(
            900,
            Math.round(10 * of100 * here * (parent === undefined ? 1 : parent === trade ? 5 : 0.5)),
          );
        if (k < share) {
          to = trade;
          break;
        }
        k -= share;
      }
      became.set(`${i} ${j}`, to);
      return [y, to];
    });
  });

  // A village's own nature, for whoever grew up there: a trait that goes against it often turns into its opposite, and
  // somebody with none of the village's traits often gets one. Traits come in pairs, so a trait's opposite is x ^ 1.
  for (const v of rules.villages) {
    const own = v.traits.map(trait),
      at0 = v.places.map((id) => places.findIndex((p) => p.id === id));
    if (own.includes(-1)) throw new Error(`There is no such trait: ${v.traits.join(', ')}.`);
    if (at0.every((h) => h < 0)) continue; // not in this region
    all.forEach((p, i) => {
      if (!at0.includes(at(p.homes, Math.min(p.born + p.grown, p.died - 1)))) return;
      const luck = dice(seed ^ words(`nature ${v.places[0]}`) ^ Math.imul(i + 1, 0x9e3779b1));
      p.traits = p.traits.map((x) => (own.includes(x ^ 1) && luck.in100(v.flip) ? x ^ 1 : x)) as Pair;
      if (p.traits.some((x) => own.includes(x)) || !luck.in100(v.get)) return;
      const k = luck.roll(2),
        other = p.traits[1 - k],
        can = own.filter((x) => x >> 1 !== other >> 1);
      p.traits[k] = can[luck.roll(can.length)];
    });
  }

  // Then, year by year, every place keeps its share of people who lay flat and of people on the street.
  const kinds = [rules.flat.laying, rules.flat.street].map((name) => tables.trades.push({ name, tier: 0 }) - 1),
    lazy = tables.vices.push(rules.flat.vice) - 1,
    share = shares(region, rules),
    d = dice(seed ^ words(`flat ${region.id}`));
  const kids: number[][] = all.map(() => []);
  all.forEach((p, i) => {
    if (p.mother >= 0) kids[p.mother].push(i);
    if (p.father >= 0) kids[p.father].push(i);
  });
  const first = t.from - 60,
    until = new Map<number, number>(),
    spells = new Map<number, [number, number, number][]>(); // who: [from, to, which]
  const ruin = new Set(['gambling', 'drink', 'borrowing', 'get-rich plans', 'Steen', 'Magina'].map(vice)),
    HARD = trait('hardworking'),
    LAZY = trait('lazy'),
    EAGER = trait('ambitious'),
    CONTENT = trait('content'),
    GLOOMY = trait('gloomy');
  const has = (p: Person, x: number) => p.traits.includes(x),
    child = (q: number, y: number) => alive(all[q], y) && !isGrown(all[q], y);
  /** How likely somebody is to start, out of 1000. */
  const chance = (i: number, y: number, which: number): number => {
    const p = all[i],
      years = y - p.born - p.grown,
      scale = p.grown / 20,
      mate = at(p.partners, y),
      paired = mate >= 0 && alive(all[mate], y),
      little = kids[i].some((q) => child(q, y)),
      job = at(p.trades, y);
    if (job < 0 || tier(job) >= 5 || at(p.homes, y) >= n) return 0;
    if (which === LAYING) {
      if (has(p, HARD) || has(p, EAGER)) return 0;
      return Math.min(
        1000,
        60 *
          (has(p, LAZY) ? 8 : 1) *
          (has(p, CONTENT) ? 2 : 1) *
          (has(p, GLOOMY) ? 1.5 : 1) *
          (years < 15 * scale ? 2.5 : years < 40 * scale ? 1 : 0.5) *
          (little ? 0.2 : paired ? 0.6 : 1),
      );
    }
    if (paired || little || y - p.born < 21) return 0; // nobody takes a family to the street
    const parent = [p.mother, p.father].some(
      (q) => q >= 0 && alive(all[q], y) && at(all[q].homes, y) === at(p.homes, y),
    );
    return Math.min(
      1000,
      120 *
        (ruin.has(p.vice) ? 5 : 1) *
        (at(p.guilds, y) < 0 ? 2 : 1) *
        (has(p, LAZY) ? 2 : 1) *
        (parent ? 0.3 : 1) *
        (tier(job) >= 4 ? 0.4 : 1),
    );
  };
  for (let y = first; y <= t.to; y++) {
    const grown: number[][] = places.map(() => []),
      count = places.map((): Pair => [0, 0]);
    all.forEach((p, i) => {
      if (p.race === SORE || !p.trades.length || !alive(p, y) || !isGrown(p, y)) return;
      const h = at(p.homes, y);
      if (h < 0 || h >= n) return;
      const spell = spells.get(i)?.at(-1);
      if (spell && y < spell[1]) count[h][spell[2]]++;
      else grown[h].push(i);
    });
    for (let h = 0; h < n; h++)
      for (const which of [STREET, LAYING]) {
        const many = grown[h].length + count[h][0] + count[h][1];
        // The part after the point is a chance, so a village of 80 grown people with 0.5 in 100 has somebody now and then.
        const exact = (many * share[h][which]) / 100,
          want =
            Math.floor(exact) +
            Number(count[h][which] <= Math.floor(exact) && d.roll(1000) < Math.round((exact % 1) * 250));
        for (let t2 = 0; count[h][which] < want && t2 < 3000 && grown[h].length; t2++) {
          const k = d.roll(grown[h].length),
            i = grown[h][k],
            p = all[i];
          if ((until.get(i) ?? 0) > y || d.roll(1000) >= chance(i, y, which)) continue;
          // How long: mostly a few years, now and then for good. Something new in their life ends it, too.
          const scale = Math.max(1, p.grown / 20),
            long = d.in100(25),
            years = long ? 400 : Math.round((2 + d.roll(which === STREET ? 9 : 11)) * scale);
          const next = [...p.trades, ...p.homes, ...p.partners]
              .map(([z]) => z)
              .concat(kids[i].map((q) => all[q].born))
              .filter((z) => z > y),
            end = Math.min(y + years, p.died, ...next);
          if (!spells.has(i)) spells.set(i, []);
          spells.get(i)!.push([y, end, which]);
          until.set(i, end + Math.round(20 * scale)); // it seldom comes back soon
          count[h][which]++;
          grown[h].splice(k, 1);
        }
      }
  }
  for (const [i, list] of spells) {
    const p = all[i];
    for (const [from, to, which] of list) {
      const job = at(p.trades, from),
        back = p.trades.some(([y]) => y === to) || to >= p.died;
      p.trades = [
        ...p.trades.filter(([y]) => y !== from),
        [from, kinds[which]] as Step,
        ...(back ? [] : [[to, job] as Step]),
      ].sort((a, b) => a[0] - b[0]);
    }
  }

  // The vice: most who lay flat and have no other, and some who still go to work. Nobody loses the vice they had.
  all.forEach((p, i) => {
    if (p.vice >= 0 || p.race === SORE || !p.trades.length) return;
    const own = dice(seed ^ words('lazy') ^ Math.imul(i + 1, 0x9e3779b1)),
      flat = spells.get(i)?.some(([, , w]) => w === LAYING) ?? false;
    if (own.in100(has(p, HARD) || has(p, EAGER) ? 0 : flat ? 25 : has(p, LAZY) ? 15 : 0.5)) p.vice = lazy;
  });
  return { tables, all };
}
