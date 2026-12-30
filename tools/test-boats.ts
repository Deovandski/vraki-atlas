// Whether what moves on the real map goes where it should: boats on the water, Wingas and wagons right into the Sunpathing
// Towers. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { boats, onLand } from '../src/atlas/boats.ts';
import { wayIn } from '../src/atlas/gates.ts';
import { Life } from '../src/atlas/life.ts';
import { Atlas, keyOf, type Point, type Sources } from '../src/atlas/model.ts';
import { post, type MailRules, type MailWorld, type Stretch } from '../src/atlas/winga.ts';
import { overWater } from '../src/world/water.ts';
import { shores, worldFiles } from './world.ts';

const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));
const { world, travel } = worldFiles(),
  paths = (read('world/paths.json') as { paths: Stretch[] }).paths,
  layouts = fs
    .readdirSync(new URL('../drafts/layouts/', import.meta.url))
    .filter((f) => f.endsWith('.json'))
    .map((f) => read(`drafts/layouts/${f}`)),
  atlas = new Atlas({ world, layouts } as unknown as Sources),
  mail = post(world as unknown as MailWorld, travel as unknown as MailRules, paths),
  { wet } = shores();
const life = new Life({
  spot: (id) => {
    const p = atlas.get(keyOf('places', id));
    return p && !p.off_map ? [Number(p.x), Number(p.y)] : null;
  },
  wayIn: (town, circle) => wayIn(atlas, town, circle),
  boats: boats(atlas, paths),
  onLand: onLand(paths),
  name: (id) => String(atlas.get(keyOf('places', id))?.name ?? id),
  circles: world.circles as never,
  roads: [...world.routes, ...world.lanes] as never,
  mail,
  cities: [],
  main: [],
  goods: () => [],
  size: world.size,
});
interface Way {
  id: string;
  line: Point[];
  boat: boolean[];
  camps: number[];
  afloat: number[];
  roofs: Map<number, string>;
  days: number;
}
const ways = (life as unknown as { ways: Way[] }).ways;

test('no boat goes ashore on any road, but for a few steps under a tree or at a quay', () => {
  assert.ok(ways.length > 80);
  // The rivers that the map's picture hides behind trees and lighthouses, drawn by hand in world-map.json.
  const byHand = new Set(world.boat_ways.flatMap((w) => w.points.map(String)));
  for (const w of ways) {
    assert.equal(w.boat.length, w.line.length - 1, w.id);
    assert.equal(w.camps.length, w.days, w.id);
    let ashore = 0;
    for (let i = 1; i < w.line.length; i++) {
      const [a, b] = [w.line[i - 1], w.line[i]],
        n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
      if (!w.boat[i - 1] || byHand.has(String(a)) || byHand.has(String(b))) {
        ashore = 0;
        continue;
      }
      for (let k = 0; k < n; k++) {
        const at: Point = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n];
        ashore = wet(at) ? 0 : ashore + 1;
        assert.ok(ashore < 35, `${w.id}: its boat is on land by ${at.map(Math.round).join(', ')}`);
      }
    }
  }
});
test('a road circle that is drawn on land has its boats on the water beside it', () => {
  const forway = ways.find((w) => w.id.endsWith('forway triangle'))!,
    circles = world.routes.find((r) => r.from === 'forway' && r.to === 'triangle')!.ids;
  assert.equal(forway.days, circles.length);
  for (const id of [135, 139]) {
    const c = world.circles.find((x) => x.id === id)!;
    assert.ok(!wet([c.x, c.y]), `circle ${id} is on the water now, so it needs no boat of its own`);
    assert.deepEqual(forway.line[forway.camps[circles.indexOf(id)]], c.boat);
  }
  assert.equal(forway.boat[0], false, 'it leaves Forway by its gate, on wheels');
});
test('the road along the quay of Deltacross is for wagons, although it ends at a dock', () => {
  const w = ways.find((x) => x.id.endsWith('forway deltacross'))!;
  assert.ok(w.boat.every((b) => !b));
  const out = ways.find((x) => x.id.endsWith('deltacross triangle'))!;
  assert.deepEqual([out.boat[0], out.boat.at(-1)], [false, true]);
});
test('where there is no river on the map the boat is a wagon, both ways', () => {
  for (const id of ['minala fork-point', 'fork-point minala']) {
    const w = ways.find((x) => x.id.endsWith(id))!;
    assert.deepEqual([...new Set(w.boat)].sort(), [false, true], id);
    assert.equal(w.boat[id.startsWith('minala') ? w.boat.length - 1 : 0], false, id);
  }
});
test('a circle that was moved in the editor takes its boats along', () => {
  const at = new Atlas({ world, layouts } as unknown as Sources),
    own = boats(at, paths);
  assert.ok(own(135, 139));
  assert.deepEqual(own(139, 135)!.line, own(135, 139)!.line.slice().reverse());
  at.commit('Move', { [keyOf('circles', 139)]: { ...at.get(keyOf('circles', 139))!, x: 1900 } });
  assert.equal(own(135, 139), null);
});
test('a boat goes around an island, and the dry pieces are numbered', () => {
  // An island in a sea, and land from x = 300 on.
  const sea = ([x, y]: Point) => x < 300 && !(x > 80 && x < 120 && y > 60 && y < 160),
    circle = (id: number, x: number) => ({ id, x, y: 100, look: 'deep blue' }),
    stretch = (a: number, b: number) => ({ id: `${a}~${b}`, a, b, on: 'sea', roads: [], who: [], zones: [] }),
    [round, straight, out] = overWater(
      [stretch(1, 2), stretch(2, 3), stretch(3, 4)],
      {
        ...world,
        boat_ways: [],
        places: [],
        unnamed: [],
        circles: [circle(1, 40), circle(2, 160), circle(3, 250), circle(4, 400)],
      },
      sea,
      () => null,
    );
  assert.ok(round.line!.length > 2 && round.line!.every(sea) && !round.dry);
  assert.equal(straight.line, undefined);
  assert.deepEqual(out.dry, [out.line!.length - 1]);
});

