// The map for other websites (src/shared-map/): what it is given, and what a page can ask of it. Run with `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MONTHS, dateOf } from '../src/atlas/clock.ts';
import { GROUPS } from '../src/atlas/layer-groups.ts';
import { LAYERS } from '../src/atlas/layers.ts';
import type { Layout } from '../src/atlas/model.ts';
import type { Data } from '../src/scripts/atlas/draw-danger.ts';
import { dangerFor, factionsOf, mapOf, slim } from '../src/shared-map/data.ts';
import { LAYER_IDS, dayFrom, hiddenOf, readOptions } from '../src/shared-map/options.ts';
import { WORDS, speak } from '../src/shared-map/words.ts';

const { factions, villages } = factionsOf([
  {
    id: 'reds',
    name: 'Reds',
    color: '#f00',
    where: 'The south',
    areas: [
      { id: 'a', zones: ['south', 'west'], reach: ['north'] },
      { id: 'b', reach: ['south'], town: 'forway', opacity: 0.3 },
      { id: 'c', village: 'totame', r: 52, hatched: true },
    ],
  },
  { id: 'old', name: 'Old ones', color: '#888', gone: true, areas: [{ id: 'd', zones: ['south', 'east'] }] },
]);

test('the factions are the official map’s, in the novels’ year alone', () => {
  assert.deepEqual(
    factions.holds.map((h) => [h.id, h.years, h.once]),
    [
      ['reds@south', [[1039, 2]], undefined],
      ['reds@west', [[1039, 2]], undefined],
      ['reds@north', [[1039, 1]], undefined],
      ['reds@place:forway', [[1039, 1]], undefined],
      ['reds@place:totame', [[1039, 1]], true],
      ['old@south', [[1039, 1]], true],
      ['old@east', [[1039, 1]], true],
    ],
  );
  assert.deepEqual(factions.events, []);
  assert.deepEqual(villages, { totame: { r: 52 } });
});

const layout = {
  format: 1,
  id: 'forway',
  name: 'Forway',
  kind: 'city',
  status: 'draft',
  frame: { space: 'world', bounds: [0, 0, 1, 1] },
  notes: 'Ask Deovandski',
  buildings: [{ id: 'b' }],
  gates: [{ id: 'g', at: [0, 0] }],
  districts: [
    { id: 'named', kind: 'district', name: 'Upper city', basis: 'ruled', points: [] },
    { id: 'waiting', kind: 'district', name: 'Harbour', basis: 'proposed', points: [] },
    { id: 'market', kind: 'market', name: 'Market', basis: 'stated', points: [] },
  ],
} as unknown as Layout;

test('a layout goes without its streets and notes, and with the districts that were approved', () => {
  const it = slim(layout) as unknown as Record<string, unknown>;
  assert.deepEqual(Object.keys(it).sort(), ['districts', 'frame', 'gates', 'id', 'name']);
  assert.deepEqual(
    (it.districts as { id: string }[]).map((d) => d.id),
    ['named'],
  );
});

test('nothing of the drafts reaches another website', () => {
  const secret = 'A NOTE OF THE EDITOR';
  const data = mapOf({
    official: {
      repo: 'r',
      commit: 'c',
      pictures: { plain: { file: 'p.webp', size: [1, 1] }, metadata: { file: secret, size: [1, 1] } },
      sketch: { size: [1, 1], tile: 1 },
    },
    world: {
      places: [],
      unnamed: [],
      circles: [],
      routes: [],
      lanes: [],
      looks: {},
      scale: { km_per_px: 1 },
      pictures: { plain: 'plain' },
      size: [1, 1],
      questions: [secret],
    } as never,
    travel: { _about: secret, guild_rides: [secret] } as never,
    drafts: {
      zones: { zones: [] },
      layouts: [layout],
      details: { pixel: {}, 'oil-painting': { x: secret } } as never,
      kinds: [
        { id: 'pixel', name: 'Pixel' },
        { id: 'oil-painting', name: secret },
      ],
      whole: { 'pixel-illustrators': { x: secret } },
      unplaced: [{ id: 'x', name: secret }],
      bandits: [{ id: 'x', source: secret }],
      backers: [{ id: 'x', name: secret }],
      second: { sides: [secret] } as never,
      factions: { factions: [{ id: 'x', about: secret }], holds: [], events: [], bases: [], world: [] },
    },
    factions,
  });
  assert.doesNotMatch(JSON.stringify(data), new RegExp(`${secret}|Ask Deovandski`));
  assert.deepEqual(Object.keys(data.official.pictures), ['plain']);
});

test('the danger has the levels of 1039 and no way to work out another year', () => {
  const spot = { zone: 'z', table: 't', lands: ['l'], towns: [], bandits: 2, nature: 1, hash: 4 },
    data = dangerFor({
      danger: { format: 1, status: 'draft', types: [], brings: [{ id: 'reds' }], set: [{ id: 'z' }] },
      encounters: { events: ['secret'] },
      ground: {
        spots: { 7: { ...spot, on: { reds: 1 }, ends: {}, roads: [] } },
        towns: {},
        lands: {},
        lives: {},
        differ: ['x'],
      },
    } as unknown as Data);
  assert.deepEqual([data.danger.brings, data.danger.set, data.encounters, data.ground.differ], [[], [], {}, []]);
  assert.equal(data.ground.spots[7].hash, 4);
  assert.deepEqual(data.ground.spots[7].on, {});
});

test('a page says on the element what it wants', () => {
  const o = readOptions({ on: 'cities, roads', day: '20 3 1039', clock: '', caption: 'off', danger: 'fire' });
  assert.deepEqual(o.on, ['cities', 'roads']);
  assert.deepEqual([o.clock, o.caption, o.danger, o.offer], [true, false, undefined, undefined]);
  const off = hiddenOf(o);
  assert.ok(!off.has('cities') && !off.has('roads') && off.has('villages') && off.has('towns'));
  // Left out: what the Atlas has on, but nothing that moves.
  const usual = hiddenOf({});
  assert.ok(!usual.has('cities') && !usual.has('towns') && usual.has('roads') && usual.has('wingas'));
  const said: string[] = [];
  hiddenOf({ on: ['citys'] }, (words) => said.push(words));
  assert.match(said[0], /no layer called citys/);
});

test('the day is a day of the calendar', () => {
  const { month, date, year } = dateOf(dayFrom([20, 3, 1039])!);
  assert.deepEqual([date, month, year], [20, 2, 1039]);
  assert.equal(dayFrom(undefined), undefined);
  assert.throws(() => dayFrom([MONTHS[0].days + 1, 1, 1039]));
  assert.throws(() => dayFrom([1, 5, 1039]));
});

test('every layer that another website can have has its words, and the Atlas’s own layers are left out', () => {
  for (const id of LAYER_IDS) assert.ok(`layer-${id}` in WORDS, id);
  for (const { id } of GROUPS) assert.ok(`layers-${id}` in WORDS, id);
  for (const { id, own } of LAYERS) assert.equal(LAYER_IDS.includes(id), !own, id);
  const t = speak({ zone: 'Zona: {zone}' });
  assert.equal(t('zone', { zone: 'Hifuna' }), 'Zona: Hifuna');
  assert.equal(t('layers'), 'Layers');
});
