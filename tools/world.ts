// The official map and the travel rules, in world/ (its README.md says what each file is).
//
//   npm run world                        makes world/paths.json again, and says what doesn't fit together
//   npm run world -- --check             writes nothing, and fails when anything is wrong or out of date
//   npm run world -- --mail sanbi forway how long a letter takes between two towns
//
// `npm test` checks the same (tools/test-world.ts). The checks are src/world/check.ts, the paths
// src/world/paths.ts, and the ways the boats take on them src/world/water.ts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Gate } from '../src/atlas/gates.ts';
import type { Layout, Point } from '../src/atlas/model.ts';
import type { Joined } from '../src/atlas/pixel/inside.ts';
import { Scenery, WET } from '../src/atlas/pixel/scenery.ts';
import type { ViewData } from '../src/atlas/pixel/view.ts';
import { fade } from '../src/atlas/towns.ts';
import { post } from '../src/atlas/winga.ts';
import { worldProblems } from '../src/world/check.ts';
import { pathsText, stretches } from '../src/world/paths.ts';
import type { Path, WorldFiles } from '../src/world/types.ts';
import { waypointProblems, type Ground, type Waypoint } from '../src/world/waypoints.ts';
import { overWater, type GateAt, type Wet } from '../src/world/water.ts';

export const WORLD = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'world');
const PATHS = path.join(WORLD, 'paths.json');
const read = <T>(name: string): T => JSON.parse(fs.readFileSync(path.join(WORLD, name), 'utf8')) as T;

export const worldFiles = (): WorldFiles => ({
  world: read('world-map.json'),
  zones: read('zones.json'),
  waters: read('water-regions.json'),
  habitats: read('habitats.json'),
  travel: read('travel.json'),
  calendar: read('calendar.json'),
  creatures: read('creatures.json'),
});
const draft = <T>(name: string): T =>
  JSON.parse(fs.readFileSync(path.join(path.dirname(WORLD), 'drafts', name), 'utf8')) as T;
/** The water of a city's own picture, which lies over the world map in the Detailed View and has a shore of its own. It
 *  says nothing (null) where the picture isn't there or has faded. A village's is a dot made large, so it doesn't count. */
function cityWater(): (at: Point) => boolean | null {
  const root = path.dirname(WORLD),
    outside = new Set(
      draft<{ sides: { of: string; side: string }[] }>('sides.json')
        .sides.filter((s) => s.side === 'outside')
        .map((s) => s.of),
    ),
    cities: { from: Point; scale: number; size: Point; rows: string[] }[] = [];
  for (const name of fs.readdirSync(path.join(root, 'views')).sort()) {
    if (!name.endsWith('.json') || name === 'types.json') continue;
    const view = JSON.parse(fs.readFileSync(path.join(root, 'views', name), 'utf8')) as ViewData;
    if (view.frame?.space !== 'world' || outside.has(view.id)) continue;
    cities.push({
      ...view.frame,
      size: view.size,
      rows: view.walk.map((row) => row.replace(/(\d+)(\D)/g, (_, n: string, ground: string) => ground.repeat(+n))),
    });
  }
  return ([x, y]) => {
    for (const { from, scale, size, rows } of cities) {
      const [u, v] = [(x - from[0]) * scale, (y - from[1]) * scale];
      if (u < 0 || v < 0 || u >= size[0] || v >= size[1] || fade(u, v, ...size) < 0.5) continue;
      const cell = size[0] / rows[0].length;
      return 'wp'.includes(rows[Math.floor(v / cell)][Math.floor(u / cell)]); // under a bridge there is water too
    }
    return null;
  };
}
/** Where there is water on the map, and every gate and dock by the stretch it belongs to. */
export function shores(): { wet: Wet; gate: GateAt } {
  const city = cityWater(),
    ground = new Scenery(draft('scenery.json')),
    gates = new Map<string, { at: Point; land: boolean }>();
  for (const name of fs.readdirSync(path.join(path.dirname(WORLD), 'drafts', 'layouts')).sort())
    if (name.endsWith('.json'))
      for (const g of draft<{ gates?: Gate[] }>(`layouts/${name}`).gates ?? [])
        for (const id of g.joins) gates.set(id, { at: g.at, land: g.kind === 'road' });
  return {
    wet: (at) => city(at) ?? WET.includes(ground.at(at)),
    gate: (town, circle) => gates.get(`${town}~${circle}`) ?? null,
  };
}
const made = ({ world, travel, zones }: WorldFiles): Path[] => {
  const { wet, gate } = shores();
  return overWater(stretches(world, travel, zones.zones), world, wet, gate);
};
const upToDate = (paths: Path[]): boolean =>
  fs.existsSync(PATHS) && fs.readFileSync(PATHS, 'utf8') === pathsText(paths);

