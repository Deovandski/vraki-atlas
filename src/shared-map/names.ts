// The names on the map in another language. A page gives them by key (`names` in options.ts), and whatever it leaves out
// stays English. `npm run build` writes every one of them, with its English, to map/words.json, so a website sees what
// there is to translate. No page in here, so it can be tested.
import type { Regions } from '../atlas/regions.ts';
import type { MapData } from './data.ts';
import type { Data } from '../scripts/atlas/draw-danger.ts';

/** 'places/forway': 'フォーウェイ' */
export type Names = Record<string, string>;
type Named = { id?: unknown; name?: unknown };

/** Every named thing of the map with its key. The keys are the Atlas's own, with one list for the districts and one for
 *  the gates of all towns. */
function* named({ world, drafts }: MapData): Generator<[string, Named]> {
  for (const p of world.places) yield [`places/${p.id}`, p];
  for (const z of drafts.zones.zones) yield [`zones/${z.id}`, z];
  for (const f of drafts.factions?.factions ?? []) yield [`factions/${f.id}`, f];
  for (const l of drafts.layouts as unknown as (Named & { districts?: Named[]; gates?: Named[] })[]) {
    yield [`places/${l.id}`, l];
    for (const d of l.districts ?? []) yield [`districts/${d.id}`, d];
    for (const g of l.gates ?? []) yield [`gates/${l.id}/${g.id}`, g];
  }
}
function* regional(all: Regions): Generator<[string, Named]> {
  for (const list of ['water', 'economy', 'lands', 'areas', 'creatures'] as const)
    for (const it of all[list]) yield [`${list}/${it.id}`, it];
}
/** What a page calls a word of the data that has no thing of its own: a level, or a kind of creature. */
export const kindKey = (words: string): string => `kinds/${words.toLowerCase().replace(/[^a-z]+/g, '-')}`;

function put(all: Iterable<[string, Named]>, names: Names): void {
  for (const [key, it] of all) if (names[key]) it.name = names[key];
}
/** The same map with these names. The one that was loaded stays as it is, because two maps on a page share it. */
export function renamed(data: MapData, names: Names = {}): MapData {
  if (!Object.keys(names).length) return data;
  const own = structuredClone(data);
  put(named(own), names);
  return own;
}
export function renamedRegions(all: Regions, names: Names = {}): Regions {
  if (!Object.keys(names).length) return all;
  const own = structuredClone(all);
  put(regional(own), names);
  for (const c of own.creatures) c.category = names[kindKey(c.category)] ?? c.category;
  for (const b of own.bands) b.name = names[kindKey(b.name)] ?? b.name;
  return own;
}

/** Every name there is, in English. */
export function allNames(data: MapData, all: Regions, danger: Data): Names {
  const out: Names = {};
  for (const [key, it] of [...named(data), ...regional(all)]) if (it.name) out[key] ??= String(it.name);
  for (const words of [
    ...all.creatures.map((c) => c.category),
    ...all.bands.map((b) => b.name),
    ...danger.danger.types.flatMap((t) => t.levels),
  ])
    out[kindKey(words)] = words;
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : 1)));
}
