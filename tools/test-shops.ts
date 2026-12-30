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
import { layouts, makersOf, shops, spotsOf, townsBy, trades } from './shops.ts';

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
