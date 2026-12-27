// The official map and the travel rules, in world/ (its README.md says what each file is).
//
//   npm run world                        makes world/paths.json again, and says what doesn't fit together
//   npm run world -- --check             writes nothing, and fails when anything is wrong or out of date
//   npm run world -- --mail sanbi forway how long a letter takes between two towns
//
// `npm test` checks the same (tools/test-world.ts). The checks are src/world/check.ts and the paths src/world/paths.ts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { post } from '../src/atlas/winga.ts';
import { worldProblems } from '../src/world/check.ts';
import { pathsText, stretches } from '../src/world/paths.ts';
import type { Path, WorldFiles } from '../src/world/types.ts';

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
const made = ({ world, travel, zones }: WorldFiles): Path[] => stretches(world, travel, zones.zones);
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
/** What is wrong with world/, paths.json included. */
export function problems(): string[] {
  const files = worldFiles();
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
