// The world map in each season (seasons/README.md):
//   seasons/<spring|fall|winter|snow>.webp   the whole map: the one made by hand when there is one, or the generated one
//   seasons/turn.webp                        in which order the trees turn
//   seasons/greens.json                      what colour the greens have in each season, square by square, for the towns
// Summer is the official map itself.
import fs from 'node:fs';
import path from 'node:path';
import type { Greens } from '../../../src/atlas/seasons.ts';
import { DIR, PICTURES, apart, checked, measure, pictureOf } from '../../season-pictures.ts';
import { OUT, json, type Index } from '../shared.ts';

export default async function seasons(): Promise<void> {
  const out = path.join(OUT, 'seasons'),
    { pictures } = json(path.join(OUT, 'index.json')) as Index,
    world = json(path.join(OUT, 'world-map.json')) as { pictures: { plain: string } };
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  await checked();
  for (const id of [...PICTURES, 'turn'] as const) fs.copyFileSync(pictureOf(id), path.join(out, `${id}.webp`));
  const greens = await measure(path.join(OUT, pictures[world.pictures.plain].file)),
    known = json(path.join(DIR, 'greens.json')) as Greens | undefined;
  fs.writeFileSync(path.join(out, 'greens.json'), JSON.stringify(greens));
  // The games read the file in seasons/, so somebody has to hear that it's old.
  if (!known || apart(known, greens) > 4)
    console.warn('::warning::The map changed, and seasons/greens.json is old. Run `npm run seasons` and commit it.');
}
