// A layout (drafts/layouts/<id>.json) as a pixel city view: the picture, and the data that says where things are on it.
// The same layout always gives the same picture, so moving a point in the editor moves it in every game that shows it.
// How a town looks (its land, roofs, special buildings) is in drafts/pixel.json; the drawings are in sprites.ts.
import type { Item, Layout, Point } from '../model.ts';
import { Canvas, Mask, dice, walk } from './canvas.ts';
import { ROOFS, SPRITES, TREES, boat, tree, type Roof } from './sprites.ts';

/** The picture, in its own pixels: wide enough for a computer's screen in a game drawn at 1x, scrolled on a phone. */
export const SIZE: Point = [640, 400];
/** One cell of `walk` covers this many pixels each way. */
export const CELL = 4;
/** What a cell is, in `walk`'s letters. */
export const GROUND = { s: 'street', f: 'town ground', o: 'open country', p: 'pier or bridge', w: 'water', x: 'blocked' } as const;

export interface Look {
  land?: keyof typeof LANDS; roofs?: string[]; walls?: string[]; trees?: string; water?: keyof typeof WATERS; size?: number; shift?: Point;
  /** How full of houses the streets are (1 is every free spot), and how full of trees the country is. */
  houses?: number; wild?: number;
  /** Streets stop at the water instead of crossing it on bridges. */
  bridges?: boolean;
  /** false: water that reaches the layout's border ends there, instead of going on past it. */
  open?: boolean;
  /** Quarters of the town, clockwise from the north west, each with its own ground and roofs. */
  quarters?: { inside: string; moat: number; ground: string[]; roofs: string[] };
  /** The town's levels stand on a cliff, and the water beside them falls. */
  falls?: boolean;
}
export interface Looks { places: Record<string, Look>; things: Record<string, { draw?: string; roof?: string; flag?: string; sign?: string; floors?: number; wide?: number }> }

type Shape = Item & { kind: string; points: Point[]; closed?: boolean; width?: number };
type Spot = Item & { kind: string; at: Point; ref?: string | null; name?: string | null; basis?: string; leads?: string[] };
export interface ViewPoint { id: string; ref: string | null; kind: string; name: string | null; basis: string; at: Point; tall: number }
export interface ViewData {
  format: 1; id: string; status: string; size: Point;
  /** Picture pixel = (layout point - from) x scale. */
  frame: { space: string; from: Point; scale: number };
  points: ViewPoint[]; exits: { id: string; kind: string; leads: string[]; at: Point }[]; lamps: Point[]; walk: string[];
}

const LANDS = {
  forest: { base: '3e8948', specks: ['4c9a45', '357a40'], light: '63c74d', floor: ['c79a6b', 'bb8d60', 'd2a878'], road: ['ead4aa', 'd9bf92', 'f6e6c4'], edge: 'a5714c', shore: ['ead4aa', 'd9bf92', 'f6e6c4'] },
  plains: { base: '4c9a45', specks: ['58a84c', '3e8948'], light: '8fd05a', floor: ['c79a6b', 'bb8d60', 'd2a878'], road: ['ead4aa', 'd9bf92', 'f6e6c4'], edge: 'a5714c', shore: ['ead4aa', 'd9bf92', 'f6e6c4'] },
  highland: { base: '6f9a45', specks: ['7ba84c', '5f8a3d'], light: 'a8c45a', floor: ['c79a6b', 'bb8d60', 'd2a878'], road: ['ead4aa', 'd9bf92', 'f6e6c4'], edge: 'a5714c', shore: ['ead4aa', 'd9bf92', 'f6e6c4'] },
  desert: { base: 'e4c078', specks: ['ecca86', 'd8b26a'], light: 'f6dc9a', floor: ['d2a878', 'c79a6b', 'dcb488'], road: ['f6e6c4', 'ead4aa', 'fff6dc'], edge: 'a5714c', shore: ['63c74d', '3e8948', '8fd05a'] },
  mountain: { base: 'a58a64', specks: ['b2976e', '967c58'], light: 'c4aa80', floor: ['c4a27a', 'b8956a', 'd0b088'], road: ['ead4aa', 'd9bf92', 'f6e6c4'], edge: '7d5a3e', shore: ['c4aa80', 'b2976e', 'd9bf92'] },
  snow: { base: 'e2ecf4', specks: ['ffffff', 'd2dfeb'], light: 'ffffff', floor: ['c6d3e0', 'b8c8d8', 'd8e2ec'], road: ['a9b6c8', '9aa8bc', 'bac6d6'], edge: '7d8ca4', shore: ['c0e8ff', 'ffffff', 'a9d4ec'] },
  swamp: { base: '4b6b3c', specks: ['557845', '3f5c34'], light: '7a9a4a', floor: ['8f7a52', '82704a', '9c875e'], road: ['c4ae80', 'b39d70', 'd2be92'], edge: '5e4a34', shore: ['6b7a42', '5b6a38', '7d8c50'] },
  ash: { base: '7a6a66', specks: ['857470', '6c5d5a'], light: '9c8a84', floor: ['96847c', '88766f', 'a4928a'], road: ['c8b4a4', 'b8a494', 'd8c6b8'], edge: '54443f', shore: ['a48a7a', '94796a', 'b49a8a'] },
} as const;
const WATERS = {
  salt: { edge: 'c0e8ff', near: '2ba6e0', mid: '0077be', deep: '0a68ad', marks: ['2ba6e0', '4fc1ee'] },
  fresh: { edge: 'c0e8ff', near: '5cc4ec', mid: '2ba6e0', deep: '1c93d0', marks: ['8fd6f5', '5cc4ec'] },
  swamp: { edge: '9cc4a0', near: '4f9a8a', mid: '3a7f78', deep: '2f6c6a', marks: ['5fae96', '4f9a8a'] },
  hot: { edge: 'fff6dc', near: 'a8e6e0', mid: '5cc8c8', deep: '3aaeb8', marks: ['d8f6f0', 'a8e6e0'] },
  fog: { edge: 'e2ecf4', near: '8fb4cc', mid: '6a94b4', deep: '557fa2', marks: ['a9c6d8', '8fb4cc'] },
} as const;

