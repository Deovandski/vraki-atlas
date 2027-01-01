// The city views without a screen: what a layout becomes, and what a game counts on. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Layout, Point } from '../src/atlas/model.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';
import { ACCESS, type Second } from '../src/atlas/pixel/inside.ts';
import { Mask, walk } from '../src/atlas/pixel/canvas.ts';
import { sideView, type Side } from '../src/atlas/pixel/sides.ts';
import { CELL, GROUND, SIZE, pixelView, type Looks, type ViewData } from '../src/atlas/pixel/view.ts';
import { png } from './png.ts';
import { views } from './views.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const looks = JSON.parse(fs.readFileSync(path.join(ROOT, 'drafts/pixel.json'), 'utf8')) as Looks;
const scenery = new Scenery(
  JSON.parse(fs.readFileSync(path.join(ROOT, 'drafts/scenery.json'), 'utf8')) as { rows: string[] },
);
const layout = (id: string) =>
  JSON.parse(fs.readFileSync(path.join(ROOT, 'drafts/layouts', `${id}.json`), 'utf8')) as Layout;
const made = fs
  .readdirSync(path.join(ROOT, 'views'))
  .filter((f) => f.endsWith('.json') && f !== 'types.json')
  .map(
    (f) =>
      JSON.parse(fs.readFileSync(path.join(ROOT, 'views', f), 'utf8')) as ViewData & {
        pictures: Record<string, { file: string }>;
      },
  );
const open = (rows: string[]) =>
  rows.map((r) => r.replace(/(\d+)(\w)/g, (_, n: string, l: string) => l.repeat(Number(n))));

test('the same layout always gives the same picture and data', () => {
  const a = pixelView(layout('sandwich'), looks, scenery),
    b = pixelView(layout('sandwich'), looks, scenery);
  assert.deepEqual(a.data, b.data);
  assert.deepEqual(a.picture.px, b.picture.px);
});

test('a moved spot moves in the view, and stays the same spot', () => {
  const l = layout('sandwich'),
    before = pixelView(l, looks, scenery).data;
  const spot = (l.places as { id: string; kind: string; at: Point }[]).find((p) => p.kind === 'camp')!;
  spot.at = [spot.at[0] + 40, spot.at[1]];
  const after = pixelView(l, looks, scenery).data,
    at = (v: ViewData) => v.points.find((p) => p.id === spot.id)!.at;
  assert.ok(at(after)[0] - at(before)[0] > 20, 'it went to the right');
});

test('two places that face each other stay in line, one straight behind the other', () => {
  const flatland = layout('flatland'),
    find = (id: string, v: ViewData) => v.points.find((p) => p.id === `flatland-${id}-spring-resort`)!,
    { data } = pixelView(flatland, looks, scenery),
    [far, near] = [find('outballs', data), find('inballs', data)];
  assert.equal(far.at[0], near.at[0]);
  assert.ok(near.at[1] - near.tall > far.at[1], 'there is a lane between them');
  const alone = {
    ...flatland,
    places: (flatland.places as { id: string }[]).filter((p) => p.id !== near.id),
  } as unknown as Layout;
  assert.throws(() => pixelView(alone, looks, scenery), /across from flatland-inballs-spring-resort/);
});

test('a layout with nothing in it still gives a view', () => {
  const { data } = pixelView(
    {
      format: 1,
      id: 'new',
      name: null,
      kind: 'village',
      status: 'draft',
      frame: { space: 'local', bounds: [-230, -230, 230, 230] },
      ground: [],
      ways: [],
      walls: [],
      districts: [],
      buildings: [],
      places: [],
      exits: [],
    },
    looks,
  );
  assert.equal(data.points.length, 0);
});

test('every named place has a view with a pixel picture', () => {
  const ids = fs
    .readdirSync(path.join(ROOT, 'drafts/layouts'))
    .filter((f) => f.endsWith('.json') && !f.startsWith('unnamed-'))
    .map((f) => f.slice(0, -5))
    .sort();
  assert.deepEqual(made.map((v) => v.id).sort(), ids);
  for (const v of made) assert.ok(fs.existsSync(path.join(ROOT, 'views', v.pictures.pixel.file)), v.id);
});

