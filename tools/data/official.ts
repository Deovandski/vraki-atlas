// The official map is world/ in this repository, and its pictures come from HusbandOutWorld, where Deovandski's originals
// are:
//   index.json        the commit of the map, the one of the pictures, and where each picture went
//   <name>.json       each file in COPIED below, unchanged
//   pictures/         the map's picture as WebP (the originals in Legacy/ are only read)
//   sketch/<x>-<y>.webp   the author's own tracking map (World Map Metadata.png, 8000 x 4000) cut into tiles, so a
//                     phone only opens the ones on the screen
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { OUT, ROOT, asked, get, json, newest, type Index } from './shared.ts';

/** Files of world/ that are copied as they are, A to Z. */
const COPIED = [
  'habitats.json', // where each creature and plant lives (for the road encounters)
  'paths.json', // every stretch between two road circles, and who can go along it (for Winga mail)
  'travel.json', // the travel rules (where no Shared Boat goes, what a trip costs, and how long Winga mail takes)
  'water-regions.json', // the lakes, rivers, bays and seas
  'world-map.json', // places, landmarks, road circles and routes
  'zones.json', // the 54 zones
];
const ATLAS = 'Deovandski/vraki-atlas';
const REPO = 'Deovandski/HusbandOutWorld';
const SKETCH = 'Legacy/Behind The Scenes/Illustrations/World Map/World Map Metadata.png';
const TILE = 1000;
const INDEX = path.join(OUT, 'index.json');

/** Copies the official map into public/data/, and its pictures unless they are there already. */
export async function copyOfficial(): Promise<void> {
  const world = json(path.join(ROOT, 'world', 'world-map.json')) as { pictures: Record<string, string> };
  fs.mkdirSync(OUT, { recursive: true });
  for (const name of COPIED) fs.copyFileSync(path.join(ROOT, 'world', name), path.join(OUT, name));
  const commit = execFileSync('git', ['-C', ROOT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    index: Index = { repo: ATLAS, commit, ...(await copyPictures(world.pictures.plain)) };
  fs.writeFileSync(INDEX, JSON.stringify(index, null, 1) + '\n'); // last, so a copy that stopped halfway is made again
  console.log(
    `public/data/: the official map, and its pictures from HusbandOutWorld ${index.lore.commit.slice(0, 7)}.`,
  );
}

/** Copies the map's own picture (`plain`, its file in HusbandOutWorld) and the tracking map. */
async function copyPictures(plain: string): Promise<Pick<Index, 'lore' | 'pictures' | 'sketch'>> {
  const lore = asked('lore'),
    old = json(INDEX) as Partial<Index> | undefined,
    whole = old?.lore && old.pictures?.[plain] && old.sketch ? (old as Index) : undefined;
  let commit: string;
  let read: (file: string) => Promise<Buffer>;
  if (lore) {
    commit = execFileSync('git', ['-C', lore, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    read = async (file) => fs.readFileSync(path.join(lore, file));
  } else {
    try {
      commit = newest(REPO);
    } catch (error) {
      if (!whole) throw error;
      console.warn(`::warning::GitHub can't be reached: keeping the pictures of ${whole.lore.commit.slice(0, 7)}.`);
      return whole;
    }
    read = async (file) => {
      const res = await get(
        `https://raw.githubusercontent.com/${REPO}/${commit}/${file.split('/').map(encodeURIComponent).join('/')}`,
      );
      if (!res.ok) throw new Error(`${file}: ${res.status} ${res.statusText}`);
      return Buffer.from(await res.arrayBuffer());
    };
  }
  if (whole?.lore.commit === commit && !lore && !process.argv.includes('--force')) return whole;

  const [map, sketch] = [await read(plain), await read(SKETCH)];
  for (const dir of ['pictures', 'sketch']) {
    fs.rmSync(path.join(OUT, dir), { recursive: true, force: true });
    fs.mkdirSync(path.join(OUT, dir), { recursive: true });
  }
  const name = `${path
    .basename(plain, path.extname(plain))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}.webp`;
  const picture = await sharp(map)
    .webp({ quality: 82 })
    .toFile(path.join(OUT, 'pictures', name));
  const { width = 0, height = 0 } = await sharp(sketch).metadata();
  const tiles: Promise<unknown>[] = [];
  for (let y = 0; y < height; y += TILE)
    for (let x = 0; x < width; x += TILE) {
      const box = { left: x, top: y, width: Math.min(TILE, width - x), height: Math.min(TILE, height - y) };
      tiles.push(
        sharp(sketch)
          .extract(box)
          .webp({ quality: 72 })
          .toFile(path.join(OUT, 'sketch', `${x / TILE}-${y / TILE}.webp`)),
      );
    }
  await Promise.all(tiles);
  return {
    lore: { repo: REPO, commit },
    pictures: { [plain]: { file: `pictures/${name}`, size: [picture.width, picture.height] } },
    sketch: { size: [width, height], tile: TILE },
  };
}
