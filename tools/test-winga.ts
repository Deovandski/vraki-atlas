// How long Winga mail takes, on a small made-up map. Run with `npm test`. The real map is checked against the rule's own
// examples at every build (src/pages/mail.astro).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { post, wrongDays, type MailRules, type MailWorld } from '../src/atlas/winga.ts';

const town = (id: string, x: number, more = {}) => ({ id, name: id, kind: 'village', x, y: 0, ...more });
const world: MailWorld = {
  places: [
    town('a', 0),
    town('b', 60),
    town('c', 70),
    town('close', 21),
    town('far', 20, { y: 200 }),
    town('beyond', 900, { off_map: true }),
    town('forway', 80),
    ...['a', 'b', 'c'].map((id) => town(`${id}-embassy`, 0, { kind: 'landmark', in: id })),
  ],
  circles: [1, 2, 3, 4, 5, 6].map((id) => ({ id, x: id * 10, y: 0 })),
  // The two roads share circle 3, so a letter from b to c changes roads there and never goes to a.
  routes: [
    { from: 'a', to: 'b', ids: [1, 2, 3, 4, 5] },
    { from: 'a', to: 'c', ids: [1, 2, 3, 6] },
    { from: 'c', to: 'forway', ids: [] },
  ],
};
const rules: MailRules = {
  winga_mail: {
    circles_per_day: 2,
    min_days: 1,
    same_town_days: 0,
    same_town_answer_days: 1,
    price: 1,
    max_weight: 4,
    since: 680,
    leaves: 'Sunnulow',
    keeps: [],
    examples: [
      ['a', 'b', 5, 3],
      ['a', 'c', 4, 9],
    ],
    nearest_examples: [
      ['far', 'a'],
      ['close', 'b'],
    ],
  },
};
const mail = post(world, rules);

test('two circles a day, rounded up, both ways the same', () => {
  assert.deepEqual(
    [mail.circles('a', 'b'), mail.days('a', 'b'), mail.days('b', 'a'), mail.answer('a', 'b')],
    [5, 3, 3, 6],
  );
  assert.equal(mail.days('a', 'c'), 2);
});
test('a letter changes roads where they share a circle, and a town on the way adds nothing', () => {
  assert.equal(mail.circles('b', 'c'), 4); // 5, 4, 3, 6
  assert.equal(mail.circles('a', 'forway'), 4);
});
test('a letter takes a day at least, and in the same town it is there at once', () => {
  assert.deepEqual([mail.circles('c', 'forway'), mail.days('c', 'forway')], [0, 1]);
  assert.deepEqual([mail.days('a', 'a-embassy'), mail.answer('a', 'a')], [0, 1]);
});
test('a place with no embassy has its mail at the nearest one, and no Winga flies there', () => {
  assert.deepEqual([mail.days('a', 'close'), mail.answer('close', 'a')], [undefined, undefined]);
  // From circle 2: a is 2 circles away, c 3 and b 4.
  assert.deepEqual(
    [mail.nearest('close'), mail.nearest('far'), mail.nearest('b'), mail.nearest('b-embassy')],
    ['a', 'a', 'b', 'b'],
  );
});
test('when two embassies are as many circles away, the nearer one on the map keeps the mail', () => {
  const even = post(
    {
      ...world,
      routes: [
        { from: 'b', to: 'close', ids: [5] },
        { from: 'close', to: 'a', ids: [2] },
      ],
    },
    rules,
  );
  assert.deepEqual([even.circles('close', 'a'), even.circles('close', 'b'), even.nearest('close')], [1, 1, 'a']);
});
test('a Winga goes round the open ocean and the places it never flies through, and a traveller does not', () => {
  const sea = [...world.circles, { id: 7, x: 30, y: 90 }],
    roads = [...world.routes, { from: 'a', to: 'b', ids: [7] }];
  const by = (more: object) =>
    post({ ...world, circles: sea, routes: roads }, { winga_mail: { ...rules.winga_mail, ...more } });
  assert.deepEqual(by({}).way('a', 'b'), [7]);
  const coast = by({ open_ocean: [7] });
  assert.deepEqual(
    [coast.way('a', 'b'), coast.way('b', 'a'), coast.days('a', 'b')],
    [[1, 2, 3, 4, 5], [5, 4, 3, 2, 1], 3],
  );
  assert.deepEqual(by({ goes_round: ['forway'] }).days('c', 'forway'), undefined);
});
test('of two ways with as many circles, the shorter one on the map is taken', () => {
  const roads = [
    { from: 'a', to: 'b', ids: [8] },
    { from: 'a', to: 'b', ids: [3] },
  ];
  assert.deepEqual(
    post({ ...world, circles: [...world.circles, { id: 8, x: 30, y: 90 }], routes: roads }, rules).way('b', 'a'),
    [3],
  );
});
test('there is no mail past the edge of the map', () => {
  assert.deepEqual([mail.days('a', 'beyond'), mail.nearest('beyond')], [undefined, undefined]);
  assert.deepEqual(
    [mail.towns.includes('beyond'), mail.towns.includes('a-embassy'), mail.embassies],
    [false, false, ['a', 'b', 'c', 'forway']],
  );
});
test('an example that no longer fits is noticed', () => assert.equal(wrongDays(mail, rules.winga_mail).length, 2));
