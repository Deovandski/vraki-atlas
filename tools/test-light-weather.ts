// The light way to show the weather (weather/light.json), without a screen. Run with `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import light from '../weather/light.json' with { type: 'json' };
import {
  MOST,
  drops,
  inside,
  nearness,
  shownDay,
  signMarkup,
  spanOf,
  type Falls,
  type LightRules,
} from '../src/atlas/light-weather.ts';
import { LOOK } from '../src/atlas/sky.ts';
import type { Kind } from '../src/atlas/weather.ts';
import { readOptions } from '../src/shared-map/options.ts';

const rules = light as unknown as LightRules,
  kinds = Object.keys(LOOK) as Kind[];

test('the worked examples: how long a sign stays, and which day it shows', () => {
  for (const [day, seconds, span, shown] of rules.examples)
    assert.deepEqual(
      [spanOf(rules, seconds), shownDay(rules, day, seconds)],
      [span, shown],
      `day ${day}, ${seconds} s`,
    );
});
test('a sign never shows a day that is far from today', () => {
  for (let day = 255500; day < 255900; day += 0.7)
    for (const seconds of [20, 1, 0.1]) {
      const span = spanOf(rules, seconds);
      assert.ok(Math.abs(shownDay(rules, day, seconds) - day) <= span / 2 + 1);
    }
});
test('every weather has a sign, inside its field', () => {
  assert.deepEqual(Object.keys(rules.signs).sort(), [...kinds].sort());
  for (const kind of kinds) {
    assert.ok(signMarkup(rules.signs[kind]).startsWith('<'));
    for (const [what, , ...numbers] of rules.signs[kind]) {
      const spots = (what === 'line' ? numbers.slice(1) : what === 'dot' ? numbers.slice(0, 2) : numbers) as number[];
      assert.equal(spots.length % 2, 0);
      assert.ok(spots.every((n) => Math.abs(n) <= 8));
    }
  }
});
test('nothing falls from afar, and close by only a little', () => {
  assert.equal(nearness(rules, rules.near[0]), 0);
  assert.equal(nearness(rules, rules.near[1]), 1);
  for (const falls of Object.values(rules.falls) as Falls[])
    for (const seconds of [0, 12.3, 5000]) {
      const all = [...drops(rules, falls, 640, 400, seconds)];
      assert.ok(all.length > 10 && all.length <= MOST);
      assert.ok(all.every(([x, y, much]) => x >= 0 && x < 1 && y >= 0 && y < 1 && much > 0 && much <= 1));
    }
  assert.equal([...drops(rules, rules.falls.rain!, 9000, 9000, 1)].length <= MOST, true);
});
test('it fades out at the border of a picture', () => {
  assert.equal(inside(rules, 0.5, 0.5), 1);
  assert.equal(inside(rules, 0, 0.5), 0);
  assert.equal(inside(rules, 1, 1), 0);
});
test('another website can ask for it', () => {
  assert.equal(readOptions({ weather: 'light' }).weather, 'light');
  assert.equal(readOptions({}).weather, undefined);
});
