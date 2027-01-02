// Reading the heights (elevation/README.md) and drawing them: the colours, the light on the slopes and the contour lines of a
// topographic map. No screen code, so that the layer of the map (src/scripts/atlas/elevation.ts) and the picture that
// tools/elevation.ts draws look the same.
import type { Point } from './model.ts';

export interface Cliff {
  id: string;
  name: string;
  /** Rings. Inside is the top, outside the foot. */
  rings: Point[][];
}
export interface ElevationFile {
  format: number;
  step: number;
  waters: { id: string; level: number }[];
  cliffs: Cliff[];
  ground: number[][];
  water: string[];
  /** How high each town, village and point lies. It's the ground at its pin, or what the town says itself. */
  places: { id: string; height: number }[];
  peaks: { id: string; at: Point; height: number }[];
  /** How many metres there are between a valley and a hilltop, and how sharp the hills are: 0 is round, 1 is sharp. */
  relief: { zone: string; metres: number; rugged: number }[];
  /** The spots that Deovandski changed, with the height they had before that. */
  changed: { x: number; y: number; usual: number }[];
}

const SIDE = 2; // the top and the foot of a cliff are told apart this fine, in units of the map
export class Heights {
  readonly file: ElevationFile;
  readonly wide: number;
  readonly high: number;
  /** Metres, the changed spots included. */
  readonly ground: Int16Array;
  private readonly top: Uint8Array;
  private readonly tw: number;
  constructor(file: ElevationFile) {
    this.file = file;
    this.high = file.ground.length;
    this.wide = file.ground[0].length;
    this.ground = Int16Array.from(file.ground.flat());
    const tw = (this.tw = ((this.wide - 1) * file.step) / SIDE + 1),
      th = ((this.high - 1) * file.step) / SIDE + 1;
    this.top = new Uint8Array(tw * th);
    for (const c of file.cliffs)
      for (let y = 0; y < th; y++) {
        const Y = y * SIDE + 0.01,
          cuts: number[] = [];
        for (const ring of c.rings)
          ring.forEach((a, i) => {
            const b = ring[(i + 1) % ring.length];
            if (a[1] > Y !== b[1] > Y) cuts.push(a[0] + ((Y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
          });
        cuts.sort((a, b) => a - b);
        for (let n = 0; n + 1 < cuts.length; n += 2)
          for (let x = Math.ceil(cuts[n] / SIDE); x * SIDE <= cuts[n + 1]; x++) this.top[y * tw + x] = 1;
      }
  }
  /** Whether a spot is on top of a cliff. */
  onTop(x: number, y: number): number {
    return this.top[Math.round(y / SIDE) * this.tw + Math.round(x / SIDE)];
  }
  /** What is on a spot of the grid: see `water` in the file. */
  waterAt(i: number): string {
    return this.file.water[Math.floor(i / this.wide)][i % this.wide];
  }
  /** How high the ground is anywhere, in metres: from the four spots around it, leaving out those past a cliff. */
  at(x: number, y: number): number {
    const { step } = this.file,
      { wide, high, ground } = this,
      i = Math.max(0, Math.min(wide - 2, Math.floor(x / step))),
      j = Math.max(0, Math.min(high - 2, Math.floor(y / step))),
      u = Math.max(0, Math.min(1, x / step - i)),
      v = Math.max(0, Math.min(1, y / step - j)),
      side = this.onTop(x, y);
    let sum = 0,
      all = 0;
    for (let b = 0; b < 2; b++)
      for (let a = 0; a < 2; a++) {
        if (this.onTop((i + a) * step, (j + b) * step) !== side) continue;
        const part = (a ? u : 1 - u) * (b ? v : 1 - v) + 1e-6;
        sum += part * ground[(j + b) * wide + i + a];
        all += part;
      }
    if (all > 0) return sum / all;
    // a corner of the cliff that all four miss: the nearest spot on the same side
    let best = Infinity,
      found = 0;
    for (let b = -3; b <= 4; b++)
      for (let a = -3; a <= 4; a++) {
        const [p, q] = [i + a, j + b];
        if (p < 0 || q < 0 || p >= wide || q >= high || this.onTop(p * step, q * step) !== side) continue;
        const d = (p * step - x) * (p * step - x) + (q * step - y) * (q * step - y);
        if (d < best) {
          best = d;
          found = ground[q * wide + p];
        }
      }
    return found;
  }
}

/** How high the water stands on a spot of the map, or null where it is dry. The grid knows which water it is, and the ground of
 *  the map (drafts/scenery.json, by its letters) where exactly its shore is. */
export function waterOn(h: Heights, letter: string, x: number, y: number): number | null {
  const { step, waters } = h.file,
    i = Math.round(x / step),
    j = Math.round(y / step);
  const level = (p: number, q: number): number | null => {
    const w = h.file.water[q]?.[p];
    if (w === 's') return 0;
    return w >= '1' && w <= '9' && h.onTop(p * step, q * step) === h.onTop(x, y) ? waters[Number(w) - 1].level : null;
  };
  // a speck that was read as land in the middle of a deep sea
  if (!'wbl'.includes(letter)) return level(i, j) === 0 && h.at(x, y) < -500 ? 0 : null;
  const here = level(i, j);
  if (here !== null) return here;
  if (letter === 'l') return null;
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const beside = level(i + a, j + b);
    if (beside !== null) return beside;
  }
  return Math.max(0, h.at(x, y)) + 5; // a stream
}

type Stop = [number, number, number, number];
/** The colours of the land, by metres: lowland greens, then the browns of a school atlas, then snow. */
export const LAND: Stop[] = [
  [0, 148, 184, 122],
  [100, 174, 201, 138],
  [300, 210, 216, 152],
  [700, 227, 206, 144],
  [1500, 208, 168, 108],
  [2500, 181, 132, 88],
  [3500, 163, 124, 100],
  [5000, 192, 178, 172],
  [7000, 240, 240, 244],
  [9000, 255, 255, 255],
];
/** And of the water, by how many metres of it there are. */
export const WATER: Stop[] = [
  [0, 214, 236, 246],
  [30, 196, 224, 240],
  [200, 152, 194, 229],
  [1000, 106, 152, 206],
  [2500, 64, 106, 170],
  [4000, 40, 70, 130],
  [5500, 24, 44, 94],
];
export function colour(stops: Stop[], v: number): [number, number, number] {
  let i = 1;
  while (i < stops.length - 1 && stops[i][0] < v) i++;
  const [a, b] = [stops[i - 1], stops[i]],
    f = Math.max(0, Math.min(1, (v - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
}

/** Paint the map, `scale` dots to a unit, as red, green, blue and alpha. `wet` says whether there is water on a spot, and how
 *  high it stands. `part` is the part of the picture to paint, in dots: left, top, wide and high. Without it, all of it. */
export function paint(
  h: Heights,
  scale: number,
  wet: (x: number, y: number) => number | null,
  part: [number, number, number, number] = [0, 0, Math.round(4000 * scale), Math.round(2000 * scale)],
): Uint8ClampedArray<ArrayBuffer> {
  const [left, top, W, H] = part,
    // how steep it is, is measured over half a step of the grid, or every square of the grid would show up close
    n = Math.max(1, Math.round((h.file.step / 2) * scale)),
    wide = W + 2 * n,
    out = new Uint8ClampedArray(W * H * 4),
    high = new Float32Array(wide * (H + 2 * n)),
    side = new Uint8Array(high.length),
    within = (v: number, most: number): number => Math.max(0.01, Math.min(most - 0.01, v));
  for (let y = 0; y < H + 2 * n; y++)
    for (let x = 0; x < wide; x++) {
      const [X, Y] = [within((left + x - n + 0.5) / scale, 4000), within((top + y - n + 0.5) / scale, 2000)];
      high[y * wide + x] = h.at(X, Y);
      side[y * wide + x] = h.onTop(X, Y);
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y + n) * wide + x + n,
        o = y * W + x,
        level = wet(within((left + x + 0.5) / scale, 4000), within((top + y + 0.5) / scale, 2000)),
        c = level === null ? colour(LAND, high[i]) : colour(WATER, Math.max(5, level - high[i])),
        past = n * (wide + 1),
        // a cliff is a line of its own, and no slope
        a = side[i - past] === side[i] ? i - past : i,
        b = side[i + past] === side[i] ? i + past : i,
        rise = a === b ? 0 : ((high[b] - high[a]) * scale * 2 * past) / ((b - a) * n);
      // light from the north-west, and the sea floor a third as steep, or the map would be all trenches
      const s = Math.max(0.62, Math.min(1.28, 1 + rise * (level === null ? 0.0042 : 0.0016)));
      for (let k = 0; k < 3; k++) out[o * 4 + k] = c[k] * s;
      out[o * 4 + 3] = 255;
    }
  return out;
}

/** The lines to draw on land: every 200 metres, thicker every 1,000, and dashed halfway ones where the land is low. */
export const LINES: { metres: number; kind: 'index' | 'line' | 'half' | 'deep' }[] = [
  ...[50, 100, 300].map((metres) => ({ metres, kind: 'half' as const })),
  ...Array.from({ length: 45 }, (_, n) => (n + 1) * 200).map((metres) => ({
    metres,
    kind: metres % 1000 ? ('line' as const) : ('index' as const),
  })),
  ...[-200, -1000, -2000, -3000, -4000, -5000].map((metres) => ({ metres, kind: 'deep' as const })),
];
/** The line at one height, as runs of spots. Higher ground is on the right of every run, so a ring around a hollow turns
 *  the other way than one around a hill. */
export function contour(h: Heights, metres: number, grid: Int8Array): Point[][] {
  const { wide, high, ground } = h,
    { step } = h.file,
    next = new Map<number, [number, Point]>(),
    starts = new Set<number>();
  const edge = (i: number, down: boolean): number => i * 2 + (down ? 1 : 0);
  const cut = (i: number, k: number): Point => {
    const f = (metres - ground[i]) / (ground[k] - ground[i]),
      x = i % wide,
      y = Math.floor(i / wide);
    return k === i + 1 ? [(x + f) * step, y * step] : [x * step, (y + f) * step];
  };
  const spot = new Map<number, Point>(),
    ends = new Set<number>();
  for (let y = 0; y < high - 1; y++)
    for (let x = 0; x < wide - 1; x++) {
      const a = y * wide + x,
        b = a + 1,
        d = a + wide,
        c = d + 1;
      if (grid[a] !== grid[b] || grid[a] !== grid[c] || grid[a] !== grid[d] || grid[a] < 0) continue;
      const bits =
        (+(ground[a] >= metres) << 3) |
        (+(ground[b] >= metres) << 2) |
        (+(ground[c] >= metres) << 1) |
        +(ground[d] >= metres);
      if (bits === 0 || bits === 15) continue;
      const T = edge(a, false),
        R = edge(b, true),
        B = edge(d, false),
        L = edge(a, true);
      const put = (from: number, to: number): void => {
        next.set(from, [to, [0, 0]]);
        starts.add(from);
        ends.add(to);
      };
      const pts: [number, number, number][] = [
        [T, a, b],
        [R, b, c],
        [B, d, c],
        [L, a, d],
      ];
      for (const [e, p, q] of pts) if (ground[p] >= metres !== ground[q] >= metres) spot.set(e, cut(p, q));
      // from -> to with the high ground on the right
      const way: Record<number, [number, number][]> = {
        1: [[B, L]],
        2: [[R, B]],
        3: [[R, L]],
        4: [[T, R]],
        5: [
          [T, L],
          [B, R],
        ],
        6: [[T, B]],
        7: [[T, L]],
        8: [[L, T]],
        9: [[B, T]],
        10: [
          [L, B],
          [R, T],
        ],
        11: [[R, T]],
        12: [[L, R]],
        13: [[B, R]],
        14: [[L, B]],
      };
      for (const [f, t] of way[bits]) put(f, t);
    }
  const out: Point[][] = [];
  const follow = (from: number): void => {
    const run: Point[] = [spot.get(from)!];
    let e = from;
    for (;;) {
      const n = next.get(e);
      if (!n) break;
      next.delete(e);
      e = n[0];
      run.push(spot.get(e)!);
      if (e === from) break;
    }
    if (run.length > 1) out.push(run);
  };
  for (const s of starts) if (!ends.has(s)) follow(s);
  for (const s of starts) if (next.has(s)) follow(s);
  return out;
}
/** Which spots a line may run between: never across a cliff, and never through a lake. */
export function fields(h: Heights): { land: Int8Array; sea: Int8Array } {
  const n = h.wide * h.high,
    land = new Int8Array(n),
    sea = new Int8Array(n),
    { step } = h.file;
  for (let i = 0; i < n; i++) {
    const w = h.waterAt(i),
      top = h.onTop((i % h.wide) * step, Math.floor(i / h.wide) * step);
    land[i] = w === '.' || w === 'r' || w === 's' ? top : -1;
    sea[i] = w === 's' ? 1 : -1;
  }
  return { land, sea };
}
/** The area a closed run goes around: below 0 for a hollow. */
export function turn(run: Point[]): number {
  let a = 0;
  for (let i = 0; i + 1 < run.length; i++) a += run[i][0] * run[i + 1][1] - run[i + 1][0] * run[i][1];
  return a / 2;
}
/** The small strokes inside a ring around a hollow, one for every third spot, or none when it goes around a hill. */
export function ticks(run: Point[]): [Point, Point][] {
  const area = turn(run);
  if (run[0] !== run.at(-1) || area <= 0 || area > 60000) return [];
  const out: [Point, Point][] = [];
  for (let i = 0; i + 1 < run.length; i += 3) {
    const [a, b] = [run[i], run[i + 1]],
      [dx, dy] = [b[0] - a[0], b[1] - a[1]],
      n = Math.sqrt(dx * dx + dy * dy) || 1;
    out.push([a, [a[0] + (dy / n) * 5, a[1] - (dx / n) * 5]]);
  }
  return out;
}
