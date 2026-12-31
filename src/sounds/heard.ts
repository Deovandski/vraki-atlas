// What each place of Vraki sounds like, worked out from sounds/voices.json, ground.json and water.json, the official map
// (world/) and the layouts. tools/sounds.ts writes it to sounds/made/heard.json, for a game that runs nothing of the
// Atlas. No screen code, so tools/test-sounds.ts can check it.
import type { Layout } from '../atlas/model.ts';
import { waysOf } from '../atlas/town-roads.ts';
import { distance, inside } from '../world/zones.ts';
import type { Path, WorldFiles, Zone } from '../world/types.ts';
import { slug } from '../shared-map/regions-data.ts';
import { HOURS, plain, SEASONS, type Call, type Facts, type Ground, type Voice } from './library.ts';

/** From how many metres away a call reaches a village out of the land around it. */
export const INTO_A_VILLAGE = 150;
/** How much of a town's picture is water before one hears it there, when its layout has none. */
export const IN_SIGHT = 0.05;

/** What one hears of the creatures in a place: the calls as `<voice>/<call>`, by the hour. */
interface Hears {
  dawn: string[];
  day: string[];
  dusk: string[];
  night: string[];
  /** The voices that are there, but not many of them. */
  less: string[];
  /** The calls that aren't heard here all year, with the seasons in which they are. */
  seasons: Record<string, string[]>;
}
export interface Place extends Hears {
  id: string;
  /** The land around it. */
  zone: string;
  /** What its streets are made of, where the layout doesn't say it. */
  ground: string;
  water: string[];
}
export interface Heard {
  kingdoms: (Hears & { id: string; water: string[] })[];
  zones: (Hears & { id: string; ground: string; water: string[] })[];
  towns: Place[];
  paths: { id: string; ground: string[] }[];
}
interface Lives {
  id: string;
  voice: Voice;
  main: string[];
  also: string[];
}
type Found = { id: string; voice: Voice; call: Call; less: boolean };

const both = (a: string[] | undefined, b: string[] | undefined): string[] | undefined =>
  a && b ? a.filter((s) => b.includes(s)) : (a ?? b);
const LAND = (z: Zone): boolean => !['fresh', 'salt'].includes(z.kind);

/** What a road outside the towns is made of, by the zone it goes through. A main road is `roads_main` all the way. */
export const roadIn = (ground: Ground, zone: string): string =>
  ground.roads_in.find((r) => r.zones.includes(zone))?.material ?? ground.roads.material;

