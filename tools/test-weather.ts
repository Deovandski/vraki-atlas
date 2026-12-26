// Vraki's weather, without a screen. Run with `npm test`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { test } from 'node:test';
import { makeWeather, type Kind, type WeatherData } from '../src/atlas/weather.ts';

const at = (file: string): URL => new URL(`../${file}`, import.meta.url);
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(at(file), 'utf8')) as T;
const data = read<WeatherData>('weather/weather.json'),
  W = makeWeather(data);
type Example = [number, number, number, number, string, Kind, number, number, number, boolean];
const { examples } = read<{ examples: Example[] }>('weather/examples.json');
const story = read<{
  days: { paulin: number; hunk: number; x: number; y: number; is: Kind[]; line: string }[];
  years: { more_storms: number; than: number; until_paulin: number; x: number; y: number }[];
}>('weather/story.json');
const PAULIN = 85;

test('the worked examples still come out the same', () => {
  for (const [day, hunk, x, y, climate, kind, ...numbers] of examples) {
    const w = W.at(day, hunk, x, y, W.climate(climate));
    assert.deepEqual(
      [w.kind, +w.temp.toFixed(6), +w.humidity.toFixed(6), +w.wet.toFixed(6), w.fog],
      [kind, ...numbers],
      `day ${day}, ${climate}`,
    );
  }
});
test('the Python version gives the same weather', (t) => {
  const code = `import json, sys
sys.path.insert(0, 'weather')
from weather import Weather
W = Weather(json.load(open('weather/weather.json', encoding='utf-8')))
for q in json.load(open('weather/examples.json', encoding='utf-8'))['examples']:
    w = W.at(q[0], q[1], q[2], q[3], W.climate(q[4]))
    assert w['kind'] == q[5] and w['fog'] == q[9] and all(abs(w[k] - q[i]) < 1e-6 for k, i in (('temp', 6), ('humidity', 7), ('wet', 8))), q`;
  const run = spawnSync('python3', ['-B', '-c', code], { cwd: at('.'), encoding: 'utf8' });
  if (run.error) return t.skip('no Python here');
  assert.equal(run.status, 0, run.stderr);
});
test('the weather is what Vols 1 to 3 say it is', () => {
  const coast = W.climate('coast'),
    stormy = W.climate('stormy');
  for (const d of story.days) {
    const { kind } = W.at(1039 * 365 + PAULIN + d.paulin - 1, d.hunk, d.x, d.y, coast);
    assert.ok(d.is.includes(kind), `Paulin ${d.paulin}: ${kind}, and the book says "${d.line}"`);
  }
  for (const y of story.years) {
    const storms = (year: number): number => {
      let n = 0;
      for (let d = 0; d < PAULIN + y.until_paulin; d++)
        n += +(W.at(year * 365 + d, 8, y.x, y.y, stormy).kind === 'storm');
      return n;
    };
    assert.ok(storms(y.more_storms) > storms(y.than));
  }
});
test('each month keeps the World Lore’s average temperature', () => {
  const starts = [0, 85, 195, 280];
  for (const [id, column] of [
    ['coast', 0],
    ['plateau', 1],
  ] as const) {
    const c = W.climate(id),
      sum = [0, 0, 0, 0];
    for (let year = 1000; year < 1040; year++)
      for (let d = 0; d < 365; d++) {
        const m = starts.findLastIndex((s) => d >= s);
        for (const h of [1, 5, 9, 13]) sum[m] += W.at(year * 365 + d, h, 2300, 900, c).temp / (40 * data.days[m] * 4);
      }
    sum.forEach((v, m) =>
      assert.ok(Math.abs(v - data.temperature[m][column]) < 1, `${id}, month ${m}: ${v.toFixed(1)}`),
    );
  }
});
test('warm and cool spells last decades, even out over the centuries, and leave the years of the books alone', () => {
  let sum = 0,
    most = 0,
    turns = 0,
    last = 0;
  for (let year = 0; year < 3000; year++) {
    const s = W.spell(year * 365 + 180, 2300, 900);
    if (data.warm_spell.still.includes(year)) assert.equal(s, 0, `${year}`);
    sum += s;
    most = Math.max(most, Math.abs(s));
    if (s * last < 0) turns++;
    if (s) last = s;
  }
  assert.ok(Math.abs(sum / 3000) < 0.1, `average ${sum / 3000}`);
  assert.ok(most > 0.8 && most < 1.9, `most ${most}`);
  assert.ok(3000 / turns > 25, `${turns} turns`);
});
test('Endlessboil and Endlessfog are what Deovandski said: like Singapore, one 30% hotter, the other always foggy and with more rain', () => {
  const usual = (climate: string) => {
    const c = W.climate(climate),
      noon: Kind[] = [];
    let low = 0,
      high = 0,
      coldest = Infinity,
      foggy = 0;
    for (let d = 990 * 365; d < 1040 * 365; d++) {
      const a = W.at(d, 3, 3350, 1530, c).temp,
        n = W.at(d, 8, 3350, 1530, c);
      low += a / 18250;
      high += W.at(d, 9, 3350, 1530, c).temp / 18250;
      coldest = Math.min(coldest, a);
      foggy += +n.fog;
      noon.push(n.kind);
    }
    return { low, high, coldest, foggy, rain: noon.filter((k) => k === 'rain' || k === 'storm').length / 50 };
  };
  const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) < by, `${what}: ${a}`);
  const boil = usual('boil'),
    fog = usual('island');
  near(fog.low, 25, 1, 'Endlessfog, low');
  near(fog.high, 32, 1, 'Endlessfog, high');
  near(boil.low, 25 * 1.3, 1.3, 'Endlessboil, low');
  near(boil.high, 32 * 1.3, 1.3, 'Endlessboil, high');
  near(boil.rain, 171, 15, 'Endlessboil, days of rain');
  assert.ok(fog.rain > 1.25 * boil.rain, `Endlessfog, days of rain: ${fog.rain}`);
  assert.equal(fog.foggy, 18250);
  assert.ok(boil.coldest > 27 && fog.coldest > 19, `coldest: ${boil.coldest} and ${fog.coldest}`);
  // It rains every day in the Sonnu (World Lore, City › Endlessfog).
  for (let d = 0; d < 365; d++)
    assert.ok(['rain', 'storm'].includes(W.at(1039 * 365 + d, 10, 3090, 1370, W.climate('island')).kind));
});
test('every zone has one climate, and every climate exists', () => {
  const zones = Object.values(data.zones).flat();
  assert.equal(new Set(zones).size, zones.length);
  for (const c of [...Object.keys(data.zones), ...Object.values(data.places).map((p) => p.climate)])
    assert.ok(data.climates[c], c);
  for (const c of Object.values(data.climates))
    for (const odds of c.odds)
      assert.equal(
        odds.reduce((a, b) => a + b, 0),
        100,
        c.name,
      );
  const official = 'public/data/zones.json';
  if (fs.existsSync(at(official)))
    assert.deepEqual(
      read<{ zones: { id: string }[] }>(official)
        .zones.map((z) => z.id)
        .sort(),
      zones.sort(),
    );
});
