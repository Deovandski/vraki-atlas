// 3D models: what a thing looks like, and what stands where, for the games that are walked through.
//
//   npm run models                  makes models/made/ again, and says what is wrong
//   npm run models -- --check       CI: only looks
//   npm run models -- --look <file>.png sanbi-fountain    a large picture of one, from four sides
//
// Written by hand: models/shapes/, models/places/, models/houses.json, models/creatures.json, models/kinds.json, and the files in models/by-hand/, which come before
// what is made from a shape. models/made/ is committed, so whoever copies it runs nothing. The format is in
// models/README.md, and the checks are src/models/check.ts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { oneLine } from '../src/atlas/apply.ts';
import type { Layout } from '../src/atlas/model.ts';
import { lampsOf } from '../src/atlas/town-roads.ts';
import { Scenery, WET } from '../src/atlas/pixel/scenery.ts';
import { measured, type Second } from '../src/atlas/pixel/inside.ts';
import {
  creatureProblems,
  houseProblems,
  LIGHT,
  LIGHT_BALL,
  placeProblems,
  shapeProblems,
  sizeProblems,
  solidProblems,
  type Atlas,
} from '../src/models/check.ts';
import { glb, readGlb, type Read } from '../src/models/glb.ts';
import { light } from '../src/models/mesh.ts';
import {
  FORMAT,
  joined,
  type Creatures,
  type Houses,
  type Kind,
  type Place,
  type Shape,
  type Solid,
  type V2,
} from '../src/models/model.ts';
import { picture } from '../src/models/picture.ts';
import { png } from './png.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SIZE = [480, 360] as const;
const read = <T>(...file: string[]): T => JSON.parse(fs.readFileSync(path.join(...file), 'utf8')) as T;
const names = (folder: string, end: string): string[] =>
  fs.existsSync(folder)
    ? fs
        .readdirSync(folder)
        .filter((f) => f.endsWith(end))
        .map((f) => f.slice(0, -end.length))
        .sort()
    : [];

/** What the layouts and the second views have, for the files in models/places/. */
export function atlas(): Atlas {
  const second = read<Second>(ROOT, 'drafts', 'sides.json'),
    layouts = path.join(ROOT, 'drafts', 'layouts');
  return {
    points: new Map([
      ...names(layouts, '.json').map((id): [string, Set<string>] => [
        id,
        new Set((read<Layout>(layouts, `${id}.json`).places as { id: string }[]).map((p) => p.id)),
      ]),
      ...second.sides.map((s): [string, Set<string>] => [
        s.id,
        new Set(second.points.filter((p) => p.side === s.id).map((p) => p.id)),
      ]),
    ]),
    rooms: new Map(
      second.sides.map((s) => [
        s.id,
        new Map(second.rooms.filter((r) => r.view === s.id).map((r): [string, V2[]] => [r.id, r.area as V2[]])),
      ]),
    ),
    metres: new Map(
      second.sides.flatMap((s): [string, number][] => {
        const m = measured(second, s.id).metres_per_unit;
        return m ? [[s.id, m]] : [];
      }),
    ),
    upright: new Set(second.sides.filter((s) => s.seen).map((s) => s.id)),
  };
}

interface Row {
  id: string;
  name: string;
  status: string;
  file: string;
  made: 'code' | 'hand';
  /** The two corners of the space it takes up, in metres. */
  box: [number[], number[]];
  triangles: number;
  /** The same thing with fewer triangles, for whoever sees it from across a street. */
  light: { file: string; triangles: number };
  /** What one bumps into. */
  solid: Solid[];
}
const row = (s: Shape, r: Read, few: Read, made: Row['made']): Row => {
  const fine = (v: number[]): number[] => v.map((x) => Math.round(x * 1000) / 1000 || 0);
  return {
    id: s.id,
    name: s.name,
    status: s.status,
    file: `${s.id}.glb`,
    made,
    box: [fine(r.box[0]), fine(r.box[1])],
    triangles: r.triangles,
    light: { file: `${s.id}.light.glb`, triangles: few.triangles },
    solid: s.solid,
  };
};

