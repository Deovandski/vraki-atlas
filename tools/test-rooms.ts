// How the rooms of models/places/ look, their windows and doors, and the guards in them. Run with `npm test`.
// The made-up rooms here are not lore.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Place, V2 } from '../src/models/model.ts';
import {
  roomProblems,
  step,
  surfaceOf,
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
});
test('every way through a wall has a door, and nothing stands in front of it', () => {
  assert.match(wrong({ openings: [OUT, PANE] }), /hall and den meet, and there is no door between them/);
  assert.match(wrong({ openings: [WAY, PANE] }), /the door "out" needs one opening/);
  assert.match(openings({ at: [104, 80] }, WAY), /den and hall don't meet there/);
  assert.match(openings({ faces: 270 }, WAY), /doesn't look into den/);
  assert.match(openings({ door: 'cellar' }, OUT), /the view has no door called "cellar"/);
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
  for (const floor of [1, 2]) {
    const { openings: all } = read<Place>(`models/places/sanbi-castle-${floor}.json`);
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
