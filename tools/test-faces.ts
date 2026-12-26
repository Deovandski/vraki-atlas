// The faces of the people of Vraki without a screen. Run with `npm test`. `npm run faces -- --check` looks at everybody.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { adventurers, type Rules } from '../src/people/adventurers.ts';
import { RACES, at, isGrown, living } from '../src/people/file.ts';
import { Faces, layers, paint, roll, wrongWithLook, type Look } from '../src/people/face.ts';
import { packed, parts, sum } from './faces.ts';
import { made } from './people.ts';

const rules = JSON.parse(fs.readFileSync(new URL('../people/adventurers.json', import.meta.url), 'utf8')) as Rules,
  p = parts(),
  sanbi = made('sanbi'),
  faces = new Faces(sanbi, p.rules);
const here = adventurers(sanbi, 1015, rules.ranks),
  look = (who: number, year: number, rank = ''): Look => {
    const l = faces.look(who, year, rank);
    assert.ok(l);
    return l;
  };

test('the same drawings give the same file, byte for byte', () => assert.deepEqual(packed(), packed()));
test('the dice give the numbers that a game checks its own with', () => {
  assert.deepEqual(
    [
      [0, 'skin'],
      [1, 'skin'],
      [95756, 'hair-from'],
    ].map(([i, about]) => roll('sanbi', i as number, about as string)),
    [0.6794959574472159, 0.3243770101107657, 0.6084385081194341],
  );
});
test('a face is the same however it is asked for, and whoever was asked for first', () => {
  const [who, rank] = here[7],
    id = rules.ranks[rank].id,
    a = look(who, 1015, id),
    fresh = new Faces(sanbi, p.rules).look(who, 1015, id);
  assert.deepEqual(a, fresh);
  assert.equal(sum(paint(a, p)), sum(paint(fresh!, p)));
});
test('everybody but the Sorefaries has a face without a hole, and children have no beard and no tools', () => {
  living(sanbi, 1015)
    .filter((_, k) => k % 7 === 0)
    .forEach((i) => {
      const l = faces.look(i, 1015),
        q = sanbi.all[i];
      if (RACES[q.race] === 'sorefaries') {
        assert.equal(l, null);
        return;
      }
      assert.deepEqual(wrongWithLook(l!, p), []);
      if (!isGrown(q, 1015)) assert.deepEqual([l!.beard, l!.work, l!.tool], [undefined, undefined, undefined]);
    });
});
test('every trade in the rules is one that people have, and leads to a job', () => {
  const trades = new Set(
    ['freeish', 'gandew', 'sanbi', 'tolerideme'].flatMap((r) => made(r).tables.trades.map((t) => t.name)),
  );
  for (const [trade, job] of Object.entries(p.rules.trades)) {
    assert.ok(trades.has(trade), trade);
    for (const place of Object.values(p.rules.homes))
      assert.ok(p.rules.jobs[job.replace('*', place)], `${job} in ${place}`);
  }
});
test('a trade shows: guards wear what the guards of their town wear, and nobody else does', () => {
  for (const i of living(sanbi, 1015)) {
    const l = faces.look(i, 1015),
      job = faces.jobId(i, 1015);
    if (l) assert.equal(l.work === 'guard-sanbi', job === 'guard-sanbi');
  }
});
test('in a town of a thousand people, hardly two look the same', () => {
  const triangle = sanbi.tables.places.findIndex((t) => t.id === 'triangle'),
    all = living(sanbi, 1015)
      .filter((i) => at(sanbi.all[i].homes, 1015) === triangle)
      .flatMap((i) => {
        const l = faces.look(i, 1015);
        return l ? [sum(paint(l, p))] : [];
      });
  assert.ok(all.length > 1000 && all.length - new Set(all).size < 3, `${new Set(all).size} of ${all.length}`);
});
test('children look like their parents', () => {
  const both = here.map(([i]) => sanbi.all[i]).flatMap((q, k) => (q.mother >= 0 && q.father >= 0 ? [here[k][0]] : [])),
    eye = (i: number) => look(i, sanbi.all[i].born + sanbi.all[i].grown).eye;
  const like = both.filter((i) => [sanbi.all[i].mother, sanbi.all[i].father].some((q) => eye(q) === eye(i))).length;
  assert.ok(both.length > 100 && like / both.length > 0.8, `${like} of ${both.length}`);
});
test('hair turns grey, and armour comes with the rank', () => {
  const [who] = here.find(([i]) => sanbi.all[i].died - sanbi.all[i].born > 80)!,
    born = sanbi.all[who].born;
  assert.equal(look(who, born + 20, 'pearl').grey, 0);
  assert.ok(look(who, born + 79, 'pearl').grey > 0.2);
  assert.notDeepEqual(layers(look(who, born + 20, 'pearl'), p), layers(look(who, born + 20, 'sapphire'), p));
});
test('everybody famous in the lore has a face by hand', () => {
  for (const f of rules.famous.lore) assert.deepEqual(wrongWithLook(f.face!, p), [], f.id);
});
test('a mistake in a look is noticed', () => {
  const [who] = here[0];
  assert.equal(wrongWithLook({ ...look(who, 1015), hat: 'crown', skin: 'pink' }, p).length, 2);
});
