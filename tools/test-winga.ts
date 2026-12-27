// How long Winga mail takes, on a small made-up map. Run with `npm test`. The real map is checked against the rule's own
// examples at every build (src/pages/mail.astro).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { makeWeather, type WeatherData } from '../src/atlas/weather.ts';
import { covers } from '../src/atlas/actions.ts';
import {
  heldUp,
  post,
  storms,
  wrongDays,
  wrongStorms,
  type MailRules,
  type MailWorld,
  type Stretch,
} from '../src/atlas/winga.ts';

const town = (id: string, x: number, more = {}) => ({ id, name: id, kind: 'village', x, y: 0, ...more });
/** Roads as world/paths.json has them: a stretch between every two stops. */
const paths = (roads: { from: string; to: string; ids: number[]; who?: string[] }[]): Stretch[] =>
  roads.flatMap(({ from, to, ids, who = ['walk', 'winga'] }) => {
    const way = [from, ...ids, to];
    return way.slice(1).map((b, i) => ({
      id: `${way[i]}~${b}`,
      a: way[i],
      b,
      on: 'land',
      roads: [`${from}~${to}`],
      who,
    }));
  });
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
  unnamed: [],
  lanes: [{ from: 'c', to: 'beyond' }],
};
// The two roads share circle 3, so a letter from b to c changes roads there and never goes to a.
const roads = [
  { from: 'a', to: 'b', ids: [1, 2, 3, 4, 5] },
  { from: 'a', to: 'c', ids: [1, 2, 3, 6] },
  { from: 'c', to: 'forway', ids: [] },
];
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
    storm_days: 1,
    held_by: ['storm', 'snow'],
    keeps: [],
    outposts: {},
    rest_stops: [],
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
const mail = post(world, rules, paths(roads));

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
    world,
    rules,
    paths([
      { from: 'b', to: 'close', ids: [5] },
      { from: 'close', to: 'a', ids: [2] },
    ]),
  );
  assert.deepEqual([even.circles('close', 'a'), even.circles('close', 'b'), even.nearest('close')], [1, 1, 'a']);
});
test('a Winga stays off a way that is only for travellers, such as the open ocean', () => {
  const sea = { ...world, circles: [...world.circles, { id: 7, x: 30, y: 90 }] },
    by = (who: string[]) => post(sea, rules, paths([...roads, { from: 'a', to: 'b', ids: [7], who }]));
  assert.deepEqual(by(['walk', 'winga']).line('a', 'b'), [
    [0, 0],
    [30, 90],
    [60, 0],
  ]);
  const coast = by(['walk']),
    there = [0, 10, 20, 30, 40, 50, 60].map((x) => [x, 0]);
  assert.deepEqual([coast.line('a', 'b'), coast.line('b', 'a'), coast.days('a', 'b')], [there, there.toReversed(), 3]);
  // The nearest embassy is the traveller's, who can take the short way.
  assert.equal(coast.net().length, 9);
});
test('of two ways with as many circles, the shorter one on the map is taken', () => {
  const two = paths([
    { from: 'a', to: 'b', ids: [8] },
    { from: 'a', to: 'b', ids: [3] },
  ]);
  assert.deepEqual(
    post({ ...world, circles: [...world.circles, { id: 8, x: 30, y: 90 }] }, rules, two).line('b', 'a')[1],
    [30, 0],
  );
});
test('an outpost gets mail at its own place, straight through the air, and keeps nobody else’s', () => {
  const places = [
      ...world.places,
      town('wild', 0, { y: 500 }),
      town('camp', 0, { y: 300, kind: 'landmark', in: 'wild' }),
    ],
    flight: Stretch = {
      id: 'a~camp',
      a: 'a',
      b: 'camp',
      on: 'air',
      roads: [],
      who: ['winga'],
      points: [
        [0, 100],
        [0, 200],
      ],
    };
  const far = post({ ...world, places }, { winga_mail: { ...rules.winga_mail, outposts: { wild: 'camp' } } }, [
    ...paths(roads),
    flight,
  ]);
  assert.deepEqual([far.circles('a', 'wild'), far.days('camp', 'a')], [2, 1]);
  assert.deepEqual(far.line('a', 'wild'), [
    [0, 0],
    [0, 100],
    [0, 200],
    [0, 300],
  ]);
  assert.deepEqual([far.posts.includes('wild'), far.embassies.includes('wild')], [true, false]);
  assert.deepEqual([far.nearest('camp'), far.nearest('far')], ['wild', 'a']);
  assert.equal(far.net().filter((p) => p.air).length, 3);
});
test('a straight flight can go by a rest stop that is nowhere else on the map', () => {
  const hut = { id: 'hut', kind: 'landmark' as const, name: 'A hut', by: ['hut'], x: 70, y: 200 },
    legs = ['c', 'far'].map((b): Stretch => ({ id: `hut~${b}`, a: 'hut', b, on: 'air', roads: [], who: ['winga'] }));
  const over = post(world, { winga_mail: { ...rules.winga_mail, rest_stops: [hut] } }, [...paths(roads), ...legs]);
  assert.deepEqual(over.line('c', 'hut'), [
    [70, 0],
    [70, 200],
  ]);
  assert.deepEqual([over.circles('c', 'hut'), over.spot(hut)], [0, [70, 200]]);
});
test('a way of its own is counted and drawn, but the town at its end gets no other mail', () => {
  const own_lines = [{ from: 'far', to: 'a', carries: 'the weather', for: 'a' }],
    flight: Stretch = { id: 'a~far', a: 'a', b: 'far', on: 'air', roads: [], who: ['winga'], points: [[10, 100]] };
  const own = post(world, { winga_mail: { ...rules.winga_mail, own_lines } }, [...paths(roads), flight]);
  assert.deepEqual(own.own, [{ ...own_lines[0], circles: 1, days: 1 }]);
  assert.deepEqual([own.days('far', 'a'), own.nearest('far')], [undefined, 'a']);
  assert.deepEqual([own.net().filter((p) => p.air).length, mail.own], [2, []]);
});
test('a rest stop is a place, or the road circle it is built by', () => {
  assert.deepEqual(mail.spot({ id: 'far', kind: 'village', by: [2] }), [20, 200]);
  assert.deepEqual(mail.spot({ id: 'winga-rest-4', kind: 'winga-rest', by: [4] }), [40, 0]);
  assert.deepEqual(mail.spot({ id: 'light', kind: 'lighthouse', by: [4], x: 41, y: 9 }), [41, 9]);
});
test('there is no mail past the edge of the map', () => {
  assert.deepEqual([mail.days('a', 'beyond'), mail.nearest('beyond')], [undefined, undefined]);
  assert.deepEqual(
    [mail.towns.includes('beyond'), mail.towns.includes('a-embassy'), mail.embassies],
    [false, false, ['a', 'b', 'c', 'forway']],
  );
});
test('an example that no longer fits is noticed', () => assert.equal(wrongDays(mail, rules.winga_mail).length, 2));

