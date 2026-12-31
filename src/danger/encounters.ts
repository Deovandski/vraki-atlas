// What a traveller meets on a road circle, and how likely it is: danger/encounters.json, put together the way
// danger/README.md says. A game copies oddsOn(), which is a few lines in any language. No page in here, so it can be tested.
import type { Said } from '../people/adventurers.ts';
import { basisOf, twice, type Type } from './danger.ts';
import type { Ground } from './ground.ts';

type Line = Omit<Said, 'says'>;
export interface Kind {
  id: string;
  name: string;
  danger?: Type;
}
export interface RoadEvent extends Line {
  name: string;
  kind: string;
  good?: true;
  weight?: number;
  /** Where: these encounter tables, this faction's ground, the World Lore's homes of these creatures, these lands, near these towns, on this road. */
  tables?: string[];
  faction?: string;
  lore?: string[];
  lands?: string[];
  near?: string[];
  road?: [string, string];
  bands?: number[];
  off_road?: true;
  /** A traveller's first meeting comes on about 1 trip in this many along `road`; each one makes the next rarer (`again()`). */
  one_in?: number;
}
export interface Find extends Line {
  name: string;
  tables?: string[];
  lore?: string[];
}
export interface Encounters {
  format: number;
  status: string;
  off: string[];
  chances: (Said & { name: string; value: number })[];
  seasons: (Line & { name: string; rate: number; kinds: Record<string, number> })[];
  types: (Line & { id: Type; name: string; chance: number[]; weight: number[] })[];
  ground: (Said & { value: number })[];
  kinds: Kind[];
  events: RoadEvent[];
  finds: Find[];
  limits: Said[];
  free: { id: string; says: string }[];
}

/** A circle, in one year: its levels and who is there. */
export interface Here {
  table: string;
  lands: string[];
  ends: Record<string, number>;
  roads: [string, string][];
  levels: Record<Type, number>;
  factions: Map<string, { reaches: boolean }>;
  /** Where no road goes. */
  off?: boolean;
}
export interface Odds {
  any: number;
  encounter: number;
  sign: number;
  legend: number;
  find: number;
  events: Record<string, number>;
  finds: string[];
}

const value = (list: { id: string; value: number }[], id: string) => list.find((x) => x.id === id)!.value;

/** How much of a creature or a plant is on this circle, from 0 to 1. */
function atHome(file: Encounters, lives: Ground['lives'], e: RoadEvent | Find, here: Here): number {
  const { lands, near, road } = e as RoadEvent;
  if (file.off.includes(here.table)) return 0;
  if (road && !here.roads.some((r) => r.includes(road[0]) && r.includes(road[1]))) return 0;
  if (lands?.some((l) => here.lands.includes(l)) || near?.some((t) => here.ends[t] <= value(file.ground, 'near')))
    return 1;
  const homes = (e.lore ?? []).map((name) => lives[name]).filter(Boolean);
  if (homes.some((h) => h.main.some((l) => here.lands.includes(l)))) return 1;
  return homes.some((h) => h.also.some((l) => here.lands.includes(l))) ? value(file.ground, 'also') : 0;
}
const placed = (e: RoadEvent | Find) => !!(e.lore || (e as RoadEvent).lands || (e as RoadEvent).near);

/** How likely an event is next to the others on this circle. 0 when it can't happen there. */
export function weightOf(file: Encounters, lives: Ground['lives'], e: RoadEvent, season: string, here: Here): number {
  if (e.bands && !e.bands.includes(here.levels.hash)) return 0;
  let weight = (e.weight ?? 1) * (file.seasons.find((s) => s.id === season)!.kinds[e.kind] ?? 1);
  if (placed(e)) weight *= atHome(file, lives, e, here);
  else if (e.faction) {
    const there = here.factions.get(e.faction);
    if (!there || (e.tables && !e.tables.includes(here.table) && !(e.off_road && here.off))) return 0;
    if (there.reaches) weight *= value(file.ground, 'reaches');
  } else if (!e.tables?.includes(here.table)) return 0;
  const type = e.good ? undefined : e.faction ? 'bandits' : file.kinds.find((k) => k.id === e.kind)?.danger;
  return type ? weight * file.types.find((t) => t.id === type)!.weight[here.levels[type] - 1] : weight;
}

