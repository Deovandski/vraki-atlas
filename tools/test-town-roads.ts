// The roads of the towns (src/atlas/town-roads.ts), and the ones around Sanbi's castle: in metres, because the city view
// draws the castle several times larger than life. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { inside } from '../src/atlas/districts.ts';
import type { Layout, Point } from '../src/atlas/model.ts';
import { measured } from '../src/atlas/pixel/inside.ts';
import { Scenery, WET } from '../src/atlas/pixel/scenery.ts';
import { isRoad, lampsOf, roadProblems, waysOf } from '../src/atlas/town-roads.ts';

const read = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;
const layouts = fs
  .readdirSync('drafts/layouts')
  .filter((f) => f.endsWith('.json'))
  .map((f) => read<Layout>(`drafts/layouts/${f}`));
const sanbi = layouts.find((l) => l.id === 'sanbi')!,
  metres = sanbi.frame.metres_per_unit!,
  spots = sanbi.places as { id: string; at: Point }[],
  spot = (id: string): Point => spots.find((p) => p.id === id)!.at,
  castle = spot('sanbi-sanbi-castle'),
  /** Metres to the east and to the south of the middle of the castle. */
  from = ([x, y]: Point): Point => [(x - castle[0]) * metres, (y - castle[1]) * metres],
  way = (id: string) => waysOf(sanbi).find((w) => w.id === id)!;
/** The outside of the castle's wall, as castleGrounds() in src/atlas/pixel/castle.ts draws it, in metres. */
const unit = measured(read('drafts/sides.json'), 'sanbi-castle-grounds').metres_per_unit!,
  half: Point = [76, 47].map((cells) => cells * 4 * 1.06 ** (1 / 3) * unit) as Point;
const wall: Point[] = Array.from({ length: 180 }, (_, i) => {
  const c = Math.cos((i * Math.PI) / 90),
    s = Math.sin((i * Math.PI) / 90),
    r = (Math.abs(c) ** 3 + Math.abs(s) ** 3) ** (-1 / 3);
  return [half[0] * c * r, half[1] * s * r];
});
/** Is there water at this spot of the world map? */
const ground = new Scenery(read<{ rows: string[] }>('drafts/scenery.json')),
  wet = (at: Point): boolean => WET.includes(ground.at(at));
const toLine = ([x, y]: Point, [a, b]: Point, [c, d]: Point): number => {
  const [u, v] = [c - a, d - b],
    k = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1)));
  return Math.hypot(x - a - k * u, y - b - k * v);
};
const toWay = (p: Point, w: { points: Point[]; closed?: boolean }): number => {
  const all = (w.closed ? [...w.points, w.points[0]] : w.points).map(from);
  return Math.min(...all.slice(1).map((q, i) => toLine(p, all[i], q)));
};

test('every road that says how wide it is or what it is made of says it in a way that a game can read', () => {
  for (const l of layouts) assert.deepEqual(roadProblems(l), [], l.id);
  const road = { id: 'a', kind: 'street', points: [], width: 0, surface: 'jelly' },
    wrong = roadProblems({ ...sanbi, roads: { width: { basis: 'proposed' } }, ways: [{ ...road, lamps: 1 }] });
  for (const word of [
    '0 metres',
    'jelly',
    'surface_basis',
    'roads.width',
    'no source',
    'lamp every 1',
    'lamps_basis',
    'the model',
  ])
    assert.ok(
      wrong.some((w) => w.includes(word)),
      word,
    );
});

test('every road of Sanbi has a width and a surface', () => {
  for (const w of waysOf(sanbi)) if (isRoad(w)) assert.ok(w.width && w.surface, w.id);
});

test("Sanbi's fountain is straight in front of the castle's door, in the middle of its roundabout", () => {
  const [east, south] = from(spot('sanbi-sanbi-fountain')),
    around = way('fountain-roundabout');
  assert.equal(east, 0, 'not off to a side');
  assert.ok(-south > half[1] && -south < half[1] + 20, `${-south - half[1]} metres from the wall`);
  const reach = around.points.map(from).map(([x, y]) => Math.hypot(x - east, y - south));
  assert.ok(Math.max(...reach) - Math.min(...reach) < 0.1, 'as far from it on every side');
  const [marker] = read<{ places: { id: string; x: number; y: number }[] }>('world/world-map.json').places.filter(
    (p) => p.id === 'sanbi-sanbi-fountain',
  );
  assert.deepEqual([marker.x, marker.y], spot('sanbi-sanbi-fountain'), 'the world map has it at the same spot');
});

