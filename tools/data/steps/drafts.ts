// What isn't official yet, from drafts/ in this repository, in one file for the editor:
//   drafts.json       the official zones, every drafts/layouts/<id>.json, drafts/unplaced.json, drafts/factions.json,
//                     drafts/pixel.json (how the city views are drawn), drafts/sides.json (the second views), the
//                     bandits set by hand (danger/danger.json), the heights changed by hand (elevation/changes.json), the
//                     game's backers, and where the pictures went
import fs from 'node:fs';
import path from 'node:path';
import { DRAFTS, OUT, ROOT, json } from '../shared.ts';
import backers from './backers.ts';
import pictures, { kinds, layouts } from './details.ts';

export default async function drafts(): Promise<void> {
  const { zones } = json(path.join(OUT, 'zones.json')) as { zones: { id: string }[] };
  const { details, whole } = await pictures();
  const all = {
    zones: { zones },
    layouts,
    details,
    whole,
    kinds: kinds.map(({ id, name, over }) => ({ id, name, over })),
    unplaced: json(path.join(DRAFTS, 'unplaced.json')) ?? [],
    factions: json(path.join(DRAFTS, 'factions.json')) as { holds: { id: string; ground: string }[] },
    pixel: json(path.join(DRAFTS, 'pixel.json')),
    second: json(path.join(DRAFTS, 'sides.json')),
    bandits: (json(path.join(ROOT, 'danger', 'danger.json')) as { set: unknown[] }).set,
    elevation: json(path.join(ROOT, 'elevation', 'changes.json')),
    backers: await backers(),
  };
  const ids = new Set(zones.map((z) => z.id));
  const lost = all.factions.holds.filter((h) => !h.ground.startsWith('place:') && !ids.has(h.ground));
  if (lost.length)
    console.warn(
      `::warning::drafts/factions.json names zones that world/zones.json doesn't have: ${lost.map((h) => h.id).join(', ')}.`,
    );
  fs.writeFileSync(path.join(OUT, 'drafts.json'), JSON.stringify(all));
  console.log(
    `public/data/drafts.json: ${zones.length} zones, ${layouts.length} layouts, ${(all.unplaced as unknown[]).length} names waiting for a spot, ${all.backers.length} backers.`,
  );
}
