// Tests of the editor's data code (npm test): changes, undo, the saved file, and writing it into the real files.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as act from '../src/atlas/actions.ts';
import {
  BACKERS,
  FACTIONS,
  UNPLACED,
  WORLD,
  ZONES,
  applyFile,
  layoutFile,
  setLine,
  type Files,
} from '../src/atlas/apply.ts';
import * as bk from '../src/atlas/backers.ts';
import * as fac from '../src/atlas/factions.ts';
import {
  Atlas,
  checkFile,
  pictureToWorld,
  reshapeZones,
  type Item,
  type Layout,
  type Point,
  type Sources,
} from '../src/atlas/model.ts';
import { drawnBy } from '../src/atlas/credits.ts';
import { guildRides, kingdomRoute, noSharedBoat, privateOnly, tiesUpAt, tripCost } from '../src/atlas/travel.ts';
import { changeRows } from '../src/atlas/words.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const layout = (id: string, frame: Layout['frame'], more = {}): Layout => ({
  format: 1,
  id,
  name: null,
  kind: 'city',
  status: 'draft',
  frame,
  ground: [],
  ways: [],
  walls: [],
  districts: [],
  buildings: [],
  places: [],
  exits: [],
  people: [],
  notes: [],
  ...more,
});
const sources = (): Sources => ({
  world: {
    places: [
      { id: 'sanbi', name: 'Sanbi', kind: 'city', x: 100, y: 100 },
      { id: 'forway', name: 'Forway', kind: 'city', x: 300, y: 100, pop: 100000 },
      { id: 'forway-inn', name: 'Inn', kind: 'landmark', x: 310, y: 105, in: 'forway' },
      { id: 'sanbi-a', name: 'A', kind: 'landmark', x: 90, y: 90, in: 'sanbi', cx: 0, cy: 0 },
      { id: 'sanbi-b', name: 'B', kind: 'landmark', x: 110, y: 90, in: 'sanbi', cx: 200, cy: 0 },
      { id: 'sanbi-c', name: 'C', kind: 'landmark', x: 90, y: 110, in: 'sanbi', cx: 0, cy: 200 },
    ],
    unnamed: [{ id: 'unnamed-3', x: 50, y: 60 }],
    circles: [{ id: 1, x: 200, y: 100, look: 'cyan' }],
  },
  zones: {
    zones: [
      {
        id: 'west',
        name: 'West',
        label: [5, 5],
        shapes: [
          [
            [0, 0],
            [10, 0],
            [10, 10],
            [0, 10],
          ],
        ],
      },
      {
        id: 'east',
        name: 'East',
        label: [15, 5],
        shapes: [
          [
            [10, 0],
            [20, 0],
            [20, 10],
            [10, 10],
          ],
        ],
      },
    ],
  },
  layouts: [
    layout(
      'forway',
      { space: 'world', bounds: [280, 80, 320, 120] },
      { places: [{ id: 'forway-inn', ref: 'forway-inn', kind: 'landmark', name: null, at: [310, 105] }] },
    ),
    layout('sanbi', { space: 'picture', picture: { path: 'x.png' } }),
    layout('unnamed-3', { space: 'local', at: [50, 60] }, { kind: 'unnamed' }),
  ],
  unplaced: [{ id: 'sanbi-well', name: 'Old Well', in: 'sanbi', kind: 'landmark', why: 'no point on the map' }],
});
const atlasOf = () => new Atlas(sources(), 'abc');

test('an edit sits on top, undo and redo walk it, and an edit back to the same is no change', () => {
  const atlas = atlasOf();
  atlas.commit('Move Forway', act.moveTo(atlas, 'places/forway', [301.4, 99]));
  assert.deepEqual(act.spotOf(atlas.get('places/forway')!), [301, 99]);
  assert.equal(atlas.base.get('places/forway')!.x, 300);
  atlas.undo();
  assert.equal(atlas.changes().length, 0);
  atlas.redo();
  assert.equal(atlas.changes().length, 1);
  atlas.commit('Put it back', act.moveTo(atlas, 'places/forway', [300, 100]));
  assert.equal(atlas.changes().length, 0);
});

