// A layout (drafts/layouts/<id>.json) as a pixel city view: the picture, and the data that says where things are on it.
// The same layout always gives the same picture, so moving a point in the editor moves it in every game that shows it.
// What is around the town comes from the world map (scenery.ts and nature.ts), the small streets and houses between the
// layout's major roads from town.ts, and how a town looks (its roofs, special buildings) from drafts/pixel.json.
import type { Item, Layout, Point } from '../model.ts';
import daylight from '../../../daylight/daylight.json' with { type: 'json' };
import { Canvas, FLAME, FOST, Mask, dice, walk } from './canvas.ts';
import { cavern, terraces } from './mountain.ts';
import { NONE, access, around, joined, of, round, type Access, type Joined, type Second, type ViewDoor } from './inside.ts';
import { COUNTRY, WATERS, drift, carbey, farms, field, ofKind, paintWater, peak, range, giants, reeds, rock, woods, type Peak } from './nature.ts';
import { shortcut } from './roads.ts';
import { CROPS, DUNES, FLOOR, FLOWER, LAND, PLANTS, STREET, mild } from './seasons.ts';
import { LETTERS, WET, type Ground, type Scenery } from './scenery.ts';
import { ROOFS, SPRITES, TREES, boat, ruins, tree, type Roof } from './sprites.ts';
import { flower, sweetSting, type Yard } from './landmarks.ts';
import { FRONTS, SHOP, shopfront } from './shops.ts';
import { lanes, nearest, pack, small } from './town.ts';
import { gates } from './gates.ts';
import { levelAt, levelsOf } from '../heights.ts';
import { groundOf, paintYard } from './yards.ts';

/** The picture, in its own pixels: wide enough for a computer's screen in a game drawn at 1x, scrolled on a phone. */
export const SIZE: Point = [640, 400];
/** One cell of `walk` covers this many pixels each way. */
export const CELL = 4;
/** What a cell is, in `walk`'s letters. */
export const GROUND = { s: 'street', f: 'town ground', o: 'open country', p: 'pier or bridge', w: 'water', x: 'blocked' } as const;

export interface Look {
  land?: keyof typeof LANDS; roofs?: string[]; walls?: string[]; trees?: string; water?: keyof typeof WATERS; size?: number; shift?: Point;
  /** How full of houses the blocks are (1 is every free spot; 0 leaves only the ones the layout draws), and how full of trees the open country is. */
  houses?: number; wild?: number;
  /** True: a village's houses are as wide as the layout draws them. Without it every one is 9 to 11 pixels. */
  sized?: boolean;
  /** How far from a major road the town reaches, in pixels. */
  reach?: number;
  /** How many Sweet Stings fly around the nests the layout draws, and big flowers grow there. */
  swarm?: number; flowers?: number;
  /** How much of the land near the town is fields. */
  farms?: number;
  /** How much more of the world map shows at the picture's edges (0: the same scale everywhere). */
  far?: number;
  /** The part of the layout's frame that keeps the town's scale, when a spot of the town lies out in the country (Forway's docks). */
  town?: [number, number, number, number];
  /** How tall the mountains are, 1 being usual, and whether they have snow on top. */
  peaks?: number; snow?: boolean;
  /** Ruins scattered over the layout's ground, and small houses among them. */
  ruins?: number; cottages?: number;
  /** The kind of ground in the place itself, a letter of scenery.ts, where the map only shows what the artist put on it. */
  ground?: Ground; within?: number;
  /** Reads one kind of ground on the map as another, where the author says the country is different. */
  swap?: Record<string, Ground>;
  /** Banks of fog over the ground. */
  fog?: number;
  /** False: no road leads out. */
  paths?: boolean;
  /** Roads with no houses along them, by their id in the layout. */
  bare?: string[];
  /** Streets stop at the water instead of crossing it on bridges. */
  bridges?: boolean;
  /** Whose water it is inside the layout: its own drawing ('layout'), or the world map ('map'). */
  sea?: 'layout' | 'map';
  /** "mild": it never gets cold here, so a few trees turn, hardly any goes bare, and there is no snow. */
  seasons?: 'mild';
  /** Quarters of the town, clockwise from the north west, each with its own ground and roofs. */
  quarters?: { inside: string; moat: number; ground: string[]; roofs: string[] };
  /** The town's levels stand on a cliff, and the water beside them falls. */
  falls?: boolean;
  /** The town is inside a mountain: rock all round its streets, and the desert in front of its doors. Roads close together share one. */
  cave?: boolean;
}
export interface Thing { /** The place across the lane from it, straight below it in the picture, so that the two face each other. */ across?: string; /** The middle of its yard, in the layout's units, when that isn't the place's own spot. */ middle?: Point; draw?: string; roof?: string; flag?: string; sign?: string; floors?: number; wide?: number; /** Of an island: how many dots larger than life it is drawn, with water all round, so that what stands on it has room. */ room?: number }
export interface Looks { places: Record<string, Look>; things: Record<string, Thing> }

type Shape = Item & { kind: string; points: Point[]; closed?: boolean; width?: number; /** Metres from one street lamp to the next, down the middle of the road. */ lamps?: number; /** A wall with a gate on every road through it. */ gated?: boolean; /** What a field grows, when it isn't left to chance. */ crop?: string };
type Spot = Item & { kind: string; at: Point; ref?: string | null; name?: string | null; basis?: string; leads?: string[]; access?: Access };
export interface ViewPoint { id: string; ref: string | null; kind: string; name: string | null; basis: string; at: Point; tall: number; access?: Access; floors?: string[]; /** The level of the town it stands on (`levels`). */ level?: string }
export interface ViewData extends Joined {
  format: 1; id: string; status: string; size: Point;
  /** Picture pixel = (layout point - from) x scale. */
  frame: { space: string; from: Point; scale: number };
  /** What one unit of a second view is in metres, and how high its floor is up to the next one, where that is known. */
  metres_per_unit?: number; scale_basis?: string; storey?: number; storey_basis?: string;
  /** The levels of a town that has some, one above the other: how high each is, in metres above the town's lowest ground, and its outline. */
  levels?: { id: string; name: string | null; height: number; basis: string; area: Point[] }[];
  points: ViewPoint[]; exits: { id: string; kind: string; leads: string[]; at: Point }[]; lamps: Point[]; walk: string[];
}

/** The ground inside a town, and the ground around it when there is no world map to read. */
const EARTH = { floor: ['c79a6b', 'bb8d60', 'd2a878'], road: ['ead4aa', 'd9bf92', 'f6e6c4'], edge: 'a5714c' };
const LANDS = {
  forest: { ...EARTH, around: 'f' }, plains: { ...EARTH, around: 'g' }, highland: { ...EARTH, around: 'g' },
  desert: { floor: ['d2a878', 'c79a6b', 'dcb488'], road: ['f6e6c4', 'ead4aa', 'fff6dc'], edge: 'a5714c', around: 'd' },
  mountain: { floor: ['c4a27a', 'b8956a', 'd0b088'], road: ['ead4aa', 'd9bf92', 'f6e6c4'], edge: '7d5a3e', around: 'm' },
  snow: { floor: ['c6d3e0', 'b8c8d8', 'd8e2ec'], road: ['a9b6c8', '9aa8bc', 'bac6d6'], edge: '7d8ca4', around: 'i' },
  swamp: { floor: ['8f7a52', '82704a', '9c875e'], road: ['c4ae80', 'b39d70', 'd2be92'], edge: '5e4a34', around: 'f' },
  ash: { floor: ['96847c', '88766f', 'a4928a'], road: ['c8b4a4', 'b8a494', 'd8c6b8'], edge: '54443f', around: 'a' },
} as const;

/** What a place is drawn as when drafts/pixel.json doesn't say: by its kind, then by the words in its id. */
const BY_KIND: Record<string, string> = { inn: 'inn', gate: 'arch', 'tribe-hut': 'cruro-hut', home: 'house', market: 'market', trader: 'stall', workshop: 'hall', 'food-stall': 'stall', lender: 'hall', camp: 'tent', dock: 'none', pier: 'none', scientist: 'hall', embassy: 'embassy', lighthouse: 'lighthouse' };
/** Kinds that look the same in every town, so a player knows them. */
const OWN_ROOF: Record<string, string> = { workshop: 'slate', lender: 'bark', home: 'brown', scientist: 'teal' };
// Every kind of shop has a front of its own (shops.ts).
for (const [kind, front] of Object.entries(FRONTS)) { SPRITES[`shop-${kind}`] = { draw: shopfront(front), ...SHOP }; BY_KIND[kind] = `shop-${kind}`; }
const BY_WORD: [RegExp, string][] = [[/(hostel|hotel|lodge|\binn)$/, 'inn'], [/embassy/, 'embassy'], [/castle$|palace/, 'castle'], [/market/, 'market'], [/fountain/, 'fountain'], [/geyser/, 'geyser'], [/quarry|pit$/, 'pit'], [/mining|mine/, 'mine'], [/stadium/, 'stadium'], [/bell/, 'bell'], [/factory|extract|processing/, 'factory'], [/statue|homage/, 'statue'], [/farm|herd/, 'farm'], [/hive/, 'hive'], [/ruin/, 'ruin'], [/camp$/, 'tent'], [/hut$/, 'hut'], [/dock|port$|wharf/, 'none'], [/mill/, 'mill'], [/elevator/, 'lift']];
/** A place that belongs on the shore, such as a dock. */
export const WATERSIDE = (p: Spot) => p.kind === 'dock' || p.kind === 'pier' || /dockyard$|-docks?$|-port$|wharf$/.test(String(p.id));
const HOUSES: readonly string[] = ['house', 'stilt-house', 'ruined-house', 'home', 'to-go-restaurant'];
const PLANKS: readonly string[] = ['dock', 'boardwalk', 'bridge'];
const WIDE: Record<string, number> = { 'main-street': 6, 'main-road': 6, 'ring-road': 5, street: 4, trail: 3, lane: 3, quay: 4, dock: 5, boardwalk: 4, bridge: 5, 'cliff-walk': 3, stairs: 3, terrace: 4, elevator: 1 };