const towers = travel.winga_mail.rest_stops.filter((s) => s.kind === 'tower');
test('Wingas fly right to the Sunpathing Towers and every other stop, and their days stay as they are', () => {
  assert.equal(towers.length, 7);
  const line = mail.line('flatland', 'sundeath').map(String),
    way = mail.way('flatland', 'sundeath');
  for (const id of [3, 4, 5, 6, 7])
    assert.ok(line.includes(String(mail.spot(towers.find((s) => s.id === `sunpathing-tower-${id}`)!))), `tower ${id}`);
  assert.equal(line.length, way.length, 'one spot for every stop');
  assert.equal(new Set(line).size, line.length, 'no tower twice');
  // The storms and the days go by the road circles.
  assert.equal(mail.stops('flatland', 'sundeath').length, mail.circles('flatland', 'sundeath'));
  for (const [i, s] of mail.resting(way)) assert.ok(s.by.includes(way[i]));
});
test('a wagon sleeps in the Sunpathing Tower beside its road circle, with no campfire', () => {
  for (const [id, some] of [
    ['flatland sundeath', [3, 4, 5, 6, 7]],
    ['sundeath gandew', [1, 2, 4, 5, 6, 7]],
  ] as const) {
    const w = ways.find((x) => x.id.endsWith(id))!;
    for (const n of some) {
      const tower = towers.find((s) => s.id === `sunpathing-tower-${n}`)!,
        corner = [...w.roofs].find(([, roof]) => roof === tower.id)?.[0];
      assert.ok(corner !== undefined, `${id}: tower ${n}`);
      assert.deepEqual(w.line[corner], mail.spot(tower));
      assert.ok(w.camps.includes(corner) && !w.afloat.includes(corner));
    }
  }
  const asleep = Array.from({ length: 4000 }, (_, i) => life.at(379000 + i / 8, new Set(['trader'])))
    .flat()
    .find((m) => m.roof && m.says().includes('Sunpathing Tower'));
  assert.ok(asleep?.rests && !asleep.boat);
  assert.match(asleep.says(), /, at .*Sunpathing Tower.* for the night/);
});