/** What a place is drawn as when drafts/pixel.json doesn't say: by its kind, then by the words in its id. */
const BY_KIND: Record<string, string> = { inn: 'inn', gate: 'arch', 'tribe-hut': 'hut', home: 'house', market: 'market', trader: 'stall', workshop: 'hall', 'food-stall': 'stall', lender: 'hall', camp: 'tent', dock: 'none', pier: 'none', restaurant: 'hall', scientist: 'hall', tailor: 'hall', embassy: 'embassy', lighthouse: 'lighthouse' };
/** Kinds that look the same in every town, so a player knows them. */
const OWN_ROOF: Record<string, string> = { workshop: 'slate', lender: 'bark', restaurant: 'pink', home: 'brown', scientist: 'teal', tailor: 'violet' };
const BY_WORD: [RegExp, string][] = [[/embassy/, 'embassy'], [/castle|palace/, 'castle'], [/market/, 'market'], [/fountain/, 'fountain'], [/geyser/, 'geyser'], [/quarry|pit$/, 'pit'], [/mining|mine/, 'mine'], [/stadium/, 'stadium'], [/bell/, 'bell'], [/factory|extract|processing/, 'factory'], [/statue|homage/, 'statue'], [/farm|herd/, 'farm'], [/hive/, 'hive'], [/ruin/, 'ruin'], [/camp$/, 'tent'], [/hut$/, 'hut'], [/dock|port$|wharf/, 'none'], [/mill/, 'mill'], [/elevator/, 'lift']];
const WATERSIDE = (p: Spot) => p.kind === 'dock' || p.kind === 'pier' || /dockyard$|-docks?$|-port$|wharf$/.test(String(p.id));
const HOUSES: readonly string[] = ['house', 'stilt-house', 'ruined-house', 'home', 'to-go-restaurant'];
const PLANKS: readonly string[] = ['dock', 'boardwalk', 'bridge'];
const WIDE: Record<string, number> = { 'main-street': 6, 'main-road': 6, 'ring-road': 5, street: 4, trail: 3, lane: 3, quay: 4, dock: 5, boardwalk: 4, bridge: 5, 'cliff-walk': 3, stairs: 3, terrace: 4, elevator: 1 };

