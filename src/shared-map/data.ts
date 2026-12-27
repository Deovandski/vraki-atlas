// The part of the data that a map on another website gets (tools/data/steps/map.ts writes it). No page in here, so it can
// be tested. What the editor knows and this leaves out: the factions of every other year, drafts, notes, backers, and
// whatever still waits for Deovandski.
import { isDistrict } from '../atlas/districts.ts';
import { NOW, type Base, type Faction, type Hold } from '../atlas/factions.ts';
import { keyOf, type Item, type Layout } from '../atlas/model.ts';
import type { Travel } from '../atlas/travel.ts';
import type { Official, World } from '../scripts/atlas/app.ts';
import type { Data } from '../scripts/atlas/draw-danger.ts';
import type { Drafts, Loaded } from '../scripts/atlas/start.ts';

/** Goes up when a website that has an older copy of the script couldn't read the files any more. */
export const FORMAT = 1;

/** A faction in HusbandOutWorld's content/world-map.json: the ground it holds in 1039 A.G., the novels' year. */
export interface Area {
  id: string;
  name: string;
  color: string;
  where?: string;
  gone?: boolean;
  areas: {
    id: string;
    zones?: string[];
    reach?: string[];
    town?: string;
    village?: string;
    /** How far around the village. */
    r?: number;
    opacity?: number;
    hatched?: boolean;
  }[];
}
const STRONG = 2,
  PRESENT = 1;

/** The official map's factions as the editor keeps them, in one year. What one held once is marked so. `villages` is how
 *  far the ground around a village reaches, for the few that are a faction's. */
export function factionsOf(all: Area[]): {
  factions: NonNullable<Drafts['factions']>;
  villages: Record<string, { r: number }>;
} {
  const factions: Faction[] = [],
    holds: Hold[] = [],
    villages: Record<string, { r: number }> = {};
  for (const f of all) {
    const on = new Map<string, number>(),
      once = new Set<string>();
    for (const a of f.areas) {
      const gone = f.gone || a.hatched,
        level = gone || (a.opacity ?? 1) < 0.5 ? PRESENT : STRONG,
        spot = a.town ?? a.village;
      if (a.village) villages[a.village] = { r: a.r ?? 50 };
      for (const [grounds, strong] of [
        [a.zones ?? [], level],
        [a.reach ?? [], PRESENT],
        [spot ? [`place:${spot}`] : [], level],
      ] as const)
        for (const ground of grounds) {
          // Ground that is held in one line and was held in another is held.
          if (!gone) once.delete(ground);
          else if (!on.has(ground)) once.add(ground);
          on.set(ground, Math.max(strong, on.get(ground) ?? 0));
        }
    }
    factions.push({ id: f.id, name: f.name, color: f.color, new: false, ruling: 'approved', about: f.where ?? '' });
    for (const [ground, level] of on)
      holds.push({
        id: `${f.id}@${ground}`,
        faction: f.id,
        ground,
        years: [[NOW, level]],
        written: [[NOW, NOW]],
        ruled: [],
        ...(once.has(ground) ? { once: true } : {}),
      });
  }
  return { factions: { factions, holds, events: [], bases: [] as Base[], world: [] }, villages };
}

/** A layout without its streets and houses: where it lies on the map, who lives there, its gates, and the districts
 *  that Deovandski named or approved. */
export function slim(layout: Layout): Layout {
  const { id, name, frame, people, gates, districts } = layout as Layout & Record<string, unknown>,
    named = ((districts as Item[] | undefined) ?? []).filter(
      (d) => isDistrict(keyOf(`layout:${id}/districts`, d.id), d) && d.basis !== 'proposed',
    );
  return {
    id,
    name,
    frame,
    ...(people ? { people } : {}),
    ...(gates ? { gates } : {}),
    ...(named.length ? { districts: named } : {}),
  } as unknown as Layout;
}

export type MapData = Loaded & { format: number };
export function mapOf(from: {
  official: Official;
  world: World;
  travel: Travel;
  drafts: Drafts;
  factions: NonNullable<Drafts['factions']>;
  villages?: Record<string, { r: number }>;
}): MapData {
  const { official, world, travel, drafts, factions, villages } = from,
    { places, unnamed, circles, routes, lanes, looks, small_roads, danger, scale, size } = world,
    { repo, commit } = official,
    { plain } = world.pictures;
  const { fares, private_only, winga_mail } = travel as Travel & { winga_mail?: unknown };
  // Only the drawn pictures, and those that go over them.
  const kinds = drafts.kinds.filter((k) => k.id === 'pixel' || k.over === 'pixel');
  return {
    format: FORMAT,
    official: { repo, commit, pictures: { [plain]: official.pictures[plain] }, sketch: official.sketch },
    world: {
      places,
      unnamed,
      circles,
      routes,
      lanes,
      looks,
      small_roads,
      danger: {
        places: Object.fromEntries(
          Object.entries({ ...danger?.places, ...villages }).map(([id, { r }]) => [id, { r }]),
        ),
      },
      scale,
      pictures: { plain },
      size,
    },
    travel: { fares, private_only, winga_mail } as Travel,
    drafts: {
      zones: drafts.zones,
      layouts: drafts.layouts.map(slim),
      details: Object.fromEntries(Object.entries(drafts.details).filter(([id]) => kinds.some((k) => k.id === id))),
      kinds,
      whole: {},
      factions,
    },
  };
}

/** The levels of the novels' year: no odds, no encounters, and nothing about how other years are worked out. */
export function dangerFor({ danger, ground }: Data): Data {
  return {
    danger: {
      format: danger.format,
      status: danger.status,
      types: danger.types.map(({ id, name, levels, changes, since }) => ({
        id,
        name,
        levels,
        changes,
        since,
        says: '',
        basis: 'written',
        source: '',
      })),
      brings: [],
      set: [],
    },
    encounters: {} as Data['encounters'],
    ground: {
      spots: Object.fromEntries(
        Object.entries(ground.spots).map(([id, { zone, towns, bandits, nature, hash }]) => [
          id,
          { zone, table: '', lands: [], towns, bandits, nature, hash, on: {}, ends: {}, roads: [] },
        ]),
      ),
      towns: ground.towns,
      lands: {},
      lives: {},
      differ: [],
    },
  };
}