/** `seen` is how much of each town's picture (views/) is water, from 0 to 1. */
export function hearing(
  files: WorldFiles,
  paths: Path[],
  layouts: Record<string, Layout>,
  seen: Record<string, number>,
  facts: Facts,
): Heard {
  const { world, zones, waters, habitats, travel } = files,
    main = new Set(travel.fares.main_roads.flatMap(([a, b]) => [`${a}~${b}`, `${b}~${a}`])),
    areas = new Map(habitats.areas.map((a) => [a.id, a])),
    regions = new Map(waters.regions.map((r) => [r.id, r.zones])),
    wet = plain(facts.water.regions),
    lands = plain(facts.ground.lands),
    streets = plain(facts.ground.streets),
    byName = new Map(habitats.entries.map((e) => [e.name, e])),
    lives: Lives[] = [
      ...facts.voices.voices.map((voice) => {
        const { main = [], also = [] } = byName.get(voice.name) ?? {};
        return { id: slug(voice.name), voice, main, also };
      }),
      ...facts.voices.others.map((voice) => ({ id: voice.id, voice, main: voice.main, also: voice.also })),
    ].sort((a, b) => (a.id < b.id ? -1 : 1));

  // An area with a shape of its own (the coast, the edge of the desert) reaches into every zone that it covers a bit of.
  const zonesOf = new Map<string, string[]>();
  const covers = (id: string): string[] => {
    if (id.startsWith('water:')) return regions.get(id.slice(6)) ?? [];
    let found = zonesOf.get(id);
    if (!found) {
      const area = areas.get(id) as { zones?: string[]; shapes?: [number, number][][] } | undefined,
        shapes = area?.shapes;
      found = area?.zones ?? [];
      if (shapes)
        found = zones.zones
          .filter(LAND)
          .filter(
            (z) =>
              shapes.flat().some((p) => inside(...p, z.shapes)) || z.shapes.flat().some((p) => inside(...p, shapes)),
          )
          .map((z) => z.id);
      zonesOf.set(id, found);
    }
    return found;
  };
  /** The calls of whoever lives where `at` says yes. */
  const found = (at: (area: string) => boolean): Found[] =>
    lives.flatMap(({ id, voice, main, also }) => {
      const here = main.some(at);
      return here || also.some(at) ? voice.calls.map((call) => ({ id, voice, call, less: !here })) : [];
    });
  const sum = (calls: Found[]): Hears => {
    const out: Hears = { dawn: [], day: [], dusk: [], night: [], less: [], seasons: {} };
    for (const { id, voice, call, less } of calls) {
      const key = `${id}/${call.id}`,
        when = both(both(voice.seasons, call.seasons), less ? voice.also_in : undefined);
      for (const hour of HOURS as (keyof Hears & ('dawn' | 'day' | 'dusk' | 'night'))[])
        if (call.hours.includes(hour)) out[hour].push(key);
      if (less && !out.less.includes(id)) out.less.push(id);
      if (when && when.length < SEASONS.length) out.seasons[key] = when;
    }
    return out;
  };

  const inZone = (z: Zone): Found[] =>
    found((area) => covers(area).includes(z.id)).filter(
      ({ call }) => !call.only || (call.only.includes('forests') && z.kind === 'forest'),
    );
  const waterOf = (zone: string): string[] =>
    waters.regions.filter((r) => r.zones.includes(zone)).map((r) => wet[r.id]);
  // Neighbours share every corner of their border, so a shore is where a land and a water have one in common.
  const corners = new Map(zones.zones.map((z) => [z.id, new Set(z.shapes.flat().map(String))])),
    shore = (z: Zone): string[] => {
      const mine = corners.get(z.id)!,
        kinds = zones.zones
          .filter((o) => !LAND(o) && o.id !== z.id && [...corners.get(o.id)!].some((c) => mine.has(c)))
          .flatMap((o) => waterOf(o.id));
      return [...new Set([...waterOf(z.id), ...(LAND(z) ? kinds : [])])].sort();
    };

  const zoneList = zones.zones
    .map((z) => ({
      id: z.id,
      ground: LAND(z) ? (lands[z.id] ?? lands[z.kind]) : 'water',
      water: shore(z),
      ...sum(inZone(z)),
    }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));

  const embassies = new Set([
    'forway',
    ...world.places.flatMap((p) => (p.id.endsWith('-embassy') && p.in ? [p.in] : [])),
  ]);
  const towns: Place[] = [
    ...world.places.filter((p) => ['city', 'village'].includes(p.kind) && !p.off_map),
    ...world.unnamed.map((u) => ({ ...u, kind: 'village' })),
  ]
    .map((t): Place => {
      const at: [number, number] = [t.x, t.y],
        land = zones.zones.filter(LAND),
        far = (z: { shapes: [number, number][][] }) => (inside(...at, z.shapes) ? 0 : distance(...at, z.shapes)),
        zone = land.reduce((best, z) => (far(z) < far(best) ? z : best)),
        layout = layouts[t.id] as Layout | undefined,
        own = found((area) => !!areas.get(area)?.towns?.includes(t.id)),
        around = inZone(zone).filter(
          ({ id, voice, call }) =>
            !call.only &&
            !own.some((o) => o.id === id) &&
            (voice.in_towns || (t.kind === 'village' && call.metres >= INTO_A_VILLAGE)),
        ),
        post = embassies.has(t.id)
          ? lives.flatMap(({ id, voice }) =>
              voice.calls
                .filter((call) => call.only?.includes('embassies'))
                .map((call) => ({ id, voice, call, less: false })),
            )
          : [],
        water = new Set<string>(),
        kinds = (list: unknown): string[] => ((list as { kind: string }[] | undefined) ?? []).map((x) => x.kind),
        ways = layout ? waysOf(layout).map((w) => w.kind) : [],
        ground = kinds(layout?.ground);
      if (ways.includes('canal')) water.add('canal');
      if (ground.includes('river')) water.add('river');
      if (ground.includes('water') || (!water.size && (seen[t.id] ?? 0) >= IN_SIGHT)) {
        const all = (r: { zones: string[] }) =>
            Math.min(...zones.zones.filter((z) => r.zones.includes(z.id)).map((z) => far(z))),
          near = waters.regions.reduce((best, r) => (all(r) < all(best) ? r : best));
        water.add(facts.water.towns.find((x) => x.id === t.id)?.kind ?? wet[near.id]);
      }
      if (ways.some((w) => ['dock', 'quay'].includes(w)) || kinds(layout?.places).includes('dock')) water.add('dock');
      for (const spot of facts.water.spots)
        if (spot.at === t.id || world.places.find((p) => p.id === spot.at)?.in === t.id) water.add(spot.kind);
      return {
        id: t.id,
        zone: zone.id,
        ground: facts.ground.towns.find((x) => x.ids.includes(t.id))?.material ?? streets[t.kind],
        water: [...water].sort(),
        ...sum([
          ...own.filter(({ call }) => !call.only),
          ...around,
          ...post.filter((p) => ![...own, ...around].some((o) => o.id === p.id && o.call === p.call)),
        ]),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));

  const kingdoms = world.economy.map(({ id }) => {
    const mine = zones.zones.filter((z) => z.economy.includes(id)),
      all = new Map<string, Found>();
    for (const one of mine.flatMap(inZone)) {
      const key = `${one.id}/${one.call.id}`,
        before = all.get(key);
      if (!before || (before.less && !one.less)) all.set(key, one);
    }
    return {
      id,
      water: [...new Set(mine.flatMap(shore))].sort(),
      ...sum([...all.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))),
    };
  });
  return {
    kingdoms,
    zones: zoneList,
    towns,
    paths: paths
      .filter((p) => p.on === 'land')
      .map(({ id, roads, zones: through }) => ({
        id,
        ground: roads.some((r) => main.has(r))
          ? [facts.ground.roads_main.material]
          : [...new Set(through.map((z) => roadIn(facts.ground, z)))],
      })),
  };
}

/** The file: one place a line. */
export function heardText({ kingdoms, zones, towns, paths }: Heard): string {
  const list = (items: object[]): string => `[\n${items.map((x) => `  ${JSON.stringify(x)}`).join(',\n')}\n ]`,
    about = [
      'What each kingdom, zone and town of Vraki sounds like, and what every stretch of road is made of. Made by `npm run sounds` out of voices.json, ground.json and water.json, the map and the layouts, never edited by hand.',
      'A call is `<voice>/<call>` of voices.json. What sounds/README.md says about `less`, `seasons`, `ground` and `water` holds here.',
    ];
  return `{\n "format": 1,\n "_about": ${JSON.stringify(about)},\n "kingdoms": ${list(kingdoms)},\n "zones": ${list(zones)},\n "towns": ${list(towns)},\n "paths": ${list(paths)}\n}\n`;
}
