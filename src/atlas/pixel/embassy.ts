// The inside of a Forway embassy, cut open from the side: seven floors, the same in every town that has one
// (Embassies & Guilds.md › Location). It is dark inside, as in Vol 3, and the outside is the illustrators' drawing of an embassy:
// black stone, round tops and windows that shine in every colour, a pillar in the colour of each of Forway's quarters, and a moat.
import type { Point } from '../model.ts';
import { FOST, Mask, dice, type Canvas } from './canvas.ts';
import type { Floor } from './inside.ts';
import type { SidePoint } from './sides.ts';

export const STONE = '262b44', LIT = '3a4466', DARK = '181425', EDGE = '5a6988', WALL = '4a5172', PANEL = '414866', BOARD = 'a87846', PLANK = '733e39', PAPER = 'fff6dc', GOLD = 'fee761';
export const QUARTERS = ['f2a65e', '63c74d', '0099db', 'e43b44'];
const SHINE = ['ffd0f4', 'f59be0', 'b98cf0', '7fb4f5', '6fe0d8', '9bee9a', 'f4ec86', 'f7b27a'];
/** The stone that shines in every colour, on the embassies' tops and in their windows. */
export const shine = (c: Canvas, x: number, y: number, rx: number, ry: number, top = false) => {
  c.round(x, y, rx + 1, ry + 1, DARK, top);
  for (let Y = -ry; Y <= (top ? 0 : ry); Y++) { const r = Math.round(rx * Math.sqrt(Math.max(0, 1 - (Y / (ry + 0.4)) ** 2))); for (let X = -r; X <= r; X++) c.dot(x + X, y + Y, SHINE[Math.floor((((X / rx) * 2 + (Y / ry) * 3 + 0.8 * Math.sin(X / 3 + Y / 2)) * 1.1 + 8) % 8 + 8) % 8]); }
  c.box(x - (rx >> 1), y - ry + 2, x - (rx >> 1) + 1, y - ry + 3, 'ffffff');
};
/** One of the people: a Forway guard is in white armour and a black cap. */
export const person = (c: Canvas, x: number, y: number, coat: string, hair = '3f2832') => { c.box(x - 1, y - 2, x + 1, y, DARK); c.box(x - 2, y - 7, x + 1, y - 3, coat); c.box(x - 1, y - 10, x + 1, y - 8, 'e4a672'); c.row(x - 1, x + 1, y - 11, hair); };
export const guard = (c: Canvas, x: number, y: number) => { c.box(x - 1, y - 3, x + 1, y, 'c0cbdc'); c.box(x - 2, y - 8, x + 2, y - 4, 'ffffff'); c.row(x - 2, x + 2, y - 5, '8b9bb4'); c.box(x - 1, y - 11, x + 1, y - 9, 'e4a672'); c.box(x - 2, y - 13, x + 2, y - 12, DARK); c.dot(x, y - 12, GOLD); c.col(x + 4, y - 14, y, BOARD); c.box(x + 3, y - 16, x + 5, y - 14, 'c0cbdc'); };
/** A winga: a small round bird, as wide as it is tall. */
const winga = (c: Canvas, x: number, y: number, coat = '5b9bd8') => { c.box(x - 2, y - 3, x + 2, y - 1, coat); c.box(x + 1, y - 5, x + 3, y - 3, coat); c.dot(x + 4, y - 4, 'f77622'); c.dot(x + 2, y - 4, DARK); c.row(x - 4, x - 2, y - 3, '3a77b8'); c.dot(x, y, 'f77622'); };
export const desk = (c: Canvas, x: number, y: number, w: number) => { c.box(x - w, y - 6, x + w, y, PLANK); c.box(x - w - 1, y - 8, x + w + 1, y - 7, BOARD); c.row(x - w, x + w, y - 5, '5a2a22'); };
export const papers = (c: Canvas, x: number, y: number) => { c.box(x - 3, y - 10, x, y - 9, PAPER); c.dot(x + 2, y - 9, DARK); c.dot(x + 2, y - 10, PAPER); };
export const shelf = (c: Canvas, x0: number, x1: number, y: number, h: number, roll: () => number) => {
  c.box(x0, y - h, x1, y, PLANK); c.row(x0 - 1, x1 + 1, y - h - 1, BOARD);
  for (let q = y - h + 1; q + 6 <= y; q += 8) { c.box(x0 + 1, q, x1 - 1, q + 6, DARK); for (let x = x0 + 1; x < x1; x += 2) if (roll() < 0.9) c.box(x, q + 1 + ((roll() * 2) | 0), x + (roll() < 0.4 ? 1 : 0), q + 6, ['262b44', '124e89', '733e39', 'a33c26', '3e8948', 'ead4aa', '4d2f7a'][(roll() * 7) | 0]); c.row(x0, x1, q + 7, BOARD); }
};
export const lantern = (c: Canvas, x: number, y: number, lamps: Point[]) => { c.col(x, y - 5, y - 3, EDGE); c.box(x - 2, y - 2, x + 2, y + 2, 'b9dbe6'); c.box(x - 1, y - 1, x + 1, y + 1, FOST); c.dot(x, y, 'ffffff'); lamps.push([x, y]); };
export const mug = (c: Canvas, x: number, y: number) => { c.box(x, y - 1, x + 1, y, 'c0cbdc'); c.dot(x, y - 2, 'ffffff'); };

