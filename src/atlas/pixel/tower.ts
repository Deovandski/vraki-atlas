// The floors of Sanbi Castle's three towers, seen from above: round rooms after Deovandski's floor plan of a tower (Kingdoms.md › Sanbi's
// Castle) and Volumes 1 to 3. The rooms are in drafts/sides.json, and everything in them is models/places/: it is only drawn here.
import southwest1 from '../../../models/places/sanbi-castle-southwest.json' with { type: 'json' };
import southwest2 from '../../../models/places/sanbi-castle-southwest-2.json' with { type: 'json' };
import southwest3 from '../../../models/places/sanbi-castle-southwest-3.json' with { type: 'json' };
import southwest4 from '../../../models/places/sanbi-castle-southwest-4.json' with { type: 'json' };
import south1 from '../../../models/places/sanbi-castle-south.json' with { type: 'json' };
import south2 from '../../../models/places/sanbi-castle-south-2.json' with { type: 'json' };
import south3 from '../../../models/places/sanbi-castle-south-3.json' with { type: 'json' };
import south4 from '../../../models/places/sanbi-castle-south-4.json' with { type: 'json' };
import southeast1 from '../../../models/places/sanbi-castle-southeast.json' with { type: 'json' };
import southeast2 from '../../../models/places/sanbi-castle-southeast-2.json' with { type: 'json' };
import southeast3 from '../../../models/places/sanbi-castle-southeast-3.json' with { type: 'json' };
import southeast4 from '../../../models/places/sanbi-castle-southeast-4.json' with { type: 'json' };
import ground from '../../../models/shapes/tower-stairs-first.json' with { type: 'json' };
import upper from '../../../models/shapes/tower-stairs.json' with { type: 'json' };
import top from '../../../models/shapes/tower-stairs-top.json' with { type: 'json' };
import type { Place, Shape, Sheet, Thing, Tube } from '../../models/model.ts';
import { surfaceOf } from '../../models/rooms.ts';
import type { Point } from '../model.ts';
import type { Canvas } from './canvas.ts';
import { CELL, THINGS, blank, furnish, open, put, rect, shade, tiles, type Drawn, type Grid } from './castle.ts';
import type { Room } from './inside.ts';

const PLACES = [southwest1, southwest2, southwest3, southwest4, south1, south2, south3, south4, southeast1, southeast2, southeast3, southeast4] as unknown as Place[];
const FLIGHTS = [ground, upper, top] as unknown as Shape[];
/** The middle of the tower, and how far out its wall reaches: 4 metres. */
const MIDDLE: Point = [320, 204], OUT = 188;

const within = ([x, y]: Point, area: Point[]): boolean => area.reduce((is, [ax, ay], i) => { const [bx, by] = area[(i + 1) % area.length]; return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !is : is; }, false);
/** Fills an outline of the picture, dot by dot. */
function fill(c: Canvas, area: Point[], colour: string): void {
  const [xs, ys] = [area.map((p) => p[0]), area.map((p) => p[1])];
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) if (within([x + 0.5, y + 0.5], area)) rect(c, x, y, 1, 1, colour);
}
const line = ([ax, ay]: Point, [bx, by]: Point, f: (x: number, y: number, i: number) => void): void => { const many = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))) || 1; for (let i = 0; i <= many; i++) f(Math.round(ax + ((bx - ax) * i) / many), Math.round(ay + ((by - ay) * i) / many), i); };

