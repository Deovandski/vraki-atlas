// Where the pictures of the novels were taken, world/waypoints.json (npm test): the real file fits, and a mistake is found.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Point } from '../src/atlas/model.ts';
import { waypointProblems, type Waypoint } from '../src/world/waypoints.ts';
import { waypointFiles } from './world.ts';

const { file, places, grounds } = waypointFiles();
/** What the check says once `change` was made to the waypoint of volume 1, chapter VI, subchapter 5. */
function after(change: Partial<Waypoint>): string {
  const waypoints = file.waypoints.map((w) => (w.id === 'vol-1-6-5' ? { ...w, ...change } : w));
  return waypointProblems({ ...file, waypoints }, places, grounds).join('\n');
}
const SET = { at: [2442, 978.2] as Point, bearing: 200, pitch: 0, fov: 50 };

test('every picture of volumes 1 to 3 has its waypoint, and each one fits the map', () => {
  assert.deepEqual(waypointProblems(file, places, grounds), []);
  const count = (volume: number) => file.waypoints.filter((w) => w.volume === volume).length;
  assert.deepEqual([count(1), count(2), count(3)], [28, 30, 30]);
  assert.ok(
    file.waypoints.every((w) => w.volume <= 3),
    'only published volumes belong in this file',
  );
});

test('a spot can be set, in a town, in a room and on the open road', () => {
  assert.equal(after(SET), '');
  assert.equal(after({ ...SET, basis: 'stated' }), '');
  assert.equal(after({ ...SET, view: 'sanbi-castle-1', room: 'kitchen', at: [500, 140] }), '');
  assert.equal(after({ ...SET, view: 'embassy', room: 'floor-3', at: [100, 100] }), '');
  assert.equal(after({ ...SET, place: null, view: 'world', at: [2510, 960] }), '');
});

test('a waypoint that points nowhere is found', () => {
  assert.match(after({ id: 'vol-1-6-4' }), /it is there twice/);
  assert.match(after({ picture: 'Vol1/6_4.png' }), /another picture/);
  assert.match(after({ place: 'atlantis' }), /no place "atlantis"/);
  assert.match(after({ near: 'sanbi-no-such-inn' }), /no place "sanbi-no-such-inn"/);
  assert.match(after({ view: 'sanbi-castle-9' }), /no view "sanbi-castle-9"/);
  assert.match(after({ view: 'sanbi-castle-1', room: 'ballroom' }), /no room or floor "ballroom"/);
  assert.match(after({ view: 'world' }), /needs a view of that place/);
  assert.match(after({ ...SET, at: [100, 100] }), /outside its view/);
  assert.match(after({ ...SET, view: null }), /no view that the spot is in/);
  assert.match(after({ ...SET, bearing: null }), /bearing/);
  assert.match(after({ basis: 'stated' }), /no spot yet/);
});
