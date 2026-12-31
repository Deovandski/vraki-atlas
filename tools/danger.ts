// What a traveller meets on the roads, and how dangerous the ground is in any year, for every game (danger/README.md).
//
//   npm run danger                       checks danger/danger.json and danger/encounters.json
//   npm run danger -- --odds 1039        every road circle's odds in that year, as JSON: a game compares its own with them
//
// It needs the official map, so run `npm run data` first. tools/data.ts uses dangerData() for two files the website serves:
//   danger.json         the rules, and what the ground is under every road circle, for the editor's Danger panel
//   danger-years.json   every zone's, city's and road circle's levels, with the bandits' year by year, for a game to copy
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { END, FAINT, levelAt, NOW, START, type Hold } from '../src/atlas/factions.ts';
import { Atlas, type Sources } from '../src/atlas/model.ts';
import {
  banditsAt,
  banditsOn,
  factionsOn,
  stepsOf,
  wrongWith as wrongDanger,
  type DangerFile,
} from '../src/danger/danger.ts';
import { oddsOn, wrongWith as wrongEncounters, type Encounters } from '../src/danger/encounters.ts';
import { groundOf, type Ground, type Habitats, type LoreMap, type LoreZone, type Spot } from '../src/danger/ground.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')) as T;

export interface DangerData {
  danger: DangerFile;
  encounters: Encounters;
  ground: Ground;
}
export interface Rules {
  danger: DangerFile;
  encounters: Encounters;
  atlas: Atlas;
  world: LoreMap;
  habitats: Habitats;
}

/** The rules of danger/, and the map they are for. */
export function rules(at = 'public/data'): Rules {
  const world = read<LoreMap & Sources['world']>(`${at}/world-map.json`),
    zones = read<{ zones: LoreZone[] }>(`${at}/zones.json`);
  const danger = read<DangerFile>('danger/danger.json');
  const atlas = new Atlas({
    world,
    zones: zones as unknown as Sources['zones'],
    factions: read<Sources['factions']>('drafts/factions.json'),
    bandits: danger.set,
  });
  return {
    danger,
    encounters: read<Encounters>('danger/encounters.json'),
    atlas,
    world,
    habitats: read<Habitats>(`${at}/habitats.json`),
  };
}
export function groundIn({ atlas, encounters, world, habitats }: Rules): Ground {
  const holds = atlas
    .all('holds')
    .map(([, h]) => h as Hold)
    .map((h) => ({ faction: h.faction, ground: h.ground, in1039: levelAt(h.years, NOW) >= FAINT }));
  return groundOf(
    world,
    atlas.all('zones').map(([, z]) => z as unknown as LoreZone),
    habitats,
    encounters.ground.find((g) => g.id === 'touch')!.value,
    holds,
  );
}
/** What is wrong with the two files, in words. */
export function wrong({ danger, encounters, atlas, world, habitats }: Rules): string[] {
  const factions = atlas.all('factions').map(([, f]) => String(f.id)),
    zones = atlas.all('zones').map(([, z]) => z as unknown as LoreZone);
  return [
    ...wrongDanger(danger, factions, [
      ...zones.map((z) => z.id),
      ...Object.keys(world.danger.places).map((id) => `place:${id}`),
    ]).map((w) => `danger.json: ${w}`),
    ...wrongEncounters(encounters, {
      tables: [...new Set(zones.map((z) => z.table))],
      factions,
      places: world.places.map((p) => p.id),
      lands: habitats.areas.map((a) => a.id),
      lives: habitats.entries.map((e) => e.name),
    }).map((w) => `encounters.json: ${w}`),
  ];
}
const levelsOf = (r: Rules, ground: Ground, s: Spot, y: number) => ({
  bandits: banditsOn(r.atlas, r.danger, ground, s, y),
  nature: s.nature,
  hash: s.hash,
});
/** Every road circle's levels, factions and odds in a year. */
export function allOdds(r: Rules, ground: Ground, y: number): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(ground.spots).map(([id, s]) => {
      const levels = levelsOf(r, ground, s, y),
        factions = factionsOn(r.atlas, ground, s, y);
      return [
        id,
        {
          levels,
          factions: Object.fromEntries([...factions].map(([f, { reaches }]) => [f, reaches ? 'reaches' : 'holds'])),
          odds: Object.fromEntries(
            r.encounters.seasons.map((x) => [
              x.id,
              oddsOn(r.encounters, ground.lives, x.id, { ...s, levels, factions }),
            ]),
          ),
        },
      ];
    }),
  );
}

