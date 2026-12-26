// Fact sheets: what is true about a place that changes, such as Bahyum Castle, for any game in any engine.
//
//   npm run facts                                 checks facts/<place>.json and writes its examples again
//   npm run facts -- --check                      CI: only looks
//   npm run facts -- --made castle.json           is what a game made still the place? (exit 1 when a limit is broken)
//   npm run facts -- --apply saved.json           what a file saved on the Facts page would change
//   npm run facts -- --apply saved.json --write --date 2026-12-25     changes it, as Deovandski's ruling of that day
//
// facts/ is committed: HusbandOutWorld copies it, and the games take it from there. The format is in facts/README.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { broken } from '../src/facts/broken.ts';
import { ENOUGH, TESTS, check, type Finding } from '../src/facts/check.ts';
import { examples } from '../src/facts/example.ts';
import { edits, lostOnMap, print, problems, rule, type Facts, type Made } from '../src/facts/model.ts';

const DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'facts');
const read = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8'));
export const places = (): string[] =>
  fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith('.json') && !f.endsWith('.schema.json'))
    .map((f) => f.slice(0, -5))
    .sort();
export const sheet = (place: string): Facts => read(path.join(DIR, `${place}.json`)) as Facts;

/** Every file under facts/examples/, from the fact sheets: one that keeps the limits, and one that breaks each. */
export function exampleFiles(): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of places()) {
    const f = sheet(p);
    out.set(`${p}/good.json`, print(examples(f, f.states.length > 1 ? 1 : ENOUGH, 2, 10)));
    for (const l of f.limits) out.set(`${p}/broken-${l.id}.json`, print(broken(f, l)));
  }
  return out;
}
/** Every point and zone of the official map, once `npm run build` has copied it. */
function mapKeys(): Set<string> | null {
  const data = path.join(path.dirname(DIR), 'public', 'data'),
    map = path.join(data, 'world-map.json'),
    zones = path.join(data, 'zones.json');
  if (!fs.existsSync(map) || !fs.existsSync(zones)) return null;
  const lists: Record<string, { id: string | number }[]> = {
    ...(read(map) as Record<string, { id: string | number }[]>),
    zones: (read(zones) as { zones: { id: string }[] }).zones,
  };
  return new Set(['places', 'unnamed', 'circles', 'zones'].flatMap((l) => lists[l].map((r) => `${l}/${r.id}`)));
}
/** What is wrong with the fact sheets and out of date in the examples. */
export function outOfDate(): string[] {
  const wrong = places().flatMap((p) => {
    const f = sheet(p);
    return [
      ...(f.place === p ? [] : [`${p}.json is for "${f.place}"`]),
      ...problems(f, Object.keys(TESTS)).map((x) => `${p}: ${x}`),
    ];
  });
  if (wrong.length) return wrong;
  const want = exampleFiles(),
    dir = path.join(DIR, 'examples');
  const have = fs.existsSync(dir)
    ? (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.json'))
    : [];
  return [
    ...[...want]
      .filter(([f, text]) => !have.includes(f) || fs.readFileSync(path.join(dir, f), 'utf8') !== text)
      .map(([f]) => `examples/${f}`),
    ...have.filter((f) => !want.has(f)).map((f) => `examples/${f} (not needed)`),
  ];
}

function main(args: string[]): number {
  const after = (flag: string) => {
    const i = args.indexOf(flag);
    return i < 0 ? undefined : args[i + 1];
  };
  const made = after('--made'),
    saved = after('--apply');
  if (made) {
    const m = read(made) as Made;
    if (!places().includes(m.place)) {
      console.log(`There is no fact sheet for "${m.place}".`);
      return 1;
    }
    const r = check(sheet(m.place), m),
      say = (title: string, list: Finding[]) => {
        for (const x of list)
          console.log(
            `${title}: ${x.limit}. ${x.says}\n  ${x.where.slice(0, 5).join(', ')}${x.where.length > 5 ? ` and ${x.where.length - 5} more` : ''}`,
          );
      };
    for (const x of r.unreadable) console.log(`Can't read it: ${x}`);
    say('Broken', r.broken);
    say('Give a reason for', r.unexplained);
    say('Not enough to tell', r.untested);
    for (const x of r.explained) console.log(`Different on purpose: ${x.limit}. ${x.reason}`);
    const ok = !r.unreadable.length && !r.broken.length && !r.unexplained.length;
    if (ok) console.log(`${m.game}: it keeps the limits of ${sheet(m.place).name}.`);
    return ok ? 0 : 1;
  }
  if (saved) {
    const next = read(saved) as Facts,
      wrong = problems(next, Object.keys(TESTS));
    if (wrong.length || !places().includes(next.place)) {
      console.log(wrong.length ? wrong.join('\n') : `There is no fact sheet for "${next.place}".`);
      return 1;
    }
    const was = sheet(next.place),
      list = edits(was, next);
    if (next.revision !== was.revision)
      console.log(
        `(!) The file was saved from revision ${next.revision}, and the fact sheet is at ${was.revision}: rows changed since then would go back. Read the list with care.`,
      );
    for (const e of list)
      console.log(
        `${!e.was ? 'New' : !e.now ? 'Removed' : 'Changed'}, ${e.list}, ${e.id}${e.was ? `\n  was ${JSON.stringify(e.was)}` : ''}${e.now ? `\n  now ${JSON.stringify(e.now)}` : ''}`,
      );
    if (!list.length) console.log('Nothing changes.');
    if (list.length && args.includes('--write')) {
      const date = after('--date');
      if (!/^\d{4}-\d\d-\d\d$/.test(date ?? '')) {
        console.log('--write needs --date, the day Deovandski handed the file over.');
        return 1;
      }
      fs.writeFileSync(path.join(DIR, `${next.place}.json`), print(rule(was, next, date!)));
    } else return 0;
  }
  const keys = mapKeys(),
    lost = keys ? places().flatMap((p) => lostOnMap(sheet(p), keys).map((x) => `${p}: ${x}`)) : [];
  if (!keys)
    console.log(
      'The official map isn’t here yet (npm run build copies it), so names of points and zones were not checked.',
    );
  const late = [...outOfDate(), ...lost];
  if (args.includes('--check')) {
    if (late.length) console.log(`Run npm run facts. Out of date or wrong:\n  ${late.join('\n  ')}`);
    return late.length ? 1 : 0;
  }
  if (late.some((x) => !x.startsWith('examples/'))) {
    console.log(late.join('\n'));
    return 1;
  }
  fs.rmSync(path.join(DIR, 'examples'), { recursive: true, force: true });
  for (const [file, text] of exampleFiles()) {
    fs.mkdirSync(path.dirname(path.join(DIR, 'examples', file)), { recursive: true });
    fs.writeFileSync(path.join(DIR, 'examples', file), text);
  }
  console.log(late.length ? `Wrote ${late.join(', ')}` : 'facts/ is up to date.');
  return 0;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  process.exitCode = main(process.argv.slice(2));
