// Which season the world map shows on a day, how far the turn to the next one is, and where snow lies. The rules are
// seasons/seasons.json. No screen code: src/scripts/atlas/seasons.ts draws it.
import { MONTHS, YEAR, dateOf } from './clock.ts';
import type { Point } from './model.ts';
import type { Climate, makeWeather } from './weather.ts';

export type Season = 'spring' | 'summer' | 'fall' | 'winter';
export interface SeasonRules {
  turns: { to: Season; from: [string, number]; until: [string, number] }[];
  snow: { falls: number; melts: number; rain: number; days: number };
}
export interface Look {
  from: Season;
  to: Season;
  /** How much of the turn is done, 0 to 1. Between two turns `from` and `to` are the same season, and this is 1. */
  part: number;
}

const ofYear = ([month, date]: [string, number]): number => {
  const m = MONTHS.findIndex((x) => x.name === month);
  if (m < 0) throw new Error(`There is no month called ${month}.`);
  return MONTHS.slice(0, m).reduce((n, x) => n + x.days, 0) + date - 1;
};

/** What the map looks like on any day. */
export function seasonsOf({ turns }: SeasonRules): (day: number) => Look {
  // A turn lasts until the end of its last day.
  const all = turns.map((t) => ({ to: t.to, from: ofYear(t.from), until: ofYear(t.until) + 1 }));
  for (const [i, t] of all.entries())
    if (t.until <= t.from || (all[i + 1] && all[i + 1].from < t.until) || t.until > YEAR)
      throw new Error(`The turn to ${t.to} doesn't fit between the others.`);
  return (day) => {
    const { of, time } = dateOf(day),
      now = of + time,
      i = all.findLastIndex((t) => t.from <= now),
      t = all.at(i)!; // before the first turn of the year it is still the last season of the old one
    if (i < 0 || now >= t.until) return { from: t.to, to: t.to, part: 1 };
    return { from: all.at(i - 1)!.to, to: t.to, part: (now - t.from) / (t.until - t.from) };
  };
}

/** The day of the year in the middle of each season, once the turn to it is over and before the next one begins. */
export function middles({ turns }: SeasonRules): { season: Season; of: number }[] {
  return turns.map((t, i) => {
    const from = ofYear(t.until) + 1,
      next = turns[(i + 1) % turns.length],
      until = ofYear(next.from) + (ofYear(next.from) < from ? YEAR : 0);
    return { season: t.to, of: Math.floor((from + until) / 2) % YEAR };
  });
}

/** Snow is worked out for squares this wide on the map, four times a day. */
export const SNOW_CELL = 80;
const TIMES = 4,
  HUNKS = 16 / TIMES;

export class Snow {
  readonly wide: number;
  readonly high: number;
  private weather: ReturnType<typeof makeWeather>;
  private climateAt: (at: Point) => Climate;
  private rules: SeasonRules['snow'];
  private climates: Climate[] = [];
  /** What each quarter of a day adds to every cell, or takes away. */
  private steps = new Map<number, { by: Float32Array; done: number }>();
  private covers = new Map<number, Float32Array>();

  constructor(
    weather: ReturnType<typeof makeWeather>,
    size: Point,
    climateAt: (at: Point) => Climate,
    rules: SeasonRules['snow'],
  ) {
    this.weather = weather;
    this.climateAt = climateAt;
    this.rules = rules;
    this.wide = Math.ceil(size[0] / SNOW_CELL);
    this.high = Math.ceil(size[1] / SNOW_CELL);
  }
  /** Which quarter of a day it is, counted from day 0. */
  static step(day: number): number {
    return Math.floor(day * TIMES);
  }