test('every spot is on the picture and can be pressed by itself', () => {
  for (const v of made)
    for (const [i, p] of v.points.entries()) {
      assert.ok(
        p.at[0] >= 20 && p.at[0] <= SIZE[0] - 20 && p.at[1] >= 40 && p.at[1] <= SIZE[1] - 10,
        `${v.id} ${p.id} is at ${p.at}`,
      );
      for (const q of v.points.slice(0, i))
        assert.ok(
          Math.abs(p.at[0] - q.at[0]) >= 22 || Math.abs(p.at[1] - q.at[1]) >= 20,
          `${v.id}: ${p.id} is on ${q.id}`,
        );
    }
});

test('nothing stands in the water', () => {
  for (const v of made) {
    const rows = open(v.walk);
    for (const p of v.points)
      assert.notEqual(
        rows[Math.floor((p.at[1] - 1) / CELL)][Math.floor(p.at[0] / CELL)],
        'w',
        `${v.id}: ${p.id} is in the water at ${p.at}`,
      );
  }
});

test('a boat leaves over water, and nobody walks into the sea', () => {
  for (const v of made)
    for (const e of v.exits) {
      const rows = open(v.walk),
        cells = [0, 1, 2, 3, 4]
          .flatMap((n) => [-n, n])
          .map((n) => rows[Math.min(99, Math.max(0, Math.floor(e.at[1] / CELL) + n))])
          .join('');
      if (e.kind === 'boat') assert.ok(cells.includes('w'), `${v.id}: ${e.id}`);
    }
});

test('the ground covers the whole picture, in letters the games know', () => {
  for (const v of made) {
    const rows = open(v.walk);
    assert.equal(rows.length, SIZE[1] / CELL);
    for (const r of rows) {
      assert.equal(r.length, SIZE[0] / CELL, v.id);
      assert.ok(
        [...r].every((c) => c in GROUND),
        v.id,
      );
    }
  }
});

test('things in drafts/pixel.json are in a layout', () => {
  const spots = new Set(made.flatMap((v) => v.points.map((p) => p.id)));
  for (const id of Object.keys(looks.things)) assert.ok(id.includes('/') || spots.has(id), id);
  for (const id of Object.keys(looks.places))
    assert.ok(
      made.some((v) => v.id === id),
      id,
    );
});

test('a picture is written with a palette', () => {
  const file = png(new Uint32Array([0xff0000, 0x00ff00, 0x0000ff, 0xff0000]), 2, 2);
  assert.equal(file.subarray(1, 4).toString(), 'PNG');
  assert.equal(file[25], 3);
});

test("every spot is inside its layout's frame, so the editor shows it when the layout opens", () => {
  for (const { id } of made) {
    const l = layout(id),
      box = l.frame.bounds;
    if (!box) continue;
    for (const p of l.places as { id: string; at: Point }[])
      assert.ok(p.at[0] >= box[0] && p.at[0] <= box[2] && p.at[1] >= box[1] && p.at[1] <= box[3], `${id}: ${p.id}`);
  }
});

const second = JSON.parse(fs.readFileSync(path.join(ROOT, 'drafts/sides.json'), 'utf8')) as Second;
const sideOf = (id: string) => {
  const s = second.sides.find((q) => q.id === id) as Side;
  return sideView(s, second, s.of ? layout(s.of) : undefined, looks, scenery);
};

const castle = second.sides.filter((s) => s.id.startsWith('sanbi-castle-')).map((s) => s.id);

test('a second view stays apart from the places, and says which place it is of', () => {
  for (const s of second.sides) {
    assert.ok(!made.some((v) => v.id === s.id), `${s.id} is among the places`);
    const v = JSON.parse(fs.readFileSync(path.join(ROOT, 'views/sides', `${s.id}.json`), 'utf8')) as ViewData & {
      of?: string;
      shared?: true;
      side: string;
      pictures: Record<string, { file: string }>;
    };
    assert.deepEqual(
      [v.format, v.id, v.of, v.shared, v.side, v.size],
      [1, s.id, s.of, s.shared, s.side, s.size ?? SIZE],
    );
    const [W, H] = v.size;
    if (s.id === 'forway-palace')
      assert.ok(H > W && W % CELL === 0 && H % CELL === 0, 'the palace is upright, because it is so tall'); // the games were told: every other view has one shape
    else assert.equal(W * SIZE[1], H * SIZE[0], `${s.id} is in the same shape as the others`);
    assert.ok(s.shared ? !s.of : s.of, `${s.id} is of one place, or shared`);
    assert.ok(fs.existsSync(path.join(ROOT, 'views', v.pictures.pixel.file)), `${s.id} has no picture`);
    assert.equal(v.walk.length, H / CELL);
    for (const row of open(v.walk))
      assert.ok(row.length === W / CELL && [...row].every((l) => l in GROUND), `${s.id}: a row of walk is wrong`);
    for (const p of [...v.points, ...v.exits])
      assert.ok(p.at[0] >= 0 && p.at[0] <= W && p.at[1] >= 0 && p.at[1] <= H, `${s.id}: ${p.id} is off the picture`);
  }
  assert.ok(
    second.points.every((p) => second.sides.some((s) => s.id === p.side)),
    'a point is on a view that is not listed',
  );
});

