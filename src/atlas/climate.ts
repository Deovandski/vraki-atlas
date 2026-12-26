// The sums behind the Climate page: many days of src/atlas/weather.ts put together into what a place is usually like, and how a
// region changes over the years. No screen code: the build works the usual ones out, the browser any other year, and `npm test` checks it.
import { MONTHS, YEAR } from './clock.ts';
import { makeWeather, type Climate, type Kind } from './weather.ts';

export type Maker = ReturnType<typeof makeWeather>;
/** A point of the world map and its climate. */
export interface Spot {
  x: number;
  y: number;
  climate: Climate;
}
/** In the order they are stacked in a graph. */
export const KINDS: Kind[] = ['clear', 'cloudy', 'fog', 'rain', 'storm', 'snow'];
export const WET: Kind[] = ['rain', 'storm', 'snow'];
export const WEEKS = YEAR / 5,
  SPAN = 50;
/** The half timehunks of a day's coldest hour, its warmest one, and noon, whose weather is the day's. */
const COLD = 3,
  WARM = 9,
  NOON = 8;

export interface Day {
  low: number;
  high: number;
  kind: Kind;
  humidity: number;
}
export function dayAt(W: Maker, { x, y, climate }: Spot, day: number): Day {
  const lag = climate.lag ?? 0,
    a = W.at(day, COLD + lag, x, y, climate).temp,
    b = W.at(day, WARM + lag, x, y, climate).temp,
    noon = W.at(day, NOON, x, y, climate);
  return { low: Math.min(a, b), high: Math.max(a, b), kind: noon.kind, humidity: noon.humidity };
}

/** One stretch of the year (a week, a month or all of it) over many years. `kinds` are days a year, in the order of KINDS. */
export interface Usual {
  low: number;
  mean: number;
  high: number;
  coldest: number;
  warmest: number;
  kinds: number[];
  frost: number;
  humidity: number;
}
export interface PlaceClimate {
  weeks: Usual[];
  months: Usual[];
  year: Usual;
  years: { mean: number; wet: number }[];
}

const nothing = (): Usual => ({
  low: 0,
  mean: 0,
  high: 0,
  coldest: Infinity,
  warmest: -Infinity,
  kinds: KINDS.map(() => 0),
  frost: 0,
  humidity: 0,
});
const add = (u: Usual, d: Day): void => {
  u.low += d.low;
  u.high += d.high;
  u.humidity += d.humidity;
  u.frost += +(d.low <= 0);
  u.coldest = Math.min(u.coldest, d.low);
  u.warmest = Math.max(u.warmest, d.high);
  u.kinds[KINDS.indexOf(d.kind)]++;
};
const r1 = (n: number): number => Math.round(n * 10) / 10,
  r2 = (n: number): number => Math.round(n * 100) / 100;
const settle = (u: Usual, days: number, years: number): Usual => ({
  low: r1(u.low / days),
  mean: r1((u.low + u.high) / 2 / days),
  high: r1(u.high / days),
  coldest: r1(u.coldest),
  warmest: r1(u.warmest),
  kinds: u.kinds.map((n) => r2(n / years)),
  frost: r1(u.frost / years),
  humidity: Math.round(u.humidity / days),
});

/** What a place is like through the year, from `years` years ending with `last`. */
export function placeClimate(W: Maker, spot: Spot, last: number, years = SPAN): PlaceClimate {
  const weeks = Array.from({ length: WEEKS }, nothing),
    months = MONTHS.map(nothing),
    all = nothing(),
    each: PlaceClimate['years'] = [];
  for (let y = last - years + 1; y <= last; y++) {
    let of = 0,
      sum = 0,
      wet = 0;
    MONTHS.forEach((m, i) => {
      for (let n = 0; n < m.days; n++, of++) {
        const d = dayAt(W, spot, y * YEAR + of);
        add(weeks[Math.floor(of / 5)], d);
        add(months[i], d);
        add(all, d);
        sum += (d.low + d.high) / 2;
        wet += +WET.includes(d.kind);
      }
    });
    each.push({ mean: r2(sum / YEAR), wet });
  }
  return {
    weeks: weeks.map((u) => settle(u, 5 * years, years)),
    months: months.map((u, i) => settle(u, MONTHS[i].days * years, years)),
    year: settle(all, YEAR * years, years),
    years: each,
  };
}

/** A region's year: its average temperature, and on how many days it rains, storms or snows. Every third day is counted, at each of its spots. */
export function regionYear(W: Maker, spots: Spot[], year: number): { mean: number; wet: number } {
  let sum = 0,
    wet = 0,
    n = 0;
  for (const s of spots)
    for (let of = year % 3; of < YEAR; of += 3) {
      const d = dayAt(W, s, year * YEAR + of);
      sum += (d.low + d.high) / 2;
      wet += +WET.includes(d.kind);
      n++;
    }
  return { mean: r2(sum / n), wet: Math.round((wet / n) * YEAR) };
}

/** The straight line that fits best: where it starts and ends, how much it changes, and by how much chance alone could move that (two standard errors). */
export interface Trend {
  from: number;
  to: number;
  change: number;
  give: number;
}
export function trend(v: number[]): Trend {
  const n = v.length,
    middle = (n - 1) / 2,
    mean = v.reduce((a, b) => a + b, 0) / n;
  let up = 0,
    across = 0;
  v.forEach((q, i) => {
    up += (i - middle) * (q - mean);
    across += (i - middle) ** 2;
  });
  const slope = up / across,
    off = v.reduce((s, q, i) => s + (q - mean - slope * (i - middle)) ** 2, 0);
  return {
    from: mean - slope * middle,
    to: mean + slope * middle,
    change: slope * (n - 1),
    give: 2 * Math.sqrt(off / (n - 2) / across) * (n - 1),
  };
}
/** Does the line say more than the ups and downs from year to year? */
export const clear = (t: Trend): boolean => Math.abs(t.change) > t.give;

