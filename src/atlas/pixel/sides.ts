// A second view of a place that is partly inside a mountain (drafts/sides.json): Gandew's inside, and Sundeath from outside.
// Seen from the front, and drawn from nothing but the list of its points, so the same list always gives the same picture.
import type { Item, Layout, Point } from '../model.ts';
import { Canvas, Mask, dice, walk } from './canvas.ts';
import { terraces } from './mountain.ts';
import { drift } from './nature.ts';
import { DUNES, GROUNDS } from './seasons.ts';
import { ROOFS, SPRITES, TREES, tree } from './sprites.ts';
import type { Scenery } from './scenery.ts';
import { lighthouseView } from './lighthouses.ts';
import { insideEmbassy } from './embassy.ts';
import { insidePalace } from './palace.ts';
import { castleFloor, castleGrounds, walkOf, type Drawn } from './castle.ts';
import { towerFloor } from './tower.ts';
import { insideTolerideme } from './tolerideme.ts';
import { access, floorsOf, joined, of, type Access, type Floor, type Room, type Second, type ViewDoor, measured } from './inside.ts';
import { SIZE, cells, type Looks, type ViewData, type ViewPoint } from './view.ts';

/** `of` is the place it is a view of. A building that many towns have is `shared` instead. */
export interface Side { id: string; of?: string; shared?: true; side: 'inside' | 'outside' | 'lighthouse' | 'embassy' | 'grounds' | 'floor' | 'tower'; basis: string; seen?: 'front' | 'cut'; at?: Point; coast?: Point; size?: Point;
  /** For a view that is one floor of a building: its number and name, and the view around it. */
  n?: number; name?: string; parent?: string; access?: Access }
export interface SidePoint { side: string; id: string; kind: string; name: string | null; basis: string; at: Point; to?: Point; access?: Access;
  /** One stairwell through every floor, like the elevators. A stair between two floors has `to` instead. */
  floors?: 'all' }
export interface SideData extends ViewData { of?: string; shared?: true; side: string; n?: number; name?: string; access?: Access; towns?: Record<string, Record<string, string | null>> }
interface Scene { street: Mask; floor: Mask; blocked: Mask; lamps: Point[]; exits: ViewData['exits']; tall: Record<string, number>; walk?: string[] }

/** The second views that lie under the sky: the others have no weather, no night and no seasons. */
export const OPEN_AIR: readonly string[] = ['outside', 'lighthouse', 'grounds'];
const plan = (draw: (c: Canvas, metres: number, rooms: Room[]) => Drawn) => (c: Canvas, _: SidePoint[], __: Layout, ___: Floor[], metres = 1, rooms: Room[] = []): Scene => { const { grid, lamps } = draw(c, metres, rooms), none = new Mask(c.w, c.h); return { street: none, floor: none, blocked: none, lamps, exits: [], tall: { gatehouse: 42, stairs: 0 }, walk: walkOf(grid) }; };
/** Sanbi Castle's views, by their ids. */
const CASTLE: Record<string, ReturnType<typeof plan>> = {
  'sanbi-castle-grounds': plan((c) => c.dyed(GROUNDS, () => castleGrounds(c))), 'sanbi-castle-1': plan((c, m) => castleFloor(c, 1, m)), 'sanbi-castle-2': plan((c, m) => castleFloor(c, 2, m)),
  ...Object.fromEntries(['southwest', 'south', 'southeast'].flatMap((t) => ['', '-2', '-3', '-4'].map((n) => `sanbi-castle-${t}${n}`)).map((id) => [id, plan((c, m, rooms) => towerFloor(c, id, m, rooms))])),
};

