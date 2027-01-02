// The heights and depths of the map: what every reader counts on, what the lore says, and what a brush does.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { applyFile, heightLines } from '../src/atlas/apply.ts';
import { Stroke, groundOf, nearest, type Brush } from '../src/atlas/brush.ts';
import { spotOf, type HeightChanges } from '../src/atlas/elevation.ts';
import type { ChangeFile, Item, Point } from '../src/atlas/model.ts';
import { Heights, LAND, colour, contour, fields, paint, waterOn, type ElevationFile } from '../src/atlas/relief.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';

const text = (file: string): string => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'),
  file = JSON.parse(text('elevation/made/elevation.json')) as ElevationFile & {
    examples: { x: number; y: number; metres: number }[];
  },
  rules = JSON.parse(text('elevation/elevation.json')),
  world = JSON.parse(text('world/world-map.json')),
  changes = JSON.parse(text('elevation/changes.json')) as HeightChanges,
  scenery = new Scenery(JSON.parse(text('drafts/scenery.json')));
const fresh = (): Heights => new Heights(structuredClone(file));
const h = fresh(),
  town = (id: string): number => file.places.find((p) => p.id === id)!.height;

test('the grid covers the whole map, half a square of the tracking grid apart', () => {
  assert.equal(file.format, 1);
  assert.equal(file.step, 10);
  assert.equal(file.ground.length, 201);
  assert.equal(file.water.length, 201);
  for (const [j, row] of file.ground.entries()) {
    assert.equal(row.length, 401, `row ${j}`);
    assert.ok(row.every(Number.isInteger), `row ${j}`);
    assert.match(file.water[j], /^[.sr1-9]{401}$/, `row ${j}`);
  }
});

test('land is above the sea, the sea floor below it, and every lake floor under its water', () => {
  for (let j = 0; j < h.high; j++)
    for (let i = 0; i < h.wide; i++) {
      const v = file.ground[j][i],
        w = file.water[j][i],
        spot = `${i * 10}, ${j * 10}: ${v}`;
      if (w === 's') assert.ok(v < 0, spot);
      else if (/\d/.test(w)) assert.ok(v < file.waters[Number(w) - 1].level, spot);
      else assert.ok(v > 0, spot);
    }
});

test('reading between the spots gives the examples, for a program in another language', () => {
  for (const { x, y, metres } of file.examples) assert.ok(Math.abs(h.at(x, y) - metres) < 0.06, `${x}, ${y}`);
});

test('the cliff around the Buhraies Plains is about 2 km, and no slope', () => {
  assert.ok(h.onTop(2278, 530));
  assert.ok(!h.onTop(2310, 640));
  const drops: number[] = [];
  for (const ring of file.cliffs[0].rings)
    for (const [n, [x, y]] of ring.entries()) {
      const [X, Y] = ring[(n + 1) % ring.length],
        far = Math.sqrt((X - x) ** 2 + (Y - y) ** 2);
      if (far < 8) continue;
      // a step to each side of the middle of this piece
      const [a, b] = [-1, 1].map((s): Point => [
        (x + X) / 2 + (s * 7 * (Y - y)) / far,
        (y + Y) / 2 - (s * 7 * (X - x)) / far,
      ]);
      if ([a, b].some(([p, q]) => p < 0 || q < 0 || p > 4000 || q > 2000) || h.onTop(...a) === h.onTop(...b)) continue;
      drops.push(Math.abs(h.at(...a) - h.at(...b)));
    }
  const mean = drops.reduce((p, q) => p + q, 0) / drops.length;
  assert.ok(drops.length > 30 && mean > 1700 && mean < 2300, `${Math.round(mean)} m over ${drops.length} pieces`);
});

test('the places are as Deovandski and the World Lore say', () => {
  // Deovandski, 2027-01-01: "Sanbi and Forway does not have much elevation. Neither cruros."
  for (const id of ['sanbi', 'forway', 'cruro']) if (!(id in changes)) assert.ok(town(id) < 150, `${id} ${town(id)}`);
  // "Aldemeri has some. Freeish and South around there too. A endless fog as well. Tasty leaf has some."
  for (const id of ['aldemeri', 'freeish', 'endlessfog', 'tastyleaf'])
    if (!(id in changes)) assert.ok(town(id) > 100 && town(id) < 500, `${id} ${town(id)}`);
  for (const p of world.places.filter((q: Item) => q.kind === 'city'))
    assert.ok(file.places.some((o) => o.id === p.id) || h.at(p.x, p.y) < -500, p.id);
});

