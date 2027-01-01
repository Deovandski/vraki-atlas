// How high the ground is and how deep the water (elevation/README.md):
//   elevation.json    elevation/made/elevation.json, without the spaces
import fs from 'node:fs';
import path from 'node:path';
import { OUT, ROOT, json } from '../shared.ts';

export default function elevation(): void {
  fs.writeFileSync(
    path.join(OUT, 'elevation.json'),
    JSON.stringify(json(path.join(ROOT, 'elevation', 'made', 'elevation.json'))),
  );
}