export function sideView(side: Side, second: Second, layout: Layout | undefined, looks: Looks, scenery: Scenery, year = false): { picture: Canvas; data: SideData } {
  const whose = side.shared ? { shared: side.shared } : { of: side.of };
  if (!side.shared && !layout) throw new Error(`drafts/sides.json: ${side.id} is a view of ${side.of}, which has no layout.`);
  if (side.side === 'lighthouse') { if (!side.at) throw new Error(`drafts/sides.json: ${side.id} has no "at".`); const { picture, data } = lighthouseView(side.id, side.at, layout!, looks, scenery, side.coast, year); return { picture, data: { ...data, ...whose, side: side.side } }; }
  const draw = ({ 'gandew-inside': insideGandew, 'sundeath-outside': outsideSundeath, embassy: insideEmbassy, 'forway-palace': insidePalace, 'tolerideme-castle': insideTolerideme, ...CASTLE } as Record<string, (c: Canvas, points: SidePoint[], layout: Layout, floors: Floor[], metres?: number, rooms?: Room[]) => Scene>)[side.id];
  if (!draw) throw new Error(`drafts/sides.json: ${side.id} has no drawing in src/atlas/pixel/sides.ts.`);
  const [W, H] = side.size ?? SIZE, c = new Canvas(W, H, year && OPEN_AIR.includes(side.side)), mine = second.points.filter((p) => p.side === side.id), floors = of(second.floors, side.id), doors = of(second.doors, side.id), size = measured(second, side.id), scene = draw(c, mine, layout!, floors, size.metres_per_unit, of(second.rooms, side.id));
  const list: ViewPoint[] = mine.map((p) => ({ id: p.id, ref: null, kind: p.kind, name: p.name, basis: p.basis, at: p.at, tall: scene.tall[p.id] ?? 20, ...access(p.access), ...(floorsOf(p, floors) && { floors: floorsOf(p, floors) }) })), none = new Mask(W, H);
  const ways: ViewDoor[] = doors.map((d) => {
    const at = d.point ? mine.find((p) => p.id === d.point)?.at : d.at;
    if (!at) throw new Error(`drafts/sides.json: door ${d.id} of ${side.id} needs a "point" of that view, or an "at".`);
    if (!d.point) return { id: d.id, at, to: d.to, ...(d.arrive && { arrive: d.arrive }), kind: d.kind ?? 'gate', name: d.name ?? null, tall: 24, ...access(d.access), basis: d.basis };
    return { id: d.id, point: d.point, at, to: d.to, ...(d.arrive && { arrive: d.arrive }), ...access(d.access), basis: d.basis };
  });
  return { picture: c, data: { format: 1, id: side.id, ...whose, side: side.side, status: 'draft', ...(side.seen && { seen: side.seen }), ...((side.side === 'inside' || side.side === 'embassy') && side.of && { parent: side.of }), ...(side.parent && { parent: side.parent }), ...(side.n !== undefined && { n: side.n }), ...(side.name && { name: side.name }), ...access(side.access), size: [W, H], frame: { space: 'side', from: [0, 0], scale: 1 }, ...size, points: list, exits: scene.exits, ...joined(ways, floors.map(({ view: _, ...f }) => ({ id: f.id, n: f.n, name: f.name, y: f.y, x: f.x, ...access(f.access), basis: f.basis })), []), ...plansOf(second, side.id), lamps: scene.lamps, ...(side.shared && { towns: townsOf(second, side.id) }), walk: scene.walk ?? cells({ street: scene.street, planks: none, water: none, blocked: scene.blocked, floor: scene.floor }) } };
}

/** The rooms of a floor, and where they open into each other. */
function plansOf(second: Second, id: string): Pick<ViewData, 'rooms' | 'joins'> {
  const rooms = of(second.rooms, id), joins = of(second.joins, id);
  return { ...(rooms.length && { rooms: rooms.map((r) => ({ id: r.id, name: r.name, kind: r.kind, area: r.area, ...access(r.access), basis: r.basis })) }), ...(joins.length && { joins: joins.map((j): [string, string, Point] => [...j.rooms, j.at]) }) };
}

/** The towns that have a shared building, and what is known of the one in each. */
function townsOf(second: Second, id: string): Record<string, Record<string, string | null>> {
  return Object.fromEntries(second.doors.filter((d) => d.to === id).map((d) => [d.view, { general: second.towns.find((t) => t.view === id && t.town === d.view)?.general ?? null }]));
}

