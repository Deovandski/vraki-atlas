// The shops: which towns have which, and a spot for each on the town's layout.
//
//   npm run shops                 says what is missing or wrong (changes nothing)
//   npm run shops -- --write      works out the towns of the trades, and gives every shop without a spot one
//   npm run shops -- --write sanbi     only in these towns
//   npm run shops -- --look       says which of its own spots are bad: against the water, or away from the houses
//   npm run shops -- --arrange    lays out the shops of a town again by the market culture of its region
//   npm run shops -- --move       gives those a better one, where the town has it (a shop that somebody dragged stays)
//
// The list is shops/shops.json, and the spots go into drafts/layouts/. A spot that is there already is never moved, and
// neither is anything else on the town's picture: where that would happen, the shop goes somewhere else. After it, run
// `npm run views`, look at the towns that changed, and commit both.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { inside } from '../src/atlas/districts.ts';
import { oneLine, setLine } from '../src/atlas/apply.ts';
import type { Layout, Point } from '../src/atlas/model.ts';
import type { Second } from '../src/atlas/pixel/inside.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';
import { CELL, pixelView, SIZE, type Looks, type ViewData } from '../src/atlas/pixel/view.ts';
import { at, living, unpack } from '../src/people/file.ts';
import { apart, against, cultureOf, groupOf, lots, quarter, type Placed } from '../src/shops/cultures.ts';
import { check, missing, type Shops, type ShopType, type Spot } from '../src/shops/shops.ts';
import { stands, type Ground, type Stand } from '../src/shops/stands.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const LIST = path.join(ROOT, 'shops', 'shops.json');
const LAYOUTS = path.join(ROOT, 'drafts', 'layouts');
const YEAR = 1039;
const read = <T>(...file: string[]): T => JSON.parse(fs.readFileSync(path.join(ROOT, ...file), 'utf8')) as T;
const layoutFile = (id: string) => path.join(LAYOUTS, `${id}.json`);

export const shops = (): Shops => read<Shops>('shops', 'shops.json');
export const trades = (): string[] =>
  read<{ trades: { trade: string }[] }>('people', 'trades.json').trades.map((t) => t.trade);
export function layouts(): Record<string, Layout> {
  const out: Record<string, Layout> = {};
  for (const f of fs.readdirSync(LAYOUTS).sort())
    if (f.endsWith('.json') && !f.startsWith('unnamed-'))
      out[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(LAYOUTS, f), 'utf8')) as Layout;
  return out;
}
export const spotsOf = (all: Record<string, Layout>): Record<string, Spot[]> =>
  Object.fromEntries(Object.entries(all).map(([id, l]) => [id, (l.places as Spot[] | undefined) ?? []]));

/** How many people of each trade live in each town: a village inside a town's picture counts for that town. */
export function makersOf(): Record<string, Record<string, number>> {
  const out: Record<string, Record<string, number>> = {};
  for (const file of fs.readdirSync(path.join(ROOT, 'people', 'made')).sort()) {
    if (!file.endsWith('.vppl.gz')) continue;
    const p = unpack(gunzipSync(fs.readFileSync(path.join(ROOT, 'people', 'made', file))));
    for (const i of living(p, YEAR)) {
      const home = p.tables.places[at(p.all[i].homes, YEAR)],
        trade = p.tables.trades[at(p.all[i].trades, YEAR)]?.name;
      if (!home || !trade) continue;
      const town = home.id === 'bahyum-village' ? 'bahyum' : (home.in ?? home.id);
      (out[town] ??= {})[trade] = (out[town][trade] ?? 0) + 1;
    }
  }
  return out;
}
/** The towns of a type that goes by its people. */
export const townsBy = (
  t: ShopType,
  makers: Record<string, Record<string, number>>,
  known: Record<string, unknown>,
): string[] =>
  Object.keys(makers)
    .filter((town) => known[town] && !SHUT.includes(town))
    .filter((town) => t.makers.reduce((n, m) => n + (makers[town][m] ?? 0), 0) >= (t.people ?? 0))
    .sort();
/** Towns with no market in any game, so with no shops either: ruins, and lands that sell nothing to a stranger. */
const SHUT = ['aldemeri', 'hifuna', 'cruro', 'endlessboil'];

// ---- a spot on the picture ----
const [W, H] = SIZE,
  COLS = W / CELL;
type Draw = (layout: Layout) => { data: ViewData; homes: Point[] };
type Foot = ReturnType<typeof ground>;
const letters = (walk: string[]): string[] =>
  walk.map((row) => row.replace(/(\d+)([a-z])/g, (_, n: string, l: string) => l.repeat(Number(n))));
const round1 = (v: number): number => Math.round(v * 10) / 10;
const far = ([x, y]: Point, to: Point[]): number =>
  to.reduce((least, [u, v]) => Math.min(least, Math.hypot(x - u, (y - v) * 1.3)), 999);