export function pixelView(layout: Layout, looks: Looks, scenery?: Scenery, second: Second = NONE, year = false): { picture: Canvas; data: ViewData; /** Where its small houses are. */ homes: Point[] } {
  const [W, H] = SIZE, id = layout.id, look = looks.places[id] ?? {}, roll = dice(id), pick = <T>(list: readonly T[]): T => list[(roll() * list.length) | 0];
  const land = LANDS[look.land ?? 'forest'], seas = WATERS[look.water ?? 'salt'], c = new Canvas(W, H, year && !look.cave), local = layout.frame.space === 'local', city = layout.kind === 'city', front = layout.frame.view === 'front';
  const [bx0, by0, bx1, by1] = look.town ?? layout.frame.bounds ?? [0, 0, 1, 1];
  // A village is measured in metres, far wider than its houses: fit those. A house has to stay a house, so not too small.
  const homes = local ? ((layout.buildings as Shape[] | undefined) ?? []).map((b) => middle(b.points)) : [], hx = homes.map((p) => p[0]), hy = homes.map((p) => p[1]);
  const [x0, y0, x1, y1] = homes.length > 2 ? [Math.min(...hx), Math.min(...hy), Math.max(...hx), Math.max(...hy)] : [bx0, by0, bx1, by1];
  const scale = look.size ?? (local ? Math.max(1.1, Math.min(1.35, 560 / (x1 - x0), 340 / (y1 - y0))) : Math.min(470 / (bx1 - bx0), 290 / (by1 - by0)));
  const from: Point = [(x0 + x1) / 2 + (look.shift?.[0] ?? 0) - W / 2 / scale, (y0 + y1) / 2 + (look.shift?.[1] ?? 0) - H / 2 / scale];
  const t = ([x, y]: Point): Point => [(x - from[0]) * scale, (y - from[1]) * scale], all = (p: Point[]) => p.map(t);
  const list = (part: string): Shape[] => (layout[part] as Shape[] | undefined) ?? [], kinds = (part: string, ...k: string[]) => list(part).filter((s) => k.includes(s.kind));
  const blank = () => new Mask(W, H), full = new Mask(W, H, new Uint8Array(W * H).fill(1)), area = (shapes: Shape[]) => shapes.reduce((m, s) => m.area(all(s.points)), blank());
  const line = (s: Shape, w?: number, points = s.points) => new Mask(W, H).line(all(s.closed ? [...points, points[0]] : points), w ?? WIDE[s.kind] ?? 3);
  // How many pixels wide a village's house is, where it isn't one size for every village.
  const sized = look.sized ? list('buildings').filter((b) => b.kind === 'house' && b.points.length === 4).map((b) => Math.max(6, Math.round(Math.hypot(b.points[1][0] - b.points[0][0], b.points[1][1] - b.points[0][1]) * scale)))[0] : undefined;
  const thingOf = (s: { id: unknown }): Thing | undefined => looks.things[`${id}/${String(s.id)}`];

  // What the ground is, from the world map. The town itself keeps its scale; past it the map draws together towards the
  // picture's edge, so the coast or the mountains it lies by are in sight.
  const toMap = mapOf(layout, scale, from, [bx0, by0, bx1, by1], look.far ?? 0.6), wobble = drift(`${id} edges`), wobble2 = drift(`${id} edges too`), jitter = local ? 1.1 : 0.7, here = LETTERS.indexOf(look.ground ?? (local && land.around === 'm' ? 'g' : land.around));
  const ground = new Uint8Array(W * H).fill(LETTERS.indexOf(land.around));
  const inside = blank().area(all([[bx0, by0], [bx1, by0], [bx1, by1], [bx0, by1]]));
  if (scenery && toMap && !front) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [mx, my] = toMap(x, y); const g = scenery.at([mx + (wobble(x * 2.6, y * 2.6) - 0.5) * jitter * 2, my + (wobble2(x * 2.6, y * 2.6) - 0.5) * jitter * 2]); ground[y * W + x] = LETTERS.indexOf(look.swap?.[g] ?? g); }
  const kindAt = (want: string) => ofKind(ground, W, H, LETTERS, want), letter = (x: number, y: number): Ground => LETTERS[ground[y * W + x]] as Ground;
  c.dry = (x, y) => letter(Math.max(0, Math.min(W - 1, x | 0)), Math.max(0, Math.min(H - 1, y | 0))) === 'd'; if (look.seasons === 'mild') c.mild = mild;

  // Streets the layout draws: the major roads.
  const ways = front ? [] : kinds('ways', 'main-street', 'main-road', 'ring-road', 'street', 'trail', 'lane', 'quay'), lines = ways.map((s) => all(s.closed ? [...s.points, s.points[0]] : s.points));
  const spots = ((layout.places as Spot[] | undefined) ?? []).map((p) => ({ p, at: t(p.at) }));
  const dressOf = (p: Spot) => { const special = thingOf(p) ?? looks.things[String(p.id)], word = BY_WORD.find(([r]) => r.test(String(p.id)))?.[1], name = special?.draw ?? BY_KIND[p.kind] ?? word ?? 'inn'; return { special, name, sprite: SPRITES[name] }; };
  // The ground a great building keeps to itself. It stays where the map puts it, and the rest makes room.
  const yards = spots.flatMap(({ p, at }) => { const { special, sprite } = dressOf(p); return sprite.yard ? [{ p, ...groundOf(sprite.yard, round(special?.middle ? t(special.middle) : at), W, H) }] : []; }), kept = yards.reduce((m, y) => m.or(y.all), blank());
  const majors = ways.filter((s) => s.kind !== 'trail' && s.kind !== 'main-road' && !look.bare?.includes(s.id as string)), core = majors.reduce((m, s) => m.or(line(s)), blank());

  // Water: the world map's, and what the layout draws that the map doesn't have (a lake dug by people, a moat). A river or
  // canal is a line as wide as the layout says. A layout that keeps its own sea ('layout') meets the map's at its border.
  let sea = kindAt(WET), water = blank(); const boiling = kindAt('b'), reedy = kindAt('l');
  // A village by the sea draws its own shore, and so does a layout that says so.
  const ownSea = look.sea ? look.sea === 'layout' : local && kinds('ground', 'water').length > 0;
  if (ownSea || !scenery) {
    const own = blank(); for (const s of kinds('ground', 'water', 'river')) if (s.closed !== false && s.points.length > 2 && !s.width) own.area(all(s.points)); else line(s, Math.max(8, (s.width ?? 10) * scale)).on.forEach((v, i) => { if (v) own.on[i] = 1; });
    if (scenery) { const inL = own.far(true), outL = own.far(), inS = sea.far(true), outS = sea.far(), deep = inside.far(true); sea = full.where((x, y) => { const i = y * W + x, k = Math.min(1, Math.max(0, (deep[i] - 4) / (local ? 70 : 34))), near = (v: number) => Math.min(v, 40); return (near(inL[i]) - near(outL[i])) * k + (near(inS[i]) - near(outS[i])) * (1 - k) > 0; }); } else sea = own;
  } else for (const s of kinds('ground', 'water', 'river')) {
    const m = s.closed !== false && s.points.length > 2 && !s.width ? blank().area(all(s.points)) : line(s, Math.max(8, (s.width ?? 10) * scale)), size = m.on.reduce((a, v) => a + v, 0);
    if (m.and(sea).on.reduce((a, v) => a + v, 0) < size * 0.3) sea = sea.or(m);
  }
  water = sea;
  const channels = kinds('ways', 'canal').map((s) => line(s, Math.max(4, (s.width ?? 2) * scale))), cut = channels.reduce((m, s) => m.or(s), blank());
  water = water.or(cut);
  // Dry where people live: a village's houses and lanes, the islands, the tribes' land and the ground under a town's streets.
  const built = list('buildings').reduce((m, b) => { const [x, y] = middle(all(b.points)); return m.dot(x, y, local ? 15 : 9, local ? 12 : 7); }, blank());
  const isles = kinds('ground', 'island').flatMap((s) => { const n = thingOf(s)?.room; return n ? [blank().area(all(s.points)).grow(n)] : []; });
  for (const m of isles) { water = water.or(m.grow(7)); sea = sea.or(m.grow(7)); }
  const firm = isles.reduce((m, s) => m.or(s), blank()).or(area([...kinds('ground', 'island'), ...kinds('districts', 'tribe-land', 'level')]).or(built).or(local ? core.grow(6) : blank()).or(local ? spots.filter(({ p }) => !WATERSIDE(p)).reduce((m, { at }) => m.dot(at[0], at[1], 14, 11), blank()) : blank()));
  water = water.not(local ? smooth(firm, 13) : firm);
  // A canal dug through ground that the map has as sea is a canal there too.
  const dug = kinds('ground', 'island').length ? cut.and(firm) : blank(); sea = sea.not(dug); water = water.or(dug);
  const sewers = kinds('ground', 'water').filter((s) => thingOf(s)?.draw === 'sewage').map((s) => blank().area(all(s.points)).grow(3)); for (const m of sewers) water = water.or(m);

  // Ground that was under what is dry now, or that the map hides under a drawing of the town.
  const heart = look.within ? spread2(spots.map((s) => s.at), look.within, W, H, id) : null;
  for (let i = 0; i < ground.length; i++) if (!water.on[i] && (WET.includes(LETTERS[ground[i]]) || (heart?.on[i] ?? 0))) ground[i] = here;
  if (local || layout.kind === 'city') { const soft = firm.grow(local ? 8 : 0).or(core.grow(6)); for (let i = 0; i < ground.length; i++) if (soft.on[i] && 'mcf'.includes(LETTERS[ground[i]]) && !(LETTERS[ground[i]] === 'f')) ground[i] = LETTERS[ground[i]] === 'c' ? LETTERS.indexOf('m') : ground[i]; }

  // The ways out: a road follows the ground to the picture's edge, a boat the water. The layout says only which way it leaves.
  const nodes = lines.flatMap((l) => { const out: Point[] = []; walk(l, 6, (x, y) => { if (x > 0 && y > 0 && x < W && y < H) out.push([Math.round(x), Math.round(y)]); }); return out; }).filter(([x, y]) => !water.at(x, y));
  const cliffs = kindAt('c').not(water), high = kindAt('mk').not(water), hubs = nodes.length ? nodes : spots.filter(({ at: [x, y], p }) => !water.at(x, y) && !WATERSIDE(p)).map((s) => s.at), exits: ViewData['exits'] = [], outRoads: Point[][] = [], wakes: Point[][] = [];
  let street = core; for (const s of ways) street = street.or(line(s));
  const crossing = water.far(true), landSide = water.far();
  // A town inside a mountain has one main door (drafts/sides.json), and every road out leaves from it, over the ground in front.
  const main = look.cave ? of(second.doors, id).find((d) => d.at && d.draw) : undefined, gate: Point | null = main ? t(main.at as Point).map(Math.round) as Point : null;
  for (const e of (layout.exits as Spot[] | undefined) ?? []) {
    if (e.kind === 'village') { const [x, y] = t(e.at); exits.push({ id: String(e.id), kind: e.kind, leads: e.leads ?? [], at: [Math.round(x), Math.round(y)] }); continue; }
    const boatly = e.kind === 'boat', want = border(t(e.at), W, H), seaside = boatly ? spots.filter(({ p }) => WATERSIDE(p)).map((s) => s.at) : [];
    const starts = boatly ? shoreline(seaside.length ? seaside : hubs, water, crossing) : gate ? [gate] : hubs;
    const cost = (x: number, y: number) => { const i = y * W + x, wet = water.on[i] === 1; if (gate && y < gate[1] + 16) return y < gate[1] ? 900 : 6; if (boatly) return wet ? (crossing[i] < 6 ? 2 : 1) : 40; return wet ? 9 : street.on[i] ? 0.5 : cliffs.on[i] ? 7 : high.on[i] ? 3 : landSide[i] < 7 ? 2.2 : LETTERS[ground[i]] === 'f' ? 1.3 : 1; };
    const end = (at: Point) => { const i = Math.min(H - 1, at[1]) * W + Math.min(W - 1, at[0]); if (boatly !== (water.on[i] === 1) && (boatly || crossing[i] > 3)) return 900; return Math.hypot(at[0] - want[0], at[1] - want[1]) * 0.42 + exits.reduce((a, q) => { const d = Math.hypot(at[0] - q.at[0], at[1] - q.at[1]); return a + (d < 46 ? (46 - d) * 3 : 0); }, 0); };
    const way = front || !starts.length ? null : shortcut(starts, W, H, cost, end), last = way?.[0] ?? want;
    exits.push({ id: String(e.id), kind: e.kind, leads: e.leads ?? [], at: [Math.round(Math.max(14, Math.min(W - 14, last[0]))), Math.round(Math.max(20, Math.min(H - 12, last[1])))] });
    if (!way || (look.paths === false && !boatly)) continue;
    const past: Point = [last[0] < 6 ? -4 : last[0] > W - 7 ? W + 4 : last[0], last[1] < 6 ? -4 : last[1] > H - 7 ? H + 4 : last[1]];
    (boatly ? wakes : outRoads).push([past, ...way]);
  }
  if (!nodes.length && !front && spots.length > 1 && !kinds('districts', 'tribe-land').length && look.houses !== 0) for (const s of spots.slice(1)) if (!water.at(...s.at) && !(s.p.kind in FRONTS)) outRoads.push([s.at, spots[0].at]);
  const roads = outRoads.reduce((m, r) => m.or(blank().line(r, city ? 4 : 5)), blank());
  // The public ways through a town that is closed to visitors: wider than its other streets.
  const open = of(second.ways, id).map((s) => ({ ...s, points: all(s.points) }));
  street = street.or(roads); for (const s of open) street = street.or(blank().line(s.points, s.width));
  for (const y of yards) street = street.or(y.road).not(y.all).or(y.bridges);
  let planks = blank(); for (const s of kinds('ways', ...PLANKS)) planks = planks.or(line(s));
  if (look.bridges !== false) planks = planks.or(street.and(water)); else planks = planks.or(roads.and(water).not(core.grow(2)));
  street = street.not(water).not(planks);

  // The town: the blocks behind the major roads, with side streets through them.
  const levels = kinds('districts', 'level').map((s) => all(s.points).map((p) => p[1])), f = { from: Math.max(...(levels[0] ?? [0])) - 4, to: Math.min(...(levels[1] ?? [0])) + 6 };
  let cliff = cliffs, falling = blank();
  if (look.falls) { cliff = full.where((x, y) => y > f.from + 8 * Math.sin(x / 17) + 10 * Math.sin(x / 47) && y < f.to + 9 * Math.sin(x / 23) + 6 * Math.sin(x / 9)).not(water); falling = water.where((_x, y) => y > f.from - 26 && y < f.to + 12); }
  // Fields the author drew: the town leaves them alone.
  const sown = area(kinds('districts', 'field').filter((s) => s.crop)).not(street.grow(2));
  const grid = city && majors.length > 0 && look.houses !== 0 && !front, rough = drift(`${id} outline`), reach = look.reach ?? 34;
  let town = blank(), alleys = blank(), front2 = 0;
  if (grid) {
    const near = nearest(majors.map((s) => all(s.closed ? [...s.points, s.points[0]] : s.points)), W, H), ribbon = outRoads.length && !gate ? roads.far() : null;
    town = full.where((x, y) => { const i = y * W + x, r = reach * (0.45 + 0.8 * rough(x * 1.4, y * 1.4) + 0.35 * rough(x * 4 + 900, y * 4)); return near.far[i] < r || (ribbon !== null && ribbon[i] < 13 && near.far[i] < r + 42); });
    town = town.grow(15).shrink(15).or(town);
    town = town.not(water.grow(2)).not(cliff.grow(1)).not(sown.grow(1)); if (levels.length) town = town.and(area(kinds('districts', 'level')).shrink(2));
    alleys = lanes(town.shrink(1), near, 16, 39).not(street.grow(1));
    if (look.cave) { const door = Math.min(H - 34, Math.max(...exits.map((e) => t(((layout.exits as Spot[]).find((q) => q.id === e.id) as Spot).at)[1])) + 2), doors = exits.map((e) => e.at[0]).sort((a, b) => a - b), hole = blank(); if (!gate) doors.forEach((x, n) => { if (n && x - doors[n - 1] < 90) hole.area([[doors[n - 1] - 6, door - 44], [x + 6, door - 44], [x + 6, door], [doors[n - 1] - 6, door]]); }); if (gate) hole.area([[gate[0] - 37, door - 44], [gate[0] + 37, door - 44], [gate[0] + 37, door - 20], [gate[0] + 28, door - 18], [gate[0] + 28, door], [gate[0] - 28, door], [gate[0] - 28, door - 18], [gate[0] - 37, door - 20]]); const hall = town.grow(6).or(gate ? hole : roads.grow(5).or(hole)); cliff = full.where((_x, y) => y < door).not(hall); town = town.where((_x, y) => y < door - 6); alleys = alleys.and(town); front2 = door; }
  } else if (!front) town = ways.reduce((m, s) => (s.kind === 'trail' || s.kind === 'main-road' ? m : m.or(line(s))), blank()).grow(5).not(water);

  // Painting it, from the ground up.
  let tiers: ReturnType<typeof terraces> | null = null;
  if (front) tiers = terraces(c, kinds('districts', 'level').map((s) => all(s.points)), id);
  else {
    for (const l of new Set(ground)) { const k = COUNTRY[LETTERS[l] as Ground], m = ofKind(ground, W, H, LETTERS, LETTERS[l]); c.dyed(LAND[LETTERS[l] as Ground], () => { c.fill(m, k.base); c.speckle(m, k.specks, 0.05, [1, 4], roll); c.speckle(m, [k.light], 0.006, [0, 1], roll); }); }
    const shore = water.not(cut).grow(4).not(water).not(cliff); for (const l of new Set(ground)) { const k = COUNTRY[LETTERS[l] as Ground].shore, m = shore.and(ofKind(ground, W, H, LETTERS, LETTERS[l])); c.dyed(LETTERS[l] === 'd' ? LAND.d : STREET, () => { c.fill(m, k[0]); c.speckle(m, [k[1], k[2]], 0.06, [1, 2], roll); }); }
    if (look.cave) cavern(c, cliff, front2, roll); else rock(c, cliff, roll, look.falls ? undefined : ['7d6440', '6c5636', '8c7048', 'a08858', '4e3e28']);
  }
  const fields = area(kinds('districts', 'field')), greens = area(kinds('ground', 'green', 'courtyard'));
  const keepOut = street.grow(3).or(planks.grow(3)).or(water.grow(5)).or(cliff.grow(2)).or(town.grow(2)).or(fields.grow(2)).or(spots.reduce((m, { at }) => m.dot(at[0], at[1] - 6, 24, 20), blank())).or(kinds('districts', 'village', 'bandit-camp', 'cruro-camp', 'tribe-land').reduce((m, s) => m.area(all(s.points)), blank()).grow(6)).or(built.grow(4));
  const share = look.farms ?? (grid && !['desert', 'mountain', 'snow', 'ash'].includes(look.land ?? 'forest') ? 0.55 : 0), farmed = share > 0 ? farms(c, kindAt('gsf').not(keepOut), town.far(), 62, share, id) : blank();
  for (const s of kinds('districts', 'field')) if (s.crop === 'carbey') carbey(c, blank().area(all(s.points)).not(water).not(street.grow(2)), roll); else field(c, blank().area(all(s.points)).not(water).not(street.grow(3)), pick(FIELDS));
  // How a town's own ground goes with the seasons: in the desert it pales as the sand does.
  const floors = look.land === 'desert' ? DUNES : FLOOR, paved = look.land === 'desert' ? DUNES : STREET;
  c.dyed(floors, () => { c.fill(town, land.floor[0]); c.speckle(town, [land.floor[1], land.floor[2]], 0.05, [1, 3], roll); }); { const rim = town.not(town.shrink(1)).where((x, y) => (x + y) % 2 === 0); for (let i = 0; i < rim.on.length; i++) if (rim.on[i]) { const l = LETTERS[ground[i]] as Ground; c.dyed(LAND[l], () => c.dot(i % W, (i / W) | 0, COUNTRY[l].base)); } }
  for (const s of kinds('ground', 'green')) { const m = blank().area(all(s.points)); c.dyed(PLANTS, () => { c.fill(m, '63c74d'); c.speckle(m, ['4c9a45'], 0.08, [1, 3], roll); }); }
  for (const s of kinds('ground', 'courtyard')) { const m = blank().area(all(s.points)); c.dyed(FLOOR, () => { c.fill(m.grow(1), '8b9bb4'); c.fill(m.where((x, y) => (((x >> 2) + (y >> 2)) & 1) === 0), 'c0cbdc'); }); }
  for (const s of kinds('districts', 'tribe-land')) { const m = blank().area(all(s.points)); c.dyed(PLANTS, () => { c.fill(m.grow(3).not(m).and(water), '6b7a42'); c.fill(m, '4b6b3c'); c.speckle(m, ['557845', '3f5c34', '7a9a4a'], 0.06, [1, 3], roll); }); }
  if (!front) {
    paintWater(c, water.not(cut.not(sea)), seas, roll); paintWater(c, boiling.and(water), WATERS.hot, roll); const pads = reedy.and(water); c.fill(pads.where((x, y) => (x * 3 + y * 5) % 11 < 2), '3a9a7a'); reeds(c, pads.shrink(2), roll);
    c.fill(cut.grow(1).not(cut).not(sea), '9a8a6a'); c.fill(cut.grow(1).not(cut).not(sea).where((x) => x % 5 === 0), '6e6048'); c.fill(cut.not(sea), '3a94c8'); c.speckle(cut.not(sea), ['5cc4ec', '2b7bb0'], 0.12, [2, 6], roll);
    for (const m of sewers) { c.fill(m.grow(5).not(m), '7d6a44'); c.speckle(m.grow(5).not(m), ['5e4a2a', '94804e'], 0.2, [1, 2], roll); paintWater(c, m, WATERS.sewage, roll); scum(c, m, roll); }
  }
  if (look.falls) for (let i = 0; i < falling.on.length; i++) if (falling.on[i]) { const x = i % W, y = (i / W) | 0, k = (x * 7 + Math.floor((y + ((x * 13) % 17)) / (5 + (x % 4))) * 3) % 7; c.dot(x, y, k < 2 ? 'ffffff' : k === 2 ? '4fc1ee' : '8fd6f5'); }
  if (!front) for (const s of kinds('districts', 'level')) { const m = blank().area(all(s.points)); c.fill(m.grow(3).not(m).not(water), '7d5a3e'); }
  for (const way of wakes) { let n = 0; walk(way, 4, (x, y) => { if (n++ % 3 < 2 && water.at(x, y)) c.row(Math.round(x) - 1, Math.round(x) + 1, Math.round(y), 'ffffff'); }); }

  const roofsOf = (names: string[] | undefined): Roof[] => (names ?? ['blue', 'brown', 'slate']).map((n) => ROOFS[n]);
  let roofAt = (_x: number, _y: number): Roof => pick(roofsOf(look.roofs));
  if (look.quarters) {
    const q = look.quarters, ring = list('ways').find((s) => s.id === q.inside), m = blank().area(all(ring?.points ?? [])).grow(9), moat = m.grow(q.moat).not(m);
    const [cx, cy] = middle(all(ring?.points ?? [])), which = (x: number, y: number) => (y < cy ? (x < cx ? 0 : 1) : x < cx ? 3 : 2), bridge = moat.and(street.grow(3)); // clockwise from the north west
    paintWater(c, moat.not(bridge), WATERS.fresh, roll); water = water.or(moat.not(bridge)); town = town.not(moat); alleys = alleys.not(moat);
    q.ground.forEach((g, n) => { const part = m.or(bridge).where((x, y) => which(x, y) === n); c.fill(part, g); c.speckle(part, [darker(g)], 0.08, [1, 3], roll); });
    c.fill(m.not(m.shrink(2)), 'e8e2f0');
    const inner = m;
    roofAt = (x, y) => (inner.at(x, y) ? ROOFS[pick([q.roofs[which(x, y)], q.roofs[which(x, y)], look.roofs?.[0] ?? 'slate'])] : pick(roofsOf(look.roofs)));
  }
  for (const y of yards) water = water.or(y.water); town = town.not(kept); alleys = alleys.not(kept);
  c.dyed(paved, () => {
    c.fill(alleys, land.floor[2]); c.speckle(alleys, [land.road[1]], 0.3, [1, 2], roll);
    c.fill(street.grow(1).not(water).not(planks), land.edge); c.fill(street, land.road[0]); c.speckle(street, [land.road[1], land.road[2]], 0.05, [1, 2], roll);
  });
  for (const y of yards) paintYard(c, y, roll);
  for (const s of kinds('ways', 'terrace')) { const m = line(s).not(street).not(water); c.fill(m, '9a7350'); c.fill(m.not(m.shrink(1)), '5e4130'); }
  for (const s of kinds('ways', 'cliff-walk')) { const m = line(s); c.fill(m.grow(1), '5e4130'); c.fill(m, 'e4c49a'); street = street.or(m); planks = planks.not(m); }
  for (const s of kinds('ways', 'stairs')) { const m = line(s, 4); c.fill(m.grow(1), '7d5a3e'); c.fill(m, 'ead4aa'); steps(c, all(s.points), 1); street = street.or(m); }
  c.fill(planks.grow(1).where((x, y) => planks.at(x, y - 1)), '3f2832'); c.dyed(STREET, () => board(c, planks));
  for (const s of kinds('ways', 'elevator')) { const p = all(s.points); c.line(p.map(([x, y]) => [x + 2, y + 1] as Point), '3f2832'); c.line(p, 'ead4aa'); const [x, y] = p[(p.length / 2) | 0]; c.box(x - 3, y - 3, x + 3, y + 3, '733e39'); c.box(x - 2, y - 2, x + 2, y + 1, 'fee761'); }
  if (!kinds('walls', ...WALLS).some((s) => s.gated)) for (const s of kinds('districts', 'badge-line')) walk(all([...s.points, s.points[0]]), 1, (x, y) => { if (((x + y) | 0) % 5 < 3) c.dot(x, y, 'fee761'); });

  // What stands on it. Everything goes in one list, drawn from the back to the front.
  const stand: { x: number; y: number; draw: () => void }[] = [], taken: [number, number, number][] = [], lamps: Point[] = [], lived: Point[] = []; // `lived` is where its houses are
  const put = (x: number, y: number, wide: number, draw: () => void) => { stand.push({ x, y, draw }); taken.push([x, y, wide]); };
  const fire = daylight.lamps.torches.includes(id), light = fire ? FLAME : FOST;
  const cold = look.land === 'snow', wallAt0 = (x: number, y: number) => (look.walls ?? ['ffffff', 'ead4aa'])[(x * 3 + y) % (look.walls?.length ?? 2)];
  const wallAt = () => pick(look.walls ?? ['ffffff', 'ead4aa']);
  const walls = kinds('walls', ...WALLS), walled = walls.reduce((m, s) => m.or(line(s, 6)), blank());
  for (const s of walls) wall(all(s.closed ? [...s.points, s.points[0]] : s.points), s.kind, street, (x, y, draw) => stand.push({ x, y, draw: () => draw(c) }));
  for (const s of walls) if (s.gated) for (const g of gates(all(s.closed ? [...s.points, s.points[0]] : s.points), street, s.kind)) { lamps.push(...g.lamps); for (const d of g.stand) stand.push({ x: d.x, y: d.y, draw: () => d.draw(c) }); }

  const places = across(spots.map(({ p, at }) => {
    const mine = yards.find((y) => y.p === p);
    return { p, at: mine ? [mine.at[0], mine.at[1] + mine.yard.up] as Point : at, ...dressOf(p), shoreside: WATERSIDE(p), shop: p.kind in FRONTS };
  }), (some) => spread(some, water, planks, W, H, tiers?.floors ?? (look.cave ? town : undefined), walls.filter((s) => s.gated).flatMap((s) => { const out: Point[] = []; walk(all(s.closed ? [...s.points, s.points[0]] : s.points), 3, (x, y) => out.push([x, y])); return out; })));
  // The doors to its other views: one of its places, one of the layout's own buildings, or a doorway that is drawn here.
  const doors: ViewDoor[] = of(second.doors, id).map((d) => {
    if (d.point) {
      const place = places.find(({ p }) => p.id === d.point);
      if (!place) throw new Error(`drafts/sides.json: door ${d.id} of ${id} is at ${d.point}, which is not one of its places.`);
      return { id: d.id, point: d.point, at: place.at, to: d.to, ...(d.arrive && { arrive: d.arrive }), ...access(d.access), basis: d.basis };
    }
    const b = d.building ? list('buildings').find((s) => s.id === d.building) : undefined, foot = b && all(b.points);
    if (!foot && !d.at) throw new Error(`drafts/sides.json: door ${d.id} of ${id} has no "at", and no building ${d.building ?? ''} in the layout.`);
    const at = round(foot ? [middle(foot)[0], Math.max(...foot.map((p) => p[1]))] : t(d.at!)), sprite = SPRITES[d.draw ?? b?.kind ?? 'doorway'];
    if (!b) put(at[0], at[1], sprite.wide, () => sprite.draw(c, at[0], at[1], { roof: ROOFS.clay, wall: 'ead4aa', w: 13, floors: 1, lamps }));
    return { id: d.id, at, to: d.to, ...(d.arrive && { arrive: d.arrive }), kind: d.kind ?? 'gate', name: d.name ?? null, tall: sprite.tall, ...access(d.access), basis: d.basis };
  });
  const heights = levelsOf(layout).filter((l) => l.height !== undefined);
  const onLevel = (p: Spot): { level?: string } => { const l = levelAt(heights, p.at); return l ? { level: l.id } : {}; };
  // Where a town keeps business and housing apart (shops/shops.json, `cultures`): paved ground for its shops, and no house on it.
  const trade = area(kinds('districts', 'business')).not(fields);
  const points: ViewPoint[] = []; let plaza = trade;
  let decks = planks;
  for (const { p, at: [x, y], special, name, sprite, shoreside } of places) {
    const own = dice(String(p.id)), roof = special?.roof ? ROOFS[special.roof] : OWN_ROOF[p.kind] ? ROOFS[OWN_ROOF[p.kind]] : name === 'embassy' ? ROOFS.white : name === 'castle' ? roofsOf(look.roofs)[0] : roofsOf(['red', 'green', 'brown', 'slate', 'pink', 'teal', 'violet', 'straw'])[(own() * 8) | 0];
    const dress = { roof, wall: name === 'embassy' ? 'ead4aa' : own() < 0.5 ? 'ffffff' : 'ead4aa', w: special?.wide ?? (name === 'house' ? 12 : 13 + ((own() * 3) | 0)), floors: special?.floors ?? (name === 'hall' ? 1 : name === 'inn' ? (/hostel|hut/.test(String(p.id)) ? 1 : 2) : 2), flag: special?.flag ?? (name === 'embassy' ? '0099db' : undefined), sign: special?.sign ?? (name === 'inn' ? 'fee761' : undefined), chimney: true, lit: !fire, lamps };
    if (shoreside) { const [m, ships] = landing(x, y, water, W, H); decks = decks.or(m); stand.push({ x, y: -50, draw: () => { c.dyed(STREET, () => board(c, m)); for (const [bx, by, sail] of ships) boat(c, bx, by, sail); } }); taken.push([x, y, 24]); lamps.push([x, y - 4]); stand.push({ x: x + 5, y, draw: () => post(c, x + 5, y, light) }); }
    else if (!tiers && water.at(x, y) && !planks.at(x, y)) { const m = blank(); for (let j = -5; j <= 3; j++) for (let i = -(sprite.wide >> 1) - 2; i <= (sprite.wide >> 1) + 2; i++) m.set(x + i, y + j); decks = decks.or(m); stand.push({ x, y: -40, draw: () => c.dyed(STREET, () => board(c, m)) }); }
    else if (grid && name !== 'none') for (let j = -7; j <= 5; j++) for (let i = -(sprite.wide >> 1) - 3; i <= (sprite.wide >> 1) + 3; i++) if (Math.abs(i) + Math.abs(j) < (sprite.wide >> 1) + 9) plaza.set(x + i, y + j);
    put(x, y, sprite.wide, () => sprite.draw(c, x, y, dress)); if (special?.across) taken.push([x, y + 9, sprite.wide]); // nothing grows in the lane
    if (name === 'tent' && /camp/.test(String(p.id))) for (const [i, j] of [[-19, 5], [18, 7], [-9, 15], [10, -10]]) if (!water.at(x + i, y + j)) put(x + i, y + j, 13, () => SPRITES.tent.draw(c, x + i, y + j, dress));
    points.push({ id: String(p.id), ref: p.ref ?? null, kind: p.kind, name: p.name ?? null, basis: p.basis ?? 'proposed', at: [x, y], tall: shoreside && name === 'none' ? 6 : sprite.tall, ...access(p.access), ...onLevel(p) });
  }
  plaza = plaza.not(water).not(street).not(kept); c.dyed(floors, () => { c.fill(plaza, land.floor[2]); c.speckle(plaza, [land.road[1]], 0.12, [1, 2], roll); });

  // Districts that are drawn as what's in them.
  for (const s of kinds('districts', 'village', 'bandit-camp', 'cruro-camp', 'tribe-land')) {
    const m = blank().area(all(s.points)), tribe = s.kind === 'tribe-land', deep = m.shrink(4), [cx, cy] = middle(all(s.points)), n = tribe ? 26 : 9;
    for (let i = 0; i < n * 7; i++) { const x = Math.round(cx + (roll() - 0.5) * (tribe ? 130 : 62)), y = Math.round(cy + (roll() - 0.5) * (tribe ? 120 : 44)); if ((tribe && !deep.at(x, y)) || !free(x, y, 11) || street.at(x, y) || wetNear(water, x, y, 8)) continue; const k = s.kind === 'village' ? 'house' : s.kind === 'bandit-camp' ? 'tent' : 'hut', r = roofAt(x, y); lived.push([x, y]); put(x, y, 14, () => SPRITES[k].draw(c, x, y, { roof: r, wall: 'b8956a', w: 9, floors: 1, lit: !fire, lamps })); }
  }
  // Houses: where the layout draws them, and packed into the blocks of a town that only has its major roads drawn.
  function free(x: number, y: number, wide: number): boolean { return x > 9 && x < W - 9 && y > 14 && y < H - 4 && !kept.at(x, y) && !taken.some(([u, v, w]) => Math.abs(x - u) < (w + wide) / 2 && Math.abs(y - v) < (w > 13 ? w * 0.62 : 9)); }
  for (const b of list('buildings')) {
    if (b.kind === 'ruin' || b.kind === 'ruined-house') { const [x, y] = middle(all(b.points)).map(Math.round); if (free(x, y, 15) && !wetNear(water, x, y, 8)) { lived.push([x, y]); put(x, y, 17, () => ruins(c, x, y, `${id} ${String(b.id)}`, look.land === 'snow')); } continue; }
    const [mx, my] = middle(all(b.points)), special = thingOf(b), big = special ?? (['castle', 'gateway', 'watchtower'].includes(b.kind) ? {} : undefined), k = special?.draw ?? (b.kind === 'home' && look.land === 'snow' ? 'snow-house' : b.kind === 'stilt-house' ? 'stilt' : b.kind === 'to-go-restaurant' ? 'stall' : b.kind === 'shop' ? 'hall' : b.kind in SPRITES ? b.kind : 'house');
    const foot = big ? Math.max(...all(b.points).map((p) => p[1])) : my + 4, x = Math.round(mx), y = Math.round(foot);
    if (!big && (!free(x, y, 11) || trade.at(x, y) || (k === 'house' && street.at(x, y)))) continue;
    const dress = { roof: roofAt(x, y), wall: wallAt(), w: k === 'house' ? (sized ?? pick([9, 10, 11])) : pick([9, 10, 11]), floors: 1, chimney: roll() < 0.25, lit: !fire, lamps };
    if (/house|home|stilt/.test(k)) lived.push([x, y]);
    put(x, y, SPRITES[k].wide > 14 ? SPRITES[k].wide : 12, () => SPRITES[k].draw(c, x, y, dress));
  }
  // A village's lanes have more houses than its layout draws, further back from the road.
  const allRuins = local && kinds('buildings', 'ruined-house', 'ruin').length > homes.length / 2;
  if (local && !allRuins) for (const l of lines) walk(l, 13, (x0, y0, ux, uy) => { for (const side of [-1, 1]) for (const off of [15, 29, 43]) { const x = Math.round(x0 - uy * off * side + (roll() - 0.5) * 9), y = Math.round(y0 + ux * off * side + 3 + (roll() - 0.5) * 7); if (roll() < (look.houses ?? 1) * (off === 15 ? 0.85 : off === 29 ? 0.6 : 0.28) && free(x, y, 11) && !trade.at(x, y) && x > 16 && y > 20 && x < W - 16 && !wetNear(water, x, y, 9) && !street.at(x, y) && !street.at(x, y - 5) && !street.at(x - 5, y) && !street.at(x + 5, y) && !planks.at(x, y) && !fields.at(x, y) && !greens.at(x, y) && !cliff.at(x, y) && !walled.at(x, y)) { const roof = roofAt(x, y), wide = sized ?? pick([8, 9, 10]); lived.push([x, y]); put(x, y, 12, () => SPRITES[cold ? 'snow-house' : 'house'].draw(c, x, y, { roof, wall: wallAt0(x, y), w: wide, floors: 1, chimney: (x + y) % 4 === 0, lit: !fire, lamps })); } } });
  const extra = (n: number, gapX: number, gapY: number, draw: (x: number, y: number) => void, wide: number) => { // spread over the layout's own ground
    let left = n; for (let turn = 0; turn < n * 14 && left > 0; turn++) { const x = Math.round((roll() * W * 0.94 + W * 0.03) / gapX) * gapX + ((roll() * 7) | 0) - 3, y = Math.round((roll() * H * 0.9 + H * 0.07) / gapY) * gapY + ((roll() * 7) | 0) - 3; if (!inside.at(x, y) || !free(x, y, wide) || wetNear(water, x, y, (wide >> 1) + 1) || street.at(x, y) || (cliff.at(x, y) && !look.ruins)) continue; left--; draw(x, y); }
  };
  if (look.ruins) extra(look.ruins, 1, 1, (x, y) => (lived.push([x, y]), put(x, y, 17, () => ruins(c, x, y, `${id} ${x} ${y}`, cold))), 16);
  if (look.cottages) extra(look.cottages, 1, 1, (x, y) => { const r = roofAt(x, y); lived.push([x, y]); put(x, y, 13, () => (cold ? SPRITES['snow-house'] : SPRITES.house).draw(c, x, y, { roof: r, wall: 'b8956a', w: 10, floors: 1, chimney: true, lit: !fire, lamps })); }, 13);
  if (grid) {
    const space = town.shrink(1).not(alleys).not(street.grow(1)).not(plaza).not(planks.grow(1)).not(decks.grow(2)).not(water.grow(2)).not(walled).not(kept.grow(2)).not(greens).not(fields).not(taken.reduce((m, [x, y, w]) => m.dot(x, y - 5, (w >> 1) + 1, 7), blank()));
    const { homes: rows, gardens } = pack(space, town.far(true), look.houses ?? 1, id), dark = (w: string) => (w === 'ffffff' || w === 'c0cbdc' ? '9fadc2' : 'b8956a');
    for (const h of rows) { const roof = roofAt(h.x, h.y), w = wallAt(), turned = roll() < 0.24; lived.push([h.x + (h.w >> 1), h.y]); stand.push({ x: h.x, y: h.y, draw: () => small(c, h.x, h.y, h.w, h.tall, roof, w, dark(w), turned) }); if (!fire && (h.x * 7 + h.y * 13) % 9 === 0) lamps.push([h.x + (h.w >> 1), h.y - 1]); }
    const kindsHere = TREES[look.trees ?? ({ desert: 'desert', mountain: 'rock', snow: 'snow', swamp: 'swamp', ash: 'ash' } as Record<string, string>)[look.land ?? 'forest'] ?? 'plains'];
    if (!look.cave) for (const [x, y] of gardens) if (roll() < 0.45) { const kind = pick(kindsHere); stand.push({ x, y, draw: () => tree(c, x, y, kind) }); }
  }
  if (tiers) { // houses along the back of every tier, tall ones as on the world map
    for (const [n, s] of kinds('districts', 'level').entries()) { const m = blank().area(all(s.points)); for (let x = 12; x < W - 12; x += 1) { let y = 0; while (y < H && !m.at(x, y)) y++; if (y >= H) continue; const Y = y + 7 + ((roll() * 3) | 0); if (!m.at(x - 5, Y) || !m.at(x + 5, Y) || !free(x, Y, 11) || roll() < 0.1) continue; const roof = roofAt(x, Y), floors = 1 + ((roll() * 2.4) | 0); lived.push([x, Y]); put(x, Y, 11, () => SPRITES.tower.draw(c, x, Y, { roof, wall: 'ead4aa', w: 9, floors, lamps })); x += n ? 3 : 4; } }
  }
  // Around the nests of the Sweet Stings: flowers as tall as a person, and the stings themselves in the air, over everything.
  const nests = stand.length && (look.swarm || look.flowers) ? [...list('buildings').filter((b) => b.kind === 'sting-nest').map((b) => middle(all(b.points))), ...places.filter((p) => p.name === 'sting-nest').map((p) => p.at)] : [];
  if (nests.length) {
    const own = dice(`${id} stings`), aloft: Point[] = [], by = (far: number): Point => { const [x, y] = nests[(own() * nests.length) | 0], a = own() * 2 * Math.PI, d = far * Math.sqrt(0.08 + 0.92 * own()); return [Math.round(x + d * Math.cos(a)), Math.round(y + d * 0.7 * Math.sin(a))]; };
    for (let n = 0, turn = 0; n < (look.flowers ?? 0) && turn < 4000; turn++) { const [x, y] = by(34), k = (own() * 5) | 0; if (!free(x, y, 6) || wetNear(water, x, y, 6) || street.at(x, y)) continue; n++; put(x, y, 6, () => c.dyed(FLOWER, () => flower(c, x, y, k))); }
    for (let turn = 0; aloft.length < (look.swarm ?? 0) && turn < 4000; turn++) { const [x, y] = by(74), high = 16 + ((own() * 16) | 0), left = own() < 0.5; if (x < 14 || x > W - 14 || y < 44 || y > H - 8 || aloft.some(([u, v]) => Math.abs(u - x) < 26 && Math.abs(v - y + high) < 16) || points.some(({ at: [u, v] }) => Math.abs(u - x) < 22 && Math.abs(v - 10 - y + high) < 20)) continue; aloft.push([x, y - high]); stand.push({ x, y: H + y, draw: () => sweetSting(c, x, y, high, left) }); }
  }
  // Lamp posts along the streets, so the town isn't dark at night.
  // Where the layout says that they stand in the middle of the road (Sanbi), a small garden of blue flowers is around each.
  const inMiddle = (n: number): boolean => ways[n].lamps !== undefined;
  if (city) lines.forEach((p, n) => inMiddle(n) && walk(p, 74, (x0, y0) => { const x = Math.round(x0), y = Math.round(y0) + 2; if (x > 6 && y > 12 && x < W - 6 && y < H - 4 && free(x, y, 6) && !water.at(x, y) && !planks.at(x, y)) { stand.push({ x, y, draw: () => { post(c, x, y, light); c.dyed(FLOWER, () => { c.row(x - 2, x + 2, y, '3e8948'); c.dots([[x - 2, y - 1], [x + 2, y - 1], [x, y]], '7ea2f0'); }); } }); lamps.push([x, y - 5]); } }));
  if (city) lines.forEach((p, n) => inMiddle(n) || walk(p, 74, (x0, y0, ux, uy) => { const x = Math.round(x0 - uy * 4), y = Math.round(y0 + ux * 4); if (x > 6 && y > 12 && x < W - 6 && y < H - 4 && free(x, y, 6) && !water.at(x, y) && !street.at(x, y) && !planks.at(x, y)) { stand.push({ x, y, draw: () => post(c, x, y, light) }); lamps.push([x, y - 5]); } }));

  // Mountains and trees, where nothing else is.
  if (!front) {
    const seen = points.reduce((m, { at: [x, y], tall }) => { for (let j = -tall - 4; j < 6; j += 2) m.dot(x, y + j, 15, 3); return m; }, blank()), busy = street.grow(2).or(town.grow(2)).or(planks.grow(2)).or(decks.grow(2)).or(water.grow(1)).or(built).or(kept.grow(3)).or(seen).or(walled.grow(3)).or(taken.reduce((m, [x, y, w]) => m.dot(x, y - 6, (w >> 1) + 1, 9), blank())).or(farmed.grow(1)).or(fields.grow(3)).or(greens.grow(2)).or(kinds('districts', 'level').concat(walls.filter((s) => s.closed && s.kind === 'palisade' && look.paths === false)).reduce((m, s) => m.area(all(s.points)), blank()).grow(4));
    const hills: Peak[] = range(kindAt('mki').not(water), letter, busy, id, look.peaks ?? 1, look.snow ?? false), covered = blank();
    for (const p of hills) { stand.push({ x: p[0], y: p[1], draw: () => peak(c, p) }); for (let j = 0; j < p[2]; j += 2) covered.dot(p[0], p[1] - j, (p[2] - j) * 0.8 + 1, 2); }
    for (const [x, y] of giants(W, H, (x, y) => letter(Math.max(0, Math.min(W - 1, x)), Math.min(H - 1, y)) === 'h' && !points.some(({ at: [u, v] }) => Math.abs(u - x) < 74 && y > v - 40 && y < v + 82) && !busy.at(x, Math.min(H - 1, y)) && !busy.at(x - 9, y - 3) && !busy.at(x + 9, y - 3), id)) { stand.push({ x, y, draw: () => SPRITES['hifuna-tree'].draw(c, x, y, { roof: ROOFS.bark, wall: 'ffffff' } as never) }); taken.push([x, y, 26]); }
    const no = busy.or(covered).or(cliff.grow(1)).or(water.grow(3)), leaf = look.trees ? TREES[look.trees] : undefined;
    for (const s of woods(W, H, letter, (x, y) => !no.at(x, Math.min(H - 1, y)) && !no.at(x - 3, y - 2) && !no.at(x + 3, y - 2) && !taken.some(([u, v, w]) => Math.abs(x - u) < w / 2 + 4 && v - y < 12 && y - v < 9), id, look.wild ?? 1, leaf)) stand.push({ x: s.x, y: s.y, draw: () => s.draw(c) });
  }
  stand.sort((a, b) => a.y - b.y || a.x - b.x).forEach((s) => c.stand(s.x, s.y, s.draw));
  if (look.fog) fogs(c, look.fog, id);

  // What it costs to walk there.
  const letters = cells({ street: yards.reduce((m, y) => m.or(y.paving), street.or(alleys)), planks: planks.or(decks), water, blocked: tiers ? tiers.walls : cliff.or(walled).or(yards.filter((y) => !y.yard.moat).reduce((m, y) => m.or(y.all), blank())), floor: tiers ? tiers.floors : town.or(plaza) });
  return { picture: c, homes: lived, data: { format: 1, id, status: String(layout.status ?? 'draft'), ...around(layout, second), size: SIZE, frame: { space: layout.frame.space, from: [cut3(from[0]), cut3(from[1])], scale: cut3(scale) }, ...(heights.length && { levels: heights.map((l) => ({ id: l.id, name: l.name, height: l.height!, basis: l.height_basis!, area: all(l.points).map(round) })) }), points, exits, ...joined(doors, [], open.map(({ view: _, ...w }) => ({ id: w.id, name: w.name, ...access(w.access), points: w.points.map(round), width: w.width, basis: w.basis }))), lamps: lamps.map(([x, y]) => [Math.round(x), Math.round(y)]), walk: letters } };
}