export function pixelView(layout: Layout, looks: Looks): { picture: Canvas; data: ViewData } {
  const [W, H] = SIZE, id = layout.id, look = looks.places[id] ?? {}, roll = dice(id), pick = <T>(list: readonly T[]): T => list[(roll() * list.length) | 0];
  const land = LANDS[look.land ?? 'forest'], seas = WATERS[look.water ?? 'salt'], c = new Canvas(W, H);
  const [bx0, by0, bx1, by1] = layout.frame.bounds ?? [0, 0, 1, 1];
  // A village is measured in metres, far wider than its houses: fit those. A house has to stay a house, so not too small.
  const homes = layout.frame.space === 'local' ? ((layout.buildings as Shape[] | undefined) ?? []).map((b) => middle(b.points)) : [], hx = homes.map((p) => p[0]), hy = homes.map((p) => p[1]);
  const [x0, y0, x1, y1] = homes.length > 2 ? [Math.min(...hx), Math.min(...hy), Math.max(...hx), Math.max(...hy)] : [bx0, by0, bx1, by1];
  const scale = look.size ?? (layout.frame.space === 'local' ? Math.max(1.1, Math.min(1.35, 560 / (x1 - x0), 340 / (y1 - y0))) : Math.min(560 / (bx1 - bx0), 330 / (by1 - by0)));
  const from: Point = [(x0 + x1) / 2 + (look.shift?.[0] ?? 0) - W / 2 / scale, (y0 + y1) / 2 + (look.shift?.[1] ?? 0) - H / 2 / scale];
  const t = ([x, y]: Point): Point => [(x - from[0]) * scale, (y - from[1]) * scale], all = (p: Point[]) => p.map(t);
  const list = (part: string): Shape[] => (layout[part] as Shape[] | undefined) ?? [], kinds = (part: string, ...k: string[]) => list(part).filter((s) => k.includes(s.kind));
  // Water drawn up to the layout's border goes on past it, instead of ending in a straight line.
  const past = (p: Point): Point => {
    const [x, y] = p, rim = layout.frame.space === 'local' ? 0.06 : 0.025, mx = Math.max(3.2, (bx1 - bx0) * rim), my = Math.max(3.2, (by1 - by0) * rim), dx = x - (bx0 + bx1) / 2, dy = y - (by0 + by1) / 2;
    if (look.open === false || (x > bx0 + mx && x < bx1 - mx && y > by0 + my && y < by1 - my)) return p;
    const k = 900 / scale / Math.max(1, Math.hypot(dx, dy)); return [x + dx * k, y + dy * k];
  };
  /** The same for a river: on in the direction it was going. */
  const on = (p: Point[]): Point[] => {
    const far = 900 / scale, away = (a: Point, b: Point): Point => { const n = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; return [a[0] + ((a[0] - b[0]) / n) * far, a[1] + ((a[1] - b[1]) / n) * far]; };
    const last = p.length - 1, out = [...p];
    if (past(p[last])[0] !== p[last][0]) out.push(away(p[last], p[last - 1]));
    if (past(p[0])[0] !== p[0][0]) out.unshift(away(p[0], p[1]));
    return out;
  };
  const blank = () => new Mask(W, H), full = new Mask(W, H, new Uint8Array(W * H).fill(1));
  const line = (s: Shape, w?: number, points = s.points) => new Mask(W, H).line(all(s.closed ? [...points, points[0]] : points), w ?? WIDE[s.kind] ?? 3);
  const front = layout.frame.view === 'front';

  // The land.
  c.fill(full, land.base); c.speckle(full, [...land.specks], 0.05, [1, 4], roll); c.speckle(full, [land.light], 0.005, [0, 1], roll);
  if (front) mountainside(c, roll, list('ways').filter((s) => s.kind === 'street').map((s) => all(s.points)));

  // Water, less its islands. A river or canal is a line as wide as the layout says.
  let water = blank();
  for (const s of kinds('ground', 'water', 'river')) { if (s.closed !== false && s.points.length > 2 && !s.width) water.area(all(s.points.map(past))); else water = water.or(line(s, Math.max(8, (s.width ?? 10) * scale), on(s.points))); }
  for (const s of kinds('ways', 'canal')) water = water.or(line(s, Math.max(6, (s.width ?? 4) * scale), layout.frame.space === 'local' ? on(s.points) : s.points));
  for (const s of [...kinds('ground', 'island'), ...kinds('districts', 'tribe-land', 'level')]) water = water.not(blank().area(all(s.points)));

  // Streets, and a road from every way out to the nearest of them.
  const ways = kinds('ways', 'main-street', 'main-road', 'ring-road', 'street', 'trail', 'lane', 'quay'), lines = ways.map((s) => all(s.closed ? [...s.points, s.points[0]] : s.points));
  const exits = ((layout.exits as Spot[] | undefined) ?? []).map((e) => ({ id: String(e.id), kind: e.kind, leads: e.leads ?? [], at: edge(t(e.at), W, H, water, e.kind === 'boat') }));
  const spots = ((layout.places as Spot[] | undefined) ?? []).map((p) => ({ p, at: t(p.at) }));
  const nodes = lines.flat().filter(([x, y]) => x > 0 && y > 0 && x < W && y < H), hubs = nodes.length ? nodes : spots.map((s) => s.at);
  const outRoads: Point[][] = [];
  for (const e of exits) { const to = dryest(e.at, hubs, water); if (to && e.kind !== 'boat') outRoads.push([e.at, bend(e.at, to, roll), to]); }
  if (!nodes.length && spots.length > 1 && !kinds('districts', 'tribe-land').length) for (const s of spots.slice(1)) outRoads.push([s.at, spots[0].at]);
  let street = blank();
  for (const s of ways) street = street.or(line(s));
  for (const r of outRoads) street = street.or(blank().line(r, 5));
  let planks = blank();
  for (const s of kinds('ways', ...PLANKS)) planks = planks.or(line(s));
  if (look.bridges !== false) planks = planks.or(street.and(water));
  street = street.not(water).not(planks);
  const town = lines.length ? ways.reduce((m, s) => (s.kind === 'trail' || s.kind === 'main-road' ? m : m.or(line(s))), blank()).grow(layout.kind === 'city' ? 9 : 5).not(water) : blank();

  // Painting it, from the ground up.
  const shore = water.grow(4).not(water);
  c.fill(shore, land.shore[0]); c.speckle(shore, [land.shore[1], land.shore[2]], 0.06, [1, 2], roll);
  for (const s of kinds('districts', 'field')) field(c, blank().area(all(s.points)).not(water).not(street.grow(3)), pick(FIELDS));
  if (!front) { c.fill(town, land.floor[0]); c.speckle(town, [land.floor[1], land.floor[2]], 0.05, [1, 3], roll); const rim = town.not(town.shrink(1)).where((x, y) => (x + y) % 2 === 0); c.fill(rim, land.base); }
  for (const s of kinds('ground', 'green')) { const m = blank().area(all(s.points)); c.fill(m, land.light); c.speckle(m, [land.base], 0.08, [1, 3], roll); }
  for (const s of kinds('ground', 'courtyard')) { const m = blank().area(all(s.points)); c.fill(m.grow(1), '8b9bb4'); c.fill(m.where((x, y) => (((x >> 2) + (y >> 2)) & 1) === 0).or(blank()), 'c0cbdc'); }
  for (const s of kinds('districts', 'tribe-land')) { const m = blank().area(all(s.points)); c.fill(m.grow(3).not(m), land.shore[0]); c.fill(m, land.base); c.speckle(m, [...land.specks, land.light], 0.06, [1, 3], roll); }
  let cliff = blank(), falling = blank();
  const levels = kinds('districts', 'level').map((s) => all(s.points).map((p) => p[1])), f = { from: Math.max(...(levels[0] ?? [0])) - 4, to: Math.min(...(levels[1] ?? [0])) + 6 };
  if (look.falls) { cliff = full.where((x, y) => y > f.from + 8 * Math.sin(x / 17) + 10 * Math.sin(x / 47) && y < f.to + 9 * Math.sin(x / 23) + 6 * Math.sin(x / 9)).not(water); rock(c, cliff, roll); falling = water.where((_x, y) => y > f.from - 26 && y < f.to + 12); }
  paintWater(c, water, seas, roll);
  if (look.falls) for (let i = 0; i < falling.on.length; i++) if (falling.on[i]) { const x = i % W, y = (i / W) | 0, k = (x * 7 + Math.floor((y + ((x * 13) % 17)) / (5 + (x % 4))) * 3) % 7; c.dot(x, y, k < 2 ? 'ffffff' : k === 2 ? '4fc1ee' : '8fd6f5'); }
  for (const [n, s] of kinds('districts', 'level').entries()) { const m = blank().area(all(s.points)); c.fill(m.grow(3).not(m), '7d5a3e'); c.fill(m, n ? 'b9a996' : 'cdb39a'); c.speckle(m, ['e0c9b0', 'b39a80'], 0.06, [1, 3], roll); }

  const roofsOf = (names: string[] | undefined): Roof[] => (names ?? ['blue', 'brown', 'slate']).map((n) => ROOFS[n]);
  let roofAt = (_x: number, _y: number): Roof => pick(roofsOf(look.roofs));
  if (look.quarters) {
    const q = look.quarters, ring = list('ways').find((s) => s.id === q.inside), m = blank().area(all(ring?.points ?? [])).grow(9), moat = m.grow(q.moat).not(m);
    const [cx, cy] = middle(all(ring?.points ?? [])), which = (x: number, y: number) => (y < cy ? (x < cx ? 0 : 1) : x < cx ? 3 : 2), bridge = moat.and(street.grow(3)); // clockwise from the north west
    paintWater(c, moat.not(bridge), WATERS.fresh, roll); water = water.or(moat.not(bridge));
    q.ground.forEach((g, n) => { const part = m.or(bridge).where((x, y) => which(x, y) === n); c.fill(part, g); c.speckle(part, [darker(g)], 0.08, [1, 3], roll); });
    c.fill(m.not(m.shrink(2)), 'e8e2f0');
    const inner = m;
    roofAt = (x, y) => (inner.at(x, y) ? ROOFS[pick([q.roofs[which(x, y)], q.roofs[which(x, y)], look.roofs?.[0] ?? 'slate'])] : pick(roofsOf(look.roofs)));
  }
  c.fill(street.grow(1).not(water).not(planks), land.edge); c.fill(street, land.road[0]); c.speckle(street, [land.road[1], land.road[2]], 0.05, [1, 2], roll);
  for (const s of kinds('ways', 'terrace')) { const m = line(s).not(street).not(water); c.fill(m, '9a7350'); c.fill(m.not(m.shrink(1)), '5e4130'); }
  for (const s of kinds('ways', 'cliff-walk')) { const m = line(s); c.fill(m.grow(1), '5e4130'); c.fill(m, 'e4c49a'); street = street.or(m); planks = planks.not(m); }
  for (const s of kinds('ways', 'stairs')) { const m = line(s, front ? 5 : 4); c.fill(m.grow(1), '7d5a3e'); c.fill(m, 'ead4aa'); steps(c, all(s.points), front ? 2 : 1); street = street.or(m); }
  c.fill(planks.grow(1).where((x, y) => planks.at(x, y - 1)), '3f2832'); board(c, planks);
  for (const s of kinds('ways', 'elevator')) { const p = all(s.points); c.line(p.map(([x, y]) => [x + 2, y + 1] as Point), '3f2832'); c.line(p, 'ead4aa'); const [x, y] = p[(p.length / 2) | 0]; c.box(x - 3, y - 3, x + 3, y + 3, '733e39'); c.box(x - 2, y - 2, x + 2, y + 1, 'fee761'); }
  for (const s of kinds('districts', 'badge-line')) walk(all([...s.points, s.points[0]]), 1, (x, y) => { if (((x + y) | 0) % 5 < 3) c.dot(x, y, 'fee761'); });

  // What stands on it. Everything goes in one list, drawn from the back to the front.
  const stand: { x: number; y: number; draw: () => void }[] = [], taken: [number, number, number][] = [], lamps: Point[] = [];
  const put = (x: number, y: number, wide: number, draw: () => void) => { stand.push({ x, y, draw }); taken.push([x, y, wide]); };
  const wallAt = () => pick(look.walls ?? ['ffffff', 'ead4aa']);
  const walls = [...kinds('walls', 'barrier', 'wood-people-wall', 'wall')], walled = walls.reduce((m, s) => m.or(line(s, 6)), blank());
  for (const s of walls) wall(all(s.closed ? [...s.points, s.points[0]] : s.points), s.kind, street, (x, y, draw) => stand.push({ x, y, draw: () => draw(c) }));

  const places = spread(spots.map(({ p, at }) => {
    const special = looks.things[String(p.id)], word = BY_WORD.find(([r]) => r.test(String(p.id)))?.[1], name = special?.draw ?? BY_KIND[p.kind] ?? word ?? 'inn';
    return { p, at, special, name, sprite: SPRITES[name], shoreside: WATERSIDE(p) };
  }), water, planks, W, H);
  const points: ViewPoint[] = [];
  let decks = planks;
  for (const { p, at: [x, y], special, name, sprite, shoreside } of places) {
    const own = dice(String(p.id)), roof = special?.roof ? ROOFS[special.roof] : OWN_ROOF[p.kind] ? ROOFS[OWN_ROOF[p.kind]] : name === 'embassy' ? ROOFS.white : name === 'castle' ? roofsOf(look.roofs)[0] : roofsOf(['red', 'green', 'brown', 'slate', 'pink', 'teal', 'violet', 'straw'])[(own() * 8) | 0];
    const dress = { roof, wall: name === 'embassy' ? 'ead4aa' : own() < 0.5 ? 'ffffff' : 'ead4aa', w: special?.wide ?? (name === 'house' ? 12 : 13 + ((own() * 3) | 0)), floors: special?.floors ?? (name === 'hall' ? 1 : name === 'inn' ? (/hostel|hut/.test(String(p.id)) ? 1 : 2) : 2), flag: special?.flag ?? (name === 'embassy' ? '0099db' : undefined), sign: special?.sign ?? (name === 'inn' ? 'fee761' : undefined), chimney: true, lamps };
    if (shoreside) { const [m, ships] = landing(x, y, water, W, H); decks = decks.or(m); stand.push({ x, y: -50, draw: () => { board(c, m); for (const [bx, by, sail] of ships) boat(c, bx, by, sail); } }); taken.push([x, y, 24]); lamps.push([x, y - 4]); stand.push({ x: x + 5, y, draw: () => post(c, x + 5, y) }); }
    else if (water.at(x, y) && !planks.at(x, y)) { const m = blank().where(() => false); for (let j = -5; j <= 3; j++) for (let i = -(sprite.wide >> 1) - 2; i <= (sprite.wide >> 1) + 2; i++) m.set(x + i, y + j); decks = decks.or(m); stand.push({ x, y: -40, draw: () => board(c, m) }); }
    put(x, y, sprite.wide, () => sprite.draw(c, x, y, dress));
    if (name === 'tent' && /camp/.test(String(p.id))) for (const [i, j] of [[-19, 5], [18, 7], [-9, 15], [10, -10]]) if (!water.at(x + i, y + j)) put(x + i, y + j, 13, () => SPRITES.tent.draw(c, x + i, y + j, dress));
    points.push({ id: String(p.id), ref: p.ref ?? null, kind: p.kind, name: p.name ?? null, basis: p.basis ?? 'proposed', at: [x, y], tall: shoreside && name === 'none' ? 6 : sprite.tall });
  }

  // Districts that are drawn as what's in them.
  for (const s of kinds('districts', 'village', 'bandit-camp', 'cruro-camp', 'tribe-land')) {
    const m = blank().area(all(s.points)), deep = m.shrink(4), [cx, cy] = middle(all(s.points)), n = s.kind === 'tribe-land' ? 14 : 5;
    for (let i = 0; i < n * 6 && i < 60; i++) { const x = Math.round(cx + (roll() - 0.5) * (s.kind === 'tribe-land' ? 110 : 44)), y = Math.round(cy + (roll() - 0.5) * (s.kind === 'tribe-land' ? 110 : 34)); if ((s.kind === 'tribe-land' && !deep.at(x, y)) || !free(x, y, 11) || street.at(x, y) || water.at(x, y)) continue; const k = s.kind === 'village' ? 'house' : s.kind === 'bandit-camp' ? 'tent' : 'hut', r = roofAt(x, y); put(x, y, 14, () => SPRITES[k].draw(c, x, y, { roof: r, wall: 'b8956a', w: 9, floors: 1, lamps })); }
  }
  // Houses: where the layout draws them, else along the streets.
  function free(x: number, y: number, wide: number): boolean { return x > 9 && x < W - 9 && y > 14 && y < H - 4 && !taken.some(([u, v, w]) => Math.abs(x - u) < (w + wide) / 2 && Math.abs(y - v) < (w > 13 ? w * 0.62 : 9)); }
  const drawn = list('buildings'), keep = street.grow(1).or(water.grow(2)).or(planks.grow(1)).or(walled).or(cliff).or(look.falls ? full.not(kinds('districts', 'level').reduce((m, s) => m.area(all(s.points)), blank()).shrink(2)) : blank()), clear = (x: number, y: number, w: number) => { for (let j = y - 9; j <= y; j += 3) for (let i = x - (w >> 1) - 1; i <= x + (w >> 1) + 1; i++) if (keep.at(i, j)) return false; return true; };
  for (const b of drawn) {
    const [mx, my] = middle(all(b.points)), x = Math.round(mx), y = Math.round(my + 4), special = looks.things[`${id}/${b.id}`];
    const k = special?.draw ?? (b.kind === 'ruin' || b.kind === 'ruined-house' ? 'ruin' : b.kind === 'stilt-house' ? 'stilt' : b.kind === 'to-go-restaurant' ? 'stall' : b.kind === 'shop' ? 'hall' : b.kind in SPRITES ? b.kind : 'house');
    if (!free(x, y, 11) || (k === 'house' && street.at(x, y))) continue;
    const dress = { roof: roofAt(x, y), wall: wallAt(), w: pick([9, 10, 11]), floors: 1, chimney: roll() < 0.25, lamps: k === 'house' ? [] : lamps };
    put(x, y, SPRITES[k].wide > 14 ? SPRITES[k].wide : 12, () => SPRITES[k].draw(c, x, y, dress));
  }
  if (!drawn.some((b) => HOUSES.includes(b.kind)) && look.houses !== 0) {
    const tight = !!look.falls, paths = ways.filter((s) => s.kind !== 'trail').map((s) => all(s.closed ? [...s.points, s.points[0]] : s.points));
    for (const off of tight ? [6, 12, 18] : [9, 19]) for (const p of paths) walk(p, tight ? 8 : 11, (x0, y0, ux, uy) => {
      for (const side of [1, -1]) {
        const o = off + roll() * 2 - 1, x = Math.round(x0 - uy * side * o), y = Math.round(y0 + ux * side * o + (side * ux > 0 ? 4 : 1)), w = pick([8, 9, 10, 11]);
        if (roll() > (look.houses ?? 1) || !clear(x, y, w) || !free(x, y, w)) continue;
        const dress = { roof: roofAt(x, y), wall: wallAt(), w, floors: 1, chimney: roll() < 0.25, lamps: [] };
        put(x, y, w + 1, () => SPRITES.house.draw(c, x, y, dress));
      }
    });
  }
  // Lamp posts along the streets, so the town isn't dark at night.
  if (layout.kind === 'city') lines.forEach((p) => walk(p, 74, (x0, y0, ux, uy) => { const x = Math.round(x0 - uy * 5), y = Math.round(y0 + ux * 5); if (free(x, y, 6) && !water.at(x, y) && !street.at(x, y) && !planks.at(x, y)) { put(x, y, 5, () => post(c, x, y)); lamps.push([x, y - 5]); } }));

  // Trees, where nothing else is.
  const kindsOfTree = TREES[look.trees ?? ({ forest: 'forest', plains: 'plains', highland: 'plains', desert: 'desert', mountain: 'rock', snow: 'snow', swamp: 'swamp', ash: 'ash' } as Record<string, string>)[look.land ?? 'forest']];
  const noTree = street.grow(3).or(water.grow(4)).or(planks.grow(3)).or(decks.grow(3)).or(walled.grow(2)).or(cliff.grow(2)).or(kinds('districts', 'field', 'level').reduce((m, s) => m.area(all(s.points)), blank()).grow(4)).or(kinds('ground', 'green', 'courtyard').reduce((m, s) => m.area(all(s.points)), blank()).grow(2));
  const waves = Array.from({ length: 5 }, () => [0.008 + roll() * 0.02, 0.008 + roll() * 0.03, roll() * 7]), thick = (x: number, y: number) => waves.reduce((a, [u, v, w]) => a + Math.sin(x * u + w) * Math.cos(y * v + w * 2), 0) / 2.2;
  const trees: Point[] = [], wild = look.wild ?? (look.land === 'desert' || look.land === 'mountain' || look.land === 'ash' ? 0.25 : 1);
  for (let i = 0; i < 9000 * wild && trees.length < 900 * wild; i++) {
    const x = 3 + ((roll() * (W - 6)) | 0), y = 10 + ((roll() * (H - 6)) | 0);
    if (noTree.at(x, Math.min(H - 1, y)) || noTree.at(x - 3, y - 3) || noTree.at(x + 3, y - 3) || (town.at(x, y) && roll() < 0.9) || (front && (y < peak(x) + 40 || roll() < 0.6)) || thick(x, y) < roll() * 1.6 - 0.75) continue;
    if (trees.some(([u, v]) => Math.abs(x - u) < 6 && Math.abs(y - v) < 4) || taken.some(([u, v, w]) => Math.abs(x - u) < w / 2 + 5 && v - y < 14 && y - v < 6 && !(y < v - 14))) continue;
    if (points.some(({ at: [u, v] }) => Math.abs(x - u) < 12 && y > v && y - v < 14)) continue;
    const kind = pick(kindsOfTree); trees.push([x, y]); stand.push({ x, y, draw: () => tree(c, x, y, kind) });
  }
  stand.sort((a, b) => a.y - b.y || a.x - b.x).forEach((s) => s.draw());
  if (look.falls) mist(c, falling, water, f.to);

  // What it costs to walk there, one letter a cell.
  const letters: string[] = [], pierLike = planks.or(decks);
  for (let y = 0; y < H; y += CELL) {
    let row = '';
    for (let x = 0; x < W; x += CELL) {
      const seen = { s: 0, p: 0, f: 0, w: 0, x: 0 };
      for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) { const X = x + i, Y = y + j; if (street.at(X, Y)) seen.s++; else if (pierLike.at(X, Y)) seen.p++; else if (water.at(X, Y)) seen.w++; else if (cliff.at(X, Y) || walled.at(X, Y)) seen.x++; else if (town.at(X, Y)) seen.f++; }
      row += seen.s > 1 ? 's' : seen.p > 1 ? 'p' : seen.w > 7 ? 'w' : seen.x > 7 ? 'x' : seen.f > 7 ? 'f' : 'o';
    }
    letters.push(row.replace(/(.)\1+/g, (run, letter: string) => `${run.length}${letter}`));
  }
  return { picture: c, data: { format: 1, id, status: String(layout.status ?? 'draft'), size: SIZE, frame: { space: layout.frame.space, from: [cut(from[0]), cut(from[1])], scale: cut(scale) }, points, exits, lamps: lamps.map(([x, y]) => [Math.round(x), Math.round(y)]), walk: letters } };
}

