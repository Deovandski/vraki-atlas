// The seasons of the towns' pixel pictures (src/atlas/pixel/seasons.ts). Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { YEAR, type Canvas, type Time } from '../src/atlas/pixel/canvas.ts';
import type { Second } from '../src/atlas/pixel/inside.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';
import { OPEN_AIR, sideView } from '../src/atlas/pixel/sides.ts';
import { pixelView, type Looks } from '../src/atlas/pixel/view.ts';
import type { Layout, Point } from '../src/atlas/model.ts';
import { dressOf, dressTown, momentsOf } from '../src/atlas/seasons.ts';

const read = (file: string): unknown => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const looks = read('drafts/pixel.json') as Looks,
  scenery = new Scenery(read('drafts/scenery.json') as { rows: string[] }),
  second = read('drafts/sides.json') as Second,
  layout = (id: string) => read(`drafts/layouts/${id}.json`) as Layout,
  town = (id: string, year: boolean) => pixelView(layout(id), looks, scenery, second, year);
const at = (c: Canvas, time: Time) => c.layers[YEAR.indexOf(time)];
/** How much of a picture passes, 0 to 1. */
const share = (px: Uint32Array, f: (r: number, g: number, b: number) => boolean): number =>
  px.reduce((n, c) => n + Number(f(c >> 16, (c >> 8) & 255, c & 255)), 0) / px.length;
const white = (r: number, g: number, b: number) => Math.min(r, g, b) > 195 && b >= r - 4,
  green = (r: number, g: number, b: number) => g > r + 12 && g > b + 12,
  orange = (r: number, g: number, b: number) => r > g + 40 && g > b + 15;

const forest = town('sanbi', true).picture;

test('summer is the official picture, and the seasons move nothing', () => {
  for (const id of ['sanbi', 'endlessfog']) {
    const summer = town(id, false),
      year = town(id, true);
    assert.deepEqual(year.data, summer.data, id);
    assert.deepEqual(at(year.picture, 'summer'), summer.picture.px, id);
    assert.equal(summer.picture.layers.length, 1);
    assert.equal(year.picture.layers.length, YEAR.length);
  }
});

test('a change to a layout is in every season', () => {
  const edited = structuredClone(layout('sandwich'));
  const spot = (edited.places as { at?: Point }[]).find((p) => p.at)!;
  spot.at = [spot.at![0] + 6, spot.at![1] + 6];
  const was = town('sandwich', true).picture,
    now = pixelView(edited, looks, scenery, second, true).picture;
  for (const time of YEAR) assert.notDeepEqual(at(now, time), at(was, time), time);
});

test('leaves turn in fall and are gone in winter, spring is on its way, and snow is white', () => {
  assert.ok(share(at(forest, 'fall'), orange) > share(at(forest, 'summer'), orange) + 0.03);
  const greens = YEAR.map((time) => share(at(forest, time), green));
  assert.ok(greens[0] > greens[1], 'spring is never greener than summer');
  assert.ok(greens[1] > greens[3], 'and greener than winter');
  assert.ok(share(at(forest, 'snow'), white) > share(at(forest, 'winter'), white) + 0.2);
});

test('there is no snow where it never gets cold, and only a veil in the desert', () => {
  for (const [id, look] of Object.entries(looks.places)) {
    if (look.seasons !== 'mild') continue;
    const { picture } = town(id, true);
    assert.deepEqual(at(picture, 'snow'), at(picture, 'winter'), id);
    assert.notDeepEqual(at(picture, 'fall'), at(picture, 'summer'), id);
  }
  const { picture } = town('gandew', true);
  assert.ok(share(at(picture, 'snow'), white) < share(at(forest, 'snow'), white));
});

test('the redtrees keep their leaves', () => {
  const { picture } = town('bahyum', true),
    red = (r: number, g: number, b: number) => r > g + 25 && b > g + 5;
  for (const time of YEAR) assert.ok(share(at(picture, time), red) > 0.01, time);
  assert.ok(share(at(picture, 'winter'), red) < share(at(picture, 'summer'), red), 'faded');
});

test('a second view in the open air has seasons, and a room has none', () => {
  let rooms = 0,
    outside = 0;
  for (const side of second.sides) {
    if (OPEN_AIR.includes(side.side) ? outside++ > 2 : rooms++ > 2) continue;
    const { picture } = sideView(side, second, layout(side.of ?? 'sanbi'), looks, scenery, true);
    assert.equal(picture.layers.length, OPEN_AIR.includes(side.side) ? YEAR.length : 1, side.id);
  }
  assert.ok(rooms && outside);
});

test('a town is put together again only for a change that can be seen', () => {
  const summer = { from: 'summer', to: 'summer', part: 1 } as const,
    fall = (part: number) => ({ from: 'summer', to: 'fall', part }) as const;
  assert.equal(dressOf(summer, 0), null);
  assert.equal(dressOf(fall(0.01), 0), null); // hardly begun is still summer
  assert.equal(dressOf(fall(0.5), 0)!.key, dressOf(fall(0.51), 0)!.key);
  assert.notEqual(dressOf(fall(0.5), 0)!.key, dressOf(fall(0.6), 0)!.key);
  assert.deepEqual(dressOf(fall(0.99), 0), dressOf({ from: 'fall', to: 'fall', part: 1 }, 0));
  assert.equal(dressOf(summer, 1)!.cover, 1);
});

test('trees turn whole and one at a time, and the start and the end are the pictures themselves', () => {
  const wide = 40,
    things = new Uint16Array(wide * wide).map((_, i) => (i % wide < 20 ? 0 : 1 + Math.floor(i / wide / 4))),
    turn = new Uint8ClampedArray(things.length * 4),
    flat = (v: number) => new Uint8ClampedArray(things.length * 4).map((_, i) => (i % 4 === 3 ? 255 : v));
  momentsOf(things).forEach((m, i) => turn.set([m, m, m, 255], i * 4));
  const part = (p: number, cover = 0) => {
    const from = flat(0);
    dressTown({ from, to: flat(200), turn, snow: flat(255) }, wide, {
      from: 'summer',
      to: 'fall',
      part: p,
      cover,
      key: '',
    });
    return from;
  };
  assert.deepEqual(part(0), flat(0));
  assert.deepEqual(part(1), flat(200));
  assert.deepEqual(part(1, 1), flat(255));
  const half = part(0.5),
    trees = new Map<number, Set<number>>();
  things.forEach((n, i) => n && trees.set(n, (trees.get(n) ?? new Set()).add(half[i * 4])));
  for (const [n, colours] of trees) assert.equal(colours.size, 1, `tree ${n} is in one piece`);
  assert.equal(new Set([...trees.values()].map((s) => [...s][0])).size, 2, 'some have turned and some have not');
});
