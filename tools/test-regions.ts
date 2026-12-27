// The regions of the world map (src/atlas/regions.ts) and what else the shared map learned with them: the names in another
// language, finding something, and what a reader's browser keeps. Run with `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Point } from '../src/atlas/model.ts';
import { join, livesIn } from '../src/atlas/regions.ts';
import { find, plain, type Found } from '../src/shared-map/find.ts';
import { hiddenNow, keep, kept } from '../src/shared-map/kept.ts';
import { kindKey, renamedRegions } from '../src/shared-map/names.ts';
import { regionsFor, type Sources } from '../src/shared-map/regions-data.ts';

const square = (x: number, y: number): Point[] => [
  [x, y],
  [x + 10, y],
  [x + 10, y + 10],
  [x, y + 10],
];

test('zones that share a border become one outline, and one that stands alone stays its own', () => {
  const one = join([[square(0, 0)], [square(10, 0)]]);
  assert.equal(one.length, 1);
  // The corners on the straight sides go with the border between the two.
  assert.deepEqual([...one[0]].map(String).sort(), ['0,0', '0,10', '20,0', '20,10']);
  assert.equal(join([[square(0, 0)], [square(50, 0)]]).length, 2);
  // A ring around a hole keeps the hole.
  const ring = [0, 10, 20].flatMap((x) => [0, 10, 20].filter((y) => x !== 10 || y !== 10).map((y) => [square(x, y)]));
  assert.deepEqual(
    join(ring).map((r) => r.length),
    [4, 4],
  );
});

const secret = 'A NOTE OF THE EDITOR',
  sources = {
    world: {
      size: [4000, 2000],
      economy: [{ id: 'south', name: 'South', color: '#111', about: secret }],
      danger: { places: { forway: { r: 80, note: secret } } },
      questions: [secret],
    },
    water: {
      size: [2000, 1000],
      _about: secret,
      bands: [{ n: 1, name: 'Most Hash', color: '#222' }],
      regions: [{ id: 'F1', name: 'Lake', color: '#333', band: 1, label: [100, 50], zones: ['a'], q: secret }],
    },
    habitats: {
      areas: [
        { id: 'wood', name: 'Wood', color: '', region: 'forests', tag: 'trees', zones: ['b'], how: secret },
        { id: 'coast', name: 'Coast', color: '', shapes: [square(0, 0)] },
      ],
      entries: [
        { name: 'Black Honey', group: 'Fauna', category: 'Insects', tags: ['trees'], main: ['coast'], asked: secret },
        { name: 'Ptaina', group: 'Fauna', category: 'Fish', tags: [], main: ['water:F1'], also: ['wood'] },
      ],
      questions: [secret],
    },
    zones: { zones: [{ id: 'a' }, { id: 'b', economy: ['south'], notes: secret }] },
  } as unknown as Sources;

test('the regions are picked field by field, so nothing else of the files gets through', () => {
  const all = regionsFor(sources);
  assert.doesNotMatch(JSON.stringify(all), new RegExp(secret));
  // The waters were measured on a map half the size.
  assert.deepEqual(all.water[0].label, [200, 100]);
  assert.deepEqual(all.economy[0].zones, ['b']);
  assert.deepEqual([all.lands.length, all.areas.length], [1, 1]);
  assert.deepEqual(
    all.creatures.map((c) => c.id),
    ['black-honey', 'ptaina'],
  );
});

test('a region says who is at home there and who is found there too', () => {
  const all = regionsFor(sources),
    names = (r: Parameters<typeof livesIn>[1]) => {
      const { main, also } = livesIn(all, r);
      return [main.map((c) => c.name), also.map((c) => c.name)];
    };
  assert.deepEqual(names(all.water[0]), [['Ptaina'], []]);
  assert.deepEqual(names(all.lands[0]), [['Black Honey'], ['Ptaina']]);
});

test('names in another language leave the loaded ones alone, because two maps on a page share them', () => {
  const all = regionsFor(sources),
    own = renamedRegions(all, { 'water/F1': 'See', [kindKey('Insects')]: 'Insekten' });
  assert.equal(own.water[0].name, 'See');
  assert.equal(own.creatures[0].category, 'Insekten');
  assert.deepEqual([all.water[0].name, all.creatures[0].category], ['Lake', 'Insects']);
});

test('finding: the whole name first, then how it starts, then a word in it', () => {
  const all: Found[] = ['Old Sanbi', 'Sanbi East', 'Mosanbi', 'Sanbi', 'Café'].map((name) => ({
    key: name,
    name,
    what: '',
  }));
  assert.deepEqual(
    find(all, ' sanbi').map((f) => f.name),
    ['Sanbi', 'Sanbi East', 'Old Sanbi', 'Mosanbi'],
  );
  assert.equal(find(all, 'cafe')[0].name, 'Café');
  assert.deepEqual(find(all, ' '), []);
  assert.equal(find(all, 'sanbi', 2).length, 2);
  // In other scripts a mark is a letter.
  assert.notEqual(plain('が'), plain('か'));
});

test('a browser keeps the layers under the name the page gives, and nothing without one', () => {
  const store = new Map<string, string>(),
    asked = (): Storage =>
      ({ getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) }) as never;
  keep(undefined, { layers: { roads: true } }, asked);
  assert.equal(store.size, 0);
  keep('mine', { layers: { roads: true, cities: false }, land: 'swamps' }, asked);
  const was = kept('mine', asked);
  assert.deepEqual(was, { layers: { roads: true, cities: false }, land: 'swamps' });
  assert.deepEqual([...hiddenNow(new Set(['roads', 'zones']), was)].sort(), ['cities', 'zones']);
  // What an older map left under the same name, and a browser that keeps nothing.
  store.set('mine', '{"hide":["roads"]}');
  assert.equal(kept('mine', asked), null);
  store.set('mine', '{');
  assert.equal(kept('mine', asked), null);
  assert.equal(
    kept('mine', () => {
      throw new Error('no');
    }),
    null,
  );
  assert.deepEqual([...hiddenNow(new Set(['zones']), null)], ['zones']);
});
