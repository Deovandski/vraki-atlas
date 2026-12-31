// How the rooms of models/places/ look, their windows and doors, and the guards in them. Run with `npm test`.
// The made-up rooms here are not lore.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inside } from '../src/atlas/districts.ts';
import type { Box, Place, Shape, Sheet, V2 } from '../src/models/model.ts';
import {
  roomProblems,
  step,
  surfaceOf,
  type Hole,
  type Opening,
  type Post,
  type Rooms,
  type Surface,
} from '../src/models/rooms.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')) as T;
const square = (x: number, y: number, w: number, h: number): V2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
/** Two rooms beside each other, with a wall of 8 between them, a way through it, and a way out at the top. */
const HOUSE: Rooms = {
  areas: new Map([
    ['hall', square(0, 0, 100, 100)],
    ['den', square(108, 0, 100, 100)],
  ]),
  metres: 0.1,
  joins: [{ rooms: ['hall', 'den'], at: [106, 50] }],
  doors: [{ id: 'out', at: [50, -2] }],
  guards: new Set(['watch']),
  others: new Map([['cellar', new Map([['vault', square(0, 0, 60, 60)]])]]),
};
const made = { basis: 'proposed', source: 'made up' } as const;
const WAY: Opening = {
  ...made,
  id: 'way',
  kind: 'door',
  model: 'gate',
  rooms: ['den', 'hall'],
  at: [104, 50],
  size: [1, 2, 0.1],
  faces: 90,
};
const OUT: Opening = { ...WAY, id: 'way-out', rooms: ['hall'], at: [50, 0], door: 'out', faces: 180 };
const PANE: Opening = { ...WAY, id: 'pane', kind: 'window', rooms: ['hall'], at: [0, 50], up: 1, faces: 90 };
const LOOK: Surface[] = (['walls', 'floor', 'ceiling'] as const).map((part) => ({
  ...made,
  id: part,
  part,
  look: 'plaster',
  colour: 'ffffff',
  ...(part === 'ceiling' && { high: 3 }),
}));
const GUARD: Post = { ...made, id: 'guard', guard: 'watch', room: 'den', at: [150, 50], faces: 45 };
const wrong = (p: Partial<Place>): string =>
  roomProblems({ format: 1, view: 'house', told: [], things: [], ...p }, ['gate'], HOUSE).join('; ');
const openings = (change: Partial<Opening>, of = PANE): string =>
  wrong({ openings: [WAY, OUT, PANE].map((o) => (o.id === of.id ? { ...o, ...change } : o)) });