/** Gandew cut open: a street with houses on every level, the elevators in the middle, stairs here and there, and the dungeons under the sand. */
function insideGandew(c: Canvas, points: SidePoint[], layout: Layout, levelsIn: Floor[]): Scene {
  const { w: W, h: H } = c, roll = dice('gandew inside'), blank = () => new Mask(W, H), lamps: Point[] = [];
  // The same mountain as the main view, from the same outlines, so the two fit over each other.
  const levels = ((layout.districts as (Item & { kind: string; points: Point[] })[] | undefined) ?? []).filter((d) => d.kind === 'level');
  const all = levels.flatMap((d) => d.points), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, k = 480 / (Math.max(...xs) - Math.min(...xs)), my = Math.min(...ys);
  const { floors, walls } = terraces(c, levels.map((d) => d.points.map(([x, y]): Point => [(x - mx) * k + W / 2, (y - my) * k + 128])), 'gandew'), cone = floors.or(walls);
  const wob = drift('gandew cut'), cut = cone.shrink(17).where((x, y) => y > 84 + 6 * wob(x * 4, 9) && y < 388);
  c.fill(cut.grow(2).not(cut), 'e8c58c'); c.fill(cut, '5a4030'); c.speckle(cut, ['503829', '644837', '4a3325'], 0.06, [3, 10], roll); c.speckle(cut, ['7a5a42'], 0.01, [1, 3], roll);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (cut.at(x, y)) { const v = y + 7 * Math.sin(x / 60) + 3 * Math.sin(x / 17); if (((v % 34) + 34) % 34 < 1.2) c.dot(x, y, '6e4f3a'); } // the layers of its rock
  const sand = cut.where((x, y) => y > 308 + 3 * Math.sin(x / 21) && y < 322 + 3 * Math.sin(x / 16)); c.fill(sand, 'd9a866'); c.speckle(sand, ['e8c07e', 'c49050'], 0.08, [2, 8], roll);

  // The halls. Each one is a long cave with a flat floor: houses at the back, the street in front of them.
  const street = blank(), floor = blank(), houses: (() => void)[] = [];
  const hall = (y: number, tall: number, l: number, r: number, look: { back: string; dark: string; floor: string; road: string }) => {
    const roof = drift(`gandew hall ${y}`), m = cut.shrink(5).where((x, yy) => x > l && x < r && yy <= y + 13 && yy > y - tall + 11 * roof(x * 3, 1) + 14 * Math.max(0, Math.abs((x - (l + r) / 2) / ((r - l) / 2)) ** 6));
    c.fill(m.grow(2).not(m), '3a281e'); c.fill(m, look.back); c.speckle(m, [look.dark], 0.05, [2, 7], roll);
    c.fill(m.where((x, yy) => !m.at(x, yy - 7)), look.dark); c.fill(m.where((x, yy) => !m.at(x, yy - 3)), '3a281e');
    const f = m.where((_x, yy) => yy >= y - 1), s = m.where((_x, yy) => yy >= y + 3 && yy <= y + 10);
    c.fill(f, look.floor); c.fill(s, look.road); c.speckle(s, ['ead4aa', 'c9a878'], 0.05, [1, 3], roll); c.fill(m.where((_x, yy) => yy === y + 13), '3a281e');
    for (let i = 0; i < m.on.length; i++) { if (f.on[i]) floor.on[i] = 1; if (s.on[i]) street.on[i] = 1; }
    return m;
  };
  const STONE = { back: '7d5c44', dark: '6b4c38', floor: 'b9806a', road: 'd9bf92' }, COLD = { back: '76808f', dark: '5f6878', floor: 'cfd8e4', road: 'e8eef4' }, DEEP = { back: '4a3a3a', dark: '3c2e30', floor: '8a6a48', road: 'b08c5c' };
  const spots: [number, number, number, number, typeof STONE][] = levelsIn.map((f, n) => [f.y, [44, 50, 54, 38][n], f.x[0], f.x[1], [COLD, STONE, STONE, DEEP][n]]), room = spots.map(([y, t, l, r, look]) => hall(y, t, l, r, look));
  // The dungeons: tunnels that beasts dug, off the lowest hall.
  for (const [a, b] of [[[92, 352], [150, 338]], [[158, 350], [198, 336]], [[424, 350], [482, 337]], [[498, 352], [556, 339]]] as [Point, Point][]) { const m = blank().line([a, [(a[0] + b[0]) / 2, a[1] - 14], b], 11).and(cut); c.fill(m.grow(2), '3a281e'); c.fill(m, '241a1c'); for (const q of [[b[0] - 3, b[1]], [b[0] + 2, b[1]]]) c.dot(q[0], q[1], 'fee761'); }

  // The stairs, here and there, as in a shopping mall: each climbs behind its street, through the rock, and comes out on the back of the level above.
  const stairs = points.filter((p): p is SidePoint & { to: Point } => p.kind === 'stairs' && !!p.to);
  for (const { at: [x0, y0], to: [x1, y1] } of stairs) {
    const way = blank().line([[x0, y0 - 9], [x1, y1 - 7]], 20).where((_x, y) => y > y1 + 13 && y <= y0 + 1).and(cut), rock = way.not(room.reduce((m, r) => m.or(r), blank()));
    c.fill(rock.grow(2).not(room.reduce((m, r) => m.or(r), blank())).where((_x, y) => y > y1 + 13), '3a281e'); c.fill(rock, '4a3830');
    const n = Math.round((y0 - y1) / 4);
    for (let i = 0; i < n; i++) { // one step at a time; the floor of the level above hides the last ones
      const x = Math.round(x0 + ((x1 - x0) * (i + 0.5)) / n), y = Math.round(y0 - ((y0 - y1) * i) / n), half = Math.ceil(Math.abs(x1 - x0) / n / 2) + 1; street.dot(x, y, 2, 3);
      if (y - 3 <= y1 + 13) continue;
      c.box(x - half, y - 3, x + half, y - 2, 'f6dfb0'); c.box(x - half, y - 1, x + half, y + 1, 'a87846'); c.box(x - half, y + 2, x + half, y + 3, '5a3a24'); if (y - 10 > y1 + 13) { c.dot(x, y - 10, 'c49a62'); if (i % 3 === 0) c.col(x, y - 9, y - 4, '7d5a36'); }
    }
    // Where it comes out: a small shelter over the last steps.
    c.box(x1 - 8, y1 - 15, x1 + 8, y1 + 2, '3a281e'); c.box(x1 - 6, y1 - 13, x1 + 6, y1 + 2, '241a1c'); for (let i = 0; i < 4; i++) c.box(x1 - 5, y1 + 1 - i * 3, x1 + 5, y1 + 1 - i * 3, i < 2 ? 'ead4aa' : 'a87846'); c.box(x1 - 10, y1 - 17, x1 + 10, y1 - 15, '8a4836'); c.row(x1 - 8, x1 + 8, y1 - 18, 'b86f50'); lamps.push([x1 - 7, y1 - 9], [x1 + 7, y1 - 9]);
  }

  // The elevators, up the middle of the mountain through every level: three cars on cables, each with a counterweight, and a gate on every floor.
  const L = 284, R = 356, mid = [297, 320, 343], TOP = 108, core = cut.where((x, y) => x >= L && x <= R && y > TOP && y < 384);
  c.fill(core.grow(3).not(core), '3a281e'); c.fill(core, '2e2226'); for (let y = TOP; y < 384; y += 6) for (let x = L + (y % 12 ? 0 : 5); x < R; x += 10) if (core.at(x + 8, y)) c.box(x, y, Math.min(R, x + 8), y + 4, '38292c');
  for (const x of mid) { c.box(x - 9, TOP + 14, x + 9, 383, '1d1518'); c.col(x - 9, TOP + 14, 383, '6b4a2c'); c.col(x + 9, TOP + 14, 383, '6b4a2c'); for (let y = TOP + 24; y < 380; y += 12) { c.row(x - 9, x - 7, y, '9a7343'); c.row(x + 7, x + 9, y, '9a7343'); } }
  c.box(L, TOP + 9, R, TOP + 12, '7d5a36'); c.row(L, R, TOP + 8, 'c49a62');
  const cars: [number, number][] = [[mid[0], 296], [mid[1], 196], [mid[2], 372]], weights = [186, 336, 126];
  cars.forEach(([x, foot], n) => {
    c.round(x, TOP + 6, 6, 6, '3a281e'); c.round(x, TOP + 6, 5, 5, '9a7343'); c.round(x, TOP + 6, 3, 3, '3a281e'); c.dot(x, TOP + 6, 'ead4aa');
    c.col(x + 5, TOP + 8, weights[n], '8b9bb4'); c.box(x + 3, weights[n], x + 7, weights[n] + 11, '5a6988'); c.row(x + 3, x + 7, weights[n], '8b9bb4');
    c.col(x - 1, TOP + 10, foot - 22, 'c0cbdc'); c.col(x + 1, TOP + 10, foot - 22, '8b9bb4');
    c.box(x - 8, foot - 22, x + 8, foot + 2, '5a3a24'); c.box(x - 7, foot - 19, x + 7, foot - 1, 'f6d794'); c.box(x - 7, foot - 19, x + 7, foot - 15, 'fff6dc'); c.box(x - 8, foot - 23, x + 8, foot - 21, '8a4836'); c.row(x - 6, x + 6, foot - 24, 'b86f50'); c.box(x - 8, foot, x + 8, foot + 2, 'a87846');
    for (const [q, coat] of [[x - 4, 'a22633'], [x + 3, '3e8948']] as [number, string][]) { c.box(q - 1, foot - 7, q + 1, foot - 1, coat); c.box(q - 1, foot - 10, q + 1, foot - 8, '8a5a3c'); }
    lamps.push([x, foot - 18]);
  });
  for (let y = TOP + 14; y < 384; y++) for (const x of mid) street.dot(x, y, 2, 2);
  for (const [y] of spots) {
    for (const x of mid) { const here = cars.some(([cx, foot]) => cx === x && foot === y); c.box(x - 11, y - 27, x - 9, y + 2, 'a87846'); c.box(x + 9, y - 27, x + 11, y + 2, 'a87846'); c.box(x - 11, y - 29, x + 11, y - 26, '7d5a36'); c.row(x - 11, x + 11, y - 30, 'c49a62'); if (!here) for (let i = -7; i <= 7; i += 2) c.col(x + i, y - 10, y + 2, '9a7343'); if (!here) c.row(x - 8, x + 8, y - 11, 'c49a62'); lamps.push([x, y - 28]); }
    c.box(L - 3, y + 3, R + 3, y + 10, 'd9bf92'); c.box(L - 3, y + 11, R + 3, y + 13, '7d5a36'); street.area([[L - 3, y + 3], [R + 3, y + 3], [R + 3, y + 10], [L - 3, y + 10]]);
  }

  // Houses along the back of every level, and lanterns on the wall between them.
  const nearStair = (x: number, y: number, room: number) => stairs.some(({ at: [x0, y0], to: [x1, y1] }) => (y1 === y && Math.abs(x - x1) < room + 6) || (y0 === y && x > Math.min(x0, x1) - room && x < Math.max(x0, x1) + room));
  const clear = (x: number, y: number) => (x < L - 12 || x > R + 12) && !nearStair(x, y, 8) && !points.some((p) => p.kind !== 'stairs' && Math.abs(p.at[1] - y) < 16 && Math.abs(p.at[0] - x) < 22);
  spots.forEach(([y, , l, r], n) => {
    if (n === 3) return;
    for (let x = l + 12; x < r - 8; x += 10 + ((roll() * 4) | 0)) {
      if (!clear(x, y) || !room[n].at(x - 7, y - 24) || !room[n].at(x + 7, y - 24) || roll() < 0.07) { if (room[n].at(x, y - 16) && clear(x, y)) lamps.push([x, y - 14]); continue; }
      const roof = ROOFS[['clay', 'straw', 'brown'][(roll() * 3) | 0]], tall = 1 + ((roll() * 2.5) | 0), X = x, Y = y + ((roll() * 2) | 0); houses.push(() => SPRITES.tower.draw(c, X, Y, { roof, wall: 'ead4aa', w: 9, floors: tall, lamps }));
    }
    // The front row, across the street, seen over its roofs.
    for (let x = l + 20; x < r - 14; x += 30 + ((roll() * 26) | 0)) { const X = x, Y = y + 13; if (!room[n].at(X, Y - 1) || Math.abs(X - 320) < 48 || stairs.some((q) => (q.at[1] === y && Math.abs(q.at[0] - X) < 14) || (q.to[1] === y && Math.abs(q.to[0] - X) < 14)) || points.some((p) => p.kind !== 'stairs' && Math.abs(p.at[1] - y) < 16 && Math.abs(p.at[0] - X) < 26)) continue; const roof = ROOFS[['clay', 'straw', 'brown'][(roll() * 3) | 0]]; houses.push(() => SPRITES.house.draw(c, X, Y, { roof, wall: 'ead4aa', w: 10, floors: 1, chimney: false, lamps })); }
  });
  houses.forEach((h) => h());
  for (const [x, y] of lamps) { c.dot(x, y, 'fff6dc'); c.dot(x, y + 1, 'fee761'); }
  // Beasts' bones and a few fires in the deep, and the ways out to each terrace, with daylight in them.
  for (let n = 0; n < 7; n++) { const x = 70 + n * 78 + ((roll() * 20) | 0); if (Math.abs(x - 320) < 42 || nearStair(x, 372, 8) || points.some((p) => p.at[1] > 340 && Math.abs(p.at[0] - x) < 30) || !room[3].at(x, 370)) continue; c.row(x - 5, x + 4, 371, 'e8e2d0'); for (let i = -4; i < 5; i += 2) c.col(x + i, 368, 370, 'cfc6ae'); }
  const tall: Record<string, number> = {};
  for (const p of points) {
    const [x, y] = p.at;
    if (p.id === 'foot-gate') { SPRITES.gateway.draw(c, x, y, { roof: ROOFS.clay, wall: 'ead4aa', w: 13, floors: 1, lamps }); for (let j = 0; j < 12; j++) c.row(x - 1 - (j >> 1), x + (j >> 1), y - 11 + j, j < 5 ? 'fff6dc' : 'f6d794'); tall[p.id] = SPRITES.gateway.tall; }
    else if (p.kind === 'gate') { c.box(x - 13, y - 30, x + 13, y, '3a281e'); c.box(x - 11, y - 28, x + 11, y, 'a87846'); c.round(x, y - 15, 8, 9, 'fff6dc'); c.box(x - 8, y - 15, x + 8, y, 'f6d794'); c.box(x - 8, y - 5, x + 8, y, 'd9a866'); c.box(x - 14, y - 32, x + 14, y - 29, '8a4836'); c.row(x - 12, x + 12, y - 33, 'b86f50'); lamps.push([x - 12, y - 12], [x + 12, y - 12]); tall[p.id] = 33; }
    else if (p.id === 'dungeons') { c.box(x - 15, y - 25, x + 15, y, '6e5f5a'); c.round(x, y - 11, 10, 9, '15100f'); c.box(x - 10, y - 11, x + 10, y, '15100f'); for (let i = -8; i <= 8; i += 4) c.col(x + i, y - 18, y, '8b9bb4'); c.row(x - 10, x + 10, y - 9, '8b9bb4'); c.row(x - 15, x + 15, y - 25, '94847c'); tall[p.id] = 25; lamps.push([x - 13, y - 12], [x + 13, y - 12]); c.dot(x - 13, y - 12, 'fee761'); c.dot(x + 13, y - 12, 'fee761'); }
    else if (p.kind === 'market') { SPRITES.stall.draw(c, x, y, { roof: ROOFS.red, wall: 'ead4aa', w: 13, floors: 1, lamps }); tall[p.id] = SPRITES.stall.tall; }
    else tall[p.id] = p.to ? 20 : 30;
  }
  return { street: street.and(cut), floor, blocked: new Mask(W, H, new Uint8Array(W * H).fill(1)), lamps, exits: [], tall };
}

