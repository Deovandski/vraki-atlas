// Vraki's weather, worked out from the date alone, so every game has the same weather on the same day and nothing is stored
// (Deovandski, 2026-12-26). The rules are weather/weather.json. weather/weather.py and weather/weather.gd take the same steps in
// the same order: only whole-number hashing and + - * / and square roots, so every computer gets the same answer. A change to a
// step goes in all three. No screen code: `npm test` runs it.
//
//   const W = makeWeather(data, ground)   // weather/weather.json and weather/ground.json; without the ground there is no wind()
//   W.wind(day, hunk, x, y)     // {east, south, speed} in km/h
//   W.at(day, hunk, x, y, W.place('sanbi', 'sanbi-bay'))     // {kind, temp, humidity, wet, fog} at one half timehunk
//
// day = year * 365 + (day of the year - 1), as the Bahyum-meter counts; hunk 0 is Monnolow (midnight), 8 is Sunnolow (noon), and
// noon's weather is the day's. x and y are on the 4000 x 2000 world map.

import type { Ground, Land } from './ground';

export type Kind = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog' | 'snow';
export interface Weather {
  kind: Kind;
  temp: number;
  humidity: number;
  wet: number;
  /** There is fog, on its own or with the rain. */
  fog: boolean;
}
/** The wind at one moment: km/h towards the east and the south (minus is west and north), and how hard it blows. */
export interface Wind {
  east: number;
  south: number;
  speed: number;
}
export interface ClimateData {
  name: string;
  km: number;
  water: boolean;
  swing: number;
  odds: number[][];
  warm?: number[];
  dry?: number;
  degrees?: number[];
  percent?: number[];
  steady?: number;
  /** How many half timehunks later than elsewhere the day warms up and cools down. */
  lag?: number;
  always_fog?: boolean;
  every_day?: { weather: Kind; hunks: number[] };
}
export interface Climate extends ClimateData {
  id: string;
  t: number[];
  h: number[];
  o: number[][];
}
export interface WeatherData {
  seed: number;
  days: number[];
  km: number[];
  temperature: number[][];
  humidity: number[][];
  drift: number[];
  spell: number;
  snow_at: number;
  cold_snap: { months: number[]; drop: number; lift: number };
  warm_spell: { years: number; degrees: number; span: number; still: number[]; ease: number };
  wind: {
    reach: number;
    swirl: number;
    day: number;
    wet: number;
    usual: { near: string; at: [number, number]; flow: [number, number][] }[];
  };
  land: Land;
  climates: Record<string, ClimateData>;
  zones: Record<string, string[]>;
  places: Record<string, Partial<ClimateData> & { climate: string }>;
}
type Season = [number, number, number];

