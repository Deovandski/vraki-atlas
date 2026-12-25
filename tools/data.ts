// Gathers what the editor opens into public/data/ (never committed). `npm run build` and `npm run dev` run it first.
//
//   node tools/data.ts                             the newest commit on HusbandOutWorld's main, from GitHub
//   node tools/data.ts --lore ../husbandoutworld   a clone on this computer, as it is right now
//   node tools/data.ts --game ../The-Lenders-of-Vraki   the same for the game's backers
//   node tools/data.ts --force                     copy the official map again even if that commit was copied already
//
// The official map comes from the HusbandOutWorld repository, its one source of truth:
//   index.json        the commit, and where each picture went
//   world-map.json    content/world-map.json, unchanged
//   zones.json        content/zones.json, unchanged
//   pictures/         the map's pictures and the city maps as WebP (the originals in Legacy/ are only read)
//   sketch/<x>-<y>.webp   the author's own tracking map (World Map Metadata.png, 8000 x 4000) cut into tiles, so a
//                     phone only opens the ones on the screen
// What isn't official yet comes from drafts/ in this repository:
//   drafts.json       the official zones, every drafts/layouts/<id>.json, drafts/unplaced.json
//                     drafts/factions.json, drafts/pixel.json (how the city views are drawn) and
//                     drafts/sides.json (the second views), in one file
//   scenery.json      drafts/scenery.json, unchanged (the country around every city view)
// The game's own design comes from The-Lenders-of-Vraki, its one source of truth:
//   backers.json      data/backers.json, unchanged (none until that repository has it)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'public', 'data');
const REPO = 'Deovandski/HusbandOutWorld', GAME_REPO = 'Deovandski/The-Lenders-of-Vraki';
const SKETCH = 'Legacy/Behind The Scenes/Illustrations/World Map/World Map Metadata.png';
const TILE = 1000;

const args = process.argv.slice(2);
const loreAt = args.indexOf('--lore');
const lore = loreAt >= 0 ? args[loreAt + 1] : process.env.LORE;
const gameAt = args.indexOf('--game');
const game = gameAt >= 0 ? args[gameAt + 1] : process.env.GAME;

interface Index { repo: string; commit: string; pictures: Record<string, { file: string; size: [number, number] }>; sketch: { size: [number, number]; tile: number } }
/** Fetches from GitHub, and tries again when it's busy (429 or 5xx) or drops the connection: 2, 4, 8 and 16 seconds apart. */
async function get(url: string, wait = 2): Promise<Response> {
  let why: unknown;
  try {
    const res = await fetch(url);
    if (wait > 16 || (res.status !== 429 && res.status < 500)) return res;
    why = `${res.status} ${res.statusText}`;
  } catch (error) {
    if (wait > 16) throw error;
    why = error;
  }
  console.warn(`GitHub didn't answer (${why}). Trying again in ${wait} seconds.`);
  await new Promise((done) => setTimeout(done, wait * 1000));
  return get(url, wait * 2);
}

// ---------------------------------------------------------------- the game
/** The backers, read again at every build. When GitHub can't be reached, the last copy stays. */
async function backers(): Promise<unknown[]> {
  const kept = path.join(OUT, 'backers.json'), file = 'data/backers.json';
  let text: string | null = null;
  if (game) text = fs.existsSync(path.join(game, file)) ? fs.readFileSync(path.join(game, file), 'utf8') : null;
  else try {
    const commit = execFileSync('git', ['ls-remote', `https://github.com/${GAME_REPO}`, 'refs/heads/main'], { encoding: 'utf8' }).split(/\s/)[0];
    const res = await get(`https://raw.githubusercontent.com/${GAME_REPO}/${commit}/${file}`);
    if (res.ok) text = await res.text();
    else if (res.status !== 404) throw new Error(`${file}: ${res.status} ${res.statusText}`);
  } catch (error) {
    if (!fs.existsSync(kept)) throw error;
    console.warn('::warning::The game\'s repository can\'t be reached: keeping the last copy of its backers.');
    text = fs.readFileSync(kept, 'utf8');
  }
  fs.mkdirSync(OUT, { recursive: true });
  if (text === null) { fs.rmSync(kept, { force: true }); console.warn(`::warning::${GAME_REPO} has no ${file} yet, so the Backers panel is empty.`); return []; }
  fs.writeFileSync(kept, text);
  return (JSON.parse(text) as { backers: unknown[] }).backers;
}