  /** Works out some more cells of a step. */
  private more(step: number, cells = Infinity): Float32Array {
    const all = this.wide * this.high,
      { falls, melts, rain } = this.rules;
    let it = this.steps.get(step);
    if (!it) this.steps.set(step, (it = { by: new Float32Array(all), done: 0 }));
    const day = Math.floor(step / TIMES),
      hunk = (step - day * TIMES) * HUNKS,
      to = Math.min(all, it.done + cells);
    for (let i = it.done; i < to; i++) {
      const x = ((i % this.wide) + 0.5) * SNOW_CELL,
        y = (Math.floor(i / this.wide) + 0.5) * SNOW_CELL,
        { kind, temp } = this.weather.at(day, hunk, x, y, (this.climates[i] ??= this.climateAt([x, y])));
      it.by[i] =
        kind === 'snow' ? falls : -Math.max(0, temp) * melts * (kind === 'rain' || kind === 'storm' ? rain : 1);
    }
    it.done = to;
    return it.by;
  }
  /** How much of the ground is white in every cell, 0 to 1, after the step. The same date always gives the same. */
  cover(step: number): Float32Array {
    const known = this.covers.get(step);
    if (known) return known;
    const first = step - this.rules.days * TIMES + 1,
      out = new Float32Array(this.wide * this.high);
    for (let s = first; s <= step; s++) {
      const by = this.more(s);
      for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, out[i] + by[i]));
    }
    for (const s of this.steps.keys()) if (s < first || s > step + 2) this.steps.delete(s);
    for (const s of this.covers.keys()) if (s < step - 1 || s > step + 2) this.covers.delete(s);
    this.covers.set(step, out);
    return out;
  }
  /** Gets the step after next ready, a few cells at a time, so that no frame waits for it. */
  ahead(step: number, cells: number): void {
    this.more(step + 2, cells);
  }
  /** At any moment: what lies there now and a quarter of a day later, and how far it is between the two. */
  at(day: number): { now: Float32Array; next: Float32Array; part: number; step: number } {
    const step = Snow.step(day);
    return { now: this.cover(step), next: this.cover(step + 1), part: day * TIMES - step, step };
  }
}

/** The pictures of a season: summer is the official map itself. */
export type Painted = Season | 'snow';
/** The mean colour of what is green in summer, in every season, in squares of the map (tools/data/steps/seasons.ts
 *  measures it on the pictures). Nothing where there is no green. */
export interface Greens {
  cell: number;
  wide: number;
  of: Record<Painted, (readonly number[] | null)[]>;
}
/** How green a colour is, 0 to 1. Water, sand, stone and roofs are 0. */
export const greenness = (r: number, g: number, b: number): number =>
  Math.min(1, Math.max(0, (g - Math.max(r, b)) / 30));
const light = (r: number, g: number, b: number): number => 0.3 * r + 0.59 * g + 0.11 * b;
/** How light the greens of the towns' pictures are in the mean. */
const TOWN_LIGHT = 107;

/** What a season does to the greens at a spot: their colour, and how much of the way they go to it. */
type Shift = readonly [r: number, g: number, b: number, much: number];
/** A town's picture is drawn once, in summer. This is how it looks on a day, in the colours that the map has around it. */
export interface Wear {
  from: Shift | null;
  to: Shift | null;
  part: number;
  snow: Shift | null;
  cover: number;
  /** The same words for the same looks. */
  key: string;
}
export function wearOf(greens: Greens, [x, y]: Point, look: Look, cover: number): Wear | null {
  const at = Math.floor(y / greens.cell) * greens.wide + Math.min(greens.wide - 1, Math.floor(x / greens.cell)),
    summer = greens.of.summer[at];
  if (!summer) return null;
  const shift = (id: Painted): Shift | null => {
    const c = greens.of[id][at];
    if (id === 'summer' || !c) return null;
    const far = Math.hypot(c[0] - summer[0], c[1] - summer[1], c[2] - summer[2]);
    return [c[0], c[1], c[2], Math.min(1, far / 25)];
  };
  // In steps, so that a picture isn't made again for a change that nobody sees.
  const part = Math.round(look.part * 6) / 6,
    white = Math.round(cover * 3) / 3,
    out = { from: shift(look.from), to: shift(look.to), part, snow: shift('snow'), cover: white };
  if (!out.from && !out.to && !white) return null;
  return { ...out, key: `${at} ${look.from} ${look.to} ${part.toFixed(2)} ${white.toFixed(2)}` };
}
/** Puts a picture (red, green, blue, alpha) in the season. Only its greens change. */
export function wear(data: Uint8ClampedArray, { from, to, part, snow, cover }: Wear): void {
  const known = new Map<number, number>(); // pixel art has few colours
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]],
      much = greenness(r, g, b);
    if (!much || !data[i + 3]) continue;
    const id = (r << 16) | (g << 8) | b;
    let now = known.get(id);
    if (now === undefined) {
      const shade = (light(r, g, b) / TOWN_LIGHT) ** 0.7,
        put = ([x, y, z]: number[], s: Shift | null, k = 1): number[] => {
          if (!s) return [x, y, z];
          const m = s[3] * much * k;
          return [x + (s[0] * shade - x) * m, y + (s[1] * shade - y) * m, z + (s[2] * shade - z) * m];
        };
      const a = put([r, g, b], from),
        c = put([r, g, b], to),
        d = put(
          a.map((v, j) => v + (c[j] - v) * part),
          snow,
          cover,
        ).map((v) => Math.round(Math.min(255, Math.max(0, v))));
      known.set(id, (now = (d[0] << 16) | (d[1] << 8) | d[2]));
    }
    data[i] = now >> 16;
    data[i + 1] = (now >> 8) & 255;
    data[i + 2] = now & 255;
  }
}