test('a road goes around the castle right outside of its wall, and the others leave from it', () => {
  const ring = way('castle-ring'),
    line = ring.points.map(from);
  for (const p of wall) {
    const gap = toWay(p, ring) - ring.width! / 2;
    assert.ok(inside(p, line), 'the wall is inside of it');
    assert.ok(gap > 1 && gap < 2.5, `${gap} metres between the wall and the road`);
  }
  const starts = waysOf(sanbi).filter((w) => w.id.startsWith('castle-road-'));
  assert.equal(starts.length, 6);
  assert.deepEqual([...new Set(starts.map((w) => w.width))].sort(), [3, 6], 'some are bigger and some are smaller');
  const others = waysOf(sanbi).filter((w) => isRoad(w) && !starts.includes(w));
  for (const w of starts) {
    const [first, last] = [w.points[0], w.points.at(-1)!].map(from),
      start = way(w.id === 'castle-road-north' ? 'fountain-roundabout' : 'castle-ring');
    assert.ok(toWay(first, start) < 0.2, `${w.id} starts at the road around the castle`);
    assert.ok(Math.min(...others.map((o) => toWay(last, o))) < 0.2, `${w.id} leads on to another street`);
  }
  for (const w of waysOf(sanbi))
    for (const p of wall)
      assert.ok(w === ring || !isRoad(w) || toWay(p, w) > w.width! / 2, `${w.id} runs into the wall`);
});

test("Sanbi's street lamps stand in the middle of the wide roads, equally far apart, and never in the way of another", () => {
  const roads = waysOf(sanbi).filter(isRoad),
    lit = lampsOf(sanbi, wet);
  assert.deepEqual(
    lit.map((r) => r.way),
    roads.filter((w) => w.width === 6 && w.id !== 'fountain-roundabout').map((w) => w.id),
    'every wide road has them, and no narrow one',
  );
  for (const { way: id, at } of lit) {
    const spots = at.map(([x, y]) => from([x, y]));
    assert.ok(at.length > 2, id);
    for (const [i, p] of spots.entries()) {
      assert.ok(toWay(p, way(id)) < 0.05, `${id}: number ${i} is in the middle`);
      // 0.7 metres is half of the garden around a post.
      for (const o of roads) assert.ok(o.id === id || toWay(p, o) > o.width! / 2 + 0.7, `${id}: ${i} is on ${o.id}`);
    }
  }
  const east = lit.find((r) => r.way === 'castle-road-east')!.at.map(([x, y]) => from([x, y])),
    steps = east.slice(1).map((p, i) => Math.hypot(p[0] - east[i][0], p[1] - east[i][1]));
  assert.ok(Math.min(...steps) > 14 && Math.max(...steps) < 16, `${steps} metres`);
});

test('no street lamp of Sanbi stands in the sea, and the others stay where they are', () => {
  const all = lampsOf(sanbi, () => false),
    lit = lampsOf(sanbi, wet);
  for (const [n, { way: id, at }] of lit.entries())
    assert.deepEqual(
      at,
      all[n].at.filter(([x, y]) => !wet([x, y])),
      id,
    );
  const count = (id: string, of: typeof all) => of.find((r) => r.way === id)!.at.length;
  assert.ok(count('main-street-1', lit) < count('main-street-1', all), 'the street by the harbour runs over the water');
  const made = read<{ roads: unknown }>('models/made/street-lamps.json');
  assert.deepEqual(made.roads, lit, 'and the games get these');
});

test('a road that goes round has its lamps equally far apart all the way, and one without a scale has none', () => {
  const ring = {
      id: 'r',
      kind: 'ring-road',
      points: [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
      ],
      closed: true,
      width: 6,
      lamps: 5,
    },
    town = { ...sanbi, ways: [ring], frame: { ...sanbi.frame, metres_per_unit: 1 } } as Layout;
  const [{ at, model }] = lampsOf(town, () => false);
  assert.equal(model, 'street-lamp');
  assert.deepEqual(
    at.map(([x, y]) => [x, y]),
    [
      [0, 0],
      [5, 0],
      [10, 0],
      [10, 5],
      [10, 10],
      [5, 10],
      [0, 10],
      [0, 5],
    ],
  );
  assert.deepEqual(
    lampsOf({ ...town, frame: { space: 'world' } } as Layout, () => false),
    [],
  );
});
