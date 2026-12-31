// The danger levels by year and the encounters on the roads, without a screen. Run with `npm test`. A small made-up map stands
// in for the official one; `npm run danger` checks the real files against the real map.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { applyFile, oneLine } from '../src/atlas/apply.ts';
import { Atlas, type Item, type Point, type Sources } from '../src/atlas/model.ts';
import { changeRows } from '../src/atlas/words.ts';
import {
  banditsAt,
  banditsOn,
  basisOf,
  factionsOn,
  setBandits,
  stepsOf,
  twice,
  type DangerFile,
} from '../src/danger/danger.ts';
import { again, oddsOn, weightOf, type Encounters, type Here } from '../src/danger/encounters.ts';
import { groundOf, type LoreMap, type LoreZone } from '../src/danger/ground.ts';

const read = <T>(file: string): T => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')) as T;
const danger = read<DangerFile>('danger/danger.json'),
  encounters = read<Encounters>('danger/encounters.json');

const box = (x0: number, y0: number, x1: number, y1: number): Point[][] => [
  [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ],
];
const zones: LoreZone[] = [
  { id: 'west', kind: 'open', hash: 4, nature: 1, bandits: 3, table: 'plains', shapes: box(0, 0, 500, 500) },
  { id: 'east', kind: 'forest', hash: 2, nature: 2, bandits: 1, table: 'freeish', shapes: box(500, 0, 1000, 500) },
  { id: 'lake', kind: 'fresh', hash: 4, nature: 1, bandits: 1, table: 'sea', shapes: box(0, 500, 1000, 1000) },
];
const world: LoreMap = {
  size: [1000, 1000],
  places: [
    { id: 'town', x: 100, y: 100 },
    { id: 'camp', x: 900, y: 100 },
  ],
  circles: [
    { id: 1, x: 120, y: 100, look: 'grey' },
    { id: 2, x: 300, y: 100, look: 'grey' },
    { id: 3, x: 490, y: 100, look: 'grey' },
    { id: 4, x: 700, y: 100, look: 'grey' },
    { id: 5, x: 300, y: 490, look: 'teal' },
  ],
  routes: [{ from: 'town', to: 'camp', ids: [1, 2, 3, 4] }],
  factions: [
    { id: 'blue-wozens', areas: [{ zones: ['west'], reach: ['east'] }] },
    { id: 'old', gone: true, areas: [{ zones: ['west'] }] },
  ],
  danger: { places: { town: { r: 50, bandits: 2, nature: 1 } }, circles: { 2: { bandits: 2 } } },
};
const hold = (faction: string, ground: string, years: Point[]) => ({
  id: `${faction}@${ground}`,
  faction,
  ground,
  years,
  written: [],
  ruled: [],
});
const holds = [
  hold('blue-wozens', 'west', [
    [900, 0],
    [950, 2],
    [1100, 2],
    [1150, 0],
  ]),
  hold('beer-balls', 'west', [
    [700, 0],
    [710, 1],
    [800, 1],
    [810, 0],
  ]),
  hold('hidden', 'east', [
    [1000, 1],
    [1200, 1],
  ]),
];
const faction = (id: string) => ({ id, name: id, color: '#fff', new: false, ruling: 'approved', about: '' });
const atlasOf = (set: Item[] = []) =>
  new Atlas({
    world: { places: world.places, unnamed: [], circles: world.circles } as unknown as Sources['world'],
    zones: { zones: zones as unknown as Item[] },
    factions: {
      factions: ['blue-wozens', 'beer-balls', 'hidden'].map(faction),
      holds,
      events: [],
      bases: [],
    } as unknown as Sources['factions'],
    bandits: set,
  });
const habitats = {
  areas: [
    { id: 'woods', name: 'Woods', zones: ['east'] },
    { id: 'open', name: 'Open', zones: ['west'] },
  ],
  entries: [{ name: 'Wozen', main: ['woods', 'water:S1'], also: ['open'] }],
};
const ground = groundOf(
  world,
  zones,
  habitats,
  25,
  holds.map((h) => ({ faction: h.faction, ground: h.ground, in1039: h.faction !== 'beer-balls' })),
);

