// Where the pictures of the novels were "taken": what world/waypoints.json holds, and what is wrong with it. Its fields are
// in world/README.md. Vraki-Wanderer reads the file, so a spot has to lie in a view that is there.
import type { Point } from '../atlas/model.ts';

export interface Waypoint {
  id: string;
  picture: string;
  volume: number;
  chapter: number;
  subchapter: number;
  place: string | null;
  view: string | null;
  room: string | null;
  near: string | null;
  at: Point | null;
  eye: number;
  bearing: number | null;
  pitch: number | null;
  fov: number | null;
  basis: string;
  source: string;
}
/** What a spot can lie in: how far its coordinates go, and the rooms and floors that it can name. */
export interface Ground {
  bounds: [number, number, number, number];
  rooms: string[];
}

const BASES = ['proposed', 'stated'];
const between = (n: number | null, low: number, high: number) => n !== null && n >= low && n <= high;

/** Everything that is wrong with the waypoints, as sentences. `grounds` is every view by its id, `world` included. */
export function waypointProblems(
  { format, waypoints }: { format: number; waypoints: Waypoint[] },
  places: Set<string>,
  grounds: Map<string, Ground>,
): string[] {
  const bad: string[] = [],
    ids = new Set<string>(),
    order = waypoints.map((w) => w.volume * 10000 + w.chapter * 100 + w.subchapter);
  if (format !== 1) bad.push(`waypoints.json: nobody here knows format ${format}.`);
  if (order.some((n, i) => i > 0 && n < order[i - 1]))
    bad.push('waypoints.json: the waypoints are not in the order of the books.');
  for (const w of waypoints) {
    const say = (what: string) => bad.push(`waypoints.json, ${w.id}: ${what}`),
      ground = w.view === null ? undefined : grounds.get(w.view);
    if (ids.has(w.id)) say('it is there twice.');
    ids.add(w.id);
    if (w.id !== `vol-${w.volume}-${w.chapter}-${w.subchapter}`)
      say('its id is not its volume, chapter and subchapter.');
    if (w.picture !== `Vol${w.volume}/${w.chapter}_${w.subchapter}.png`) say(`${w.picture} is another picture.`);
    for (const id of [w.place, w.near]) if (id !== null && !places.has(id)) say(`there is no place "${id}".`);
    if (w.view !== null && !ground) say(`there is no view "${w.view}".`);
    if (w.view === 'world' && w.place !== null) say('a spot in a place needs a view of that place, not the world map.');
    if (w.room !== null && !ground?.rooms.includes(w.room)) say(`its view has no room or floor "${w.room}".`);
    if (!BASES.includes(w.basis)) say(`"${w.basis}" is not a basis: ${BASES.join(' or ')}.`);
    if (!w.source) say('it has no source.');
    if (!(w.eye > 0)) say('its eye has to be above the ground.');
    if (w.at === null) {
      if (w.basis === 'stated') say('it is stated, but it has no spot yet.');
      continue;
    }
    // Once somebody has set the spot, all of it has to be there: a camera with half its numbers shows something else.
    if (!ground) say('it has a spot, but no view that the spot is in.');
    else {
      const [x0, y0, x1, y1] = ground.bounds;
      if (!between(w.at[0], x0, x1) || !between(w.at[1], y0, y1)) say(`${w.at} is outside its view.`);
    }
    if (!between(w.bearing, 0, 360)) say('its bearing goes from 0 (north) round to 360.');
    if (!between(w.pitch, -90, 90)) say('its pitch goes from -90 (down) to 90 (up).');
    if (!between(w.fov, 5, 120)) say('its fov, the height of the picture, goes from 5 to 120 degrees.');
  }
  return bad;
}
