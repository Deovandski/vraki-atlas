// `npm run seasons`, after a change to seasons/. It writes what the games need besides the pictures:
//   seasons/examples.json   which season it is on some days, for checking the steps in another language
//   seasons/greens.json     what colour the greens have in each season, square by square, for the towns
// `npm run seasons -- winter <picture>` puts a painted season in first: the whole map, in any size of the same shape.
// It needs the official map, so run `npm run data` once before.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { YEAR } from '../src/atlas/clock.ts';
import { seasonsOf, type SeasonRules } from '../src/atlas/seasons.ts';
import { OUT, json, type Index } from './data/shared.ts';
import { DIR, HAND, PICTURES, SIZE, checked, measure } from './season-pictures.ts';

const [id, picture] = process.argv.slice(2);
if (id) {
  if (!PICTURES.some((p) => p === id) || !picture)
    throw new Error(`Say which season and which picture: npm run seasons -- <${PICTURES.join('|')}> <picture>`);
  const { width = 0, height = 0 } = await sharp(picture).metadata();
  if (width !== height * 2 || width < SIZE[0])
    throw new Error(
      `${picture} is ${width} x ${height}. It has to be the whole map, twice as wide as it is high, and at least ${SIZE[0]} wide.`,
    );
  fs.mkdirSync(HAND, { recursive: true });
  await sharp(picture)
    .resize(...SIZE)
    .webp({ quality: 86, effort: 6 })
    .toFile(path.join(HAND, `${id}.webp`));
}
await checked();

const look = seasonsOf(json(path.join(DIR, 'seasons.json')) as SeasonRules),
  days: string[] = [];
// Every five days and a bit, so that the hour changes too, through two new years and a year before 0 A.G.
for (const start of [1038 * YEAR + 300, -3 * YEAR])
  for (let i = 0; i < 90; i++) {
    const day = start + i * 5.125,
      { from, to, part } = look(day);
    days.push(JSON.stringify([day, from, to, Math.round(part * 1e6) / 1e6]));
  }
fs.writeFileSync(
  path.join(DIR, 'examples.json'),
  `{\n  "_about": "Worked examples of README.md's first step, written by \`npm run seasons\`: [day, from, to, part].",\n  "look": [\n    ${days.join(',\n    ')}\n  ]\n}\n`,
);

const { pictures } = json(path.join(OUT, 'index.json')) as Index,
  world = json(path.join(OUT, 'world-map.json')) as { pictures: { plain: string } },
  { cell, wide, of } = await measure(path.join(OUT, pictures[world.pictures.plain].file)),
  rows = Object.entries(of).map(([season, cells]) => `    ${JSON.stringify(season)}: ${JSON.stringify(cells)}`);
fs.writeFileSync(
  path.join(DIR, 'greens.json'),
  `{\n  "_about": "The mean colour of what is green in summer around the middle of every square of the map, in every season, row by row, or null where there is no green. Written by \`npm run seasons\`.",\n  "cell": ${cell},\n  "wide": ${wide},\n  "of": {\n${rows.join(',\n')}\n  }\n}\n`,
);
console.log(`seasons/: ${days.length} examples, and the greens of ${of.summer.length} squares.`);
