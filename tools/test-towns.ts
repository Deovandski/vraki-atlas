// The Detailed View on the world map: where a place's picture goes, and which places have none. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Atlas, type Item, type Layout } from '../src/atlas/model.ts';
import { counted, fade, isPixel, standIn, townOf, type Kind } from '../src/atlas/towns.ts';
import { closest, crowded, gameUnit, openAt, seenAt, stepTo, type Lies } from '../src/atlas/zoom.ts';

const drafts = path.resolve(import.meta.dirname, '..', 'drafts', 'layouts'),
  read = (id: string) => JSON.parse(fs.readFileSync(path.join(drafts, `${id}.json`), 'utf8')) as Layout;
const places: Item[] = [
  { id: 'sanbi', name: 'Sanbi', kind: 'city', x: 2401, y: 1012 },
  { id: 'forway', name: 'Forway', kind: 'city', x: 1760, y: 820 },
  { id: 'lakeeye', name: 'Lakeeye', kind: 'village', x: 1300, y: 900 },
];
const atlas = new Atlas(
  { world: { places, unnamed: [], circles: [] }, layouts: ['sanbi', 'forway', 'lakeeye'].map(read) },
  'abc',
);
const near = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);

test("a city's picture lies on the city, at its size on the map", () => {
  for (const [id, x, y] of [
    ['forway', 1760, 820],
    ['sanbi', 2430, 975],
  ] as const) {
    const view = JSON.parse(fs.readFileSync(path.resolve(drafts, `../../views/${id}.json`), 'utf8')) as {
      frame: { from: [number, number]; scale: number };
    };
    const town = townOf(atlas, id, { ...view.frame, size: [640, 400] })!;
    near(town.at[0], x, 40);
    near(town.at[1], y, 40);
    near(town.size[0], 640 / view.frame.scale, 0.01);
  }
});
test('a layout measured on a city picture lands where that picture fits the map', () => {
  // Sanbi's own frame until 2026-12-26, when its streets were traced from the world map.
  const drawn = {
    ...read('sanbi'),
    frame: { space: 'picture', on_map: [0.07957, -0.03843, 2377.84, 0.02139, 0.10703, 880.92] },
  } as unknown as Layout;
  const town = townOf(new Atlas({ world: { places, unnamed: [], circles: [] }, layouts: [drawn] }, 'test'), 'sanbi', {
    from: [0, 0],
    scale: 1,
    size: [2400, 1266],
  })!;
  near(town.at[0], 2401, 100);
  near(town.at[1], 1012, 100);
  assert.ok(town.size[0] > 100 && town.size[0] < 400, String(town.size));
});
test("a village's picture is on its spot, large enough to see, and follows it", () => {
  const at = { from: [0, 0] as [number, number], scale: 1, size: [640, 400] as [number, number] },
    before = townOf(atlas, 'lakeeye', at)!;
  assert.deepEqual(before.at, [1300, 900]);
  assert.ok(before.size[0] > 20 && before.least > 20);
  atlas.commit('Move Lakeeye', { 'places/lakeeye': { ...places[2], x: 1310 } });
  assert.deepEqual(townOf(atlas, 'lakeeye', at)!.at, [1310, 900]);
});
test('a picture is solid in the middle and gone at its border', () => {
  assert.equal(fade(320, 200, 640, 400), 1);
  for (const [x, y] of [
    [0, 0],
    [639, 200],
    [320, 0],
    [0, 399],
  ])
    assert.ok(fade(x, y, 640, 400) < 0.01, `${x},${y}`);
});
test('the places without a picture of a kind are counted', () => {
  const sanbi = { file: '', from: [0, 0] as [number, number], scale: 1, size: [1, 1] as [number, number] };
  assert.deepEqual(counted(atlas, { oil: { sanbi } }, 'oil'), { have: ['sanbi'], of: 3 });
  assert.equal(counted(atlas, {}, 'pixel').have.length, 3);
});
test('a kind that goes over the pixel pictures shows those until it has its own', () => {
  const kinds: Kind[] = [
    { id: 'pixel', name: 'Drawn' },
    { id: 'by-hand', name: 'By hand', over: 'pixel' },
    { id: 'oil', name: 'Oil' },
  ];
  const picture = (file: string) => ({
      file,
      from: [0, 0] as [number, number],
      scale: 1,
      size: [1, 1] as [number, number],
    }),
    details = { pixel: { sanbi: picture('a'), forway: picture('b') }, 'by-hand': { sanbi: picture('c') } };
  const all = standIn(details, kinds);
  assert.deepEqual([all['by-hand'].sanbi.file, all['by-hand'].forway.file, all.pixel.sanbi.file], ['c', 'b', 'a']);
  assert.deepEqual(counted(atlas, all, 'by-hand'), { have: ['sanbi'], of: 3 });
  assert.deepEqual(standIn({ pixel: details.pixel }, kinds)['by-hand'].sanbi.stand, true);
  assert.deepEqual(
    ['pixel', 'by-hand', 'oil', 'none'].map((k) => isPixel(kinds, k)),
    [true, true, false, false],
  );
});

