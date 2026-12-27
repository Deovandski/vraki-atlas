// The two widgets of HusbandOutWorld that stand on the map: its Time Keeper and Today's Bahyum-meter (which its files
// still call the castle mood). They are its own files, unchanged, so a change there shows here after the next build:
//   widgets/js/, widgets/css/, widgets/fonts/   the scripts, the styles and the letterings, from its repository
//   widgets/<name>.html                         the finished widget, from its website, with the pictures beside it
// Without them the build goes on, and the map shows none.
import fs from 'node:fs';
import path from 'node:path';
import { OUT, ROOT, asked, get, json, type Index } from '../shared.ts';

const SITE = 'https://www.husbandoutworld.com';
const NAMES = ['castle-mood', 'time-keeper'];

export default async function widgets(): Promise<void> {
  const out = path.join(OUT, 'widgets'),
    lore = asked('lore'),
    { repo, commit } = (json(path.join(OUT, 'index.json')) as Index).lore,
    { base } = json(path.join(ROOT, 'site.config.json')) as { base: string };
  const fetched = async (url: string): Promise<Buffer> => {
    const res = await get(url);
    if (!res.ok) throw new Error(`${url}: ${res.status} ${res.statusText}`);
    return Buffer.from(await res.arrayBuffer());
  };
  const source = async (file: string): Promise<Buffer> =>
    lore
      ? fs.readFileSync(path.join(lore, 'site', file))
      : fetched(`https://raw.githubusercontent.com/${repo}/${commit}/site/${file}`);
  const files = new Map<string, Buffer>();
  try {
    for (const name of NAMES) {
      const css = await source(`css/${name}.css`);
      files.set(`css/${name}.css`, css);
      files.set(`js/${name}.js`, await source(`js/${name}.js`));
      for (const [, font] of css.toString('utf8').matchAll(/url\("\.\.\/(fonts\/[\w./-]+)"\)/g))
        files.set(font, await source(font));
      let html = (await fetched(`${SITE}/data/${name}.html`)).toString('utf8');
      // The pictures come along too, so the map asks no other site for anything.
      for (const [url] of new Set(html.match(/https:\/\/www\.husbandoutworld\.com\/media\/[\w.-]+/g)).entries()) {
        const file = path.basename(url);
        files.set(file, await fetched(url));
        html = html.replaceAll(url, `${base}/data/widgets/${file}`);
      }
      files.set(`${name}.html`, Buffer.from(html));
    }
  } catch (error) {
    console.warn(
      `::warning::The Time Keeper and the Bahyum-meter could not be copied (${error instanceof Error ? error.message : error}).`,
    );
    return;
  }
  for (const [file, bytes] of files) {
    fs.mkdirSync(path.dirname(path.join(out, file)), { recursive: true });
    fs.writeFileSync(path.join(out, file), bytes);
  }
  console.log(`The Time Keeper and Today's Bahyum-meter, ${files.size} files.`);
}
