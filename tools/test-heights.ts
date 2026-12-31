// How high the levels of a town are (npm test): every level has a height with its source, the view hands it over, and the
// numbers fit what the World Lore says.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { badHeights, levelsOf } from '../src/atlas/heights.ts';
import type { Layout } from '../src/atlas/model.ts';
import type { ViewData } from '../src/atlas/pixel/view.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')) as T;
const layout = (id: string) => read<Layout>(`drafts/layouts/${id}.json`),
  view = (id: string) => read<ViewData>(`views/${id}.json`);
const high = (id: string, level: string) => levelsOf(layout(id)).find((l) => l.id === level)!.height!;

test('every level of a town says how high it is, and why', () => {
  const files = fs.readdirSync(path.join(ROOT, 'drafts/layouts')).filter((f) => f.endsWith('.json'));
  assert.deepEqual(
    files.flatMap((f) => badHeights(layout(f.slice(0, -5)))),
    [],
  );
});

test('what is wrong with a height is said in words', () => {
  const town = layout('waterfall') as Layout & { districts: Record<string, unknown>[] };
  const [upper, lower] = town.districts.filter((d) => d.kind === 'level');
  delete upper.height;
  Object.assign(lower, { height: -3, height_basis: 'sure', height_source: '' });
  assert.equal(badHeights(town).length, 4);
});

test("Waterfall's halves are as far apart as the steps between them", () => {
  assert.equal(high('waterfall', 'level-1') - high('waterfall', 'level-2'), Math.round(10764 * 0.2));
});

test("Gandew's terraces go up one after the other, and the last is below the top of the mountain", () => {
  const [low, mid, top] = ['level-1', 'level-2', 'level-3'].map((l) => high('gandew', l));
  assert.ok(low < mid && mid < top && top < 6000);
});

test('a view has the levels of its town, and says on which one each place stands', () => {
  for (const id of ['gandew', 'waterfall']) {
    const { levels = [], points, size } = view(id);
    assert.deepEqual(
      levels.map((l) => [l.id, l.height]),
      levelsOf(layout(id)).map((l) => [l.id, l.height]),
    );
    for (const l of levels)
      assert.ok(
        l.area.every(([x, y]) => x >= 0 && y >= 0 && x <= size[0] && y <= size[1]),
        `${id}/${l.id} is in its picture`,
      );
    for (const p of points) assert.ok(!p.level || levels.some((l) => l.id === p.level), `${id}/${p.id}`);
  }
  const on = (id: string, point: string) => view(id).points.find((p) => p.id === point)!.level;
  assert.equal(on('waterfall', 'waterfall-upper-docks'), 'level-1');
  assert.equal(on('waterfall', 'waterfall-lower-docks'), 'level-2');
  assert.equal(on('waterfall', 'waterfall-halfway-inn'), undefined, 'the Halfway Inn is on neither');
  assert.equal(on('gandew', 'gandew-grand-hall'), 'level-3');
  assert.equal(view('sanbi').levels, undefined);
});
