// The profiles of the people of the World Lore, in every language it is translated into.
//
//   npm run profiles                        reads husbandoutworld.com and writes people/profiles/
//   npm run profiles -- --site <folder>     the same from a built copy of that website
//   npm run profiles -- --left              also says which lines are left out
//
// The words are HusbandOutWorld's (its page of the characters, Behind The Scenes included), and are never changed here.
// The format is in people/README.md, "The profiles". Needs the network, so the build and CI don't run it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { PROFILE_FORMAT, profileProblems, profilesOf, toldIn, type Told } from '../src/people/profiles.ts';

const DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'people', 'profiles'),
  SITE = 'https://www.husbandoutworld.com',
  PAGE = 'lore/characters/',
  LANGUAGES = ['zh', 'ja', 'pt', 'es', 'ar', 'ko', 'ms', 'th', 'de', 'vi', 'it', 'fr', 'hi', 'id'];
const args = process.argv.slice(2),
  site = args.includes('--site') ? args[args.indexOf('--site') + 1] : SITE;
async function page(lang: string): Promise<ReturnType<typeof parseHTML>['document']> {
  const where = `${lang && `${lang}/`}${PAGE}`;
  if (!/^https?:/.test(site)) return parseHTML(fs.readFileSync(path.join(site, where, 'index.html'), 'utf8')).document;
  const r = await fetch(`${site}/${where}`);
  if (!r.ok) throw new Error(`${site}/${where}: ${r.status}`);
  return parseHTML(await r.text()).document;
}
/** One person per line, so that a change to somebody is a change of one line. */
const file = (lang: string, key: string, rows: string[]): string =>
  `{\n "format": ${PROFILE_FORMAT},\n "language": "${lang}",\n "${key}": ${rows.length ? `[\n${rows.map((r) => `  ${r}`).join(',\n')}\n ]` : '[]'}\n}\n`;

const { all, left, order } = profilesOf(await page('')),
  told: Record<string, Record<string, Told>> = {};
for (const lang of LANGUAGES) told[lang] = toldIn(await page(lang), all, order);
const wrong = profileProblems(all, told);
if (wrong.length) {
  console.error(wrong.join('\n'));
  process.exit(1);
}
fs.mkdirSync(DIR, { recursive: true });
fs.writeFileSync(
  path.join(DIR, 'en.json'),
  file(
    'en',
    'people',
    all.map((p) => JSON.stringify(p)),
  ),
);
for (const lang of LANGUAGES)
  fs.writeFileSync(
    path.join(DIR, `${lang}.json`),
    file(
      lang,
      'people',
      Object.entries(told[lang]).map(([id, t]) => JSON.stringify({ id, ...t })),
    ),
  );
const lines = all.reduce((n, p) => n + p.lines.length, 0);
console.log(`${all.length} people, ${lines} lines, ${Object.values(left).flat().length} left out.`);
for (const lang of LANGUAGES) {
  const n = Object.values(told[lang]).reduce((k, t) => k + Object.keys(t.lines).length, 0);
  if (n < lines) console.log(`${lang}: ${lines - n} lines aren't translated yet.`);
}
if (args.includes('--left')) for (const [id, ids] of Object.entries(left)) console.log(`${id}: ${ids.join(', ')}`);