test('a storm over the road circles of a day costs a letter that day, and the day after it flies on', () => {
  // From a to b are the circles 1 to 5: two on the first day, two on the second, one on the third.
  const from = (bad: (day: number, x: number) => boolean) => mail.held('a', 'b', 100, (day, at) => bad(day, at[0]));
  assert.deepEqual(
    from(() => false),
    [],
  );
  assert.deepEqual(
    from((day, x) => day === 100 && x === 20),
    [0],
  );
  // A storm over circle 3 on the first day is gone when it gets there.
  assert.deepEqual(
    from((day, x) => day === 100 && x === 30),
    [],
  );
  // Held up on the first day, it meets the storm that it would have missed.
  assert.deepEqual(
    from((day, x) => (day === 100 && x === 10) || (day === 102 && x === 40)),
    [0, 1],
  );
  assert.deepEqual(
    from((day, x) => day === 102 && x === 40),
    [],
  );
});
test('storms never take more than its days from a letter, and the way back meets them the other way round', () => {
  assert.deepEqual(
    mail.held('a', 'b', 7, () => true),
    [0, 1, 2],
  );
  assert.deepEqual(mail.stops('b', 'a'), mail.stops('a', 'b').toReversed());
  assert.deepEqual(
    mail.held('a', 'a', 7, () => true),
    [],
  );
  assert.deepEqual(
    heldUp([[0, 0]], { circles_per_day: 2, storm_days: 2 }, 7, () => true),
    [0, 0],
  );
});
test('the real rule’s examples with storms come out, with the real map and weather', () => {
  const read = <T>(file: string): T => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')) as T;
  const data = read<WeatherData>('weather/weather.json'),
    real = read<MailRules>('world/travel.json'),
    { zones } = read<{ zones: { id: string; shapes: [number, number][][] }[] }>('world/zones.json');
  const W = makeWeather(data),
    mail = post(read<MailWorld>('world/world-map.json'), real, read<{ paths: Stretch[] }>('world/paths.json').paths);
  const climateAt = (at: [number, number]) =>
      W.climate(W.zoneClimate[zones.find((z) => covers(z.shapes, at))?.id ?? ''] ?? 'coast'),
    bad = storms(real.winga_mail, W, climateAt);
  assert.ok(real.winga_mail.storm_examples!.length >= 5);
  assert.deepEqual(wrongStorms(mail, real.winga_mail, bad), []);
  assert.equal(
    wrongStorms(mail, real.winga_mail, () => false).length,
    real.winga_mail.storm_examples!.filter(([a, b, , days]) => mail.days(a, b) !== days).length,
  );
});
