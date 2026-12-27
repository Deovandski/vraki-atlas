// A lighthouse from close by (drafts/sides.json): the tower, large, on the coast where the world map has it, with a few of its
// village's houses to show how big it is. The rest is a city view like any other (view.ts), so the ground, the sea and the
// ways out come from the same world map, and a spot on the picture is a spot on the map.
import type { Item, Layout, Point } from '../model.ts';
import { Mask, dice, walk, type Canvas } from './canvas.ts';
import { WET, type Scenery } from './scenery.ts';
import { SPRITES } from './sprites.ts';
import { SIZE, pixelView, type Look, type Looks, type ViewData } from './view.ts';

/** Pixels of the picture for one unit of the world map, and how far under its middle the tower stands, in pixels. */
const SCALE = 5.5, DOWN = 104;

export function lighthouseView(id: string, at: Point, village: Layout, looks: Looks, scenery: Scenery, shore?: Point, year = false): { picture: Canvas; data: ViewData } {
  const roll = dice(id), land0 = (p: Point) => !WET.includes(scenery.at(p)), [W, H] = SIZE, half: Point = [W / 2 / SCALE, H / 2 / SCALE], mid: Point = [at[0], at[1] - DOWN / SCALE];
  // The map's picture has the tower over its own shore, so what is under it was read from beside it. It stands on a rock, joined
  // to the coast where there is one close by; with none, the rock is an island large enough for its village.
  let coast: Point | null = shore ?? null, best = shore ? 0 : 36; for (let y = -30; y <= 30; y++) for (let x = -36; x <= 36; x++) { const d = Math.hypot(x, y * 1.2); if (d < best && [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([i, j]) => land0([at[0] + x + i, at[1] + y + j])) && Array.from({ length: 12 }, (_, k) => land0([at[0] + x + 11 * Math.cos((k * Math.PI) / 6), at[1] + y + 11 * Math.sin((k * Math.PI) / 6)])).filter(Boolean).length > 6) { best = d; coast = [at[0] + x, at[1] + y]; } }
  const [rx, ry] = coast ? [9.5, 4.4] : [21, 9.5], foot: Point = coast ? [at[0], at[1] - 0.2] : [at[0] + 5, at[1] - 1.5];
  const rock: Point[] = Array.from({ length: 18 }, (_, k): Point => { const a = (k / 18) * 2 * Math.PI, r = 0.94 + 0.16 * roll(); return [foot[0] + rx * r * Math.cos(a), foot[1] + ry * r * Math.sin(a)]; });
  const neck: Point[] = []; if (coast && (shore || best > 2)) { const l = Math.hypot(coast[0] - at[0], coast[1] - at[1]), nx = -(coast[1] - at[1]) / l, ny = (coast[0] - at[0]) / l; for (const [t, w] of [[0, 8], [0.5, 7], [1, 11], [1.3, 9]]) { const q: Point = [at[0] + (coast[0] - at[0]) * t, at[1] + (coast[1] - at[1]) * t]; neck.unshift([q[0] + nx * w, q[1] + ny * w * 0.7]); neck.push([q[0] - nx * w, q[1] - ny * w * 0.7]); } }
  const within = (list: Point[], [x, y]: Point) => list.reduce((odd, a, i) => { const b = list[(i + 1) % list.length]; return (a[1] > y) !== (b[1] > y) && x < a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) ? !odd : odd; }, false);
  const dry = (p: Point) => land0(p) || within(rock, p) || within(neck, p);
  const near = (p: Point, r: number) => { for (let k = 0; k < 8; k++) if (!dry([p[0] + r * Math.cos((k * Math.PI) / 4), p[1] + r * Math.sin((k * Math.PI) / 4)])) return true; return !dry(p); };
  // Its path goes to where the land is.
  let sx = 0, sy = 0, n = 0; for (let y = -26; y <= 14; y += 2) for (let x = -40; x <= 40; x += 2) if (dry([at[0] + x, at[1] + y])) { sx += x; sy += y; n++; }
  const inland = Math.sign(sx) || 1, lane: Point[] = [[at[0], at[1] + 0.6], [at[0] + inland * 4, at[1] + 2.2]]; let end = lane[1];
  for (let k = 1; k < 9; k++) { const p: Point = [at[0] + inland * (4 + k * 4), at[1] + 2.2 - k * 0.8]; if (near(p, 2)) break; end = p; }
  if (end !== lane[1]) lane.push([(lane[1][0] + end[0]) / 2, (lane[1][1] + end[1]) / 2 + 1.4], end);
  // The village around it: small beside the tower, and never behind it or in the water.
  const homes: Point[] = [], open = (p: Point) => { const x = (p[0] - at[0]) * SCALE, y = (p[1] - at[1]) * SCALE; let off = true; walk(lane, 0.6, (u, v) => { if (Math.hypot(p[0] - u, (p[1] - v) * 1.5) < 2.6) off = false; }); return off && !(Math.abs(x) < 46 && y < 14 && y > -190) && Math.abs(p[0] - mid[0]) < half[0] - 3 && Math.abs(p[1] - mid[1]) < half[1] - 4 && !near(p, 2.4) && !homes.some(([u, v]) => Math.abs(u - p[0]) < 2.8 && Math.abs(v - p[1]) < 2.6); };
  const want = n < 120 ? 7 : 26; for (let turn = 0; turn < 900 && homes.length < want; turn++) { const a = roll() * 2 * Math.PI, r = 6 + 34 * roll() ** 1.3, p: Point = [at[0] + inland * 12 + r * Math.cos(a), at[1] - 6 + r * 0.6 * Math.sin(a)]; if (open(p)) homes.push(p); }
  // The ways out are the village's own.
  const b = village.frame.bounds ?? [0, 0, 1, 1], c: Point = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], big = Math.max(b[2] - b[0], b[3] - b[1]) / 2;
  const exits = ((village.exits as (Item & { kind: string; leads?: string[]; at: Point })[] | undefined) ?? []).map((e) => ({ ...e, at: [mid[0] + ((e.at[0] - c[0]) / big) * half[0] * 1.4, mid[1] + ((e.at[1] - c[1]) / big) * half[1] * 1.4] }));
  const item = { from: null, to: null, basis: 'drawn' };
  const layout = {
    format: 1, id, name: null, kind: 'lighthouse', status: 'draft', frame: { space: 'map', view: 'top', bounds: [mid[0] - half[0], mid[1] - half[1], mid[0] + half[0], mid[1] + half[1]] },
    ground: [{ ...item, id: 'rock', kind: 'island', points: rock, closed: true }, ...(neck.length ? [{ ...item, id: 'neck', kind: 'island', points: neck, closed: true }] : [])], ways: [{ ...item, id: 'path', kind: 'lane', points: lane }], districts: [], walls: [],
    buildings: homes.map(([x, y], k) => ({ ...item, id: `house-${k + 1}`, kind: 'house', points: [[x, y]] })), places: [{ ...item, id: 'lighthouse', kind: 'lighthouse', name: null, ref: null, at }], exits,
  } as unknown as Layout;
  const { land, trees, roofs, walls, water, swap, snow, peaks, fog, paths, seasons } = looks.places[village.id] ?? {}, look = Object.fromEntries(Object.entries({ land, trees, roofs, walls, water, swap, snow, peaks, fog, paths, seasons }).filter(([, v]) => v !== undefined)) as Look;
  return pixelView(layout, { places: { [id]: { ...look, size: SCALE, far: 0 } }, things: { [`${id}/lighthouse`]: { draw: 'great-lighthouse' } } }, scenery, undefined, year);
}

