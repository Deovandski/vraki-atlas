// The paths of the world map: one list of every stretch somebody can travel, for travellers and Wingas alike. No disk in
// here: `npm run world` (tools/world.ts) writes world/paths.json with it, which is never edited by hand.
//
// Deovandski, 2026-12-26: "let's have an universal pathing system shared by winga and the current pathing system, but each
// pathing will have attributes such what can/cannot travel, danger etc..." (World Lore Q&A › Travel, T17).
//
// A stretch joins two neighbours: a road circle and the next one, or a place and the first circle of its road. The roads
// and the lanes past the map's edge are world/world-map.json; the Wingas' own straight flights, and the rules for who may
// go where, are world/travel.json. What a stretch says is in world/README.md. Danger isn't on it, because the bandits
// change with the years: it is the zones' (danger/README.md).
import type { Point } from '../atlas/model.ts';
import { oneLine } from '../atlas/apply.ts';
import { inside } from './zones.ts';
import type { End, Path, Travel, World, Zone } from './types.ts';

const WATER: Record<string, string> = { 'deep blue': 'sea', teal: 'lake', 'deep green': 'swamp' };
const ABOUT = [
  'Every stretch of road, lane and flight on the world map, for travellers and Wingas alike: made by Vraki Atlas (npm run world), never edited by hand. Its world/README.md says what each field is.',
  'A road changes in world-map.json, and who may use it in travel.json; then it is made again.',
];

/** Places first, then the lower circle, so a stretch has one id both ways. */
const before = (a: End, b: End): number =>
  typeof a !== typeof b ? (typeof a === 'string' ? -1 : 1) : a < b ? -1 : a > b ? 1 : 0;
const key = (a: End, b: End): [End, End] => (before(a, b) <= 0 ? [a, b] : [b, a]);

/** The spots of a straight flight that count as a road circle each: one every `gap` pixels, at even distances. */
function flightPoints([x, y]: Point, [u, v]: Point, gap: number): Point[] {
  const pieces = Math.max(1, Math.floor(Math.hypot(u - x, v - y) / gap + 0.5));
  return Array.from({ length: pieces - 1 }, (_, i): Point => [
    Math.floor(x + ((u - x) * (i + 1)) / pieces + 0.5),
    Math.floor(y + ((v - y) * (i + 1)) / pieces + 0.5),
  ]);
}

/** Every stretch. Throws when a rule of travel.json doesn't fit the roads. */
export function stretches(world: World, travel: Travel, zones: Zone[]): Path[] {
  const places = new Map(world.places.map((p) => [p.id, p])),
    circles = new Map(world.circles.map((c) => [c.id, c])),
    at = new Map<End, Point>([...world.places, ...world.unnamed, ...world.circles].map((s) => [s.id, [s.x, s.y]]));
  const mail = travel.winga_mail,
    privately = new Set(travel.private_only.places);
  // A flight can go by a rest stop that isn't on the map.
  for (const s of mail.rest_stops) if (s.x !== undefined && s.y !== undefined) at.set(s.id, [s.x, s.y]);
  // Who needs shared travel can't go where only private boats do: the Shared Wagon and Boat, and a walker, who crosses the
  // water by the Shared Boat (T10, T12, Q13, Q14 and Q18).
  const ways = travel.ways.map((w) => w.id),
    shared = new Set(travel.ways.filter((w) => w.id === 'shared' || w.land_only).map((w) => w.id)),
    guilds = travel.guild_rides.map((r) => ({
      id: r.id,
      roads: new Set(r.roads.map(([a, b]) => key(a, b).join('~'))),
    }));
  const never = new Set<End>([...mail.open_ocean, ...mail.avoids]),
    round = new Set(mail.goes_round),
    order = [...ways, ...guilds.map((g) => g.id), 'winga'];
  const out = new Map<string, Path>();
  const offMap = (e: End) => typeof e === 'string' && !!places.get(e)?.off_map;

  const add = (p: End, q: End, on: string, who: string[], road?: string, points?: Point[]) => {
    const [a, b] = key(p, q),
      id = `${a}~${b}`;
    if (!out.has(id)) out.set(id, { id, a, b, on, roads: [], who: [], zones: [] });
    const s = out.get(id)!;
    s.who = order.filter((w) => s.who.includes(w) || who.includes(w));
    if (road && !s.roads.includes(road)) s.roads.push(road);
    for (const [x, y] of [at.get(a)!, ...(points ?? []), at.get(b)!]) {
      const zone = zones.find((z) => inside(x, y, z.shapes))?.id;
      if (zone && !s.zones.includes(zone)) s.zones.push(zone);
    }
    if (points?.length) s.points = points;
  };

  for (const r of [...world.routes, ...world.lanes]) {
    const { from, to } = r;
    if (!from || !to) continue;
    const who = [
      ...ways.filter((w) => !shared.has(w) || !(privately.has(from) || privately.has(to))),
      ...guilds.filter((g) => g.roads.has(key(from, to).join('~'))).map((g) => g.id),
    ];
    const flies = !(offMap(from) || offMap(to) || round.has(from) || round.has(to)),
      way: End[] = [from, ...r.ids, to];
    const lost = way.find((end) => !at.has(end));
    if (lost !== undefined)
      throw new Error(`world-map.json: the road from ${from} to ${to} goes by ${lost}, which isn't on the map.`);
    for (let i = 1; i < way.length; i++) {
      const [p, q] = [way[i - 1], way[i]];
      if (offMap(p) || offMap(q)) continue; // the lane goes on past the map's edge, and nobody has counted how far
      const wet = [p, q].flatMap((c) => (typeof c === 'number' ? (WATER[circles.get(c)!.look] ?? []) : []))[0];
      add(p, q, wet ?? 'land', flies && !never.has(p) && !never.has(q) ? [...who, 'winga'] : who, `${from}~${to}`);
    }
  }
  for (const [p, q] of mail.flights) {
    const [a, b] = key(p, q);
    if (!at.has(a) || !at.has(b))
      throw new Error(`travel.json: the flight ${p} to ${q} of winga_mail names a place the map doesn't have.`);
    if (out.has(`${a}~${b}`)) throw new Error(`travel.json: the flight ${p} to ${q} of winga_mail is a road already.`);
    add(a, b, 'air', ['winga'], undefined, flightPoints(at.get(a)!, at.get(b)!, mail.flight_px));
  }
  for (const id of travel.ashore) {
    const s = out.get(id);
    if (!s || !Object.values(WATER).includes(s.on))
      throw new Error(`travel.json: ashore names ${id}, which is no stretch on the water.`);
    s.on = 'land';
  }
  return [...out.values()].sort((s, t) => before(s.a, t.a) || before(s.b, t.b));
}

/** world/paths.json as it is written: one stretch per line. */
export const pathsText = (rows: Path[]): string =>
  `{\n "_about": [\n${ABOUT.map((a) => `  ${JSON.stringify(a)}`).join(',\n')}\n ],\n "format": 1,\n "paths": [\n${rows
    .map((r) => `  ${oneLine(r)}`)
    .join(',\n')}\n ]\n}\n`;