/** What is wrong with the files written by hand, and what is out of date or was written in models/made/. A test has a
 *  folder of its own. */
export async function models({ dir = path.join(ROOT, 'models'), check = false } = {}): Promise<{
  wrong: string[];
  changed: string[];
}> {
  const shapes = names(path.join(dir, 'shapes'), '.json'),
    hands = names(path.join(dir, 'by-hand'), '.glb'),
    kinds = read<Kind[]>(dir, 'kinds.json'),
    known = atlas(),
    out = path.join(dir, 'made'),
    wrong = hands
      .filter((id) => !shapes.includes(id.replace(/\.light$/, '')))
      .map((id) => `by-hand/${id}.glb: there is no shapes/${id}.json that says what it is`),
    changed: string[] = [],
    kept = new Set<string>(),
    rows: Row[] = [],
    whole = new Map<string, Shape>();
  const say = (file: string, list: string[]): void => void wrong.push(...list.map((x) => `${file}: ${x}`));
  if (kinds.some((k, i) => i && kinds[i - 1].id >= k.id)) wrong.push('kinds.json: the kinds go from A to Z');
  const made: [string, Buffer][] = [],
    pictures: [string, Uint32Array][] = [];
  for (const id of shapes) {
    const written = read<Shape>(dir, 'shapes', `${id}.json`),
      from = written.like?.model;
    if (from && (!shapes.includes(from) || from === id || read<Shape>(dir, 'shapes', `${from}.json`).like)) {
      say(`shapes/${id}.json`, [`takes parts of "${from}", which has to be another model that is written in full`]);
      continue;
    }
    const s = from ? joined(written, read<Shape>(dir, 'shapes', `${from}.json`)) : written,
      hand = hands.includes(id),
      bad = shapeProblems(s, hand);
    for (const word of written.like?.only ?? [])
      if (!s.parts.some((p) => p.id.startsWith(word) && !written.parts.includes(p)))
        bad.push(`takes the parts "${word}" of "${from}", and there are none`);
    whole.set(id, s);
    if (s.id !== id) bad.push(`its id is "${s.id}"`);
    say(`shapes/${id}.json`, bad);
    if (bad.length) continue;
    try {
      const file = hand ? fs.readFileSync(path.join(dir, 'by-hand', `${id}.glb`)) : glb(s),
        r = readGlb(file),
        lightly = hand
          ? hands.includes(`${id}.light`)
            ? fs.readFileSync(path.join(dir, 'by-hand', `${id}.light.glb`))
            : file
          : glb({ ...s, parts: light(s) }, LIGHT_BALL),
        few = readGlb(lightly);
      say(
        `${hand ? 'by-hand' : 'shapes'}/${id}`,
        hand
          ? [
              ...sizeProblems(r.box, r.triangles),
              ...solidProblems(s.solid, r.parts),
              ...(few.triangles > LIGHT ? [`needs a by-hand/${id}.light.glb of at most ${LIGHT} triangles`] : []),
            ]
          : [],
      );
      made.push([`${id}.glb`, file], [`${id}.light.glb`, lightly]);
      pictures.push([`${id}.png`, picture(r.parts, ...SIZE)]);
      rows.push(row(s, r, few, hand ? 'hand' : 'code'));
    } catch (error) {
      say(`${hand ? 'by-hand' : 'shapes'}/${id}`, [(error as Error).message]);
    }
  }
  for (const id of names(path.join(dir, 'places'), '.json')) {
    const p = read<Place>(dir, 'places', `${id}.json`);
    say(`places/${id}.json`, [
      ...(p.view === id ? [] : [`its view is "${p.view}"`]),
      ...placeProblems(p, shapes, kinds, known),
    ]);
  }
  if (fs.existsSync(path.join(dir, 'houses.json')))
    say('houses.json', houseProblems(read<Houses>(dir, 'houses.json'), known, shapes));
  if (fs.existsSync(path.join(dir, 'creatures.json')))
    say('creatures.json', creatureProblems(read<Creatures>(dir, 'creatures.json'), whole));
  // Where the street lamps stand is worked out from the roads, for a game that runs nothing.
  // A town in the units of the world map has the map's own water. A village has units of its own.
  const layouts = path.join(ROOT, 'drafts', 'layouts'),
    ground = new Scenery(read(ROOT, 'drafts', 'scenery.json')),
    lit = names(layouts, '.json')
      .map((id) => read<Layout>(layouts, `${id}.json`))
      .flatMap((l) => lampsOf(l, (at) => l.frame.space === 'world' && WET.includes(ground.at(at))))
      .filter((r) => shapes.includes(r.model) || dir === path.join(ROOT, 'models'));
  for (const r of lit)
    if (!shapes.includes(r.model)) wrong.push(`${r.place}: there is no model "${r.model}" for its street lamps`);
  if (wrong.length) return { wrong, changed };
  const put = (name: string, now: Buffer | string, same: boolean): void => {
    kept.add(name);
    if (same) return;
    changed.push(name);
    if (check) return;
    fs.mkdirSync(out, { recursive: true });
    fs.writeFileSync(path.join(out, name), now);
  };
  const old = (name: string): Buffer | null => {
    const file = path.join(out, name);
    return fs.existsSync(file) ? fs.readFileSync(file) : null;
  };
  for (const [name, file] of made) put(name, file, !!old(name)?.equals(file));
  // A picture is compared dot by dot: another version of zlib packs the same dots another way.
  for (const [name, px] of pictures) {
    const was = old(name),
      raw = was && (await sharp(was).removeAlpha().raw().toBuffer({ resolveWithObject: true })),
      same =
        !!raw &&
        raw.info.width === SIZE[0] &&
        raw.info.height === SIZE[1] &&
        px.every((c, i) => c === raw.data.readUIntBE(i * 3, 3));
    put(name, png(px, ...SIZE), same);
  }
  const index = `{\n "format": ${FORMAT},\n "models": [\n${rows.map((r) => `  ${oneLine(r)}`).join(',\n')}\n ]\n}\n`;
  put('index.json', index, old('index.json')?.toString('utf8') === index);
  const lamps = `{\n "format": ${FORMAT},\n "roads": [\n${lit.map((r) => `  ${oneLine(r)}`).join(',\n')}\n ]\n}\n`;
  if (lit.length) put('street-lamps.json', lamps, old('street-lamps.json')?.toString('utf8') === lamps);
  for (const f of fs.existsSync(out) ? fs.readdirSync(out) : [])
    if (!kept.has(f)) {
      changed.push(`${f} (not wanted any more)`);
      if (!check) fs.rmSync(path.join(out, f));
    }
  return { wrong, changed };
}