test('the saved file holds only the fields that differ, and opens again the same', () => {
  const atlas = atlasOf();
  const { pop: _pop, ...ruins } = atlas.get('places/forway')!;
  atlas.commit('Edit', { 'places/forway': { ...ruins, ruins: true } as Item, 'places/sanbi-a': null });
  atlas.note('circles/1', 'On the Sanbi road');
  const file = JSON.parse(JSON.stringify(atlas.toFile()));
  checkFile(file);
  assert.deepEqual(file.changes[0], {
    in: 'places',
    id: 'forway',
    do: 'change',
    was: { pop: 100000 },
    now: { ruins: true },
    drop: ['pop'],
  });
  const again = atlasOf();
  again.load(file);
  assert.deepEqual(again.toFile().changes, file.changes);
  assert.equal(again.noteOf('circles/1'), 'On the Sanbi road');
});

test('a file made on an older map keeps newer official fields, drops what became official, and lists a clash', () => {
  const atlas = atlasOf();
  atlas.commit('Move', {
    ...act.moveTo(atlas, 'places/forway', [350, 100]),
    ...act.moveTo(atlas, 'places/sanbi', [101, 100]),
  });
  const file = atlas.toFile(),
    newer = sources();
  newer.world.places[0].x = 101; // Sanbi's move became official
  Object.assign(newer.world.places[1], { pop: 1, x: 340 }); // Forway got new people, and moved elsewhere
  const later = new Atlas(newer);
  later.load(file);
  const changes = later.changes();
  assert.equal(changes.length, 1);
  assert.deepEqual([changes[0].now!.x, changes[0].now!.pop, changes[0].clash], [350, 1, ['x']]);
});

test('a waiting name goes into its city and its layout as one place, and taking it back restores the list', () => {
  const atlas = atlasOf();
  const made = act.addPlace(
    atlas,
    'sanbi',
    { name: 'Old Well', kind: 'landmark', from: 'unplaced/sanbi-well' },
    [100, 100],
  );
  atlas.commit('Place Old Well', made.edits);
  const place = atlas.get('places/sanbi-old-well')!;
  assert.deepEqual([place.in, place.x, place.y, place.cx, place.cy], ['sanbi', 100, 100, 100, 100]);
  assert.equal(atlas.has('unplaced/sanbi-well'), false);
  const rows = changeRows(atlas);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].words, 'Placed Old Well in Sanbi (landmark)');
  atlas.takeBack(rows[0].keys);
  assert.equal(atlas.changes().length, 0);
  atlas.undo();
  atlas.commit('Remove', act.remove(atlas, made.key));
  assert.equal(atlas.changes().length, 0, 'removing it gives the name back to the list');
});

test('a landmark on the world map and in its layout stay one place', () => {
  const atlas = atlasOf();
  atlas.commit('Move', act.moveTo(atlas, 'places/forway-inn', [312, 101]));
  assert.deepEqual(atlas.get('layout:forway/places/forway-inn')!.at, [312, 101]);
  atlas.commit('Move', act.moveTo(atlas, 'layout:forway/places/forway-inn', [305.52, 99.96]));
  assert.deepEqual(act.spotOf(atlas.get('places/forway-inn')!), [306, 100]);
});

test('zones share their borders: moving, adding and removing a corner does it on both sides', () => {
  const zones = atlasOf().all('zones');
  const has = (items: Record<string, Item> | null, p: Point) =>
    Object.values(items!).filter((z) => (z.shapes as Point[][])[0].some((q) => q[0] === p[0] && q[1] === p[1])).length;
  assert.equal(has(reshapeZones(zones, { point: [10, 0], to: [12, 0] }), [12, 0]), 2);
  assert.equal(
    has(
      reshapeZones(zones, {
        edge: [
          [10, 0],
          [10, 10],
        ],
        to: [9, 5],
      }),
      [9, 5],
    ),
    2,
  );
  const once = reshapeZones(zones, { point: [10, 0], to: null })!;
  assert.equal((once['zones/west'].shapes as Point[][])[0].length, 3);
  assert.equal(reshapeZones(Object.entries(once), { point: [10, 10], to: null }), null);
});