const cut = (n: number) => Math.round(n * 1000) / 1000;
const middle = (p: Point[]): Point => [p.reduce((a, q) => a + q[0], 0) / Math.max(1, p.length), p.reduce((a, q) => a + q[1], 0) / Math.max(1, p.length)];
const darker = (h: string) => [0, 2, 4].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.86).toString(16).padStart(2, '0')).join('');

/** A way out, moved onto the picture's border when it's past it or far inside. */
function edge([x, y]: Point, W: number, H: number, water: Mask, boat: boolean): Point {
  const turn = Math.atan2(y - H / 2, x - W / 2);
  for (let i = 0; ; i++) {
    const a = turn + ((i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI) / 60, dx = Math.cos(a), dy = Math.sin(a), k = Math.min((W / 2 - 14) / Math.max(0.01, Math.abs(dx)), (H / 2 - 16) / Math.max(0.01, Math.abs(dy)));
    const at: Point = [Math.round(W / 2 + dx * k), Math.round(H / 2 + dy * k + 4)];
    if (water.at(...at) === boat || i > 60) return at;
  }
}
/** The middle of a road, a little off the straight line when it's long. */
function bend(a: Point, b: Point, roll: () => number): Point { const off = Math.hypot(a[0] - b[0], a[1] - b[1]) > 90 ? 14 : 0; return [a[0] * 0.45 + b[0] * 0.55 + (roll() - 0.5) * off, a[1] * 0.45 + b[1] * 0.55 + (roll() - 0.5) * off]; }
/** The street a road from outside joins: near, and not across the water. */
function dryest(a: Point, hubs: Point[], water: Mask): Point | null {
  let best: Point | null = null, least = Infinity;
  for (const b of hubs) { let cost = 0; walk([a, b], 6, (x, y) => { cost += water.at(x, y) ? 9 : 1; }); if (cost < least) { least = cost; best = b; } }
  return best;
}

/** Moves the places apart until each can be pressed by itself, and off the water's edge. */
function spread<T extends { at: Point; sprite: { wide: number; tall: number }; shoreside: boolean }>(places: T[], water: Mask, planks: Mask, W: number, H: number): T[] {
  const dry = water.not(planks).grow(4), wetFar = water.not(planks), out = places.map((p) => ({ ...p, at: [...p.at] as Point }));
  const move = (p: (typeof out)[number]) => {
    p.at = [Math.max(24, Math.min(W - 24, p.at[0])), Math.max(46, Math.min(H - 14, p.at[1]))];
    const [x, y] = p.at.map(Math.round);
    if (p.shoreside ? !dry.at(x, y) || wetFar.at(x, y) : dry.at(x, y)) {
      const fits = (X: number, Y: number) => X > 23 && Y > 45 && X < W - 23 && Y < H - 13 && (p.shoreside ? dry.at(X, Y) && !wetFar.at(X, Y) : !dry.at(X, Y));
      find: for (let r = 1; r < (p.shoreside ? 60 : 22); r++) for (let i = 0; i < 32; i++) { const X = Math.round(x + r * Math.cos((i * Math.PI) / 16)), Y = Math.round(y + r * Math.sin((i * Math.PI) / 16)); if (fits(X, Y)) { p.at = [X, Y]; break find; } }
    }
  };
  out.forEach(move);
  for (let turn = 0; turn < 80; turn++) {
    let moved = false;
    for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++) {
      const a = out[i], b = out[j], needX = Math.max(25, (a.sprite.wide + b.sprite.wide) / 2 + 3), dx = a.at[0] - b.at[0], dy = a.at[1] - b.at[1], low = dy > 0 ? a : b, needY = Math.max(24, Math.min(46, low.sprite.tall + 4));
      if (Math.abs(dx) >= needX || Math.abs(dy) >= needY) continue;
      moved = true;
      const px = needX - Math.abs(dx), py = needY - Math.abs(dy);
      if (px <= py) { const s = dx < 0 || (dx === 0 && i % 2) ? -1 : 1; a.at[0] += (s * px) / 2 + s * 0.6; b.at[0] -= (s * px) / 2 + s * 0.6; } else { const s = dy < 0 ? -1 : 1; a.at[1] += (s * py) / 2 + s * 0.6; b.at[1] -= (s * py) / 2 + s * 0.6; }
    }
    out.forEach(move);
    if (!moved) break;
  }
  for (const p of out) p.at = [Math.round(p.at[0]), Math.round(p.at[1])];
  return out;
}

