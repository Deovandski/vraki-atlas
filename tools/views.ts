// The city views: a picture of every city, kingdom and village, and the data that says where things are on it.
//
//   npm run views                      draw them again into views/, only what changed
//   npm run views -- --check           CI: is views/ what the layouts give? (changes nothing)
//   npm run views -- sanbi forway      only these places
//
// Reads drafts/layouts/, drafts/pixel.json (how towns look) and drafts/pictures/ (the background types, and pictures made
// by hand, which come before the drawn ones). views/ is committed: HusbandOutWorld copies it, and the games take it from
// there, so nobody downstream has to run this. Never edit views/ by hand. Its format is in views/README.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import type { Layout } from '../src/atlas/model.ts';
import { oneLine } from '../src/atlas/apply.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';
import type { Second } from '../src/atlas/pixel/inside.ts';
import { sideView } from '../src/atlas/pixel/sides.ts';
import { pixelView, type Looks, type ViewData } from '../src/atlas/pixel/view.ts';
import { png } from './png.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DRAFTS = path.join(ROOT, 'drafts');
interface Type {
  id: string;
  name: string;
  made: 'code' | 'hand';
  filter: string;
  windows: string | null;
  over?: string;
}
export interface Picture {
  file: string;
  size: [number, number];
  made: 'code' | 'hand';
}
const read = <T>(...file: string[]): T => JSON.parse(fs.readFileSync(path.join(...file), 'utf8')) as T;

/** One item a line, so a moved spot is one changed line. */
function print(
  data: ViewData & { of?: string; shared?: true; side?: string; towns?: Record<string, unknown> } & {
    pictures: Record<string, Picture>;
  },
): string {
  const rows = (list: unknown[]) => (list.length ? `[\n${list.map((v) => `  ${oneLine(v)}`).join(',\n')}\n ]` : '[]');
  const { levels, points, exits, doors, floors, rooms, joins, ways, towns, walk, ...rest } = data,
    some = Object.entries({ doors, floors, rooms, joins, ways }).flatMap(([k, v]) =>
      v ? [` "${k}": ${rows(v)}`] : [],
    ),
    known = towns
      ? [
          ` "towns": {\n${Object.entries(towns)
            .map(([k, v]) => `  "${k}": ${oneLine(v)}`)
            .join(',\n')}\n }`,
        ]
      : [];
  return `{\n${[...Object.entries(rest).map(([k, v]) => ` "${k}": ${oneLine(v)}`), ...(levels ? [` "levels": ${rows(levels)}`] : []), ` "points": ${rows(points)}`, ` "exits": ${rows(exits)}`, ...some, ...known, ` "walk": ${rows(walk)}`].join(',\n')}\n}\n`;
}
const pixels = async (file: string) => sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });

