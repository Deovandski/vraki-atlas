// The sprites of what moves on the map (life/README.md): draws them, and puts them where the website and the games find them.
//
//   npm run life                   writes life/pixel/<id>.png and life/pixel/sheets.json
//   npm run life -- --check        CI: they are what the drawings in src/atlas/pixel/creatures.ts give
//   npm run life -- --look out.png also one big picture of every frame, to look at
//
// A sheet made by hand goes in life/by-hand/<type>/<id>.png and takes the drawn one's place there. It has the same frames
// beside each other, at the drawn one's size or a whole number of times larger.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp, { type Sharp } from 'sharp';
import { creatures, type Sheet } from '../src/atlas/pixel/creatures.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  DIR = path.join(ROOT, 'life'),
  OWN = path.join(DIR, 'pixel'),
  HAND = path.join(DIR, 'by-hand');
export interface SheetFile {
  file: string;
  w: number;
  h: number;
  frames: number;
}

function rgba({ w, h, frames, px }: Sheet): { data: Buffer; width: number; height: number } {
  const data = Buffer.alloc(w * frames * h * 4);
  px.forEach((c, i) => {
    if (c) data.writeUInt32BE(((c << 8) | 255) >>> 0, i * 4);
  });
  return { data, width: w * frames, height: h };
}
const picture = (s: Sheet): Sharp => {
  const { data, width, height } = rgba(s);
  return sharp(data, { raw: { width, height, channels: 4 } });
};
/** One sheet a line. */
const list = (all: Sheet[]): string =>
  `{\n "_about": "The sheets in this folder, drawn by code (npm run life): the size of one frame, and how many there are beside each other.",\n "sheets": {\n${all.map(({ id, w, h, frames }) => `  ${JSON.stringify(id)}: ${JSON.stringify({ w, h, frames })}`).join(',\n')}\n }\n}\n`;

/** For the website: the drawn sheets, those made by hand over them, and what each region sells. */
export async function writeLife(out: string): Promise<void> {
  const types: Record<string, Record<string, SheetFile>> = {},
    all = creatures();
  fs.rmSync(out, { recursive: true, force: true });
  const put = (type: string, id: string, from: string, size: Omit<SheetFile, 'file'>) => {
    fs.mkdirSync(path.join(out, type), { recursive: true });
    fs.copyFileSync(from, path.join(out, type, `${id}.png`));
    (types[type] ??= {})[id] = { file: `life/${type}/${id}.png`, ...size };
  };
  for (const { id, w, h, frames } of all) put('pixel', id, path.join(OWN, `${id}.png`), { w, h, frames });
  for (const type of fs.existsSync(HAND)
    ? fs
        .readdirSync(HAND, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name)
    : [])
    for (const f of fs.readdirSync(path.join(HAND, type)).filter((name) => name.endsWith('.png'))) {
      const id = path.parse(f).name,
        own = all.find((s) => s.id === id),
        file = path.join(HAND, type, f);
      if (!own)
        throw new Error(
          `life/by-hand/${type}/${f}: there is no sheet "${id}". The sheets are ${all.map((s) => s.id).join(', ')}.`,
        );
      const { width = 0, height = 0 } = await sharp(file).metadata(),
        by = height / own.h;
      if (!Number.isInteger(by) || width !== own.w * own.frames * by)
        throw new Error(
          `life/by-hand/${type}/${f} is ${width} x ${height}. It has to be ${own.w * own.frames} x ${own.h}, or a whole number of times that.`,
        );
      put(type, id, file, { w: own.w * by, h: height, frames: own.frames });
    }
  const { goods } = JSON.parse(fs.readFileSync(path.join(ROOT, 'trade', 'trade.json'), 'utf8')) as {
    goods: { id: string; name: string; holders: string[] }[];
  };
  fs.writeFileSync(
    path.join(out, 'index.json'),
    JSON.stringify({ types, goods: goods.map(({ id, name, holders }) => ({ id, name, holders })) }),
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2),
    all = creatures(),
    index = path.join(OWN, 'sheets.json');
  if (args.includes('--check')) {
    const wrong = [];
    for (const s of all) {
      const file = path.join(OWN, `${s.id}.png`),
        drawn = rgba(s);
      const { data, info } = fs.existsSync(file)
        ? await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
        : { data: Buffer.alloc(0), info: { width: 0 } };
      if (info.width !== drawn.width || !data.equals(drawn.data)) wrong.push(`${s.id}.png`);
    }
    if (!fs.existsSync(index) || fs.readFileSync(index, 'utf8') !== list(all)) wrong.push('sheets.json');
    if (wrong.length) {
      console.error(`life/pixel/ is out of date (${wrong.join(', ')}). Run \`npm run life\` and commit it.`);
      process.exit(1);
    }
    console.log('life/pixel/ is what the drawings give.');
  } else {
    fs.mkdirSync(OWN, { recursive: true });
    for (const s of all)
      await picture(s)
        .png({ compressionLevel: 9, adaptiveFiltering: false })
        .toFile(path.join(OWN, `${s.id}.png`));
    fs.writeFileSync(index, list(all));
    console.log(`life/pixel/: ${all.length} sheets written.`);
  }
  const look = args.indexOf('--look');
  if (look >= 0) {
    const K = 3,
      rows: { input: Buffer; left: number; top: number }[] = [];
    let top = 8,
      wide = 0;
    for (const s of all) {
      rows.push({
        input: await sharp(await picture(s).png().toBuffer())
          .resize(s.w * s.frames * K, s.h * K, { kernel: 'nearest' })
          .png()
          .toBuffer(),
        left: 8,
        top,
      });
      top += s.h * K + 8;
      wide = Math.max(wide, s.w * s.frames * K + 16);
    }
    await sharp({ create: { width: wide, height: top, channels: 4, background: '#8fae7a' } })
      .composite(rows)
      .png()
      .toFile(args[look + 1]);
  }
}