/** A pier from the shore into the water, and the boats beside it. */
function landing(x: number, y: number, water: Mask, W: number, H: number): [Mask, [number, number, string | undefined][]] {
  const m = new Mask(W, H), ways: Point[] = [[0, 1], [1, 0], [-1, 0], [0, -1]];
  const wet = (d: Point) => { let n = 0; for (let i = 3; i < 34; i++) if (water.at(x + d[0] * i, y + d[1] * i)) n++; return n; };
  const d = ways.reduce((a, b) => (wet(b) > wet(a) + 2 ? b : a));
  if (wet(d) < 6) return [m, []];
  let long = 0; for (let i = 0; i < 26; i++) if (water.at(x + d[0] * i, y + d[1] * i) || i < 9) long = i;
  m.line([[x, y], [x + d[0] * long, y + d[1] * long]], 6);
  const ships: [number, number, string | undefined][] = [], ends: [number, number][] = d[0] === 0 ? [[-14, 0.62], [14, 0.8]] : [[0, 0.5], [6, 1]];
  ends.forEach(([o, k], n) => { const bx = Math.round(x + d[0] * long * k + (d[0] === 0 ? o : 0)), by = Math.round(y + d[1] * long * k + (d[0] === 0 ? 2 : n ? 11 : -8)); if (water.at(bx - 7, by) && water.at(bx + 7, by) && water.at(bx, by + 3)) ships.push([bx, by, n ? undefined : 'ffffff']); });
  return [m, ships];
}
function board(c: Canvas, m: Mask): void { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.at(x, y)) { const flat = m.at(x - 6, y) && m.at(x + 6, y); c.dot(x, y, (flat ? x : y) % 3 ? 'b86f50' : '733e39'); if (!m.at(x, y + 1)) c.dot(x, y + 1, '3f2832'); } }
function post(c: Canvas, x: number, y: number): void { c.col(x, y - 6, y, '3f2832'); c.box(x - 1, y - 8, x + 1, y - 6, 'fee761'); c.row(x - 1, x + 1, y - 9, '3f2832'); }