/** What is under a shop there, a letter for each cell, or null where it can't stand. `bounds` is the frame of the layout. */
function ground(
  view: ViewData,
  bounds?: number[],
  fits: (p: Point) => boolean = () => true,
): (x: number, y: number) => string[] | null {
  const { from, scale } = view.frame,
    box = bounds?.map((v, i) => (v - from[i % 2]) * scale) ?? [0, 0, W, H],
    // in a town with pathways everybody may use, such as Sundeath's, a shop stands on one
    ways = (view.ways ?? []).flatMap(({ points }) => points.slice(1).map((p, i) => [points[i], p] as [Point, Point])),
    village = view.points.filter((p) => p.kind === 'village').map((p) => p.at);
  const grid = letters(view.walk),
    cell = (x: number, y: number) => grid[Math.floor(y / CELL)]?.[Math.floor(x / CELL)] ?? 'x',
    index = (x: number, y: number) => Math.floor(y / CELL) * COLS + Math.floor(x / CELL);
  // how many cells it is on foot from where the town is, so that no shop ends up across a river
  const town = grid.flatMap((row, j) => [...row].flatMap((l, i) => (l === 'f' ? [j * COLS + i] : []))),
    grown = town.length > 60,
    reach = new Map((grown ? town : view.points.map((p) => index(...p.at))).map((i) => [i, 0]));
  if (!reach.size) for (let i = 0; i < COLS * grid.length; i++) if (cell(...spotOf(i)) === 's') reach.set(i, 0);
  if (!reach.size) reach.set(index(W / 2, H / 2), 0);
  for (const [i, n] of reach)
    for (const j of [i - 1, i + 1, i - COLS, i + COLS])
      if (j >= 0 && !'wx'.includes(cell(...spotOf(j))) && !reach.has(j)) reach.set(j, n + 1);
  return (x, y) => {
    if (x < box[0] + 1 || x > box[2] - 1 || y < box[1] + 1 || y > box[3] - 1) return null;
    if (ways.length && ways.every(([a, b]) => off([x, y], a, b) > 30)) return null;
    if (village.length && far([x, y], village) > 110) return null;
    const under = [-10, -6, -2, 2, 6, 10].flatMap((i) => [cell(x + i, y), cell(x + i, y - 4), cell(x + i, y - 8)]);
    // against a cliff or the wall of a terrace is fine, on it is not
    if (under.some((l, n) => l === 'w' || l === 'p' || (l === 'x' && n % 3 < 2))) return null;
    if ([-14, 0, 14].some((i) => cell(x + i, y + 4) === 'w')) return null;
    return (reach.get(index(x, y)) ?? 99) > (grown ? 18 : 40) || !fits([x, y]) ? null : under;
  };
}
/** How far a spot is from a line between two others. */
function off([x, y]: Point, [a, b]: Point, [c, d]: Point): number {
  const long = (c - a) ** 2 + (d - b) ** 2,
    t = long ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / long)) : 0;
  return Math.hypot(x - a - t * (c - a), y - b - t * (d - b));
}
const GRID: Point[] = [];
for (let y = 56; y < H - 18; y += CELL) for (let x = 40; x < W - 36; x += CELL) GRID.push([x, y]);
const spotOf = (i: number): Point => [(i % COLS) * CELL, Math.floor(i / COLS) * CELL];

/** What a market culture makes of a spot for a shop, given the ones that stand already: the lower the better. */
type Rule = (t: ShopType, at: Point, view: ViewData, usual: (p: Point) => number) => number;

/** Where a shop could stand, the best first: anywhere, or on one of the given spots. */
function candidates(
  view: ViewData,
  type: ShopType,
  mine: Point[],
  foot: Foot,
  only?: Point[],
  rule?: Rule,
  raster: Point[] = GRID,
): Point[] {
  const { id, near } = type;
  const grid = letters(view.walk),
    cell = (x: number, y: number) => grid[Math.floor(y / CELL)]?.[Math.floor(x / CELL)] ?? 'x';
  const spots = view.points,
    all = (want: string) =>
      grid.flatMap((row, j) => [...row].flatMap((l, i) => (want.includes(l) ? [[i * CELL + 2, j * CELL + 2]] : [])));
  const of = (test: (p: ViewData['points'][number]) => boolean): Point[] => spots.filter(test).map((p) => p.at);
  const market = of((p) => p.kind === 'market' || /market|black-gold-trading/.test(p.id)),
    floors = all('fs') as Point[],
    // where people live: a village in the picture, the town's own ground, or its places
    village = of((p) => p.kind === 'village'),
    lived = village.length ? village : floors.length > 60 || !spots.length ? floors : spots.map((p) => p.at),
    heart: Point = lived.length
      ? [lived.reduce((a, p) => a + p[0], 0) / lived.length, lived.reduce((a, p) => a + p[1], 0) / lived.length]
      : [W / 2, H / 2];
  const water = [...of((p) => /dock|pier|wharf/.test(p.kind + p.id)), ...(all('p') as Point[])],
    roads = view.exits.filter((e) => e.kind !== 'boat').map((e) => e.at),
    inns = of((p) => p.kind === 'inn' || /inn$|hotel|hostel|lodge/.test(p.id)),
    middle = market.length ? market : [heart];
  const sea = (all('w') as Point[]).filter(
    ([x, y]) => 'fso'.includes(cell(x, y - 4)) || 'fso'.includes(cell(x, y + 4)),
  ); // the shore
  const grown = (all('f') as Point[]).length > 60,
    doors = (view.doors ?? []).filter((d) => !('point' in d));
  const usual = (p: Point): number => {
    const m = far(p, middle);
    if (near === 'market') return m;
    if (near === 'middle') return far(p, [heart]) + (id === 'market' ? 0 : Math.max(0, 60 - m));
    if (near === 'water' && far(middle[0], [...water, ...sea]) < 150)
      return water.length ? far(p, water) + m * 0.15 : far(p, sea) + m * 0.4;
    if (near === 'road') return (roads.length ? far(p, roads) : m) + m * 0.25;
    if (near === 'inn') return inns.length ? far(p, inns) + m * 0.1 : m + 30;
    if (near === 'homes') return Math.abs(m - 90);
    if (near === 'water') return m; // the sea is a walk away
    return Math.abs(m - 170) + (sea.length ? Math.min(60, far(p, sea)) * 0.3 : 0); // the edge, by the water if there is any
  };
  const score = (p: Point): number => (rule ? rule(type, p, view, usual) : usual(p));
  const out: [number, Point][] = [];
  for (const [x, y] of only ?? raster) {
    const under = foot(x, y);
    if (!under) continue;
    const paved = under.filter((l) => l === 's').length,
      open = under.filter((l) => l === 'o').length;
    if (paved > (rule ? 8 : 5) && floors.length > 60 && open + paved < 18) continue;
    if (
      !only &&
      spots.some(({ at: [u, v], tall }) => {
        const below = v > y ? tall : 18;
        return Math.abs(u - x) < (tall > 40 ? 46 : 26) && Math.abs(v - y) < (below > 56 ? below + 5 : 25);
      })
    )
      continue;
    if (doors.some(({ at: [u, v], tall }) => Math.abs(u - x) < 34 && v - y < (tall ?? 18) + 4 && y - v < 25)) continue;
    if (view.exits.some(({ at: [u, v] }) => Math.abs(u - x) < 34 && Math.abs(v - y) < 26)) continue;
    const door = [4, 8, 12].findIndex((d) => cell(x, y + d) === 's'),
      side = [-16, 16].some((d) => cell(x + d, y) === 's');
    const same = mine.length ? Math.max(0, 70 - far([x, y], mine)) : 0;
    out.push([
      score([x, y]) +
        open * (grown ? 22 : 6) +
        paved * 5 +
        (door >= 0 ? door * 4 : side ? 16 : 40) +
        (near === 'market' || rule ? 0 : same),
      [x, y],
    ]);
  }
  return out.sort((a, b) => a[0] - b[0] || a[1][1] - b[1][1] || a[1][0] - b[1][0]).map(([, p]) => p);
}

