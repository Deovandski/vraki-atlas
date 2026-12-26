// The faces of the people of Vraki: draws the parts and packs them, with the rules of people/faces.json, into one file
// that the website and the games put a face together from (people/README.md, "The faces").
//
//   npm run faces                       writes people/faces.vpfc.gz, people/faces-check.json and people/faces-check-citizens.json
//   npm run faces -- --check            CI: all are what the rules and the drawings give, and no face has a hole
//   npm run faces -- --look out.png     also a big picture: the famous adventurers, then some of every region
//   npm run faces -- --citizens out.png also a big picture: everybody else, a row for every job
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { ORDER, SIZE, draw } from '../src/people/face-parts.ts';
import {
  Faces,
  openParts,
  paint,
  roll,
  wrongWithLook,
  type FaceRules,
  type Look,
  type Parts,
} from '../src/people/face.ts';
import { adventurers, faceOf, rankIn, type Rules } from '../src/people/adventurers.ts';
import { at, isGrown, living } from '../src/people/file.ts';
import { made } from './people.ts';
import { png } from './png.ts';

const DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'people'),
  FILE = path.join(DIR, 'faces.vpfc.gz'),
  CHECK = path.join(DIR, 'faces-check.json'),
  CITIZENS = path.join(DIR, 'faces-check-citizens.json');
const REGIONS = ['freeish', 'gandew', 'sanbi', 'tolerideme'];
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')) as T;

/** The file before it's zipped. A part keeps only the box its pixels are in, and two that are the same are kept once. */
export function packed(): Uint8Array {
  const { _about: _a, lore: _l, ...rules } = read<FaceRules & { _about: string[]; lore: unknown }>('faces.json');
  const inks = [''],
    number = new Map<string, number>([['', 0]]),
    parts: Parts['parts'] = {},
    kept = new Map<string, number>(),
    bytes: number[] = [];
  for (const [name, px] of draw()) {
    const xs = [...px.keys()].map((k) => k % SIZE),
      ys = [...px.keys()].map((k) => Math.floor(k / SIZE)),
      x0 = Math.min(...xs),
      y0 = Math.min(...ys),
      w = Math.max(...xs) - x0 + 1,
      h = Math.max(...ys) - y0 + 1,
      box = new Uint8Array(w * h);
    for (const [k, ink] of px) {
      let n = number.get(ink);
      if (n === undefined) {
        n = inks.push(ink) - 1;
        number.set(ink, n);
      }
      box[(Math.floor(k / SIZE) - y0) * w + (k % SIZE) - x0] = n;
    }
    const key = `${w},${Buffer.from(box).toString('latin1')}`;
    let from = kept.get(key);
    if (from === undefined) {
      from = bytes.length;
      kept.set(key, from);
      for (const b of box) bytes.push(b);
    }
    parts[name] = [x0, y0, w, h, from];
  }
  if (inks.length > 256) throw new Error(`${inks.length} inks, and a byte holds 256.`);
  const head = new TextEncoder().encode(JSON.stringify({ version: 1, size: SIZE, order: ORDER, inks, rules, parts })),
    out = new Uint8Array(8 + head.length + bytes.length);
  out.set([86, 80, 70, 67]);
  new DataView(out.buffer).setUint32(4, head.length, true);
  out.set(head, 8);
  out.set(bytes, 8 + head.length);
  return out;
}
export const parts = (): Parts => openParts(new Uint8Array(zlib.gunzipSync(fs.readFileSync(FILE))));

/** Some faces, for a game to check its own reader with: who, the year, the look, and a sum over the picture. */
function samples(p: Parts, rules: Rules): string {
  const lines: string[] = [];
  for (const region of REGIONS) {
    const people = made(region),
      faces = new Faces(people, p.rules);
    for (const year of [700, 1015, 1390])
      adventurers(people, year, rules.ranks)
        .filter((_, k) => k % 97 === 5)
        .forEach(([who, rank]) => {
          const id = rules.ranks[rank].id,
            look = faces.look(who, year, id, faceOf(rules, region, who));
          if (look) lines.push(JSON.stringify({ region, who, year, rank: id, look, sum: sum(paint(look, p)) }));
        });
  }
  return `[\n${lines.map((l) => ` ${l}`).join(',\n')}\n]\n`;
}
/** The same for everybody else. A file of its own, so that a game that only knows the adventurers' faces still passes. */
function citizenSamples(p: Parts): string {
  const lines: string[] = [];
  for (const region of REGIONS) {
    const people = made(region),
      faces = new Faces(people, p.rules);
    for (const year of [700, 1015, 1390])
      living(people, year)
        .filter((_, k) => k % 1499 === 7)
        .forEach((who) => {
          const look = faces.look(who, year);
          if (look) lines.push(JSON.stringify({ region, who, year, look, sum: sum(paint(look, p)) }));
        });
  }
  return `[\n${lines.map((l) => ` ${l}`).join(',\n')}\n]\n`;
}
export function sum(px: Uint8Array): number {
  let a = 2166136261;
  for (const b of px) a = Math.imul(a ^ b, 16777619);
  return a >>> 0;
}

