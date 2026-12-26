// The adventurers among the people of Vraki: who is one in a year, and which rank they have by then. The rules are in
// people/adventurers.json. No page in here: the website and the tests read it, and a game copies rankIn(), which is
// four lines in any language.
import type { Look } from './face.ts';
import { at, badge, isGrown, living, type People, type Person } from './file.ts';

export interface Rank {
  id: string;
  name: string;
  tier: number;
  trade: string;
  after: number;
  does: string;
  basis: string;
  source: string;
}
export interface Said {
  id: string;
  says: string;
  basis: string;
  source: string;
}
export interface Quest {
  id: string;
  name: string;
  rank: string;
  where: string;
}
/** Somebody famous whom the lore already has. `face` is their whole look, after the illustration. */
export interface OfLore {
  id: string;
  badge: string;
  born?: number;
  rank?: string;
  says: string;
  lore: string;
  basis: string;
  source: string;
  face?: Look;
}
/** Somebody famous among the made people: who they are by number, and what they're known for by a year. `face` is what
 *  somebody chose by hand about their look; the rest is worked out as for everybody. */
export interface Famous {
  id: string;
  region: string;
  who: number;
  badge: string;
  year: number;
  rank: string;
  says: string;
  event?: string;
  basis: string;
  source: string;
  face?: Partial<Look>;
}
export interface Rules {
  format: number;
  status: string;
  ranks: Rank[];
  facts: Said[];
  famous: { lore: OfLore[]; made: Famous[] };
  quests: Quest[];
  quests_source: string;
  local: { at: string; quests: string[]; source: string }[];
  notices: { id: string; name: string; costs: number; does: string; basis: string; source: string }[];
  vanishing: { how: Said[]; gives_away: Said[] };
  limits: Said[];
  free: { id: string; says: string }[];
}

/** The rank somebody has in a year, as a place in `ranks`, or -1 when they aren't an adventurer then. Their trade is the
 *  highest they reach; until then the years since they first took up the work decide. */
export function rankIn({ tables: t }: People, p: Person, year: number, ranks: Rank[]): number {
  if (!isGrown(p, year)) return -1;
  const rankOf = (trade: number): number => (trade < 0 ? -1 : ranks.findIndex((r) => r.trade === t.trades[trade].name));
  const most = rankOf(at(p.trades, year));
  if (most < 0) return -1;
  let since = year;
  for (const [y, trade] of p.trades) {
    if (y > year) break;
    if (rankOf(trade) < 0) since = year;
    else if (since === year) since = y;
  }
  let rank = 0;
  while (rank < most && year - since >= ranks[rank + 1].after) rank++;
  return rank;
}

/** What was chosen by hand about somebody's face. */
export const faceOf = (rules: Rules, region: string, who: number): Partial<Look> | undefined =>
  rules.famous.made.find((f) => f.region === region && f.who === who)?.face;

/** Everybody in the region who is an adventurer in a year: [who, rank]. */
export function adventurers(people: People, year: number, ranks: Rank[]): [number, number][] {
  return living(people, year)
    .map((i): [number, number] => [i, rankIn(people, people.all[i], year, ranks)])
    .filter(([, r]) => r >= 0);
}

/** What is wrong with the rules, in words. */
export function wrongWith(rules: Rules, trades: { trade: string; tier: number }[], towns?: Set<string>): string[] {
  const out: string[] = [],
    ranks = new Set(rules.ranks.map((r) => r.id));
  rules.ranks.forEach((r, i) => {
    const trade = trades.find((t) => t.trade === r.trade);
    if (!trade) out.push(`${r.id}: there is no trade "${r.trade}"`);
    else if (trade.tier !== r.tier) out.push(`${r.id}: its trade is tier ${trade.tier}`);
    if (i ? r.after <= rules.ranks[i - 1].after : r.after !== 0) out.push(`${r.id}: "after" has to go up, from 0`);
  });
  for (const q of rules.quests) if (!ranks.has(q.rank)) out.push(`${q.id}: there is no rank "${q.rank}"`);
  if (towns) for (const l of rules.local) if (!towns.has(l.at)) out.push(`${l.at} isn't on the map`);
  const said = [
    ...rules.facts,
    ...rules.vanishing.how,
    ...rules.vanishing.gives_away,
    ...rules.limits,
    ...rules.ranks,
    ...rules.notices,
    ...rules.famous.lore,
    ...rules.famous.made,
  ];
  for (const s of said) {
    if (!['written', 'ruled', 'proposed'].includes(s.basis)) out.push(`${s.id}: "${s.basis}" is no basis`);
    if ((s.basis === 'proposed') !== (s.source === ''))
      out.push(`${s.id}: ${s.basis}, ${s.source ? 'with' : 'without'} a source`);
  }
  for (const list of [
    rules.ranks,
    rules.facts,
    rules.quests,
    rules.notices,
    rules.limits,
    rules.free,
    [...rules.vanishing.how, ...rules.vanishing.gives_away],
    [...rules.famous.lore, ...rules.famous.made],
  ]) {
    const ids = list.map((x) => x.id);
    ids.forEach((id, i) => {
      if (ids.indexOf(id) !== i) out.push(`${id} is there twice`);
    });
  }
  return out;
}

/** What is wrong with the famous ones of a region, in words: each has to be that person, and an adventurer of that rank in that year. */
export function wrongWithFamous(rules: Rules, people: People, events: Set<string>): string[] {
  const out: string[] = [];
  for (const f of rules.famous.made.filter((x) => x.region === people.tables.region)) {
    const p = people.all[f.who];
    if (!p) {
      out.push(`${f.id}: there is no person ${f.who}`);
      continue;
    }
    if (badge(people, p, f.year) !== f.badge)
      out.push(`${f.id}: person ${f.who} is ${badge(people, p, f.year)} in ${f.year}`);
    const rank =
      p.born <= f.year && f.year < p.died ? rules.ranks[rankIn(people, p, f.year, rules.ranks)]?.id : undefined;
    if (rank !== f.rank) out.push(`${f.id}: in ${f.year} their rank is ${rank ?? 'none'}`);
    if (f.event && !events.has(f.event)) out.push(`${f.id}: there is no event "${f.event}"`);
  }
  return out;
}