/** One picture with the model from four sides, for whoever draws it. */
function look(file: string, id: string): void {
  const { parts } = readGlb(fs.readFileSync(path.join(ROOT, 'models', 'made', `${id}.glb`))),
    [w, h] = [960, 720],
    all = new Uint32Array(w * h * 4);
  [-32, 58, 148, 238].forEach((turn, k) => {
    const px = picture(parts, w, h, turn);
    for (let y = 0; y < h; y++)
      all.set(px.subarray(y * w, (y + 1) * w), (Math.floor(k / 2) * h + y) * w * 2 + (k % 2) * w);
  });
  fs.writeFileSync(file, png(all, w * 2, h * 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2),
    check = args.includes('--check'),
    at = args.indexOf('--look'),
    { wrong, changed } = await models({ check });
  if (wrong.length) console.error(`models/:\n${wrong.map((w) => `  ${w}`).join('\n')}`);
  else if (changed.length)
    console.log(
      check
        ? `models/made/ is out of date (${changed.join(', ')}). Run \`npm run models\` and commit it.`
        : `Written: ${changed.join(', ')}`,
    );
  else console.log('models/ is up to date.');
  if (wrong.length || (check && changed.length)) process.exit(1);
  if (at >= 0) look(args[at + 1], args[at + 2]);
}
