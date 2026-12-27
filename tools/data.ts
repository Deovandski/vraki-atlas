// Gathers what the editor opens into public/data/ (never committed). `npm run build` and `npm run dev` run it first.
//
//   node tools/data.ts                             the map's pictures from HusbandOutWorld's newest commit, from GitHub
//   node tools/data.ts --lore ../husbandoutworld   from a clone on this computer, as it is right now
//   node tools/data.ts --game ../The-Lenders-of-Vraki   the same for the game's backers
//   node tools/data.ts --force                     copy the pictures again even if that commit was copied already
//
// First the official map in world/ (tools/data/official.ts), then every file in tools/data/steps/, A to Z: one for each kind of
// data. The top of each says what it writes. A new kind is a new file there, found by itself, that exports one default
// function; nothing here changes, so two pull requests that each add one don't meet. A step that needs another one
// imports it.
import fs from 'node:fs';
import { copyOfficial } from './data/official.ts';

await copyOfficial();
const steps = new URL('./data/steps/', import.meta.url);
for (const file of fs.readdirSync(steps).sort()) {
  const step = (await import(new URL(file, steps).href)) as { default: () => unknown };
  await step.default();
}