/** For a town where there is little room: as many spots as fit side by side, handed out in the order of the list. */
function packed(view: ViewData, lacks: ShopType[], foot: Foot, rule?: Rule): Map<string, Point> {
  const taken = view.points.map((p) => ({ at: p.at, tall: p.tall })),
    free: Point[] = [],
    out = new Map<string, Point>();
  for (let x = 30; x < W - 26; x += 2)
    for (let y = 50; y < H - 16; y += 2) {
      const under = foot(x, y);
      if (!under || under.includes('o') || under.filter((l) => l === 's').length > 8) continue;
      if (
        taken.some(
          ({ at: [u, v], tall }) =>
            Math.abs(u - x) < 25 && Math.abs(v - y) < Math.max(24, v > y ? Math.min(46, tall + 4) : 22),
        )
      )
        continue;
      free.push([x, y]);
      taken.push({ at: [x, y], tall: 18 });
    }
  const now = { ...view, points: [...view.points] };
  for (const t of lacks) {
    const at = candidates(now, t, [], foot, free, rule)[0];
    if (!at) continue;
    out.set(t.id, at);
    now.points.push({ id: `new ${t.id}`, ref: null, kind: t.id, name: null, basis: 'proposed', at, tall: 18 });
    free.splice(free.indexOf(at), 1);
  }
  return out;
}

/** Which spots a market takes: `size` shops side by side, each within `joined` of another one, where `cost` is least.
 *  The first spot of the answer is the middle of it. */
function market(
  free: Point[],
  size: number,
  joined: number,
  worth: (p: Point) => number,
  cost: (middle: Point, all: Point[]) => number,
): Point[] {
  let best: Point[] = [],
    least = Infinity;
  const clash = ([x, y]: Point, [u, v]: Point) => Math.abs(x - u) < 25.5 && Math.abs(y - v) < 24.5;
  for (const middle of free) {
    if (free.length > 400 && (middle[0] % 10 || middle[1] % 10)) continue;
    const close = free.filter((p) => apart(p, middle) < 130);
    // the nearest first, or column by column, or row by row: where there is little room, one of them fits more in
    for (const order of [
      (p: Point) => apart(p, middle) + worth(p) * 0.5,
      (p: Point) => Math.abs(p[0] - middle[0]) + Math.abs(p[1] - middle[1]) * 0.1,
      (p: Point) => Math.abs(p[1] - middle[1]) + Math.abs(p[0] - middle[0]) * 0.1,
    ]) {
      const near = close
          .map((p) => [order(p), p] as const)
          .sort((a, b) => a[0] - b[0])
          .map(([, p]) => p),
        all = [middle];
      // whatever joins later may bring a farther one within reach, so go round until nothing fits
      for (let more = true; more && all.length < size;) {
        more = false;
        for (const p of near) {
          if (all.length === size) break;
          if (all.some((q) => clash(p, q)) || !all.some((q) => apart(p, q) < joined - 2)) continue;
          all.push(p);
          more = true;
        }
      }
      const price =
        (size - all.length) * 400 + all.reduce((n, p) => n + apart(p, middle) + worth(p), 0) / size + cost(middle, all);
      if (price < least) [best, least] = [all, price];
    }
  }
  return best;
}

