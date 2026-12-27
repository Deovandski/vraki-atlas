// Day and night over the map (src/atlas/sun.ts, daylight/daylight.json), and how fast the days go by. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { dayOf } from '../src/atlas/clock.ts';
import type { Point } from '../src/atlas/model.ts';
import { PACE, PACES, beat, paceOf, paceWords } from '../src/atlas/pace.ts';
import { Sun, glow, night } from '../src/atlas/sun.ts';

const rules = JSON.parse(fs.readFileSync(new URL('../daylight/daylight.json', import.meta.url), 'utf8')) as {
  mode: { is: string };
} & ConstructorParameters<typeof Sun>[0];
/** Forway, and the size and scale of HusbandOutWorld's map. */
const FORWAY: Point = [1760, 820],
  EAST: Point = [4000, 820],
  WEST: Point = [0, 820],
  sun = new Sun(rules, FORWAY[0], 2000, 1.5),
  SUMMER = dayOf(1039, 1, 55),
  WINTER = dayOf(1039, 3, 43),
  SPRING = dayOf(1039, 0, 49);

test('at noon the sun is highest over Forway, and in the north', () => {
  const { height, side } = sun.seen(sun.sun(SUMMER + 0.5), FORWAY);
  for (const time of [0.45, 0.49, 0.51, 0.55]) assert.ok(sun.seen(sun.sun(SUMMER + time), FORWAY).height < height);
  assert.ok(Math.min(side, 360 - side) < 1);
  assert.ok(sun.seen(sun.sun(SUMMER), FORWAY).height < -20);
});

test('it rises in the east and sets in the west', () => {
  const [up, down] = sun.risesAndSets(SPRING, FORWAY)!;
  assert.ok(Math.abs(sun.seen(sun.sun(SPRING + up), FORWAY).side - 90) < 5);
  assert.ok(Math.abs(sun.seen(sun.sun(SPRING + down), FORWAY).side - 270) < 5);
  // In spring that is at the Time Keeper's 6 o'clock marks, as the World Lore says.
  assert.ok(Math.abs(up - 0.25) < 0.012 && Math.abs(down - 0.75) < 0.012);
});

test('the east has its sunrise before the west, by about four hours and a half', () => {
  const at = (p: Point): number => sun.risesAndSets(SPRING, p)![0];
  assert.ok(at(EAST) < at(FORWAY) && at(FORWAY) < at(WEST));
  const hours = (at(WEST) - at(EAST)) * 24;
  assert.ok(hours > 4 && hours < 5, String(hours));
});

test('summer days are long, winter days short, and more so in the south', () => {
  const long = (day: number, y: number): number => {
    const [up, down] = sun.risesAndSets(day, [1760, y])!;
    return (down - up) * 24;
  };
  assert.ok(long(SUMMER, 820) > 14 && long(WINTER, 820) < 10.5);
  assert.ok(long(SUMMER, 2000) > long(SUMMER, 0) && long(WINTER, 2000) < long(WINTER, 0));
  for (let day = 0; day < 365; day++) assert.ok(long(dayOf(1039, 0, 1) + day, 820) <= long(SUMMER, 820) + 0.02);
});

test('a full moon is opposite the sun, and a new one beside it', () => {
  const full = dayOf(1039, 1, 72);
  assert.ok(Math.abs(sun.age(full) - 0.5) < 1e-9 && sun.lit(full) > 0.999);
  assert.ok(sun.seen(sun.moon(full), FORWAY).height > 25);
  assert.ok(sun.lit(full + rules.moon.days / 2) < 0.001);
  assert.ok(sun.age(full - 4) < 0.5); // it grows before it is full
});

test('the moon is up in most of the dated nights of volumes 1 to 3', () => {
  const nights: [number, number][] = [
      [14, 23.75],
      [29, 22.5],
      [51, 2],
      [54, 18.75],
      [68, 0],
      [68, 18.5],
      [83, 2],
      [83, 4.4],
    ],
    up = nights.filter(([date, hour]) => sun.seen(sun.moon(dayOf(1039, 1, date) + hour / 24), [2403, 1013]).height > 0);
  assert.ok(up.length >= 5, `${up.length} of ${nights.length}: ${up.map((n) => n[0]).join()}`);
});

test('the night comes and goes without a jump', () => {
  assert.equal(night(5), 0);
  assert.equal(night(-15), 1);
  assert.ok(glow(-1) === 1 && glow(9) === 0 && glow(-11) === 0);
  for (let h = -20; h < 10; h += 0.1) assert.ok(Math.abs(night(h) - night(h + 0.1)) < 0.02);
});

test('a day takes 60 seconds unless somebody changes it', () => {
  assert.equal(PACE, 60);
  assert.equal(paceOf(undefined), 60);
  assert.equal(paceOf(7), 60);
  assert.equal(paceOf(5), 5);
  assert.deepEqual([5, 60, 120].map(paceWords), ['1 day = 5 s', '1 day = 60 s', '1 day = 2 min']);
});

test('the meter goes from slow to fast, so further along is always faster', () => {
  assert.ok(PACES.includes(PACE));
  for (let i = 1; i < PACES.length; i++) {
    assert.ok(PACES[i] < PACES[i - 1]);
    assert.ok(beat(1, PACES[i]) >= beat(1, PACES[i - 1]));
  }
  assert.equal(beat(1, PACE), 1);
  assert.equal(beat(1, PACES[PACES.length - 1]), 2);
});
