// The seasons on the world map (src/atlas/seasons.ts, seasons/). Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { MONTHS, YEAR, dayOf } from '../src/atlas/clock.ts';
import type { Point } from '../src/atlas/model.ts';
import { Snow, seasonsOf, wear, wearOf, type Greens, type SeasonRules } from '../src/atlas/seasons.ts';
import { makeWeather, type WeatherData } from '../src/atlas/weather.ts';
import { PICTURES, checked, pictureOf } from './season-pictures.ts';

const read = (file: string): unknown => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const rules = read('seasons/seasons.json') as SeasonRules,
  W = makeWeather(read('weather/weather.json') as WeatherData),
  look = seasonsOf(rules);

test('every season comes once a year, in its order, and stays a while', () => {
  assert.deepEqual(
    rules.turns.map((t) => t.to),
    ['spring', 'summer', 'fall', 'winter'],
  );
  // The middle of each month is that season.
  for (const [m, season] of (['spring', 'summer', 'fall', 'winter'] as const).entries())
    assert.equal(look(dayOf(1039, m, 40 + (m ? 0 : 15))).to, season, MONTHS[m].name);
  for (const { until, to } of rules.turns) {
    const day = dayOf(
      1039,
      MONTHS.findIndex((x) => x.name === until[0]),
      until[1],
    );
    assert.deepEqual(look(day + 1), { from: to, to, part: 1 });
  }
});

test('the games get the same months, and the examples are what the steps say', () => {
  const { format, months } = read('seasons/seasons.json') as { format: number; months: [string, number][] };
  assert.equal(format, 1); // a new one means that the games have to be told first
  assert.deepEqual(
    months,
    MONTHS.map((m) => [m.name, m.days]),
  );
  const { look: days } = read('seasons/examples.json') as { look: [number, string, string, number][] };
  assert.ok(days.length > 100);
  for (const [day, from, to, part] of days) {
    const it = look(day);
    assert.deepEqual([it.from, it.to], [from, to], String(day));
    assert.ok(Math.abs(it.part - part) < 1e-5, String(day));
  }
});

test('a turn never jumps, through the new year too', () => {
  const start = dayOf(1039, 0, 1);
  let last = look(start - 0.01);
  for (let day = start; day <= start + YEAR + 1; day += 0.25) {
    const now = look(day);
    assert.ok(now.part >= 0 && now.part <= 1);
    if (now.to === last.to) {
      if (now.from === last.from) assert.ok(now.part >= last.part && now.part - last.part < 0.02);
    } else {
      assert.ok(last.part > 0.97); // the one before was done
      assert.equal(now.from, last.to);
      assert.ok(now.part < 0.02);
    }
    last = now;
  }
});

test('a turn that does not fit is refused', () => {
  const [spring, ...others] = rules.turns;
  assert.throws(() => seasonsOf({ ...rules, turns: [{ ...spring, until: ['Asa', 80] }, ...others] }), /doesn't fit/);
  assert.throws(() => seasonsOf({ ...rules, turns: [{ ...spring, from: ['May', 1] }, ...others] }), /no month/);
});

/** Snow on a small piece of the map, all of it in one climate. */
const snowIn = (climate: string): Snow => new Snow(W, [240, 160] as Point, () => W.climate(climate), rules.snow);
const white = (snow: Snow, day: number): number => {
  const all = snow.cover(Snow.step(day));
  return all.reduce((a, b) => a + b, 0) / all.length;
};

test('the same date has the same snow, whatever was looked at before', () => {
  const one = snowIn('peaks'),
    two = snowIn('peaks'),
    day = dayOf(1039, 3, 40);
  for (let d = day - 9; d < day; d += 0.25) one.at(d);
  one.ahead(Snow.step(day), 3);
  assert.deepEqual([...one.cover(Snow.step(day))], [...two.cover(Snow.step(day))]);
});

test('snow lies on the peaks in winter, never in summer by the coast, and never where it is always warm', () => {
  const days = (climate: string, month: number): number => {
    const snow = snowIn(climate);
    let n = 0;
    for (let date = 1; date <= 80; date += 2) n += white(snow, dayOf(1039, month, date) + 0.5);
    return n;
  };
  assert.ok(days('peaks', 3) > 5);
  assert.equal(days('coast', 1), 0);
  for (const id of ['boil', 'island']) assert.equal(days(id, 3), 0, id);
});

test('a town changes its greens and nothing else, and is as it was drawn in summer', () => {
  const one = (r: number, g: number, b: number) => [[r, g, b]],
    greens: Greens = {
      cell: 4000,
      wide: 1,
      of: {
        summer: one(95, 123, 46),
        spring: one(105, 126, 69),
        fall: one(139, 127, 64),
        winter: one(104, 115, 86),
        snow: one(164, 179, 184),
      },
    },
    town = () => new Uint8ClampedArray([62, 137, 72, 255, 10, 104, 173, 255, 184, 111, 80, 255, 62, 137, 72, 0]),
    at: Point = [10, 10];
  assert.equal(wearOf(greens, at, { from: 'summer', to: 'summer', part: 1 }, 0), null);
  const fall = town();
  wear(fall, wearOf(greens, at, { from: 'fall', to: 'fall', part: 1 }, 0)!);
  assert.ok(fall[0] > fall[1] && fall[1] > fall[2]); // orange
  assert.deepEqual([...fall.slice(4)], [...town().slice(4)]); // water, a roof, and what can't be seen
  const snow = town();
  wear(snow, wearOf(greens, at, { from: 'winter', to: 'winter', part: 1 }, 1)!);
  assert.ok(Math.min(...snow.slice(0, 3)) > 150);
  // No green around it: a town in the open desert stays as it is.
  greens.of.summer[0] = null;
  assert.equal(wearOf(greens, at, { from: 'winter', to: 'winter', part: 1 }, 1), null);
});

test('every picture is the whole map, and small enough to open', async () => {
  await checked();
  for (const id of [...PICTURES, 'turn'] as const) assert.ok(fs.statSync(pictureOf(id)).size < 700_000, id);
  const { cell, wide, of } = read('seasons/greens.json') as Greens;
  for (const id of ['summer', ...PICTURES] as const) assert.equal(of[id].length, wide * Math.ceil(2000 / cell), id);
});