/** `walk`: what most of each cell is, one letter a cell. */
export function cells({ street, planks, water, blocked, floor }: Record<'street' | 'planks' | 'water' | 'blocked' | 'floor', Mask>): string[] {
  const letters: string[] = [];
  for (let y = 0; y < street.h; y += CELL) {
    let row = '';
    for (let x = 0; x < street.w; x += CELL) {
      const seen = { s: 0, p: 0, f: 0, w: 0, x: 0 };
      for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) { const X = x + i, Y = y + j; if (street.at(X, Y)) seen.s++; else if (planks.at(X, Y)) seen.p++; else if (water.at(X, Y)) seen.w++; else if (blocked.at(X, Y)) seen.x++; else if (floor.at(X, Y)) seen.f++; }
      row += seen.s > 3 ? 's' : seen.p > 1 ? 'p' : seen.w > 7 ? 'w' : seen.x > 7 ? 'x' : seen.f > 7 ? 'f' : 'o';
    }
    letters.push(row.replace(/(.)\1+/g, (run, l: string) => `${run.length}${l}`));
  }
  return letters;
}

const cut3 = (n: number) => Math.round(n * 1000) / 1000;
const middle = (p: Point[]): Point => [p.reduce((a, q) => a + q[0], 0) / Math.max(1, p.length), p.reduce((a, q) => a + q[1], 0) / Math.max(1, p.length)];
const darker = (h: string) => [0, 2, 4].map((i) => Math.round(parseInt(h.slice(i, i + 2), 16) * 0.86).toString(16).padStart(2, '0')).join('');

