// Turns the items into SVG. Everything here is a string of markup; map.ts puts it on the page and listens to it.
import { CLOSED, nameOf, nameOfLayout, spotOf, type View } from '../../atlas/actions.ts';
import { allDistricts, heart, isDistrict } from '../../atlas/districts.ts';
import { allGates, roadLine, smallRoadLine, type Gate } from '../../atlas/gates.ts';
import {
  PARTS,
  SPOTS,
  keyOf,
  layoutList,
  same,
  splitKey,
  type Atlas,
  type Item,
  type Key,
  type Point,
} from '../../atlas/model.ts';
import { alone, standsIn, type Go } from '../../atlas/enter.ts';
import type { Second } from '../../atlas/pixel/inside.ts';
import { privateOnly, type Travel } from '../../atlas/travel.ts';
import type { World } from './app.ts';

export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const ZONE_COLOURS: Record<string, Record<string, string>> = {
  kind: {
    fresh: '#38b6d8',
    salt: '#2456b8',
    highland: '#a08a78',
    swamp: '#4b6b2c',
    open: '#e0b83e',
    forest: '#2f8f46',
  },
  hash: { 1: '#b5121b', 2: '#e2571c', 3: '#f0a13a', 4: '#f3d58a', 5: '#f7f0d8' },
  nature: { 1: '#f2d15c', 2: '#ef8a2b', 3: '#c22a1f' },
  bandits: { 1: '#f2d15c', 2: '#ef8a2b', 3: '#c22a1f' },
};
const PART_COLOURS: Record<string, string> = {
  ground: '#cdbf9d',
  districts: '#8f6ad8',
  ways: '#fff3cf',
  walls: '#3a3230',
  buildings: '#c65b3c',
  water: '#4aa8dc',
  river: '#4aa8dc',
  canal: '#4aa8dc',
  dock: '#c9a26b',
  quay: '#c9a26b',
  boardwalk: '#c9a26b',
  bridge: '#c9a26b',
  island: '#9fb86a',
  green: '#8fbf5a',
  field: '#b8b04a',
  stairs: '#e8a35a',
  trail: '#d9c08a',
  'main-street': '#ffd34d',
  'main-road': '#ffd34d',
  'ring-road': '#ffd34d',
  ruin: '#8d867c',
  'ruined-house': '#8d867c',
  'bandit-camp': '#b5342a',
  lighthouse: '#f2f2f2',
};
const colourOf = (part: string, kind: unknown) => PART_COLOURS[String(kind)] ?? PART_COLOURS[part] ?? '#999';