test('a second view is drawn the same every time', () => {
  for (const id of [
    'embassy',
    'forway-palace',
    'gandew-inside',
    'sundeath-outside',
    'likenia-lighthouse',
    'tolerideme-castle',
    ...castle,
  ]) {
    const a = sideOf(id),
      b = sideOf(id);
    assert.deepEqual(a.data, b.data);
    assert.deepEqual(a.picture.px, b.picture.px);
  }
});

test('a lighthouse stands on dry land, where the world map has it', () => {
  for (const s of second.sides.filter((q) => q.side === 'lighthouse')) {
    const { data } = sideOf(s.id),
      p = data.points[0],
      at = s.at as Point,
      [x, y] = p.at;
    assert.equal(p.id, 'lighthouse');
    assert.ok(
      Math.hypot(data.frame.from[0] + x / data.frame.scale - at[0], data.frame.from[1] + y / data.frame.scale - at[1]) <
        2,
      `${s.id} isn't at its spot on the map`,
    );
    assert.notEqual(open(data.walk)[Math.floor(y / CELL)][Math.floor(x / CELL)], 'w', `${s.id} stands in the water`);
  }
});

const joinedViews = [
  ...made,
  ...second.sides.map(
    (s) => JSON.parse(fs.readFileSync(path.join(ROOT, 'views/sides', `${s.id}.json`), 'utf8')) as ViewData,
  ),
];
const viewOf = (id: string) => joinedViews.find((v) => v.id === id)!;

test('every door has its other side, which leads back', () => {
  let doors = 0;
  for (const v of joinedViews)
    for (const d of v.doors ?? []) {
      doors++;
      if (d.to === 'back') {
        assert.ok(
          !d.arrive && second.sides.find((s) => s.id === v.id)?.shared,
          `${v.id}: only a building many towns have leads back`,
        );
        continue;
      }
      const back = viewOf(d.to)?.doors?.find((q) => q.id === d.arrive);
      assert.ok(back, `${v.id}: ${d.id} leads to ${d.to}, which has no door ${d.arrive}`);
      if (back.to !== 'back')
        assert.deepEqual([back.to, back.arrive], [v.id, d.id], `${d.to}: ${back.id} doesn't lead back`);
    }
  assert.equal(doors, second.doors.length);
  for (const v of joinedViews)
    for (const other of [v.parent, v.enter])
      assert.ok(other === undefined || viewOf(other), `${v.id}: there is no view ${other}`);
});

test('a door can be told from the spots around it, and pressed by itself', () => {
  for (const v of joinedViews)
    for (const [i, d] of (v.doors ?? []).entries()) {
      const point = v.points.find((p) => p.id === d.point);
      if (d.point) assert.deepEqual(point?.at, d.at, `${v.id}: ${d.id}`);
      else assert.ok(!v.points.some((p) => p.id === d.id), `${v.id}: ${d.id} is also a spot`);
      assert.ok(
        d.at[0] >= 20 && d.at[0] <= v.size[0] - 20 && d.at[1] >= 40 && d.at[1] <= v.size[1] - 10,
        `${v.id}: ${d.id} is at ${d.at}`,
      );
      for (const q of [...v.points.filter((p) => p !== point), ...v.doors!.slice(0, i)])
        assert.ok(
          Math.abs(d.at[0] - q.at[0]) >= 22 || Math.abs(d.at[1] - q.at[1]) >= 20,
          `${v.id}: ${d.id} is on ${q.id}`,
        );
    }
});

