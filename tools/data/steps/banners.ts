// The banners and the city names of the illustrators' map, on a see-through picture: the dots where their map with names
// and their map without differ. Only for the map on other websites, whose light novel pages show them; the Atlas itself
// doesn't (.claude/rules/detailed-view.md).
//   pictures/world-map-banners.webp
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { OUT, asked, get, json, type Index } from '../shared.ts';

/** Two dots differ when one of their colours is further apart than this. */
const APART = 14;

/** A picture of HusbandOutWorld, from the clone that was asked for or from GitHub, at the commit of the other pictures. */
async function picture(file: string): Promise<Buffer> {
  const { repo, commit } = (json(path.join(OUT, 'index.json')) as Index).lore,
    lore = asked('lore');
  if (lore) return fs.readFileSync(path.join(lore, file));
  const url = `https://raw.githubusercontent.com/${repo}/${commit}/${file.split('/').map(encodeURIComponent).join('/')}`,
    res = await get(url);
  if (!res.ok) throw new Error(`${file}: ${res.status} ${res.statusText}`);
  return Buffer.from(await res.arrayBuffer());
}

export default async function banners(): Promise<void> {
  const file = path.join(OUT, 'pictures', 'world-map-banners.webp');
  if (fs.existsSync(file)) return; // the pictures go as a whole when there is a new one
  const { pictures } = json(path.join(OUT, 'world-map.json')) as { pictures: { plain: string; names?: string } };
  if (!pictures.names) return;
  const [named, plain] = await Promise.all([picture(pictures.names), picture(pictures.plain)]),
    { width, height } = await sharp(plain).metadata(),
    dots = (it: Buffer) => sharp(it).resize(width, height, { fit: 'fill' }).removeAlpha().raw().toBuffer(),
    [a, b] = await Promise.all([dots(named), dots(plain)]),
    differ = Buffer.alloc(width * height);
  for (let i = 0; i < differ.length; i++)
    for (let c = 0; c < 3; c++) if (Math.abs(a[i * 3 + c] - b[i * 3 + c]) > APART) differ[i] = 255;
  const one = { raw: { width, height, channels: 1 as const } },
    // Lone dots go, and what is left grows by one, so that no letter has a hole.
    clean = await sharp(differ, one).median(3).toColourspace('b-w').raw().toBuffer(),
    wide = await sharp(clean, one).dilate(1).toColourspace('b-w').raw().toBuffer(),
    soft = await sharp(wide, one).blur(0.6).toColourspace('b-w').raw().toBuffer();
  await sharp(a, { raw: { width, height, channels: 3 } })
    .joinChannel(soft, one)
    .webp({ quality: 88, alphaQuality: 90 })
    .toFile(file);
  console.log(`public/data/pictures/world-map-banners.webp: ${(fs.statSync(file).size / 1024).toFixed(0)} KB.`);
}