/** For the website: the file of parts, what the People page needs beside it, and the famous ones as pictures. */
export function writeFaces(out: string): void {
  const p = parts(),
    rules = read<Rules>('adventurers.json'),
    dir = path.join(out, 'faces'),
    { made: some, lore } = rules.famous;
  fs.mkdirSync(dir, { recursive: true });
  // Without ".gz" in the name, no server unpacks it on the way.
  fs.copyFileSync(FILE, path.join(out, 'faces.vpfc'));
  fs.writeFileSync(
    path.join(out, 'faces.json'),
    JSON.stringify({
      ranks: rules.ranks.map(({ id, name, trade, after }) => ({ id, name, trade, after })),
      by: Object.fromEntries(some.filter((f) => f.face).map((f) => [`${f.region}/${f.who}`, f.face])),
      lore: Object.fromEntries(lore.filter((f) => f.face).map((f) => [f.lore, f.id])),
    }),
  );
  const save = (id: string, look: Look | null) => {
    if (look) fs.writeFileSync(path.join(dir, `${id}.png`), png(bigger(paint(look, p), 4), SIZE * 4, SIZE * 4));
  };
  for (const f of lore) if (f.face) save(f.id, f.face);
  for (const region of REGIONS) {
    const faces = new Faces(made(region), p.rules);
    for (const f of some.filter((x) => x.region === region)) save(f.id, faces.look(f.who, f.year, f.rank, f.face));
  }
}
/** Every pixel as a square of `k` by `k`, as png() wants them. */
function bigger(face: Uint8Array, k: number): Uint32Array {
  const w = SIZE * k,
    px = new Uint32Array(w * w);
  for (let y = 0; y < w; y++)
    for (let x = 0; x < w; x++) {
      const i = (Math.floor(y / k) * SIZE + Math.floor(x / k)) * 3;
      px[y * w + x] = (face[i] << 16) | (face[i + 1] << 8) | face[i + 2];
    }
  return px;
}