/**
 * The tower as it is on the world map: dark field stone like Forway's castle, a green banner down one side and a blue one down
 * the other, four small windows over the door, a room with great lit windows, and steam from the top.
 */
function tower(c: Canvas, X: number, Y: number, lamps: [number, number][]): void {
  const roll = dice('lighthouse stone'), full = new Mask(c.w, c.h);
  for (let i = -30; i < 44; i++) for (let j = -3; j < 9; j++) if (((i - 7) / 37) ** 2 + ((j - 2) / 6) ** 2 < 1) c.shade(X + i, Y + j);
  // A round wall: every column is cut a little lower towards the middle, and lit from the left.
  const round = (y1: number, y0: number, r: number, paint: (u: number, x: number, y: number) => string | null) => { for (let x = -r; x <= r; x++) { const u = x / (r + 0.5), low = Math.round(r * 0.17 * Math.sqrt(1 - u * u)); for (let y = y1; y <= y0; y++) { const k = paint(u, x, y); if (k) c.dot(X + x, Y + y + low - 4, k); } } };
  const shade = (list: string[], u: number, more = 0) => list[Math.max(0, Math.min(list.length - 1, Math.round(1.1 + Math.abs(u + 0.35) * 2.1 + more)))];
  const STONE = ['8a8482', '716b6a', '5a5555', '474344', '363335', '282629'], SLATE = ['8b8f99', '6b6f7a', '50545f', '3c3f49', '2b2d36', '1f2028'];
  const seeds: [number, number, number][] = []; for (let y = -112; y < 12; y += 8) for (let x = -36; x < 40; x += 9) seeds.push([x + roll() * 7 + (y % 16 ? 4 : 0), y + roll() * 6, roll()]);
  round(-94, 0, 30, (u, x, y) => { let a = 99, b = 99, v = 0; const ang = Math.asin(u) * 26; for (const [p, q, w] of seeds) { const d = Math.hypot(ang - p, (y - q) * 1.15); if (d < a) { b = a; a = d; v = w; } else if (d < b) b = d; } return b - a < 1.05 ? '1f1c20' : shade(STONE, u, v * 1.7 - 0.6 - (b - a > 4.5 ? 0.5 : 0)); });
  // The two banners, hung from the ledge.
  for (const [x0, x1, col, dark, lit] of [[-29, -23, '2f9e3a', '1d6b2a', '5fce5a'], [23, 29, '3b62c4', '26408c', '6f97ea']] as [number, number, string, string, string][]) for (let x = x0; x <= x1; x++) { const u = x / 30.5, low = Math.round(5.1 * Math.sqrt(1 - u * u)) - 4, len = -16 - Math.abs(x - (x0 + x1) / 2) * 2; for (let y = -92; y <= len; y++) c.dot(X + x, Y + y + low, x === x0 ? dark : x === x1 ? (x0 < 0 ? lit : dark) : (x + (y >> 3)) % 4 === 0 ? dark : col); c.dot(X + x, Y + len + low, 'fee761'); }
  // Four windows over the door.
  for (const y of [-80, -64, -48, -32]) { c.box(X - 4, Y + y, X + 4, Y + y + 9, '4a2f22'); c.box(X - 3, Y + y - 1, X + 3, Y + y + 9, '6b4630'); c.box(X - 2, Y + y + 1, X + 2, Y + y + 8, 'd8fbff'); c.row(X - 1, X + 1, Y + y, '9af0f7'); c.col(X, Y + y, Y + y + 8, '6b4630'); c.row(X - 2, X + 2, Y + y + 4, '6b4630'); c.row(X - 5, X + 5, Y + y + 10, '8a5f40'); }
  c.box(X - 8, Y - 13, X + 8, Y + 1, '3a2419'); c.round(X, Y - 13, 8, 6, '3a2419'); c.box(X - 6, Y - 12, X + 6, Y + 1, '7a4a2c'); c.round(X, Y - 12, 6, 5, '7a4a2c'); for (const i of [-3, 0, 3]) c.col(X + i, Y - 16, Y + 1, '5a3420'); c.dot(X + 4, Y - 6, 'fee761'); c.box(X - 10, Y + 2, X + 10, Y + 3, '8a8482'); c.row(X - 10, X + 10, Y + 4, '474344');
  // The ledge, the lit room, its roof, the small round top, and the steam.
  round(-104, -95, 34, (u, _x, y) => (y === -104 ? shade(SLATE, u, -2) : y === -95 ? '1f2028' : shade(SLATE, u, y > -98 ? 1 : 0)));
  round(-108, -104, 31, (u, x) => shade(SLATE, u, x % 6 === 0 ? -0.5 : 1.8)); round(-110, -110, 31, (u) => shade(SLATE, u, -1));
  const GLASS = ['f4ffff', 'c9fbff', '9af0f7', '6fdcea'];
  round(-142, -105, 24, (u, x, y) => { const pane = [[-18, -8], [-5, 5], [8, 18]].find(([a, b]) => x >= a && x <= b); if (!pane || y < -138 || y > -110) return shade(SLATE, u, 0.8); if (x === pane[0] || x === pane[1] || y === -138 || y === -110) return '1f2028'; return GLASS[Math.min(3, Math.floor(Math.hypot(x - (pane[0] + pane[1]) / 2, (y + 126) / 2.6) / 1.7))]; });
  round(-148, -142, 28, (u, _x, y) => (y === -148 ? shade(SLATE, u, -2) : y === -142 ? '1f2028' : shade(SLATE, u)));
  for (let k = 0; k < 7; k++) round(-149 - k, -148 - k, 25 - k * 2, (u) => shade(SLATE, u, -0.6 + (k % 3 === 2 ? 0.8 : 0)));
  round(-168, -155, 11, (u, x, y) => ([-7, -6, -1, 0, 1, 6, 7].includes(x) && y > -166 && y < -157 ? GLASS[Math.abs(x) < 2 ? 0 : 2] : shade(SLATE, u, 0.6)));
  round(-172, -168, 13, (u, _x, y) => (y === -172 ? shade(SLATE, u, -2) : y === -168 ? '1f2028' : shade(SLATE, u))); round(-175, -172, 8, (u) => shade(SLATE, u, -0.4));
  for (const [x, y, r] of [[1, -181, 6], [5, -188, 8], [-4, -194, 9], [8, -201, 10], [-2, -208, 9], [12, -214, 8]]) full.dot(X + x, Y + y, r, r * 0.62);
  const edge = full.shrink(2); for (let i = 0; i < full.on.length; i++) if (full.on[i]) { const x = i % c.w, y = (i / c.w) | 0; if (edge.on[i] ? (x + y * 2) % 5 !== 0 : (x + y) % 2 === 0) c.dot(x, y, edge.on[i] && (x + y) % 3 ? 'ffffff' : 'dce8f0'); }
  for (const x of [-13, 0, 13]) lamps.push([X + x, Y - 124]); lamps.push([X, Y - 160]); for (const y of [-76, -60, -44, -28]) lamps.push([X, Y + y]);
}
SPRITES['great-lighthouse'] = { draw: (c, x, y, { lamps }) => tower(c, x, y, lamps), tall: 175, wide: 72 };