test('a road circle knows its ground', () => {
  const s = ground.spots;
  assert.deepEqual(
    [1, 3, 4, 5].map((n) => s[n].zone),
    ['west', 'west', 'east', 'lake'],
    'a boat circle by the shore is on the water',
  );
  assert.deepEqual(
    [s[2].lands, s[3].lands, s[4].lands],
    [['open'], ['open', 'woods'], ['woods']],
    'a land that is near counts too',
  );
  assert.deepEqual([s[1].towns, s[2].towns], [['town'], []]);
  assert.deepEqual([s[1].bandits, s[2].bandits], [3, 2], 'its own level wins over its zone’s');
  assert.deepEqual([s[2].on, s[4].on], [{ 'blue-wozens': 1 }, { 'blue-wozens': 0 }], 'one that is gone isn’t there');
  assert.deepEqual(s[2].ends, { town: 2, camp: 3 });
  assert.deepEqual([ground.differ, ground.lives.Wozen.main], [['hidden@east'], ['woods']]);
});
test('bandits follow the factions through the years, and 1039 is the official map', () => {
  const atlas = atlasOf(),
    at = (y: number) => banditsAt(atlas, danger, ground, 'west', y);
  assert.deepEqual(stepsOf(at, 680, 1390), [
    [680, 1],
    [703, 2],
    [808, 1],
    [907, 3],
    [1144, 1],
  ]);
  assert.equal(at(1039), 3);
  assert.deepEqual(
    [680, 750, 1039].map((y) => banditsOn(atlas, danger, ground, ground.spots[2], y)),
    [1, 1, 2],
    'a circle goes up and down with its zone',
  );
  assert.equal(banditsAt(atlas, danger, ground, 'place:town', 700), 2, 'nobody explains it, so it stays');
});
test('a level can be set by hand, saved and made official', () => {
  const atlas = atlasOf(),
    ids = () => stepsOf((y) => banditsAt(atlas, danger, ground, 'west', y), 680, 1390);
  assert.deepEqual(setBandits(atlas, 'west', 900, 0, 'x'), {}, 'nothing to go back from');
  atlas.commit('set', setBandits(atlas, 'west', 850, 2, 'Deovandski'));
  atlas.commit('back', setBandits(atlas, 'west', 880, 0, 'Deovandski'));
  assert.deepEqual(ids(), [
    [680, 1],
    [703, 2],
    [808, 1],
    [850, 2],
    [880, 1],
    [907, 3],
    [1144, 1],
  ]);
  assert.match(changeRows(atlas)[0].words, /^Bandits in west: Watch out from 850, worked out from 880$/);
  const file = fs.readFileSync(new URL('../danger/danger.json', import.meta.url), 'utf8');
  let text = file;
  const done = applyFile(atlas.toFile(), {
    read: () => text,
    write: (_, t) => {
      text = t!;
    },
  });
  assert.deepEqual(done.asks, [], '1039 is worked out, so the official map stays');
  assert.equal(
    oneLine((JSON.parse(text) as DangerFile).set),
    '[{"id": "west", "years": [[850, 2], [880, 0]], "basis": "ruled", "source": "Deovandski"}]',
  );
  atlas.commit('take out', setBandits(atlas, 'west', 850, null, 'Deovandski'));
  assert.deepEqual(changeRows(atlas), [], 'the step that went back means nothing any more');
  atlas.commit('for good', setBandits(atlas, 'west', 850, 1, 'Deovandski'));
  assert.equal(
    applyFile(atlas.toFile(), { read: () => file, write: () => {} }).asks.length,
    1,
    'this changes 1039, so the official map has to say so',
  );
});
test('a faction is on the roads only in its years', () => {
  const atlas = atlasOf(),
    on = (n: number, y: number) =>
      Object.fromEntries([...factionsOn(atlas, ground, ground.spots[n], y)].map(([f, { reaches }]) => [f, reaches]));
  assert.deepEqual([on(2, 750), on(2, 1039), on(2, 1200)], [{ 'beer-balls': false }, { 'blue-wozens': false }, {}]);
  assert.deepEqual(
    [on(4, 1039), on(4, 1140)],
    [{ 'blue-wozens': true }, {}],
    'where only the official map has them, they go when most of their ground is gone',
  );
  assert.deepEqual(on(4, 1100), { 'blue-wozens': true }, 'a hold the official map doesn’t have makes no encounters');
});