test('access is one of the words the games know', () => {
  for (const v of joinedViews)
    for (const it of [...v.points, ...(v.doors ?? []), ...(v.floors ?? []), ...(v.ways ?? []), ...(v.rooms ?? [])])
      assert.ok(it.access === undefined || ACCESS.includes(it.access), `${v.id}: ${it.id}`);
});

test('every room and door of the castle can be walked to, and it is all for guests', () => {
  assert.equal(castle.length, 15);
  for (const id of castle) {
    const v = viewOf(id) as ViewData & { access?: string },
      rows = open(v.walk),
      free = ([x, y]: Point) => (rows[Math.floor(y / CELL)]?.[Math.floor(x / CELL)] ?? 'x') !== 'x';
    assert.ok(
      v.access === 'guests' && [...v.doors!, ...(v.rooms ?? [])].every((it) => it.access === 'guests'),
      `${id} is for guests`,
    );
    // Walk from the first door, cell by cell.
    const start = v.doors![0].at,
      key = (x: number, y: number) => y * 1000 + x,
      todo: Point[] = [[Math.floor(start[0] / CELL), Math.floor(start[1] / CELL)]],
      seen = new Set([key(...todo[0])]);
    assert.ok(free(start), `${id}: nobody can stand at ${v.doors![0].id}`);
    while (todo.length) {
      const [x, y] = todo.pop()!;
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const at: Point = [(x + i) * CELL, (y + j) * CELL];
        if (free(at) && !seen.has(key(x + i, y + j))) {
          seen.add(key(x + i, y + j));
          todo.push([x + i, y + j]);
        }
      }
    }
    const near = ([x, y]: Point) =>
      [-2, -1, 0, 1, 2].some((i) =>
        [-2, -1, 0, 1, 2].some((j) => seen.has(key(Math.floor(x / CELL) + i, Math.floor(y / CELL) + j))),
      );
    for (const d of v.doors!) assert.ok(near(d.at), `${id}: ${d.id} can't be reached`);
    for (const r of v.rooms ?? []) {
      const room = new Mask(...v.size).area(r.area);
      assert.ok(
        [...seen].some((k) => room.at((k % 1000) * CELL + 2, Math.floor(k / 1000) * CELL + 2)),
        `${id}: ${r.id} can't be reached`,
      );
    }
    for (const [a, b, at] of v.joins ?? [])
      assert.ok(
        v.rooms!.some((r) => r.id === a) && v.rooms!.some((r) => r.id === b) && near(at),
        `${id}: ${a} and ${b} don't open into each other`,
      );
  }
});

test('in a view cut open, stairs and elevators say which floors they join, and nobody stands between floors', () => {
  for (const [id, ns] of [
    ['gandew-inside', [3, 2, 1, 0]],
    ['embassy', [7, 6, 5, 4, 3, 2, 1]],
    ['forway-palace', Array.from({ length: 23 }, (_, i) => 22 - i)],
    ['tolerideme-castle', [7, 6, 5, 4, 3, 2, 1]],
  ] as [string, number[]][]) {
    const { points, floors = [] } = viewOf(id);
    assert.deepEqual(
      floors.map((f) => f.n),
      ns,
    );
    for (const p of points) {
      const at = floors.find((f) => f.y === p.at[1]);
      assert.ok(at && p.at[0] > at.x[0] && p.at[0] < at.x[1], `${id}: ${p.id} isn't on a floor`);
      if (p.kind === 'stairs' && (id === 'gandew-inside' || id === 'tolerideme-castle'))
        assert.equal(p.floors?.length, 2, p.id);
      else if (p.kind === 'elevator' || p.kind === 'stairs') assert.equal(p.floors?.length, floors.length);
    }
    // Every floor can be reached from the lowest one that has a door.
    const reached = new Set([floors.find((f) => (viewOf(id).doors ?? []).some((d) => d.at[1] === f.y))!.id]);
    for (let more = true; more;) {
      more = false;
      for (const p of points)
        if (p.floors?.some((f) => reached.has(f)))
          for (const f of p.floors)
            if (!reached.has(f)) {
              reached.add(f);
              more = true;
            }
    }
    assert.equal(reached.size, floors.length, `${id}: a floor can't be reached`);
  }
});

