// How long Winga mail takes, on a small made-up map. Run with `npm test`. The real map is checked against the rule's own
// examples at every build (src/pages/mail.astro).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { post, wrongDays, type MailRules, type MailWorld } from '../src/atlas/winga.ts';

const town = (id: string, x: number, more = {}) => ({ id, name: id, kind: 'village', x, y: 0, ...more });
const world: MailWorld = {
  scale: { km_per_px: 1 },
  places: [town('a', 0), town('b', 60), town('c', 70), town('close', 21), town('far', 20, { y: 200 }), town('beyond', 900, { off_map: true }),
    town('a-embassy', 0, { kind: 'landmark', in: 'a' }), town('forway', 80)],
  circles: [1, 2, 3, 4, 5, 6].map((id) => ({ id, x: id * 10, y: 0 })),
  // The two roads share circle 3, so a letter from b to c changes roads there and never goes to a.
  routes: [{ from: 'a', to: 'b', ids: [1, 2, 3, 4, 5] }, { from: 'a', to: 'c', ids: [1, 2, 3, 6] }, { from: 'c', to: 'forway', ids: [] }],
};
const rules: MailRules = { off_road: { join_km: 45 }, winga_mail: { circles_per_day: 2, min_days: 1, same_town_days: 0, same_town_answer_days: 1, off_road_km_per_day: 100, price: 1, max_weight: 4, since: 680, leaves: 'Sunnulow', keeps: [], examples: [['a', 'b', 5, 3], ['a', 'c', 4, 9]] } };
const mail = post(world, rules);

test('two circles a day, rounded up, both ways the same', () => {
  assert.deepEqual([mail.circles('a', 'b'), mail.days('a', 'b'), mail.days('b', 'a'), mail.answer('a', 'b')], [5, 3, 3, 6]);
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
test('a place on no road counts from its nearest circle, and by the distance when that is far', () => {
  assert.deepEqual([mail.circles('close', 'a'), mail.days('close', 'a')], [2, 1]);
  assert.equal(mail.days('far', 'a'), 3); // 2 circles are a day, and 200 km are two more
  assert.equal(mail.days('close', 'far'), 3); // the same circle for both: half a day and two
});
test('nobody has counted the way past the edge of the map', () => {
  assert.equal(mail.days('a', 'beyond'), undefined);
  assert.deepEqual([mail.towns.includes('beyond'), mail.towns.includes('a-embassy'), mail.embassies], [false, false, ['a', 'forway']]);
});
test('an example that no longer fits is noticed', () => assert.equal(wrongDays(mail, rules.winga_mail).length, 1));
