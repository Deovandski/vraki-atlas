// The waters, the land, the economic regions and where everything lives, for the layers that show them (src/atlas/regions.ts):
//   map-regions.json   the names, and the zones each region is made of. No borders: those are the zones'
// Only what a reader may see: how a region was drawn, and what was asked and answered about it, stay out.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { Regions } from '../../../src/atlas/regions.ts';
import { regionsFor, type Sources } from '../../../src/shared-map/regions-data.ts';
import { OUT, asked, get, json, type Index } from '../shared.ts';

/** A file of the official map's repository, from the clone that was asked for or from GitHub, at the commit of the copy. */
export async function official(file: string): Promise<Buffer> {
  const { repo, commit } = json(path.join(OUT, 'index.json')) as Index,
    lore = asked('lore');
  if (lore) {
    // The copy may be older than the clone, so read it as it was then, and as it is where git doesn't have it.
    try {
      return execFileSync('git', ['-C', lore, 'show', `${commit}:${file}`], { maxBuffer: 1 << 27 });
    } catch {
      return fs.readFileSync(path.join(lore, file));
    }
  }
  const url = `https://raw.githubusercontent.com/${repo}/${commit}/${file.split('/').map(encodeURIComponent).join('/')}`,
    res = await get(url);
  if (!res.ok) throw new Error(`${file}: ${res.status} ${res.statusText}`);
  return Buffer.from(await res.arrayBuffer());
}

export default async function regions(): Promise<void> {
  const water = path.join(OUT, 'water-regions.json');
  if (!fs.existsSync(water)) fs.writeFileSync(water, await official('content/water-regions.json'));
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
