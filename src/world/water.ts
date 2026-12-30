// The way a boat takes from one road circle to the next, where there is water on the map. The circles count the days and
// some of them are drawn on the shore or on an island, so a straight line between them goes over land (Deovandski,
// 2026-12-30: "specifically near Forway, where the boat went into the land"). No circle moves for it, and no day changes:
// this is only where a boat is seen. The water is the one of the world map's picture, as tools/scenery.ts traced it, and
// inside a city the one of the city's picture, which lies over it.
// No disk in here: `npm run world` (tools/world.ts) writes it into world/paths.json as `line` and `dry`.
import type { Point } from '../atlas/model.ts';
import type { End, Path, World } from './types.ts';

/** Is there water at this spot of the world map? */
export type Wet = (at: Point) => boolean;
/** The spot of a town's gate or dock for a road circle. */
export type GateAt = (town: string, circle: number) => { at: Point; land: boolean } | null;

const LOOKS = new Set(['deep blue', 'teal', 'deep green']);
/** Steps of the search, in units of the map. */
const STEP = 2;
/** What a step costs on land: a boat goes this much farther around rather than over it. */
const LAND = 12;
/** What it costs more to be this many steps from the shore, so that a boat doesn't scrape along it. */
const SHORE = [1.4, 0.7, 0.3, 0.1];
/** How far around the two ends it looks for water. */
const AROUND = 130;
/** A bit of land this short is a tree or a bridge over the water, and a boat goes on under it. */
const UNDER = 26;
/** How far from a circle its water may be. */
const NEAR = 60;

const away = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** What it costs to be at a spot. */
function costs(wet: Wet): (at: Point) => number {
  const known = new Map<number, number>(),
    water = new Map<number, boolean>(),
    cell = (i: number, j: number): boolean => {
      const id = j * 10000 + i;
      let is = water.get(id);
      if (is === undefined) water.set(id, (is = wet([(i + 0.5) * STEP, (j + 0.5) * STEP])));
      return is;
    };
  return ([x, y]) => {
    const i = Math.floor(x / STEP),
      j = Math.floor(y / STEP),
      id = j * 10000 + i;
    let cost = known.get(id);
    if (cost === undefined) {
      cost = LAND;
      if (cell(i, j)) {
        let far = 1;
        const dry = (r: number) => [-r, 0, r].some((u) => [-r, 0, r].some((v) => (u || v) && !cell(i + u, j + v)));
        while (far <= SHORE.length && !dry(far)) far++;
        cost = 1 + (SHORE[far - 1] ?? 0);
      }
      known.set(id, cost);
    }
    return cost;
  };
}
type Cost = ReturnType<typeof costs>;
/** What a straight line costs. */
function lineCost(cost: Cost, a: Point, b: Point): number {
  const far = away(a, b),
    n = Math.max(1, Math.ceil(far));
  let sum = 0;
  for (let i = 0; i < n; i++)
    sum += cost([a[0] + ((b[0] - a[0]) * (i + 0.5)) / n, a[1] + ((b[1] - a[1]) * (i + 0.5)) / n]);
  return (sum * far) / n;
}

/** The cheapest way from one spot to another, as a few corners. */
function route(cost: Cost, a: Point, b: Point): Point[] {
  const x0 = Math.floor((Math.min(a[0], b[0]) - AROUND) / STEP),
    y0 = Math.floor((Math.min(a[1], b[1]) - AROUND) / STEP),
    w = Math.ceil((Math.max(a[0], b[0]) + AROUND) / STEP) - x0,
    h = Math.ceil((Math.max(a[1], b[1]) + AROUND) / STEP) - y0,
    id = (p: Point) => (Math.floor(p[1] / STEP) - y0) * w + Math.floor(p[0] / STEP) - x0,
    spot = (n: number): Point => [((n % w) + x0 + 0.5) * STEP, (Math.floor(n / w) + y0 + 0.5) * STEP],
    best = new Float64Array(w * h).fill(Infinity),
    from = new Int32Array(w * h).fill(-1),
    [start, end] = [id(a), id(b)];
  // The open spots by what they have cost so far, in whole tenths. Within one tenth the order is the order they came in.
  const open: number[][] = [[start]];
  best[start] = 0;
  for (let c = 0; c < open.length && best[end] * 10 >= c; c++)
    for (const n of open[c] ?? []) {
      if (Math.floor(best[n] * 10) !== c) continue;
      const x = n % w,
        y = Math.floor(n / w);
      for (const [u, v] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        if (x + u < 0 || y + v < 0 || x + u >= w || y + v >= h) continue;
        const to = n + u + v * w,
          sum = best[n] + ((cost(spot(n)) + cost(spot(to))) / 2) * STEP * (u && v ? Math.SQRT2 : 1);
        if (sum >= best[to] - 1e-9) continue;
        best[to] = sum;
        from[to] = n;
        (open[Math.floor(sum * 10)] ??= []).push(to);
      }
    }
  const all: Point[] = [b];
  for (let n = from[end]; n >= 0 && n !== start; n = from[n]) all.unshift(spot(n));
  all.unshift(a);
  // Straight wherever that is nearly as good.
  const sum = [0];
  for (let i = 1; i < all.length; i++) sum.push(sum[i - 1] + lineCost(cost, all[i - 1], all[i]));
  const out = [a];
  for (let i = 0; i < all.length - 1;) {
    let j = all.length - 1;
    while (j > i + 1 && lineCost(cost, all[i], all[j]) > (sum[j] - sum[i]) * 1.03 + 1) j--;
    out.push(all[j]);
    i = j;
  }
  return out;
}