/** The wind is counted at four times of the day: midnight, Sunnalow, noon and Monnalow. */
const WIND_AT = [0, 4, 8, 12];
/** The directions of a wind rose, from north by east, and the speeds (km/h) that part its colours: 10, 20 and 30 mph. */
export const ROSE = 24,
  SPEEDS = [16, 32, 48];
/** The wind of one season, or of the year. `east` and `south` are where it blows to on average, km/h; `rose` is how often it comes from each direction at each speed, out of 1000. */
export interface Winds {
  speed: number;
  strongest: number;
  east: number;
  south: number;
  rose: number[][];
}
/** Where a wind comes from, in degrees from north by east. */
export const fromWhere = (east: number, south: number): number =>
  ((Math.atan2(-east, south) * 180) / Math.PI + 360) % 360;

const stillAir = (): Winds => ({
  speed: 0,
  strongest: 0,
  east: 0,
  south: 0,
  rose: Array.from({ length: ROSE }, () => [0, 0, 0, 0]),
});
/** The wind of each season at a place, from every third day of `years` years ending with `last`. */
export function placeWinds(W: Maker, x: number, y: number, last: number, years = SPAN): Winds[] {
  const out = MONTHS.map(stillAir),
    n = MONTHS.map(() => 0),
    month = MONTHS.flatMap((m, i) => Array<number>(m.days).fill(i));
  for (let day = (last - years + 1) * YEAR; day < (last + 1) * YEAR; day += 3)
    for (const hunk of WIND_AT) {
      const w = W.wind(day, hunk, x, y),
        m = month[day % YEAR],
        o = out[m];
      n[m]++;
      o.speed += w.speed;
      o.strongest = Math.max(o.strongest, w.speed);
      o.east += w.east;
      o.south += w.south;
      const way = Math.round((fromWhere(w.east, w.south) / 360) * ROSE) % ROSE;
      o.rose[way][SPEEDS.filter((s) => w.speed > s).length]++;
    }
  return out.map((o, m) => ({
    speed: r1(o.speed / n[m]),
    strongest: Math.round(o.strongest),
    east: r1(o.east / n[m]),
    south: r1(o.south / n[m]),
    rose: o.rose.map((v) => v.map((q) => Math.round((q / n[m]) * 10000) / 10)),
  }));
}
/** The four seasons put together into a year, each by its days. */
export function wholeYear(seasons: Winds[]): Winds {
  const sum = (of: (w: Winds) => number) => seasons.reduce((n, w, m) => n + (of(w) * MONTHS[m].days) / YEAR, 0);
  return {
    speed: sum((w) => w.speed),
    strongest: Math.max(...seasons.map((w) => w.strongest)),
    east: sum((w) => w.east),
    south: sum((w) => w.south),
    rose: seasons[0].rose.map((v, d) => v.map((_, b) => sum((w) => w.rose[d][b]))),
  };
}

/** The usual wind over the whole map, on a grid of points `step` apart: for each season, the speed and where it blows to. */
export interface WindMap {
  step: number;
  across: number;
  down: number;
  seasons: { speed: number[]; east: number[]; south: number[] }[];
}
/** The free air is worked out on every fourth spot and is smooth between them; each spot of the map then gets its own ground. */
export function windMap(W: Maker, last: number, years = SPAN, step = 50): WindMap {
  const across = 4000 / step + 1,
    down = 2000 / step + 1,
    wide = Math.ceil((across - 1) / 4) + 1,
    high = Math.ceil((down - 1) / 4) + 1,
    month = MONTHS.flatMap((m, i) => Array<number>(m.days).fill(i)),
    sums = MONTHS.map(() => ({ days: 0, of: new Float64Array(across * down * 3) })),
    free = new Float64Array(wide * high * 2);
  for (let day = (last - years + 1) * YEAR, k = 0; day < (last + 1) * YEAR; day += 13, k++) {
    for (let j = 0, o = 0; j < high; j++)
      for (let i = 0; i < wide; i++, o += 2)
        [free[o], free[o + 1]] = W.air(day, WIND_AT[k % 4], i * step * 4, j * step * 4);
    const season = sums[month[day % YEAR]];
    season.days++;
    for (let j = 0, o = 0; j < down; j++)
      for (let i = 0; i < across; i++, o += 3) {
        const p = Math.min(wide - 2, i >> 2),
          q = Math.min(high - 2, j >> 2),
          a = i / 4 - p,
          b = j / 4 - q,
          at = (q * wide + p) * 2;
        const mid = (n: number): number =>
          (free[at + n] * (1 - a) + free[at + 2 + n] * a) * (1 - b) +
          (free[at + wide * 2 + n] * (1 - a) + free[at + wide * 2 + 2 + n] * a) * b;
        const w = W.shaped(i * step, j * step, mid(0), mid(1));
        season.of[o] += w.speed;
        season.of[o + 1] += w.east;
        season.of[o + 2] += w.south;
      }
  }
  const seasons = sums.map(({ days, of }) => {
    const pick = (n: number): number[] => Array.from({ length: across * down }, (_, i) => r1(of[i * 3 + n] / days));
    return { speed: pick(0), east: pick(1), south: pick(2) };
  });
  return { step, across, down, seasons };
}
