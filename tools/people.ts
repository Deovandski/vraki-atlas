// The people of Vraki: makes a region's people from the rules in people/, and checks them.
//
//   npm run people -- sanbi            makes people/made/sanbi.vppl.gz again (not for a region that is approved)
//   npm run people -- --change sanbi   makes the changes of people/changes.json to an approved region, once
//   npm run people -- --check          CI: the rules fit together, and every region's file keeps the limits
//
// The format and the limits are in people/README.md.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { RACES, pack, unpack, type People, type Race } from '../src/people/file.ts';
import { make, type Moves, type NameList, type Rules, type Region, type Trade } from '../src/people/make.ts';
import { change, type Changes } from '../src/people/change.ts';
import { problems, summary } from '../src/people/check.ts';

const DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'people');
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')) as T;
export const ECONOMIES = [
  { id: 'sanbi', name: 'Sanbi Region' },
  { id: 'tolerideme', name: 'Tolerideme Region' },
  { id: 'freeish', name: 'Freeish Region' },
  { id: 'gandew', name: 'Gandew Region' },
];
/** Which races live in a region, so nobody comes from where there are none of them. */
const racesOf = (id: string): Race[] => {
  const file = `regions/${id}.json`;
  return fs.existsSync(path.join(DIR, file))
    ? RACES.filter((r) => read<Region>(file).places.some((p) => p.races[r]))
    : [...RACES];
};
export function rulesFor(id: string): Rules {
  const { _about: _a, ...races } = read<Rules['races'] & { _about: string }>('races.json');
  // The official map comes from HusbandOutWorld (`npm run data`), and only making people needs it.
  const map = path.join(DIR, '../public/data/world-map.json'),
    spots: Rules['spots'] = {};
  if (fs.existsSync(map))
    for (const p of (JSON.parse(fs.readFileSync(map, 'utf8')) as { places: { id: string; x: number; y: number }[] })
      .places)
      spots[p.id] = { x: p.x, y: p.y };
  return {
    moves: read<Moves>('moves.json'),
    spots,
    races,
    trades: read<{ trades: Trade[] }>('trades.json').trades,
    character: read<Rules['character']>('character.json'),
    region: read<Region>(`regions/${id}.json`),
    names: Object.fromEntries(
      fs
        .readdirSync(path.join(DIR, 'names'))
        .sort()
        .map((f) => [f.replace('.json', ''), read<NameList>(`names/${f}`)]),
    ),
    elsewhere: ECONOMIES.filter((e) => e.id !== id).map((e) => ({ ...e, races: racesOf(e.id) })),
    known: read<{ names: string[] }>('known.json').names,
  };
}
export const made = (id: string): People =>
  unpack(new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(DIR, 'made', `${id}.vppl.gz`)))));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2).filter((a) => a !== '--change'),
    changing = process.argv.includes('--change'),
    ids = fs
      .readdirSync(path.join(DIR, 'regions'))
      .map((f) => f.replace('.json', ''))
      .sort();
  let bad = 0;
  if (!args.includes('--check'))
    for (const id of args) {
      const region = read<Region & { approved?: string }>(`regions/${id}.json`);
      if (changing) {
        fs.writeFileSync(
          path.join(DIR, 'made', `${id}.vppl.gz`),
          zlib.gzipSync(pack(change(made(id), region, read<Changes>('changes.json'))), { level: 9 }),
        );
        continue;
      }
      if (region.approved) {
        console.error(`${region.name} was approved on ${region.approved}, so its people stay as they are.`);
        process.exit(1);
      }
      const t = performance.now(),
        people = make(rulesFor(id)),
        file = zlib.gzipSync(pack(people), { level: 9 });
      fs.mkdirSync(path.join(DIR, 'made'), { recursive: true });
      fs.writeFileSync(path.join(DIR, 'made', `${id}.vppl.gz`), file);
      console.log(
        `${region.name}: ${people.all.length} people, ${Math.round(file.length / 1024)} KB, ${Math.round(performance.now() - t)} ms`,
      );
    }
  for (const id of args.includes('--check') ? ids : args) {
    const rules = rulesFor(id),
      people = made(id),
      wrong = problems(people, rules);
    bad += wrong.length;
    for (const w of wrong) console.error(`${id}: ${w}`);
    console.log(summary(people));
  }
  if (bad) process.exit(1);
}