// ---- A town that is drawn for the whole year (src/atlas/pixel/seasons.ts), as the Atlas shows it.

/** How far a town is in a turn, and how white it is: in steps, so that its picture is only put together again for a change
 *  that can be seen. */
export interface Dress {
  from: Season;
  to: Season;
  part: number;
  cover: number;
  /** The same words for the same looks. */
  key: string;
}
export function dressOf(look: Look, cover: number): Dress | null {
  const done = look.from === look.to ? 1 : Math.round(look.part * 12) / 12,
    from = done === 1 ? look.to : look.from,
    to = done === 0 ? look.from : look.to,
    part = done === 0 ? 1 : done,
    white = Math.round(cover * 4) / 4;
  if (from === 'summer' && to === 'summer' && !white) return null;
  return { from, to, part, cover: white, key: `${from} ${to} ${part.toFixed(2)} ${white}` };
}
/** The number of the tree or the house on every pixel becomes the moment when it turns: 0 for the ground, and 1 to 255. */
export function momentsOf(things: Uint16Array): Uint8Array {
  return Uint8Array.from(things, (n) => (n ? 1 + Math.floor(254 * ((n * 0.61803398875) % 1)) : 0));
}
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Soft spots, 0 to 1, the same ones every time. */
function spots(x: number, y: number): number {
  const at = (i: number, j: number) => {
      const n = Math.imul(Math.imul(i, 374761393) ^ Math.imul(j, 668265263), 1274126177);
      return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
    },
    [i, j] = [Math.floor(x), Math.floor(y)],
    [u, v] = [smooth(0, 1, x - i), smooth(0, 1, y - j)],
    top = at(i, j) + (at(i + 1, j) - at(i, j)) * u,
    foot = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
  return top + (foot - top) * v;
}
/** Four numbers for each pixel: red, green, blue and how solid it is. */
export interface TownPictures {
  from: Uint8ClampedArray;
  to: Uint8ClampedArray;
  /** The moments, in the red. A small picture has none, and changes all at once. */
  turn?: Uint8ClampedArray;
  snow?: Uint8ClampedArray;
}
/** Puts a town's pictures together for a moment of the year, on `from`. Trees turn one at a time, the ground slowly, and
 *  snow lies in spots first: as on the world map around it. */
export function dressTown({ from, to, turn, snow }: TownPictures, wide: number, { part, cover }: Dress): void {
  for (let i = 0, n = 0; i < from.length; i += 4, n++) {
    if (!from[i + 3]) continue;
    const x = n % wide,
      y = Math.floor(n / wide),
      moment = turn?.[i] ?? 0;
    let much = part;
    if (part < 1 && moment) much = part >= 0.08 + (0.84 * (moment - 1)) / 254 ? 1 : 0;
    else if (part < 1 && turn) {
      const patch = 0.3 + 0.4 * spots(x / 40, y / 40);
      much = smooth(patch - 0.3, patch + 0.3, part);
    }
    let white = snow ? cover : 0;
    if (white && turn) {
      const spot = spots(x / 26, y / 26) * 0.6 + spots(x / 9, y / 9) * 0.4;
      white = smooth(spot - 0.2, spot + 0.2, cover * 1.45 - 0.22);
    }
    if (!much && !white) continue;
    for (let j = i; j < i + 3; j++) {
      const ground = from[j] + (to[j] - from[j]) * much;
      from[j] = white ? ground + (snow![j] - ground) * white : ground;
    }
  }
}
