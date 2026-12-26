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
//   travel.json       content/travel.json, the travel rules, unchanged (where no Shared Boat goes, and how long Winga mail takes)
//   habitats.json     content/habitats.json, where each creature and plant lives, unchanged (for the road encounters)
//   pictures/         the map's pictures and the city maps as WebP (the originals in Legacy/ are only read)
//   sketch/<x>-<y>.webp   the author's own tracking map (World Map Metadata.png, 8000 x 4000) cut into tiles, so a
//                     phone only opens the ones on the screen
// What isn't official yet comes from drafts/ in this repository:
//   drafts.json       the official zones, every drafts/layouts/<id>.json, drafts/unplaced.json
//                     drafts/factions.json, drafts/pixel.json (how the city views are drawn) and
//                     drafts/sides.json (the second views), in one file
//   scenery.json      drafts/scenery.json, unchanged (the country around every city view)
// How dangerous the ground is, and what a traveller meets (danger/README.md), worked out by tools/danger.ts:
//   danger.json       the rules and the ground under every road circle, for the editor
//   danger-years.json every level year by year, for the games
// The people (people/README.md) are copied as they are:
//   people/<region>.vppl, people/known.json
//   people/faces.vpfc, people/faces.json and people/faces/<id>.png: their faces (tools/faces.ts)
// What moves on the map (life/README.md):
//   life/index.json   the sheets of each type and what a region sells, and beside it life/<type>/<id>.png
//   details/ground/<id>.json   where people can walk in a town
// The game's own design comes from The-Lenders-of-Vraki, its one source of truth:
//   backers.json      data/backers.json, unchanged (none until that repository has it)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp, { type Region, type Sharp } from 'sharp';
import type { Layout } from '../src/atlas/model.ts';
import { SIZE } from '../src/atlas/pixel/view.ts';
import { fade, type Detail, type Details, type Kind } from '../src/atlas/towns.ts';
import { groundOf } from '../src/atlas/strolls.ts';
import type { ViewData } from '../src/atlas/pixel/view.ts';
import { dangerData } from './danger.ts';
import { drawTowns } from './draw-towns.ts';
import { writeFaces } from './faces.ts';
import { writeLife } from './life.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const OUT = path.join(ROOT, 'public', 'data');
const REPO = 'Deovandski/HusbandOutWorld',
  GAME_REPO = 'Deovandski/The-Lenders-of-Vraki';
const SKETCH = 'Legacy/Behind The Scenes/Illustrations/World Map/World Map Metadata.png';
const TILE = 1000;

const args = process.argv.slice(2);
const loreAt = args.indexOf('--lore');
const lore = loreAt >= 0 ? args[loreAt + 1] : process.env.LORE;
const gameAt = args.indexOf('--game');
const game = gameAt >= 0 ? args[gameAt + 1] : process.env.GAME;

interface Index {
  repo: string;
  commit: string;
  pictures: Record<string, { file: string; size: [number, number] }>;
  sketch: { size: [number, number]; tile: number };
}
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
  const kept = path.join(OUT, 'backers.json'),
    file = 'data/backers.json';
  let text: string | null = null;
  if (game) text = fs.existsSync(path.join(game, file)) ? fs.readFileSync(path.join(game, file), 'utf8') : null;
  else
    try {
      const commit = execFileSync('git', ['ls-remote', `https://github.com/${GAME_REPO}`, 'refs/heads/main'], {
        encoding: 'utf8',
      }).split(/\s/)[0];
      const res = await get(`https://raw.githubusercontent.com/${GAME_REPO}/${commit}/${file}`);
      if (res.ok) text = await res.text();
      else if (res.status !== 404) throw new Error(`${file}: ${res.status} ${res.statusText}`);
    } catch (error) {
      if (!fs.existsSync(kept)) throw error;
      console.warn("::warning::The game's repository can't be reached: keeping the last copy of its backers.");
      text = fs.readFileSync(kept, 'utf8');
    }
  fs.mkdirSync(OUT, { recursive: true });
  if (text === null) {
    fs.rmSync(kept, { force: true });
    console.warn(`::warning::${GAME_REPO} has no ${file} yet, so the Backers panel is empty.`);
    return [];
  }
  fs.writeFileSync(kept, text);
  return (JSON.parse(text) as { backers: unknown[] }).backers;
}

