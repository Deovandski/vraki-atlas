// Nothing stands in the water, unless it says what it stands on. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { drowned, OVER_WATER } from '../src/atlas/dry.ts';
import type { Layout } from '../src/atlas/model.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = <T>(...file: string[]): T => JSON.parse(fs.readFileSync(path.join(ROOT, ...file), 'utf8')) as T;
const layouts = fs
  .readdirSync(path.join(ROOT, 'drafts', 'layouts'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => read<Layout>('drafts', 'layouts', f));

test('every place stands on land, or says what it stands on over the water', () => {
  const scenery = new Scenery(read('drafts', 'scenery.json'));
  for (const l of layouts)
    for (const { id, far } of drowned(l, scenery))
      assert.fail(
        `${l.id}: ${id} is in the water, ${far} from land. Move it, or give it "over_water" when it belongs there (drafts/layouts/README.md).`,
      );
});

test('what a place stands on over the water is a word that the games know', () => {
  for (const l of layouts)
    for (const p of l.places as { id: string; over_water?: string }[])
      if (p.over_water !== undefined)
        assert.ok((OVER_WATER as readonly string[]).includes(p.over_water), `${l.id}: ${p.id}`);
});

test('a place in a lake is noticed, and one on an island, on posts or on the shore is not', () => {
  const square = (x: number, y: number, r: number) => [
    [x - r, y - r],
    [x + r, y - r],
    [x + r, y + r],
    [x - r, y + r],
  ];
  const lake = {
    id: 'made-up',
    frame: { space: 'world', view: 'top' },
    ground: [
      { id: 'water-1', kind: 'water', closed: true, points: square(50, 50, 30) },
      { id: 'island-1', kind: 'island', closed: true, points: square(60, 60, 4) },
    ],
    places: [
      { id: 'in-it', kind: 'landmark', at: [40, 50] },
      { id: 'on-the-island', kind: 'landmark', at: [60, 60] },
      { id: 'on-posts', kind: 'landmark', at: [50, 40], over_water: 'posts' },
      { id: 'dock-1', kind: 'dock', at: [30, 50] },
      { id: 'at-the-edge', kind: 'landmark', at: [21, 50] },
      { id: 'on-land', kind: 'landmark', at: [10, 10] },
    ],
  } as unknown as Layout;
  assert.deepEqual(
    drowned(lake).map((d) => d.id),
    ['in-it'],
  );
});

test('an inn is an inn, whatever it is named after', () => {
  const view = read<{ points: { id: string; tall: number }[] }>('views', 'flatland.json'),
    tall = (id: string) => view.points.find((p) => p.id === id)!.tall;
  assert.equal(tall('flatland-geyser-side-hostel'), tall('flatland-boiling-ramen-inn'));
  assert.notEqual(tall('flatland-geyser-side-hostel'), tall('flatland-skin-peeler-geyser'));
});
