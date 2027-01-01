// How dark the sea is painted on Deovandski's world map, which says how deep it is (elevation/README.md). It writes
// elevation/sea-shade.json: two digits for every 20 units, 00 the palest blue, 99 the darkest, and -- where there is no sea or
// a word is written over it.
//
//   node tools/sea-shade.ts --lore ../husbandoutworld      after the map's picture (in HusbandOutWorld) or drafts/scenery.json changes,
//                                                          and then npm run elevation
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { Scenery } from '../src/atlas/pixel/scenery.ts';

const lore = process.argv.includes('--lore') ? process.argv[process.argv.indexOf('--lore') + 1] : undefined;
if (!lore) {
  console.error('Say where the HusbandOutWorld clone is: node tools/sea-shade.ts --lore ../husbandoutworld');
  process.exit(1);
}
const PICTURE = 'Legacy/Behind The Scenes/Illustrations/World Map/World Map (No Names).png',
  file = fs.readFileSync(path.join(lore, PICTURE)),
  STEP = 20,
  DOT = 4; // units of the map in one dot of the small copy
const wide = 4000 / DOT,
  { data } = await sharp(file)
    .removeAlpha()
    .resize(wide, 2000 / DOT, { fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });
const scenery = new Scenery(JSON.parse(fs.readFileSync(new URL('../drafts/scenery.json', import.meta.url), 'utf8')));

/** The middle one of the greens around a spot: the darker the blue, the less green is in it. */
function shade(x: number, y: number): string {
  const greens: number[] = [];
  for (let j = -4; j <= 4; j++)
    for (let i = -4; i <= 4; i++) {
      const X = x + i * DOT,
        Y = y + j * DOT;
      if (X < 0 || Y < 0 || X >= 4000 || Y >= 2000 || scenery.at([X, Y]) !== 'w') continue;
      const o = (Math.floor(Y / DOT) * wide + Math.floor(X / DOT)) * 3,
        [r, g, b] = [data[o], data[o + 1], data[o + 2]];
      if (b - r > 55 && b > g + 25 && g > r) greens.push(g); // blue, and not a word or a wave
    }
  if (greens.length < 6) return '--';
  greens.sort((a, b) => a - b);
  const dark = (175 - greens[greens.length >> 1]) / 87;
  return String(Math.max(0, Math.min(99, Math.round(dark * 99)))).padStart(2, '0');
}
const rows = Array.from({ length: 2000 / STEP + 1 }, (_, j) =>
  Array.from({ length: 4000 / STEP + 1 }, (_, i) => shade(i * STEP, j * STEP)).join(''),
);
const about = [
  'How dark the sea is painted, two digits for every spot of a net of 20 units: 00 the palest blue, 99 the darkest, -- no sea, or something is written over it.',
  'Made by tools/sea-shade.ts from the world map that Mitsukiven and Feiourm drew. Never edit it.',
];
fs.writeFileSync(
  new URL('../elevation/sea-shade.json', import.meta.url),
  `${JSON.stringify({ _about: about, picture: path.basename(PICTURE), sha256: createHash('sha256').update(file).digest('hex'), step: STEP, rows }, null, 1)}\n`,
);
console.log(`elevation/sea-shade.json: ${rows.length} rows`);