export function makeWeather(data: WeatherData, ground?: Ground) {
  const smooth = (f: number): number => f * f * (3 - 2 * f),
    ROOT3 = 1.7320508075688772;
  const bias = (x: number): number => {
    // lowbias32, the hash of the Bahyum-meter
    x = (x ^ (x >>> 16)) >>> 0;
    x = Math.imul(x, 0x7feb352d) >>> 0;
    x = (x ^ (x >>> 15)) >>> 0;
    x = Math.imul(x, 0x846ca68b) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
  };
  const M = 4294967296,
    u32 = (n: number): number => ((n % M) + M) % M;
  // one die for a corner of the grid: the sum of four even dice, close to a bell curve around 0 with a spread of 1
  const die = (salt: number, i: number, j: number, k: number): number => {
    let h = bias(u32(seed + salt));
    h = bias(u32(h + u32(i)));
    h = bias(u32(h + u32(j)));
    h = bias(u32(h + u32(k)));
    const g = bias(u32(h + 0x9e3779b9));
    return (((h % 65536) + Math.floor(h / 65536) + (g % 65536) + Math.floor(g / 65536)) / 65536 - 2) * ROOT3;
  };
  const seed = data.seed >>> 0;
  // smooth noise between the corners; dividing by the length of the weights keeps the spread 1 everywhere
  const noise = (salt: number, x: number, y: number, t: number): number => {
    const i = Math.floor(x),
      j = Math.floor(y),
      k = Math.floor(t),
      a = smooth(x - i),
      b = smooth(y - j),
      c = smooth(t - k);
    let sum = 0,
      len = 0;
    for (let p = 0; p < 8; p++) {
      const w = (p & 1 ? a : 1 - a) * (p & 2 ? b : 1 - b) * (p & 4 ? c : 1 - c);
      if (w > 0) {
        sum = sum + w * die(salt, i + (p & 1), j + ((p >> 1) & 1), k + (p >> 2));
        len = len + w * w;
      }
    }
    return sum / Math.sqrt(len);
  };
  // how much of a bell curve lies below z, from a table (no exp(), which differs between computers)
  const PHI = [
    0.5, 0.549738, 0.598706, 0.64617, 0.691462, 0.734014, 0.773373, 0.809213, 0.841345, 0.869705, 0.89435, 0.915434,
    0.933193, 0.947919, 0.959941, 0.969604, 0.97725, 0.983207, 0.987776, 0.991226, 0.99379, 0.995638, 0.996975,
    0.997931, 0.99865, 0.999116, 0.999423, 0.99963, 0.999767, 0.999856, 0.999912, 0.999947, 1,
  ];
  const below = (z: number): number => {
    const q = Math.min(Math.abs(z), 4) * 8,
      i = Math.min(Math.floor(q), 31),
      v = PHI[i] + (PHI[i + 1] - PHI[i]) * (q - i);
    return z < 0 ? 1 - v : v;
  };
  // the year: a value per month eased from the middle of one month to the middle of the next
  const mids: number[] = [],
    length = data.days.reduce((s, d) => {
      mids.push(s + d / 2);
      return s + d;
    }, 0);
  const season = (doy: number): Season => {
    // [month, next month, how far between their middles]
    for (let m = 3; m >= 0; m--)
      if (doy >= mids[m]) {
        const next = m === 3 ? mids[0] + length : mids[m + 1];
        return [m, (m + 1) % 4, smooth((doy - mids[m]) / (next - mids[m]))];
      }
    return [3, 0, smooth((doy + length - mids[3]) / (mids[0] + length - mids[3]))];
  };
  const mix = (v: number[], s: Season): number => v[s[0]] + (v[s[1]] - v[s[0]]) * s[2];
  // what the four middles must be so that each month's average is the lore's number
  const share = [0, 1, 2, 3].map(() => [0, 0, 0, 0]);
  {
    let d = 0;
    data.days.forEach((n, m) => {
      for (let i = 0; i < n; i++, d++) {
        const s = season(d);
        share[m][s[0]] += (1 - s[2]) / n;
        share[m][s[1]] += s[2] / n;
      }
    });
  }
  const solve = (v: number[]): number[] => {
    // Gauss-Seidel: 40 rounds is far past the last digit that shows
    const a = v.slice();
    for (let r = 0; r < 40; r++)
      for (let m = 0; m < 4; m++) {
        let rest = v[m];
        for (let n = 0; n < 4; n++) if (n !== m) rest = rest - share[m][n] * a[n];
        a[m] = rest / share[m][m];
      }
    return a;
  };
  const height = (row: number[], km: number): number => {
    // the lore's column for a height, straight between two columns
    const i = Math.max(0, Math.min(3, Math.floor(km / 2)));
    return row[i] + ((row[i + 1] - row[i]) * (km - 2 * i)) / 2;
  };
  const climate = (id: string, over: Partial<ClimateData> = {}): Climate => {
    const c: ClimateData = { ...data.climates[id], ...over };
    const humid = c.water ? c.km : Math.max(c.km, 1);
    return {
      ...c,
      id,
      t: solve(c.degrees ?? data.temperature.map((r, m) => height(r, c.km) + (c.warm ? c.warm[m] : 0))),
      h: solve(c.percent ?? data.humidity.map((r) => height(r, humid) + (c.dry ?? 0))),
      o: [0, 1, 2, 3, 4].map((k) => c.odds.map((r) => r[k] / 100)),
    };
  };
  const zoneClimate: Record<string, string> = {};
  for (const c in data.zones) for (const z of data.zones[c]) zoneClimate[z] = c;
  const [dx, dy] = data.drift,
    S = data.spell;
  const fronts = (t: number, x: number, y: number): number => {
    // big fronts, small showers, and wet or dry seasons
    const u = x - dx * t,
      v = y - dy * t;
    return (
      0.82 * noise(11, u / 1100, v / 1100, t / (2 * S)) +
      0.5 * noise(23, u / 420, v / 420, t / S) +
      0.2785677655436824 * noise(37, x / 3000, y / 3000, t / 120)
    );
  };
  const DAY = [-0.65, -0.75, -0.85, -0.9, -0.7, -0.3, 0.15, 0.55, 0.85, 1, 0.95, 0.75, 0.4, 0.1, -0.2, -0.4]; // coldest before sunrise, warmest at Sunnohigh
  // the usual wind of the time of year, blended from the points of weather.json
  const usualWind = (doy: number, x: number, y: number): [number, number] => {
    const s = season(doy);
    let east = 0,
      south = 0,
      all = 0;
    for (const { at: p, flow } of data.wind.usual) {
      const a = (x - p[0]) / data.wind.reach,
        b = (y - p[1]) / data.wind.reach,
        far = a * a + b * b + 0.1,
        w = 1 / (far * far);
      east = east + w * (flow[s[0]][0] + (flow[s[1]][0] - flow[s[0]][0]) * s[2]);
      south = south + w * (flow[s[0]][1] + (flow[s[1]][1] - flow[s[0]][1]) * s[2]);
      all = all + w;
    }
    return [east / all, south / all];
  };
  // what the mountains make of a wind (the numbers of src/atlas/ground.ts): it bends around them, hurries through the gaps, is weak
  // behind them, and on the heights it blows as hard as the free air above
  const shaped = (x: number, y: number, east: number, south: number): Wind => {
    if (!ground) throw new Error('the wind needs weather/ground.json');
    const { step, height: high, bend } = ground,
      { lee, top, tall } = data.land;
    const read = (rows: number[][], n: number, k: number, px: number, py: number): number => {
      // straight between the four spots around
      const a = Math.max(0, Math.min(high[0].length - 1, px / step)),
        b = Math.max(0, Math.min(high.length - 1, py / step)),
        i = Math.min(high[0].length - 2, Math.floor(a)),
        j = Math.min(high.length - 2, Math.floor(b)),
        p = rows[j][i * n + k] + (rows[j][(i + 1) * n + k] - rows[j][i * n + k]) * (a - i),
        q = rows[j + 1][i * n + k] + (rows[j + 1][(i + 1) * n + k] - rows[j + 1][i * n + k]) * (a - i);
      return p + (q - p) * (b - j);
    };
    const free = Math.sqrt(east * east + south * south);
    if (free === 0) return { east, south, speed: 0 };
    const here = read(high, 1, 0, x, y) / 10;
    let shade = 0;
    for (let k = 1; k <= 6; k++) {
      const there = read(high, 1, 0, x - (east / free) * step * k, y - (south / free) * step * k) / 10;
      shade = Math.max(shade, ((there - here) * (7 - k)) / 7);
    }
    const up = Math.min(1, here / tall),
      low = (1 - up) * (1 - lee * Math.min(1, shade / 4)),
      [ee, es, se, ss] = [0, 1, 2, 3].map((k) => read(bend, 4, k, x, y) / 100);
    const e = low * (east + ee * east + se * south) + up * top * east,
      s = low * (south + es * east + ss * south) + up * top * south;
    return { east: e, south: s, speed: Math.sqrt(e * e + s * s) };
  };
  // the free air: the usual wind, and the air that goes round the rain, clockwise as on the half of a globe whose pole is in the south
  const air = (day: number, hunk: number, x: number, y: number): [number, number] => {
    const t = day + hunk / 16,
      doy = ((day % length) + length) % length,
      [e, s] = usualWind(doy + hunk / 16, x, y);
    const big = (a: number, b: number): number => noise(11, (a - dx * t) / 1100, (b - dy * t) / 1100, t / (2 * S));
    const calm = 1 + data.wind.day * DAY[hunk],
      gust = 1 + data.wind.wet * Math.max(0, fronts(t, x, y));
    return [
      (e * calm + data.wind.swirl * (big(x, y + 60) - big(x, y - 60))) * gust,
      (s * calm - data.wind.swirl * (big(x + 60, y) - big(x - 60, y))) * gust,
    ];
  };
  const wind = (day: number, hunk: number, x: number, y: number): Wind => shaped(x, y, ...air(day, hunk, x, y));
  // warm and cool spells: degrees above or below the lore's tables, over decades, and none in the years of Vols 1 to 3
  const spell = (t: number, x: number, y: number): number => {
    const w = data.warm_spell,
      gap = Math.max(w.still[0] * length - t, t - (w.still[1] + 1) * length) / (w.ease * length);
    return gap <= 0
      ? 0
      : w.degrees * smooth(Math.min(1, gap)) * noise(97, x / w.span, y / w.span, t / (w.years * length));
  };
  const at = (day: number, hunk: number, x: number, y: number, c: Climate): Weather => {
    const t = day + hunk / 16,
      doy = ((day % length) + length) % length,
      s = season(doy + hunk / 16);
    const wet = fronts(t, x, y),
      u = below(wet);
    const [clear, cloudy, rain, storm, fog] = c.o.map((v) => mix(v, s)),
      dry = clear + cloudy + fog;
    let kind: Kind;
    if (u >= dry + rain) kind = 'storm';
    else if (u >= dry) kind = 'rain';
    else if (c.always_fog || below(noise(53, x / 700, y / 700, t / 2)) < fog / dry) kind = 'fog';
    else kind = u < (dry * clear) / (clear + cloudy) ? 'clear' : 'cloudy';
    if (c.every_day && c.every_day.hunks.includes(hunk) && kind !== 'storm') kind = c.every_day.weather;
    const mood = -0.4 * wet + 0.916515138991168 * noise(71, x / 1600, y / 1600, t / 5);
    const snap = data.cold_snap,
      cold = smooth(Math.min(1, Math.max(0, (-0.5 - mood) * 2))),
      steady = c.steady ?? 1;
    const temp =
      mix(c.t, s) +
      steady * 2.6 * mood +
      c.swing * DAY[(hunk + 16 - (c.lag ?? 0)) % 16] +
      steady * mix(snap.months, s) * (snap.lift - snap.drop * cold) +
      spell(t, x, y);
    if (temp <= data.snow_at && (kind === 'rain' || kind === 'storm')) kind = 'snow';
    const humidity = Math.max(5, Math.min(100, mix(c.h, s) + 6 * wet));
    return { kind, temp, humidity, wet, fog: kind === 'fog' || !!c.always_fog };
  };
  const byPlace = new Map<string, Climate>();
  // the climate of a place of the map: its own when weather.json gives it one, else its zone's
  const place = (id: string, zone: string): Climate => {
    const key = data.places[id] ? id : zone;
    let c = byPlace.get(key);
    if (!c) {
      const p = data.places[id];
      byPlace.set(key, (c = p ? climate(p.climate, p) : climate(zoneClimate[zone])));
    }
    return c;
  };
  // how likely each weather is at that time of the year, before anybody looks at the sky: clear, cloudy, rain, storm, fog (0 to 1)
  const odds = (day: number, hunk: number, c: Climate): number[] => {
    const s = season((((day % length) + length) % length) + hunk / 16);
    return c.o.map((v) => mix(v, s));
  };
  return { at, wind, air, usualWind, shaped, climate, place, zoneClimate, fronts, spell, length, odds, below };
}