/** The line of a shop in a layout. */
const spotOfType = (t: ShopType, at: Point): Spot & { at: Point } =>
  ({
    id: `${t.id}-1`,
    ref: null,
    kind: t.id,
    name: null,
    at,
    from: null,
    to: null,
    basis: 'proposed',
    source: `the ${t.name.toLowerCase().replace('nari gel', 'Nari Gel')} (shops/shops.json); where it stands is Claude's proposal`,
  }) as Spot & { at: Point };

/** Gives every shop a town lacks a spot. Returns the lines to add, and the types there was no room for. All of them are
 *  tried at once, because drawing a town takes a second: whatever moved something is tried again somewhere else. */
export function place(
  town: string,
  layout: Layout,
  lacks: ShopType[],
  draw: Draw,
  close = false,
  level: Stand['level'] = 3,
  avoid: Point[] = [],
  rule?: Rule,
  first?: Map<string, Point>,
  where?: Foot,
): { add: Spot[]; no: string[] } {
  const { data: start, homes } = draw(layout),
    stand = stands(start, homes, layout.ground as Ground[], clustered(town)),
    old = start.points.length,
    still = (v: ViewData) => JSON.stringify([v.points.slice(0, old).map((p) => [p.id, p.at]), v.exits, v.doors ?? []]),
    before = still(start),
    tried: Record<string, Point[]> = {},
    banned = ({ id }: ShopType, [x, y]: Point) =>
      (tried[id] ??= []).some(([u, v]) => Math.abs(u - x) < 6 && Math.abs(v - y) < 6),
    known = new Map<number, string[] | null>(),
    under =
      where ??
      ground(
        start,
        layout.frame.bounds as number[] | undefined,
        (p) => stand(p).level <= level && !avoid.some(([u, v]) => Math.abs(u - p[0]) < 26 && Math.abs(v - p[1]) < 25),
      ),
    foot: Foot = (x, y) => {
      const i = y * W + x;
      if (!known.has(i)) known.set(i, under(x, y));
      return known.get(i)!;
    },
    footing = ([x, y]: Point) => foot(x, y) !== null,
    wants = close ? packed(start, lacks, foot, rule) : new Map(first);
  const put = (t: ShopType, [x, y]: Point): Spot => {
    const { from, scale } = start.frame,
      unit = (v: number, k: 0 | 1) => Math.round((from[k] + v / scale) * 10) / 10;
    return spotOfType(t, [unit(x, 0), unit(y, 1)]);
  };
  let sure: { t: ShopType; at: Point }[] = [];
  for (let turn = 0; turn < 60; turn++) {
    // everything that has no spot yet, on the picture as it is with the ones that do
    const view = { ...start, points: [...start.points] },
      now = [...sure],
      no: string[] = [];
    const build = (t: ShopType, at: Point) =>
      view.points.push({ id: `new ${t.id}`, ref: null, kind: t.id, name: null, basis: 'proposed', at, tall: 18 });
    for (const s of sure) build(s.t, s.at);
    for (const t of lacks) {
      if (sure.some((s) => s.t === t)) continue;
      const mine = now.filter((s) => s.t.near === t.near).map((s) => s.at),
        at =
          (tried[t.id]?.length ?? 0) > (rule ? 11 : 5)
            ? undefined
            : (wants.get(t.id) ?? candidates(view, t, mine, foot, undefined, rule).find((p) => !banned(t, p)));
      wants.delete(t.id);
      if (!at) {
        no.push(t.id);
        continue;
      }
      now.push({ t, at });
      build(t, at);
    }
    now.sort((a, b) => lacks.indexOf(a.t) - lacks.indexOf(b.t));
    const with_ = (list: typeof now) => list.map((s) => put(s.t, s.at)),
      drawn = draw({ ...layout, places: [...((layout.places as Spot[]) ?? []), ...with_(now)] } as Layout).data;
    const strayed = now.filter(({ at: [x, y] }, i) => {
      const [u, v] = drawn.points[old + i].at;
      return (
        Math.abs(u - x) > 2 ||
        Math.abs(v - y) > 2 ||
        drawn.points.some(({ at: [a, b] }, j) => j < old + i && Math.abs(a - u) < 23 && Math.abs(b - v) < 22)
      );
    });
    if (still(drawn) === before && !strayed.length) {
      const second =
        no.length && !close ? place(town, layout, lacks, draw, true, level, avoid, rule, undefined, where) : undefined;
      return second && second.no.length < no.length ? second : { add: with_(now), no };
    }
    if (strayed.length)
      for (const s of strayed) {
        // where the picture put it is a good spot too, unless it strays from there as well
        const there = drawn.points[old + now.indexOf(s)].at,
          again = banned(s.t, there) || !footing(there);
        tried[s.t.id].push(s.at);
        if (!again) wants.set(s.t.id, there);
      }
    else {
      // a place that was there already moved: the shop next to it goes
      const moved = drawn.points.slice(0, old).filter((p, i) => String(p.at) !== String(start.points[i].at));
      if (!moved.length) throw new Error(`${town}: a way out or a door moves when it gets shops.`);
      const next = (p: Point) =>
        far(
          p,
          moved.map((m) => m.at),
        );
      const nearest = [...now].sort((a, b) => next(a.at) - next(b.at))[0];
      (tried[nearest.t.id] ??= []).push(nearest.at);
      strayed.push(nearest);
    }
    sure = now.filter((s) => !strayed.includes(s));
  }
  throw new Error(`${town}: no way to fit its shops without moving something.`);
}

/** The same for a town that is too small for all of them: the first types of the list get a spot, and the rest sell on its
 *  market square, which `already` in shops/shops.json says. */
