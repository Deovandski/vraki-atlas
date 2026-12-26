// The people of each region (people/README.md), for the People page, copied as they are:
//   people/<region>.vppl, people/known.json
//   people/faces.vpfc, people/faces.json and people/faces/<id>.png: their faces (tools/faces.ts)
import fs from 'node:fs';
import path from 'node:path';
import { writeFaces } from '../../faces.ts';
import { OUT, ROOT } from '../shared.ts';

export default function people(): void {
  const from = path.join(ROOT, 'people'),
    to = path.join(OUT, 'people'),
    made = fs.readdirSync(path.join(from, 'made')).filter((f) => f.endsWith('.vppl.gz'));
  fs.mkdirSync(to, { recursive: true });
  // Without ".gz" in the name, no server unpacks them on the way.
  for (const f of made) fs.copyFileSync(path.join(from, 'made', f), path.join(to, f.replace('.gz', '')));
  fs.copyFileSync(path.join(from, 'known.json'), path.join(to, 'known.json'));
  writeFaces(to);
}
