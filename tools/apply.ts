// Makes a file saved in Vraki Atlas official: writes its changes into the clones on this computer.
//
//   node tools/apply.ts vraki-atlas-2026-12-24-1530.json           show what it would do
//   node tools/apply.ts vraki-atlas-2026-12-24-1530.json --write   do it
//   … --game ../The-Lenders-of-Vraki                              also needed when a backer changed
//
// Places, unnamed villages and road circles go into world/world-map.json, zones into world/zones.json, and heights into
// elevation/changes.json. Layouts, factions and the names waiting for a spot are still drafts, so they go into drafts/. The
// backers go into data/backers.json of The-Lenders-of-Vraki. It changes files only: look at the diff (changed layouts have
// their pictures in views/ drawn again too, and a changed map its list of paths), follow what it asks for, and open a pull
// request. The reading and writing is src/atlas/apply.ts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyFile, type Files } from '../src/atlas/apply.ts';
import { checkFile } from '../src/atlas/model.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2),
  write = args.includes('--write'),
  gameAt = args.indexOf('--game');
const game = gameAt >= 0 ? args[gameAt + 1] : undefined;
const from = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--game');
if (!from) {
  console.error('usage: node tools/apply.ts <saved file> [--game <The-Lenders-of-Vraki clone>] [--write]');
  process.exit(2);
}
/** "atlas:world/…" is in this repository and "game:data/…" in the game's clone, and never outside them. */
const roots: Record<string, string | undefined> = { game, atlas: ROOT };
const real = (file: string): string => {
  const cut = file.indexOf(':'),
    root = path.resolve(roots[file.slice(0, cut)]!),
    full = path.resolve(root, file.slice(cut + 1));
  if (!full.startsWith(root + path.sep)) throw new Error(`${file} is outside the repository.`);
  return full;
};
const files: Files = {
  read: (file) =>
    roots[file.slice(0, file.indexOf(':'))] && fs.existsSync(real(file))
      ? fs.readFileSync(real(file), 'utf8')
      : undefined,
  write: (file, text) => {
    console.log(`${write ? 'wrote' : 'would write'} ${file}${text === null ? ' (deleted)' : ''}`);
    if (!write) return;
    if (text === null) fs.rmSync(real(file));
    else fs.writeFileSync(real(file), text);
  },
};
const saved: unknown = JSON.parse(fs.readFileSync(from, 'utf8'));
checkFile(saved);
const { done, asks, notes } = applyFile(saved, files);
const list = (title: string, rows: string[]) => {
  if (rows.length) console.log(`\n${title}\n${rows.map((r) => `  - ${r}`).join('\n')}`);
};
list(`${done.length} changes, made on the official map of ${saved.base.slice(0, 7)}:`, done);
list('Still to do by hand:', asks);
list('Notes from Deovandski:', notes);
if (write && done.some((d) => d.includes('layout'))) {
  const { views } = await import('./views.ts');
  console.log(`\nviews/: ${(await views()).length} files drawn again. Look at the pictures in the diff.`);
}
// The heights on the map are worked out from the rules and these changes.
if (write && done.some((d) => d.includes('elevation/'))) {
  const { execFileSync } = await import('node:child_process');
  // The wind goes around these mountains.
  for (const tool of ['elevation.ts', 'weather.ts'])
    execFileSync(process.execPath, [path.join(ROOT, 'tools', tool)], { stdio: 'inherit' });
}
// The boats keep to the water of the cities' pictures, so a changed layout can change their ways.
if (write && done.some((d) => d.includes('layout') || /^\w+ (places|unnamed|circles|zones)\//.test(d))) {
  const { makePaths, problems } = await import('./world.ts');
  if (makePaths()) console.log('\nworld/paths.json: made again, because the map changed.');
  list('The files in world/ no longer fit together:', problems());
}
