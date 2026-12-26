// The districts of the kingdoms and of Forway (src/atlas/districts.ts). Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { borderProblems, districtAt, heart, inside, isDistrict, type District } from '../src/atlas/districts.ts';
import { reshapeZones, type Item, type Layout, type Point } from '../src/atlas/model.ts';

const layouts = fs
  .readdirSync('drafts/layouts')
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(`drafts/layouts/${f}`, 'utf8')) as Layout);
const of = (l: Layout): District[] => ((l.districts ?? []) as District[]).filter((d) => d.kind === 'district');
const town = (id: string): Layout => layouts.find((l) => l.id === id)!;
const area = (name: string, points: Point[]): District => ({ id: name, kind: 'district', name, points, closed: true });
const where = (id: string, place: string): string | undefined => {
  const spot = (town(id).places as Item[]).find((p) => String(p.id).endsWith(`-${place}`));
  assert.ok(spot, `${id} has no ${place}`);
  return districtAt(of(town(id)), spot.at as Point)?.name;
};

test('districts share every corner of their borders, in every town', () => {
  for (const l of layouts) assert.deepEqual(borderProblems(of(l)), [], String(l.id));
});

test('an overlap, a crossing and a corner its neighbour lacks are found', () => {
  const west = area('West', [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
    ]),
    lacks = area('East', [
      [10, 0],
      [20, 0],
      [20, 10],
      [10, 10],
      [10, 5],
    ]),
    over = area('Over', [
      [5, 5],
      [15, 5],
      [15, 8],
      [5, 8],
    ]);
  assert.equal(borderProblems([west, { ...lacks, points: lacks.points.slice(0, 4) }]).length, 0);
  assert.match(borderProblems([west, lacks]).join(), /has a corner at 10, 5 that West lacks/);
  assert.match(borderProblems([west, over]).join(), /cross near.*reaches into West/);
});

test('Sanbi has the five districts Deovandski named, and the lore’s places are in the right ones', () => {
  assert.deepEqual(
    of(town('sanbi'))
      .map((d) => d.name)
      .sort(),
    ['Sanbi Central', 'Sanbi East', 'Sanbi SouthEast', 'Sanbi SouthWest', 'Sanbi West'],
  );
  assert.equal(where('sanbi', 'castle'), 'Sanbi Central');
  assert.equal(where('sanbi', 'fish-gut-triage'), 'Sanbi East');
  assert.equal(where('forway', 'the-wood-people-picker'), 'Forway South');
  assert.equal(where('forway', 'forway-castle'), 'Forway Central');
  assert.equal(where('tolerideme', 'the-alcohol-district'), 'Alcohol District');
  for (const v of ['farplace', 'treetop', 'carbeyland']) assert.equal(where('freeish', v), 'Freeish West');
  for (const v of ['crossroads', 'carbeyland-2', 'lishies-eater']) assert.equal(where('freeish', v), 'Freeish East');
  for (const v of ['the-mill', 'big-gyut', 'endland']) assert.equal(where('freeish', v), 'Freeish Central');
  assert.equal(where('freeish', 'governor-state'), 'Governor State');
});

test('moving a shared corner moves it in every district that has it', () => {
  const all = of(town('sanbi')).map((d): [string, Item] => [`layout:sanbi/districts/${d.id}`, d]);
  assert.ok(isDistrict(...all[0]));
  const crossing: Point = [2468, 981.6],
    moved = Object.values(reshapeZones(all, { point: crossing, to: [2468, 983] })!) as District[];
  assert.equal(moved.length, 3);
  for (const d of moved) assert.ok(d.points.some((p) => p[0] === 2468 && p[1] === 983) && !d.shapes);
});

test('a name stands on its own ground', () => {
  for (const l of layouts) for (const d of of(l)) assert.ok(inside(heart(d.points), d.points), d.id);
});