/** Forway's stairs, in the middle of the building (Deovandski, 2026-12-26: "like a spiral shape. But with hard corners"): four flights
 *  round a square well for each floor, seen from the front. The front one climbs to the right, the one at the back to the left. */
export function stairwell(c: Canvas, mid: number, floors: Floor[], street: Mask, lamps: Point[]): void {
  const levels = [...floors].sort((a, b) => b.y - a.y), last = levels[levels.length - 1], HALF = 30;
  const step = (x0: number, x1: number, y: number, low: number, k: string) => { c.row(x0, x1, y, k); for (const [i, u] of [[1, PLANK], [2, '4a2a30'], [3, LIT], [4, DARK]] as [number, string][]) if (y + i <= low) c.row(x0, x1, y + i, u); };
  const side = (x0: number, x1: number, y: number, k: string) => { c.box(x0, y, x1, y, k); c.row(x0, x1, y + 1, PLANK); };
  levels.slice(0, -1).forEach((f, n) => {
    const y = f.y, up = levels[n + 1].y, rise = y - up, q = (share: number) => Math.round(y - rise * share);
    // The well: dark, with a post at each of its corners. Every floor crosses it on a landing.
    c.box(mid - HALF, up + 5, mid + HALF, y - 2, '1c1a2c'); for (let j = up + 9; j < y - 4; j += 6) for (let x = mid - 26 + (j % 4 ? 0 : 5); x < mid + 22; x += 11) c.row(x, x + 6, j, '24223a');
    c.box(mid - HALF, up + 5, mid + HALF, up + 6, DARK);
    // The flight at the back, going left, further away and in the shade.
    for (let i = 0; i <= 33; i += 3) { const x = mid + 17 - i, h = q(0.45 + (0.22 * i) / 33); step(x - 2, x, h, h + 3, '8f7853'); c.row(x - 2, x, h - 7, '9a7030'); if (i % 9 === 3) c.col(x - 1, h - 6, h - 1, LIT); }
    // The flights at the sides, one going away from whoever looks and one coming back, seen end on: they narrow with the distance.
    for (let i = 0; i < 5; i++) side(mid + 21 - i, mid + 29 - i * 2, q(0.24) - 3 - i * 2, i < 2 ? 'cdb083' : i < 4 ? 'b0956a' : '9a825a');
    for (let i = 0; i < 6; i++) { const h = q(0.67) - 1 - i * 2; if (h > up + 6) side(mid - 21 - i * 2, mid - 15 - i, h, i < 2 ? '9a825a' : 'b0956a'); }
    // The flight in front, and the square landing at its end.
    for (let i = 0; i <= 40; i += 4) { const x = mid - 20 + i, h = q((0.24 * i) / 40) - 1; step(x - 2, x + 1, h, y - 2, 'e4c896'); c.row(x - 2, x + 1, h - 9, i % 8 ? 'c98f3a' : GOLD); if (i % 8 === 0) c.col(x, h - 8, h - 1, '8b9bb4'); }
    step(mid + 22, mid + HALF, q(0.24) - 1, y - 2, 'e4c896');
    for (const s of [-1, 1]) { c.box(Math.min(mid + s * 31, mid + s * 34), up + 5, Math.max(mid + s * 31, mid + s * 34), y - 1, STONE); c.col(mid + (s < 0 ? -34 : 31), up + 5, y - 1, EDGE); }
    for (const [x, h] of [[mid + HALF - 2, q(0.24) - 11], [mid - HALF + 2, y - 11]]) { c.box(x - 1, h, x + 1, h + 9, EDGE); c.box(x - 2, h - 3, x + 2, h, FOST); c.dot(x, h - 2, 'ffffff'); lamps.push([x, h - 2]); }
    for (let h = up; h <= y; h++) street.dot(mid, h, 3, 1);
  });
  // The top: the opening it comes out of, behind a square rail.
  const y = last.y; c.box(mid - 20, y - 11, mid + 20, y - 10, GOLD); for (let x = mid - 20; x <= mid + 20; x += 5) c.col(x, y - 9, y - 2, EDGE);
  for (const x of [mid - 21, mid + 21]) { c.box(x - 1, y - 13, x + 1, y - 1, EDGE); c.box(x - 2, y - 15, x + 2, y - 12, FOST); c.dot(x, y - 14, 'ffffff'); lamps.push([x, y - 14]); }
}

