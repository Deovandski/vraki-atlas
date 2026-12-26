// Going into places from the map (src/atlas/enter.ts and shut.ts): which icons lead where, the way back out, and the list of what
// can't be entered yet. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { startLayout } from '../src/atlas/actions.ts';
import { alone, standsIn, trail, waysIn } from '../src/atlas/enter.ts';
import { answer, missing, waiting } from '../src/atlas/shut.ts';
import { Atlas, type Layout } from '../src/atlas/model.ts';
import { NONE, type Second } from '../src/atlas/pixel/inside.ts';

const layout = (id: string, more: Partial<Layout> = {}): Layout =>
  ({
    format: 1,
    id,
    name: null,
    kind: 'village',
    status: 'draft',
    frame: { space: 'world', view: 'top', bounds: [0, 0, 9, 9] },
    people: [],
    notes: [],
    ...more,
  }) as Layout;
const side = (id: string, kind: string, more: object = {}) => ({ id, side: kind, basis: 'proposed', ...more });
const second = {
  ...NONE,
  sides: [
    side('embassy', 'embassy', { shared: true }),
    side('hill-outside', 'outside', { of: 'hill' }),
    side('town-castle-grounds', 'grounds', { of: 'town', parent: 'town' }),
    side('town-castle-1', 'floor', { of: 'town', parent: 'town-castle-grounds', name: 'First floor' }),
    side('port-lighthouse', 'lighthouse', { of: 'port', at: [30, 30] }),
  ],
  doors: [
    { view: 'town', id: 'embassy', point: 'embassy', to: 'embassy', basis: 'proposed' },
    { view: 'town', id: 'gate', at: [1, 1], to: 'town-castle-grounds', basis: 'proposed' },
    { view: 'town-castle-grounds', id: 'door', to: 'town-castle-1', basis: 'proposed' },
    { view: 'hill', id: 'out', at: [1, 1], to: 'hill-outside', basis: 'proposed' },
  ],
} as unknown as Second;
const atlasOf = () =>
  new Atlas({
    world: {
      places: [
        { id: 'town', name: 'Town', kind: 'city', x: 10, y: 10 },
        { id: 'town-embassy', name: 'Embassy', kind: 'landmark', x: 11, y: 11, in: 'town' },
        { id: 'town-inn', name: 'Inn', kind: 'landmark', x: 12, y: 12, in: 'town' },
        { id: 'town-castle', name: 'Old Castle', kind: 'landmark', x: 13, y: 13, in: 'town' },
        { id: 'hill', name: 'Hill', kind: 'city', x: 50, y: 50 },
        { id: 'port', name: 'Port', kind: 'village', x: 31, y: 31, marker: 'unnamed-7' },
        { id: 'mouth-1', name: 'Cave Mouth', kind: 'poi', x: 70, y: 70 },
        { id: 'mouth-2', name: 'Cave Mouth', kind: 'poi', x: 75, y: 70 },
        { id: 'hut', name: 'Hut', kind: 'poi', x: 80, y: 80 },
      ],
      unnamed: [{ id: 'unnamed-1', x: 60, y: 60 }],
      circles: [],
    },
    layouts: [
      layout('town', { places: [{ id: 'embassy', at: [2, 2], ref: 'town-embassy' }] } as Partial<Layout>),
      layout('hill'),
      layout('unnamed-7', {
        buildings: [{ id: 'light', kind: 'lighthouse', points: [[0, 0], [4, 0], [4, 2]] }], // prettier-ignore
      } as Partial<Layout>),
      layout('unnamed-1'),
    ],
  });

