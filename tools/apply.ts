// Makes a file saved in Vraki Atlas official: writes its changes into the clones on this computer.
//
//   node tools/apply.ts vraki-atlas-2026-12-24-1530.json --lore ../husbandoutworld           show what it would do
//   node tools/apply.ts vraki-atlas-2026-12-24-1530.json --lore ../husbandoutworld --write   do it
//   … --game ../The-Lenders-of-Vraki                                                       also needed when a backer changed
//
// Places, unnamed villages and road circles go into HusbandOutWorld's content/world-map.json. Zones go into its
// content/zones.json. Layouts, factions and the names waiting for a spot are still drafts, so they go into
// drafts/ here. The backers go into data/backers.json of The-Lenders-of-Vraki. It changes files only: look at both diffs,
// (changed layouts have their pictures in views/ drawn again too), follow what it asks for, and open a pull request in each repository. The reading and writing is src/atlas/apply.ts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyFile, type Files } from '../src/atlas/apply.ts';
import { checkFile } from '../src/atlas/model.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2),
  loreAt = args.indexOf('--lore'),
  write = args.includes('--write'),
  gameAt = args.indexOf('--game');
const lore = loreAt >= 0 ? args[loreAt + 1] : undefined;
const game = gameAt >= 0 ? args[gameAt + 1] : undefined;
const from = args.find((a, i) => !a.startsWith('--') && !['--lore', '--game'].includes(args[i - 1]));
if (!from || !lore) {
  console.error(
    'usage: node tools/apply.ts <saved file> --lore <HusbandOutWorld clone> [--game <The-Lenders-of-Vraki clone>] [--write]',
  );
  process.exit(2);
}
/** "lore:content/…" is in the HusbandOutWorld clone, "game:data/…" in the game's, "atlas:drafts/…" in this one, and never outside them. */
const roots: Record<string, string | undefined> = { lore, game, atlas: ROOT };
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
list(`${done.length} changes, made on HusbandOutWorld ${saved.base.slice(0, 7)}:`, done);
list('Still to do by hand:', asks);
list('Notes from Deovandski:', notes);
if (write && done.some((d) => d.includes('layout'))) {
  const { views } = await import('./views.ts');
  console.log(`\nviews/: ${(await views()).length} files drawn again. Look at the pictures in the diff.`);
}
