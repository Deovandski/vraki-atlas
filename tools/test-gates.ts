// Where the world's roads meet the towns' streets (src/atlas/gates.ts). Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { gateProblems, roadLine, smallRoadLine, wayIn, type Gate } from '../src/atlas/gates.ts';
import { moveTo } from '../src/atlas/actions.ts';
import { Life, type Places } from '../src/atlas/life.ts';
import { Atlas, type Item, type Layout } from '../src/atlas/model.ts';

const layouts = fs
  .readdirSync('drafts/layouts')
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(`drafts/layouts/${f}`, 'utf8')) as Layout);
const gate = (id: string, at: [number, number], joins: string[], more: object = {}): Item => ({
  id,
  kind: 'road',
  name: id,
  at,
  joins,
  way: null,
  ...more,
});
const town = (id: string, gates: Item[]): Layout => ({
  format: 1,
  id,
  name: id,
  kind: 'city',
  frame: { space: 'world' },
  ways: [{ id: 'street-1' }],
  exits: [{ id: 'road-1', at: [20, 0], leads: [] }],
  gates,
});
const west = town('west', [gate('east-gate', [20, 0], ['west~1'], { bends: { 1: [[30, 5]] } })]),
  east = town('east', [gate('quay', [80, 0], ['east~2'], { kind: 'dock' })]);
const atlas = (): Atlas =>
  new Atlas(
    {
      world: {
        places: [
          { id: 'west', kind: 'city', x: 0, y: 0 },
          { id: 'east', kind: 'city', x: 100, y: 0 },
          { id: 'hamlet', kind: 'village', x: 50, y: 60 },
        ],
        unnamed: [],
        circles: [
          { id: 1, x: 40, y: 0, look: 'white' },
          { id: 2, x: 60, y: 0, look: 'white' },
        ],
      },
      layouts: [west, east],
    },
    'test',
  );

test('a road goes from gate to gate by its bends, and a village is its own dot', () => {
  const at = atlas();
  assert.deepEqual(roadLine(at, { from: 'west', to: 'east', ids: [1, 2] }), [
    [20, 0],
    [30, 5],
    [40, 0],
    [60, 0],
    [80, 0],
  ]);
  assert.deepEqual(roadLine(at, { from: 'hamlet', to: 'west', ids: [1] })[0], [50, 60]);
  assert.deepEqual(wayIn(at, 'east', 2), { points: [[80, 0]], land: false });
  assert.equal(wayIn(at, 'east', 1), null);
  assert.deepEqual(roadLine(at, { from: 'nowhere', to: 'west', ids: [1] }).length, 3, 'an end off the map is left out');
  assert.deepEqual(smallRoadLine(at, { id: 'hamlet', to: 1, kind: 'trail', points: [[40, 0]] }), [
    [40, 0],
    [50, 60],
  ]);
  assert.deepEqual(smallRoadLine(at, { id: 'gone', to: 1, kind: 'trail', points: [[40, 0]] }), []);
});
test('a gate that moves takes the way out on its spot, and the road follows', () => {
  const at = atlas();
  at.commit('Move', moveTo(at, 'layout:west/gates/east-gate', [22, 3]));
  assert.deepEqual(at.get('layout:west/exits/road-1')!.at, [22, 3]);
  assert.deepEqual(roadLine(at, { from: 'west', to: 'east', ids: [1, 2] })[0], [22, 3]);
});
test('a trader stops at the gate, and only the last piece to a dock is by boat', () => {
  const at = atlas();
  const places: Places = {
    spot: (id) => ({ west: [0, 0], east: [100, 0] })[id] as [number, number],
    wayIn: (t, c) => wayIn(at, t, c),
    name: (id) => id,
    circles: at.all('circles').map(([, c]) => c),
    mail: { posts: [], days: () => undefined, line: () => [], own: [], rests: [] },
    cities: [],
    main: [['west', 'east']],
    size: [100, 100],
    roads: [{ from: 'west', to: 'east', ids: [1, 2] }],
    goods: () => [{ id: 'fost', name: 'Fost Stone' }],
  };
  const life = new Life(places),
    seen = Array.from({ length: 4000 }, (_, i) => life.at(300000 + i / 8, new Set(['trader'] as const))).flat();
  assert.ok(seen.length > 0);
  for (const m of seen) {
    assert.ok(m.at[0] >= 20 && m.at[0] <= 80, 'nobody walks past a gate');
    // At the last circle itself they camp on land, and board as they set off.
    if (m.at[0] !== 60 || m.rests) assert.equal(m.boat, m.at[0] > 60, `${m.at}`);
  }
});
test('what is wrong with the gates is said in words', () => {
  const stretch = (a: string | number, b: string | number, who = ['walk'], on = 'land') => ({
    id: `${a}~${b}`,
    a,
    b,
    on,
    who,
  });
  const paths = [stretch('west', 1), stretch('east', 2), stretch(1, 2), stretch('hamlet', 2)];
  const check = (towns: Layout[], more: ReturnType<typeof stretch>[] = []) =>
    gateProblems(towns as unknown as Parameters<typeof gateProblems>[0], [...paths, ...more]);
  assert.deepEqual(check([west, east]), []);
  assert.deepEqual(check([west, east], [stretch('west', 9, ['winga'])]), [], 'a Winga needs no gate');
  assert.match(check([west, east], [stretch('west', 9)])[0], /west: the road west~9 has no gate/);
  assert.match(check([west, town('east', [gate('a', [0, 0], ['east~7', 'east~2'])])])[0], /east~7, which isn't in/);
  assert.match(check([west, town('east', [gate('a', [0, 0], ['east~2', 'west~1'])])])[0], /a road of another town/);
  assert.match(
    check([west, town('east', [gate('a', [0, 0], ['east~2'], { way: 'x' })])])[0],
    /a street the layout lacks/,
  );
  assert.match(
    check([west, town('east', [gate('a', [0, 0], ['east~2'], { bends: { 5: [] } })])])[0],
    /bends for circle 5/,
  );
});
test('the gates of the layouts: a street that starts at one is drawn up to it, and Sanbi has seven', () => {
  let streets = 0;
  for (const l of layouts)
    for (const g of (l.gates ?? []) as Gate[]) {
      assert.ok(['road', 'dock'].includes(g.kind) && g.name && g.basis, `${l.id}/${g.id}`);
      if (!g.way) continue;
      const street = (l.ways as Item[]).find((w) => w.id === g.way)!;
      const [near] = (street.points as [number, number][])
        .map(([x, y]) => Math.hypot(x - g.at[0], y - g.at[1]))
        .sort((a, b) => a - b);
      assert.ok(near < 12, `${l.id}/${g.id} is ${near} from ${g.way}`);
      streets++;
    }
  assert.ok(streets > 20);
  assert.equal((layouts.find((l) => l.id === 'sanbi')!.gates as Gate[]).length, 7);
});
