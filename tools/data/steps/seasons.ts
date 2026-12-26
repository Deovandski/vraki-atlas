// The world map in each season (seasons/README.md):
//   seasons/<spring|fall|winter|snow>.webp   the whole map: the one made by hand when there is one, or the generated one
//   seasons/turn.webp                        in which order the trees turn
//   seasons/greens.json                      what colour the greens have in each season, square by square, for the towns
// Summer is the official map itself.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { greenness, type Greens, type Painted } from '../../../src/atlas/seasons.ts';
import { OUT, ROOT, json, type Index } from '../shared.ts';

const DIR = path.join(ROOT, 'seasons'),
  HAND = path.join(DIR, 'by-hand'),
  /** As large as the official map's own picture here. */
  WIDE = 2400,
  PICTURES = ['spring', 'fall', 'winter', 'snow'];

export default async function seasons(): Promise<void> {
  const out = path.join(OUT, 'seasons'),
    made = fs.existsSync(HAND) ? fs.readdirSync(HAND).filter((f) => !f.startsWith('.')) : [];
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of made)
    if (!PICTURES.some((p) => f === `${p}.png` || f === `${p}.webp`))
      throw new Error(`seasons/by-hand/${f}: a season is ${PICTURES.map((p) => `${p}.png`).join(', ')}.`);
  for (const id of PICTURES) {
    const hand = made.find((f) => f.startsWith(`${id}.`));
    if (!hand) {
      fs.copyFileSync(path.join(DIR, 'generated', `${id}.webp`), path.join(out, `${id}.webp`));
      continue;
    }
    const picture = sharp(path.join(HAND, hand)),
      { width = 0, height = 0 } = await picture.metadata();
    if (width !== height * 2 || width < WIDE)
      throw new Error(
        `seasons/by-hand/${hand} is ${width} x ${height}. It has to be the whole map, twice as wide as it is high, and at least ${WIDE} wide.`,
      );
    await picture
      .resize(WIDE, WIDE / 2)
      .webp({ quality: 84 })
      .toFile(path.join(out, `${id}.webp`));
  }
  fs.copyFileSync(path.join(DIR, 'generated', 'turn.webp'), path.join(out, 'turn.webp'));
  fs.writeFileSync(path.join(out, 'greens.json'), JSON.stringify(await measure(out)));
}

/** The mean colour of the greens around the middle of every square, in every season. */
async function measure(out: string): Promise<Greens> {
  const { pictures } = json(path.join(OUT, 'index.json')) as Index,
    world = json(path.join(OUT, 'world-map.json')) as { pictures: { plain: string } },
    cell = 160,
    [wide, high] = [4000 / cell, Math.ceil(2000 / cell)],
    W = 1000, // small enough to be quick
    H = W / 2,
    REACH = 45; // 180 on the map
  const read = (file: string): Promise<Buffer> => sharp(file).resize(W, H).removeAlpha().raw().toBuffer(),
    ids: Painted[] = ['summer', 'spring', 'fall', 'winter', 'snow'],
    files = ids.map((id) =>
      id === 'summer' ? path.join(OUT, pictures[world.pictures.plain].file) : path.join(out, `${id}.webp`),
    ),
    raw = await Promise.all(files.map(read)),
    of = Object.fromEntries(ids.map((id) => [id, []])) as unknown as Greens['of'];
  for (let row = 0; row < high; row++)
    for (let col = 0; col < wide; col++) {
      const cx = ((col + 0.5) * cell * W) / 4000,
        cy = ((row + 0.5) * cell * W) / 4000,
        sums = ids.map(() => [0, 0, 0]);
      let all = 0;
      for (let y = Math.max(0, Math.ceil(cy - REACH)); y < Math.min(H, cy + REACH); y++)
        for (let x = Math.max(0, Math.ceil(cx - REACH)); x < Math.min(W, cx + REACH); x++) {
          const i = (y * W + x) * 3,
            much = greenness(raw[0][i], raw[0][i + 1], raw[0][i + 2]);
          if (!much || Math.hypot(x - cx, y - cy) > REACH) continue;
          all += much;
          raw.forEach((picture, s) => {
            for (let c = 0; c < 3; c++) sums[s][c] += picture[i + c] * much;
          });
        }
      ids.forEach((id, s) => of[id].push(all < 40 ? null : sums[s].map((v) => Math.round(v / all))));
    }
  return { cell, wide, of };
}
