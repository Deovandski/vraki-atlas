// The trip planner of the shared map (src/atlas/trip.ts, src/shared-map/trip-text.ts), on a small map of its own, so that a
// changed road or price in the lore never breaks a test. Run with `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chevrons, cut, lengthOf } from '../src/atlas/lane.ts';
import type { Point } from '../src/atlas/model.ts';
import {
  NO_SHARED,
  Roads,
  lineOfTrip,
  priced,
  type Asked,
  type End,
  type Trip,
  type TripMap,
  type TripRules,
} from '../src/atlas/trip.ts';
import { travelFor, travelNames } from '../src/shared-map/travel-data.ts';
import { TRIP_WORDS, speakOfTrips } from '../src/shared-map/travel-words.ts';
import { Telling, ends } from '../src/shared-map/trip-text.ts';

const rules: TripRules = {
  stage: { days_per_circle: 1, nights_per_circle: 1 },
  fares: { main: 3, other: 5, main_roads: [['east', 'mid']] },
  ways: [
    { id: 'shared', name: 'Shared Wagon', water_name: 'Shared Boat', fare: 1 },
    { id: 'walk', name: 'Walk', fare: 0, land_only: true },
    { id: 'private', name: 'Private Wagon', water_name: 'Private Boat', fare: 1, escort: 8 },
    { id: 'ride', name: 'Ride an Egua', fare: 1, egua: true },
  ],
  private_only: { places: ['isle'] },
  eguas: { kinds: [{ id: 'adult', name: 'Adult', fare: 2 }], upkeep: 1 },
  nights: { tiers: [{ id: 'pearl', name: 'Pearl inn', price: 10 }], road_markup: 2 },
  food: { per_day: 3 },
  off_road: { km_per_day: 20, join_km: 10, status: 'proposed', q: 'Q9' },
  balls: [
    { id: 'pearl', name: 'Pearl', pearls: 1 },
    { id: 'amethyst', name: 'Amethyst', pearls: 50 },
  ],
  crossings: [
    {
      id: 'lift',
      name: 'Lift',
      place: 'mid',
      person: 4,
      sides: [['east'], ['west']],
      walk_free: true,
      walk_name: 'Cliff Walk',
      walk_minutes_to: [20, 60],
    },
  ],
};
// east — 1 — 2 — mid — 3 — west, and from west by boat over 4 to the isle, where no shared boat goes.
const map: TripMap = {
  kmPerPixel: 1,
  places: [
    { id: 'east', name: 'East', kind: 'city', x: 0, y: 0 },
    { id: 'mid', name: 'Middle', kind: 'city', x: 300, y: 0 },
    { id: 'west', name: 'West', kind: 'village', x: 500, y: 0 },
    { id: 'isle', name: 'Isle', kind: 'city', x: 700, y: 0 },
    { id: 'hall', name: 'Hall', kind: 'landmark', in: 'mid', x: 305, y: 5 },
    { id: 'west-hall', name: 'Hall', kind: 'landmark', in: 'west', x: 505, y: 5 },
  ],
  circles: [
    { id: '1', x: 100, y: 0, danger: [1, 2, 4] },
    { id: '2', x: 200, y: 0, danger: [3, 1, 2] },
    { id: '3', x: 400, y: 0 },
    { id: '4', x: 600, y: 0, water: 'sea' },
  ],
  roads: [
    { from: 'east', to: 'mid', ids: ['1', '2'], main: true },
    { from: 'mid', to: 'west', ids: ['3'] },
    { from: 'west', to: 'isle', ids: ['4'], private: true },
  ],
  inns: [{ id: 'rest', name: 'Long Rest', circle: '2' }],
  gates: { 'mid~2': [[280, 10]] },
};
const roads = new Roads(map, rules),
  usual: Asked = { way: 'shared', egua: 'adult', people: 1, sleep: 'camp', food: true, pace: 1 },
  at = (id: string): End => {
    const place = roads.place.get(id)!;
    return { place, x: place.x, y: place.y };
  };
function trip(from: End, to: End, asked: Partial<Asked> = {}): Trip {
  const all = { ...usual, ...asked },
    path = roads.trip(
      from,
      to,
      rules.ways.find((w) => w.id === all.way)!,
    );
  assert.ok(path && path !== NO_SHARED);
  return priced(roads, path, all);
}

test('a trip counts its circles, days and seats, and pays at a place on the way', () => {
  const it = trip(at('east'), at('west'));
  assert.deepEqual(it.circles, ['1', '2', '3']);
  assert.deepEqual([it.days, it.nights], [3, 3]);
  // Two circles of a road between kingdoms, one of another road, three days of food, and the lift.
  assert.deepEqual(it.cost, { fares: 11, escort: 0, inns: 0, upkeep: 0, food: 9, crossings: 4, total: 24 });
  assert.deepEqual(it.danger, [3, 2, 2]);
  assert.deepEqual(it.open, []);
});

test('two people with an escort, a bed at the inn and no food', () => {
  const it = trip(at('east'), at('mid'), { way: 'private', people: 2, sleep: 'pearl', food: false });
  assert.deepEqual(it.cost, { fares: 12, escort: 16, inns: 20, upkeep: 0, food: 0, crossings: 0, total: 48 });
  assert.deepEqual(
    it.inns.map((i) => i.id),
    ['rest'],
  );
});