/** The events with a `one_in`, and how many trips along their road it really takes in a year, the four seasons averaged. */
export function trips(r: Rules, ground: Ground, y: number): { id: string; wanted: number; is: number }[] {
  const circles = Object.values(ground.spots).map((s) => ({
    ...s,
    levels: levelsOf(r, ground, s, y),
    factions: factionsOn(r.atlas, ground, s, y),
  }));
  return r.encounters.events
    .filter((e) => e.one_in)
    .map((e) => {
      const met = r.encounters.seasons.map(
        (x) =>
          1 - circles.reduce((no, c) => no * (1 - (oddsOn(r.encounters, ground.lives, x.id, c).events[e.id] ?? 0)), 1),
      );
      return { id: e.id, wanted: e.one_in!, is: met.length / met.reduce((a, b) => a + b, 0) };
    });
}

export function dangerData(at?: string): { page: DangerData; years: unknown } {
  const r = rules(at),
    ground = groundIn(r),
    years = (f: (y: number) => number) => stepsOf(f, START, END);
  const on = (id: string, { nature, hash }: { nature: number; hash: number }) => ({
    hash,
    nature,
    bandits: years((y) => banditsAt(r.atlas, r.danger, ground, id, y)),
  });
  return {
    page: { danger: r.danger, encounters: r.encounters, ground },
    years: {
      format: 1,
      from: START,
      to: END,
      _about: [
        'Made at every build of Vraki Atlas from danger/danger.json, drafts/factions.json and the official map. Never edited.',
        'hash is 1 (most) to 5 (rarest), nature and bandits are 1 to 3. hash and nature are the same since 0 A.G.',
        'bandits are [first year, level] steps, each until the next one. The last one stays.',
      ],
      zones: Object.fromEntries(
        r.atlas.all('zones').map(([, z]) => [z.id, on(String(z.id), z as unknown as LoreZone)]),
      ),
      places: Object.fromEntries(Object.entries(ground.towns).map(([id, t]) => [id, on(`place:${id}`, t)])),
      circles: Object.fromEntries(
        Object.entries(ground.spots).map(([id, s]) => [
          id,
          { hash: s.hash, nature: s.nature, bandits: years((y) => banditsOn(r.atlas, r.danger, ground, s, y)) },
        ]),
      ),
    },
  };
}

function main(args: string[]): number {
  const r = rules(),
    bad = wrong(r);
  if (bad.length) {
    console.error(bad.join('\n'));
    return 1;
  }
  const ground = groundIn(r),
    year = args.indexOf('--odds');
  if (year >= 0) {
    console.log(JSON.stringify(allOdds(r, ground, Number(args[year + 1] ?? NOW))));
    return 0;
  }
  console.log(
    `danger/: ${r.encounters.events.length} events and ${r.encounters.finds.length} finds on ${Object.keys(ground.spots).length} road circles, and ${r.danger.brings.length} factions that bring danger. Everything fits the map.`,
  );
  for (const t of trips(r, ground, NOW)) {
    console.log(`${t.id}: met on 1 trip in ${t.is.toFixed(1)}, and it should be ${t.wanted}.`);
    if (Math.abs(t.is / t.wanted - 1) > 0.1)
      console.log(`  Set the weight of ${t.id} again: something else on its road has changed.`);
  }
  const zones = ground.differ.filter((d) => !d.includes('@place:'));
  if (zones.length)
    console.log(
      `In 1039, drafts/factions.json has these factions where the official map doesn't, so they make no encounters there: ${zones.join(', ')}.`,
    );
  return 0;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