/** Everything that can happen on a circle in a season, as chances from 0 to 1. */
export function oddsOn(file: Encounters, lives: Ground['lives'], season: string, here: Here): Odds {
  const chance = (id: string) => value(file.chances, id);
  const danger = file.types.reduce((sum, t) => sum + t.chance[here.levels[t.id] - 1], 0) / file.types.length;
  const meets = Math.min(
    1,
    chance('encounter') *
      file.seasons.find((s) => s.id === season)!.rate *
      danger *
      (here.off ? value(file.ground, 'off_road') : 1),
  );
  const weights = file.events
    .map((e) => [e.id, weightOf(file, lives, e, season, here)] as const)
    .filter(([, w]) => w > 0);
  const sum = weights.reduce((a, [, w]) => a + w, 0),
    encounter = sum ? meets : 0;
  // One number from 0 to 1 decides: an encounter, then a sign, then a legend, then a find. With nobody to meet, their share is a sign's.
  const sign = Math.min(1, meets + chance('sign')),
    legend = Math.min(1, sign + chance('legend'));
  const finds = file.finds
    .filter((f) => (f.lore ? atHome(file, lives, f, here) > 0 : f.tables?.includes(here.table)))
    .map((f) => f.id);
  const out = {
    encounter,
    sign: sign - encounter,
    legend: legend - sign,
    find: finds.length ? Math.min(1, legend + chance('find')) - legend : 0,
  };
  return {
    any: out.encounter + out.sign + out.legend + out.find,
    ...out,
    events: Object.fromEntries(weights.map(([id, w]) => [id, (encounter * w) / sum])),
    finds,
  };
}

/** What is wrong with danger/encounters.json, in words. */
/** The chance on a circle for a traveller who has had the event `met` times: 1 trip in 10, then 1 in 20, then 1 in 30. */
export const again = (e: RoadEvent, chance: number, met: number): number => (e.one_in ? chance / (met + 1) : chance);

export function wrongWith(
  file: Encounters,
  known: { tables: string[]; factions: string[]; places: string[]; lands: string[]; lives: string[] },
): string[] {
  const out: string[] = [],
    kinds = file.kinds.map((k) => k.id);
  const check = (id: string, what: string, names: string[] | undefined, all: string[]) => {
    for (const n of names ?? []) if (!all.includes(n)) out.push(`${id}: there is no ${what} "${n}"`);
  };
  for (const id of ['encounter', 'sign', 'legend', 'find'])
    if (!file.chances.some((c) => c.id === id && c.value >= 0 && c.value <= 1)) out.push(`${id}: a chance from 0 to 1`);
  for (const id of ['reaches', 'also', 'near', 'touch', 'off_road'])
    if (!file.ground.some((g) => g.id === id && g.value > 0)) out.push(`${id}: a number over 0`);
  for (const [id, n] of [
    ['bandits', 3],
    ['nature', 3],
    ['hash', 5],
  ] as const)
    if (!file.types.some((t) => t.id === id && t.chance.length === n && t.weight.length === n))
      out.push(`${id}: a chance and a weight for each of its ${n} levels`);
  for (const s of file.seasons) check(s.id, 'kind', Object.keys(s.kinds), kinds);
  for (const e of [...file.events, ...file.finds] as RoadEvent[]) {
    check(e.id, 'encounter table', e.tables, known.tables);
    check(e.id, 'faction', e.faction ? [e.faction] : [], known.factions);
    check(e.id, 'land', e.lands, known.lands);
    check(e.id, 'place', [...(e.near ?? []), ...(e.road ?? [])], known.places);
    check(e.id, 'creature or plant with a home', e.lore, known.lives);
    if (e.one_in !== undefined && !(e.one_in >= 1 && e.road))
      out.push(`${e.id}: one_in is a number of trips on its road`);
    if (!placed(e) && !e.faction && !e.tables) out.push(`${e.id}: happens nowhere`);
    if (e.kind !== undefined && !kinds.includes(e.kind)) out.push(`${e.id}: there is no kind "${e.kind}"`);
  }
  check('off', 'encounter table', file.off, known.tables);
  return [
    ...out,
    ...basisOf([
      ...file.chances,
      ...file.seasons,
      ...file.types,
      ...file.ground,
      ...file.events,
      ...file.finds,
      ...file.limits,
    ]),
    ...twice(
      file.chances,
      file.seasons,
      file.types,
      file.ground,
      file.kinds,
      file.events,
      file.finds,
      file.limits,
      file.free,
    ),
  ];
}
