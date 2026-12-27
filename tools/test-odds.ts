// The odds of a day, for the Climate page's Odds tab. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { KINDS, type Spot } from '../src/atlas/climate.ts';
import { NOON, came, chance, oddsOf, percent } from '../src/atlas/odds.ts';
import { makeWeather, type WeatherData } from '../src/atlas/weather.ts';

const data = JSON.parse(fs.readFileSync(new URL('../weather/weather.json', import.meta.url), 'utf8')) as WeatherData,
  W = makeWeather(data);
const spot = (x: number, y: number, id: string, zone: string): Spot => ({ x, y, climate: W.place(id, zone) });
const SPOTS: Record<string, Spot> = {
  sanbi: spot(2403, 1013, 'sanbi', 'sanbi-bay'),
  tolerideme: spot(2280, 240, 'tolerideme', 'buhraies-plains-west'),
  fuhrair: spot(1320, 630, 'old-fuhrair', 'fuhrair-mountains-north'),
  gandew: spot(380, 167, 'gandew', 'gandew-desert-open'),
  endlessfog: spot(3090, 1370, 'endlessfog', 'endless-forest'),
};
const DAYS = [20, 150, 230, 320]; // one in each season

test('the odds of a day are all of it, and match what comes in 4,000 other years', () => {
  for (const [name, s] of Object.entries(SPOTS))
    for (const of of DAYS) {
      const odds = oddsOf(W, s, 1039 * 365 + of, data.snow_at),
        seen = KINDS.map(() => 0);
      assert.ok(Math.abs(odds.reduce((a, b) => a + b, 0) - 1) < 1e-9, `${name}: they add up`);
      assert.ok(
        odds.every((n) => n >= 0),
        `${name}: none is under 0`,
      );
      for (let y = 3000; y < 7000; y++) seen[KINDS.indexOf(W.at(y * 365 + of, NOON, s.x, s.y, s.climate).kind)]++;
      KINDS.forEach((k, i) =>
        assert.ok(
          Math.abs(seen[i] / 4000 - odds[i]) < 0.035,
          `${name}, day ${of}: ${k} is ${percent(odds[i])}, and came on ${percent(seen[i] / 4000)}`,
        ),
      );
    }
});
test('snow only takes from the rain and the storms', () => {
  const day = 1039 * 365 + 320,
    [clear, cloudy, rain, storm, fog] = W.odds(day, NOON, SPOTS.fuhrair.climate),
    odds = oddsOf(W, SPOTS.fuhrair, day, data.snow_at);
  assert.deepEqual(odds.slice(0, 3), [clear, cloudy, fog]);
  assert.ok(odds[5] > 0.05, 'it snows on the heights in Adrian');
  assert.ok(Math.abs(chance(odds, 'wet', SPOTS.fuhrair.climate) - rain - storm) < 1e-9);
  assert.equal(oddsOf(W, SPOTS.sanbi, 1039 * 365 + 150, data.snow_at)[5], 0);
});
test('the fog of Endlessfog is certain, on a rainy day too', () => {
  const { climate } = SPOTS.endlessfog,
    odds = oddsOf(W, SPOTS.endlessfog, 1039 * 365 + 20, data.snow_at);
  assert.equal(chance(odds, 'fog', climate), 1);
  assert.ok(odds[KINDS.indexOf('fog')] < 0.5);
  assert.ok(came({ kind: 'rain', fog: true }, 'fog') && came({ kind: 'rain', fog: true }, 'wet'));
  assert.ok(!came({ kind: 'fog', fog: true }, 'wet'));
});
test('a chance in words never says never, or always, when it isn’t so', () => {
  assert.deepEqual([0, 0.001, 0.284, 0.999, 1].map(percent), ['0%', 'under 1%', '28%', 'over 99%', '100%']);
});