/** Where a way out reaches the picture's border, going straight on from the middle. */
function border([x, y]: Point, W: number, H: number): Point { const dx = x - W / 2 || 0.01, dy = y - H / 2 || 0.01, k = Math.min(W / 2 / Math.abs(dx), H / 2 / Math.abs(dy)); return [W / 2 + dx * k, H / 2 + dy * k]; }
/** The water nearest to where boats leave from. */
function shoreline(from: Point[], water: Mask, deep: Uint16Array): Point[] {
  const out: Point[] = [];
  for (const [x, y] of from) search: for (let r = 2; r < 200; r += 3) for (let i = 0; i < 24; i++) { const X = Math.round(x + r * Math.cos((i * Math.PI) / 12)), Y = Math.round(y + r * Math.sin((i * Math.PI) / 12)); if (water.at(X, Y) && deep[Y * water.w + X] > 4) { out.push([X, Y]); break search; } }
  return out;
}
/** From a pixel of the picture to a spot of the world map, or null when the layout doesn't say where it is. */
function mapOf(layout: Layout, scale: number, from: Point, [bx0, by0, bx1, by1]: number[], far: number): ((x: number, y: number) => Point) | null {
  const [W, H] = SIZE, frame = layout.frame as Layout['frame'] & { at?: Point; on_map?: number[] };
  if (frame.space === 'local') { // a village is a dot on the map: its own ground is close, and the country behind it comes in fast
    const at = frame.at; if (!at) return null;
    return (x, y) => { const dx = x - W / 2, dy = y - H / 2, r = Math.hypot(dx, dy) / (W / 2) || 1e-6, g = 20 * r + 80 * Math.max(0, (r - 0.35) / 0.65) ** 2; return [at[0] + (dx / (W / 2) / r) * g, at[1] + (dy / (W / 2) / r) * g]; };
  }
  const m = frame.on_map; if (frame.space === 'picture' && !m) return null;
  const rim = (a: number, b: number, half: number, size: number) => Math.min(0.92, Math.max(0.5, Math.abs((a - b) * scale - half) / size)), l = rim(bx0, from[0], W / 2, W / 2), r = rim(bx1, from[0], W / 2, W / 2), u = rim(by0, from[1], H / 2, H / 2), d = rim(by1, from[1], H / 2, H / 2);
  const on = (v: number, a: number, b: number, k: number) => { const s = Math.abs(v), e = v < 0 ? a : b; return Math.sign(v) * (s + (s > e ? k * ((s - e) / (1 - e)) ** 2 : 0)); };
  return (x, y) => {
    const X = from[0] + ((on((x - W / 2) / (W / 2), l, r, far) + 1) * W) / 2 / scale, Y = from[1] + ((on((y - H / 2) / (H / 2), u, d, far) + 1) * H) / 2 / scale;
    return m ? [m[0] * X + m[1] * Y + m[2], m[3] * X + m[4] * Y + m[5]] : [X, Y];
  };
}
const wetNear = (water: Mask, x: number, y: number, r: number): boolean => { for (let j = -r; j <= 3; j += 3) for (let i = -r; i <= r; i += 3) if (water.at(x + i, y + j)) return true; return false; };
/** Soft edges on a mask made of small round pieces. */
const smooth = (m: Mask, n: number): Mask => m.grow(n).shrink(n);
/** The ground round some spots, with an uneven edge. */
function spread2(at: Point[], reach: number, W: number, H: number, word: string): Mask { const m = new Mask(W, H), rough = drift(`${word} heart`); for (const [x, y] of at) m.dot(x, y, 3); const d = m.far(); return new Mask(W, H, new Uint8Array(W * H).fill(1)).where((x, y) => d[y * W + x] < reach * (0.7 + 0.6 * rough(x, y))); }
/** What floats on a sewage dump, and the pipes and stains around it. */
function scum(c: Canvas, m: Mask, roll: () => number): void {
  const deep = m.shrink(3); for (let n = 0; n < 90; n++) { const x = (roll() * c.w) | 0, y = (roll() * c.h) | 0; if (deep.at(x, y)) c.dot(x, y, '9aa03a'); }
  for (let y = 0; y < c.h; y += 3) for (let x = 0; x < c.w; x += 4) { if (!deep.at(x, y) || !deep.at(x + 5, y)) continue; const k = roll(); if (k < 0.12) { c.round(x + 2, y, 2, 1, '7a8a2c'); c.dot(x + 2, y - 1, 'a8b04a'); } else if (k < 0.2) { c.row(x, x + 3, y, '3a2a16'); c.dot(x + 1, y - 1, '6e5a2a'); } else if (k < 0.24) c.dots([[x, y], [x + 1, y - 1]], 'c0b48a'); }
}
/** Banks of fog, see-through and in steps of colour. */
function fogs(c: Canvas, thick: number, word: string): void {
  const f = drift(`${word} fog`), g = drift(`${word} fog too`);
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const rim = Math.max(Math.abs(x - c.w / 2) / (c.w / 2), Math.abs(y - c.h / 2) / (c.h / 2)), k = Math.floor(Math.max(0, f(x * 0.6, y * 2) * 0.6 + g(x * 1.3, y * 3.1) * 0.4 - 0.72 + rim * rim * 0.5) * thick * 6) * 0.13;
    if (k <= 0) continue;
    const a = Math.min(0.6, k), mix = (v: number, s: number, to: number) => Math.min(255, Math.round((((v >> s) & 255) * (1 - a) + to * a) / 4) * 4); c.blend(x, y, (v) => (mix(v, 16, 226) << 16) | (mix(v, 8, 234) << 8) | mix(v, 0, 242));
  }
}

