// The shops: the list, the spots in the layouts, and where they are on the world map. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PART_KINDS } from '../src/atlas/actions.ts';
import { Atlas, type Point } from '../src/atlas/model.ts';
import { shopTowns } from '../src/atlas/shops.ts';
import type { Detail } from '../src/atlas/towns.ts';
import { check, missing, typesOf } from '../src/shops/shops.ts';
import { against, cultureOf, groupOf, lots, quarter } from '../src/shops/cultures.ts';
import { inside } from '../src/atlas/districts.ts';
import type { Second } from '../src/atlas/pixel/inside.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';
import { pixelView, type Looks, type ViewData } from '../src/atlas/pixel/view.ts';
import type { Ground } from '../src/shops/stands.ts';
import { judge, layouts, makersOf, placedOf, shops, spotsOf, townsBy, trades } from './shops.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const list = shops(),
  all = layouts(),
  spots = spotsOf(all);

test('the list and the layouts say the same, and a mistake is noticed', () => {
  assert.deepEqual(check(list, spots, trades()), []);
  const spoilt = structuredClone(list),
    smith = spoilt.types.find((t) => t.id === 'blacksmith')!;
  smith.towns.push('atlantis');
  smith.makers = ['Wizard'];
  smith.source = '';
  smith.front!.sign[0] = 'zzzzz';
  const wrong = check(spoilt, spots, trades());
  for (const word of ['atlantis', 'Wizard', 'no source', 'zzzzz'])
    assert.ok(
      wrong.some((w) => w.includes(word)),
      word,
    );
  const gone = structuredClone(spots);
  gone.sanbi = gone.sanbi.filter((s) => s.kind !== 'blacksmith');
  assert.deepEqual(check(list, gone, trades()), ['sanbi has no spot for its blacksmith.']);
  assert.deepEqual(
    missing(list, 'sanbi', gone.sanbi).map((t) => t.id),
    ['blacksmith'],
  );
});

test('the towns of a trade are the ones where its people live', () => {
  const makers = makersOf();
  for (const t of list.types) if (t.people) assert.deepEqual(townsBy(t, makers, all), t.towns, t.id);
});

test('a shop that was placed by the program is a proposal without a name', () => {
  const ids = new Set(list.types.map((t) => t.id));
  for (const [town, l] of Object.entries(all))
    for (const p of l.places as { id: string; kind: string; name: string | null; basis: string; source: string }[])
      if (ids.has(p.kind) && p.source.includes('shops/shops.json'))
        assert.deepEqual([p.name, p.basis], [null, 'proposed'], `${town}: ${p.id}`);
});

test('the editor offers every type of shop', () => {
  for (const { id } of list.types) assert.ok(PART_KINDS.places.includes(id), id);
});

test('one place can be two shops, and a market sells what the town has no room for', () => {
  const kinds = (town: string, id: string) =>
    typesOf(
      list,
      town,
      spots[town].find((s) => s.id === id)!,
    ).map((t) => t.id);
  assert.deepEqual(kinds('waterfall', 'waterfall-finger-cake-factory'), ['restaurant', 'baker']);
  const market = spots.gandew.find((s) => s.kind === 'market')!;
  assert.ok(kinds('gandew', String(market.id)).includes('butcher'));
});

test('on the world map a city’s shops are in the city, and a village has them at its dot', () => {
  const views = Object.fromEntries(
    fs
      .readdirSync(path.join(ROOT, 'views'))
      .filter((f) => f.endsWith('.json') && all[f.slice(0, -5)])
      .map((f) => {
        const { frame, size } = JSON.parse(fs.readFileSync(path.join(ROOT, 'views', f), 'utf8')) as {
          frame: { from: Point; scale: number };
          size: Point;
        };
        return [f.slice(0, -5), { file: '', from: frame.from, scale: frame.scale, size } as Detail];
      }),
  );
  const world = JSON.parse(fs.readFileSync(path.join(ROOT, 'world', 'world-map.json'), 'utf8'));
  const atlas = new Atlas({ world, layouts: Object.values(all), unplaced: [] } as never);
  const towns = shopTowns(atlas, list, views);
  assert.deepEqual(towns.map((t) => t.id).sort(), [...new Set(list.types.flatMap((t) => t.towns))].sort());
  for (const { id, at, shops: its } of towns) {
    const { space, bounds } = atlas.frame(id)!,
      local = space === 'local',
      [x0, y0, x1, y1] = space === 'world' && bounds ? bounds : [at[0] - 200, at[1] - 200, at[0] + 200, at[1] + 200];
    for (const s of its) {
      assert.equal(s.at === null, local, `${id}: ${s.key}`);
      if (!s.at) continue;
      const [x, y] = s.at;
      assert.ok(x >= x0 && x <= x1 && y >= y0 && y <= y1, `${id}: ${s.key} is outside of it`);
    }
  }
  const smiths = shopTowns(atlas, list, views, 'blacksmith');
  assert.equal(smiths.length, list.types.find((t) => t.id === 'blacksmith')!.towns.length);
});

