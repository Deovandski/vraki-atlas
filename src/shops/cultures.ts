// How a town lays out its shops: each region has a market culture of its own (`cultures` and `groups` in
// shops/shops.json; the format is in shops/README.md). No screen code.
import type { Point } from '../atlas/model.ts';
import type { Shops } from './shops.ts';

/** central: every shop around one market, with no houses among them. groups: related shops side by side, each group
 *  apart from the others. middle: all of them in the middle of town. single: no central market, each shop by itself.
 *  mixed: a central market, and the shops by themselves. */
export type Way = 'central' | 'groups' | 'middle' | 'single' | 'mixed';
export const WAYS: readonly Way[] = ['central', 'groups', 'middle', 'single', 'mixed'];
type Basis = 'written' | 'ruled' | 'proposed';
export interface Group {
  id: string;
  name: string;
  types: string[];
  basis: Basis;
  source: string;
}
export interface Culture {
  id: string;
  name: string;
  way: Way;
  say: string;
  towns: string[];
  /** Why a town is here that lies between two regions: a proposal until Deovandski says so. */
  between?: Record<string, string>;
  /** Towns so strict about it that no house may stand in the business quarter: a district of the kind `business`. */
  zoned?: string[];
  basis: Basis;
  source: string;
}
/** A shop on a town's picture. */
export interface Placed {
  kind: string;
  at: Point;
  /** Whether it is on the middle terrace, in a town on a mountain. */
  level?: boolean;
  /** A named place that is this shop. It stands where Deovandski put it, so no culture is asked of it. */
  named?: boolean;
}

export const cultureOf = (shops: Shops, town: string): Culture | undefined =>
  shops.cultures.find((c) => c.towns.includes(town));
export const groupOf = (shops: Shops, type: string): string | undefined =>
  shops.groups.find((g) => g.types.includes(type))?.id;
export const apart = ([x, y]: Point, [u, v]: Point): number => Math.hypot(x - u, y - v);

/** The shops that stand together: each is within `joined` of another one of the same lot. */
export function lots(list: Placed[], joined: number): Placed[][] {
  const left = [...list],
    out: Placed[][] = [];
  while (left.length) {
    const lot = [left.shift()!];
    for (const a of lot)
      for (let i = left.length - 1; i >= 0; i--) if (apart(a.at, left[i].at) <= joined) lot.push(...left.splice(i, 1));
    out.push(lot);
  }
  return out;
}

/** What about a town's shops goes against its culture, in words. */
export function against(shops: Shops, town: string, all: Placed[]): string[] {
  const way = cultureOf(shops, town)?.way,
    joined = shops.joined,
    list = all.filter((s) => !s.named),
    out: string[] = [];
  if (!way) return list.length ? [`${town} has shops and no market culture.`] : [];
  const market = list.find((s) => s.kind === 'market'),
    rest = list.filter((s) => s.kind !== 'market');
  if (way === 'single' && market) out.push(`${town} has a central market.`);
  if (way === 'middle' && list.some((s) => s.level !== undefined)) {
    const off = list.filter((s) => !s.level).map((s) => s.kind);
    return off.length ? [`${town}: ${off.join(', ')} not on the middle terrace.`] : [];
  }
  if (way === 'central' || way === 'middle') {
    const its = lots(list, joined);
    if (its.length > 1)
      out.push(
        `${town}: its shops are not in one place (${its.map((l) => l.map((s) => s.kind).join(', ')).join(' | ')}).`,
      );
    return out;
  }
  for (const g of shops.groups) {
    const its = lots(
      rest.filter((s) => g.types.includes(s.kind)),
      joined,
    );
    if (way === 'groups' && its.length > 1)
      out.push(
        `${town}: its ${g.id} shops are apart (${its.map((l) => l.map((s) => s.kind).join(', ')).join(' | ')}).`,
      );
    if (way === 'single' || way === 'mixed')
      for (const l of its) if (l.length > 1) out.push(`${town}: ${l.map((s) => s.kind).join(', ')} stand together.`);
  }
  return out;
}

/** The outline of a town's business quarter: around its shops and its market, with `room` on every side. */
export function quarter(list: Point[], room: [number, number, number]): Point[] {
  const [side, up, down] = room,
    all = list
      .flatMap(([x, y]): Point[] => [
        [x - side, y - up],
        [x + side, y - up],
        [x + side, y + down],
        [x - side, y + down],
      ])
      .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (points: Point[]): Point[] => {
    const out: Point[] = [];
    for (const p of points) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2);
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(all), ...half([...all].reverse())];
}