// ---------------------------------------------------------------- drafts
const DRAFTS = path.join(ROOT, 'drafts');
const json = (file: string): unknown => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : undefined);
async function writeDrafts(): Promise<void> {
  const files = fs.readdirSync(path.join(DRAFTS, 'layouts')).filter((f) => f.endsWith('.json')).sort();
  const { zones } = json(path.join(OUT, 'zones.json')) as { zones: { id: string }[] };
  const drafts = { zones: { zones }, layouts: files.map((f) => json(path.join(DRAFTS, 'layouts', f))), unplaced: json(path.join(DRAFTS, 'unplaced.json')) ?? [], factions: json(path.join(DRAFTS, 'factions.json')) as { holds: { id: string; ground: string }[] }, pixel: json(path.join(DRAFTS, 'pixel.json')), second: json(path.join(DRAFTS, 'sides.json')), backers: await backers() };
  const ids = new Set(zones.map((z) => z.id)), lost = drafts.factions.holds.filter((h) => !h.ground.startsWith('place:') && !ids.has(h.ground));
  if (lost.length) console.warn(`::warning::drafts/factions.json names zones that HusbandOutWorld doesn't have: ${lost.map((h) => h.id).join(', ')}.`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.copyFileSync(path.join(DRAFTS, 'scenery.json'), path.join(OUT, 'scenery.json'));
  fs.writeFileSync(path.join(OUT, 'drafts.json'), JSON.stringify(drafts));
  console.log(`public/data/drafts.json: ${zones.length} zones, ${files.length} layouts, ${(drafts.unplaced as unknown[]).length} names waiting for a spot, ${drafts.backers.length} backers.`);
}

// ---------------------------------------------------------------- the official map
const indexFile = path.join(OUT, 'index.json');
const old: Index | null = fs.existsSync(indexFile) ? JSON.parse(fs.readFileSync(indexFile, 'utf8')) : null;

let commit: string;
let read: (file: string) => Promise<Buffer>;
if (lore) {
  commit = execFileSync('git', ['-C', lore, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  read = async (file) => fs.readFileSync(path.join(lore, file));
} else {
  try {
    commit = execFileSync('git', ['ls-remote', `https://github.com/${REPO}`, 'refs/heads/main'], { encoding: 'utf8' }).split(/\s/)[0];
  } catch (error) {
    if (!old) throw error;
    console.warn(`::warning::GitHub can't be reached: keeping the copy of ${old.commit.slice(0, 7)}.`);
    await writeDrafts();
    process.exit(0);
  }
  read = async (file) => {
    const res = await get(`https://raw.githubusercontent.com/${REPO}/${commit}/${file.split('/').map(encodeURIComponent).join('/')}`);
    if (!res.ok) throw new Error(`${file}: ${res.status} ${res.statusText}`);
    return Buffer.from(await res.arrayBuffer());
  };
}
if (old?.commit === commit && !lore && !args.includes('--force')) {
  console.log(`public/data/ is HusbandOutWorld ${commit.slice(0, 7)} already.`);
  await writeDrafts();
  process.exit(0);
}

const worldFile = await read('content/world-map.json');
const zonesFile = await read('content/zones.json');
const world = JSON.parse(worldFile.toString('utf8')) as { pictures: Record<string, string>; city_maps: { picture: string }[] };

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'pictures'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'sketch'));

const index: Index = { repo: REPO, commit, pictures: {}, sketch: { size: [0, 0], tile: TILE } };
for (const file of new Set([...Object.values(world.pictures), ...world.city_maps.map((c) => c.picture)])) {
  const name = `${path.basename(file, path.extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.webp`;
  const { width, height } = await sharp(await read(file)).webp({ quality: 82 }).toFile(path.join(OUT, 'pictures', name));
  index.pictures[file] = { file: `pictures/${name}`, size: [width, height] };
}
const sketch = await read(SKETCH);
const { width = 0, height = 0 } = await sharp(sketch).metadata();
index.sketch.size = [width, height];
const tiles: Promise<unknown>[] = [];
for (let y = 0; y < height; y += TILE) for (let x = 0; x < width; x += TILE) {
  const box = { left: x, top: y, width: Math.min(TILE, width - x), height: Math.min(TILE, height - y) };
  tiles.push(sharp(sketch).extract(box).webp({ quality: 72 }).toFile(path.join(OUT, 'sketch', `${x / TILE}-${y / TILE}.webp`)));
}
await Promise.all(tiles);
fs.writeFileSync(path.join(OUT, 'world-map.json'), worldFile);
fs.writeFileSync(path.join(OUT, 'zones.json'), zonesFile);
fs.writeFileSync(indexFile, JSON.stringify(index, null, 1) + '\n'); // last, so a copy that stopped halfway is made again
console.log(`public/data/: HusbandOutWorld ${commit.slice(0, 7)}, ${Object.keys(index.pictures).length} pictures and ${tiles.length} sketch tiles.`);
await writeDrafts();
