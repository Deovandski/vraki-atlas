// The sound library and the facts under it (sounds/README.md).
//
//   npm run sounds                 writes sounds/made/heard.json again, and says what is wrong
//   npm run sounds -- --check      writes nothing, and fails when anything is wrong or out of date
//   npm run sounds -- --measure    prints the length and the sha256 of every file, for a new line in sounds.json
//   npm run sounds -- --of sanbi   says what one hears in a town, a zone or a kingdom
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Layout } from '../src/atlas/model.ts';
import { factProblems, libraryProblems, playable, type Measured } from '../src/sounds/check.ts';
import { hearing, heardText, type Heard } from '../src/sounds/heard.ts';
import type { Facts, Library } from '../src/sounds/library.ts';
import type { Path } from '../src/world/types.ts';
import { WORLD, worldFiles } from './world.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const SOUNDS = path.join(ROOT, 'sounds');
const HEARD = path.join(SOUNDS, 'made', 'heard.json');
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;

export const library = (): Library => read(path.join(SOUNDS, 'sounds.json'));
export const facts = (): Facts => ({
  voices: read(path.join(SOUNDS, 'voices.json')),
  ground: read(path.join(SOUNDS, 'ground.json')),
  water: read(path.join(SOUNDS, 'water.json')),
});
/** The layouts of every town, the ones without a name included. */
export function layouts(): Record<string, Layout> {
  const folder = path.join(ROOT, 'drafts', 'layouts');
  return Object.fromEntries(
    fs
      .readdirSync(folder)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => [f.slice(0, -5), read<Layout>(path.join(folder, f))]),
  );
}
const hundredths = (s: number): number => Math.round(s * 100) / 100;
/** How long a WAV file is: its "fmt " part says how many bytes a second takes, and its "data" part how many there are. */
function wavSeconds(wav: Buffer): number {
  let rate = 0;
  for (let at = 12; at + 8 <= wav.length;) {
    const part = wav.toString('latin1', at, at + 4),
      size = wav.readUInt32LE(at + 4);
    if (part === 'fmt ') rate = wav.readUInt32LE(at + 16);
    if (part === 'data' && rate) return hundredths(size / rate);
    at += 8 + size + (size % 2);
  }
  throw new Error('a WAV file without a sound in it');
}
/** How long a sound is. In an Ogg Vorbis file the last page says how many samples came before its end, and the first
 *  one how many there are in a second. */
export function seconds(ogg: Buffer): number {
  if (ogg.toString('latin1', 0, 4) === 'RIFF' && ogg.toString('latin1', 8, 12) === 'WAVE') return wavSeconds(ogg);
  const head = ogg.indexOf('\x01vorbis', 0, 'latin1'),
    last = ogg.lastIndexOf('OggS', undefined, 'latin1');
  if (ogg.toString('latin1', 0, 4) !== 'OggS' || head < 0) throw new Error('neither an Ogg Vorbis nor a WAV file');
  return hundredths(Number(ogg.readBigInt64LE(last + 6)) / ogg.readUInt32LE(head + 12));
}
/** Every file in sounds/files/, by its path from sounds/. */
export function measured(): { files: Record<string, Measured>; wrong: string[] } {
  const files: Record<string, Measured> = {},
    wrong: string[] = [];
  for (const one of fs.readdirSync(path.join(SOUNDS, 'files'), { recursive: true, withFileTypes: true })) {
    if (!one.isFile()) continue;
    const full = path.join(one.parentPath, one.name),
      name = path.relative(SOUNDS, full).split(path.sep).join('/'),
      bytes = fs.readFileSync(full);
    try {
      files[name] = { sha256: createHash('sha256').update(bytes).digest('hex'), seconds: seconds(bytes) };
    } catch (e) {
      wrong.push(`sounds/${name} is ${(e as Error).message}.`);
    }
  }
  return { files, wrong };
}
/** How much of the picture of each town is water, from 0 to 1 (`walk` in views/). */
export function seen(): Record<string, number> {
  const folder = path.join(ROOT, 'views'),
    out: Record<string, number> = {};
  for (const f of fs.readdirSync(folder).sort()) {
    if (!f.endsWith('.json') || f === 'types.json') continue;
    const { id, walk } = read<{ id: string; walk: string[] }>(path.join(folder, f));
    let [wet, all] = [0, 0];
    for (const [, n, ground] of walk.join('').matchAll(/(\d+)(\D)/g)) {
      all += +n;
      if (ground === 'w') wet += +n;
    }
    out[id] = wet / all;
  }
  return out;
}
export const heard = (): Heard =>
  hearing(worldFiles(), read<{ paths: Path[] }>(path.join(WORLD, 'paths.json')).paths, layouts(), seen(), facts());
export function problems(): string[] {
  const told = facts(),
    { files, wrong } = measured();
  return [
    ...wrong,
    ...libraryProblems(library(), files, playable(told)),
    ...factProblems(told, worldFiles(), layouts()),
  ];
}

function tell(id: string): void {
  const { kingdoms, zones, towns } = heard(),
    all = { kingdom: kingdoms, zone: zones, town: towns };
  let any = false;
  for (const [kind, list] of Object.entries(all))
    for (const place of list as (Heard['towns'][number] | Heard['zones'][number])[]) {
      if (place.id !== id) continue;
      any = true;
      console.log(`The ${kind} ${id}. Water: ${place.water.join(', ') || 'none'}.`);
      for (const hour of ['dawn', 'day', 'dusk', 'night'] as const)
        console.log(`  ${hour.padEnd(6)}${place[hour].join(', ') || 'nobody'}`);
      if (place.less.length) console.log(`  There are fewer of these: ${place.less.join(', ')}`);
      for (const [call, when] of Object.entries(place.seasons)) console.log(`  ${call} only in ${when.join(', ')}`);
    }
  if (!any) console.log(`There is no town, zone or kingdom "${id}".`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args[0] === '--of') tell(args[1]);
  else if (args[0] === '--measure')
    for (const [file, m] of Object.entries(measured().files)) console.log(`${file}  ${m.seconds}  ${m.sha256}`);
  else {
    const wrong = problems();
    // With something wrong in the facts there may be nothing to work out.
    if (!wrong.length) {
      const text = heardText(heard()),
        same = fs.existsSync(HEARD) && fs.readFileSync(HEARD, 'utf8') === text;
      if (!same && args.includes('--check'))
        wrong.push('sounds/made/heard.json is not up to date: run `npm run sounds`.');
      else if (!same) {
        fs.mkdirSync(path.dirname(HEARD), { recursive: true });
        fs.writeFileSync(HEARD, text);
        console.log('sounds/made/heard.json is written again.');
      }
    }
    for (const w of wrong) console.error(`- ${w}`);
    if (wrong.length) process.exitCode = 1;
    else console.log(`${library().sounds.length} sounds, and ${facts().voices.voices.length} creatures with a voice.`);
  }
}