/** Draws the views. Returns what is out of date (check) or was written. `made` has the pictures made by hand and `OUT` gets the views: a test has its own. */
export async function views({
  check = false,
  only = [] as string[],
  made = path.join(DRAFTS, 'pictures'),
  OUT = path.join(ROOT, 'views'),
} = {}): Promise<string[]> {
  const { types } = read<{ types: Type[] }>(DRAFTS, 'pictures', 'types.json'),
    looks = read<Looks>(DRAFTS, 'pixel.json'),
    scenery = new Scenery(read(DRAFTS, 'scenery.json')),
    second = read<Second>(DRAFTS, 'sides.json');
  const ids = fs
    .readdirSync(path.join(DRAFTS, 'layouts'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5))
    .filter((id) => !id.startsWith('unnamed-'))
    .sort();
  const changed: string[] = [],
    kept = new Set(['README.md', 'types.json']);
  const put = (file: string, now: Buffer | string, same: boolean) => {
    kept.add(file);
    if (same) return;
    changed.push(file);
    if (!check) {
      fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true });
      fs.writeFileSync(path.join(OUT, file), now);
    }
  };
  const text = (file: string, now: string) =>
    put(file, now, fs.existsSync(path.join(OUT, file)) && fs.readFileSync(path.join(OUT, file), 'utf8') === now);
  for (const t of types)
    for (const [sub, known, what] of [
      ['', ids, 'place'],
      ['sides', second.sides.map((s) => s.id), 'second view'],
    ] as const) {
      const folder = path.join(made, t.id, sub);
      for (const f of fs.existsSync(folder) ? fs.readdirSync(folder) : [])
        if (!(f === 'sides' && !sub) && !known.includes(path.parse(f).name))
          throw new Error(`${path.relative(ROOT, path.join(folder, f))}: there is no ${what} with that id.`);
    }
  /** The pictures of one view, by type: the one made by hand, or the drawn one. */
  const picturesOf = async (
    id: string,
    sub: '' | 'sides/',
    { w, h, px }: { w: number; h: number; px: Uint32Array },
  ): Promise<Record<string, Picture>> => {
    const out: Record<string, Picture> = {};
    let redrawn = false;
    for (const type of types) {
      const hand = ['.png', '.webp'].map((e) => path.join(made, type.id, sub, id + e)).find((f) => fs.existsSync(f));
      if (hand) {
        const { width = 0, height = 0 } = await sharp(hand).metadata(),
          file = `${sub}${type.id}/${path.basename(hand)}`,
          now = fs.readFileSync(hand),
          old = path.join(OUT, file);
        if (width * h !== height * w || width < w || (type.filter === 'nearest' && width !== w))
          throw new Error(
            `${path.relative(ROOT, hand)} is ${width} x ${height}: it has to be ${w} x ${h}${type.filter === 'nearest' ? '' : ', or larger in the same shape'}.`,
          );
        put(file, now, fs.existsSync(old) && fs.readFileSync(old).equals(now));
        out[type.id] = { file, size: [width, height], made: 'hand' };
        if (redrawn && type.over)
          console.warn(
            `${sub}${id}: the drawn picture changed, and ${type.name} has one made by hand. Look if that one still fits.`,
          );
      } else if (type.made === 'code') {
        const file = `${sub}${type.id}/${id}.png`,
          old = path.join(OUT, file);
        let same = false;
        if (fs.existsSync(old)) {
          const { data: was, info } = await pixels(old);
          same = info.width === w && info.height === h && px.every((c, i) => c === was.readUIntBE(i * 3, 3));
        }
        put(file, png(px, w, h), same);
        redrawn ||= !same;
        out[type.id] = { file, size: [w, h], made: 'code' };
      }
    }
    return out;
  };
  text('types.json', fs.readFileSync(path.join(DRAFTS, 'pictures', 'types.json'), 'utf8'));
  for (const id of ids) {
    if (only.length && !only.includes(id)) continue;
    const { picture, data } = pixelView(read<Layout>(DRAFTS, 'layouts', `${id}.json`), looks, scenery, second),
      pictures = await picturesOf(id, '', picture);
    const { format, status, seen, parent, enter, size, frame, id: _id, ...rest } = data;
    text(
      `${id}.json`,
      print({
        format,
        id,
        status,
        ...(seen && { seen }),
        ...(parent && { parent }),
        ...(enter && { enter }),
        size,
        frame,
        pictures,
        ...rest,
      }),
    );
  }
  // The second views: a town from outside its mountain, or the inside of it, and every lighthouse from close by. In a folder of their own, so whoever reads only
  // the places' own files doesn't meet them.
  for (const s of second.sides) {
    if (only.length && !only.includes(s.id) && !only.includes(s.of ?? '')) continue;
    if (!s.shared && !fs.existsSync(path.join(DRAFTS, 'layouts', `${s.of}.json`)))
      throw new Error(`drafts/sides.json: ${s.id} is a view of ${s.of}, and there is no place with that id.`);
    const { picture, data } = sideView(
        s,
        second,
        s.shared ? undefined : read<Layout>(DRAFTS, 'layouts', `${s.of}.json`),
        looks,
        scenery,
      ),
      pictures = await picturesOf(s.id, 'sides/', picture);
    const { format, status, seen, parent, size, frame, id, of, shared, side, ...rest } = data;
    text(
      `sides/${s.id}.json`,
      print({
        format,
        id,
        ...(shared ? { shared } : { of }),
        side,
        status,
        ...(seen && { seen }),
        ...(parent && { parent }),
        size,
        frame,
        pictures,
        ...rest,
      }),
    );
  }
  if (!only.length && fs.existsSync(OUT))
    for (const f of fs.readdirSync(OUT, { recursive: true, withFileTypes: true })) {
      const file = path.relative(OUT, path.join(f.parentPath, f.name)).replaceAll('\\', '/');
      if (f.isFile() && !kept.has(file)) {
        changed.push(`${file} (not wanted any more)`);
        if (!check) fs.rmSync(path.join(OUT, file));
      }
    }
  return changed;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2),
    check = args.includes('--check'),
    changed = await views({ check, only: args.filter((a) => !a.startsWith('--')) });
  if (check && changed.length) {
    console.error(
      `views/ is out of date (${changed.length} files, ${changed.slice(0, 6).join(', ')}${changed.length > 6 ? ', …' : ''}). Run \`npm run views\` and commit it.`,
    );
    process.exit(1);
  }
  console.log(changed.length ? `views/: ${changed.length} files written.` : 'views/ is what the layouts give.');
}
