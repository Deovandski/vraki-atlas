// The types of shop in Vraki (shops/shops.json; the format is in shops/README.md), and which spots of a town's layout are
// one. No screen code. A shop is a spot whose kind is the type's id, or a named place that the type's line calls one already.

import { cultureOf, WAYS, type Culture, type Group } from './cultures.ts';

export type Near = 'market' | 'water' | 'road' | 'inn' | 'homes' | 'middle' | 'edge';
export const NEAR: readonly Near[] = ['market', 'water', 'road', 'inn', 'homes', 'middle', 'edge'];
export interface ShopType {
  id: string;
  name: string;
  sells: string;
  near: Near;
  towns: string[];
  people?: number;
  makers: string[];
  already?: Record<string, string>;
  /** Towns with no room for one, where it sells on the market square. */
  at_market?: string[];
  /** The same where the town has no market square: whoever makes it sells it at their own door. */
  at_home?: string[];
  front?: {
    awning: [string, string];
    board: string;
    ink: Record<string, string>;
    sign: string[];
    chimney?: boolean;
  };
  basis: 'written' | 'ruled' | 'proposed';
  source: string;
}
export interface Shops {
  format: number;
  status: string;
  _about: string[];
  /** How far apart two shops may stand and still be one market, in the units of a town's picture. */
  joined: number;
  groups: Group[];
  cultures: Culture[];
  types: ShopType[];
}
export interface Spot {
  id: string | number;
  kind: string;
  name?: string | null;
}

/** The types a spot of a town is: more than one where a named place does two things, such as the Finger Cake Factory. */
export const typesOf = (shops: Shops, town: string, spot: Spot): ShopType[] =>
  shops.types.filter(
    (t) =>
      t.id === spot.kind ||
      t.already?.[town] === spot.id ||
      (isMarket(shops, town, spot) && t.at_market?.includes(town)),
  );
const isMarket = (shops: Shops, town: string, spot: Spot): boolean =>
  spot.kind === 'market' || shops.types.find((t) => t.id === 'market')?.already?.[town] === spot.id;

/** The types a town should have and has no spot for, in the order of the list. */
export const missing = (shops: Shops, town: string, spots: Spot[]): ShopType[] =>
  shops.types.filter(
    (t) =>
      t.towns.includes(town) && !t.at_home?.includes(town) && !spots.some((s) => typesOf(shops, town, s).includes(t)),
  );

/** What is wrong between the list and the layouts, in words. */
export function check(shops: Shops, layouts: Record<string, Spot[]>, trades: string[]): string[] {
  const wrong: string[] = [],
    seen = new Set<string>();
  if (shops.format !== 1) wrong.push(`format ${shops.format} is not one this code knows.`);
  const known = ['written', 'ruled', 'proposed'];
  for (const line of [...shops.groups, ...shops.cultures])
    if (!known.includes(line.basis) || !line.source) wrong.push(`${line.id}: whose word is it?`);
  for (const c of shops.cultures) {
    if (!WAYS.includes(c.way)) wrong.push(`${c.id}: "${c.way}" is not a way to lay out shops.`);
    for (const town of c.towns) {
      if (!layouts[town]) wrong.push(`${c.id}: there is no town ${town}.`);
      if (cultureOf(shops, town) !== c) wrong.push(`${town} is in two market cultures.`);
    }
    for (const town of [...Object.keys(c.between ?? {}), ...(c.zoned ?? [])])
      if (!c.towns.includes(town)) wrong.push(`${c.id}: ${town} is not one of its towns.`);
  }
  for (const g of shops.groups)
    for (const id of g.types) if (!shops.types.some((t) => t.id === id)) wrong.push(`${g.id}: there is no type ${id}.`);
  for (const town of new Set(shops.types.flatMap((t) => t.towns)))
    if (!cultureOf(shops, town)) wrong.push(`${town} has shops and no market culture.`);
  for (const t of shops.types) {
    const groups = shops.groups.filter((g) => g.types.includes(t.id)).length;
    if (groups !== (t.id === 'market' ? 0 : 1)) wrong.push(`${t.id} is in ${groups} groups.`);
    if (seen.has(t.id)) wrong.push(`${t.id} is in the list twice.`);
    seen.add(t.id);
    if (!/^[a-z]+(-[a-z]+)*$/.test(t.id)) wrong.push(`${t.id}: an id is small letters and hyphens.`);
    if (!NEAR.includes(t.near)) wrong.push(`${t.id}: "${t.near}" is not something a shop stands near.`);
    if (!known.includes(t.basis)) wrong.push(`${t.id}: whose word is it?`);
    if (!t.source) wrong.push(`${t.id} has no source.`);
    for (const m of t.makers) if (!trades.includes(m)) wrong.push(`${t.id}: nobody has the trade "${m}".`);
    if (t.people && !t.makers.length) wrong.push(`${t.id} counts its makers and names none.`);
    for (const town of t.towns) {
      if (!layouts[town]) wrong.push(`${t.id}: there is no town ${town}.`);
      else if (missing(shops, town, layouts[town]).includes(t)) wrong.push(`${town} has no spot for its ${t.id}.`);
    }
    if (t.id === 'market' ? t.front : !t.front) wrong.push(`${t.id}: a shop has a front, and a market has none.`);
    for (const row of t.front?.sign ?? [])
      if (row.length !== 5 || [...row].some((l) => l !== '.' && !t.front!.ink[l]))
        wrong.push(`${t.id}: the row "${row}" of its sign has a letter without a colour, or is not five wide.`);
    for (const town of t.at_market ?? [])
      if (!t.towns.includes(town)) wrong.push(`${t.id}: ${town} is at the market and not in its towns.`);
      else if (layouts[town]?.some((s) => s.kind === t.id || t.already?.[town] === s.id))
        wrong.push(`${town} has a spot for its ${t.id}, so it isn't at the market.`);
    for (const town of t.at_home ?? [])
      if (!t.towns.includes(town)) wrong.push(`${t.id}: ${town} sells it at home and is not in its towns.`);
      else if (layouts[town]?.some((s) => s.kind === 'market' || s.kind === t.id))
        wrong.push(`${town} has a market or a spot for its ${t.id}, so nobody sells it at home.`);
    for (const [town, id] of Object.entries(t.already ?? {}))
      if (!layouts[town]?.some((s) => s.id === id)) wrong.push(`${t.id}: ${town} has no place ${id}.`);
  }
  for (const [town, spots] of Object.entries(layouts))
    for (const s of spots)
      for (const t of typesOf(shops, town, s))
        if (!t.towns.includes(town)) wrong.push(`${town} has a ${t.id} (${s.id}), and the list doesn't say so.`);
  return wrong;
}