/** A row for every job, then one of children, from all regions in turn. */
async function citizens(p: Parts, file: string): Promise<void> {
  const COLS = 14,
    all = REGIONS.map((r) => {
      const people = made(r);
      return {
        people,
        faces: new Faces(people, p.rules),
        who: living(people, 1015).sort((a, b) => roll(r, a, 'sheet') - roll(r, b, 'sheet')),
      };
    }),
    cells: Uint8Array[] = [];
  const guards = Object.keys(p.rules.jobs).filter(
      (j) => j.startsWith('guard-') && !['guard-sundeath', 'guard-flatland'].includes(j),
    ),
    row = (fits: (r: (typeof all)[number], i: number) => boolean) => {
      const found = all.map((r) => r.who.filter((i) => r.faces.look(i, 1015) && fits(r, i))),
        out: Uint8Array[] = [];
      for (let k = 0; out.length < COLS && k < 400; k++)
        all.forEach((r, n) => {
          const i = found[n][k];
          if (out.length < COLS && i !== undefined) out.push(paint(r.faces.look(i, 1015)!, p));
        });
      while (out.length < COLS) out.push(new Uint8Array(SIZE * SIZE * 3));
      cells.push(...out);
    };
  for (const job of [...Object.keys(p.rules.jobs).filter((j) => !j.startsWith('guard-')), ...guards])
    row((r, i) => r.faces.jobId(i, 1015) === job);
  row((r, i) => !isGrown(r.people.all[i], 1015));
  await sheet(cells, COLS, file);
}
async function sheet(cells: Uint8Array[], COLS: number, file: string): Promise<void> {
  const K = 3,
    W = SIZE * K,
    rows = Math.ceil(cells.length / COLS),
    px = Buffer.alloc(COLS * W * rows * W * 3);
  cells.forEach((face, n) => {
    for (let y = 0; y < W; y++)
      for (let x = 0; x < W; x++) {
        const from = (Math.floor(y / K) * SIZE + Math.floor(x / K)) * 3,
          to = ((Math.floor(n / COLS) * W + y) * COLS * W + (n % COLS) * W + x) * 3;
        px[to] = face[from];
        px[to + 1] = face[from + 1];
        px[to + 2] = face[from + 2];
      }
  });
  await sharp(px, { raw: { width: COLS * W, height: rows * W, channels: 3 } })
    .png()
    .toFile(file);
}
async function picture(p: Parts, rules: Rules, file: string): Promise<void> {
  const cells: Uint8Array[] = [];
  for (const f of rules.famous.lore) if (f.face) cells.push(paint(f.face, p));
  const by = new Map(
    REGIONS.map((r) => {
      const people = made(r);
      return [r, { people, faces: new Faces(people, p.rules) }];
    }),
  );
  for (const f of rules.famous.made) {
    const look = by.get(f.region)!.faces.look(f.who, f.year, f.rank, f.face);
    if (look) cells.push(paint(look, p));
  }
  for (const r of REGIONS) {
    const { people, faces } = by.get(r)!;
    adventurers(people, 1015, rules.ranks)
      .filter((_, k) => k % 11 === 3)
      .slice(0, 36)
      .forEach(([who, rank]) => {
        const look = faces.look(who, 1015, rules.ranks[rank].id);
        if (look) cells.push(paint(look, p));
      });
  }
  await sheet(cells, 12, file);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2),
    check = args.includes('--check'),
    now = packed(),
    rules = read<Rules>('adventurers.json'),
    p = openParts(now),
    wrong: string[] = [];
  if (check) {
    if (!fs.existsSync(FILE) || Buffer.compare(zlib.gunzipSync(fs.readFileSync(FILE)), Buffer.from(now)) !== 0)
      wrong.push('people/faces.vpfc.gz is not what the rules and the drawings give');
    if (!fs.existsSync(CHECK) || fs.readFileSync(CHECK, 'utf8') !== samples(p, rules))
      wrong.push('people/faces-check.json is not what the rules and the drawings give');
    if (!fs.existsSync(CITIZENS) || fs.readFileSync(CITIZENS, 'utf8') !== citizenSamples(p))
      wrong.push('people/faces-check-citizens.json is not what the rules and the drawings give');
  } else {
    fs.writeFileSync(FILE, zlib.gzipSync(now, { level: 9 }));
    fs.writeFileSync(CHECK, samples(p, rules));
    fs.writeFileSync(CITIZENS, citizenSamples(p));
    console.log(
      `people/faces.vpfc.gz: ${Object.keys(p.parts).length} parts, ${p.inks.length - 1} inks, ${Math.round(fs.statSync(FILE).size / 1024)} KB`,
    );
  }
  // Everybody who is ever an adventurer, once in every 20 years of it.
  let n = 0;
  const seen = new Set<string>();
  for (const f of rules.famous.lore) if (f.face) for (const w of wrongWithLook(f.face, p)) wrong.push(`${f.id}: ${w}`);
  for (const region of REGIONS) {
    const people = made(region),
      faces = new Faces(people, p.rules);
    people.all.forEach((person, i) => {
      for (let y = person.born + person.grown; y < person.died; y += 20) {
        const rank = rankIn(people, person, y, rules.ranks);
        if (rank < 0) continue;
        const look = faces.look(i, y, rules.ranks[rank].id, faceOf(rules, region, i));
        n++;
        if (look) {
          seen.add(JSON.stringify({ ...look, grey: 0, mood: '', stage: '' }));
          wrong.push(...wrongWithLook(look, p).map((w) => `${region} ${i} in ${y}: ${w}`));
        }
      }
    });
  }
  console.log(
    `Adventurers: ${n.toLocaleString('en')} faces looked at, ${seen.size.toLocaleString('en')} different ones.`,
  );
  // Everybody else, in two years: also how many in the same town look exactly like somebody else there.
  let m = 0,
    twins = 0;
  const others = new Set<string>();
  for (const region of REGIONS) {
    const people = made(region),
      faces = new Faces(people, p.rules);
    for (const year of [950, 1385]) {
      const town = new Map<string, number>();
      for (const i of living(people, year)) {
        const look = faces.look(i, year);
        if (!look) continue;
        m++;
        wrong.push(...wrongWithLook(look, p).map((w) => `${region} ${i} in ${year}: ${w}`));
        const face = String(sum(paint(look, p))),
          here = `${at(people.all[i].homes, year)}/${face}`;
        others.add(face);
        town.set(here, (town.get(here) ?? 0) + 1);
      }
      for (const k of town.values()) if (k > 1) twins += k;
    }
  }
  console.log(
    `Everybody else: ${m.toLocaleString('en')} faces looked at, ${others.size.toLocaleString('en')} different ones; ${twins.toLocaleString('en')} have the face of somebody else in their town.`,
  );
  if (args.includes('--citizens')) await citizens(p, args[args.indexOf('--citizens') + 1]);
  if (args.includes('--look')) await picture(p, rules, args[args.indexOf('--look') + 1]);
  if (wrong.length) {
    console.error([...new Set(wrong)].slice(0, 20).join('\n'));
    console.error('Run `npm run faces`.');
    process.exit(1);
  }
}
