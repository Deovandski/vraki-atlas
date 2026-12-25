// The Detailed View on the world map: where a place's picture goes, and which places have none. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Atlas, type Item, type Layout } from '../src/atlas/model.ts';
import { counted, fade, townOf } from '../src/atlas/towns.ts';

const drafts = path.resolve(import.meta.dirname, '..', 'drafts', 'layouts'), read = (id: string) => JSON.parse(fs.readFileSync(path.join(drafts, `${id}.json`), 'utf8')) as Layout;
const places: Item[] = [{ id: 'sanbi', name: 'Sanbi', kind: 'city', x: 2401, y: 1012 }, { id: 'forway', name: 'Forway', kind: 'city', x: 1760, y: 820 }, { id: 'lakeeye', name: 'Lakeeye', kind: 'village', x: 1300, y: 900 }];
const atlas = new Atlas({ world: { places, unnamed: [], circles: [] }, layouts: ['sanbi', 'forway', 'lakeeye'].map(read) }, 'abc');
const near = (a: number, b: number, by: number) => assert.ok(Math.abs(a - b) <= by, `${a} is not within ${by} of ${b}`);

test('a city\'s picture lies on the city, at its size on the map', () => {
  const view = JSON.parse(fs.readFileSync(path.resolve(drafts, '../../views/forway.json'), 'utf8')) as { frame: { from: [number, number]; scale: number } };
  const town = townOf(atlas, 'forway', { ...view.frame, size: [640, 400] })!;
  near(town.at[0], 1760, 40); near(town.at[1], 820, 40);
  near(town.size[0], 640 / view.frame.scale, 0.01);
});
test('Sanbi\'s picture, measured on its own city map, lands on Sanbi', () => {
  const town = townOf(atlas, 'sanbi', { from: [0, 0], scale: 1, size: [2400, 1266] })!;
  near(town.at[0], 2401, 100); near(town.at[1], 1012, 100);
  assert.ok(town.size[0] > 100 && town.size[0] < 400, String(town.size));
});
test('a village\'s picture is on its spot, large enough to see, and follows it', () => {
  const at = { from: [0, 0] as [number, number], scale: 1, size: [640, 400] as [number, number] }, before = townOf(atlas, 'lakeeye', at)!;
  assert.deepEqual(before.at, [1300, 900]);
  assert.ok(before.size[0] > 20 && before.least > 20);
  atlas.commit('Move Lakeeye', { 'places/lakeeye': { ...places[2], x: 1310 } });
  assert.deepEqual(townOf(atlas, 'lakeeye', at)!.at, [1310, 900]);
});
test('a picture is solid in the middle and gone at its border', () => {
  assert.equal(fade(320, 200, 640, 400), 1);
  for (const [x, y] of [[0, 0], [639, 200], [320, 0], [0, 399]]) assert.ok(fade(x, y, 640, 400) < 0.01, `${x},${y}`);
});
test('the places without a picture of a kind are counted', () => {
  const sanbi = { file: '', from: [0, 0] as [number, number], scale: 1, size: [1, 1] as [number, number] };
  assert.deepEqual(counted(atlas, { minimal: { sanbi } }, 'minimal'), { have: ['sanbi'], of: 3 });
  assert.equal(counted(atlas, {}, 'pixel').have.length, 3);
});
