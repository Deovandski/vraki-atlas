// What is wrong with the files in world/, as a list of sentences: a gap between two zones, a rule that names a place the
// map doesn't have, a letter that flies too far without a rest. Every game copies these files, so `npm test` stops on any
// of it. `npm run world` says the same while something is being changed.
import type { Point } from '../atlas/model.ts';
import { post, wrongDays, type Post } from '../atlas/winga.ts';
import type { End, Path, Travel, World, WorldFiles, Zone } from './types.ts';
import { distance, edges, inside } from './zones.ts';

/** Waters. Every other kind of zone is land. */
const WATER_KINDS = ['fresh', 'salt'];

function zoneProblems({ world, zones: file, waters, habitats }: WorldFiles): string[] {
  const bad: string[] = [],
    ids = new Set(file.zones.map((z) => z.id)),
    tables = new Set(world.zones.map((t) => t.id)),
    regions = new Set(world.economy.map((e) => e.id)),
    borders = new Map<string, { ends: [Point, Point]; who: string[] }>(),
    [W, H] = file.size;
  if (ids.size !== file.zones.length) bad.push('Two zones have the same id.');
  for (const z of file.zones) {
    for (const ring of z.shapes)
      for (const ends of edges(ring)) {
        const id = ends.map(String).sort().join(' ');
        if (!borders.has(id)) borders.set(id, { ends, who: [] });
        borders.get(id)!.who.push(z.id);
      }
    if (!(z.region in file.regions)) bad.push(`Zone ${z.id}: there is no region "${z.region}".`);
    if (![1, 2, 3, 4, 5].includes(z.hash) || ![1, 2, 3].includes(z.nature) || ![1, 2, 3].includes(z.bandits))
      bad.push(`Zone ${z.id}: a level is out of range.`);
    if (!tables.has(z.table ?? '')) bad.push(`Zone ${z.id}: there is no encounter table "${z.table}".`);
    for (const e of z.economy) if (!regions.has(e)) bad.push(`Zone ${z.id}: there is no economic region "${e}".`);
  }
  const frame = ([a, b]: [Point, Point]) =>
    (a[0] === b[0] && [0, W].includes(a[0])) || (a[1] === b[1] && [0, H].includes(a[1]));
  for (const { ends, who } of borders.values())
    if (who.length !== (frame(ends) ? 1 : 2))
      bad.push(
        `The border from ${ends[0]} to ${ends[1]} belongs to ${who.length} zones (${who.join(', ')}): neighbours must share every point.`,
      );

  const towns = new Set(Object.keys(world.danger.places)),
    places = new Set(world.places.map((p) => p.id)),
    areas = world.factions.flatMap((f) => f.areas.map((a) => ({ ...a, what: `Faction ${f.id}` })));
  const lost = (what: string, names: (string | undefined)[], known: Set<string>, kind: string) => {
    for (const n of names) if (n !== undefined && !known.has(n)) bad.push(`${what}: there is no ${kind} "${n}".`);
  };
  for (const r of waters.regions) lost(`Water region ${r.id}`, r.zones, ids, 'zone');
  for (const a of habitats.areas) {
    lost(`Habitat area ${a.id}`, a.zones ?? [], ids, 'zone');
    lost(`Habitat area ${a.id}`, a.towns ?? [], towns, 'city');
  }
  for (const a of areas) {
    lost(a.what, [...(a.zones ?? []), ...(a.reach ?? [])], ids, 'zone');
    lost(a.what, [a.town], towns, 'city');
    lost(a.what, [a.village], places, 'village');
  }
  for (const c of world.circles) lost(`Road circle ${c.id}`, [c.zone], ids, 'zone');
  const grounds = new Set([...habitats.areas.map((a) => a.id), ...waters.regions.map((r) => `water:${r.id}`)]);
  for (const e of habitats.entries) lost(`${e.name} (habitats.json)`, [...e.main, ...e.also], grounds, 'area or water');
  return bad;
}

function travelProblems(world: World, travel: Travel): string[] {
  const bad: string[] = [],
    places = new Set(world.places.map((p) => p.id)),
    road = (a: string, b: string) => [a, b].sort().join('~'),
    roads = new Set(world.routes.map((r) => road(r.from, r.to)));
  const place = (what: string, ...ids: string[]) => {
    for (const id of ids)
      if (!places.has(id)) bad.push(`travel.json: ${what} names ${id}, a place the map doesn't have.`);
  };
  const way = (what: string, a: string, b: string) => {
    if (!roads.has(road(a, b)))
      bad.push(`travel.json: ${what} names a road from ${a} to ${b} that the map doesn't have.`);
  };
  for (const [a, b] of travel.fares.main_roads) way('a main road', a, b);
  for (const c of travel.crossings) {
    place(`the ${c.name}`, c.place);
    for (const other of (c.sides ?? []).flat()) way(`the ${c.name}`, c.place, other);
    place(`the ${c.name}`, ...(c.runs?.stops ?? []).flat());
  }
  place('private_only', ...travel.private_only.places);
  for (const r of travel.guild_rides) {
    place(`the ${r.name}`, r.house, ...Object.entries(r.stops ?? {}).flat());
    for (const [a, b] of r.roads) way(`the ${r.name}`, a, b);
  }
  if (!travel.ways.some((w) => w.id === 'shared'))
    bad.push('travel.json: the ways need "shared", because whoever goes on foot crosses the water by it.');
  return bad;
}

