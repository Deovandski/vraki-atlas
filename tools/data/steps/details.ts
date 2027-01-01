// The pictures of the Detailed View, drawn from drafts/ and views/:
//   details/<kind>/<id>.webp   each place's picture, and a small one beside it
//   details/pixel/<id>-<season>.webp   a drawn one in spring, fall, winter and snow, and `turn`, when each of its trees turns
//   details/ground/<id>.json   where people can walk in a town
//   covers/<kind>.webp         the small pictures on the cards that choose them
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp, { type Region, type Sharp } from 'sharp';
import type { Layout } from '../../../src/atlas/model.ts';
import { YEAR } from '../../../src/atlas/pixel/canvas.ts';
import { SIZE, type ViewData } from '../../../src/atlas/pixel/view.ts';
import { groundOf } from '../../../src/atlas/strolls.ts';
import { fade, seasonFile, type Detail, type Details, type Kind } from '../../../src/atlas/towns.ts';
import { drawTowns, type Order } from '../../draw-towns.ts';
import { DRAFTS, OUT, ROOT, json, type Index } from '../shared.ts';

/** Every drafts/layouts/<id>.json. */
export const layouts = fs
  .readdirSync(path.join(DRAFTS, 'layouts'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .map((f) => json(path.join(DRAFTS, 'layouts', f)) as Layout);
/** The kinds of picture (drafts/pictures/types.json). */
export const kinds = (json(path.join(DRAFTS, 'pictures', 'types.json')) as { types: (Kind & { filter: string })[] })
  .types;

interface Pictured {
  pictures: Record<string, { file: string } | undefined>;
}
/** The Detailed View's pictures by kind and then by place; and whole ones by view, for a layout, of a kind that goes over the drawn ones. */
interface Made {
  details: Details;
  whole: Record<string, Record<string, string>>;
}
/** The pictures of the Detailed View, for the world map: every place's city view (views/, or drawn here for a village with no name yet).
 *  Each fades out at its border and comes twice: small, for the whole map, and full. */
async function writeDetails(layouts: Layout[], types: (Kind & { filter: string })[]): Promise<Made> {
  const VIEWS = path.join(ROOT, 'views'),
    out: Details = { pixel: {} },
    whole: Made['whole'] = {},
    jobs: (() => Promise<unknown>)[] = [];
  const { sides } = json(path.join(DRAFTS, 'sides.json')) as { sides: { id: string; of: string; side: string }[] };
  // Nothing they are drawn from changed: the ones from last time stay.
  const stamp = createHash('sha256'),
    done = path.join(OUT, 'details', 'index.json');
  for (const from of [
    'drafts',
    'views',
    'src/atlas',
    'tools/data/shared.ts',
    'tools/data/steps/details.ts',
    'tools/draw-towns.ts',
    'public/data/pictures',
    'public/data/sketch',
    'world',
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
    const file = `details/${kind}/${id}`;
    jobs.push(() => put(file, picture, pixels));
    return file;
  };
  const put = async (to: string, picture: Sharp, pixels: boolean): Promise<void> => {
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
      file = path.join(OUT, to);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await faded()
      .webp(pixels ? { lossless: true, effort: 2 } : { quality: 84 })
      .toFile(`${file}.webp`);
    await faded().resize({ width: 160 }).webp({ quality: 78 }).toFile(`${file}-small.webp`);
  };
  for (const layout of layouts) {
    const { id } = layout;
    const file = path.join(VIEWS, `${id}.json`);
    if (!fs.existsSync(file)) continue;
    const view = json(file) as ViewData & { frame: { from: [number, number]; scale: number } } & Pictured,
      outside = sides.find((s) => s.of === id && s.side === 'outside');
    ground(id, groundOf(view, layout));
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
  // Every town is drawn once more, for the whole year. One whose picture in views/ isn't what comes out was made by hand:
  // that one stays as it is, all year.
  const orders = layouts.map((layout): Order => {
    const side = sides.find((s) => s.of === layout.id && s.side === 'outside')?.id;
    return side ? { layout, side } : { layout };
  });
  await drawTowns(orders, async ({ id, w, h, rgb, turn, from, scale, ground: walk }) => {
    const raw = (n: number) => sharp(rgb[n], { raw: { width: w, height: h, channels: 3 } }),
      file = `details/pixel/${id}`;
    if (!out.pixel[id]) {
      if (walk) ground(id, walk);
      out.pixel[id] = { file, from, scale, size: SIZE };
      await put(file, raw(0), true);
    } else {
      const side = orders.find((o) => o.layout.id === id)?.side,
        own = json(path.join(VIEWS, side ? `sides/${side}.json` : `${id}.json`)) as Pictured,
        there =
          own.pictures.pixel && (await sharp(path.join(VIEWS, own.pictures.pixel.file)).removeAlpha().raw().toBuffer());
      if (!there?.equals(rgb[0])) return;
    }
    if (!turn) return;
    out.pixel[id].year = true;
    for (const [n, season] of YEAR.entries()) if (n) await put(seasonFile(file, season), raw(n), true);
    await sharp(turn, { raw: { width: w, height: h, channels: 1 } })
      .webp({ lossless: true, effort: 2 })
      .toFile(path.join(OUT, `${seasonFile(file, 'turn')}.webp`));
  });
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

async function draw(): Promise<Made> {
  const made = await writeDetails(layouts, kinds);
  await writeCovers(made.details);
  return made;
}
let drawing: Promise<Made> | undefined;
/** Draws them once a build, and says where each went: drafts.json has that list. */
export default function details(): Promise<Made> {
  return (drawing ??= draw());
}