export function fit(town: string, layout: Layout, lacks: ShopType[], draw: Draw): { add: Spot[]; no: string[] } {
  for (let n = lacks.length; n > 0;) {
    const { add, no } = place(town, layout, lacks.slice(0, n), draw);
    if (!no.length) return { add, no: lacks.slice(n).map((t) => t.id) };
    n = Math.min(n - 1, Math.max(add.length, n - 3));
  }
  return { add: [], no: lacks.map((t) => t.id) };
}

/** Whether a town's shops stand together, by the market culture of its region. */
const clustered = (town: string): boolean =>
  ['central', 'groups', 'middle'].includes(cultureOf(shops(), town)?.way ?? '');

/** The shops on a town's picture, the named places that are one included. What sells on the market square has none. */
export const placedOf = (list: Shops, town: string, view: ViewData): Placed[] =>
  view.points.flatMap((p) =>
    list.types
      .filter((t) => t.id === p.kind || t.already?.[town] === p.id)
      .map((t) => ({
        kind: t.id,
        at: p.at,
        ...(t.id === p.kind ? {} : { named: true }),
        ...(view.levels?.[2] ? { level: p.level === view.levels[1].id } : {}),
      })),
  );

/** Lays the program's own shops of a town out again, by the market culture of its region. */
export function arrange(
  list: Shops,
  town: string,
  layout: Layout,
  draw: Draw,
): { places: Spot[]; quarter?: Point[]; no: string[]; wrong: string[] } {
  const culture = cultureOf(list, town)!,
    { way } = culture,
    rest = ((layout.places as Spot[]) ?? []).filter(
      (p) =>
        !(own(p) && list.types.some((t) => t.id === p.kind && t.towns.includes(town))) &&
        // the square goes with the shops: in the Freeish region there is none
        !((way === 'central' || way === 'single') && p.kind === 'market' && ours(p)),
    ),
    bare = {
      ...layout,
      places: rest,
      districts: ((layout.districts as { kind: string }[]) ?? []).filter((d) => d.kind !== 'business'),
    } as unknown as Layout,
    // a type that sold at the market gets another chance: there may be room for it now
    here = list.types.map((t) => ({ ...t, at_market: undefined, at_home: undefined })),
    size = (t: ShopType) => {
      const g = list.groups.findIndex((x) => x.id === groupOf(list, t.id));
      return t.id === 'market' ? -1 : way === 'groups' || way === 'middle' ? g : 0;
    },
    lacks = missing({ ...list, types: here }, town, rest)
      .map((t) => list.types.find((x) => x.id === t.id)!)
      .filter((t) => !(way === 'single' && t.id === 'market'))
      .sort((a, b) => size(a) - size(b));
  const { data: start, homes } = draw(bare),
    { from, scale } = start.frame,
    floors = letters(start.walk).flatMap((row, j) =>
      [...row].flatMap((l, i): Point[] => (l === 'f' ? [[i * CELL + 2, j * CELL + 2]] : [])),
    ),
    crowd = floors.length > 60 ? floors : start.points.map((p) => p.at),
    heart: Point = [
      crowd.reduce((a, p) => a + p[0], 0) / Math.max(1, crowd.length),
      crowd.reduce((a, p) => a + p[1], 0) / Math.max(1, crowd.length),
    ],
    levels = start.levels ?? [],
    mid = levels.length > 2 ? levels[1].area : undefined;
  const inMiddle = (at: Point) => way !== 'middle' || !mid || inside(at, mid),
    read = stands(start, homes, layout.ground as Ground[], clustered(town)),
    seen = new Map<string, Stand>(),
    stand = (p: Point): Stand => {
      const key = String(p);
      if (!seen.has(key)) seen.set(key, read(p));
      return seen.get(key)!;
    },
    foot = ground(start, layout.frame.bounds as number[] | undefined, (p) =>
      way === 'central' ? stand(p).dry >= 8 : inMiddle(p) && stand(p).level < 4,
    ),
    named = placedOf(list, town, start);
  const rule: Rule = (t, at, view, usual) => {
    const all = placedOf(list, town, view),
      square = all.find((s) => s.kind === 'market')?.at,
      g = groupOf(list, t.id),
      its = all.filter((s) => s.kind !== 'market' && groupOf(list, s.kind) === g).map((s) => apart(s.at, at)),
      others = all.filter((s) => s.kind !== 'market' && groupOf(list, s.kind) !== g).map((s) => apart(s.at, at)),
      every = all.filter((s) => s.kind !== t.id).map((s) => apart(s.at, at)),
      same = its.length ? Math.min(...its) : 0,
      other = others.length ? Math.min(...others) : 999;
    if (t.id === 'market' && way !== 'central') return usual(at);
    if (way === 'central' || way === 'middle')
      // on a mountain the terrace says where the middle is, and anywhere else the shops stay side by side
      return apart(at, square ?? heart) + (!mid && every.length && Math.min(...every) > list.joined - 2 ? 600 : 0);
    if (way === 'groups') return its.length ? same + (same > list.joined - 2 ? 600 : 0) : usual(at);
    return (
      usual(at) * 0.35 +
      (its.length && same < list.joined + 4 ? 600 + (list.joined + 4 - same) * 10 : 0) +
      Math.max(0, 40 - other) * 3 +
      [0, 15, 45, 140, 0][stand(at).level]
    );
  };
  // the shops that stand together get their ground first, all at once
  const first = new Map<string, Point>();
  if (way === 'central' || way === 'groups' || (way === 'middle' && !mid)) {
    const view = { ...start, points: [...start.points] },
      fine: Point[] = [];
    for (let y = 50; y < H - 16; y += 2) for (let x = 30; x < W - 26; x += 2) fine.push([x, y]);
    const taken: { at: Point; lot: string }[] = named
      .filter((s) => s.kind !== 'market')
      .map((s) => ({ at: s.at, lot: groupOf(list, s.kind)! }));
    // a spot on a street among the houses is worth more than one at the edge of the fields
    const known = new Map<Point, number>(),
      worth = (p: Point): number => {
        if (!known.has(p)) {
          const { level, open } = stand(p);
          known.set(p, way === 'central' ? open * 20 : level * 14 + open * 70);
        }
        return known.get(p)!;
      };
    const share = (lot: string, types: ShopType[]) => {
      if (!types.length) return;
      const score = new Map<Point, number>(),
        free = candidates(
          view,
          types[0],
          [],
          foot,
          undefined,
          (_, p, __, usual) => {
            score.set(p, usual(p));
            return 0;
          },
          fine,
        ),
        square = placedOf(list, town, view).find((s) => s.kind === 'market')?.at;
      const spots = market(free, types.length, list.joined, worth, (middle, all) => {
        const mean = (to: Point) => all.reduce((n, p) => n + apart(p, to), 0) / all.length;
        if (way === 'central') return mean(heart) * 0.2;
        if (way === 'middle') {
          const to = square ?? heart;
          return mean(to) * 1.5 + Math.max(0, Math.min(...all.map((p) => apart(p, to))) - list.joined + 2) * 8;
        }
        const mine = taken.filter((t) => t.lot === lot).map((t) => apart(t.at, middle));
        return (
          (score.get(middle) ?? 0) * (types[0].near === 'water' || lot === 'fish' ? 1.5 : 0.5) +
          (mine.length ? Math.min(...mine) * 0.5 : 0) +
          all.filter((p) => taken.some((t) => t.lot !== lot && apart(t.at, p) < list.joined + 4)).length * 60
        );
      });
      spots.forEach((at, i) => {
        first.set(types[i].id, at);
        taken.push({ at, lot });
        view.points.push({
          id: `new ${types[i].id}`,
          ref: null,
          kind: types[i].id,
          name: null,
          basis: 'proposed',
          at,
          tall: 18,
        });
      });
    };
    if (way === 'groups') {
      const square = lacks.filter((t) => t.id === 'market');
      if (square.length) share('market', square);
      for (const g of [...list.groups].sort((a, b) => b.types.length - a.types.length))
        share(
          g.id,
          lacks.filter((t) => g.types.includes(t.id)),
        );
    } else share('all', lacks);
  }
  // one market is one market: what it has no room for sells on its square
  const some = way === 'central' || (way === 'middle' && !mid) ? lacks.filter((t) => first.has(t.id)) : lacks;
  let { add, no } = some.length ? place(town, bare, some, draw, false, 3, [], rule, first, foot) : { add: [], no: [] };
  // where there is little room, who chooses first decides how many fit
  if (way === 'single' || way === 'mixed')
    for (let turn = 1; no.length && turn < Math.min(6, some.length); turn++) {
      const last = new Set(no),
        order = [...some.filter((t) => last.has(t.id)), ...some.filter((t) => !last.has(t.id))],
        next = place(
          town,
          bare,
          [...order.slice(turn - 1), ...order.slice(0, turn - 1)],
          draw,
          false,
          3,
          [],
          rule,
          first,
          foot,
        );
      if (next.no.length < no.length) ({ add, no } = next);
    }
  const rank = (id: string) => list.types.findIndex((t) => t.id === id);
  // what ended up against the water or alone in the fields after all, or beside one of its own kind of shop, has no room
  for (let more = way !== 'central'; more && add.length;) {
    const all = judge({ ...bare, places: [...rest, ...add] } as Layout, draw).filter((j) =>
        add.some((p) => p.id === j.spot.id),
      ),
      twins = (a: Judged) =>
        (way === 'single' || way === 'mixed') &&
        all.some(
          (b) =>
            b !== a && groupOf(list, b.spot.kind) === groupOf(list, a.spot.kind) && apart(a.at, b.at) <= list.joined,
        ),
      out = all.filter((j) => j.is.level === 4 || twins(j)).sort((a, b) => rank(b.spot.kind) - rank(a.spot.kind))[0];
    more = !!out;
    if (!out) break;
    add = add.filter((p) => p.id !== out.spot.id);
    no.push(out.spot.kind);
  }
  // a shop of the games gets its spot before a trade of the same group does
  for (const id of [...no].sort((a, b) => rank(a) - rank(b))) {
    const worse = add
      .filter((p) => groupOf(list, p.kind) === groupOf(list, id) && rank(p.kind) > rank(id))
      .sort((a, b) => rank(b.kind) - rank(a.kind))[0];
    if (!worse || way === 'groups') continue;
    const t = list.types.find((x) => x.id === id)!;
    add = add.map((p) => (p === worse ? spotOfType(t, (p as Spot & { at: Point }).at) : p));
    no.splice(no.indexOf(id), 1, worse.kind);
  }
  const places = [...rest, ...add],
    drawn = draw({ ...bare, places } as Layout).data,
    now = placedOf(list, town, drawn).filter((s) => !named.some((n) => n.kind === s.kind));
  // business and housing apart: the ground of the shops is a quarter of its own
  const ring = culture.zoned?.includes(town)
    ? quarter(
        now.map((s) => s.at),
        [17, 22, 9],
      ).map(([x, y]): Point => [round1(from[0] + x / scale), round1(from[1] + y / scale)])
    : undefined;
  no.push(...lacks.filter((t) => !some.includes(t)).map((t) => t.id));
  return { places, no, wrong: against(list, town, now), quarter: ring };
}