test('an icon leads to its layout, and a building with an inside to that', () => {
  const ways = waysIn(atlasOf(), second);
  assert.deepEqual(ways.get('places/town'), { view: 'town' });
  assert.deepEqual(ways.get('places/port'), { view: 'unnamed-7' }); // named since its layout was drawn
  assert.deepEqual(ways.get('unnamed/unnamed-1'), { view: 'unnamed-1' });
  assert.deepEqual(ways.get('places/town-embassy'), { view: 'embassy', place: 'town' });
  assert.deepEqual(ways.get('layout:town/places/embassy'), { view: 'embassy', place: 'town' });
  assert.equal(ways.has('places/town-inn'), false);
  assert.equal(ways.has('places/hut'), false);
});
test('the way back out goes through every view, from outside where a town opens from outside', () => {
  const names = (view: string, open: string | null) => trail(atlasOf(), second, view, open).map((s) => s.name);
  assert.deepEqual(names('world', null), []);
  assert.deepEqual(names('town', null), ['Town']);
  assert.deepEqual(names('town', 'embassy'), ['Town', 'Embassy']);
  assert.deepEqual(names('town', 'town-castle-1'), ['Town', 'Castle grounds', 'First floor']);
  assert.deepEqual(names('hill', 'hill-outside'), ['Hill']);
  assert.deepEqual(names('hill', null), ['Hill', 'Inside']);
  assert.equal(trail(atlasOf(), second, 'hill', null)[0].side, 'hill-outside');
});
test('a lighthouse stands on the map by itself, and in the layout that has one', () => {
  const [light, ...more] = alone(second);
  assert.equal(light.id, 'port-lighthouse');
  assert.equal(more.length, 0);
  assert.deepEqual(standsIn(atlasOf(), 'unnamed-7', light), [2, 1]);
  assert.equal(standsIn(atlasOf(), 'town', light), null);
});
test('what can’t be entered is listed, the same ones together and the shops of a city apart', () => {
  const { main, cities } = missing(atlasOf(), second);
  assert.deepEqual(main.map((s) => [s.name, s.keys.length, s.layout]), [
    ['Old Castle', 1, undefined],
    ['Cave Mouth', 2, undefined],
    ['Hut', 1, 'hut'],
  ]); // prettier-ignore
  assert.deepEqual(cities.map((c) => [c.name, c.all.map((s) => s.name)]), [['Town', ['Inn']]]); // prettier-ignore
});
test('a layout, or Deovandski’s word that nothing is there, takes a place off the list', () => {
  const atlas = atlasOf(),
    names = (s = second) => missing(atlas, s).main.map((m) => m.name);
  atlas.commit('Start', startLayout(atlas, 'hut'));
  assert.deepEqual(names(), ['Old Castle', 'Cave Mouth']);
  assert.deepEqual(waysIn(atlas, second).get('places/hut'), { view: 'hut' });
  atlas.undo();
  assert.ok(names().includes('Hut'));
  assert.ok(!names({ ...second, nothing: [{ key: 'places/hut', source: 'x' }] }).includes('Hut'));
});
test('an answer is a line of the note, travels in the saved file, and leaves the rest of the note alone', () => {
  const atlas = atlasOf(),
    mouths = ['places/mouth-1', 'places/mouth-2'];
  atlas.note('places/hut', 'Move it later.');
  answer(atlas, ['places/hut'], ' One  room ');
  assert.equal(atlas.noteOf('places/hut'), 'Move it later.\nGoing in: One room');
  answer(atlas, mouths, 'The caverns.');
  assert.equal(atlas.noteOf('places/mouth-1'), 'Going in (all 2 of them): The caverns.');
  const { main } = missing(atlas, second);
  assert.equal(waiting(main), 1);
  assert.equal(main[0].name, 'Old Castle'); // the answered ones come last
  assert.equal(atlas.toFile().changes.length, 2);
  answer(atlas, ['places/hut'], '');
  assert.equal(atlas.noteOf('places/hut'), 'Move it later.');
});
test('every door in drafts/sides.json that stands at a spot of a layout still has it', () => {
  const read = (file: string) => JSON.parse(fs.readFileSync(new URL(`../drafts/${file}`, import.meta.url), 'utf8'));
  const { doors, sides } = read('sides.json') as Second;
  for (const d of doors) {
    if (!d.point || sides.some((s) => s.id === d.view)) continue;
    const { places } = read(`layouts/${d.view}.json`) as { places: { id: string }[] };
    assert.ok(places.some((p) => p.id === d.point), `${d.view}: ${d.id}`); // prettier-ignore
  }
});
