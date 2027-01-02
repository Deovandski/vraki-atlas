// Vraki's weather, without a screen. Run with `npm test`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { test } from 'node:test';
import { groundOf, makeGround, type Ground } from '../src/atlas/ground.ts';
import { Heights, type ElevationFile } from '../src/atlas/relief.ts';
import { makeWeather, type Kind, type WeatherData } from '../src/atlas/weather.ts';

const at = (file: string): URL => new URL(`../${file}`, import.meta.url);
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(at(file), 'utf8')) as T;
const data = read<WeatherData>('weather/weather.json'),
  ground = read<Ground>('weather/ground.json'),
  W = makeWeather(data, ground);
type Example = [number, number, number, number, string, Kind, number, number, number, boolean, number, number];
const { examples } = read<{ examples: Example[] }>('weather/examples.json');
const story = read<{
  days: { paulin: number; hunk: number; x: number; y: number; is: Kind[]; line: string }[];
  years: { more_storms: number; than: number; until_paulin: number; x: number; y: number }[];
}>('weather/story.json');
const PAULIN = 85;

test('the worked examples still come out the same', () => {
  for (const [day, hunk, x, y, climate, kind, ...numbers] of examples) {
    const w = W.at(day, hunk, x, y, W.climate(climate)),
      wind = W.wind(day, hunk, x, y);
    assert.deepEqual(
      [
        w.kind,
        +w.temp.toFixed(6),
        +w.humidity.toFixed(6),
        +w.wet.toFixed(6),
        w.fog,
        +wind.east.toFixed(6),
        +wind.south.toFixed(6),
      ],
      [kind, ...numbers],
      `day ${day}, ${climate}`,
    );
  }
});
test('the Python version gives the same weather', (t) => {
  const code = `import json, sys
sys.path.insert(0, 'weather')
from weather import Weather
W = Weather(*(json.load(open(f'weather/{n}.json', encoding='utf-8')) for n in ('weather', 'ground')))
for q in json.load(open('weather/examples.json', encoding='utf-8'))['examples']:
    w = W.at(q[0], q[1], q[2], q[3], W.climate(q[4]))
    assert w['kind'] == q[5] and w['fog'] == q[9] and all(abs(w[k] - q[i]) < 1e-6 for k, i in (('temp', 6), ('humidity', 7), ('wet', 8))), q
    w = W.wind(*q[:4])
    assert abs(w['east'] - q[10]) < 1e-6 and abs(w['south'] - q[11]) < 1e-6, q`;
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
test('Endlessboil and Endlessfog are what Deovandski said: like Singapore, one 30% hotter, the other always foggy and with more rain, and without the sun’s swing', () => {
  const usual = (climate: string) => {
    const c = W.climate(climate),
      noon: Kind[] = [];
    let low = 0,
      high = 0,
      coldest = Infinity,
      foggy = 0;
    for (let d = 990 * 365; d < 1040 * 365; d++) {
      const a = W.at(d, 3 + (c.lag ?? 0), 3350, 1530, c).temp,
        n = W.at(d, 8, 3350, 1530, c);
      low += a / 18250;
      high += W.at(d, 9 + (c.lag ?? 0), 3350, 1530, c).temp / 18250;
      coldest = Math.min(coldest, a);
      foggy += +n.fog;
      noon.push(n.kind);
    }
    return { low, high, coldest, foggy, rain: noon.filter((k) => k === 'rain' || k === 'storm').length / 50 };
  };
  const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) < by, `${what}: ${a}`);
  const boil = usual('boil'),
    fog = usual('island');
  // Fog keeps the sun out and the night warm: Singapore's nights, and less than half of its 7 degrees between night and day.
  near(fog.low, 25.5, 1, 'Endlessfog, low');
  near(fog.high - fog.low, 3, 0.5, 'Endlessfog, from night to day');
  // Its lake heats Endlessboil, not the sun: 1.3 times Singapore on average, and closer together than Singapore's 25 to 32.
  near((boil.low + boil.high) / 2, 28.5 * 1.3, 1, 'Endlessboil, on average');
  near(boil.high - boil.low, 5.7, 0.5, 'Endlessboil, from night to day');
  near(boil.rain, 171, 15, 'Endlessboil, days of rain');
  assert.ok(fog.rain > 1.25 * boil.rain, `Endlessfog, days of rain: ${fog.rain}`);
  assert.equal(fog.foggy, 18250);
  assert.ok(boil.coldest > 27 && fog.coldest > 19, `coldest: ${boil.coldest} and ${fog.coldest}`);
  // It rains every day in the Sonnu (World Lore, City › Endlessfog).
  for (let d = 0; d < 365; d++)
    assert.ok(['rain', 'storm'].includes(W.at(1039 * 365 + d, 10, 3090, 1370, W.climate('island')).kind));
});
test('the wind keeps to the usual one over the years, is stronger in a storm, and leaves the weather alone', () => {
  const far = (a: number, b: number) => Math.abs(a - b);
  for (const [x, y] of [
    [2403, 1013],
    [1760, 820],
    [380, 167],
  ]) {
    let east = 0,
      south = 0,
      usualEast = 0,
      usualSouth = 0,
      days = 0;
    const speeds = { calm: [0, 0], storm: [0, 0] };
    for (let d = 1000 * 365; d < 1040 * 365; d++) {
      const hunk = (d * 4) % 16,
        w = W.wind(d, hunk, x, y),
        u = W.usualWind(d % 365, x, y);
      east += w.east;
      south += w.south;
      usualEast += u[0];
      usualSouth += u[1];
      days++;
      const wet = W.fronts(d + hunk / 16, x, y),
        mine = wet > 1 ? speeds.storm : wet < 0 ? speeds.calm : null;
      if (mine) {
        mine[0] += w.speed;
        mine[1]++;
      }
    }
    // at Forway it hurries past the cliff of the Buhraies Plains, about 4 km/h more to the north
    assert.ok(far(east, usualEast) / days < 4.5 && far(south, usualSouth) / days < 4.5, `${x} ${y}`);
    assert.ok(speeds.storm[0] / speeds.storm[1] > (1.1 * speeds.calm[0]) / speeds.calm[1]);
  }
});
test('weather/ground.json is what the heights of the map make', () => {
  const made = makeGround(data.land, groundOf(new Heights(read<ElevationFile>('elevation/made/elevation.json'))));
  assert.deepEqual({ step: ground.step, height: ground.height, bend: ground.bend }, made, 'run npm run weather');
  assert.equal(ground.height.length, 2000 / ground.step + 1);
  assert.ok(
    ground.height.every((r, j) => r.length === 4000 / ground.step + 1 && ground.bend[j].length === r.length * 4),
  );
});
test('mountains hold the wind back, turn it, and squeeze it through their gaps', () => {
  const blow = (x: number, y: number, east: number, south: number) => W.shaped(x, y, east, south),
    behind = blow(1100, 750, -14, -14).speed,
    open = blow(3700, 1000, -14, -14).speed;
  assert.ok(Math.abs(open - Math.sqrt(392)) < 1, `the open sea: ${open}`);
  // steeper slopes since 2027-01-02 made the range narrower. It shelters less, and its pass is wider
  assert.ok(behind < 0.7 * open, `behind the Fuhrair Mountains: ${behind}`);
  // the calm changes sides with the wind
  assert.ok(blow(1100, 750, 14, 14).speed > 1.1 * behind);
  assert.ok(blow(1500, 170, -14, -14).speed > 1.1 * open, 'the highest peak');
  assert.ok(blow(1500, 430, -14, -8).speed > 1.05 * blow(3700, 1000, -14, -8).speed, 'the Flatland pass');
  // before the range the air turns along it, to the north
  const before = blow(1500, 750, -14, -14);
  assert.ok(before.south / before.east > 1.1, `${before.east} ${before.south}`);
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

test('what decides the weather is official and never changes (Deovandski, 2026-12-27: "Odds are good.")', () => {
  const official = [data.seed, data.drift, data.spell, Object.entries(data.climates).map(([id, c]) => [id, c.odds])];
  assert.equal(
    createHash('sha256').update(JSON.stringify(official)).digest('hex'),
    '4e86e3ae10db9581aaf8c665683527bbc8f63403ab1928fc86c5026ab630a15c',
    'every past and future day in every game would change with it',
  );
});