const here = (over: Partial<Here> = {}): Here => ({
  table: 'plains',
  lands: ['open'],
  ends: { town: 1 },
  roads: [['town', 'camp']],
  levels: { bandits: 3, nature: 1, hash: 4 },
  factions: new Map(),
  ...over,
});
const event = (id: string) => encounters.events.find((e) => e.id === id)!;
test('the odds of a circle add up', () => {
  const o = oddsOn(encounters, ground.lives, 'summer', here()),
    sum = Object.values(o.events).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - o.encounter) < 1e-12 && Math.abs(o.encounter + o.sign + o.legend + o.find - o.any) < 1e-12);
  assert.ok(Math.abs(o.encounter - (0.1 * 1.2 * (1.4 + 0.85 + 0.85)) / 3) < 1e-12);
  const none = oddsOn({ ...encounters, events: [] }, ground.lives, 'summer', here());
  assert.ok(
    none.encounter === 0 && Math.abs(none.sign - o.encounter - o.sign) < 1e-12,
    'with nobody to meet there are more signs',
  );
});
test('an event happens only where it belongs', () => {
  const w = (id: string, over?: Partial<Here>, season = 'fall') =>
    weightOf(encounters, ground.lives, event(id), season, here(over));
  assert.equal(w('blue_wozens'), 0);
  assert.equal(
    w('blue_wozens', { factions: new Map([['blue-wozens', { reaches: false }]]) }),
    2,
    'bandits are twice as likely at level 3',
  );
  assert.equal(w('blue_wozens', { factions: new Map([['blue-wozens', { reaches: true }]]) }), 0.7);
  assert.deepEqual(
    [
      w('wozen_pack', { lands: ['woods'] }),
      w('wozen_pack'),
      w('wozen_pack', { lands: [] }),
      w('wozen_pack', { lands: ['woods'], table: 'sea' }),
    ],
    [0.6, 0.6 * 0.35, 0, 0],
  );
  assert.equal(w('wozen_pack', { lands: ['woods'] }, 'spring'), 1.2);
  assert.equal(w('hash_egua', { lands: ['open'] }), 0, 'a Hash creature needs band 1 or 2');
});
test('somebody rare gets rarer with every meeting', () => {
  const feet = event('perderhora');
  assert.equal(feet.one_in, 10);
  assert.deepEqual(
    [0, 1, 2].map((met) => Math.round(1 / again(feet, 0.1, met))),
    [10, 20, 30],
  );
  assert.equal(again(event('merchants_camp'), 0.1, 2), 0.1, 'nobody else does');
});
test('the files say whose word each line is, and use an id once', () => {
  const { chances, seasons, types, ground: numbers, events, finds, limits, kinds, free } = encounters;
  assert.deepEqual(
    [
      ...basisOf([
        ...chances,
        ...seasons,
        ...types,
        ...numbers,
        ...events,
        ...finds,
        ...limits,
        ...danger.types,
        ...danger.brings,
        ...danger.set,
      ]),
      ...twice(chances, seasons, types, numbers, events, finds, limits, kinds, free, danger.brings, danger.set),
    ],
    [],
  );
  assert.deepEqual(
    basisOf([
      { id: 'a', basis: 'ruled', source: '' },
      { id: 'b', basis: 'proposed', source: 'x' },
      { id: 'c', basis: 'maybe', source: '' },
    ]).length,
    3,
  );
  assert.deepEqual(
    danger.types.map((t) => [t.id, t.changes]),
    [
      ['bandits', true],
      ['nature', false],
      ['hash', false],
    ],
  );
});