/** Is a straight line on the water all the way, but for a few steps at its ends? */
function afloat(wet: Wet, a: Point, b: Point): boolean {
  const n = Math.ceil(away(a, b)),
    ends = Math.min(4, Math.floor((n - 1) / 2));
  for (let i = ends; i <= n - ends; i++)
    if (!wet([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])) return false;
  return true;
}
/** A way cut where it goes ashore: its corners, and the numbers of the corners that are reached over land. */
function ashore(wet: Wet, line: Point[]): { line: Point[]; dry: number[] } {
  const steps: { at: Point; wet: boolean; corner: boolean }[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]],
      n = Math.max(1, Math.ceil(away(a, b)));
    for (let k = 0; k < n; k++) {
      const at: Point = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
      steps.push({ at, wet: wet(at), corner: !k });
    }
  }
  steps.push({ at: line[line.length - 1], wet: wet(line[line.length - 1]), corner: true });
  for (let i = 0; i < steps.length;) {
    let j = i;
    while (j < steps.length && steps[j].wet === steps[i].wet) j++;
    if (!steps[i].wet && j - i <= UNDER && j - i < steps.length) for (let k = i; k < j; k++) steps[k].wet = true;
    i = j;
  }
  const out: Point[] = [],
    dry: number[] = [];
  steps.forEach((s, i) => {
    const turns = i > 0 && i < steps.length - 1 && s.wet !== steps[i - 1].wet;
    if (!s.corner && !turns) return;
    out.push([Math.round(s.at[0]), Math.round(s.at[1])]);
    if (!s.wet && i < steps.length - 1) dry.push(out.length);
  });
  return { line: out, dry };
}

/** Where a boat is when it is at a circle that is drawn on land: `boat` in world-map.json, or the nearest water. */
function berth(c: World['circles'][number], wet: Wet): Point {
  const here: Point = [c.x, c.y];
  if (c.boat) return c.boat;
  if (wet(here)) return here;
  let best = here,
    least = NEAR;
  for (let x = -NEAR; x <= NEAR; x += STEP)
    for (let y = -NEAR; y <= NEAR; y += STEP) {
      const at: Point = [c.x + x, c.y + y],
        far = Math.hypot(x, y);
      if (far < least && wet(at)) {
        best = at;
        least = far;
      }
    }
  return best;
}

/** Gives every stretch on the water, and the land that leads to one, the way it takes where the straight one goes ashore. */
export function overWater(paths: Path[], world: World, wet: Wet, gate: GateAt): Path[] {
  const cost = costs(wet),
    circles = new Map<End, World['circles'][number]>(world.circles.map((c) => [c.id, c])),
    dots = new Map<End, Point>([...world.places, ...world.unnamed].map((p) => [p.id, [p.x, p.y]])),
    byHand = new Map(world.boat_ways.map((w) => [w.id, w])),
    berths = new Map<End, Point>();
  for (const c of world.circles) berths.set(c.id, LOOKS.has(c.look) ? berth(c, wet) : [c.x, c.y]);
  return paths.map((p) => {
    if (p.on === 'air') return p;
    const to = berths.get(p.b)!,
      c = circles.get(p.b)!,
      moved = [p.a, p.b].some(
        (e) => circles.has(e) && away(berths.get(e)!, [circles.get(e)!.x, circles.get(e)!.y]) > 0,
      );
    if (p.on === 'land' && !moved) return p;
    const town = typeof p.a === 'string',
      dock = town ? gate(p.a as string, c.id) : null,
      from = town ? (dock?.at ?? dots.get(p.a)!) : berths.get(p.a)!;
    // Whoever draws it knows the gate, and a road can bend on its way there, so a line starts after it.
    if (p.on === 'land') return { ...p, line: dock ? [to] : [from, to] };
    const hand = byHand.get(p.id);
    let line: Point[], dry: number[];
    if (hand) {
      line = [from, ...hand.points, to];
      dry = hand.dry ? line.slice(1).map((_, i) => i + 1) : [];
    } else if (!moved && afloat(wet, from, to)) return p;
    else ({ line, dry } = ashore(wet, route(cost, from, to)));
    // A village is one dot: a boat ends at its shore, and the walk from there is too short to show.
    const shore = town && !dock && dry[0] === 1 && dry[1] !== 2 && line.length > 2 && !hand,
      cut = shore || dock ? 1 : 0;
    dry = dry.slice(shore ? 1 : 0).map((n) => n - cut);
    return { ...p, line: line.slice(cut), ...(dry.length ? { dry } : {}) };
  });
}
