// The sums behind the Climate page. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import {
  KINDS,
  ROSE,
  WEEKS,
  clear,
  dayAt,
  fromWhere,
  placeClimate,
  placeWinds,
  regionYear,
  trend,
  wholeYear,
  windMap,
  type Spot,
} from '../src/atlas/climate.ts';
import type { Ground } from '../src/atlas/ground.ts';
import { makeWeather, type WeatherData } from '../src/atlas/weather.ts';

const data = JSON.parse(fs.readFileSync(new URL('../weather/weather.json', import.meta.url), 'utf8')) as WeatherData,
  ground = JSON.parse(fs.readFileSync(new URL('../weather/ground.json', import.meta.url), 'utf8')) as Ground,
  W = makeWeather(data, ground);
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
test('a wind is named by where it comes from', () => {
  assert.equal(fromWhere(0, 10), 0); // blows to the south: a north wind
  assert.equal(fromWhere(-10, 0), 90);
  assert.equal(fromWhere(-10, -10), 135);
  assert.equal(fromWhere(10, 0), 270);
});
test('a wind rose holds all of the wind, and the year is its four seasons', () => {
  const seasons = placeWinds(W, sanbi.x, sanbi.y, 1039, 10),
    year = wholeYear(seasons);
  for (const w of [...seasons, year]) {
    assert.equal(w.rose.length, ROSE);
    close(
      w.rose.flat().reduce((a, b) => a + b, 0),
      1000,
      3,
      'all of it',
    );
    assert.ok(Math.hypot(w.east, w.south) <= w.speed && w.speed <= w.strongest);
  }
  assert.ok(year.speed >= Math.min(...seasons.map((w) => w.speed)));
  assert.ok(year.speed <= Math.max(...seasons.map((w) => w.speed)));
});
test('the map of the winds says the same as a place’s own numbers', () => {
  const map = windMap(W, 1039);
  assert.equal(map.across * map.down, map.seasons[0].speed.length);
  // the open sea, the top of the Fuhrair Mountains, and right behind them
  for (const [x, y] of [
    [2000, 1950],
    [1300, 650],
    [1100, 700],
  ]) {
    const at = (y / map.step) * map.across + x / map.step;
    placeWinds(W, x, y, 1039).forEach((w, m) => {
      close(map.seasons[m].speed[at], w.speed, 3, 'speed');
      close(map.seasons[m].east[at], w.east, 3, 'east');
      close(map.seasons[m].south[at], w.south, 3, 'south');
    });
  }
});