/** A place that Claude proposed and Deovandski hasn't ruled on. */
const ours = (p: Spot): boolean =>
  (p as { basis?: string }).basis === 'proposed' &&
  /where it stands is Claude's proposal/.test(String((p as { source?: string }).source));
/** The spots the program gave out itself, and nobody touched since. */
const own = (p: Spot): boolean =>
  /shops\/shops\.json.*Claude's proposal/.test(String((p as { source?: string }).source));
export interface Judged {
  spot: Spot;
  at: Point;
  is: Stand;
}
/** How the program's own spots in a town are. */
export function judge(layout: Layout, draw: Draw): Judged[] {
  const { data, homes } = draw(layout),
    stand = stands(data, homes, layout.ground as Ground[], clustered(String(layout.id)));
  return ((layout.places as Spot[]) ?? []).filter(own).map((spot) => {
    const { at } = data.points.find((p) => p.id === spot.id)!;
    return { spot, at, is: stand(at) };
  });
}
/** Moves the ones in a bad spot to the best the town has. Whatever finds nothing better stays where it is. */
export function better(town: string, layout: Layout, types: ShopType[], draw: Draw): { moved: Spot[]; no: string[] } {
  const moved: Spot[] = [];
  let places = (layout.places as Spot[]) ?? [],
    bad = judge(layout, draw).filter((j) => j.is.level > 0);
  for (const level of [0, 1, 2, 3] as const) {
    let now = bad.filter((j) => j.is.level > level),
      stay: Judged[] = [];
    while (now.length) {
      const go = new Set(now.map((j) => j.spot.id)),
        lacks = types.filter((t) => now.some((j) => j.spot.kind === t.id)),
        left = { ...layout, places: places.filter((p) => !go.has(p.id)) } as Layout,
        { add, no } = place(
          town,
          left,
          lacks,
          draw,
          false,
          level,
          stay.map((j) => j.at),
        );
      if (no.length) {
        // these keep their old spot, so the others have to leave it alone
        stay = [...stay, ...now.filter((j) => no.includes(j.spot.kind))];
        now = now.filter((j) => !no.includes(j.spot.kind));
        continue;
      }
      moved.push(...add);
      places = places.map((p) => add.find((a) => a.kind === p.kind && go.has(p.id)) ?? p);
      bad = bad.filter((j) => !go.has(j.spot.id));
      break;
    }
  }
  // Still one in a bad spot: the town is nearly full, so all of its shops are packed again, side by side. What there is
  // no room for then sells on the market square.
  const count = (list: Spot[]) => {
      const levels = judge({ ...layout, places: list } as Layout, draw).map((j) => j.is.level);
      return { bad: levels.filter((l) => l === 4).length, cost: levels.reduce((sum: number, l) => sum + l * l, 0) };
    },
    now = count(places);
  if (now.cost < 9) return { moved, no: [] };
  const mine = places.filter(own);
  let lacks = types.filter((t) => mine.some((p) => p.kind === t.id)),
    rest = places.filter((p) => !own(p));
  for (const level of [0, 1, 2, 3] as const) {
    if (!lacks.length) break;
    const { add, no } = place(town, { ...layout, places: rest } as Layout, lacks, draw, true, level);
    rest = [...rest, ...add];
    lacks = lacks.filter((t) => no.includes(t.id));
  }
  const no = lacks.map((t) => t.id);
  const then = count(rest);
  if (no.length > now.bad || then.cost + no.length * 9 >= now.cost) return { moved, no: [] };
  if (no.length && !rest.some((p) => p.kind === 'market')) return { moved, no: [] };
  return { moved: rest.filter(own), no };
}