/** Writes world/paths.json again. True when that changed it. While a road goes by something that is gone, there is no list
 *  to make, and problems() says why. */
export function makePaths(): boolean {
  let paths: Path[];
  try {
    paths = made(worldFiles());
  } catch {
    return false;
  }
  if (upToDate(paths)) return false;
  fs.writeFileSync(PATHS, pathsText(paths));
  return true;
}
/** The waypoints, with every place and view that one can name: the layouts, the second views and the world map itself. */
export function waypointFiles(): {
  file: { format: number; waypoints: Waypoint[] };
  places: Set<string>;
  grounds: Map<string, Ground>;
} {
  const root = path.dirname(WORLD),
    world = read<WorldFiles['world']>('world-map.json'),
    grounds = new Map<string, Ground>([['world', { bounds: [0, 0, ...world.size], rooms: [] }]]),
    json = (...at: string[]) =>
      fs
        .readdirSync(path.join(root, ...at))
        .filter((f) => f.endsWith('.json'))
        .map((f): unknown => JSON.parse(fs.readFileSync(path.join(root, ...at, f), 'utf8')));
  for (const { id, frame } of json('drafts', 'layouts') as Layout[])
    if (frame.bounds) grounds.set(id, { bounds: frame.bounds, rooms: [] });
  for (const { id, size, rooms = [], floors = [] } of json('views', 'sides') as (ViewData & Joined)[])
    grounds.set(id, { bounds: [0, 0, ...size], rooms: [...rooms, ...floors].map((r) => r.id) });
  return { file: read('waypoints.json'), places: new Set(world.places.map((p) => p.id)), grounds };
}
/** What is wrong with world/, paths.json included. */
export function problems(): string[] {
  const files = worldFiles(),
    { file, places, grounds } = waypointFiles();
  let paths: Path[];
  try {
    paths = made(files);
  } catch (error) {
    return [(error as Error).message];
  }
  return [
    ...(upToDate(paths)
      ? []
      : ['paths.json is not up to date with the roads and the travel rules: run `npm run world`.']),
    ...worldProblems(files, paths),
    ...waypointProblems(file, places, grounds),
  ];
}

if (import.meta.main) {
  const args = process.argv.slice(2),
    at = args.indexOf('--mail');
  if (at >= 0) {
    const files = worldFiles(),
      mail = post(files.world, files.travel, made(files)),
      [a, b] = args.slice(at + 1);
    if (!a || !b) throw new Error('Say two places: npm run world -- --mail sanbi forway');
    console.log(
      mail.days(a, b) === undefined
        ? `Winga mail flies only between embassies: ${a} has its mail at ${mail.nearest(a)}, and ${b} at ${mail.nearest(b)}.`
        : `${a} to ${b}: ${mail.circles(a, b)} circles, ${mail.days(a, b)} days, and an answer after ${mail.answer(a, b)}.`,
    );
  } else {
    if (!args.includes('--check') && makePaths()) console.log('world/paths.json is made again.');
    const wrong = problems();
    for (const w of wrong) console.error(`- ${w}`);
    if (wrong.length) process.exit(1);
    console.log('The files in world/ fit together.');
  }
}