// ---- Dynamic: the zoom of The Lenders of Vraki
const city: Lies = { id: 'forway', spot: [1000, 500], at: [1005, 505], size: [160, 100] },
  village: Lies = { id: 'lakeeye', spot: [1300, 900], at: [1300, 900], size: [44, 27.5] };
const towns = [city, village],
  view: [number, number] = [800, 600];

test('the pins are alone from afar, then come the cities, then the villages, and a mountain opens last', () => {
  assert.deepEqual(
    [0.5, 1.1].map((k) => seenAt(false, k)),
    [0, 1],
  );
  assert.deepEqual(
    [1.1, 2].map((k) => seenAt(true, k)),
    [0, 1],
  );
  assert.deepEqual(
    [2.6, 3.8].map((k) => openAt(160, k)),
    [0, 1],
  );
});
test('a village beside another one is drawn smaller, but not too small', () => {
  assert.deepEqual(
    crowded(
      [0, 0],
      [
        [0, 0],
        [100, 0],
      ],
      [640, 400],
    ),
    [44, 27.5],
  );
  assert.deepEqual(
    crowded(
      [0, 0],
      [
        [0, 0],
        [20, 0],
      ],
      [640, 400],
    ),
    [32, 20],
  );
  assert.deepEqual(
    crowded(
      [0, 0],
      [
        [0, 0],
        [5, 0],
      ],
      [640, 400],
    ),
    [20, 12.5],
  );
});
test('the map goes closer where a town is on the screen', () => {
  assert.equal(closest(towns, [0, 0, 100, 100]), 1.6);
  assert.equal(closest(towns, [900, 400, 1100, 600]), 10.4);
  assert.ok(closest(towns, [1290, 890, 1310, 910]) > 30);
});
test('a step closer goes into the town that is near, and one further away halves the zoom', () => {
  assert.deepEqual(stepTo(towns, null, view, { at: [1000, 500], k: 0.4 }, true), { at: [1000, 500], k: 0.8 });
  const inside = stepTo(towns, null, view, { at: [1040, 520], k: 1.6 }, true);
  assert.deepEqual(inside.at, city.at);
  assert.ok(inside.k > 5 && inside.k <= 10.4, String(inside.k));
  assert.deepEqual(stepTo(towns, null, view, inside, true), { at: city.at, k: 10.4 });
  assert.deepEqual(stepTo(towns, null, view, { at: [3000, 500], k: 1.5 }, true), { at: [3000, 500], k: 1.6 });
  assert.deepEqual(stepTo(towns, null, view, { at: [1000, 500], k: 8 }, false), { at: [1000, 500], k: 4 });
});
test("the game's zoom is in its own units, larger on a large screen", () => {
  assert.equal(gameUnit(360, 640), 1);
  near(gameUnit(1920, 1080), 1.5, 1e-9);
  near(gameUnit(412, 915), 412 / 360, 1e-9);
});