/** A picture of public/data/ over the whole of a map. */
export const picture = ({ base }: { base: string }, file: string, [w, h]: Point, cls = ''): string =>
  `<image class="${cls}" href="${esc(`${base}/data/${file}`)}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;
export const linePath = (points: Point[], closed: boolean): string =>
  points.length ? `M${points.map((p) => p.join(' ')).join('L')}${closed ? 'Z' : ''}` : '';
export const ringsPath = (rings: Point[][]): string => rings.map((r) => linePath(r, true)).join('');

export interface Look {
  selected: Key | null;
  year: number | null;
  zoneBy: string;
  districts: boolean;
  /** The icons a press goes in at, while the Detailed View is on. */
  ways?: ReadonlyMap<Key, Go>;
}
/** Neighbouring districts get colours that are easy to tell apart. */
const DISTRICT_COLOURS = ['#e8563a', '#4f7be0', '#f0c23c', '#a04fc4', '#35b8b0', '#f28a30', '#ef7ab8', '#6fbf4a'];
const districtColour = (n: number) => DISTRICT_COLOURS[n % DISTRICT_COLOURS.length];

const at = ([x, y]: Point) => `transform="translate(${x} ${y})"`;
const chosen = (look: Look, key: Key) => (look.selected === key ? ' is-selected' : '');

const DOOR = '<path d="M-5 6V-3A5 5 0 0 1 5-3V6Z"/>';
/** An icon that can be entered: a building is a door, and a town keeps its shape, larger, with a door in it. */
const wayIn = (cls: string, inside: string): string =>
  /landmark|place/.test(cls)
    ? DOOR
    : `<g transform="scale(1.4)">${inside || '<circle r="5"/>'}</g><path class="pin__door" d="M-2.6 4V-1.2A2.6 2.6 0 0 1 2.6-1.2V4Z"/>`;
function pin(key: Key, item: Item, p: Point, cls: string, name: string, look: Look, inside = ''): string {
  const way = look.ways?.has(key),
    official = way ? wayIn(cls, inside) : inside || '<circle r="5"/>';
  return (
    `<g class="pin ${cls}${way ? ' pin--way' : ''}${chosen(look, key)}" data-key="${esc(key)}" ${at(p)}><g class="fix"><circle class="hit" r="15"/>${official}` +
    `<text x="${way ? 11 : 9}" y="4">${esc(name)}</text></g><title>${esc(name)}${way ? ': press to go in, hold to select' : ''}</title></g>`
  );
}
/** A named spot that is only there to read: it can't be picked or moved. */
export const name = (p: Point, words: string): string =>
  `<g class="pin pin--place pin--still" ${at(p)}><g class="fix"><circle r="5"/><text x="9" y="4">${esc(words)}</text></g></g>`;
/** A door to another view of the same place: a press goes through it. */
export const door = (p: Point, view: string, words: string): string =>
  `<g class="pin pin--door" data-door="${esc(view)}" ${at(p)}><g class="fix"><circle class="hit" r="15"/>${DOOR}<text x="9" y="4">${esc(words)}</text></g><title>${esc(words)}: press to go through</title></g>`;

export function zones(atlas: Atlas, look: Look): string {
  const colours = ZONE_COLOURS[look.zoneBy] ?? ZONE_COLOURS.kind;
  return atlas
    .all('zones')
    .map(([key, z]) => {
      const label = z.label as Point;
      return (
        `<g class="zone${chosen(look, key)}" data-key="${esc(key)}"><path d="${ringsPath(z.shapes as Point[][])}" fill="${colours[String(z[look.zoneBy])] ?? '#999'}"/>` +
        `<g ${at(label)}><g class="fix"><text class="zone__name" text-anchor="middle">${esc(z.name)}</text></g></g></g>`
      );
    })
    .join('');
}

/** A gate, or a dock, as an opening in a wall. */
const GATE = '<path d="M-7 6V-1A7 7 0 0 1 7-1V6H3V-1A3 3 0 0 0-3-1V6Z"/>';
const gateClass = (g: Item) => `pin--gate${g.kind === 'dock' ? ' pin--dock' : ''}`;

/** The roads and lanes, from gate to gate, dashed where only private boats go. `inside` is the town whose layout is open:
 *  its own gates are drawn there, where they can be moved. */
export function roads(atlas: Atlas, world: World, travel: Travel, look: Look, inside: View): string {
  const lines = [...world.routes, ...world.lanes].map(
    (r) =>
      `<path class="road${privateOnly(travel, r) ? ' road--private' : ''}" d="${linePath(roadLine(atlas, r), false)}"/>`,
  );
  const gates = allGates(atlas)
    .filter(([key]) => layoutList(splitKey(key).list)?.place !== inside)
    .map(
      ([, g]: [string, Gate]) =>
        `<g class="pin ${gateClass(g)} pin--still" ${at(g.at)}><g class="fix">${GATE}<text x="10" y="4">${esc(g.name)}</text></g></g>`,
    );
  const dots = atlas
    .all('circles')
    .map(([key, c]) =>
      pin(
        key,
        c,
        spotOf(c)!,
        'pin--circle',
        String(c.id),
        look,
        `<circle r="4.5" fill="${world.looks[String(c.look)] ?? '#fff'}"/>`,
      ),
    );
  return lines.join('') + dots.join('') + gates.join('');
}
/** The districts of every kingdom and city on the world map. They are changed in the town's own layout. */
export function districts(atlas: Atlas): string {
  const seen: Record<string, number> = {};
  return allDistricts(atlas)
    .map(([key, d]) => {
      const { list } = splitKey(key),
        n = (seen[list] = (seen[list] ?? -1) + 1);
      return (
        `<g class="district${d.basis === 'proposed' ? ' is-proposed' : ''}"><path d="${linePath(d.points, true)}" fill="${districtColour(n)}"/>` +
        `<g ${at(heart(d.points))}><g class="fix"><text class="zone__name" text-anchor="middle">${esc(d.name)}</text></g></g></g>`
      );
    })
    .join('');
}
/** The small roads to the villages that no road between towns reaches. */
export const smallRoads = (atlas: Atlas, world: World): string =>
  (world.small_roads ?? [])
    .map((r) => `<path class="road road--small road--${r.kind}" d="${linePath(smallRoadLine(atlas, r), false)}"/>`)
    .join('');

export function places(atlas: Atlas, look: Look, second: Second): Record<string, string> {
  const out: Record<string, string> = { cities: '', villages: '', pois: '', landmarks: '', unnamed: '' };
  const group: Record<string, string> = {
    city: 'cities',
    village: 'villages',
    poi: 'pois',
    landmark: 'landmarks',
    water: 'pois',
  };
  const shape: Record<string, string> = {
    city: '<rect x="-6" y="-6" width="12" height="12" rx="2"/>',
    poi: '<path d="M0-7 7 0 0 7-7 0Z"/>',
    water: '<path d="M0-7 7 0 0 7-7 0Z"/>',
    landmark: '<circle r="4"/>',
    village: '<circle r="5"/>',
  };
  for (const [key, p] of atlas.all('places')) {
    const kind = String(p.kind);
    out[group[kind] ?? 'pois'] += pin(key, p, spotOf(p)!, `pin--${kind}`, String(p.name), look, shape[kind]);
  }
  for (const [key, p] of atlas.all('unnamed'))
    out.unnamed += pin(key, p, spotOf(p)!, 'pin--unnamed', '?', look, '<circle r="5"/>');
  // A lighthouse stands by itself, with no road or town around it that leads there.
  if (look.ways)
    for (const s of alone(second)) out.pois += door(s.at, s.id, `${nameOfLayout(atlas, s.of)}: its lighthouse`);
  return out;
}

export function notes(atlas: Atlas, view: View, look: Look): string {
  return atlas
    .all('notes')
    .filter(([, n]) => n.view === view)
    .map(([key, n]) =>
      pin(
        key,
        n,
        n.at as Point,
        'pin--note',
        String(n.text || 'Note').slice(0, 40),
        look,
        '<path d="M-7-7H7V7H0L-7 7Z"/>',
      ),
    )
    .join('');
}

const stands = (item: Item, year: number | null) =>
  year === null ||
  ((typeof item.from !== 'number' || item.from <= year) && (typeof item.to !== 'number' || item.to >= year));

export function layout(atlas: Atlas, id: string, look: Look, second: Second): string {
  const out: string[] = [],
    seen = new Set<unknown>();
  let shown = 0;
  for (const part of PARTS) {
    for (const [key, it] of atlas.all(`layout:${id}/${part}`)) {
      if (it.ref) seen.add(it.ref);
      if (!stands(it, look.year)) continue;
      if (isDistrict(key, it) && !look.districts) continue;
      const district = look.districts && part === 'districts' && (it.kind === 'district' || it.kind === 'level');
      if (SPOTS.includes(part)) {
        if (!Array.isArray(it.at)) continue;
        // A gate stands for the way out on the same spot.
        if (part === 'exits' && atlas.all(`layout:${id}/gates`).some(([, g]) => same(g.at, it.at))) continue;
        const place = typeof it.ref === 'string' ? atlas.get(keyOf('places', it.ref)) : undefined;
        const n = place?.n ? `${String(place.n)}. ` : '';
        out.push(
          pin(
            key,
            it,
            it.at as Point,
            part === 'exits' ? 'pin--exit' : part === 'gates' ? gateClass(it) : 'pin--place',
            n + nameOf(atlas, key, it),
            look,
            part === 'exits' ? '<path d="M-6 6 0-7 6 6Z"/>' : part === 'gates' ? GATE : undefined,
          ),
        );
        continue;
      }
      const points = it.points as Point[],
        closed = typeof it.closed === 'boolean' ? it.closed : CLOSED.includes(part);
      const d = linePath(points, closed),
        colour = district ? districtColour(shown++) : colourOf(part, it.kind);
      const guess = it.basis === 'proposed' ? ' is-proposed' : '';
      const area = closed && part !== 'ways' && part !== 'walls'; // a ring road or a wall that closes is still a line
      out.push(
        `<g class="part part--${part}${district ? ' part--district' : ''}${area ? ' is-area' : ''}${guess}${chosen(look, key)}" data-key="${esc(key)}"><path class="hit" d="${d}"/>` +
          `<path class="part__line" d="${d}" ${area ? `fill="${colour}" stroke="${colour}"` : `stroke="${colour}"`}/><title>${esc(nameOf(atlas, key, it))}</title>` +
          (part === 'districts' && it.name
            ? `<g ${at(district ? heart(points) : middle(points))}><g class="fix"><text class="zone__name" text-anchor="middle">${esc(it.name)}</text></g></g>`
            : '') +
          '</g>',
      );
    }
  }
  if (look.ways)
    for (const s of alone(second)) {
      const spot = s.of === id && standsIn(atlas, id, s);
      if (spot) out.push(door(spot, s.id, 'Its lighthouse'));
    }
  // Landmarks of this place that its layout doesn't have yet, where the layout is measured on the world map.
  const space = atlas.frame(id)?.space;
  if (space === 'world')
    for (const [key, p] of atlas.all('places'))
      if (p.in === id && !seen.has(p.id)) out.push(pin(key, p, spotOf(p)!, 'pin--landmark', String(p.name), look));
  return out.join('');
}
export function middle(points: Point[]): Point {
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** The rings of a shape a person can reshape: a zone's borders, or one line or area of a layout. */
export function ringsOf(key: Key, item: Item | undefined): { rings: Point[][]; closed: boolean } | null {
  if (!item) return null;
  if (Array.isArray(item.shapes)) return { rings: item.shapes as Point[][], closed: true };
  const part = layoutList(splitKey(key).list)?.part ?? '';
  return Array.isArray(item.points)
    ? {
        rings: [item.points as Point[]],
        closed: typeof item.closed === 'boolean' ? item.closed : CLOSED.includes(part),
      }
    : null;
}
/** Handles on a selected shape: a round one on each corner, a small one between two corners that adds a corner.
 *  Corners closer than a finger on the screen wait until the map is zoomed in. */
export function handles(key: Key, item: Item | undefined, k: number, corner: string | null): string {
  const shape = ringsOf(key, item);
  if (!shape) return '';
  let out = '';
  shape.rings.forEach((ring, r) => {
    let last: Point | null = null;
    ring.forEach((p, i) => {
      const id = `${r},${i}`,
        next = ring[i + 1] ?? (shape.closed ? ring[0] : null);
      const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) * k;
      if (!last || gap(last, p) > 11 || id === corner) {
        last = p;
        out += `<g class="corner${id === corner ? ' is-selected' : ''}" data-corner="${id}" ${at(p)}><g class="fix"><circle class="hit" r="13"/><circle r="5.5"/></g></g>`;
      }
      if (next && gap(p, next) > 40)
        out += `<g class="corner corner--new" data-between="${id}" ${at([(p[0] + next[0]) / 2, (p[1] + next[1]) / 2])}><g class="fix"><circle class="hit" r="11"/><circle r="3.5"/></g></g>`;
    });
  });
  return out;
}
