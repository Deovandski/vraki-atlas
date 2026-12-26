// The sky over the whole map, without a screen. Run with `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import rules from '../weather/weather.json' with { type: 'json' };
import { CELL, LOOK, PAST, STEP, Sky, lookOf, weatherWords } from '../src/atlas/sky.ts';
import { makeWeather, type WeatherData } from '../src/atlas/weather.ts';

const W = makeWeather(rules as unknown as WeatherData),
  coast = W.climate('coast'),
  sky = new Sky(W, [4000, 2000], () => coast),
  day = 1039 * 365 + 40;

test('a spot of the sky has the weather that the date gives its cell', () => {
  const step = Sky.step(day + 0.3),
    moment = sky.start(step),
    hunks = step * STEP;
  assert.equal(sky.more(moment), true);
  for (const [x, y] of [
    [20, 20],
    [1700, 860],
    [3980, 1980],
  ])
    assert.equal(sky.kind(moment, [x, y]), W.at(Math.floor(hunks / 16), hunks % 16, x, y, coast).kind);
  assert.equal(sky.kind(moment, [-CELL * PAST - 1, 0]), 'clear');
});
test('a sky made a few cells at a time is the same sky', () => {
  const whole = sky.start(Sky.step(day)),
    bits = sky.start(Sky.step(day));
  sky.more(whole);
  let turns = 1;
  while (!sky.more(bits, 700)) turns++;
  assert.ok(turns > 1);
  assert.deepEqual(bits.kinds, whole.kinds);
  assert.deepEqual(bits.colours, whole.colours);
});
test('the moments follow each other, and a day comes back from its moment', () => {
  for (const at of [day, day + 0.13, day + 0.99]) {
    const step = Sky.step(at);
    assert.ok(Sky.day(step) <= at && at < Sky.day(step + 1));
  }
});
test('no cloud is thicker than its weather, and a clear sky has none', () => {
  const moment = sky.start(Sky.step(day)),
    most = Math.max(...Object.values(LOOK).map((l) => l.covers));
  sky.more(moment);
  for (let i = 0; i < moment.colours.length; i += 4) {
    const cover = moment.colours[i + 3];
    assert.ok(cover >= 0 && cover <= most + 1e-6);
    for (let c = 0; c < 3; c++) assert.ok(moment.colours[i + c] <= 255.01);
  }
  assert.equal(LOOK.clear.covers, 0);
});
test('the weather in words', () => {
  const at = (kind: 'rain' | 'snow' | 'fog', temp: number, fog = false) =>
    weatherWords({ kind, temp, humidity: 50, wet: 0.5, fog });
  assert.equal(at('rain', 7.6), 'Rain, 8 ºC');
  assert.equal(at('snow', -3.2), 'Snow, −3 ºC');
  assert.equal(at('snow', -0.2), 'Snow, 0 ºC');
  assert.equal(at('rain', 27, true), 'Rain and fog, 27 ºC');
  assert.equal(at('fog', 27, true), 'Fog, 27 ºC');
});
test('rain in the fog is a thicker cloud than either', () => {
  const both = lookOf({ kind: 'rain', fog: true });
  assert.ok(both.covers > LOOK.rain.covers && both.covers > LOOK.fog.covers && both.covers < 1);
  assert.equal(lookOf({ kind: 'rain', fog: false }), LOOK.rain);
  assert.equal(lookOf({ kind: 'fog', fog: true }), LOOK.fog);
});
