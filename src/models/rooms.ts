// How a room looks: its walls, its floor and its ceiling (`surfaces`), its windows and doors (`openings`), the
// guards who stand in it (`posts`), and where it has no floor (`holes`). They are lists of models/places/<view>.json,
// beside its furniture. The format is in models/README.md. No screen code, and nothing here reads a file.
import { BASIS, type Basis, type Place, type V2, type V3 } from './model.ts';

export const PARTS = ['walls', 'skirting', 'floor', 'ceiling'] as const;
export const LOOKS = ['plaster', 'planks', 'tiles', 'stone', 'wood', 'painted'] as const;
/** What is painted or laid all over it. */
export const PATTERNS = ['flowers', 'fish'] as const;
export interface Surface {
  id: string;
  /** Left out, it is so in every room of the view that has no line of its own. */
  room?: string;
  part: (typeof PARTS)[number];
  look: (typeof LOOKS)[number];
  /** `rrggbb`. */
  colour: string;
  pattern?: { what: (typeof PATTERNS)[number]; colour: string };
  /** Metres: how high a skirting is, or how far over the floor a ceiling. */
  high?: number;
  basis: Basis;
  source: string;
}
export interface Opening {
  id: string;
  kind: 'window' | 'door';
  model: string;
  /** One room, for the outside wall of it, or the two that a door joins. */
  rooms: string[];
  /** On the inside of an outside wall, or in the middle of the wall between two rooms, in the units of the view. */
  at: V2;
  up?: number;
  /** Wide, high and deep, in metres: as large as its model. */
  size: V3;
  /** How high its round top is, in metres. Left out, it is straight. */
  arch?: number;
  /** A door that nobody opens, because nothing tells what is behind it. */
  shut?: true;
  /** The door of drafts/sides.json that it is. */
  door?: string;
  /** Where its front looks: into its room, or into the first of the two. */
  faces: number;
  basis: Basis;
  source: string;
}
/** A guard who stands in a room. */
export interface Post {
  id: string;
  /** One of the guards in models/folk.json. */
  guard: string;
  room: string;
  at: V2;
  faces: number;
  basis: Basis;
  source: string;
}
/** Where a room has no floor, so that one sees and falls into the room under it, whose ceiling is open there too. */
export interface Hole {
  id: string;
  room: string;
  /** Its corners, in the units of the view. */
  area: V2[];
  /** The room under it. That view has the same frame, so the corners are the same spots there. */
  below: { view: string; room: string };
  basis: Basis;
  source: string;
}
/** What the rest of the Atlas knows about the rooms of one view. */
export interface Rooms {
  areas: Map<string, V2[]>;
  metres: number;
  joins: { rooms: string[]; at: V2 }[];
  /** Its doors that aren't stairs, with where they are. */
  doors: { id: string; at: V2 }[];
  guards: Set<string>;
  /** The rooms of the other views, by the view's id. */
  others: Map<string, Map<string, V2[]>>;
}

/** What a room has: its own line, or the one of the whole view. */
export const surfaceOf = (p: Pick<Place, 'surfaces'>, room: string, part: Surface['part']): Surface | undefined =>
  p.surfaces?.find((s) => s.part === part && s.room === room) ??
  p.surfaces?.find((s) => s.part === part && s.room === undefined);

const HEX = /^[0-9a-f]{6}$/;
const far = (a: V2, b: V2): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const inside = ([x, y]: V2, area: V2[]): boolean =>
  area.reduce((is, [ax, ay], i) => {
    const [bx, by] = area[(i + 1) % area.length];
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !is : is;
  }, false);
/** The way something looks, as a step on the ground. */
export const step = (faces: number): V2 => {
  const a = (faces * Math.PI) / 180;
  return [Math.round(Math.sin(a) * 1000) / 1000 || 0, Math.round(-Math.cos(a) * 1000) / 1000 || 0];
};
const strange = (x: object, known: string[]): string[] =>
  Object.keys(x)
    .filter((k) => !known.includes(k))
    .map((k) => `has "${k}", which nobody reads`);
const two = (v: unknown, n = 2): boolean => Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x));