function paintWater(c: Canvas, m: Mask, s: (typeof WATERS)[keyof typeof WATERS], roll: () => number): void {
  const d = m.far(true), at = (f: (n: number) => boolean) => m.where((x, y) => f(d[y * m.w + x]));
  c.fill(m, s.mid); c.fill(at((n) => n > 18), s.deep); c.fill(at((n) => n < 5), s.near); c.fill(at((n) => n < 3), s.edge); c.speckle(at((n) => n > 5), [...s.marks], 0.011, [2, 5], roll);
}
const FIELDS: [string, string][] = [['63c74d', '3e8948'], ['fee761', 'd99f3e'], ['b86f50', '8f5f45'], ['8fd05a', '4c9a45']];
function field(c: Canvas, m: Mask, [a, b]: [string, string]): void { c.fill(m.grow(1), '7d5a3e'); c.fill(m, a); c.fill(m.where((_x, y) => y % 3 === 0), b); }
function rock(c: Canvas, m: Mask, roll: () => number): void { c.fill(m, '9a7350'); c.speckle(m, ['7d5a3e', 'b58a62'], 0.16, [1, 2], roll); c.fill(m.where((x, y) => !m.at(x, y - 5)), 'c79a6b'); for (let x = 0; x < c.w; x += 5) { const y = (roll() * c.h) | 0; for (let j = y; j < y + 90; j++) if (m.at(x, j) && m.at(x, j - 7) && (j - y) % 34 < 14) c.dot(x, j, '5e4130'); } }
function steps(c: Canvas, p: Point[], half: number): void { walk(p, 3, (x, y, ux, uy) => { const flat = Math.abs(uy) > Math.abs(ux); if (flat) c.row(Math.round(x) - half, Math.round(x) + half, Math.round(y), 'a5714c'); else c.col(Math.round(x), Math.round(y) - half, Math.round(y) + half, 'a5714c'); }); }
/** Where the mountain's outline is. */
const peak = (x: number) => 46 + Math.abs(x - SIZE[0] / 2) * 0.34 + 9 * Math.sin(x / 13) + 6 * Math.sin(x / 5.3) - 16 * Math.exp(-(((x - 420) / 60) ** 2));
/** A town built up a mountain, seen from the front: sky, the mountain, and a ledge under every street. */
function mountainside(c: Canvas, roll: () => number, streets: Point[][]): void {
  const full = new Mask(c.w, c.h, new Uint8Array(c.w * c.h).fill(1)), top = peak;
  c.fill(full, '8fd6f5'); for (let i = 0; i < 9; i++) { const x = (roll() * c.w) | 0, y = 10 + ((roll() * 70) | 0); c.round(x, y, 18, 3, 'ffffff'); c.round(x + 7, y - 3, 9, 3, 'ffffff'); }
  c.fill(full.where((x, y) => y > top(x + 90) + 26), 'b9a0a8');
  const m = full.where((x, y) => y > top(x)); c.fill(m, '9a7350'); c.speckle(m, ['8c6848', 'a88058', '7d5a3e'], 0.1, [2, 6], roll);
  c.fill(m.where((x, y) => y < top(x) + 9 + 4 * Math.sin(x / 4)), 'ffffff');
  for (const p of streets) { const wide = new Mask(c.w, c.h).line(p.map(([x, y]) => [x, y - 5] as Point), 17); c.fill(wide.and(m), 'd2a878'); const foot = new Mask(c.w, c.h).line(p.map(([x, y]) => [x, y + 7] as Point), 9).and(m); c.fill(foot, '7d5a3e'); c.speckle(foot, ['5e4130', '9a7350'], 0.14, [1, 3], roll); }
}
function wall(p: Point[], kind: string, street: Mask, add: (x: number, y: number, draw: (c: Canvas) => void) => void): void {
  const wood = kind === 'wood-people-wall'; let n = 0;
  walk(p, 3, (x0, y0) => { const x = Math.round(x0), y = Math.round(y0), i = n++; if (street.at(x, y) || street.at(x + 3, y) || street.at(x - 3, y)) return;
    add(x, y, (c) => { if (wood) { c.box(x - 1, y - 9 - (i % 2), x + 1, y, i % 2 ? 'b86f50' : '9a5b42'); c.dot(x, y - 10 - (i % 2), 'e4a672'); c.dot(x + 1, y, '3f2832'); } else { c.box(x - 2, y - 7, x + 1, y, '8b9bb4'); c.box(x - 2, y - 8, x + 1, y - 7, 'c0cbdc'); if (i % 2) c.box(x - 1, y - 9, x, y - 9, 'c0cbdc'); c.row(x - 2, x + 1, y, '5a6988'); } }); });
}
function mist(c: Canvas, falling: Mask, water: Mask, foot: number): void {
  const spots: Point[] = []; for (let x = 0; x < c.w; x += 12) if (falling.at(x, foot + 6)) spots.push([x, foot + 14]);
  for (let y = foot - 26; y < foot + 54; y++) for (let x = 0; x < c.w; x++) {
    if (!water.at(x, y)) continue;
    let k = 0; for (const [u, v] of spots) k = Math.max(k, 1 - Math.hypot(x - u, (y - v) * 1.4) / 28);
    k = Math.floor(Math.max(0, k) * 4) * 0.15; if (!k) continue;
    const i = y * c.w + x, v = c.px[i], mix = (s: number) => Math.round((((v >> s) & 255) * (1 - k) + 255 * k) / 4) * 4; c.px[i] = (Math.min(255, mix(16)) << 16) | (Math.min(255, mix(8)) << 8) | Math.min(255, mix(0));
  }
}