/** Writes down that these shops of a town sell on its market square, or at home where there is none. With `again`, only
 *  these do, and the others have a building. */
function without(
  list: Shops,
  town: string,
  ids: string[],
  key: 'at_market' | 'at_home' = 'at_market',
  again = false,
): void {
  // read again right before, because the towns may be done side by side
  let now = fs.readFileSync(LIST, 'utf8');
  for (const t of (JSON.parse(now) as Shops).types) {
    const { front, basis, source, at_market, at_home, ...rest } = t,
      put = (k: typeof key): string[] | undefined => {
        const old = (k === 'at_market' ? at_market : at_home) ?? [],
          others = old.filter((x) => x !== town),
          next = k === key && ids.includes(t.id) ? [...others, town].sort() : again ? others : old;
        return next.length ? next : undefined;
      },
      next = { ...rest, at_market: put('at_market'), at_home: put('at_home'), front, basis, source };
    if (
      oneLine(next.at_market ?? []) === oneLine(at_market ?? []) &&
      oneLine(next.at_home ?? []) === oneLine(at_home ?? [])
    )
      continue;
    for (const k of ['at_market', 'at_home'] as const) if (!next[k]) delete next[k];
    now = setLine(now, 'types', t.id, next as never);
    Object.assign(
      list.types.find((x) => x.id === t.id)!,
      { at_market: next.at_market, at_home: next.at_home },
    );
  }
  fs.writeFileSync(LIST, now);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const words = process.argv.slice(2),
    write = words.includes('--write'),
    only = words.filter((w) => !w.startsWith('--'));
  const list = shops(),
    all = layouts(),
    makers = makersOf();
  const was = fs.readFileSync(LIST, 'utf8');
  let text = was,
    bad = 0;
  for (const t of list.types) {
    if (!t.people) continue;
    const towns = townsBy(t, makers, all);
    if (oneLine(towns) === oneLine(t.towns)) continue;
    console.log(`${t.id}: ${towns.length} towns by their people (the list had ${t.towns.length}).`);
    if (write) {
      t.towns = towns;
      text = setLine(text, 'types', t.id, { ...t });
    } else bad++;
  }
  if (text !== was) fs.writeFileSync(LIST, text);
  const looks = read<Looks>('drafts', 'pixel.json'),
    second = read<Second>('drafts', 'sides.json');
  let scenery: Scenery | undefined;
  for (const [town, layout] of Object.entries(all)) {
    if (!write || (only.length && !only.includes(town))) continue;
    const lacks = missing(list, town, (layout.places as Spot[]) ?? []);
    if (!lacks.length) continue;
    scenery ??= new Scenery(read('drafts', 'scenery.json'));
    const { add, no } = fit(town, layout, lacks, (l) => pixelView(l, looks, scenery, second));
    let file = fs.readFileSync(layoutFile(town), 'utf8');
    for (const s of add) file = setLine(file, 'places', s.id, s as never);
    fs.writeFileSync(layoutFile(town), file);
    if (no.length) without(list, town, no);
    layout.places = [...((layout.places as Spot[]) ?? []), ...add] as never;
    console.log(
      `${town}: ${add.length} shops${no.length ? `, at the market for want of room: ${no.join(', ')}` : ''}.`,
    );
  }
  if (words.includes('--look') || words.includes('--move'))
    for (const [town, layout] of Object.entries(all)) {
      if ((only.length && !only.includes(town)) || !((layout.places as Spot[]) ?? []).some(own)) continue;
      scenery ??= new Scenery(read('drafts', 'scenery.json'));
      const draw: Draw = (l) => pixelView(l, looks, scenery, second),
        say = (when: string) => {
          for (const { spot, is } of judge(layout, draw))
            if (is.level)
              console.log(
                `${town}\t${when}\t${spot.kind}\tlevel ${is.level}, water ${is.dry} away, ${is.houses} houses near, ${Math.round(is.open * 100)}% open country`,
              );
        };
      if (words.includes('--look')) {
        say('is');
        continue;
      }
      const { moved, no } = better(town, layout, list.types, draw);
      if (!moved.length) continue;
      const gone = ((layout.places as Spot[]) ?? []).filter((p) => own(p) && no.includes(p.kind));
      let file = fs.readFileSync(layoutFile(town), 'utf8');
      for (const s of moved) file = setLine(file, 'places', s.id, s as never);
      for (const s of gone) file = setLine(file, 'places', s.id, null);
      fs.writeFileSync(layoutFile(town), file);
      if (no.length) without(list, town, no);
      layout.places = ((layout.places as Spot[]) ?? [])
        .filter((p) => !gone.includes(p))
        .map((p) => moved.find((m) => m.id === p.id) ?? p) as never;
      console.log(
        `${town}: ${moved.length} shops moved: ${moved.map((m) => m.kind).join(', ')}${no.length ? `; at the market for want of room: ${no.join(', ')}` : ''}.`,
      );
      say('still');
    }
  if (words.includes('--arrange'))
    for (const [town, layout] of Object.entries(all)) {
      const culture = cultureOf(list, town);
      if ((only.length && !only.includes(town)) || !culture || !list.types.some((t) => t.towns.includes(town)))
        continue;
      scenery ??= new Scenery(read('drafts', 'scenery.json'));
      const draw: Draw = (l) => pixelView(l, looks, scenery, second);
      // a town that follows its culture already stays as it is
      if (!against(list, town, placedOf(list, town, draw(layout).data)).length) continue;
      const before = (layout.places as Spot[]) ?? [],
        { places, no, wrong, quarter: ring } = arrange(list, town, layout, draw);
      if (wrong.length) {
        console.log(`${town} stays as it is: ${wrong.join(' ')}`);
        bad++;
        continue;
      }
      let file = fs.readFileSync(layoutFile(town), 'utf8');
      for (const p of before)
        if (!places.some((q) => q.id === p.id)) file = setLine(file, 'places', String(p.id), null);
      for (const p of places)
        if (oneLine(p) !== oneLine(before.find((q) => q.id === p.id) ?? {}))
          file = setLine(file, 'places', String(p.id), p as never);
      if (ring)
        file = setLine(file, 'districts', 'business-1', {
          id: 'business-1',
          kind: 'business',
          name: null,
          closed: true,
          basis: 'proposed',
          source: `${culture.source.split(' (a:')[0]}. The ground is Claude's proposal, round the shops`,
          points: ring,
        } as never);
      fs.writeFileSync(layoutFile(town), file);
      without(list, town, no, culture.way === 'single' ? 'at_home' : 'at_market', true);
      layout.places = places as never;
      console.log(`${town}: laid out again${no.length ? `, no room for ${no.join(', ')}` : ''}.`);
    }
  const wrong = check(list, spotsOf(all), trades());
  for (const w of wrong) console.error(w);
  if (wrong.length || bad) process.exitCode = 1;
  else console.log(`${list.types.length} types of shop, and every town has a spot for each of its own.`);
}
