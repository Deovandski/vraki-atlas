// The country around every city view:
//   scenery.json      drafts/scenery.json, unchanged
import fs from 'node:fs';
import path from 'node:path';
import { DRAFTS, OUT } from '../shared.ts';

export default function scenery(): void {
  fs.copyFileSync(path.join(DRAFTS, 'scenery.json'), path.join(OUT, 'scenery.json'));
}