/** What is wrong with them. `things` are looked at too, because nothing may stand in front of a door. */
export function roomProblems(p: Place, models: string[], rooms: Rooms): string[] {
  const out: string[] = [],
    { surfaces = [], openings = [], posts = [], holes = [] } = p,
    all = [...surfaces, ...openings, ...posts, ...holes],
    ids = [...all, ...p.things].map((x) => x.id);
  for (const id of new Set(all.map((x) => x.id)))
    if (ids.filter((x) => x === id).length > 1) out.push(`has "${id}" twice`);
  const told = (x: { id: string; basis: Basis; source: string }, bad: string[]): void => {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(x.id)) bad.push('needs an id of small letters, numbers and hyphens');
    if (!BASIS.includes(x.basis) || !x.source) bad.push('needs a basis and a source');
    out.push(...bad.map((b) => `${x.id}: ${b}`));
  };
  for (const s of surfaces) {
    const bad = strange(s, ['id', 'room', 'part', 'look', 'colour', 'pattern', 'high', 'basis', 'source']);
    if (s.room !== undefined && !rooms.areas.has(s.room)) bad.push(`there is no room called "${s.room}"`);
    if (!PARTS.includes(s.part)) bad.push(`"part" is one of ${PARTS.join(', ')}`);
    if (!LOOKS.includes(s.look)) bad.push(`"look" is one of ${LOOKS.join(', ')}`);
    if (!HEX.test(s.colour)) bad.push('needs its "colour" as six digits, such as 8f2436');
    if (s.pattern && !(PATTERNS.includes(s.pattern.what) && HEX.test(s.pattern.colour)))
      bad.push(`a "pattern" has a colour and is one of ${PATTERNS.join(', ')}`);
    const high = s.part === 'skirting' || s.part === 'ceiling';
    if (high !== (s.high ?? 0) > 0) bad.push('a skirting and a ceiling say how "high" they are, and nothing else does');
    if (surfaces.some((o) => o !== s && o.part === s.part && o.room === s.room))
      bad.push(`its room has two lines about its ${s.part}`);
    told(s, bad);
  }
  if (surfaces.length)
    for (const room of rooms.areas.keys())
      for (const part of ['walls', 'floor', 'ceiling'] as const)
        if (!surfaceOf(p, room, part)) out.push(`${room}: nothing says how its ${part} looks`);

  for (const o of openings) {
    const bad = strange(o, [
        'id',
        'kind',
        'model',
        'rooms',
        'at',
        'up',
        'size',
        'arch',
        'door',
        'shut',
        'faces',
        'basis',
        'source',
      ]),
      square = [0, 90, 180, 270].includes(o.faces),
      areas = (o.rooms ?? []).map((r) => rooms.areas.get(r));
    if (!['window', 'door'].includes(o.kind)) bad.push('is a window or a door');
    if (!models.includes(o.model)) bad.push(`there is no model called "${o.model}"`);
    if (!two(o.size, 3) || o.size.some((v) => v <= 0)) bad.push('needs a "size" of three numbers over 0');
    else if (o.arch !== undefined && !(o.arch > 0 && o.arch < o.size[1]))
      bad.push('its "arch" is a part of its height');
    if (o.shut !== undefined && !(o.shut === true && o.kind === 'door' && o.rooms?.length === 1 && !o.door))
      bad.push('only a door of one room that leads nowhere is "shut"');
    if (!square) bad.push('"faces" is 0, 90, 180 or 270');
    if (![1, 2].includes(o.rooms?.length) || areas.some((a) => !a)) bad.push('needs one or two rooms of its view');
    else if (!two(o.at)) bad.push('needs two numbers in "at"');
    else if (square) {
      const [dx, dy] = step(o.faces),
        ahead = (n: number): V2 => [o.at[0] + dx * n, o.at[1] + dy * n];
      if (areas.length === 1) {
        // Just in front of it is its room, just behind it is none.
        if (!inside(ahead(1.5), areas[0]!) || inside(ahead(-1.5), areas[0]!))
          bad.push(`isn't on a wall of ${o.rooms[0]} that it looks away from`);
        else if (
          inside(ahead(-12), [...rooms.areas.values()].find((a) => a !== areas[0] && inside(ahead(-12), a)) ?? [])
        )
          bad.push('is in a wall between two rooms, so it needs both');
      } else {
        if (!rooms.joins.some((j) => far(j.at, o.at) < 6 && o.rooms.every((r) => j.rooms.includes(r))))
          bad.push(`${o.rooms.join(' and ')} don't meet there in drafts/sides.json`);
        if (!inside(ahead(12), areas[0]!)) bad.push(`doesn't look into ${o.rooms[0]}`);
      }
      if (o.door !== undefined) {
        const door = rooms.doors.find((d) => d.id === o.door);
        if (!door) bad.push(`the view has no door called "${o.door}"`);
        else if (far(door.at, o.at) > 8) bad.push(`is far from the door "${o.door}" of drafts/sides.json`);
      }
      for (const other of openings)
        if (
          other.id > o.id &&
          (other.faces - o.faces) % 180 === 0 &&
          Math.abs((other.at[0] - o.at[0]) * dx + (other.at[1] - o.at[1]) * dy) < 12 &&
          Math.abs((other.at[0] - o.at[0]) * dy - (other.at[1] - o.at[1]) * dx) * rooms.metres <
            (other.size[0] + o.size[0]) / 2
        )
          bad.push(`is in the same place as ${other.id}`);
      // Nobody can open a door that something stands in front of, 0.6 metres deep.
      if (o.kind === 'door' && o.size)
        for (const t of p.things)
          if (t.at && t.size && (t.up ?? 0) < 2 && !['paper', 'platform', 'rug', 'stairs'].includes(t.kind)) {
            const [w, d] = t.faces % 180 ? [t.size[2], t.size[0]] : [t.size[0], t.size[2]],
              [x, y] = [(t.at[0] - o.at[0]) * rooms.metres, (t.at[1] - o.at[1]) * rooms.metres],
              [along, away] = dx ? [y, x] : [x, y],
              [long, deep] = dx ? [d, w] : [w, d];
            if (Math.abs(along) < (o.size[0] + long) / 2 && Math.abs(away) < 0.6 + (areas.length - 1) * 0.3 + deep / 2)
              bad.push(`${t.id} stands in front of it`);
          }
    }
    told(o, bad);
  }
  if (openings.length) {
    for (const j of rooms.joins)
      if (!openings.some((o) => o.kind === 'door' && o.rooms.length === 2 && j.rooms.every((r) => o.rooms.includes(r))))
        out.push(`${j.rooms.join(' and ')} meet, and there is no door between them`);
    for (const d of rooms.doors)
      if (openings.filter((o) => o.door === d.id).length !== 1) out.push(`the door "${d.id}" needs one opening`);
  }
  for (const s of posts) {
    const bad = strange(s, ['id', 'guard', 'room', 'at', 'faces', 'basis', 'source']),
      area = rooms.areas.get(s.room);
    if (!rooms.guards.has(s.guard)) bad.push(`models/folk.json has no guard called "${s.guard}"`);
    if (!(s.faces >= 0 && s.faces < 360)) bad.push('needs "faces", from 0 (north) to 359');
    if (!area) bad.push(`there is no room called "${s.room}"`);
    else if (!two(s.at) || !inside(s.at, area)) bad.push(`stands outside of ${s.room}`);
    told(s, bad);
  }
  for (const h of holes) {
    const bad = strange(h, ['id', 'room', 'area', 'below', 'basis', 'source']),
      area = rooms.areas.get(h.room),
      below = rooms.others.get(h.below?.view)?.get(h.below?.room);
    if (!area) bad.push(`there is no room called "${h.room}"`);
    if (!below) bad.push('needs the room "below" it, with its view');
    if (!(h.area?.length > 2 && h.area.every((q) => two(q)))) bad.push('needs three corners or more in "area"');
    else {
      if (area && !h.area.every((q) => inside(q, area))) bad.push(`reaches out of ${h.room}`);
      if (below && !h.area.every((q) => inside(q, below))) bad.push(`isn't over ${h.below.room}`);
      for (const t of [...p.things.filter((t) => !t.up && t.kind !== 'stairs'), ...posts])
        if (t.at && t.room === h.room && inside(t.at, h.area)) bad.push(`${t.id} would fall into it`);
    }
    told(h, bad);
  }
  return out;
}
