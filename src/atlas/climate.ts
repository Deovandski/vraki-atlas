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
  const a = W.at(day, COLD, x, y, climate).temp,
    b = W.at(day, WARM, x, y, climate).temp,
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
