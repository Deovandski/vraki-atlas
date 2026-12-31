// What is wrong with the sound library and the facts under it, in words. tools/sounds.ts gives it the files.
import type { Layout } from '../atlas/model.ts';
import { SURFACES, waysOf } from '../atlas/town-roads.ts';
import { slug } from '../shared-map/regions-data.ts';
import type { WorldFiles } from '../world/types.ts';
import {
  HOURS,
  OFTEN,
  ONLY,
  plain,
  SEASONS,
  WHEN,
  type Facts,
  type Library,
  type Other,
  type Sure,
  type Voice,
} from './library.ts';

/** What tools/sounds.ts measured of a file in sounds/files/. */
export interface Measured {
  sha256: string;
  seconds: number;
}
const BASES = ['written', 'ruled', 'proposed'];
/** The ways of a layout that are made of what its town is made of. */
const STREETS = ['canal', 'lane', 'main-road', 'main-street', 'ring-road', 'street'];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const sorted = (ids: string[], what: string): string[] =>
  ids.flatMap((id, i) =>
    i && id <= ids[i - 1] ? [`${what}: "${id}" isn't in its place from A to Z, or is there twice.`] : [],
  );
function unsure(what: string, line: Sure): string[] {
  const wrong: string[] = [];
  if (!BASES.includes(line.basis)) wrong.push(`${what} has the basis "${line.basis}".`);
  if (line.basis !== 'proposed' && BASES.includes(line.basis) && !line.source)
    wrong.push(`${what} is ${line.basis}, but has no source.`);
  for (const part of line.guessed ?? [])
    if (!(part in line)) wrong.push(`${what} has "${part}" among its guesses, but doesn't say it.`);
  return wrong;
}
/** What a sound can be played for. */
export const playable = ({ voices, ground, water }: Facts): Set<string> =>
  new Set([
    ...[...voices.voices.map((v) => ({ ...v, id: slug(v.name) })), ...voices.others].flatMap((v) =>
      v.calls.map((c) => `voices/${v.id}/${c.id}`),
    ),
    ...ground.materials.map((m) => `ground/${m.id}`),
    ...water.kinds.map((k) => `water/${k.id}`),
  ]);

export function libraryProblems(list: Library, files: Record<string, Measured>, known: Set<string>): string[] {
  const wrong = sorted(
      list.sounds.map((s) => s.id),
      'sounds.json',
    ),
    has = (all: { id: string }[], id: string) => all.some((x) => x.id === id);
  for (const s of list.sounds) {
    const say = (what: string) => wrong.push(`${s.id} ${what}`),
      file = files[s.file] as Measured | undefined;
    if (!ID.test(s.id)) say('has an id with something other than small letters, digits and dashes.');
    for (const key of ['name', 'what', 'author'] as const) if (!s[key]) say(`has no ${key}.`);
    if (!(s.kind in list.kinds)) say(`is of the kind "${s.kind}", which is not in the list.`);
    if (!has(list.licences, s.licence)) say(`has the licence "${s.licence}", which is not in the list.`);
    if (!has(list.sources, s.source)) say(`comes from "${s.source}", which is not in the list.`);
    // Deovandski, 2026-12-31: only CC0 and CC BY, or made by the project itself.
    if (
      list.licences.some((l) => l.id === s.licence && !l.for_all) &&
      !list.sources.find((x) => x.id === s.source)?.own
    )
      say(`has the licence "${s.licence}", which isn't free for everything, and isn't a sound of the project's own.`);
    if (!file) say(`has no file: sounds/${s.file} isn't there.`);
    else {
      if (file.sha256 !== s.sha256) say('has a file with other bytes than its "sha256" says.');
      if (Math.abs(file.seconds - s.seconds) > 0.02) say(`is ${file.seconds} seconds long, not ${s.seconds}.`);
    }
    for (const what of s.plays ?? []) if (!known.has(what)) say(`plays "${what}", which nothing in Vraki makes.`);
  }
  for (const file of Object.keys(files))
    if (!list.sounds.some((s) => s.file === file)) wrong.push(`sounds/${file} isn't in sounds.json.`);
  return wrong;
}

