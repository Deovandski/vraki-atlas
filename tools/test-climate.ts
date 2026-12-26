// The sums behind the Climate page. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { KINDS, WEEKS, clear, dayAt, placeClimate, regionYear, trend, type Spot } from '../src/atlas/climate.ts';
import { makeWeather, type WeatherData } from '../src/atlas/weather.ts';

const data = JSON.parse(fs.readFileSync(new URL('../weather/weather.json', import.meta.url), 'utf8')) as WeatherData,
  W = makeWeather(data);
const sanbi: Spot = { x: 2403, y: 1013, climate: W.climate('coast') },
  close = (a: number, b: number, by: number, what: string) =>
    assert.ok(Math.abs(a - b) <= by, `${what}: ${a} and ${b}`);

test('a trend is the line that fits best, and says when it is only chance', () => {
  const up = trend([1, 2, 3, 4, 5]);
  assert.deepEqual([up.from, up.to, up.change], [1, 5, 4]);
  assert.ok(clear(up));
  assert.ok(!clear(trend([3, 1, 4, 1, 5, 2, 3, 2, 4, 1])));
});
test('a place’s usual year adds up', () => {
  const p = placeClimate(W, sanbi, 1039, 10),
    sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  assert.equal(p.weeks.length, WEEKS);
  assert.equal(p.years.length, 10);
  close(sum(p.year.kinds), 365, 0.1, 'days in a year');
  close(sum(p.weeks.flatMap((w) => w.kinds)), 365, 0.5, 'days in its weeks');
  close(sum(p.months.flatMap((m) => m.kinds)), 365, 0.1, 'days in its months');
  for (const u of [p.year, ...p.months, ...p.weeks])
    assert.ok(u.coldest <= u.low && u.low <= u.mean && u.mean <= u.high && u.high <= u.warmest);
  assert.equal(p.year.kinds.length, KINDS.length);
});
test('a day’s weather is noon’s', () => {
  const day = 1039 * 365 + 90;
  assert.equal(dayAt(W, sanbi, day).kind, W.at(day, 8, sanbi.x, sanbi.y, sanbi.climate).kind);
});
test('a region’s year is close to counting every day of it', () => {
  const p = placeClimate(W, sanbi, 1039, 20),
    means = Array.from({ length: 20 }, (_, i) => regionYear(W, [sanbi], 1020 + i));
  close(means.reduce((n, y) => n + y.mean, 0) / 20, p.year.mean, 0.2, 'the average');
  close(means.reduce((n, y) => n + y.wet, 0) / 20, p.years.reduce((n, y) => n + y.wet, 0) / 20, 6, 'the wet days');
});
