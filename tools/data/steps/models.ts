// The 3D models for the Models page and for their layer on the map:
//   models/<id>.glb, <id>.light.glb, <id>.png   the files of models/made/ as they are
//   models/where.json                           what there is, and where each one is used (src/models/where.ts)
//   models/solid.json                           what one bumps into, of each model
import fs from 'node:fs';
import path from 'node:path';
import type { Houses, Place, Shape, Solid } from '../../../src/models/model.ts';
import { uses, type Lit, type Living, type Walking } from '../../../src/models/where.ts';
import { OUT, ROOT, json } from '../shared.ts';

const DIR = path.join(ROOT, 'models');
export default function models(): void {
  const out = path.join(OUT, 'models'),
    made = path.join(DIR, 'made'),
    names = (folder: string): string[] => fs.readdirSync(folder).filter((f) => f.endsWith('.json'));
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(made))
    if (/\.(glb|png)$/.test(f)) fs.copyFileSync(path.join(made, f), path.join(out, f));
  const { models } = json(path.join(made, 'index.json')) as {
      models: { id: string; name: string; solid: Solid[] }[];
    },
    where = uses(
      names(path.join(DIR, 'places')).map((f) => json(path.join(DIR, 'places', f)) as Place),
      json(path.join(made, 'street-lamps.json')) as Lit,
      json(path.join(DIR, 'houses.json')) as Houses,
      json(path.join(made, 'folk.json')) as Living,
      names(path.join(ROOT, 'drafts', 'layouts')).map((f) => path.basename(f, '.json')),
      json(path.join(made, 'roster.json')) as Walking,
    );
  fs.writeFileSync(
    path.join(out, 'where.json'),
    JSON.stringify({
      models: models.map(({ id, name }) => ({
        id,
        name,
        what: (json(path.join(DIR, 'shapes', `${id}.json`)) as Shape).what,
      })),
      uses: where,
    }),
  );
  fs.writeFileSync(
    path.join(out, 'solid.json'),
    JSON.stringify(Object.fromEntries(models.map((m) => [m.id, m.solid]))),
  );
  console.log(`public/data/models/: ${models.length} models, used in ${where.length} lists.`);
}