test('on foot the lift is free by a way of its own, and a slower pace takes longer', () => {
  const it = trip(at('west'), at('east'), { way: 'walk', pace: 2 });
  assert.equal(it.days, 6);
  assert.deepEqual([it.cost.fares, it.cost.crossings], [0, 0]);
  assert.deepEqual([it.crossings[0].walk, it.crossings[0].minutes, it.crossings[0].up], [true, 20, true]);
});

test('no shared boat goes to the isle, and a private one does', () => {
  assert.equal(roads.trip(at('east'), at('isle'), rules.ways[0]), NO_SHARED);
  const it = trip(at('east'), at('isle'), { way: 'private' });
  assert.equal(it.water.sea, 1);
  assert.equal(it.circles.at(-1), '4');
});

test('off the roads it walks to the nearest one, and says which question that stands on', () => {
  const it = trip({ x: 100, y: 40 }, at('mid'));
  assert.equal(it.km, 40);
  assert.deepEqual(it.open, ['Q9']);
  assert.equal(it.days, it.circles.length + 2);
});

test('the line goes in by the gate', () => {
  const [from, to] = [at('east'), at('mid')],
    line = lineOfTrip(roads, trip(from, to).path, from, to);
  assert.deepEqual(line.at(-1), [280, 10]);
  assert.deepEqual(line[0], [0, 0]);
});

test('an end is a place by its id or its name, or a spot', () => {
  const telling = new Telling(roads, speakOfTrips({}), { 'places/east': 'Lest', 'places/isle': 'Ilê' }),
    end = ends(telling);
  for (const typed of ['east', 'Lest', ' EAST ', 'lest']) assert.equal(end(typed)?.place?.id, 'east', typed);
  assert.equal(end('ile')?.place?.id, 'isle');
  // Two landmarks with the same name are told apart by their city.
  assert.equal(end('Hall (West)')?.place?.id, 'west-hall');
  assert.deepEqual(end('X 12, Y 34'), { x: 12, y: 34 });
  assert.deepEqual(end('12,34'), { x: 12, y: 34 });
  assert.equal(end('nowhere'), null);
  assert.equal(end(''), null);
});

test('what it says is in the page’s words, and names can hold no HTML', () => {
  const [from, to] = [at('east'), at('west')],
    it = trip(from, to, { people: 20 }),
    telling = new Telling(
      roads,
      speakOfTrips({ 'trip-days': 'jours' }),
      { 'places/west': '<b>Ouest</b>' },
      { lang: 'en' },
    ),
    html = telling.full(from, to, it);
  assert.match(html, /jours/);
  assert.match(html, /&#60;b&#62;Ouest/);
  assert.doesNotMatch(html, /<b>Ouest/);
  // 480 pearls are 9 Amethyst and 30 pearls.
  assert.match(html, /9 Amethyst, 30 pearls/);
  assert.match(telling.short(from, to, it), /3 jours/);
});

test('every word of the planner says something', () => {
  for (const [key, words] of Object.entries(TRIP_WORDS)) assert.ok(key.startsWith('trip-') && words, key);
});

test('the rules go to the website without what explains them', () => {
  const secret = 'A NOTE',
    data = travelFor({
      travel: {
        ...rules,
        _about: [secret],
        guild_rides: [secret],
        winga_mail: { about: secret },
        food: { per_day: 3, about: secret },
      } as never,
      paths: [
        { on: 'road', who: ['shared', 'walk'], roads: ['east~mid'] },
        { on: 'sea', who: ['private'], roads: ['west~isle'] },
        { on: 'air', who: ['winga'], roads: ['east~isle'] },
      ],
      world: {
        places: [
          { id: 'rest', name: 'Long Rest', kind: 'poi', x: 210, y: 0 },
          { id: 'far', name: 'Far Inn', kind: 'poi', x: 900, y: 900 },
        ],
        circles: [{ id: 2, x: 200, y: 0 }],
        routes: [{ from: 'east', to: 'mid', ids: [2] }],
        lanes: [],
      } as never,
      ground: { spots: { 2: { bandits: 3, nature: null, hash: 2 } } } as never,
    });
  assert.doesNotMatch(JSON.stringify(data), new RegExp(secret));
  assert.deepEqual(data.private, ['west~isle']);
  assert.deepEqual(data.inns, [{ id: 'rest', name: 'Long Rest', circle: '2' }]);
  assert.deepEqual(data.danger, { 2: [3, 0, 2] });
  assert.equal(travelNames(data)['ways/shared/both'], 'Shared Wagon / Boat');
});

test('the lane is drawn out from its start, with chevrons only where the map is on the screen', () => {
  const line: Point[] = [
    [0, 0],
    [100, 0],
    [100, 100],
  ];
  assert.equal(lengthOf(line), 200);
  assert.deepEqual(cut(line, 0.75), [
    [0, 0],
    [100, 0],
    [100, 50],
  ]);
  assert.equal(cut(line, 1), line);
  const all = { gap: 10, size: 2, shift: 5, shown: 1 },
    marks = (d: string) => d.split('M').length - 1;
  const whole = marks(chevrons(line, { ...all, box: [-10, -10, 200, 200] }));
  assert.ok(whole >= 19 && whole <= 21, String(whole));
  const near = marks(chevrons(line, { ...all, box: [0, -10, 40, 10] }));
  assert.ok(near > 0 && near < whole / 2, String(near));
  assert.ok(marks(chevrons(line, { ...all, box: [-10, -10, 200, 200], shown: 0.5 })) <= whole / 2 + 1);
});