/** Two places that face each other are moved as one, and then the far one is put straight behind the near one, with a lane between them. */
function across<T extends { p: { id: unknown }; at: Point; special?: Thing; sprite: { wide: number; tall: number } }>(places: T[], move: (some: T[]) => T[]): T[] {
  const far = places.filter((q) => q.special?.across), LANE = 4, facing = (q: T) => far.find((f) => f.special!.across === q.p.id);
  for (const f of far) if (!places.some((q) => q.p.id === f.special!.across)) throw new Error(`drafts/pixel.json: ${String(f.p.id)} is across from ${f.special!.across}, which is not in its town.`);
  const near = move(places.filter((q) => !far.includes(q)).map((q) => { const f = facing(q); return f ? { ...q, sprite: { ...q.sprite, tall: q.sprite.tall + LANE + f.sprite.tall } } : q; })), at = new Map(near.map((q) => [q.p.id, q.at]));
  return places.map((q) => { const to = at.get(q.p.id); if (to) return { ...q, at: to }; const n = places.find((o) => o.p.id === q.special!.across)!, [x, y] = at.get(n.p.id)!; return { ...q, at: [x, y - n.sprite.tall - LANE] as Point }; });
}
/** Moves a place off the ground another one keeps to itself, and out from behind its tower. */
function aside(owner: { at: Point; sprite: { tall: number; yard?: Yard } }, p: { at: Point; sprite: { wide: number; tall: number } }): boolean {
  const { rx, ry, up } = owner.sprite.yard!, tall = Math.max(20, p.sprite.tall), dx = p.at[0] - owner.at[0], dy = p.at[1] - tall / 2 - (owner.at[1] - up), a = rx + p.sprite.wide / 2 + 5, b = ry + tall / 2 + 5, k = Math.hypot(dx / a, dy / b);
  if (k < 1) { const far = 1 / Math.max(k, 0.05) + 0.02; p.at = [owner.at[0] + (k < 0.05 ? a : dx * far), p.at[1] + dy * (far - 1)]; return true; }
  const clear = 14 + p.sprite.wide / 2; if (dy < 0 && owner.at[1] - p.at[1] < owner.sprite.tall && owner.sprite.tall > 2 * ry && Math.abs(dx) < clear) { p.at = [owner.at[0] + (dx < 0 ? -clear - 1 : clear + 1), p.at[1]]; return true; }
  return false;
}
/** Moves the places apart until each can be pressed by itself, and off the water's edge. Shops come after the rest and make
 *  room for it, so a new shop never moves a place that the games know. */