test('no shop stands in the water of its layout', () => {
  const ids = new Set(list.types.map((t) => t.id));
  for (const [town, l] of Object.entries(all)) {
    const rings = (kind: string) =>
        (l.ground as Ground[]).filter((g) => g.closed && g.kind === kind).map((g) => g.points),
      water = rings('water'),
      islands = rings('island');
    for (const p of spots[town] as { id: string; kind: string; at: Point; source?: string }[])
      if (ids.has(p.kind) && p.source?.includes('shops/shops.json'))
        assert.ok(
          !water.some((r) => inside(p.at, r)) || islands.some((r) => inside(p.at, r)),
          `${town}: ${p.id} is in the water`,
        );
  }
});

test('a shop stands among the houses, and one in the water or in a field is noticed', () => {
  // a few towns, because drawing one takes a second: `npm run shops -- --look` measures them all
  const read = <T>(file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'drafts', file), 'utf8')) as T,
    looks = read<Looks>('pixel.json'),
    second = read<Second>('sides.json'),
    scenery = new Scenery(read('scenery.json')),
    levels = (l: (typeof all)[string]) =>
      Object.fromEntries(judge(l, (x) => pixelView(x, looks, scenery, second)).map((j) => [j.spot.kind, j.is.level]));
  for (const town of ['broken-tip', 'endlessfog', 'freeish', 'waterfall'])
    for (const [kind, level] of Object.entries(levels(all[town])))
      assert.ok(level < 3, `${town}: ${kind} is at ${level}`);
  const moved = structuredClone(all.endlessfog),
    put = (id: string, at: Point) => ((moved.places as { id: string; at: Point }[]).find((p) => p.id === id)!.at = at);
  put('butcher-1', [3057.8, 1373]); // where it stood at first, in the water of the layout
  put('fishmonger-1', [3030, 1445]); // in the woods in the south-west
  const now = levels(moved);
  assert.deepEqual([now.butcher, now.fishmonger], [4, 4]);
});

test('every town lays out its shops by the culture of its region', () => {
  const view = (town: string) =>
    JSON.parse(fs.readFileSync(path.join(ROOT, 'views', `${town}.json`), 'utf8')) as ViewData;
  for (const town of new Set(list.types.flatMap((t) => t.towns)))
    assert.deepEqual(against(list, town, placedOf(list, town, view(town))), [], town);
  assert.equal(cultureOf(list, 'long-bridge')?.id, 'sanbi');
  assert.equal(groupOf(list, 'steen-seller'), 'fish');
  // no market square in the Freeish region, and none of its shops says that it sells at one
  const freeish = list.cultures.find((c) => c.way === 'single')!.towns;
  for (const town of freeish) assert.ok(!spots[town].some((s) => s.kind === 'market'), town);
  for (const t of list.types) assert.ok(!t.at_market?.some((town) => freeish.includes(town)), t.id);
});

test('a shop that goes against the culture of its town is noticed', () => {
  const says = (town: string, ...shops: [string, Point][]) =>
    against(
      list,
      town,
      shops.map(([kind, at]) => ({ kind, at })),
    ).length;
  const near: [string, Point][] = [
      ['fishmonger', [100, 100]],
      ['steen-seller', [140, 100]],
    ],
    far: [string, Point][] = [near[0], ['steen-seller', [200, 100]]];
  assert.deepEqual([says('sanbi', ...near), says('sanbi', ...far)], [0, 1]);
  assert.deepEqual([says('freeish', ...near), says('freeish', ...far)], [1, 0]);
  assert.deepEqual([says('forway', ...near), says('forway', ...far)], [1, 0]);
  assert.deepEqual([says('tolerideme', ...near), says('tolerideme', ...far)], [0, 1]);
  assert.equal(says('freeish', ['market', [100, 100]]), 1);
  assert.equal(
    lots(
      [
        { kind: 'a', at: [0, 0] },
        { kind: 'b', at: [40, 0] },
        { kind: 'c', at: [80, 0] },
      ],
      48,
    ).length,
    1,
  );
  const spoilt = structuredClone(list);
  spoilt.cultures[0].towns.push('sanbi');
  spoilt.groups[0].types.push('butcher');
  const wrong = check(spoilt, spots, trades());
  assert.ok(wrong.includes('sanbi is in two market cultures.') && wrong.includes('butcher is in 2 groups.'));
});

test('no house stands among the shops of Tolerideme', () => {
  const read = <T>(file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'drafts', file), 'utf8')) as T,
    { data, homes } = pixelView(
      all.tolerideme,
      read<Looks>('pixel.json'),
      new Scenery(read('scenery.json')),
      read<Second>('sides.json'),
    ),
    { from, scale } = data.frame,
    ring = (all.tolerideme.districts as { kind: string; points: Point[] }[])
      .find((d) => d.kind === 'business')!
      .points.map(([x, y]): Point => [(x - from[0]) * scale, (y - from[1]) * scale]);
  const shopsIn = placedOf(list, 'tolerideme', data).filter((s) => s.kind !== 'restaurant');
  for (const s of shopsIn) assert.ok(inside(s.at, ring), s.kind);
  assert.deepEqual(
    homes.filter((h) => inside(h, ring)),
    [],
  );
  assert.equal(quarter([[0, 0]], [2, 3, 1]).length, 4);
});
