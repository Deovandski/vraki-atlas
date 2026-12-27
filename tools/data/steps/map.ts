// What the map needs on another website (src/shared-map/), in two files. Only what is official: the novels' year and
// nothing after it, and nothing that waits for Deovandski. So it has no drafts, no notes and no backers.
//   map.json          the places, circles, roads, zones and factions, where the pictures of the towns lie, their gates
//                     and districts, and the travel rules that the map draws
//   map-danger.json   how dangerous each zone, city and road circle is, for the layer that shows it
// It comes after danger.ts and drafts.ts, and reads what they wrote.
import fs from 'node:fs';
import path from 'node:path';
import type { World } from '../../../src/scripts/atlas/app.ts';
import type { Data } from '../../../src/scripts/atlas/draw-danger.ts';
import type { Drafts } from '../../../src/scripts/atlas/start.ts';
import type { Travel } from '../../../src/atlas/travel.ts';
import { dangerFor, factionsOf, mapOf, type Area } from '../../../src/shared-map/data.ts';
import { OUT, json, type Index } from '../shared.ts';

export default function map(): void {
  const read = <T>(file: string): T => {
    const it = json(path.join(OUT, file)) as T | undefined;
    if (!it) throw new Error(`public/data/${file} has to be there before the shared map's data.`);
    return it;
  };
  const write = (file: string, it: unknown): void => fs.writeFileSync(path.join(OUT, file), JSON.stringify(it));
  const world = read<World & { factions?: Area[] }>('world-map.json'),
    { factions, left } = factionsOf(world.factions ?? []);
  write(
    'map.json',
    mapOf({
      official: read<Index>('index.json'),
      world,
      travel: read<Travel>('travel.json'),
      drafts: read<Drafts>('drafts.json'),
      factions,
    }),
  );
  write('map-danger.json', dangerFor(read<Data>('danger.json')));
  console.log(
    `public/data/map.json: ${factions.factions.length} factions of the official map on ${factions.holds.length} grounds${left.length ? `. Not drawn there yet: ${left.join(', ')}` : ''}.`,
  );
}