// ---------------------------------------------------------------- drafts
const DRAFTS = path.join(ROOT, 'drafts');
const json = (file: string): unknown => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : undefined);
interface Pictured {
  pictures: Record<string, { file: string } | undefined>;
}
/** The Detailed View's pictures by kind and then by place; and whole ones by view, for a layout, of a kind that goes over the drawn ones. */
interface Made {
  details: Details;
  whole: Record<string, Record<string, string>>;
}
/** The pictures of the Detailed View, for the world map: every place's city view (views/, or drawn here for a village with no name yet) and the
 *  illustrators' city maps. Each fades out at its border and comes twice: small, for the whole map, and full. */
async function writeDetails(layouts: Layout[], types: (Kind & { filter: string })[]): Promise<Made> {
  const VIEWS = path.join(ROOT, 'views'),
    out: Details = { pixel: {}, minimal: {} },
    whole: Made['whole'] = {},
    jobs: (() => Promise<unknown>)[] = [];
  const pictures = (json(path.join(OUT, 'index.json')) as Index).pictures,
    { sides } = json(path.join(DRAFTS, 'sides.json')) as { sides: { id: string; of: string; side: string }[] };
  // Nothing they are drawn from changed: the ones from last time stay.
  const stamp = createHash('sha256'),
    done = path.join(OUT, 'details', 'index.json');
  for (const from of [
    'drafts',
    'views',
    'src/atlas',
    'tools/data.ts',
    'tools/draw-towns.ts',
    'public/data/index.json',
    'node_modules/sharp/package.json',
  ].map((p) => path.join(ROOT, p))) {
    const files = fs.statSync(from).isDirectory()
      ? fs
          .readdirSync(from, { recursive: true, encoding: 'utf8' })
          .sort()
          .map((f) => path.join(from, f))
      : [from];
    for (const f of files) if (fs.statSync(f).isFile()) stamp.update(f).update(fs.readFileSync(f));
  }
  const made = stamp.digest('hex'),
    last = json(done) as ({ made: string } & Made) | undefined;
  if (last?.made === made) return last;
  fs.rmSync(path.join(OUT, 'details'), { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, 'details', 'ground'), { recursive: true });
  const ground = (id: string, walk: object) =>
    fs.writeFileSync(path.join(OUT, 'details', 'ground', `${id}.json`), JSON.stringify(walk));
  const add = (kind: string, id: string, at: Omit<Detail, 'file'>, picture: Sharp, pixels: boolean) => {
    (out[kind] ??= {})[id] = { file: write(kind, id, picture, pixels), ...at };
  };
  const write = (kind: string, id: string, picture: Sharp, pixels: boolean): string => {
    fs.mkdirSync(path.join(OUT, 'details', kind), { recursive: true });
    jobs.push(async () => {
      const {
        data,
        info: { width, height },
      } = await picture
        .resize({ width: 1280, withoutEnlargement: true })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) data[(y * width + x) * 4 + 3] = Math.round(255 * fade(x, y, width, height));
      const faded = () => sharp(data, { raw: { width, height, channels: 4 } }),
        file = path.join(OUT, 'details', kind, id);
      await faded()
        .webp(pixels ? { lossless: true, effort: 2 } : { quality: 84 })
        .toFile(`${file}.webp`);
      await faded().resize({ width: 160 }).webp({ quality: 78 }).toFile(`${file}-small.webp`);
    });
    return `details/${kind}/${id}`;
  };
  for (const layout of layouts) {
    const { id } = layout,
      file = path.join(VIEWS, `${id}.json`),
      picture = layout.frame.picture;
    if (picture && pictures[picture.path])
      add(
        'minimal',
        id,
        { from: [0, 0], scale: 1, size: picture.size ?? pictures[picture.path].size },
        sharp(path.join(OUT, pictures[picture.path].file)),
        false,
      );
    if (!fs.existsSync(file)) continue;
    const view = json(file) as ViewData & { frame: { from: [number, number]; scale: number } } & Pictured,
      outside = sides.find((s) => s.of === id && s.side === 'outside');
    ground(id, groundOf(view));
    const front = outside && (json(path.join(VIEWS, 'sides', `${outside.id}.json`)) as Pictured).pictures;
    for (const { id: kind, filter, over } of types) {
      // A town inside its mountain is seen from outside here, as when it is opened. Of the two pictures, one can be missing: then it's the kind's under it.
      const main = view.pictures[kind]?.file,
        shown = front?.[kind]?.file,
        crisp = filter === 'nearest',
        under = over ? out[over]?.[id] : undefined,
        at = { from: view.frame.from, scale: view.frame.scale, size: SIZE };
      if (!main && !shown) continue;
      if (!front || (!shown && !under)) {
        add(kind, id, at, sharp(path.join(VIEWS, main!)), crisp);
        continue;
      }
      const inside = main ? write(kind, `${id}-inside`, sharp(path.join(VIEWS, main)), crisp) : under?.inside;
      (out[kind] ??= {})[id] = {
        file: shown ? write(kind, id, sharp(path.join(VIEWS, shown)), crisp) : under!.file,
        ...at,
        ...(inside && { inside }),
      };
    }
  }
  for (const sub of ['', 'sides'])
    for (const f of fs.readdirSync(path.join(VIEWS, sub)))
      if (f.endsWith('.json') && f !== 'types.json')
        for (const { id: kind, over } of types) {
          const id = f.slice(0, -5),
            from = over && (json(path.join(VIEWS, sub, f)) as Pictured).pictures[kind]?.file,
            to = `details/${kind}/whole-${id}`;
          if (!from) continue;
          fs.mkdirSync(path.join(OUT, 'details', kind), { recursive: true });
          jobs.push(() =>
            sharp(path.join(VIEWS, from))
              .webp({ lossless: true, effort: 2 })
              .toFile(path.join(OUT, `${to}.webp`)),
          );
          (whole[kind] ??= {})[id] = to;
        }
  for (const { id, w, h, rgb, from, scale, ground: walk } of await drawTowns(
    layouts.filter((l) => !fs.existsSync(path.join(VIEWS, `${l.id}.json`))),
  )) {
    ground(id, walk);
    add('pixel', id, { from, scale, size: SIZE }, sharp(rgb, { raw: { width: w, height: h, channels: 3 } }), true);
  }
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) await job();
    }),
  );
  fs.writeFileSync(done, JSON.stringify({ made, details: out, whole }));
  return { details: out, whole };
}
/** The small pictures on the cards that choose them: the same corner of the world map, around Forway, and Sanbi. */
async function writeCovers(details: Details): Promise<void> {
  const { pictures, sketch } = json(path.join(OUT, 'index.json')) as Index,
    world = json(path.join(OUT, 'world-map.json')) as { pictures: { plain: string } };
  fs.mkdirSync(path.join(OUT, 'covers'), { recursive: true });
  const cover = (name: string, picture: Sharp) =>
    picture
      .resize(280, 280, { fit: 'cover' })
      .webp({ quality: 80 })
      .toFile(path.join(OUT, 'covers', `${name}.webp`));
  const corner = { left: 1560, top: 640, width: 420, height: 420 };
  const file = path.join(OUT, pictures[world.pictures.plain].file),
    size = (await sharp(file).metadata()).width / 4000,
    at = (n: number) => Math.round(n * size);
  await cover(
    'plain',
    sharp(file).extract({
      left: at(corner.left),
      top: at(corner.top),
      width: at(corner.width),
      height: at(corner.height),
    }),
  );
  const by = sketch.size[0] / 4000 / sketch.tile;
  await cover(
    'sketch',
    sharp(path.join(OUT, 'sketch', `${Math.floor(corner.left * by)}-${Math.floor(corner.top * by)}.webp`)),
  );
  for (const [kind, all] of Object.entries(details)) {
    const id = all.sanbi ? 'sanbi' : Object.keys(all)[0];
    if (id)
      await cover(
        kind,
        sharp(path.join(OUT, `${all[id].file}.webp`))
          .flatten({ background: '#0b0918' })
          .extract(await middleOf(path.join(OUT, `${all[id].file}.webp`))),
      );
  }
}
async function middleOf(file: string): Promise<Region> {
  const { width = 0, height = 0 } = await sharp(file).metadata(),
    side = Math.round(height * 0.64);
  return { left: Math.round((width - side) / 2), top: Math.round((height - side) / 2), width: side, height: side };
}