test('a room has walls, a floor and a ceiling, and its own line comes before the one of the whole house', () => {
  assert.equal(wrong({ surfaces: LOOK }), '');
  const own: Surface = { ...LOOK[1], id: 'den-floor', room: 'den', colour: '112233' };
  assert.equal(wrong({ surfaces: [...LOOK, own] }), '');
  assert.equal(surfaceOf({ surfaces: [...LOOK, own] }, 'den', 'floor'), own);
  assert.equal(surfaceOf({ surfaces: [...LOOK, own] }, 'hall', 'floor'), LOOK[1]);
  assert.match(wrong({ surfaces: [own, LOOK[0], LOOK[2]] }), /hall: nothing says how its floor looks/);
  assert.match(wrong({ surfaces: [...LOOK, own, { ...own, id: 'again' }] }), /two lines about its floor/);
  assert.match(wrong({ surfaces: [...LOOK, { ...own, room: 'attic' }] }), /no room called "attic"/);
  assert.match(wrong({ surfaces: [...LOOK, { ...own, colour: 'red' }] }), /its "colour" as six digits/);
  assert.match(wrong({ surfaces: [...LOOK, { ...own, high: 2 }] }), /how "high" they are, and nothing else does/);
  assert.match(wrong({ surfaces: [LOOK[0], LOOK[1], { ...LOOK[2], high: undefined }] }), /how "high" they are/);
  assert.match(
    wrong({ surfaces: [...LOOK, { ...own, pattern: { what: 'cats', colour: '112233' } } as unknown as Surface] }),
    /a "pattern" has a colour and is one of/,
  );
});
test('a window is in an outside wall of its room and looks into it', () => {
  assert.equal(openings({}), '');
  assert.match(openings({ faces: 270 }), /isn't on a wall of hall that it looks away from/);
  assert.match(openings({ at: [30, 50] }), /isn't on a wall of hall/);
  assert.match(openings({ at: [100, 20], faces: 270 }), /is in a wall between two rooms, so it needs both/);
  assert.match(openings({ at: [55, 0], faces: 180 }), /is in the same place as way-out/);
  assert.match(openings({ model: 'hatch' }), /no model called "hatch"/);
  assert.match(openings({ arch: 3 }), /its "arch" is a part of its height/);
  assert.match(openings({ shut: true }), /only a door of one room that leads nowhere is "shut"/);
});
test('every way through a wall has a door, and nothing stands in front of it', () => {
  assert.match(wrong({ openings: [OUT, PANE] }), /hall and den meet, and there is no door between them/);
  assert.match(wrong({ openings: [WAY, PANE] }), /the door "out" needs one opening/);
  assert.match(openings({ at: [104, 80] }, WAY), /den and hall don't meet there/);
  assert.match(openings({ faces: 270 }, WAY), /doesn't look into den/);
  assert.match(openings({ door: 'cellar' }, OUT), /the view has no door called "cellar"/);
  const closed: Opening = { ...PANE, id: 'closed', kind: 'door', up: undefined, shut: true };
  assert.equal(openings(closed), '');
  assert.match(openings({ shut: true }, WAY), /only a door of one room that leads nowhere is "shut"/);
  assert.match(openings({ shut: true }, OUT), /only a door of one room that leads nowhere is "shut"/);
  const crate = { ...made, id: 'crate', kind: 'crate', room: 'hall', faces: 180 },
    beside = (at: V2, up = 0): string =>
      wrong({ openings: [WAY, OUT, PANE], things: [{ ...crate, at, up, size: [1, 1, 1] }] });
  assert.match(beside([50, 8]), /way-out: crate stands in front of it/);
  assert.match(beside([92, 50]), /way: crate stands in front of it/);
  assert.equal(beside([50, 8], 2.5), '');
  assert.equal(beside([50, 30]), '');
});
test('a guard in a room is one of the known guards, and stands inside', () => {
  assert.equal(wrong({ posts: [GUARD] }), '');
  assert.match(wrong({ posts: [{ ...GUARD, guard: 'cook' }] }), /no guard called "cook"/);
  assert.match(wrong({ posts: [{ ...GUARD, at: [50, 50] }] }), /stands outside of den/);
  assert.match(wrong({ posts: [GUARD, GUARD] }), /has "guard" twice/);
});
test('where a floor is open, there is a room under it, and nothing stands there', () => {
  const well: Hole = {
    ...made,
    id: 'well',
    room: 'hall',
    area: square(10, 10, 40, 40),
    below: { view: 'cellar', room: 'vault' },
  };
  const crate = {
    ...made,
    id: 'crate',
    kind: 'crate',
    room: 'hall',
    faces: 180,
    size: [1, 1, 1] as [number, number, number],
  };
  assert.equal(wrong({ holes: [well] }), '');
  assert.match(wrong({ holes: [{ ...well, room: 'attic' }] }), /no room called "attic"/);
  assert.match(wrong({ holes: [{ ...well, area: square(10, 10, 95, 40) }] }), /reaches out of hall/);
  assert.match(wrong({ holes: [{ ...well, area: square(10, 10, 60, 40) }] }), /isn't over vault/);
  assert.match(
    wrong({
      holes: [
        {
          ...well,
          area: [
            [10, 10],
            [20, 20],
          ],
        },
      ],
    }),
    /three corners or more/,
  );
  assert.match(wrong({ holes: [{ ...well, below: { view: 'cellar', room: 'den' } }] }), /needs the room "below" it/);
  assert.match(wrong({ holes: [well], things: [{ ...crate, at: [30, 30] }] }), /well: crate would fall into it/);
  assert.equal(wrong({ holes: [well], things: [{ ...crate, at: [30, 30], up: 2 }] }), '');
  assert.equal(wrong({ holes: [well], things: [{ ...crate, at: [70, 70] }] }), '');
});
test('the staircase of Sanbi Castle goes up to the second floor, right under the opening in it', () => {
  const stairs = read<Shape>('models/shapes/castle-staircase.json'),
    { metres_per_unit: metres } = read<{ metres_per_unit: number }>('views/sides/sanbi-castle-1.json'),
    [thing] = read<Place>('models/places/sanbi-castle-1.json').things.filter((t) => t.kind === 'stairs'),
    [hole] = read<Place>('models/places/sanbi-castle-2.json').holes!,
    steps = stairs.parts.filter((p) => p.id.startsWith('step-')) as Box[],
    tops = steps.map((p) => p.at![1] + p.size[1]);
  // The last step up is the floor of the second storey, 4 metres high.
  tops.push(4);
  tops.slice(1).forEach((y, n) => assert.ok(Math.abs(y - tops[n] - 4 / tops.length) < 0.01, `step ${n + 2}`));
  for (const p of steps)
    for (const [i, j] of [
      [-1, -1],
      [1, 1],
    ]) {
      const x = thing.at![0] + (p.at![0] + (i * p.size[0]) / 2) / metres,
        y = thing.at![1] + (p.at![2] + (j * p.size[2]) / 2) / metres;
      assert.ok(x > hole.area[0][0] - 1 && x < hole.area[2][0] + 1, p.id);
      assert.ok(y > hole.area[0][1] - 1 && y < hole.area[2][1] + 1, p.id);
    }
});
/** The floors of the three towers, from the ground up. */
const TOWERS = ['southwest', 'south', 'southeast'].map((t) =>
  ['', '-2', '-3', '-4'].map((n) => `sanbi-castle-${t}${n}`),
);
/** The steps of a tower's stairs in its picture's units, each with how high its top is in metres. */
const stepsOf = (view: string): { id: string; outline: V2[]; top: number }[] => {
  const { metres_per_unit: metres } = read<{ metres_per_unit: number }>(`views/sides/${view}.json`),
    thing = read<Place>(`models/places/${view}.json`).things.find((t) => t.kind === 'stairs')!,
    { parts } = read<Shape>(`models/shapes/${thing.model}.json`);
  return (parts.filter((p) => p.id.startsWith('step-')) as Sheet[]).map((p) => ({
    id: `${view}, ${p.id}`,
    outline: p.outline.map(([x, z]): V2 => [thing.at![0] + x / metres, thing.at![1] + z / metres]),
    top: p.at![1] + p.thick / 2,
  }));
};
const middle = (area: V2[]): V2 => [0, 1].map((k) => area.reduce((sum, q) => sum + q[k], 0) / area.length) as V2;

test('the stairs of each tower go up to the next floor, in equal steps, right under the opening in it', () => {
  for (const tower of TOWERS)
    for (const [n, view] of tower.slice(0, -1).entries()) {
      const steps = stepsOf(view),
        [hole] = read<Place>(`models/places/${tower[n + 1]}.json`).holes!;
      assert.equal(hole.below.view, view);
      steps.forEach((s, k) => assert.ok(Math.abs(s.top - (4 * (k + 1)) / steps.length) < 0.01, s.id));
      // Where a head would hit the floor above, that floor is open.
      for (const s of steps.filter((q) => q.top > 1.8)) assert.ok(inside(middle(s.outline), hole.area), s.id);
    }
});
test('the stairs of a tower leave room for a head in front of the large door', () => {
  for (const [view] of TOWERS) {
    const [door] = read<Place>(`models/places/${view}.json`).openings!.filter((o) => o.door);
    for (const s of stepsOf(view))
      if (s.outline.some(([x, y]) => Math.abs(x - door.at[0]) < 45 && y < door.at[1] + 100))
        assert.ok(s.top > 2.5, s.id);
  }
});
test('every door in a tower that leads to a room nobody has told of is shut', () => {
  for (const view of TOWERS.flat()) {
    const { openings: all, told } = read<Place>(`models/places/${view}.json`);
    for (const o of all!.filter((q) => q.kind === 'door'))
      assert.equal(o.shut ?? false, o.rooms.length === 1 && !o.door, `${view}: ${o.id}`);
    if (told.length === 1 && told[0] === 'common') assert.equal(all!.filter((o) => o.shut).length, 2, view);
  }
});
test('the four ways a wall can look', () => {
  assert.deepEqual([0, 90, 180, 270].map(step), [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ]);
});
test('the windows and doors of Sanbi Castle are as large as their models', () => {
  const { models } = read<{ models: { id: string; box: [number[], number[]] }[] }>('models/made/index.json');
  for (const view of ['sanbi-castle-1', 'sanbi-castle-2', ...TOWERS.flat()]) {
    const { openings: all } = read<Place>(`models/places/${view}.json`);
    assert.ok(all?.length);
    for (const o of all) {
      const [low, high] = models.find((m) => m.id === o.model)!.box;
      assert.deepEqual(
        [0, 1].map((k) => Math.round((high[k] - low[k]) * 100) / 100),
        o.size.slice(0, 2),
        o.id,
      );
    }
  }
});
