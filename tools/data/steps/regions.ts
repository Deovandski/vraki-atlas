// The waters, the land, the economic regions and where everything lives, for the layers that show them (src/atlas/regions.ts):
//   map-regions.json   the names, and the zones each region is made of. No borders: those are the zones'
// Only what a reader may see: how a region was drawn, and what was asked and answered about it, stay out.
import fs from 'node:fs';
import path from 'node:path';
import type { Regions } from '../../../src/atlas/regions.ts';
import { regionsFor, type Sources } from '../../../src/shared-map/regions-data.ts';
import { OUT, json } from '../shared.ts';

export default function regions(): void {
  const all: Regions = regionsFor(
    Object.fromEntries(
      (
        [
          ['world', 'world-map'],
          ['water', 'water-regions'],
          ['habitats', 'habitats'],
          ['zones', 'zones'],
        ] as const
      ).map(([id, file]) => [id, json(path.join(OUT, `${file}.json`))]),
    ) as unknown as Sources,
  );
  fs.writeFileSync(path.join(OUT, 'map-regions.json'), JSON.stringify(all));
  console.log(
    `public/data/map-regions.json: ${all.water.length} waters, ${all.lands.length} lands, ${all.economy.length} economic regions, ${all.creatures.length} creatures and plants.`,
  );
}