async function writeDrafts(): Promise<void> {
  const files = fs
    .readdirSync(path.join(DRAFTS, 'layouts'))
    .filter((f) => f.endsWith('.json'))
    .sort();
  const { zones } = json(path.join(OUT, 'zones.json')) as { zones: { id: string }[] };
  const layouts = files.map((f) => json(path.join(DRAFTS, 'layouts', f)) as Layout);
  const kinds = (json(path.join(DRAFTS, 'pictures', 'types.json')) as { types: (Kind & { filter: string })[] }).types,
    { details, whole } = await writeDetails(layouts, kinds);
  await writeCovers(details);
  const drafts = {
    zones: { zones },
    layouts,
    details,
    whole,
    kinds: kinds.map(({ id, name, over }) => ({ id, name, over })),
    unplaced: json(path.join(DRAFTS, 'unplaced.json')) ?? [],
    factions: json(path.join(DRAFTS, 'factions.json')) as { holds: { id: string; ground: string }[] },
    pixel: json(path.join(DRAFTS, 'pixel.json')),
    second: json(path.join(DRAFTS, 'sides.json')),
    bandits: (json(path.join(ROOT, 'danger', 'danger.json')) as { set: unknown[] }).set,
    backers: await backers(),
  };
  const ids = new Set(zones.map((z) => z.id)),
    lost = drafts.factions.holds.filter((h) => !h.ground.startsWith('place:') && !ids.has(h.ground));
  if (lost.length)
    console.warn(
      `::warning::drafts/factions.json names zones that HusbandOutWorld doesn't have: ${lost.map((h) => h.id).join(', ')}.`,
    );
  fs.mkdirSync(OUT, { recursive: true });
  fs.copyFileSync(path.join(DRAFTS, 'scenery.json'), path.join(OUT, 'scenery.json'));
  fs.writeFileSync(path.join(OUT, 'drafts.json'), JSON.stringify(drafts));
  const { page, years } = dangerData();
  fs.writeFileSync(path.join(OUT, 'danger.json'), JSON.stringify(page));
  fs.writeFileSync(path.join(OUT, 'danger-years.json'), JSON.stringify(years));
  // The people of each region, for the People page. Without ".gz" in the name, no server unpacks them on the way.
  const people = path.join(ROOT, 'people'),
    made = fs.readdirSync(path.join(people, 'made')).filter((f) => f.endsWith('.vppl.gz'));
  fs.mkdirSync(path.join(OUT, 'people'), { recursive: true });
  for (const f of made) fs.copyFileSync(path.join(people, 'made', f), path.join(OUT, 'people', f.replace('.gz', '')));
  fs.copyFileSync(path.join(people, 'known.json'), path.join(OUT, 'people', 'known.json'));
  writeFaces(path.join(OUT, 'people'));
  await writeLife(path.join(OUT, 'life'));
  console.log(
    `public/data/drafts.json: ${zones.length} zones, ${files.length} layouts, ${(drafts.unplaced as unknown[]).length} names waiting for a spot, ${drafts.backers.length} backers.`,
  );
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
    commit = execFileSync('git', ['ls-remote', `https://github.com/${REPO}`, 'refs/heads/main'], {
      encoding: 'utf8',
    }).split(/\s/)[0];
  } catch (error) {
    if (!old) throw error;
    console.warn(`::warning::GitHub can't be reached: keeping the copy of ${old.commit.slice(0, 7)}.`);
    await writeDrafts();
    process.exit(0);
  }
  read = async (file) => {
    const res = await get(
      `https://raw.githubusercontent.com/${REPO}/${commit}/${file.split('/').map(encodeURIComponent).join('/')}`,
    );
    if (!res.ok) throw new Error(`${file}: ${res.status} ${res.statusText}`);
    return Buffer.from(await res.arrayBuffer());
  };
}
if (old?.commit === commit && fs.existsSync(path.join(OUT, 'habitats.json')) && !lore && !args.includes('--force')) {
  console.log(`public/data/ is HusbandOutWorld ${commit.slice(0, 7)} already.`);
  await writeDrafts();
  process.exit(0);
}

const worldFile = await read('content/world-map.json');
const zonesFile = await read('content/zones.json');
const travelFile = await read('content/travel.json');
const habitatsFile = await read('content/habitats.json');
const world = JSON.parse(worldFile.toString('utf8')) as {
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
fs.writeFileSync(path.join(OUT, 'world-map.json'), worldFile);
fs.writeFileSync(path.join(OUT, 'zones.json'), zonesFile);
fs.writeFileSync(path.join(OUT, 'travel.json'), travelFile);
fs.writeFileSync(path.join(OUT, 'habitats.json'), habitatsFile);
fs.writeFileSync(indexFile, JSON.stringify(index, null, 1) + '\n'); // last, so a copy that stopped halfway is made again
console.log(
  `public/data/: HusbandOutWorld ${commit.slice(0, 7)}, ${Object.keys(index.pictures).length} pictures and ${tiles.length} sketch tiles.`,
);
await writeDrafts();
