// Trade between the four regions, without a screen: the shape of trade/trade.json, what a good costs somewhere, and what
// is wrong with the file. The website and the tests read it, and a game copies priceIn(), which is a few lines in any
// language.
import type { Said } from '../people/adventurers.ts';

export interface Region {
  id: string;
  name: string;
  exports: string;
  basis: string;
  source: string;
}
export interface Good {
  id: string;
  name: string;
  price: number;
  prices: string;
  unit: string;
  tier: number;
  holders: string[];
  season?: string;
  makers: string[];
  basis: string;
  source: string;
}
export interface Route {
  from: string;
  to: string;
  costs: number[];
  basis: string;
  source: string;
}
/** What barely changes in price. 'priced' is where HusbandOutWorld's travel.json has the number; otherwise 'price' is it. */
export interface Service {
  id: string;
  name: string;
  unit: string;
  price?: number;
  priced?: string;
  /** The id of the one place this price is for. Without it, the price is the same everywhere. */
  place?: string;
  basis: string;
  source: string;
}
export interface Prices {
  rules: Said[];
  since: number;
  years: number;
  rise: number;
  services: Service[];
}
export interface Trade {
  format: number;
  status: string;
  regions: Region[];
  goods: Good[];
  routes: Route[];
  prices: Prices;
  law: Said[];
  moves: Said[];
  limits: Said[];
  free: { id: string; says: string }[];
}

/** The way between two regions, for one unit of a good. */
export function carry(trade: Trade, tier: number, from: string, to: string): number {
  if (from === to) return 0;
  const way = trade.routes.find((r) => (r.from === from && r.to === to) || (r.from === to && r.to === from));
  return way ? way.costs[tier - 1] : NaN;
}

/** The usual price of a good in a region: what it costs at home, and the cheapest way from a region that holds it. */
export const priceIn = (trade: Trade, good: Good, region: string): number =>
  good.price + Math.min(...good.holders.map((h) => carry(trade, good.tier, h, region)));

export const isSteady = (good: Good): boolean => good.prices === 'steady';

/** What a steady price is in a year: the one of this file's century, a little more after every update and a little less before. Always whole Pearls. */
export function steadyIn(prices: Prices, price: number, year: number): number {
  const updates = Math.floor((year - prices.since) / prices.years);
  return Math.max(1, Math.round(price * (1 + prices.rise) ** updates));
}

/** The first year of every century from one year to another, by the updates. */
export function updatesBetween(prices: Prices, from: number, to: number): number[] {
  const out: number[] = [];
  for (
    let y = prices.since - Math.ceil((prices.since - from) / prices.years) * prices.years;
    y <= to;
    y += prices.years
  )
    out.push(y);
  return out;
}

/** The price of a service: its own, or the number it points at in the travel rules ("crossings.deltacross_ferry.person": a list is read by id). */
export function priceOf(service: Service, travel: unknown): number {
  if (service.priced === undefined) return service.price ?? NaN;
  let at: unknown = travel;
  for (const step of service.priced.split('.'))
    at = Array.isArray(at)
      ? at.find((x: { id?: string }) => x.id === step)
      : (at as Record<string, unknown> | undefined)?.[step];
  if (typeof at !== 'number')
    throw new Error(`trade.json › ${service.id}: the travel rules have no number at "${service.priced}"`);
  return at;
}

/** What is wrong with the file, in words. */
export function wrongWith(trade: Trade, trades: string[], seasons: string[]): string[] {
  const out: string[] = [],
    regions = trade.regions.map((r) => r.id);
  for (const g of trade.goods) {
    if (!(g.price > 0)) out.push(`${g.id}: a price is more than 0`);
    if (![1, 2].includes(g.tier)) out.push(`${g.id}: tier ${g.tier} has no costs in the routes`);
    if (!g.holders.length) out.push(`${g.id}: nobody has the advantage in it`);
    for (const h of g.holders) if (!regions.includes(h)) out.push(`${g.id}: there is no region "${h}"`);
    if (!g.makers.length) out.push(`${g.id}: nobody makes it`);
    for (const m of g.makers) if (!trades.includes(m)) out.push(`${g.id}: there is no trade "${m}"`);
    if (g.season !== undefined && !seasons.includes(g.season)) out.push(`${g.id}: there is no season "${g.season}"`);
  }
  for (const r of trade.routes)
    if (r.costs.length !== 2 || r.costs.some((c) => !(c > 0)))
      out.push(`${r.from} to ${r.to}: a cost for each of two tiers`);
  for (const a of regions)
    for (const b of regions)
      if (a < b && trade.routes.filter((r) => [r.from, r.to].sort().join() === `${a},${b}`).length !== 1)
        out.push(`${a} and ${b}: one route between them`);
  for (const a of regions)
    if (!trade.goods.some((g) => g.holders.includes(a))) out.push(`${a} has the advantage in nothing`);
  const { services, rules, years, rise } = trade.prices;
  if (!(years > 0) || !(rise >= 0)) out.push('prices: updated every so many years, and never down');
  for (const g of trade.goods)
    if (!['steady', 'moving'].includes(g.prices)) out.push(`${g.id}: "${g.prices}" is neither steady nor moving`);
  for (const s of services)
    if ((s.price === undefined) === (s.priced === undefined)) out.push(`${s.id}: one of price and priced`);
  for (const s of [
    ...trade.regions,
    ...trade.goods,
    ...rules,
    ...services,
    ...trade.law,
    ...trade.moves,
    ...trade.limits,
  ]) {
    if (!['written', 'ruled', 'proposed'].includes(s.basis)) out.push(`${s.id}: "${s.basis}" is no basis`);
    if ((s.basis === 'proposed') !== (s.source === ''))
      out.push(`${s.id}: ${s.basis}, ${s.source ? 'with' : 'without'} a source`);
  }
  for (const list of [trade.regions, trade.goods, rules, services, trade.law, trade.moves, trade.limits, trade.free]) {
    const ids = list.map((x) => x.id);
    ids.forEach((id, i) => {
      if (ids.indexOf(id) !== i) out.push(`${id} is there twice`);
    });
  }
  return out;
}
