// What moves on the map (life/README.md):
//   life/index.json   the sheets of each type and what a region sells, and beside it life/<type>/<id>.png
import path from 'node:path';
import { writeLife } from '../../life.ts';
import { OUT } from '../shared.ts';

export default async function life(): Promise<void> {
  await writeLife(path.join(OUT, 'life'));
}
