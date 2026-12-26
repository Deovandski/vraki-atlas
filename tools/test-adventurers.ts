// The adventurers of Vraki without a screen. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { adventurers, rankIn, wrongWith, wrongWithFamous, type Rules } from '../src/people/adventurers.ts';
import { at, type Person } from '../src/people/file.ts';
import { made } from './people.ts';

const read = <T>(file: string): T =>
  JSON.parse(fs.readFileSync(new URL(`../people/${file}`, import.meta.url), 'utf8')) as T;
const rules = read<Rules>('adventurers.json'),
  trades = read<{ trades: { trade: string; tier: number }[] }>('trades.json').trades,
  sanbi = made('sanbi');

test('the rules fit together, and a mistake is noticed', () => {
  assert.deepEqual(wrongWith(rules, trades), []);
  const spoilt = structuredClone(rules);
  spoilt.quests[0].rank = 'ruby';
  spoilt.ranks[2].after = 1;
  spoilt.limits[0].source = 'somewhere';
  assert.equal(wrongWith(spoilt, trades).length, 3);
});
test('everybody starts as a Pearl and stops at the rank of their trade', () => {
  const job = (name: string): number => sanbi.tables.trades.findIndex((t) => t.name === name);
  const p: Person = {
    ...sanbi.all[0],
    race: 0,
    grown: 18,
    born: 900,
    died: 990,
    trades: [[918, job('Sapphire adventurer')]],
  };
  assert.deepEqual(
    [917, 918, 920, 921, 928, 938, 980].map((y) => rankIn(sanbi, p, y, rules.ranks)),
    [-1, 0, 0, 1, 2, 3, 3],
  );
  const q: Person = {
    ...p,
    trades: [
      [918, job('Farmer')],
      [940, job('Amethyst adventurer')],
      [960, job('Farmer')],
      [970, job('Pearl adventurer')],
    ],
  };
  assert.deepEqual(
    [930, 940, 943, 959, 960, 975].map((y) => rankIn(sanbi, q, y, rules.ranks)),
    [-1, 0, 1, 1, -1, 0],
  );
});
test('every year has adventurers of each rank, and none above their trade', () => {
  for (const y of [700, 1000, 1390]) {
    const here = adventurers(sanbi, y, rules.ranks),
      n = rules.ranks.map((_, r) => here.filter(([, x]) => x === r).length);
    assert.ok(here.length > 250 && n.every((k) => k > 0), `${y}: ${n.join(', ')}`);
    for (const [i, r] of here) assert.ok(rules.ranks[r].tier <= sanbi.tables.trades[at(sanbi.all[i].trades, y)].tier);
  }
});
test('the famous ones are who they are said to be, with their rank that year', () => {
  const events = new Set(
    (
      JSON.parse(fs.readFileSync(new URL('../drafts/factions.json', import.meta.url), 'utf8')) as {
        events: { id: string }[];
      }
    ).events.map((e) => e.id),
  );
  const regions = ['sanbi', 'tolerideme', 'freeish', 'gandew'];
  for (const r of regions) assert.deepEqual(wrongWithFamous(rules, made(r), events), []);
  assert.ok(rules.famous.made.every((f) => regions.includes(f.region)));
  const n = rules.famous.made.length;
  assert.ok(n >= 20 && n <= 30, `${n} of them`);
  const spoilt = structuredClone(rules);
  const first = spoilt.famous.made.find((f) => f.region === 'sanbi');
  assert.ok(first);
  first.who += 1;
  first.event = 'nothing';
  assert.ok(wrongWithFamous(spoilt, made('sanbi'), events).length >= 2);
});