export function factProblems(facts: Facts, files: WorldFiles, layouts: Record<string, Layout>): string[] {
  const { voices, ground, water } = facts,
    { habitats, zones, waters, world } = files,
    wrong = [
      ...sorted(
        voices.voices.map((v) => slug(v.name)),
        'The voices',
      ),
      ...sorted(
        voices.others.map((v) => v.id),
        'The other voices',
      ),
      ...sorted(
        ground.materials.map((m) => m.id),
        'The materials',
      ),
      ...sorted(
        water.kinds.map((k) => k.id),
        'The kinds of water',
      ),
    ],
    say = (what: string) => wrong.push(what),
    only = (what: string, list: string[] | undefined, of: string[]) => {
      for (const x of list ?? []) if (!of.includes(x)) say(`${what} has "${x}", which can only be ${of.join(', ')}.`);
    };

  // ---- the creatures ----
  const animals = habitats.entries.filter((e) => (e as { group?: string }).group !== 'Flora'),
    told = [...voices.voices, ...voices.silent].map((v) => v.name).concat(voices.untold),
    areas = new Set([...habitats.areas.map((a) => a.id), ...waters.regions.map((r) => `water:${r.id}`)]);
  for (const name of told) if (!animals.some((a) => a.name === name)) say(`${name} isn't in world/habitats.json.`);
  for (const name of new Set(told.filter((n, i) => told.indexOf(n) !== i)))
    say(`${name} is in more than one of the lists of voices.json.`);
  // What lives only in the water and isn't in a list is a fish.
  for (const a of animals)
    if (!told.includes(a.name) && [...a.main, ...(a.also ?? [])].some((x) => !x.startsWith('water:')))
      say(
        `${a.name} is in none of the lists of voices.json: give it a voice, or put it among the silent or the untold.`,
      );
  for (const s of voices.silent) wrong.push(...unsure(s.name, s));
  const heard = (id: string, v: Voice): void => {
    if (!v.calls.length) say(`${id} has no calls.`);
    only(id, v.seasons, SEASONS);
    only(id, v.also_in, SEASONS);
    for (const [i, c] of v.calls.entries()) {
      const what = `${id}/${c.id}`;
      if (!ID.test(c.id) || v.calls.findIndex((x) => x.id === c.id) !== i) say(`${what} needs an id of its own.`);
      if (!c.says) say(`${what} doesn't say what it sounds like.`);
      if (!c.hours?.length) say(`${what} is heard at no hour.`);
      only(what, c.hours, HOURS);
      only(what, c.seasons, SEASONS);
      only(what, c.only, ONLY);
      only(what, c.when === undefined ? [] : [c.when], WHEN);
      only(what, [c.often], OFTEN);
      if (!(c.metres > 0)) say(`${what} is heard from ${c.metres} metres away.`);
      wrong.push(...unsure(what, c));
      if (c.like) wrong.push(...unsure(`The animal that ${what} is like`, c.like));
    }
  };
  for (const v of voices.voices) heard(slug(v.name), v);
  for (const v of voices.others as Other[]) {
    heard(v.id, v);
    wrong.push(...unsure(v.id, v));
    for (const area of [...v.main, ...v.also])
      if (!areas.has(area)) say(`${v.id} lives in "${area}", which isn't in world/habitats.json.`);
  }

  // ---- the ground ----
  const zoneIds = zones.zones.map((z) => z.id),
    kinds = new Set(zones.zones.map((z) => z.kind)),
    made = (what: string, material: string) => {
      if (!ground.materials.some((m) => m.id === material))
        say(`${what} is made of "${material}", which isn't in the list.`);
    },
    places = [...world.places.map((p) => p.id), ...world.unnamed.map((u) => u.id)];
  for (const m of ground.materials) wrong.push(...unsure(m.id, m));
  for (const id of Object.keys(SURFACES)) made('A road in a layout', id);
  for (const [from, to] of Object.entries(plain(ground.wet))) for (const m of [from, to]) made('Wet ground', m);
  made('A road', ground.roads.material);
  made('A main road', ground.roads_main.material);
  for (const r of ground.roads_in) {
    made(`A road in ${r.zones.join(', ')}`, r.material);
    for (const z of r.zones) if (!zoneIds.includes(z)) say(`A road goes through "${z}", which isn't a zone.`);
  }
  for (const t of ground.towns) {
    made(t.ids.join(', '), t.material);
    for (const id of t.ids) if (!places.includes(id)) say(`"${id}" has a ground, but isn't on the map.`);
  }
  for (const list of [ground.streets, ground.ways, ground.lands])
    for (const [key, material] of Object.entries(plain(list))) made(key, material);
  for (const key of Object.keys(plain(ground.lands)))
    if (!zoneIds.includes(key) && !kinds.has(key)) say(`"${key}" is neither a zone nor a kind of zone.`);
  for (const z of zones.zones)
    if (!['fresh', 'salt'].includes(z.kind) && !(z.id in ground.lands) && !(z.kind in ground.lands))
      say(`Nothing says what the ground is in ${z.id}.`);
  for (const kind of new Set(Object.values(layouts).flatMap((l) => waysOf(l).map((w) => w.kind))))
    if (!STREETS.includes(kind) && !(kind in ground.ways))
      say(`Nothing says what a way of the kind "${kind}" is made of.`);
  const lines: [string, Sure][] = [
    ...ground.roads_in.map((x) => ['A line of roads_in', x] as [string, Sure]),
    ...ground.towns.map((x) => [x.ids.join(', '), x] as [string, Sure]),
    ...ground.gaits.map((x) => [`The ${x.id} of an egua`, x] as [string, Sure]),
    ...ground.steps.map((x) => [`The ${x.id} of a person`, x] as [string, Sure]),
    ['The roads', ground.roads],
    ['The main roads', ground.roads_main],
    ...[ground.wet, ground.streets, ground.ways, ground.lands].map(
      (x) => ['A list of ground.json', x as unknown as Sure] as [string, Sure],
    ),
  ];
  for (const [what, line] of lines) wrong.push(...unsure(what, line));

  // ---- the water ----
  const wet = plain(water.regions),
    flows = (what: string, kind: string) => {
      if (!water.kinds.some((k) => k.id === kind)) say(`${what} sounds like "${kind}", which isn't in the list.`);
    };
  for (const k of water.kinds) wrong.push(...unsure(k.id, k));
  for (const r of waters.regions) if (!wet[r.id]) say(`Nothing says what the water ${r.id} sounds like.`);
  for (const [id, kind] of Object.entries(wet)) {
    flows(id, kind);
    if (!waters.regions.some((r) => r.id === id)) say(`${id} isn't a water of the map.`);
  }
  for (const kind of ['canal', 'dock', 'river']) flows('A layout', kind);
  for (const { id, kind, ...line } of [...water.towns, ...water.spots.map((s) => ({ ...s, id: s.at }))]) {
    flows(id, kind);
    if (!places.includes(id)) say(`Water is heard at "${id}", which isn't on the map.`);
    wrong.push(...unsure(id, { ...line } as Sure));
  }
  wrong.push(...unsure('The regions of water.json', water.regions as unknown as Sure));
  return wrong;
}
