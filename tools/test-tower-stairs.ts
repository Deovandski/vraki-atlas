// Whether somebody gets up and down the stairs of Sanbi Castle's towers. Run with `npm test`.
// In the towers of 8 metres the wall of the rooms stood 33 centimetres from the first step (Vraki-wanderer, issue 126).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inside } from '../src/atlas/districts.ts';
import type { Place, Shape, Sheet, Solid, V2 } from '../src/models/model.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')) as T;
/** Metres: half as wide as somebody who walks, how tall they are, how high they step, and how high a storey is. */
const HALF = 0.35,
  TALL = 1.8,
  STEP = 0.45,
  STOREY = 4;
/** Everything is in metres here, from the top left corner of the view. */
interface Floor {
  view: string;
  room: V2[];
  hole?: V2[];
  up?: Flight;
  came?: Flight;
}
interface Flight {
  steps: { at: V2; outline: V2[]; top: number }[];
  solid: Solid[];
}
const middle = (area: V2[]): V2 => [0, 1].map((k) => area.reduce((sum, q) => sum + q[k], 0) / area.length) as V2;

function flight(place: Place, metres: number): Flight | undefined {
  const thing = place.things.find((t) => t.kind === 'stairs');
  if (!thing) return undefined;
  const shape = read<Shape>(`models/shapes/${thing.model}.json`),
    on = ([x, z]: V2): V2 => [thing.at![0] * metres + x, thing.at![1] * metres + z];
  return {
    steps: (shape.parts.filter((p) => p.id.startsWith('step-')) as Sheet[]).map((p) => ({
      at: on(middle(p.outline as V2[])),
      outline: (p.outline as V2[]).map(on),
      top: p.at![1] + p.thick / 2,
    })),
    solid: shape.solid.map((s) => ({ ...s, at: on(s.at as V2) })),
  };
}
function floor(view: string): Floor {
  const { metres_per_unit: metres, rooms } = read<{
      metres_per_unit: number;
      rooms: { id: string; area: V2[] }[];
    }>(`views/sides/${view}.json`),
    place = read<Place>(`models/places/${view}.json`),
    size = (area: V2[]): V2[] => area.map(([x, y]) => [x * metres, y * metres]),
    [hole] = place.holes ?? [];
  return {
    view,
    room: size(rooms.find((r) => r.id === (hole?.room ?? 'main'))!.area),
    hole: hole && size(hole.area),
    up: flight(place, metres),
    came: hole && flight(read<Place>(`models/places/${hole.below.view}.json`), metres),
  };
}
/** How far a spot is from the side of a body that stands on the ground, 0 inside of it. */
function away({ at, size, turn = 0 }: Solid, [x, y]: V2): number {
  const a = (turn * Math.PI) / 180,
    [dx, dy] = [x - at[0], y - at[1]],
    u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - size[0] / 2,
    v = Math.abs(dy * Math.cos(a) - dx * Math.sin(a)) - size[2] / 2;
  return Math.hypot(Math.max(u, 0), Math.max(v, 0));
}
/** Whether somebody whose feet are at `high` bumps into something there. */
const bumps = (solid: Solid[], at: V2, high: number): boolean =>
  solid.some(
    ({ up = 0, ...s }) => up < high + TALL && up + s.size[1] > high + STEP && away({ ...s, up }, at) < HALF - 0.01,
  );
/** How far a spot is from the walls of its room. */
const toWall = (room: V2[], [x, y]: V2): number =>
  Math.min(
    ...room.map(([ax, ay], i) => {
      const [bx, by] = room[(i + 1) % room.length],
        [w, h] = [bx - ax, by - ay],
        t = Math.max(0, Math.min(1, ((x - ax) * w + (y - ay) * h) / (w * w + h * h)));
      return Math.hypot(x - ax - t * w, y - ay - t * h);
    }),
  );
/** Whether one can walk from one spot of a floor to another, 5 centimetres at a time. */
function leads({ room, hole, up, came }: Floor, from: V2, to: V2): boolean {
  const free = (p: V2): boolean =>
      inside(p, room) &&
      toWall(room, p) >= HALF &&
      // The last steps are as high as the floor, or nearly.
      !(hole && inside(p, hole) && !came?.steps.slice(-2).some((q) => inside(p, q.outline))) &&
      !(up && bumps(up.solid, p, 0)) &&
      !(came && bumps(came.solid, p, STOREY)),
    spot = (i: number, j: number): V2 => [from[0] + i * 0.05, from[1] + j * 0.05],
    seen = new Set(['0,0']),
    todo: V2[] = [[0, 0]];
  for (const [i, j] of todo) {
    if (Math.hypot(spot(i, j)[0] - to[0], spot(i, j)[1] - to[1]) < 0.05) return true;
    for (const [a, b] of [
      [i + 1, j],
      [i - 1, j],
      [i, j + 1],
      [i, j - 1],
    ])
      if (!seen.has(`${a},${b}`) && (free(spot(a, b)) || Math.hypot(a, b) < 3)) {
        seen.add(`${a},${b}`);
        todo.push([a, b]);
      }
  }
  return false;
}
/** The spot on the floor as far before the first step, or behind the last, as `far` says. */
const beyond = ({ at: [ax, ay] }: { at: V2 }, { at: [bx, by] }: { at: V2 }, far: number): V2 => {
  const long = Math.hypot(bx - ax, by - ay);
  return [bx + ((bx - ax) / long) * far, by + ((by - ay) / long) * far];
};

const FLOORS = ['southwest', 'south', 'southeast'].flatMap((t) =>
  ['', '-2', '-3', '-4'].map((n) => floor(`sanbi-castle-${t}${n}`)),
);

test('nothing is in the way of somebody on the stairs of a tower', () => {
  for (const { view, up } of FLOORS)
    up?.steps.forEach(({ at, top }, n) => assert.ok(!bumps(up.solid, at, top), `${view}, step ${n + 1}`));
});
test('there is more than a metre between the stairs of a tower and the wall of the rooms', () => {
  for (const { view, up, room } of FLOORS.filter((f) => f.hole))
    if (up) {
      // The round wall is in short pieces, and the walls of the rooms are long.
      const walls = room.filter((p, i) => Math.hypot(...p.map((v, k) => v - room[(i + 1) % room.length][k])) > 2),
        south = Math.max(...walls.map(([, y]) => y)),
        free = south - Math.max(...up.steps[0].outline.map(([, y]) => y));
      assert.ok(walls.length && free > 1, `${view}: ${free.toFixed(2)} metres`);
    }
});
test('one can step off the stairs of a tower and walk to the next flight', () => {
  for (const f of FLOORS.filter((q) => q.came)) {
    const { steps, solid } = f.came!,
      last = steps.at(-1)!;
    // Straight ahead from the last step, nothing is in the way for the first metre.
    for (let far = 0; far <= 1; far += 0.05) {
      const at = beyond(steps.at(-2)!, last, far);
      if (toWall(f.room, at) < HALF) break;
      assert.ok(!bumps(solid, at, STOREY), `${f.view}: ${far.toFixed(2)} metres past the last step`);
    }
    if (f.up) assert.ok(leads(f, last.at, beyond(f.up.steps[1], f.up.steps[0], HALF)), f.view);
  }
});