test('the fit from a city picture to the world map', () => {
  const fit = pictureToWorld([
    { from: [0, 0], to: [90, 90] },
    { from: [200, 0], to: [110, 90] },
    { from: [0, 200], to: [90, 110] },
  ])!;
  assert.deepEqual(fit([100, 100]), [100, 100]);
  assert.equal(pictureToWorld([]), null);
});

test('one line of a file changes at a time', () => {
  const text = '{\n "a": [\n  {"id": "x", "n": 1},\n  {"id": "y", "n": 2}\n ],\n "b": [],\n "c": 1\n}\n';
  assert.equal(setLine(text, 'a', 'y', null), '{\n "a": [\n  {"id": "x", "n": 1}\n ],\n "b": [],\n "c": 1\n}\n');
  assert.equal(
    setLine(text, 'b', 'z', { id: 'z' }),
    '{\n "a": [\n  {"id": "x", "n": 1},\n  {"id": "y", "n": 2}\n ],\n "b": [\n  {"id": "z"}\n ],\n "c": 1\n}\n',
  );
  const one = setLine(text, 'a', 'x', null);
  assert.equal(setLine(one, 'a', 'y', null), '{\n "a": [],\n "b": [],\n "c": 1\n}\n');
  assert.equal(setLine('[\n {"id": "q"}\n]\n', null, 'r', { id: 'r' }), '[\n {"id": "q"},\n {"id": "r"}\n]\n');
});