/** Sundeath's mountain in the desert: the two holes of the Pathway in its front, and the wall before them with one door. */
function outsideSundeath(c: Canvas, points: SidePoint[], layout: Layout): Scene {
  c.dry = () => true;
  const { w: W, h: H } = c, roll = dice('sundeath outside'), full = new Mask(W, H, new Uint8Array(W * H).fill(1)), blank = () => new Mask(W, H), lamps: Point[] = [], at = (id: string) => points.find((p) => p.id === id)?.at ?? [W / 2, H / 2] as Point;
  const a = drift('sundeath dunes'), b = drift('sundeath slopes'), SAND = ['fbe3ac', 'f6d794', 'f0c97c', 'e8b96a', 'dca658', 'c98f48', 'b07a3c'];
  const paint = (m: Mask, f: (x: number, y: number) => number) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.at(x, y)) { const v = f(x, y) + ((x + y) % 2 ? 0.18 : -0.18); c.dot(x, y, SAND[Math.max(0, Math.min(6, Math.round(v)))]); } };
  c.dyed(DUNES, () => paint(full, (x, y) => 2 + (a(x * 0.8, y * 3) - 0.5) * 2.4 + 0.5 * Math.sin(y / 11 + 5 * a(x * 0.5, y)) - (y < 70 ? 0.6 : 0)));
  // The mountain: smooth and wide, worn by sand, lit from the left as on the world map.
  const [dx, dy] = at('main-door'), peak: Point = [dx + 22, 34], foot = dy - 38, top = (x: number) => { const u = (x - peak[0]) / (x < peak[0] ? 268 : 262); return Math.abs(u) >= 1 ? 999 : peak[1] + (foot - peak[1]) * (1 - (1 - Math.abs(u)) ** 1.25 * (1 + 0.5 * Math.abs(u))) + 9 * (a(x * 2.4, 3) - 0.5) + 4 * Math.sin(x / 13); };
  const low = (x: number) => foot + 12 * Math.sin(((x - 60) / 520) * Math.PI) + 3 * Math.sin(x / 19), hill = full.where((x, y) => y > top(x) && y < low(x));
  c.dyed(DUNES, () => paint(hill, (x, y) => { const u = (x - peak[0]) / 262, d = (y - peak[1]) / (foot - peak[1]), rib = Math.sin((u / (0.35 + d)) * 9 + 3 * b(x * 1.5, y * 1.2)); return 2.7 + u * 2.6 + rib * 0.95 + (b(x * 3, y * 3) - 0.5) * 1.8; }));
  c.dyed(DUNES, () => c.fill(hill.where((x, y) => !hill.at(x, y - 1)), 'fff0c4'));
  const tail = full.where((x, y) => y >= low(x) && y < low(x) + 9 && top(x) < 900); c.dyed(DUNES, () => c.fill(tail.where((x, y) => (x * 3 + y * 5) % 7 < 3), 'c98f48'));

  // The two holes, and the roads that go in.
  const court = blank().area([[dx - 176, foot + 4], [dx + 176, foot + 4], [dx + 196, dy + 1], [dx - 196, dy + 1]]), street = blank(), blocked = hill.or(blank());
  c.dyed(DUNES, () => { c.fill(court, 'd9b27c'); c.speckle(court, ['ead4aa', 'c99c62'], 0.06, [2, 6], roll); });
  const hole = (id: string, rx: number, ry: number) => {
    const [x, y] = at(id), m = full.where((X, Y) => Y <= y && ((X - x) / (rx + 3 * Math.sin(Y / 5))) ** 2 + ((Y - y) / (ry + 2 * Math.sin(X / 7))) ** 2 < 1);
    c.fill(m.grow(7).where((X, Y) => Y <= y).not(m), 'b07a3c'); c.fill(m.grow(4).where((X, Y) => Y <= y).not(m), '8f5f2e'); c.fill(m, '3f2a1c'); c.fill(m.shrink(5).or(m.where((X, Y) => Y > y - 4 && Math.abs(X - x) < rx - 8)), '2a1b14'); c.fill(m.where((X, Y) => ((X - x) / (rx * 0.6)) ** 2 + ((Y - y) / (ry * 0.62)) ** 2 < 1), '170e0c');
    c.fill(m.where((X, Y) => !m.at(X, Y - 4) && X < x + rx * 0.4), '6b4526');
    for (let i = 0; i < 5; i++) { const s = 1 - i * 0.18, Y = Math.round(y - 3 - i * 6), w = rx * 0.7 * s; for (const X of [x - w, x + w]) { c.dot(Math.round(X), Y - 5, 'fee761'); c.dot(Math.round(X), Y - 4, 'f2a65e'); if (i < 3) c.col(Math.round(X), Y - 3, Y, '6b4526'); lamps.push([Math.round(X), Y - 5]); } }
    const road = blank().area([[x - 5, y - ry * 0.5], [x + 5, y - ry * 0.5], [x + 13, y + 1], [x - 13, y + 1]]); c.fill(road.and(m), '7a5a3a'); return m;
  };
  const h1 = hole('pathway-1', 46, 54), h2 = hole('pathway-2', 33, 42);
  const roadTo = (pts: Point[], w: number) => { const m = blank().line(pts, w); c.dyed(DUNES, () => { c.fill(m.grow(1), 'a5714c'); c.fill(m, 'f6e6c4'); c.speckle(m, ['ead4aa', 'fff6dc'], 0.06, [1, 2], roll); }); for (let i = 0; i < m.on.length; i++) if (m.on[i]) street.on[i] = 1; };
  for (const id of ['pathway-1', 'pathway-2']) { const [x, y] = at(id); roadTo([[x, y + 1], [x + (dx - x) * 0.35, y + 14], [dx, dy - 5]], 11); }
  // The ways out leave from the one door: the same roads as in the main view.
  const outs = ((layout.exits as (Item & { kind: string; leads?: string[]; at: Point })[] | undefined) ?? []), ends: Record<string, Point> = { gandew: [20, 372], midridge: [330, 394], flatland: [620, 366] }, exits: ViewData['exits'] = [];
  for (const e of outs) { const end = Object.entries(ends).find(([to]) => e.leads?.includes(to))?.[1]; if (!end) continue; exits.push({ id: String(e.id), kind: e.kind, leads: e.leads ?? [], at: end }); roadTo([[dx, dy + 2], [dx + (end[0] - dx) * 0.1, dy + 26], [dx + (end[0] - dx) * 0.55, dy + 26 + (end[1] - dy - 26) * 0.45], [end[0] + (end[0] < 100 ? -24 : end[0] > 540 ? 24 : 0), end[1] + (end[1] > 390 ? 10 : 0)]], 7); }

  // The wall: long, low and made of the mountain's own stone, a house with windows at each end, and the door in the middle.
  const stand: { y: number; draw: () => void }[] = [];
  const stone = (x0: number, x1: number, y: number, h: number) => { c.box(x0, y - h, x1, y, 'c98f5a'); c.box(x0, y - h - 5, x1, y - h, 'e8b987'); c.row(x0, x1, y - h - 5, 'fbe3ac'); c.row(x0, x1, y - h + 1, '9a6a3e'); for (let j = y - h + 5; j < y; j += 5) for (let i = x0 + (j % 2 ? 3 : 8); i < x1; i += 11) c.col(i, j, j + 2, 'a87846'); c.row(x0, x1, y, '7a5230'); for (let i = 1; i < 5; i++) for (let X = x0; X <= x1; X++) if ((X + i) % 2) c.dot(X, y + i, 'b98a50'); };
  stand.push({ y: dy, draw: () => {
    stone(dx - 172, dx - 24, dy, 13); stone(dx + 24, dx + 172, dy, 13);
    for (const [x0, x1] of [[dx - 206, dx - 162], [dx + 162, dx + 206]]) { stone(x0, x1, dy + 3, 25); for (let x = x0 + 8; x < x1 - 4; x += 10) { c.box(x, dy - 15, x + 3, dy - 11, '41281c'); c.dot(x + 1, dy - 13, 'fee761'); lamps.push([x + 1, dy - 13]); } c.box(((x0 + x1) >> 1) - 3, dy - 6, ((x0 + x1) >> 1) + 3, dy + 3, '5e3a22'); }
    // The door, of pale stone, open.
    SPRITES['stone-door'].draw(c, dx, dy, { roof: ROOFS.white, wall: 'ead4aa', w: 13, floors: 1, lamps });
  } });
  // Beasts of the land, in mud, with eyes of Fost stone (City.md › Sundeath › Customs), two and two along the roads.
  const beast = (x: number, y: number, k: number) => { c.box(x - 8, y - 4, x + 8, y, 'b98a50'); c.row(x - 8, x + 8, y - 4, 'e8c58c'); c.box(x - 6 , y - 11, x + 6, y - 5, '8f6440'); c.box(x + (k > 0 ? 2 : -6), y - 21, x + (k > 0 ? 6 : -2), y - 10, '9a6e46'); c.box(x + (k > 0 ? 2 : -9), y - 22, x + (k > 0 ? 9 : -2), y - 17, 'a87c50'); c.row(x - 6, x + 6, y - 11, 'b98a5c'); c.dot(x + 5 * k, y - 20, '4fe0e8'); c.dot(x + 5 * k + 1, y - 20, 'c8fbff'); c.row(x - 7, x + 7, y + 1, 'a87846'); lamps.push([x + 5 * k, y - 20]); };
  for (const [x, y, k] of [[dx - 74, dy + 19, 1], [dx + 74, dy + 19, -1], [dx - 122, dy + 22, 1], [dx + 122, dy + 22, -1]]) stand.push({ y, draw: () => beast(x, y, k) });
  // A few plants of the desert, none on the roads.
  const no = street.grow(12).or(hill.grow(6)).or(court.grow(8)).or(blank().area([[dx - 215, dy - 30], [dx + 215, dy - 30], [dx + 215, dy + 12], [dx - 215, dy + 12]])), taken: Point[] = stand.slice(1).map((s) => [0, s.y]);
  for (let n = 0; n < 190; n++) { const x = Math.round(12 + roll() * (W - 24)), y = Math.round(24 + roll() * (H - 34)), oasis = Math.hypot(x - 20, (y - 340) * 2) < 90; if (no.at(x, y) || no.at(x, y - 8) || (Math.abs(x - dx) < 80 && y > dy) || (!oasis && roll() < 0.6) || taken.some(([u, v]) => Math.abs(u - x) < 15 && Math.abs(v - y) < 9)) continue; taken.push([x, y]); const kinds = TREES[oasis ? 'plains' : 'desert'], kind = kinds[(roll() * kinds.length) | 0]; stand.push({ y, draw: () => tree(c, x, y, kind) }); }
  stand.sort((p, q) => p.y - q.y).forEach((s) => c.stand(dx, s.y, s.draw));
  walk([[dx - 172, dy], [dx - 27, dy]], 2, (x, y) => blocked.dot(x, y - 3, 2, 5)); walk([[dx + 27, dy], [dx + 172, dy]], 2, (x, y) => blocked.dot(x, y - 3, 2, 5));
  return { street, floor: court, blocked: blocked.not(h1).not(h2), lamps, exits, tall: { 'main-door': 42, 'pathway-1': 54, 'pathway-2': 42 } };
}
