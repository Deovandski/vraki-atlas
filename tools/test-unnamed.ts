// The list of places that are currently unnamed (the Add panel). Run with `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as act from '../src/atlas/actions.ts';
import { Atlas } from '../src/atlas/model.ts';

const square = (x: number, y: number, r: number) => [
  [x, y],
  [x + r, y],
  [x + r, y + r],
  [x, y + r],
];
const atlasOf = () =>
  new Atlas({
    world: {
      places: [
        { id: 'forway', name: 'Forway', kind: 'city', x: 10, y: 10 },
        { id: 'inn', name: 'Inn', kind: 'landmark', x: 61, y: 61, in: 'forway' },
        { id: 'likenia', name: 'Likenia', kind: 'village', x: 80, y: 80 },
      ],
      unnamed: [
        { id: 'unnamed-10', x: 60, y: 60 },
        { id: 'unnamed-2', x: 12, y: 12 },
        { id: 'unnamed-3', x: 500, y: 12 },
      ],
      circles: [],
    },
    // A lake lies in the woods as a hole, with a zone of its own.
    zones: {
      zones: [
        { id: 'woods', name: 'Woods', shapes: [square(0, 0, 100), square(50, 50, 20)] },
        { id: 'lake', name: 'Lake', shapes: [square(50, 50, 20)] },
      ],
    },
  });

test('every unnamed village is listed by its number, with its zone and the nearest named place', () => {
  assert.deepEqual(act.unnamedVillages(atlasOf()), [
    { key: 'unnamed/unnamed-2', zone: 'Woods', near: 'Forway' },
    { key: 'unnamed/unnamed-3', zone: '', near: 'Likenia' },
    { key: 'unnamed/unnamed-10', zone: 'Lake', near: 'Likenia' },
  ]);
});
test('a village that gets its name leaves the list, and undo puts it back', () => {
  const atlas = atlasOf();
  atlas.commit('Name', act.nameMarker(atlas, 'unnamed/unnamed-2', 'Test Village').edits);
  assert.deepEqual(
    act.unnamedVillages(atlas).map((v) => v.key),
    ['unnamed/unnamed-3', 'unnamed/unnamed-10'],
  );
  atlas.undo();
  assert.equal(act.unnamedVillages(atlas).length, 3);
});