test('the drafts in this repository load, and applying a file changes only what was edited', () => {
  const dir = path.join(ROOT, 'drafts'),
    read = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8');
  const layouts = fs
    .readdirSync(path.join(dir, 'layouts'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(read(`layouts/${f}`)) as Layout);
  // Deovandski names the real markers and places the real waiting names, so the ones used here are made up.
  const marker = 'unnamed-0',
    city = 'forway',
    waiting = { id: 'test-name', name: 'Test Name', in: city, kind: 'landmark', why: 'a test' };
  const unplaced = setLine(read('unplaced.json'), null, waiting.id, waiting),
    source = read(`layouts/${layouts.find((l) => l.kind === 'village')!.id}.json`);
  const markerText = source
    .replace(/^ "id": .*$/m, ` "id": "${marker}",`)
    .replace(/^ "name": .*$/m, ' "name": null,')
    .replace(/^ "kind": .*$/m, ' "kind": "unnamed",');
  layouts.push(JSON.parse(markerText) as Layout);
  const world = {
    places: [...new Set(layouts.map((l) => l.id))]
      .filter((id) => !id.startsWith('unnamed'))
      .map((id) => ({ id, name: id, kind: 'city', x: 1, y: 1 })),
    unnamed: layouts.filter((l) => l.id.startsWith('unnamed')).map((l) => ({ id: l.id, x: 2, y: 2 })),
    circles: [],
  };
  const atlas = new Atlas({ world, layouts, unplaced: JSON.parse(unplaced) });
  const disk = new Map<string, string>([
    [
      WORLD,
      `{\n "places": [\n${world.places.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n ],\n "unnamed": [\n${world.unnamed.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n ],\n "circles": []\n}\n`,
    ],
    [UNPLACED, unplaced],
  ]);
  for (const l of layouts) disk.set(layoutFile(l.id), l.id === marker ? markerText : read(`layouts/${l.id}.json`));
  const named = act.nameMarker(atlas, `unnamed/${marker}`, 'Test Village');
  atlas.commit('Name', named.edits);
  atlas.commit(
    'Place',
    act.addPlace(
      atlas,
      'world',
      { name: waiting.name, kind: 'landmark', in: city, from: `unplaced/${waiting.id}` },
      [500, 500],
    ).edits,
  );
  const written = new Map<string, string | null>();
  const files: Files = { read: (f) => disk.get(f), write: (f, t) => written.set(f, t) };
  const result = applyFile(JSON.parse(JSON.stringify(atlas.toFile())), files);
  assert.equal(written.get(layoutFile(marker)), null);
  assert.equal(JSON.parse(written.get(layoutFile('test-village'))!).name, 'Test Village');
  assert.equal(JSON.parse(written.get(UNPLACED)!).length, JSON.parse(unplaced).length - 1);
  const places = JSON.parse(written.get(WORLD)!).places as Item[];
  assert.ok(places.every((p) => !('waiting' in p) && !('marker' in p)));
  assert.equal(result.asks.length, 0);
  // Only the lines that changed: every other line of the layout is the same text.
  const old = new Set(
    disk
      .get(layoutFile(city))!
      .split('\n')
      .map((l) => l.replace(/,$/, '')),
  );
  assert.equal(
    written
      .get(layoutFile(city))!
      .split('\n')
      .filter((l) => !old.has(l.replace(/,$/, ''))).length <= 2,
    true,
  );
});

test('a renamed zone and a placed water: the name goes into the official zones, and a water waits for its area', () => {
  const zone = { id: 'west', name: 'West', label: [5, 5], shapes: [] },
    deep = { id: 'the-deep', name: 'The Deep', in: null, kind: 'water' };
  const atlas = new Atlas({
    world: { places: [], unnamed: [], circles: [] },
    zones: { zones: [zone] },
    layouts: [],
    unplaced: [deep],
  });
  atlas.commit('Name', { 'zones/west': { ...zone, name: 'Mossy Side' } });
  atlas.commit(
    'Place',
    act.addPlace(atlas, 'world', { name: 'The Deep', kind: 'water', from: 'unplaced/the-deep' }, [7, 8]).edits,
  );
  const zones = `{\n "zones": [\n  ${JSON.stringify(zone)}\n ]\n}\n`;
  const run = (disk: Record<string, string>) => {
    const written = new Map<string, string | null>();
    return {
      written,
      ...applyFile(JSON.parse(JSON.stringify(atlas.toFile())), {
        read: (f) => disk[f],
        write: (f, x) => written.set(f, x),
      }),
    };
  };
  const rest = { [WORLD]: '{\n "places": []\n}\n', [UNPLACED]: `[\n ${JSON.stringify(deep)}\n]\n` };
  assert.ok(
    run(rest).asks.some((a) => a.includes('there is no file')),
    'a clone without the zones is said, not guessed',
  );
  const official = run({ ...rest, [ZONES]: zones });
  assert.deepEqual([...official.written.keys()], [ZONES]);
  assert.equal(JSON.parse(official.written.get(ZONES)!).zones[0].name, 'Mossy Side');
  assert.equal(official.asks.length, 2);
});

// ---------------------------------------------------------------- factions
const line = (it: object) => `  ${JSON.stringify(it)}`;
const past = {
  factions: [
    { id: 'red', name: 'Red', color: '#f00', new: false, ruling: 'waiting', about: '' },
    { id: 'new', name: 'New', color: '#0f0', new: true, ruling: 'waiting', about: '' },
  ],
  holds: [
    {
      id: 'red@place:forway',
      faction: 'red',
      ground: 'place:forway',
      years: [
        [900, 0],
        [1000, 2],
        [1100, 2],
      ] as fac.Step[],
      written: [[1000, 1039]],
      ruled: [],
    },
    {
      id: 'new@west',
      faction: 'new',
      ground: 'west',
      years: [
        [700, 1],
        [800, 0],
      ] as fac.Step[],
      written: [],
      ruled: [],
    },
  ],
  events: [
    { id: 'red-1000', faction: 'red', year: 1000, basis: 'written', text: 'Old words', source: 'Factions' },
    { id: 'red-1090', faction: 'red', year: 1090, basis: 'proposed', text: 'Maybe' },
  ],
  bases: [{ id: 'red@den', faction: 'red', place: 'den', from: 1000, to: 1039, basis: 'proposed' }],
};
const pastAtlas = () =>
  new Atlas({
    world: { places: [{ id: 'forway', name: 'Forway', kind: 'city', x: 1, y: 1 }], unnamed: [], circles: [] },
    zones: { zones: [{ id: 'west', name: 'West', label: [5, 5], shapes: [] }] },
    factions: past,
  });

test('a strength moves in a straight line between its years, and is nothing outside them', () => {
  const years = past.holds[0].years;
  assert.deepEqual(
    [899, 900, 950, 1000, 1050, 1100, 1101].map((y) => fac.levelAt(years, y)),
    [0, 0, 1, 2, 2, 2, 0],
  );
  assert.equal(fac.YEARS.length, 144);
  assert.ok(fac.YEARS.includes(1039));
});

test('a strength that is set stays from that year on', () => {
  assert.deepEqual(fac.withLevel([], 800, 2), {
    years: [
      [800, 2],
      [1390, 2],
    ],
    set: [800, 1390],
  });
  assert.deepEqual(
    fac.withLevel(
      [
        [800, 2],
        [1390, 2],
      ],
      1000,
      3,
    ).years,
    [
      [800, 2],
      [1000, 3],
      [1390, 3],
    ],
  );
  assert.deepEqual(
    fac.withLevel(
      [
        [800, 2],
        [1390, 2],
      ],
      1000,
      0,
    ).years,
    [
      [800, 2],
      [1000, 0],
    ],
  );
  // Gone since 900, back in 1000: not growing in between.
  assert.deepEqual(
    fac.withLevel(
      [
        [800, 2],
        [900, 0],
      ],
      1000,
      1,
    ).years,
    [
      [800, 2],
      [900, 0],
      [995, 0],
      [1000, 1],
      [1390, 1],
    ],
  );
  assert.deepEqual(
    fac.withLevel(
      [
        [800, 2],
        [900, 2],
      ],
      1000,
      1,
    ).years,
    [
      [800, 2],
      [900, 2],
      [901, 0],
      [995, 0],
      [1000, 1],
      [1390, 1],
    ],
  );
  // In the middle of a change, only that year is set.
  assert.deepEqual(
    fac.withLevel(
      [
        [800, 0],
        [900, 2],
        [1000, 0],
      ],
      850,
      2,
    ).years,
    [
      [800, 0],
      [850, 2],
      [900, 2],
      [1000, 0],
    ],
  );
  assert.deepEqual(
    fac.withLevel(
      [
        [800, 2],
        [900, 0],
      ],
      1000,
      0,
    ).set,
    [],
  );
});

test('the lore, rulings and proposals stay apart', () => {
  const atlas = pastAtlas(),
    now = (y: number, show: fac.Show = 'all') =>
      fac.holders(fac.bookOf(atlas), 'place:forway', y, show).map((h) => `${h.level} ${h.basis}`);
  assert.deepEqual([now(1039), now(1050), now(1050, 'settled')], [['2 written'], ['2 proposed'], []]);
  atlas.commit('Set', fac.setLevel(atlas, 'red', 'place:forway', 1050, 3));
  assert.deepEqual([now(1050), now(1050, 'settled')], [['3 ruled'], ['3 ruled']]);
  assert.deepEqual(
    [now(1000), now(1020), now(1039)],
    [['2 written'], ['2 written'], ['2 written']],
    'the lore before it stays as it was',
  );
  // Approving the faction settles its proposals; turning it down takes it off the map.
  const f = atlas.get('factions/new')!;
  atlas.commit('Yes', { 'factions/new': { ...f, ruling: 'approved' } });
  assert.equal(fac.holders(fac.bookOf(atlas), 'west', 700, 'settled')[0].basis, 'ruled');
  atlas.commit('No', { 'factions/new': { ...f, ruling: 'rejected' } });
  assert.equal(fac.holders(fac.bookOf(atlas), 'west', 700, 'all').length, 0);
  atlas.undo();
  atlas.undo();
  atlas.undo();
  assert.deepEqual(now(1050), ['2 proposed']);
});

test('an approved faction can still have years and events that wait', () => {
  const atlas = pastAtlas(),
    f = atlas.get('factions/red')!,
    hold = atlas.get('holds/red@place:forway')!;
  atlas.commit('Yes', {
    'factions/red': { ...f, ruling: 'approved' },
    'holds/red@place:forway': { ...hold, proposed: [[1060, 1100]] },
  });
  const now = (y: number) => fac.holders(fac.bookOf(atlas), 'place:forway', y, 'all')[0].basis;
  assert.deepEqual([now(1039), now(1050), now(1070)], ['written', 'ruled', 'proposed']);
  assert.deepEqual(fac.stillProposed(atlas, 'red'), ['holds/red@place:forway', 'events/red-1090', 'bases/red@den']);
  assert.deepEqual(fac.eventsAt(fac.bookOf(atlas), 1090, 'settled', null), []);
  atlas.commit('All', fac.approve(atlas, 'red'));
  assert.deepEqual([now(1039), now(1070)], ['written', 'ruled']);
  assert.deepEqual(fac.stillProposed(atlas, 'red'), []);
  assert.equal(atlas.get('events/red-1000')!.basis, 'written', 'the lore stays marked as the lore');
});

test('faction edits go into drafts/factions.json, and a change to written lore keeps the old words', () => {
  const atlas = pastAtlas(),
    disk = `{\n "_about": [],\n${Object.entries(past)
      .map(([k, l]) => ` "${k}": [\n${l.map(line).join(',\n')}\n ]`)
      .join(',\n')}\n}\n`;
  atlas.commit('Set', fac.setLevel(atlas, 'red', 'place:forway', 1039, 1));
  atlas.commit('Write', fac.editEvent(atlas, 'red-1000', { text: 'New words' }));
  atlas.commit('Yes', fac.editEvent(atlas, 'red-1090', {}));
  atlas.commit('No', { 'factions/new': { ...atlas.get('factions/new')!, ruling: 'rejected' } });
  const mine = fac.addFaction(atlas, 'Mine', '#00f');
  atlas.commit('Add', mine.edits);
  atlas.commit('Set', fac.setLevel(atlas, mine.id, 'west', 700, 1));
  let text = '';
  const { asks, done } = applyFile(JSON.parse(JSON.stringify(atlas.toFile())), {
    read: (f) => (f === FACTIONS ? disk : undefined),
    write: (f, t) => {
      assert.equal(f, FACTIONS);
      text = t!;
    },
  });
  const out = JSON.parse(text);
  assert.equal(done.length, 6);
  assert.deepEqual(out.holds[0].years, [
    [900, 0],
    [1000, 2],
    [1039, 1],
    [1100, 1],
  ]);
  assert.deepEqual(out.holds[0].ruled, [1039, 1100]);
  assert.deepEqual([out.events[0].basis, out.events[1].basis, out.events[1].text], ['ruled', 'ruled', 'Maybe']);
  assert.deepEqual(
    out.factions.map((f: Item) => f.ruling),
    ['waiting', 'rejected', 'waiting'],
  );
  assert.equal(out.holds[2].id, 'mine@west');
  assert.ok(asks.some((a) => a.includes('1039 was strong, now present')));
  assert.ok(asks.some((a) => a.includes('"Old words"') && a.includes('"New words"')));
  assert.equal(asks.length, 4);
  const before = new Set(disk.split('\n').map((l) => l.replace(/,$/, '')));
  assert.equal(text.split('\n').filter((l) => !before.has(l.replace(/,$/, ''))).length, 6);
});

test('drafts/factions.json: every line belongs to something that exists', () => {
  const all = JSON.parse(fs.readFileSync(path.join(ROOT, 'drafts/factions.json'), 'utf8')) as {
    factions: fac.Faction[];
    holds: fac.Hold[];
    events: fac.FactionEvent[];
    bases: fac.Base[];
  };
  const factions = new Set(all.factions.map((f) => f.id)),
    layouts = new Set(fs.readdirSync(path.join(ROOT, 'drafts/layouts')).map((f) => f.replace('.json', '')));
  for (const h of all.holds) {
    assert.equal(h.id, `${h.faction}@${h.ground}`);
    assert.ok(factions.has(h.faction), h.id);
    assert.ok(h.ground.startsWith('place:') ? layouts.has(h.ground.slice(6)) : h.ground, h.id); // the zones are checked at each build (tools/data.ts)
    assert.ok(h.years.length, h.id);
    assert.ok(
      h.years.every(([y, l], i) => y >= fac.START && y <= fac.END && l >= 0 && l <= 3 && (!i || y > h.years[i - 1][0])),
      h.id,
    );
  }
  for (const it of [...all.events, ...all.bases]) {
    assert.ok(factions.has(it.faction), it.id);
    assert.ok(['written', 'ruled', 'proposed'].includes(it.basis), it.id);
  }
  for (const f of all.factions) assert.ok(f.ruling in fac.RULINGS && /^#[0-9a-f]{6}$/.test(f.color), f.id);
});

test("a backer is edited in the game's own file, and apart from its faction", () => {
  const src = sources(),
    line = {
      id: 'red-winga',
      name: 'Red Winga',
      group: 'today',
      lane: 'shark',
      faction: 'red-winga',
      years: '900 to 1045',
      lore: 'L',
      bonus_name: 'We know things',
      bonus: 'B',
      later_from: 950,
      later_bonus: 'Second',
      catch: 'C',
      ruling: 'approved',
    };
  src.factions = {
    factions: [{ id: 'red-winga', name: 'Red Winga', ruling: 'approved' }],
    holds: [],
    events: [],
    bases: [],
  };
  src.backers = [line];
  const atlas = new Atlas(src);
  atlas.commit(
    'Edit',
    bk.edit(atlas, 'red-winga', { bonus: 'Better', years: '900 to 1100', later_from: '', later_bonus: '' }),
  );
  atlas.note('backers/red-winga', 'Too strong?');
  const made = bk.add(atlas, 'Red Winga');
  atlas.commit('Add', made.edits);
  assert.equal(made.id, 'red-winga-2');
  assert.deepEqual(
    changeRows(atlas).map((r) => r.words),
    ['Red Winga: changed years, bonus, second bonus', 'Added the backer Red Winga'],
  );
  const files = new Map([[BACKERS, `{\n "backers": [\n  ${JSON.stringify(line)}\n ]\n}\n`]]);
  const out = applyFile(JSON.parse(JSON.stringify(atlas.toFile())), {
    read: (f) => files.get(f),
    write: (f, t) => {
      files.set(f, t!);
    },
  });
  assert.deepEqual([...files.keys()], [BACKERS]);
  const now = JSON.parse(files.get(BACKERS)!).backers;
  assert.deepEqual([now.length, now[0].bonus, 'later_from' in now[0], now[1].ruling], [2, 'Better', false, 'waiting']);
  assert.ok(
    out.asks.some((a) => a.includes('faction history decides')) && out.asks.some((a) => a.includes('tools/backers.ts')),
  );
  const without = applyFile(atlas.toFile(), { read: () => undefined, write: () => assert.fail('nothing to write') });
  assert.ok(without.asks.every((a) => a.includes('--game')));
});

test("the years a faction is on the map are said in the slider's steps", () => {
  const src = sources();
  src.factions = {
    factions: [{ id: 'a', name: 'A' }],
    holds: [
      {
        id: 'a@west',
        faction: 'a',
        ground: 'west',
        years: [
          [700, 0],
          [705, 1],
          [780, 0],
          [1200, 0],
          [1205, 1],
          [1390, 1],
        ],
        written: [],
        ruled: [],
      },
    ],
    events: [],
    bases: [],
  };
  assert.equal(bk.yearsOnMap(fac.bookOf(new Atlas(src)), 'a'), '705 to 780, 1205 to the end');
});

test('a city map credits both illustrators, and the drafts name Deovandski', () => {
  for (const file of fs.readdirSync(path.join(ROOT, 'drafts/layouts')).filter((f) => f.endsWith('.json'))) {
    assert.doesNotMatch(
      fs.readFileSync(path.join(ROOT, 'drafts/layouts', file), 'utf8'),
      /\b(the author|your)\b/i,
      file,
    );
  }
  assert.equal(drawnBy({ space: 'world' }), 'Deovandski');
  assert.equal(drawnBy({ space: 'picture' }), 'Mitsukiven and Feiourm');
});

test('only private boats take a road that starts or ends where no Shared Boat goes', () => {
  const travel = { private_only: { places: ['aldemeri', 'cruro'] } };
  assert.deepEqual([noSharedBoat(travel, 'cruro'), noSharedBoat(travel, 'sanbi')], [true, false]);
  assert.deepEqual(
    [
      ['sanbi', 'cruro'],
      ['cruro', 'tastyleaf'],
      ['sanbi', 'tastyleaf'],
    ].map(([from, to]) => privateOnly(travel, { from, to })),
    [true, true, false],
  );
  assert.equal(privateOnly({}, { from: 'sanbi', to: 'cruro' }), false, 'rules from before the ruling');
});

test("a guild's boat is shown at each town it calls at, and at the guild's house", () => {
  const travel = {
    guild_rides: [
      {
        id: 'half_cruro',
        name: 'Half-Cruro Boat',
        house: 'sanbi-half-cruros',
        roads: [
          ['sanbi', 'cruro'],
          ['cruro', 'tastyleaf'],
        ] as [string, string][],
      },
    ],
  };
  assert.deepEqual(
    ['sanbi', 'cruro', 'tastyleaf', 'sanbi-half-cruros', 'forway'].map((p) => guildRides(travel, p).length),
    [1, 1, 1, 1, 0],
  );
  assert.deepEqual(guildRides({}, 'cruro'), [], "rules from before the guild's boats");
});

test("a guild's boat is shown where it ties up", () => {
  const ride = {
    id: 'half_cruro',
    name: 'Half-Cruro Boat',
    house: 'sanbi-half-cruros',
    roads: [['sanbi', 'cruro']] as [string, string][],
    stops: { sanbi: 'sanbi-old-wharf' },
  };
  const travel = { guild_rides: [ride] };
  assert.deepEqual(
    ['sanbi-old-wharf', 'sanbi-dockyard'].map((p) => guildRides(travel, p).length),
    [1, 0],
  );
  assert.deepEqual([tiesUpAt(ride, 'sanbi-old-wharf'), tiesUpAt(ride, 'sanbi')], [true, false]);
});

test('a road costs what the travel rules say, by its circles', () => {
  const travel = {
    fares: { main: 3, other: 5, main_roads: [['forway', 'sanbi']] as [string, string][] },
    ways: [
      { id: 'shared', name: 'Shared Wagon', fare: 1 },
      { id: 'private', name: 'Private Wagon', fare: 1.6, escort: 8 },
    ],
    private_only: { places: ['cruro'] },
  };
  assert.deepEqual(tripCost(travel, { from: 'sanbi', to: 'forway', circles: 6 }), {
    days: 6,
    seat: 3,
    shared: 18,
    alone: 77,
  });
  assert.deepEqual(tripCost(travel, { from: 'sanbi', to: 'cruro', circles: 10 }), { days: 10, seat: 5, alone: 160 });
  assert.equal(kingdomRoute(travel, { from: 'forway', to: 'sanbi', via: 'somewhere' }), false);
  assert.equal(tripCost({}, { from: 'forway', to: 'sanbi', circles: 6 }), undefined, 'no rules, no price');
});