function spread<T extends { at: Point; sprite: { wide: number; tall: number; yard?: Yard }; shoreside: boolean; shop: boolean }>(places: T[], water: Mask, planks: Mask, W: number, H: number, only?: Mask, rampart: Point[] = []): T[] {
  // What the layout puts straight in front of a walled castle's gate stays there, as Sanbi's fountain does: just past the gate, with the rest around it.
  const gated = (p: T) => places.find((o) => o !== p && o.sprite.yard && !o.sprite.yard.moat && Math.abs(o.at[0] - p.at[0]) < 1 && p.at[1] < o.at[1]), front = places.map((p): T | undefined => { const o = gated(p); return o && { ...p, at: [Math.round(o.at[0]), Math.round(o.at[1] - o.sprite.tall - 1)] }; }), held = front.filter((p) => p !== undefined);
  const first = settle(places.filter((p, i) => !p.shop && !front[i]), held, water, planks, W, H, only, rampart), after = settle(places.filter((p, i) => p.shop && !front[i]), [...first, ...held], water, planks, W, H, only, rampart);
  return places.map((p, i) => front[i] ?? (p.shop ? after : first).shift()!);
}
/** `held` is what stands already: it makes the others move and stays where it is. */
function settle<T extends { at: Point; sprite: { wide: number; tall: number; yard?: Yard }; shoreside: boolean }>(places: T[], held: T[], water: Mask, planks: Mask, W: number, H: number, only: Mask | undefined, rampart: Point[]): T[] {
  const dry = water.not(planks).grow(4), wetFar = water.not(planks), step = only?.shrink(4), out = places.map((p) => ({ ...p, at: [...p.at] as Point }));
  let crowded = false; // no room left on the ground: a house may stand on a deck over the water
  const move = (p: (typeof out)[number]) => {
    if (p.sprite.yard) return;
    p.at = [Math.max(24, Math.min(W - 24, p.at[0])), Math.max(46, Math.min(H - 14, p.at[1]))];
    if (crowded && !p.shoreside && !step) return;
    const [x, y] = p.at.map(Math.round);
    if (step ? !step.at(x, y) : p.shoreside ? !dry.at(x, y) || wetFar.at(x, y) : dry.at(x, y)) {
      const fits = (X: number, Y: number) => X > 23 && Y > 45 && X < W - 23 && Y < H - 13 && (step ? step.at(X, Y) : p.shoreside ? dry.at(X, Y) && !wetFar.at(X, Y) : !dry.at(X, Y));
      find: for (let r = 1; r < (p.shoreside || step ? 60 : 22); r++) for (let i = 0; i < 32; i++) { const X = Math.round(x + r * Math.cos((i * Math.PI) / 16)), Y = Math.round(y + r * Math.sin((i * Math.PI) / 16)); if (fits(X, Y)) { p.at = [X, Y]; break find; } }
    }
  };
  // Off a wall with gates, on the side where most of it already is.
  const clear = (p: (typeof out)[number]) => {
    if (!rampart.length || p.sprite.yard || p.shoreside) return;
    const half = p.sprite.wide / 2 + 5, tall = p.sprite.tall, hits = (X: number, Y: number) => rampart.some(([x, y]) => Math.abs(x - X) < half && y > Y - tall * 0.8 && y < Y + 12), [x, y] = p.at;
    if (!hits(x, y)) return;
    for (let r = 1; r < 40; r++) for (let i = 0; i < 24; i++) { const X = x + r * Math.cos((i * Math.PI) / 12), Y = y + r * Math.sin((i * Math.PI) / 12); if (!hits(X, Y) && ![...out, ...held].some((q) => q !== p && Math.abs(q.at[0] - X) < 25 && Math.abs(q.at[1] - Y) < 24)) { p.at = [X, Y]; return; } }
  };
  out.forEach(move); out.forEach(clear);
  for (let turn = 0; turn < 80; turn++) {
    let moved = false; crowded = turn > 44;
    for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++) {
      const a = out[i], b = out[j];
      if (a.sprite.yard || b.sprite.yard) { if (aside(...(a.sprite.yard ? [a, b] : [b, a]) as [typeof a, typeof a])) moved = true; continue; }
      const needX = Math.max(25, (a.sprite.wide + b.sprite.wide) / 2 + 3), dx = a.at[0] - b.at[0], dy = a.at[1] - b.at[1], low = dy > 0 ? a : b, needY = Math.max(24, low.sprite.tall > 56 ? low.sprite.tall + 4 : Math.min(46, low.sprite.tall + 4));
      if (Math.abs(dx) >= needX || Math.abs(dy) >= needY) continue;
      moved = true;
      const px = needX - Math.abs(dx), py = needY - Math.abs(dy);
      if (px <= py) { const s = dx < 0 || (dx === 0 && i % 2) ? -1 : 1; a.at[0] += (s * px) / 2 + s * 0.6; b.at[0] -= (s * px) / 2 + s * 0.6; } else { const s = dy < 0 ? -1 : 1; a.at[1] += (s * py) / 2 + s * 0.6; b.at[1] -= (s * py) / 2 + s * 0.6; }
    }
    for (const a of out) for (const b of held) {
      if (a.sprite.yard) continue; // a castle stays where its ground is
      if (b.sprite.yard) { if (aside(b as typeof b & { sprite: { yard: Yard } }, a)) moved = true; continue; }
      const needX = Math.max(25, (a.sprite.wide + b.sprite.wide) / 2 + 3), dx = a.at[0] - b.at[0], dy = a.at[1] - b.at[1], low = dy > 0 ? a : b, needY = Math.max(24, low.sprite.tall > 56 ? low.sprite.tall + 4 : Math.min(46, low.sprite.tall + 4)), px = needX - Math.abs(dx), py = needY - Math.abs(dy);
      if (px <= 0 || py <= 0) continue;
      moved = true;
      if (px <= py) a.at[0] += (dx < 0 ? -1 : 1) * (px + 0.6); else a.at[1] += (dy < 0 ? -1 : 1) * (py + 0.6);
    }
    out.forEach(clear); out.forEach(move);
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
function post(c: Canvas, x: number, y: number, light: string): void { c.col(x, y - 6, y, '3f2832'); c.box(x - 1, y - 8, x + 1, y - 6, light); c.row(x - 1, x + 1, y - 9, '3f2832'); }

const FIELDS: [string, string][] = [['63c74d', '3e8948'], ['fee761', 'd99f3e'], ['b86f50', '8f5f45'], ['8fd05a', '4c9a45']];
function steps(c: Canvas, p: Point[], half: number): void { walk(p, 3, (x, y, ux, uy) => { const flat = Math.abs(uy) > Math.abs(ux); if (flat) c.row(Math.round(x) - half, Math.round(x) + half, Math.round(y), 'a5714c'); else c.col(Math.round(x), Math.round(y) - half, Math.round(y) + half, 'a5714c'); }); }
const WALLS: readonly string[] = ['barrier', 'wood-people-wall', 'wall', 'palisade', 'barricade'];
function wall(p: Point[], kind: string, street: Mask, add: (x: number, y: number, draw: (c: Canvas) => void) => void): void {
  let n = 0;
  walk(p, kind === 'barricade' ? 9 : kind === 'barrier' ? 7 : 3, (x0, y0, ux) => {
    const x = Math.round(x0), y = Math.round(y0), i = n++; if (street.at(x, y) || street.at(x + 3, y) || street.at(x - 3, y)) return;
    add(x, y, (c) => {
      if (kind === 'wood-people-wall' || kind === 'palisade') { const h = 9 + (i % 2); c.box(x - 1, y - h, x + 1, y, i % 2 ? 'b86f50' : '9a5b42'); c.col(x + 1, y - h + 1, y, '733e39'); c.dot(x, y - h - 1, 'e4a672'); c.dot(x + 1, y, '3f2832'); if (kind === 'palisade') { c.dot(x, y - h - 2, 'ead4aa'); c.row(x - 1, x + 1, y - 5, '5e4130'); } }
      else if (kind === 'barricade') { for (let j = -4; j <= 4; j++) { c.dot(x + j, y - 4 + j, '733e39'); c.dot(x + j, y - 4 - j, 'b86f50'); c.dot(x + j + 1, y - 4 - j, '733e39'); } c.row(x - 5, x + 5, y - 4, '5e4130'); c.dots([[x - 4, y - 8], [x + 4, y - 8]], 'ead4aa'); c.row(x - 4, x + 5, y + 1, '4e4438'); }
      else if (kind === 'barrier') { const w = Math.abs(ux) > 0.5 ? 3 : 2; c.box(x - w, y - 4, x + w, y, '8b9bb4'); c.row(x - w + 1, x + w - 1, y - 5, 'c0cbdc'); c.row(x - w, x + w, y, '5a6988'); c.dot(x - w + 1, y - 2, i % 2 ? 'e43b44' : 'fee761'); c.dot(x + w - 1, y - 2, i % 2 ? 'e43b44' : 'fee761'); }
      else { c.box(x - 2, y - 7, x + 1, y, '8b9bb4'); c.box(x - 2, y - 8, x + 1, y - 7, 'c0cbdc'); if (i % 2) c.box(x - 1, y - 9, x, y - 9, 'c0cbdc'); c.row(x - 2, x + 1, y, '5a6988'); }
    });
  });
}
