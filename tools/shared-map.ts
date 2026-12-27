// The Atlas's map as files that any other website can use (src/shared-map/vraki-map.ts says how), after `astro build`:
//   dist/map/vraki-map.js   the one script a page loads; whatever a layer needs comes when it is first shown
//   dist/map/*.js           those parts, named after what is in them, so a new build never mixes with an old copy
//   dist/map/example.html   two maps on one page that isn't the Atlas's
//   dist/map/index.json     every file a website copies, map/ and data/ side by side, in groups by what needs it
//
//   node tools/shared-map.ts
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'vite';
import { FORMAT } from '../src/shared-map/data.ts';
import { ROOT, json, type Index } from './data/shared.ts';

const DIST = path.join(ROOT, 'dist'),
  OUT = path.join(DIST, 'map'),
  FROM = path.join(ROOT, 'src', 'shared-map');
if (!fs.existsSync(path.join(DIST, 'data', 'map.json')))
  throw new Error('dist/data/map.json is missing: run `npm run build`, which makes the site first.');

/** Parts that only the editor opens: a layout with its pixel picture, and HusbandOutWorld's own widgets. */
const LEFT_OUT = /\/(pixel-art|widgets)\.ts$/;
await build({
  configFile: false,
  root: ROOT,
  publicDir: false,
  logLevel: 'warn',
  plugins: [
    {
      name: 'without-the-editor',
      enforce: 'pre',
      load: (id) => (LEFT_OUT.test(id) ? 'export {}' : undefined),
    },
  ],
  build: {
    outDir: OUT,
    emptyOutDir: true,
    target: 'es2022',
    lib: { entry: path.join(FROM, 'vraki-map.ts'), formats: ['es'], fileName: () => 'vraki-map.js' },
    rolldownOptions: { output: { entryFileNames: 'vraki-map.js', chunkFileNames: 'parts/[name]-[hash].js' } },
  },
});
fs.copyFileSync(path.join(FROM, 'example.html'), path.join(OUT, 'example.html'));

const { repo, commit, pictures } = json(path.join(DIST, 'data', 'index.json')) as Index;
const under = (dir: string): string[] =>
  (fs.readdirSync(path.join(DIST, dir), { recursive: true }) as string[])
    .map((f) => `${dir}/${f.replaceAll(path.sep, '/')}`)
    .filter((f) => fs.statSync(path.join(DIST, f)).isFile())
    .sort();
const plain = (json(path.join(DIST, 'data', 'map.json')) as { world: { pictures: { plain: string } } }).world.pictures
  .plain;
const pixel = under('data/details/pixel'),
  dressed = /-(spring|fall|winter|snow|turn)(-small)?\.webp$/;
const files: Record<string, string[]> = {
  // The map, its pins, roads and zones, and the factions.
  map: [...under('map'), 'data/map.json', `data/${pictures[plain].file}`],
  danger: ['data/map-danger.json'],
  towns: pixel.filter((f) => !dressed.test(f)),
  'towns-by-season': pixel.filter((f) => dressed.test(f)),
  // Any layer that moves, or that goes by the date.
  clock: ['data/life/index.json', 'data/paths.json'],
  seasons: under('data/seasons'),
  life: [...under('data/life'), ...under('data/details/ground')].filter((f) => f !== 'data/life/index.json'),
};
const size = (all: string[]): number => all.reduce((n, f) => n + fs.statSync(path.join(DIST, f)).size, 0);
fs.writeFileSync(
  path.join(OUT, 'index.json'),
  `${JSON.stringify({ format: FORMAT, official: { repo, commit }, bytes: Object.fromEntries(Object.entries(files).map(([id, all]) => [id, size(all)])), files }, null, 1)}\n`,
);
console.log(
  `dist/map/: ${Object.entries(files)
    .map(([id, all]) => `${id} ${all.length} files, ${(size(all) / 1024).toFixed(0)} KB`)
    .join('; ')}.`,
);
