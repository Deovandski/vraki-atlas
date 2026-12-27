// The pictures of the world map's seasons (seasons/README.md): which file each one is, whether it fits, and what they do to
// the greens. tools/data/steps/seasons.ts and tools/seasons.ts use it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { greenness, type Greens, type Painted } from '../src/atlas/seasons.ts';

export const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'seasons');
export const HAND = path.join(DIR, 'by-hand');
/** The picture of a season. Summer has none here: it is the official map. */
export const PICTURES = ['spring', 'fall', 'winter', 'snow'] as const;
export type Picture = (typeof PICTURES)[number];
/** As large as the official map's own picture in the Atlas and in the games. */
export const SIZE = [2400, 1200] as const;

/** The one made by hand comes before the generated one. */
export function pictureOf(id: Picture | 'turn'): string {
  const hand = path.join(HAND, `${id}.webp`);
  return id !== 'turn' && fs.existsSync(hand) ? hand : path.join(DIR, 'generated', `${id}.webp`);
}
/** Stops when a picture is missing, or isn't the whole map in the size that everything counts on. */
export async function checked(): Promise<void> {
  const made = fs.existsSync(HAND) ? fs.readdirSync(HAND).filter((f) => !f.startsWith('.')) : [];
  for (const f of made)
    if (!PICTURES.some((p) => f === `${p}.webp`))
      throw new Error(`seasons/by-hand/${f}: put a painted season in with \`npm run seasons -- winter <picture>\`.`);
  for (const id of [...PICTURES, 'turn'] as const) {
    const { width, height, format } = await sharp(pictureOf(id)).metadata();
    if (width !== SIZE[0] || height !== SIZE[1] || format !== 'webp')
      throw new Error(`${pictureOf(id)} is a ${format} of ${width} x ${height}, not a webp of ${SIZE.join(' x ')}.`);
  }
}

/** The mean colour of the greens around the middle of every square, in every season. */
export async function measure(summer: string): Promise<Greens> {
  const cell = 160,
    [wide, high] = [4000 / cell, Math.ceil(2000 / cell)],
    W = 1000, // small enough to be quick
    H = W / 2,
    REACH = 45; // 180 on the map
  const read = (file: string): Promise<Buffer> => sharp(file).resize(W, H).removeAlpha().raw().toBuffer(),
    ids: Painted[] = ['summer', 'spring', 'fall', 'winter', 'snow'],
    files = ids.map((id) => (id === 'summer' ? summer : pictureOf(id))),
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

/** The largest difference between two of them, in steps of 0 to 255. */
export function apart(a: Greens, b: Greens): number {
  if (a.cell !== b.cell || a.wide !== b.wide) return 255;
  let far = 0;
  for (const [id, cells] of Object.entries(a.of))
    for (const [i, c] of cells.entries()) {
      const d = b.of[id as Painted][i];
      if (!c !== !d) return 255;
      c?.forEach((v, k) => (far = Math.max(far, Math.abs(v - d![k]))));
    }
  return far;
}
