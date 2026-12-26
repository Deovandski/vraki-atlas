// The official map comes from the HusbandOutWorld repository, its one source of truth:
//   index.json        the commit, and where each picture went
//   <name>.json       each file in COPIED below, unchanged
//   pictures/         the map's pictures and the city maps as WebP (the originals in Legacy/ are only read)
//   sketch/<x>-<y>.webp   the author's own tracking map (World Map Metadata.png, 8000 x 4000) cut into tiles, so a
//                     phone only opens the ones on the screen
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { OUT, asked, get, json, newest, type Index } from './shared.ts';

/** Files of HusbandOutWorld's content/ that are copied as they are, A to Z. */
const COPIED = [
  'habitats.json', // where each creature and plant lives (for the road encounters)
  'paths.json', // every stretch between two road circles, and who can go along it (for Winga mail)
  'travel.json', // the travel rules (where no Shared Boat goes, what a trip costs, and how long Winga mail takes)
  'world-map.json', // places, landmarks, road circles and routes
  'zones.json', // the 53 zones
];
/** Newer than some copies of the official map: without them the build goes on, and what needs them waits. */
const MAYBE = new Set(['paths.json']);
const REPO = 'Deovandski/HusbandOutWorld';
const SKETCH = 'Legacy/Behind The Scenes/Illustrations/World Map/World Map Metadata.png';
const TILE = 1000;

/** Copies the official map into public/data/, unless it is there already. */
export async function copyOfficial(): Promise<void> {
  const lore = asked('lore'),
    indexFile = path.join(OUT, 'index.json'),
    old = json(indexFile) as Index | undefined;
  let commit: string;
  let read: (file: string) => Promise<Buffer>;
  if (lore) {
    commit = execFileSync('git', ['-C', lore, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    read = async (file) => fs.readFileSync(path.join(lore, file));
  } else {
    try {
      commit = newest(REPO);
    } catch (error) {
      if (!old) throw error;
      console.warn(`::warning::GitHub can't be reached: keeping the copy of ${old.commit.slice(0, 7)}.`);
      return;
    }
    read = async (file) => {
      const res = await get(
        `https://raw.githubusercontent.com/${REPO}/${commit}/${file.split('/').map(encodeURIComponent).join('/')}`,
      );
      if (!res.ok) throw new Error(`${file}: ${res.status} ${res.statusText}`);
      return Buffer.from(await res.arrayBuffer());
    };
  }
  const whole = COPIED.every((name) => MAYBE.has(name) || fs.existsSync(path.join(OUT, name)));
  if (old?.commit === commit && whole && !lore && !process.argv.includes('--force')) {
    console.log(`public/data/ is HusbandOutWorld ${commit.slice(0, 7)} already.`);
    return;
  }

  const files = new Map<string, Buffer>();
  for (const name of COPIED)
    try {
      files.set(name, await read(`content/${name}`));
    } catch (error) {
      if (!MAYBE.has(name)) throw error;
      console.warn(`::warning::HusbandOutWorld ${commit.slice(0, 7)} has no content/${name} yet.`);
    }
  const world = JSON.parse(files.get('world-map.json')!.toString('utf8')) as {
    pictures: Record<string, string>;
    city_maps: { picture: string }[];
  };

  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'pictures'), { recursive: true });
  fs.mkdirSync(path.join(OUT, 'sketch'));

  const index: Index = { repo: REPO, commit, pictures: {}, sketch: { size: [0, 0], tile: TILE } };
  for (const file of new Set([world.pictures.plain, ...world.city_maps.map((c) => c.picture)])) {
    const name = `${path
      .basename(file, path.extname(file))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}.webp`;
    const { width, height } = await sharp(await read(file))
      .webp({ quality: 82 })
      .toFile(path.join(OUT, 'pictures', name));
    index.pictures[file] = { file: `pictures/${name}`, size: [width, height] };
  }
  const sketch = await read(SKETCH);
  const { width = 0, height = 0 } = await sharp(sketch).metadata();
  index.sketch.size = [width, height];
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
  for (const [name, file] of files) fs.writeFileSync(path.join(OUT, name), file);
  fs.writeFileSync(indexFile, JSON.stringify(index, null, 1) + '\n'); // last, so a copy that stopped halfway is made again
  console.log(
    `public/data/: HusbandOutWorld ${commit.slice(0, 7)}, ${Object.keys(index.pictures).length} pictures and ${tiles.length} sketch tiles.`,
  );
}