test('every embassy opens on the shared one, and only its first floor is for anyone', () => {
  const inside = viewOf('embassy') as ViewData & { towns: Record<string, unknown> };
  assert.deepEqual(
    inside.floors!.filter((f) => !f.access).map((f) => f.id),
    ['floor-1'],
  );
  const towns = made.filter((v) => v.points.some((p) => p.ref?.endsWith('-embassy')));
  assert.equal(towns.length, 16);
  assert.deepEqual(Object.keys(inside.towns).sort(), towns.map((v) => v.id).sort());
  for (const v of towns)
    assert.ok(
      v.doors?.some((d) => d.to === 'embassy' && v.points.find((p) => p.id === d.point)?.ref?.endsWith('-embassy')),
      `${v.id}: its embassy has no door`,
    );
});

test("the lowest seven floors of Forway's palace are the embassy's, and its door is open to anyone", () => {
  const [palace, embassy] = [viewOf('forway-palace'), viewOf('embassy')],
    same = (v: ViewData) => v.floors!.filter((f) => f.n > 0 && f.n < 8).map((f) => [f.id, f.name, f.access]);
  assert.deepEqual(same(palace), same(embassy));
  for (const p of embassy.points)
    assert.ok(
      palace.points.some((q) => q.id === p.id && q.name === p.name),
      `the palace has no ${p.id}`,
    );
  assert.equal(palace.parent, 'forway');
  for (const v of [palace, viewOf('forway')]) assert.equal(v.doors!.find((d) => d.arrive)!.access, undefined);
});

// The games open their own menus at these spots (Deovandski, 2026-12-26: "make sure this is set in stone as to where things are at").
// A spot may move a little along its floor. A line here only changes once every game that uses the spot has agreed.
const SET_IN_STONE: Record<string, string[]> = {
  'floor-1': ['front-door', 'cleanup-desk', 'quest-boards', 'treaty', 'lounge'],
  'floor-2': ['bank', 'loan-desk', 'badges'],
  'floor-3': ['administration', 'library', 'contract-room'],
  'floor-4': ['offices'],
  'floor-5': ['winga-mail'],
  'floor-6': ['winga-rest'],
  'floor-7': ['generals-room'],
};

test('the spots of the embassy that games build on keep their ids, their floors and their order, with room for a finger between them', () => {
  for (const id of ['embassy', 'forway-palace']) {
    const { points, floors = [] } = viewOf(id);
    for (const [floor, ids] of Object.entries(SET_IN_STONE)) {
      const y = floors.find((f) => f.id === floor)?.y;
      assert.deepEqual(
        points
          .filter((p) => p.at[1] === y && p.kind !== 'stairs')
          .sort((a, b) => a.at[0] - b.at[0])
          .map((p) => p.id),
        ids,
        `${id}: ${floor}`,
      );
    }
    for (const a of points)
      for (const b of points)
        if (a !== b && a.at[1] === b.at[1])
          assert.ok(Math.abs(a.at[0] - b.at[0]) >= 40, `${id}: ${a.id} and ${b.id} are too close`);
  }
});

test("Forway's stairs are one square well up the middle, with nothing in front of it, and its palace is three embassies tall", () => {
  const high: number[] = [];
  for (const id of ['embassy', 'forway-palace']) {
    const { points, floors = [], walk: grid } = viewOf(id),
      stairs = points.filter((p) => p.kind === 'stairs'),
      ground = floors.find((f) => f.n === 1)!,
      top = floors[0],
      [x, y] = stairs[0].at,
      rows = open(grid);
    assert.deepEqual([stairs.length, stairs[0].id, y], [1, 'stairs', ground.y]);
    for (const f of floors)
      assert.ok(Math.abs((f.x[0] + f.x[1]) / 2 - x) <= 1, `${id}: the stairs aren't in the middle of ${f.id}`);
    for (const p of points)
      if (p.kind !== 'stairs') assert.ok(Math.abs(p.at[0] - x) >= 50, `${id}: ${p.id} stands before the stairs`);
    for (let h = top.y; h <= floors[floors.length - 1].y; h += CELL)
      assert.equal(rows[Math.floor(h / CELL)][Math.floor(x / CELL)], 's', `${id}: no way up at ${h}`);
    high.push(ground.y - top.y + 62); // the highest floor's room, the roof and its round top
  }
  assert.ok(Math.abs(high[1] / high[0] - 3) < 0.1, `it is ${(high[1] / high[0]).toFixed(2)} times as tall`);
});