/** The road circles farther than `shore_km` from land, where no Winga flies. */
export function openOcean(world: World, travel: Travel, zones: Zone[]): number[] {
  const land = zones.filter((z) => !WATER_KINDS.includes(z.kind)),
    limit = travel.winga_mail.shore_km / world.scale.km_per_px;
  return world.circles
    .filter((c) => c.look === 'deep blue')
    .filter((c) => land.every((z) => !inside(c.x, c.y, z.shapes) && distance(c.x, c.y, z.shapes) > limit))
    .map((c) => c.id)
    .sort((a, b) => a - b);
}

function mailProblems(mail: Post, { world, travel, zones }: WorldFiles): string[] {
  const rule = travel.winga_mail,
    bad = wrongDays(mail, rule).map((w) => `travel.json: an example of winga_mail is wrong. ${w}. Did a road change?`),
    ocean = openOcean(world, travel, zones.zones);
  if (String(ocean) !== String(rule.open_ocean))
    bad.push(
      `travel.json: "open_ocean" of winga_mail should be [${ocean.join(', ')}], the circles farther than ${rule.shore_km} km from land.`,
    );
  for (const l of rule.own_lines ?? [])
    if (mail.circles(l.from, l.to) === undefined)
      bad.push(`travel.json: no Winga can fly the line from ${l.from} to ${l.to}.`);
  const known = new Set<End>([...world.places, ...world.unnamed].map((p) => p.id)),
    stops = new Set<End>(rule.rest_stops.flatMap((s) => s.by));
  for (const s of rule.rest_stops) {
    for (const at of s.by)
      if (!mail.flies(at)) bad.push(`travel.json: the Winga rest stop ${s.id} is at ${at}, where no Winga flies.`);
    if (s.kind !== 'winga-rest' && s.x === undefined && !known.has(s.id))
      bad.push(`travel.json: the Winga rest stop ${s.id} isn't on the map, so it needs its x and y.`);
  }
  const long = new Set<string>();
  for (const a of mail.posts)
    for (const b of mail.posts) {
      let run: End[] = [];
      for (const at of mail.way(a, b)) {
        run = typeof at === 'number' && !stops.has(at) ? [...run, at] : [];
        if (run.length > rule.circles_per_day) long.add([...run].sort().join(', '));
      }
    }
  for (const run of long) bad.push(`A Winga flies over the circles ${run} without a rest stop (travel.json).`);
  return bad;
}

function smallRoadProblems(world: World): string[] {
  const places = new Set<End>([...world.places, ...world.unnamed].map((p) => p.id)),
    circles = new Set<End>(world.circles.map((c) => c.id));
  return world.small_roads
    .filter((r) => !places.has(r.id) || !(places.has(r.to) || circles.has(r.to)))
    .map((r) => `The small road to ${r.id} from ${r.to} names a place or a road circle that isn't on the map.`);
}

const HOURS = ['dawn', 'day', 'dusk', 'night'];

function calendarProblems({ calendar }: WorldFiles): string[] {
  const { months, week } = calendar,
    year = months.reduce((n, m) => n + m.days, 0);
  return year % week.length || months.some((m) => m.days % week.length)
    ? ['calendar.json: a month or the year has no whole number of weeks, so it would not start on the first weekday.']
    : [];
}

function creatureProblems({ calendar, creatures: { creatures }, habitats }: WorldFiles): string[] {
  const bad: string[] = [],
    known = new Set(habitats.entries.map((e) => e.name)),
    seasons = new Set(calendar.months.map((m) => m.season.toLowerCase())),
    names = creatures.map((c) => c.name);
  if (String(names) !== String([...new Set(names)].sort()))
    bad.push('creatures.json: the creatures are not A to Z, or one is there twice.');
  for (const c of creatures) {
    const say = (what: string) => bad.push(`creatures.json, ${c.name}: ${what}`);
    if (!known.has(c.name)) say('habitats.json has no creature of that name, so nobody knows where it lives.');
    if (!c.source) say('it has no source.');
    for (const [low, high] of [c.cm, c.pearls, c.alive].filter((s) => s !== undefined))
      if (!(low > 0 && low <= high)) say(`${low} to ${high} is not a range.`);
    for (const h of [...(c.hours ?? []), ...(c.best ?? [])]) if (!HOURS.includes(h)) say(`there is no "${h}".`);
    for (const [s, times] of Object.entries(c.seasons ?? {}))
      if (!seasons.has(s) || !(times > 0)) say(`"${s}" ${times} is not a season with how often it bites.`);
  }
  return bad;
}

/** Everything that is wrong with the files in world/, but for paths.json, which is made from the others. */
export function worldProblems(files: WorldFiles, paths: Path[]): string[] {
  return [
    ...zoneProblems(files),
    ...travelProblems(files.world, files.travel),
    ...mailProblems(post(files.world, files.travel, paths), files),
    ...smallRoadProblems(files.world),
    ...calendarProblems(files),
    ...creatureProblems(files),
  ];
}