/** What a building has besides the embassy's seven floors: Forway's palace draws its other ones with this (palace.ts). */
export type More = (level: (n: number) => Floor, at: (id: string) => Point, lamps: Point[], roll: () => number) => void;

export function insideEmbassy(c: Canvas, points: SidePoint[], _layout: unknown, floors: Floor[], more?: More): { street: Mask; floor: Mask; blocked: Mask; lamps: Point[]; exits: []; tall: Record<string, number> } {
  const { w: W, h: H } = c, roll = dice('embassy'), lamps: Point[] = [], street = new Mask(W, H), floor = new Mask(W, H), at = (id: string): Point => points.find((p) => p.id === id)!.at;
  const level = (n: number) => floors.find((f) => f.n === n)!, [ground, open, rest] = [level(1), level(5), level(6)], [L, R] = ground.x, G = ground.y;
  const upper = floors.filter((f) => f.n > 5).sort((a, b) => a.n - b.n), top = upper[upper.length - 1], next = (f: Floor) => upper.find((u) => u.n === f.n + 1), [ox, oy] = [L - 120, G - 368]; // where this building stands, from where an embassy does

  // Outside: a clear day, the stone street, and the moat with its fence.
  for (let y = 0; y < G; y++) for (let x = 0; x < W; x++) { const v = y / (74 + oy / 5) + ((x + y) % 2 ? 0.2 : 0); c.dot(x, y, ['4fa9e6', '62b8ee', '7cc8f4', '9bd8f8', 'bce6fb'][Math.min(4, v | 0)]); }
  for (const [x, y, s] of [[58, 70, 1], [548, 46, 1.2], [600, 128, 0.8], [40, 176, 0.7], [566, 220, 0.9]]) for (const [i, j, r] of [[-22, 2, 9], [-9, -4, 13], [7, -2, 12], [21, 3, 8]]) c.round(Math.round((x > 320 ? x + W - 640 : x) + i * s), Math.round(y + j * s), Math.round(r * 1.4 * s), Math.round(r * 0.7 * s), j > 0 ? 'e6f4fc' : 'ffffff');
  const earth = new Mask(W, H).area([[0, G - 1], [W, G - 1], [W, H + 1], [0, H + 1]]); c.fill(earth, '9aa39a'); c.speckle(earth, ['b4bcb0', '7f897f'], 0.09, [3, 8], roll); c.row(0, W, G - 1, 'c4ccc0'); c.box(0, G + 14, W, H, '6b6258'); c.speckle(earth.where((_x, y) => y > G + 14), ['5a5148', '7d7366'], 0.06, [2, 7], roll);
  const fence = (x0: number, x1: number) => { for (let x = x0; x <= x1; x += 4) c.col(x, G - 13, G, DARK); c.row(x0, x1, G - 12, DARK); c.row(x0, x1, G - 3, DARK); };
  for (const [x0, x1] of [[L - 56, L - 12], [R + 12, R + 56]]) { c.box(x0 - 2, G, x1 + 2, G + 24, '5a6988'); c.box(x0, G + 2, x1, G + 22, '3a9ad9'); c.box(x0, G + 2, x1, G + 4, '8fdcf5'); for (let n = 0; n < 14; n++) { const x = x0 + 2 + ((roll() * (x1 - x0 - 8)) | 0); c.row(x, x + 4, G + 6 + ((roll() * 15) | 0), '62b8ee'); } }
  fence(R + 12, R + 60);
  // The building: a wide body of four floors with battlements round the fifth, and two smaller storeys on top of it, one over the other.
  const brick = (x0: number, y0: number, x1: number, y1: number, k = STONE, line = LIT) => { c.box(x0, y0, x1, y1, k); for (let y = y0 + 3, n = 0; y < y1; y += 4, n++) for (let x = x0 + (n % 2 ? 2 : 6); x < x1 - 2; x += 9) if (roll() < 0.7) c.row(x, Math.min(x1, x + 4), y, line); };
  const storeys: [number, number, number, number][] = [[L, open.y, R, G], ...upper.map((f): [number, number, number, number] => [f.x[0], f.y, f.x[1], level(f.n - 1).y]), ...upper.filter((f) => f === top || (f.n > 6 && next(f)!.x[0] > f.x[0])).map((f): [number, number, number, number] => [f.x[0], f.y - 40, f.x[1], f.y])];
  for (const [x0, y0, x1, y1] of storeys) brick(x0 - 8, y0, x1 + 8, y1 + 8);
  c.box(L - 14, G - 30, L - 9, G + 9, LIT); c.box(R + 9, G - 30, R + 14, G + 9, STONE); for (let j = 0; j < 20; j++) { c.row(L - 14 + (j >> 2), L - 9, G - 30 - j, LIT); c.row(R + 9, R + 14 - (j >> 2), G - 30 - j, STONE); }
  // The pillars at its corners reach over the battlements.
  for (const [x, k, s] of [[L - 22, QUARTERS[0], 1], [R + 22, QUARTERS[2], -1]] as [number, string, number][]) { const y = open.y - 34; c.box(x - 4, y, x + 4, G + 8, k); c.col(x + 3, y, G + 8, '262b44'); c.col(x + 4, y, G + 8, DARK); c.col(x - 4, y, G + 8, 'ffffff'); c.box(Math.min(x, x + s * 40), y - 7, Math.max(x, x + s * 40), y, k); c.row(Math.min(x, x + s * 40), Math.max(x, x + s * 40), y, DARK); shine(c, x, y - 8, 6, 5, true); }

  // The way in, over the moat: a carpet in the colours of the four quarters.
  c.box(0, G + 6, L, G + 9, '5a4a42'); QUARTERS.forEach((k, i) => { c.box(0, G - 1 + i * 2, L, G + i * 2, k); }); for (let x = 3; x < L; x += 9) c.dot(x, G - 1, 'ffffff');
  for (let x = 6; x < L - 6; x += 22) { c.col(x, G - 13, G - 2, DARK); c.dot(x, G - 14, GOLD); } c.row(6, L - 16, G - 11, DARK);
  street.area([[0, G - 2], [L + 2, G - 2], [L + 2, G + 7], [0, G + 7]]);

  // Its floors: the back wall, the floor to stand on, and the edge of the next one below.
  const rooms: [Floor, number, number, number][] = floors.map((f) => [f, f.n === 5 ? rest.x[0] : f.x[0], f.n === 5 ? rest.x[1] : f.x[1], f === top ? 36 : 37]);
  for (const [f, x0, x1, h] of rooms) {
    c.box(x0, f.y - h, x1, f.y, WALL); for (let x = x0 + 6; x < x1; x += 12) c.box(x, f.y - h + 4, x + 6, f.y - 4, PANEL); c.box(x0, f.y - h, x1, f.y - h + 1, DARK); c.row(x0, x1, f.y - h + 2, QUARTERS[(f.n + 3) % 4]); c.box(x0, f.y - 3, x1, f.y - 2, STONE);
    c.box(f.x[0], f.y - 1, f.x[1], f.y + 6, '8a6f62'); for (let x = f.x[0] + 4; x < f.x[1]; x += 14) c.row(x, Math.min(f.x[1], x + 8), f.y + 2, '9c8172'); c.row(f.x[0], f.x[1], f.y - 1, 'a98d7c'); c.box(f.x[0], f.y + 6, f.x[1], f.y + 8, DARK);
    floor.area([[f.x[0], f.y - 2], [f.x[1], f.y - 2], [f.x[1], f.y + 7], [f.x[0], f.y + 7]]); street.area([[f.x[0], f.y - 1], [f.x[1], f.y - 1], [f.x[1], f.y + 6], [f.x[0], f.y + 6]]);
  }
  // The fifth is open all round: merlons at its edges, and the horizon.
  for (const [x0, x1] of [[L - 8, rest.x[0] - 9], [rest.x[1] + 9, R + 8]]) for (let x = x0; x + 6 <= x1; x += 13) { c.box(x, open.y - 13, x + 6, open.y - 2, STONE); c.row(x, x + 6, open.y - 13, EDGE); c.col(x + 6, open.y - 12, open.y - 2, DARK); }
  for (const x of [rest.x[0] - 8, rest.x[1]]) { c.box(x, open.y - 27, x + 8, open.y - 1, WALL); c.box(x, open.y - 37, x + 8, open.y - 28, STONE); shine(c, x + 4, open.y - 28, 7, 4, true); } // its doors to the open part
  const steps = upper.filter((f) => f !== top && next(f)!.x[0] > f.x[0]); for (const f of steps) for (const x of [f.x[0] - 4, f.x[1] + 4]) c.box(x - 4, f.y - 44, x + 4, f.y - 38, STONE);
  // The top.
  const [T0, T1] = top.x, roof = top.y - 38, mid = (T0 + T1) >> 1; c.box(T0 - 14, roof - 5, T1 + 14, roof, LIT); c.row(T0 - 14, T1 + 14, roof - 6, EDGE); c.box(T0 - 14, roof, T1 + 14, roof + 1, DARK); shine(c, mid, roof - 6, 46, 18, true); lamps.push([mid, roof - 14]);
  for (const f of steps) { const [n0, n1] = next(f)!.x; c.box(f.x[0] - 12, f.y - 41, n0 - 9, f.y - 38, LIT); c.box(n1 + 9, f.y - 41, f.x[1] + 12, f.y - 38, LIT); c.row(f.x[0] - 12, n0 - 9, f.y - 42, EDGE); c.row(n1 + 9, f.x[1] + 12, f.y - 42, EDGE); }

  // Windows that shine, on the back walls, where nothing stands before them.
  for (const [x, n] of [[508, 1], [500, 2], [186, 3], [492, 3], [500, 4], [414, 5], [414, 6], [244, 7]]) shine(c, x + ox, level(n).y - 22, 6, 9);
  more?.(level, at, lamps, roll);

  stairwell(c, at('stairs')[0], floors, street, lamps);

  const y1 = G, y2 = level(2).y, y3 = level(3).y, y4 = level(4).y, y5 = open.y, y6 = rest.y, y7 = level(7).y;
  // 1: the lounge and the quest boards, and the whole Prosperity Treaty on a blackboard.
  const [dx] = at('front-door'); c.box(L - 8, y1 - 30, L, y1 + 5, '5e4f56'); c.box(L - 9, y1 - 33, L + 1, y1 - 30, DARK); shine(c, L - 14, y1 - 34, 18, 9, true); c.row(L, dx + 14, y1 + 5, QUARTERS[3]); QUARTERS.slice(0, 3).forEach((k, i) => c.row(L - 8, dx + 14, y1 + i * 2 - 1, k)); lamps.push([L - 4, y1 - 24]);
  const [qx] = at('quest-boards'); for (const x of [qx - 17, qx + 17]) { c.box(x - 14, y1 - 28, x + 14, y1 - 9, BOARD); c.box(x - 12, y1 - 26, x + 12, y1 - 11, 'd9a866'); for (const i of [-12, 12]) c.box(x + i, y1 - 9, x + i + 1, y1, PLANK); for (let i = -10; i < 9; i += 6) for (const j of [-24, -17]) { const k = roll(); c.box(x + i, y1 + j + ((k * 2) | 0), x + i + 3, y1 + j + 4 + ((k * 2) | 0), k < 0.2 ? 'f6757a' : PAPER); c.row(x + i + 1, x + i + 2, y1 + j + 3, '8b9bb4'); } }
  const [tx] = at('treaty'); c.box(tx - 21, y1 - 32, tx + 21, y1 - 7, BOARD); c.box(tx - 19, y1 - 30, tx + 19, y1 - 9, '15131f'); for (let j = 0; j < 7; j++) for (let x = tx - 17; x < tx + 15;) { const n = 1 + ((roll() * 5) | 0); c.row(x, Math.min(tx + 17, x + n), y1 - 28 + j * 3, j ? 'c0cbdc' : 'ffffff'); x += n + 2; }
  const [lx] = at('lounge'); for (const x of [lx - 24, lx + 8]) { c.box(x - 7, y1 - 7, x + 7, y1 - 6, BOARD); c.box(x - 1, y1 - 6, x + 1, y1, PLANK); mug(c, x - 4, y1 - 8); mug(c, x + 3, y1 - 8); for (const i of [-11, 10]) { c.box(x + i, y1 - 4, x + i + 2, y1 - 3, BOARD); c.col(x + i + 1, y1 - 2, y1, PLANK); } }
  person(c, lx - 34, y1 - 1, 'a22633'); person(c, lx - 13, y1 - 1, '3e8948', 'e8b84a'); person(c, lx + 19, y1 - 1, '8d5fc4', 'f6757a'); person(c, qx - 2, y1 + 3, '0099db', '733e39'); person(c, qx + 26, y1 + 3, 'e8b84a'); guard(c, dx + 13, y1 + 2);
  // Between the door and the boards, the desk where what was fished out of the water is handed in: a broom, a bottle and a boot, and a crate for the rest.
  const [kx] = at('cleanup-desk'); c.col(kx - 14, y1 - 19, y1 - 5, 'c49a62'); c.box(kx - 16, y1 - 4, kx - 12, y1 - 1, 'e8b84a'); c.row(kx - 16, kx - 12, y1 - 5, 'a33c26'); person(c, kx - 2, y1 - 4, '3e8948', 'c0cbdc'); desk(c, kx, y1, 9);
  c.box(kx + 3, y1 - 12, kx + 4, y1 - 9, '63c74d'); c.dot(kx + 3, y1 - 13, 'c0cbdc'); c.box(kx + 7, y1 - 12, kx + 8, y1 - 9, 'b86f50'); c.dot(kx + 9, y1 - 9, 'b86f50');
  c.round(kx + 18, y1 - 9, 4, 4, '8b9bb4'); c.round(kx + 18, y1 - 9, 2, 2, DARK); c.box(kx + 14, y1 - 14, kx + 15, y1 - 8, 'c49a62'); c.box(kx + 12, y1 - 8, kx + 23, y1, BOARD); c.row(kx + 12, kx + 23, y1 - 5, PLANK); c.row(kx + 12, kx + 23, y1 - 2, PLANK);
  // 2: the bank with its vault, the desk where a loan is signed, and the badges.
  const [bx] = at('bank'), [gx] = at('badges'); c.round(bx - 34, y2 - 16, 14, 14, DARK); c.round(bx - 34, y2 - 16, 13, 13, '8b9bb4'); c.round(bx - 34, y2 - 16, 10, 10, 'c0cbdc'); c.round(bx - 34, y2 - 16, 4, 4, EDGE); for (const [i, j] of [[0, -8], [0, 8], [8, 0], [-8, 0]]) c.box(bx - 35 + i, y2 - 17 + j, bx - 34 + i, y2 - 16 + j, EDGE);
  person(c, bx - 6, y2 - 4, '262b44'); person(c, bx + 12, y2 - 4, '262b44', 'e8b84a'); desk(c, bx + 3, y2, 19); for (let x = bx - 15; x <= bx + 21; x += 6) c.col(x, y2 - 21, y2 - 9, GOLD); c.row(bx - 16, bx + 22, y2 - 22, GOLD); for (const [i, k] of [[-10, GOLD], [-8, 'ffffff'], [6, 'b98cf0'], [15, 'ffffff']] as [number, string][]) c.dot(bx + i, y2 - 9, k);
  c.box(gx - 26, y2 - 31, gx + 12, y2 - 12, PLANK); for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { const x = gx - 23 + i * 6, y = y2 - 29 + j * 6; c.box(x, y, x + 3, y + 3, ['d9a866', 'b86f50', DARK, 'ead4aa'][(roll() * 4) | 0]); c.dot(x, y, ['c0cbdc', 'ffffff', GOLD, '6fe0d8'][(roll() * 4) | 0]); }
  person(c, gx - 14, y2 - 4, '262b44', 'b86f50'); desk(c, gx - 6, y2, 16); c.box(gx + 2, y2 - 12, gx + 4, y2 - 9, 'c0cbdc'); c.dot(gx + 3, y2 - 11, 'e43b44'); c.round(gx - 3, y2 - 9, 3, 1, '8b9bb4'); person(c, gx + 17, y2 + 1, 'f77622'); guard(c, level(2).x[1] - 54, y2 + 1);
  const [nx] = at('loan-desk'); c.box(nx - 9, y2 - 26, nx + 7, y2 - 14, PLANK); c.box(nx - 8, y2 - 25, nx + 6, y2 - 15, PAPER); for (let j = 0; j < 3; j++) c.row(nx - 6, nx + 4 - j * 2, y2 - 23 + j * 2, '8b9bb4'); c.box(nx + 3, y2 - 18, nx + 4, y2 - 17, 'e43b44');
  person(c, nx - 12, y2 - 4, '262b44', '733e39'); desk(c, nx - 2, y2, 15); c.box(nx - 5, y2 - 10, nx + 3, y2 - 9, PAPER); c.dot(nx + 2, y2 - 9, 'e43b44'); c.col(nx + 6, y2 - 13, y2 - 10, 'ffffff'); c.box(nx + 9, y2 - 10, nx + 11, y2 - 9, GOLD); c.dot(nx + 10, y2 - 11, 'ffffff'); person(c, nx + 19, y2 + 1, '3e8948', 'e8b84a');
  // 3: administration, the library with its black tomes, and the table where contracts are signed.
  const [ax] = at('administration'), [ix] = at('library'), [cx] = at('contract-room'); person(c, ax, y3 - 4, '262b44', 'e8b84a'); desk(c, ax, y3, 12); papers(c, ax + 6, y3); shelf(c, ix - 28, ix - 2, y3 - 1, 32, roll); shelf(c, ix + 2, ix + 28, y3 - 1, 32, roll); c.col(ix + 9, y3 - 30, y3, 'c49a62'); c.col(ix + 13, y3 - 30, y3, 'c49a62'); for (let j = 3; j < 30; j += 4) c.row(ix + 9, ix + 13, y3 - j, 'c49a62');
  c.box(cx - 20, y3 - 36, cx - 18, y3 - 2, STONE); c.box(cx + 24, y3 - 36, cx + 26, y3 - 2, STONE); c.box(cx - 8, y3 - 30, cx + 13, y3 - 17, PAPER); for (let j = 0; j < 4; j++) c.row(cx - 6, cx + 10 - ((j * 5) % 7), y3 - 28 + j * 3, '8b9bb4'); c.box(cx + 7, y3 - 20, cx + 9, y3 - 18, 'e43b44'); person(c, cx - 13, y3 - 1, 'a22633'); person(c, cx + 18, y3 - 1, '3e8948', '733e39'); desk(c, cx + 2, y3, 11); papers(c, cx + 1, y3); c.dot(cx + 9, y3 - 9, 'e43b44');
  // 4: administration again: desks and the logs.
  shelf(c, L + 8, L + 42, y4 - 1, 32, roll); shelf(c, R - 74, R - 40, y4 - 1, 32, roll); const [fx] = at('offices'); for (const [i, k] of [[-40, '733e39'], [0, 'e8b84a'], [38, 'c0cbdc'], [150, '3f2832'], [188, 'b86f50']] as [number, string][]) { person(c, fx + i, y4 - 4, '262b44', k); desk(c, fx + i, y4, 10); papers(c, fx + i + 6, y4); }
  // 5: every letter that comes and goes. Guards let the wingas fly from the open part, and take the bags off the ones that land.
  const [mx] = at('winga-mail'); c.box(mx - 38, y5 - 32, mx + 34, y5 - 11, PLANK); for (let j = 0; j < 3; j++) for (let i = 0; i < 12; i++) { const x = mx - 37 + i * 6, y = y5 - 30 + j * 7; c.box(x, y, x + 4, y + 4, DARK); if (roll() < 0.75) { c.box(x, y + 2, x + 4, y + 4, [PAPER, PAPER, '4fc1ee', '181425', 'f6757a'][(roll() * 5) | 0]); c.dot(x + 2, y + 3, 'e43b44'); } }
  person(c, mx - 18, y5 - 4, 'ffffff'); person(c, mx + 14, y5 - 4, 'ffffff', 'e8b84a'); desk(c, mx - 2, y5, 33); for (const i of [-26, -8, 2, 24]) { c.box(mx + i, y5 - 10, mx + i + 4, y5 - 9, PAPER); c.dot(mx + i + 2, y5 - 9, 'e43b44'); } winga(c, mx + 27, y5 - 11);
  // Across the stairs, the bags that wait to be flown out.
  for (const [i, h, k] of [[116, 9, 'c49a62'], [128, 12, 'a87846'], [141, 8, 'c49a62']] as [number, number, string][]) { c.round(mx + i, y5 - 1, 6, h, k, true); c.box(mx + i - 2, y5 - h - 2, mx + i + 2, y5 - h - 1, PLANK); c.box(mx + i - 2, y5 - 5, mx + i + 1, y5 - 3, PAPER); } person(c, mx + 154, y5 + 1, 'ffffff', '733e39'); winga(c, mx + 128, y5 - 14, 'f2a65e');
  guard(c, L + 34, y5 + 1); winga(c, L + 29, y5 - 12, '8d5fc4'); person(c, L + 58, y5 + 1, 'be4a2f'); guard(c, R - 40, y5 + 1); winga(c, R - 56, y5 - 26); c.dots([[R - 60, y5 - 31], [R - 59, y5 - 30], [R - 58, y5 - 29]], '3a77b8'); for (const [x, y] of [[60, 128 + oy], [84, 118 + oy], [596 + W - 640, 176 + oy]]) { c.dots([[x - 3, y - 2], [x - 2, y - 1], [x - 1, y], [x, y], [x + 1, y - 1], [x + 2, y - 2], [x + 3, y - 2]], '3a4466'); c.box(x + 1, y + 1, x + 2, y + 2, PAPER); }
  // 6: where the wingas rest: perches, nests of straw, water.
  const [wx] = at('winga-rest'); for (const [x0, x1, y] of [[wx - 38, wx + 4, y6 - 17], [wx - 12, wx + 34, y6 - 28], [wx + 116, wx + 150, y6 - 15], [wx + 116, wx + 150, y6 - 27]]) { c.row(x0, x1, y, 'c49a62'); c.row(x0, x1, y + 1, PLANK); for (let x = x0 + 5; x < x1 - 3; x += 11) winga(c, x, y - 1, ['5b9bd8', '8d5fc4', '63c74d', 'f2a65e', 'f6757a'][(roll() * 5) | 0]); }
  for (const x of [wx - 32, wx - 12, wx + 28, wx + 122, wx + 182]) { c.round(x, y6 - 1, 9, 4, 'a87846', true); c.round(x, y6 - 2, 7, 2, 'e8b84a', true); if (roll() < 0.8) winga(c, x, y6 - 3, ['5b9bd8', 'f2a65e', '8d5fc4'][(roll() * 3) | 0]); } c.box(wx + 2, y6 - 3, wx + 15, y6, EDGE); c.row(wx + 3, wx + 14, y6 - 3, '8fdcf5'); c.box(wx + 140, y6 - 3, wx + 158, y6, EDGE); c.row(wx + 141, wx + 157, y6 - 3, '8fdcf5');
  // 7: the general's room, behind a door with a guard at it: a dark table, tea, and the tome of the logs.
  const [rx] = at('generals-room'); c.box(rx - 26, y7 - 36, rx - 24, y7 - 2, STONE); c.box(rx - 27, y7 - 22, rx - 23, y7, PLANK); c.dot(rx - 24, y7 - 11, GOLD); guard(c, rx - 32, y7 + 3);
  c.box(rx - 21, y7 - 33, rx - 12, y7 - 12, DARK); QUARTERS.forEach((k, i) => { c.box(rx - 20 + i * 2, y7 - 32, rx - 19 + i * 2, y7 - 15, k); }); shelf(c, rx + 22, rx + 34, y7 - 1, 30, roll);
  c.box(rx - 3, y7 - 4, rx + 3, y7, 'c0cbdc'); c.box(rx - 4, y7 - 13, rx + 4, y7 - 5, 'ffffff'); c.row(rx - 4, rx + 4, y7 - 9, 'e8b84a'); c.box(rx - 1, y7 - 17, rx + 2, y7 - 14, 'e4a672'); c.box(rx - 2, y7 - 20, rx + 3, y7 - 18, DARK); c.dots([[rx, y7 - 19], [rx + 1, y7 - 19]], '6fe0d8');
  c.box(rx - 13, y7 - 6, rx + 18, y7, '1d1a2b'); c.box(rx - 15, y7 - 8, rx + 19, y7 - 7, STONE); c.row(rx - 15, rx + 19, y7 - 8, EDGE); c.box(rx + 7, y7 - 11, rx + 15, y7 - 9, DARK); c.row(rx + 8, rx + 15, y7 - 9, PAPER); mug(c, rx - 10, y7 - 9);
  // Before the door, across the stairs, whoever was called up waits on a bench.
  c.box(rx - 148, y7 - 6, rx - 122, y7 - 5, BOARD); for (const i of [-146, -125]) c.box(rx + i, y7 - 4, rx + i + 1, y7, PLANK); person(c, rx - 129, y7 - 3, '0099db', 'b86f50'); shelf(c, rx - 114, rx - 98, y7 - 1, 30, roll);

  for (const [n, xs] of [[1, [200, 414, 474]], [2, [225, 366, 462]], [3, [140, 370, 466]], [4, [206, 246, 395, 432]], [5, [366, 432]], [6, [214, 432]], [7, [230, 380]]] as [number, number[]][]) for (const x of xs) lantern(c, x + ox, level(n).y - 30, lamps);
  const tall: Record<string, number> = { 'front-door': 30, 'quest-boards': 28, treaty: 32, 'generals-room': 20, library: 33 };
  for (const p of points) tall[p.id] ??= p.kind === 'stairs' ? 26 : 24;
  return { street, floor, blocked: new Mask(W, H, new Uint8Array(W * H).fill(1)), lamps, exits: [], tall };
}