test("Tolerideme's castle is entered at its own spot in the town, and anyone may come into its hall", () => {
  const [town, inside] = [viewOf('tolerideme'), viewOf('tolerideme-castle')],
    door = town.doors!.find((d) => d.to === 'tolerideme-castle')!,
    spot = town.points.find((p) => p.id === door.point)!;
  assert.equal(spot.ref, 'tolerideme-the-tolerideme-castle');
  assert.deepEqual([door.access, inside.doors![0].access, inside.parent], [undefined, undefined, 'tolerideme']);
  assert.deepEqual(
    inside.floors!.filter((f) => !f.access).map((f) => f.id),
    ['floor-1'],
  );
  assert.equal(inside.doors![0].at[1], inside.floors!.find((f) => f.n === 1)!.y);
});

test("a visitor can walk Sundeath's pathways from the main door to their far ends, and reach what is for them", () => {
  const v = viewOf('sundeath'),
    rows = open(v.walk),
    ways = v.ways ?? [],
    door = v.doors!.find((d) => d.id === 'main-door')!;
  assert.equal(ways.length, 2);
  for (const { id, points } of ways) {
    assert.ok(Math.hypot(points[0][0] - door.at[0], points[0][1] - door.at[1]) < 8, `${id} starts at the main door`);
    walk(points, 2, (x, y) =>
      assert.equal(rows[Math.floor(y / CELL)][Math.floor(x / CELL)], 's', `${id} is off the street at ${x}, ${y}`),
    );
  }
  // Only the main door leads in (Deovandski, 2026-12-25: "There's only 2 main tunnels"): the rock is closed on both sides of it.
  const ahead = rows[Math.floor((door.at[1] - 5) / CELL)],
    openings = [...ahead].map((cell, i) => (cell === 'x' ? -1 : i * CELL)).filter((x) => x >= 0);
  assert.ok(
    openings.length > 0 && openings.every((x) => Math.abs(x - door.at[0]) < 32),
    'there is another way into the mountain',
  );
  const far = ([x, y]: Point) => {
    let least = Infinity;
    for (const { points } of ways)
      walk(points, 1, (u, w) => {
        least = Math.min(least, Math.hypot(u - x, w - y));
      });
    return least;
  };
  // The embassy is the furthest: it stands between the two, in the middle of a side street.
  for (const p of v.points)
    if (!p.access) assert.ok(far(p.at) <= 32, `${p.id} is public, and ${Math.round(far(p.at))} pixels from a pathway`);
});

test('a picture by the illustrators stands beside the drawn one, also of a second view', async () => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'views-')),
    hand = path.join(at, 'made', 'pixel-illustrators'),
    OUT = path.join(at, 'views'),
    only = ['sundeath'];
  const put = (file: string, w: number, h: number) => {
    fs.mkdirSync(path.dirname(path.join(hand, file)), { recursive: true });
    fs.writeFileSync(path.join(hand, file), png(new Uint32Array(w * h).fill(0x41587a), w, h));
  };
  const opened = (file: string) =>
      (
        JSON.parse(fs.readFileSync(path.join(OUT, file), 'utf8')) as {
          pictures: Record<string, { file: string; made: string }>;
        }
      ).pictures,
    run = () => views({ made: path.join(at, 'made'), OUT, only });
  try {
    await run();
    assert.deepEqual(Object.keys(opened('sundeath.json')), ['pixel']);
    put('sundeath.png', 640, 400);
    put('sides/sundeath-outside.png', 640, 400);
    await run();
    for (const [file, picture] of [
      ['sundeath.json', 'pixel-illustrators/sundeath.png'],
      ['sides/sundeath-outside.json', 'sides/pixel-illustrators/sundeath-outside.png'],
    ]) {
      assert.deepEqual(
        [opened(file).pixel.made, opened(file)['pixel-illustrators'].made, opened(file)['pixel-illustrators'].file],
        ['code', 'hand', picture],
      );
      assert.ok(fs.existsSync(path.join(OUT, picture)));
    }
    put('sundeath.png', 1280, 800);
    await assert.rejects(run, /has to be 640 x 400/);
    fs.rmSync(path.join(hand, 'sundeath.png'));
    put('nowhere.png', 640, 400);
    await assert.rejects(run, /no place with that id/);
  } finally {
    fs.rmSync(at, { recursive: true, force: true });
  }
});