test('the cliff runs between the two halves of Waterfall', () => {
  // Deovandski, 2027-01-01, asked about it: "Yes, ask them". The World Lore counts 10,764 steps of 20 cm between the two
  const levels = JSON.parse(text('drafts/layouts/waterfall.json')).districts as Item[],
    [upper, lower] = ['level-1', 'level-2'].map((id) => levels.find((l) => l.id === id)!);
  const corners = (l: Item): Point[] => l.points as Point[];
  for (const p of corners(upper)) assert.ok(h.onTop(...p), `upper city ${p}`);
  for (const p of corners(lower)) assert.ok(!h.onTop(...p), `lower city ${p}`);
  const middle = (l: Item): number => corners(l).reduce((sum, p) => sum + h.at(...p), 0) / corners(l).length;
  if (Object.keys(changes).some((k) => spotOf(k))) return; // brushed since
  assert.ok(Math.abs(middle(upper) - middle(lower) - Number(upper.height)) < 15, `${middle(upper)}, ${middle(lower)}`);
  // the town's own height is its lowest ground, which its levels are measured from
  assert.ok(Math.abs(town('waterfall') - middle(lower)) < 5);
});

test('the mountains are as high as the numbers on the map', () => {
  for (const { at, height, id } of file.peaks) {
    const top = h.at(...(at as Point));
    assert.ok(top <= height + 1 && top > height * 0.7, `${id}: ${top} for ${height}`);
  }
});

test('the snow of the Fuhrair Mountains is their highest part, and one piece along the crest', () => {
  // Deovandski, 2027-01-02: "the "snow" area has an intrusion from a "brow" area which should not happen", and "I would
  // expect it to be a bit more elevated"
  if (Object.keys(changes).some((k) => spotOf(k))) return; // brushed since
  const ridge = (id: string): Item => rules.ridges.find((r: Item) => r.id === id);
  const snow = Number(ridge('fuhrair-south').snow);
  for (let y = 0; y <= 1200; y += 10)
    for (let x = 950; x <= 1620; x += 10) {
      const on = scenery.at([x, y]),
        v = h.at(x, y);
      if (on === 'i') assert.ok(v > snow, `snow at ${x}, ${y}: ${v}`);
      else assert.ok(v < snow, `no snow at ${x}, ${y}: ${v}`);
    }
  for (const id of ['fuhrair-north', 'fuhrair-south']) {
    const line = ridge(id).line as [number, number, number][];
    for (const [n, a] of line.slice(0, -1).entries()) {
      const b = line[n + 1];
      for (let f = 0; f < 1; f += 0.1) {
        const [x, y, top] = a.map((v, k) => v + (b[k] - v) * f);
        if (top > snow + 300) assert.equal(scenery.at([x, y]), 'i', `${id} at ${Math.round(x)}, ${Math.round(y)}`);
      }
    }
  }
});

test('the Fuhrair Mountains are sharp, and the Nari Mountains round', () => {
  // Deovandski, 2027-01-02: "I would expect this kind of behavior of the nari mountains rather than where I am looking"
  const rugged = (zone: string): number => file.relief.find((r) => r.zone === zone)!.rugged;
  for (const r of file.relief) assert.ok(r.rugged >= 0 && r.rugged <= 1, r.zone);
  for (const zone of ['fuhrair-mountains-north', 'fuhrair-mountains-south'])
    assert.ok(rugged(zone) > 2 * rugged('nari-mountains'), zone);
});

test('every rule says how sure it is, and where it comes from', () => {
  for (const list of ['zones', 'plateaus', 'ridges', 'peaks', 'waters', 'seas', 'lifts', 'spots', 'places'])
    for (const it of rules[list]) {
      assert.ok(['drawn', 'stated', 'ruled', 'proposed'].includes(it.basis), `${list} ${it.id}`);
      assert.ok(it.source?.length > 5, `${list} ${it.id}`);
    }
  const zones = JSON.parse(text('world/zones.json')).zones.map((z: Item) => z.id);
  assert.deepEqual([...rules.zones, ...rules.seas].map((z: Item) => z.id).sort(), zones.sort());
});

test('every change is on a spot of the grid, or is a town', () => {
  for (const [field, v] of Object.entries(changes)) {
    if (field === 'id') continue;
    assert.ok(Number.isInteger(v), field);
    const spot = spotOf(field);
    if (spot) assert.ok(spot[0] % 10 === 0 && spot[1] % 10 === 0 && spot[0] <= 4000 && spot[1] <= 2000, field);
    else
      assert.ok(
        world.places.some((p: Item) => p.id === field),
        field,
      );
  }
});

