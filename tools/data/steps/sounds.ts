// The sound library for other websites and games (sounds/README.md). No page of the Atlas opens it.
//   sounds/sounds.json, voices.json, ground.json, water.json   as they are
//   sounds/made/heard.json                                     what each place sounds like
//   sounds/files/                                              the sounds themselves
import fs from 'node:fs';
import path from 'node:path';
import { OUT, ROOT } from '../shared.ts';

export default function sounds(): void {
  const from = path.join(ROOT, 'sounds'),
    out = path.join(OUT, 'sounds');
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(from, out, { recursive: true, filter: (f) => !f.endsWith('.md') });
  console.log(`public/data/sounds/: ${fs.readdirSync(path.join(from, 'files'), { recursive: true }).length} files.`);
}