/** The steps of one flight as outlines on the picture, from the first to the last, and its rails. */
function flight(t: Thing, metres: number): { steps: Point[][]; rails: { id: string; path: [number, number, number][] }[]; wood: string; blue: string } {
  const shape = FLIGHTS.find((s) => s.id === t.model)!, on = (x: number, z: number): Point => [t.at![0] + x / metres, t.at![1] + z / metres], paint = (id: string) => shape.paints.find((p) => p.id === id)!.colour;
  return { steps: (shape.parts.filter((p) => p.id.startsWith('step-')) as Sheet[]).map((p) => p.outline.map(([x, z]) => on(x, z))), rails: (shape.parts.filter((p) => p.form === 'tube') as Tube[]).map((p) => ({ id: p.id, path: p.path.map(([x, y, z]) => [...on(x, z), y] as [number, number, number]) })), wood: paint('step-wood'), blue: paint('rail-blue') };
}
/** How many steps of a flight are drawn whole: up to where one can walk under the rest. */
const WHOLE = 10;
/** The way up. The first half is whole, and of the rest one sees where it goes, because it is over one's head. */
function up(c: Canvas, t: Thing, metres: number): void {
  const { steps, rails, wood, blue } = flight(t, metres);
  steps.forEach((s, n) => {
    if (n < WHOLE) { const k = shade(wood, 0.85 + n * 0.055); fill(c, s, k); line(s[0], s[1], (x, y) => rect(c, x, y, 1, 1, shade(k, 0.6))); return; }
    line(s[1], s[2], (x, y, i) => { if (i % 4 < 2) rect(c, x, y, 1, 1, '6b4326'); }); line(s[0], s[3], (x, y, i) => { if (i % 4 < 2) rect(c, x, y, 1, 1, '6b4326'); });
    if (n === WHOLE) line(s[0], s[1], (x, y) => rect(c, x, y, 2, 2, '4a2d18')); if (n === steps.length - 1) line(s[3], s[2], (x, y, i) => { if (i % 4 < 2) rect(c, x, y, 1, 1, '6b4326'); });
  });
  const high = steps.length ? 0.2 * WHOLE + 1 : 0;
  for (const r of rails.filter((q) => q.id.startsWith('rail-'))) r.path.slice(1).forEach((b, n) => { const a = r.path[n]; if (a[2] < high) line([a[0], a[1]], [b[0], b[1]], (x, y, i) => { rect(c, x - 1, y - 1, 2, 2, blue); if (i % 5 === 0) rect(c, x - 1, y + 1, 1, 3, 'dfe3e6'); }); });
}
/** The way down, through the opening in the floor: the steps come up out of the dark. */
function down(c: Canvas, t: Thing, metres: number, area: Point[], under: string): void {
  const { steps, wood } = flight(t, metres); fill(c, area, shade(under, 0.38));
  steps.forEach((s, n) => { const middle: Point = [(s[0][0] + s[2][0]) / 2, (s[0][1] + s[2][1]) / 2]; if (!within(middle, area)) return; const k = shade(wood, 0.35 + (0.75 * n) / steps.length); fill(c, s, k); line(s[0], s[1], (x, y) => rect(c, x, y, 1, 1, shade(k, 0.6))); });
}
/** The rail around the opening. It is drawn last, because it stands on this floor. */
function railing(c: Canvas, t: Thing, metres: number): void {
  const { rails, blue } = flight(t, metres);
  for (const r of rails.filter((q) => q.id.startsWith('railing'))) r.path.slice(1).forEach((b, n) => { const a = r.path[n]; line([a[0], a[1]], [b[0], b[1]], (x, y, i) => { if ((i + n) % 4 === 0) rect(c, x - 1, y + 1, 1, 4, 'dfe3e6'); }); line([a[0], a[1]], [b[0], b[1]], (x, y) => rect(c, x - 1, y - 1, 2, 2, blue)); });
}
/** Nobody walks through a rail, or up one flight and down the other. */
function fences(g: Grid, whole: [number, number], split: number): void {
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    const [dx, dy] = [x * CELL + 2 - MIDDLE[0], y * CELL + 2 - MIDDLE[1]], r = Math.hypot(dx, dy), a = ((Math.atan2(dx, -dy) * 180) / Math.PI + 380) % 360 - 20;
    if ((r > 113 && r < 120 && a > whole[0] && a < whole[1]) || (r > 113 && Math.abs(a - split) < 2.2)) g[y][x] = '#';
  }
}

/** One floor of a tower: a round room on the ground, and the landing with the rooms around it higher up. */
export function towerFloor(c: Canvas, view: string, metres: number, rooms: Room[]): Drawn {
  const place = PLACES.find((p) => p.view === view)!, g = blank('g'), lamps: Point[] = [], main = !place.holes, t = THINGS, stairs = place.things.find((q) => q.kind === 'stairs');
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    const at: Point = [x * CELL + 2, y * CELL + 2], room = rooms.findIndex((r) => within(at, r.area as Point[]));
    if (Math.hypot(at[0] - MIDDLE[0], at[1] - MIDDLE[1]) < OUT) g[y][x] = room < 0 ? '#' : String(room);
  }
  if (main) put(g, 71, 0, 18, 10, 'p');
  for (const o of place.openings ?? []) if (o.kind === 'door' && o.rooms.length === 2) { const n = Math.floor(o.size[0] / metres / CELL), k = String(rooms.findIndex((r) => r.id === o.rooms[0])), [x, y] = o.at.map((v) => Math.round(v / CELL)); if (o.faces % 180) put(g, x - 2, y - (n >> 1), 4, n, k); else put(g, x - (n >> 1), y - 3, n, 6, k); }
  tiles(c, g, rooms.map((r) => surfaceOf(place, r.id, 'floor')!), undefined, rooms.map((r) => surfaceOf(place, r.id, 'walls')!.colour));
  open(c, place, metres);
  const below = place.holes?.[0] && PLACES.find((p) => p.view === place.holes![0].below.view)!, came = below?.things.find((q) => q.kind === 'stairs');
  if (below && came) down(c, came, metres, place.holes![0].area as Point[], surfaceOf(below, place.holes![0].below.room, 'floor')!.colour);
  if (stairs) up(c, stairs, metres); if (came) railing(c, came, metres);
  fences(g, main ? [60, 118] : [-5, 68], main ? 58 : 34);
  furnish(c, place, metres, lamps);
  // Who is there: that isn't true for good, so it is only in the picture.
  if (view === 'sanbi-castle-southwest') t.person(c, 318, 214, 'f6f4ea');
  if (view === 'sanbi-castle-southeast') t.person(c, 312, 262, 'd7638b', 'd99a6c', '3b8bd0');
  return { grid: g, lamps };
}