const usual = (i: number): number => file.ground[Math.floor(i / h.wide)][i % h.wide],
  item = { id: 'heights' } as Item,
  stroke = (on: Heights, brush: Partial<Brush>, ...line: Point[]): HeightChanges => {
    const s = new Stroke(on, { tool: 'raise', reach: 40, metres: 100, ...brush }, line[0], usual);
    for (const p of line) s.to(p);
    return s.done(item);
  };

test('a stroke raises the ground once, however often it goes over it', () => {
  const once = stroke(fresh(), {}, [1763, 817]),
    thrice = stroke(fresh(), {}, [1763, 817], [1765, 818], [1763, 817]);
  const at = '1760-820',
    was = usual(nearest(h, [1760, 820]));
  assert.equal(once[at], was + 100);
  assert.equal(thrice[at], was + 100);
  assert.ok(Object.keys(once).length > 20);
  for (const field of Object.keys(once)) if (field !== 'id') assert.ok(spotOf(field), field);
});

test('a stroke stays on what it began on', () => {
  // from the sea over the shore, and from the top of the cliff over its edge
  for (const line of [
    [
      [2420, 1060],
      [2380, 980],
    ],
    [
      [2250, 530],
      [2310, 530],
    ],
  ] as Point[][]) {
    const on = fresh(),
      began = groundOf(on, nearest(on, line[0]));
    for (const field of Object.keys(stroke(on, { metres: 3000 }, ...line)))
      if (field !== 'id') assert.equal(groundOf(on, nearest(on, spotOf(field)!)), began, field);
  }
  // and land is never lowered into the sea
  const low = fresh(),
    out = stroke(low, { tool: 'lower', metres: 9000 }, [2404, 1000]);
  for (const [field, v] of Object.entries(out))
    if (field !== 'id' && groundOf(low, nearest(low, spotOf(field)!)).startsWith('land'))
      assert.ok(Number(v) >= 1, field);
});

test('undo and back to the default leave nothing behind', () => {
  const on = fresh(),
    s = new Stroke(on, { tool: 'level', reach: 60, metres: 900 }, [1763, 817], usual);
  s.to([1763, 817]);
  assert.notDeepEqual(on.ground, h.ground);
  s.undo();
  assert.deepEqual(on.ground, h.ground);
  const raised = stroke(on, {}, [1763, 817]),
    back = new Stroke(on, { tool: 'back', reach: 400, metres: 0 }, [1763, 817], usual);
  back.to([1763, 817]);
  assert.deepEqual(back.done(raised as Item), { id: 'heights' });
  assert.deepEqual(on.ground, h.ground);
});

test('a saved file puts its heights in changes.json, one on each line', () => {
  const now = { '1760-820': 300, '20-820': 5, '3000-10': 40, fuhrair: 6100 },
    saved = {
      changes: [{ do: 'change', in: 'elevation', id: 'heights', was: { '1770-820': 120 }, now, drop: ['1770-820'] }],
    } as unknown as ChangeFile;
  let wrote = '';
  const { done, asks } = applyFile(saved, {
    read: (f) =>
      f === 'atlas:elevation/changes.json' ? heightLines({ id: 'heights', '1770-820': 120, '0-0': 9 }) : undefined,
    write: (_, t) => (wrote = t!),
  });
  assert.equal(done.length, 1);
  assert.ok(!asks.some((a) => a.includes('since')), asks.join());
  assert.equal(
    wrote,
    '{\n "id": "heights",\n "0-0": 9,\n "3000-10": 40,\n "20-820": 5,\n "1760-820": 300,\n "fuhrair": 6100\n}\n',
  );
});

test('a part of the picture is painted as in the whole one, and the lines keep to the heights', () => {
  const wet = (x: number, y: number): number | null => waterOn(h, scenery.at([x, y]), x, y),
    whole = paint(h, 0.25, wet),
    part = paint(h, 0.25, wet, [100, 200, 30, 20]);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 30 * 4; x++) assert.equal(part[y * 120 + x], whole[(200 + y) * 4000 + 400 + x], `${x}, ${y}`);
  for (const run of contour(h, 1000, fields(h).land).slice(0, 40))
    for (const [x, y] of run) assert.ok(x >= 0 && y >= 0 && x <= 4000 && y <= 2000);
  assert.deepEqual(colour(LAND, 9000), LAND.at(-1)!.slice(1));
});
