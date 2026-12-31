// The inside of Tolerideme's castle, cut open from the front: red brick with bands of white stone, and five floors, as everything in
// Tolerideme is built (Kingdoms.md › Tolerideme › Points Of Interests), with a loft in the roof. The round tower stands in the middle,
// with the front door in its foot, as on the town's picture. Its great hall is the one in the entry's picture: rough stone, a red staircase, a piano, a fireplace with arms over it, and a bar under a gold mirror. No source says
// what is on the other floors, so what stands there is Claude's proposal, made of what the lore says about the kingdom.
import type { Point } from '../model.ts';
import { FOST, Mask, dice, type Canvas } from './canvas.ts';
import { DARK, GOLD, PAPER, lantern, mug, papers, person, shelf } from './embassy.ts';
import type { Floor } from './inside.ts';
import { TOLERIDEME } from './landmarks.ts';
import type { SidePoint } from './sides.ts';

/** The brick, stone and slate of the castle's outside in the town's picture. */
const { brick: BRICK, stone: BAND, shade: SHADE, slate: SLATE } = TOLERIDEME;
const BRICKS = [TOLERIDEME.light, TOLERIDEME.dark], SLATES = [TOLERIDEME.slateLight, TOLERIDEME.slateDark];
const WOOD = '7a2f22', BOARD = 'a34a2e', SHINE = 'c96a42', BLACK = '1f1a22', CARPET = 'c8202f', FOLD = '8f1523';
const ROCK = '6b5540', ROCKS = ['80674c', '937a5a', '5a4634', '75604a'], STRIPES = [['e8c170', 'd99a4e'], ['9cc78a', '78ab6c'], ['a8c8e0', '86aac8'], ['e6b0a0', 'd08c7c']];

export function insideTolerideme(c: Canvas, points: SidePoint[], _layout: unknown, floors: Floor[]): { street: Mask; floor: Mask; blocked: Mask; lamps: Point[]; exits: []; tall: Record<string, number> } {
  const { w: W, h: H } = c, roll = dice('tolerideme-castle'), lamps: Point[] = [], street = new Mask(W, H), floor = new Mask(W, H), at = (id: string): Point => points.find((p) => p.id === id)!.at;
  const level = (n: number) => floors.find((f) => f.n === n)!, [L, R] = level(1).x, [y1, y2, y3, y4, y5, y6, y7] = [1, 2, 3, 4, 5, 6, 7].map((n) => level(n).y), G = y1;
  const mid = (L + R) >> 1, [T0, T1] = [mid - 36, mid + 36], S = L + 96, roof = y6 - 36, top = y7 - 34; // the tower's sides, where the stairs' part ends, the ridge of the roof, and the top of the tower's walls

  // Outside: a clear day, fields behind, a lawn and the hedge round the castle.
  for (let y = 0; y < G; y++) for (let x = 0; x < W; x++) { const v = y / 72 + ((x + y) % 2 ? 0.2 : 0); c.dot(x, y, ['4fa9e6', '62b8ee', '7cc8f4', '9bd8f8', 'bce6fb'][Math.min(4, v | 0)]); }
  for (const [x, y, s] of [[44, 84, 1], [330, 34, 0.9], [590, 60, 1.1], [30, 190, 0.7], [604, 176, 0.8]]) for (const [i, j, r] of [[-22, 2, 9], [-9, -4, 13], [7, -2, 12], [21, 3, 8]]) c.round(Math.round(x + i * s), Math.round(y + j * s), Math.round(r * 1.4 * s), Math.round(r * 0.7 * s), j > 0 ? 'e6f4fc' : 'ffffff');
  for (let x = 0; x < W; x++) { const y = Math.round(G - 46 + 7 * Math.sin(x / 47) + 4 * Math.sin(x / 19)); c.col(x, y, G, '8fbf5f'); c.col(x, y, y + 1, 'a9d074'); if (Math.floor(x / 6) % 2) c.col(x, y + 6, G, '7fae52'); }
  const ground = new Mask(W, H).area([[0, G - 1], [W, G - 1], [W, H + 1], [0, H + 1]]); c.fill(ground, '6aa84a'); c.speckle(ground, ['7cba58', '589440'], 0.08, [2, 6], roll); c.box(0, G + 18, W, H, '6b4a32'); c.speckle(ground.where((_x, y) => y > G + 18), ['7d583c', '593c28'], 0.08, [2, 8], roll);
  for (const [x0, x1] of [[0, L - 16], [R + 16, W]]) { c.box(x0, G - 17, x1, G - 2, '2f6b3a'); for (let x = x0; x < x1; x += 3) for (let y = G - 17; y < G - 2; y += 3) if (roll() < 0.5) c.box(x, y, x + 1, y + 1, roll() < 0.6 ? '3e8948' : '235431'); c.row(x0, x1, G - 18, '4f9e56'); }

  const open = c.px.slice(); // the sky, for beside the roof

  // The shell: brick, a white band at every floor, and a slate roof with the fifth floor in it.
  const brick = (x0: number, y0: number, x1: number, y1: number) => { c.box(x0, y0, x1, y1, BRICK); for (let y = y0 + 1, n = 0; y < y1; y += 3, n++) for (let x = x0 + (n % 2 ? 1 : 4); x < x1; x += 7) if (roll() < 0.6) c.row(x, Math.min(x1, x + 3), y, BRICKS[(roll() * 2) | 0]); };
  for (const x of [L + 34, L + 110, R - 136, R - 60]) { brick(x, roof - 24, x + 26, roof); c.box(x - 2, roof - 27, x + 28, roof - 24, BAND); for (let i = 1; i < 26; i += 6) c.box(x + i, roof - 32, x + i + 3, roof - 28, BRICKS[0]); }
  const lean = (y: number) => Math.round((y5 - 30 - y) * 0.55); // how far the roof leans in at each side
  const slates = (x0: number, x1: number, y: number) => { c.row(x0, x1, y, SLATE); if (y % 4 === 0) for (let x = x0 + ((y >> 2) % 2 ? 0 : 4); x < x1; x += 8) c.row(x, Math.min(x1, x + 5), y, SLATES[roll() < 0.35 ? 0 : 1]); };
  for (let y = roof - 8; y < y6 + 8; y++) slates(L - 10 + lean(y), R + 10 - lean(y), y);
  c.box(L - 10 + lean(roof - 8), roof - 10, R + 10 - lean(roof - 8), roof - 8, SHADE); brick(L - 9, y6 + 8, R + 9, G + 8); brick(T0 - 7, top, T1 + 7, y6 + 8);
  for (const y of [y2, y3, y4, y5, y6]) { c.box(L - 11, y, R + 11, y + 4, BAND); c.row(L - 11, R + 11, y + 5, SHADE); }
  for (let y = y6 + 10, n = 0; y < G; y += 8, n++) for (const [x0, x1] of [[L - 9, L - (n % 2 ? 4 : 6)], [R + (n % 2 ? 4 : 6), R + 9]]) c.box(x0, y, x1, y + 3, BAND);
  c.box(T0 - 9, y7, T1 + 9, y7 + 4, BAND); c.row(T0 - 9, T1 + 9, y7 + 5, SHADE);
  // The tower's cone.
  const tip = top - 40; for (let y = tip; y <= top; y++) { const w = Math.round(((y - tip) / (top - tip)) ** 1.15 * 46); slates(mid - w, mid + w, y); }
  c.box(mid - 48, top, mid + 48, top + 3, BAND); c.row(mid - 48, mid + 48, top + 4, SHADE); c.col(mid, tip - 7, tip, DARK); c.round(mid, tip - 7, 2, 2, GOLD);

  // The rooms: a wall behind, a floor of redwood boards, and the beams under it.
  const boards = (f: Floor) => { c.box(f.x[0], f.y - 1, f.x[1], f.y + 4, BOARD); for (let x = f.x[0] + 3; x < f.x[1]; x += 13) c.row(x, Math.min(f.x[1], x + 7), f.y + 1, SHINE); c.row(f.x[0], f.x[1], f.y - 1, SHINE); c.box(f.x[0], f.y + 5, f.x[1], f.y + 7, WOOD); floor.area([[f.x[0], f.y - 2], [f.x[1], f.y - 2], [f.x[1], f.y + 6], [f.x[0], f.y + 6]]); street.area([[f.x[0], f.y - 1], [f.x[1], f.y - 1], [f.x[1], f.y + 5], [f.x[0], f.y + 5]]); };
  const rocks = (x0: number, x1: number, top: number, foot: number) => { c.box(x0, top, x1, foot, '4a3a2c'); for (let y = top + 1, n = 0; y < foot; y += 5, n++) for (let x = x0 + (n % 2 ? 0 : -4); x < x1;) { const w = 5 + ((roll() * 7) | 0); c.box(Math.max(x0, x), y, Math.min(x1, x + w - 2), Math.min(foot, y + 3), roll() < 0.4 ? ROCK : ROCKS[(roll() * 4) | 0]); x += w; } };
  const striped = (x0: number, x1: number, top: number, foot: number, k: string[]) => { c.box(x0, top, x1, foot, k[0]); for (let x = x0 + 4; x < x1; x += 10) c.box(x, top, Math.min(x1, x + 4), foot, k[1]); c.box(x0, foot - 11, x1, foot, WOOD); for (let x = x0 + 3; x < x1; x += 9) c.box(x, foot - 9, Math.min(x1, x + 5), foot - 3, BOARD); c.row(x0, x1, foot - 12, SHINE); };
  rocks(L, R, y2 + 8, y1);
  for (const [f, up, k] of [[level(2), y3, 0], [level(3), y4, 1], [level(4), y5, 2], [level(5), y6, 3]] as [Floor, number, number][]) { striped(L, S, up + 8, f.y, STRIPES[(k + 1) % 4]); striped(S, T0, up + 8, f.y, STRIPES[(k + 2) % 4]); striped(T0, T1, up + 8, f.y, STRIPES[(k + 3) % 4]); striped(T1, R, up + 8, f.y, STRIPES[k]); }
  // The loft: bare boards between the rafters. Over it, the room at the top of the tower.
  for (let y = roof; y < y6; y++) { const [x0, x1] = [L + 4 + lean(y), R - 4 - lean(y)]; c.row(x0, x1, y, y % 6 ? '6b4a3a' : '553829'); for (const x of [x0, x1]) c.row(x - 2, x + 2, y, WOOD); }
  for (let x = L + 40; x < R - 30; x += 34) c.box(x, roof, x + 2, y6, WOOD);
  striped(T0, T1, roof, y6, STRIPES[1]); striped(T0, T1, top + 5, y7, STRIPES[2]);
  for (const f of floors) boards(f);

  // The walls between the rooms, each with an archway wide enough for anybody here.
  const arch = (x: number, y: number, up: number, stone = false) => { c.box(x, up, x + 7, y - 27, stone ? ROCKS[2] : WOOD); c.col(x, up, y - 27, stone ? ROCKS[1] : BOARD); c.box(x - 1, y - 29, x + 8, y - 27, BAND); c.box(x + 2, y - 26, x + 5, y - 2, SHADE); c.col(x + 2, y - 26, y - 2, BAND); };
  for (const x of [T0 - 7, T1]) arch(x, y1, y2 + 8, true);
  for (const [y, up] of [[y2, y3], [y3, y4], [y4, y5], [y5, y6]]) for (const x of [S, T0 - 7, T1]) arch(x, y, up + 8); for (const x of [T0 - 7, T1]) arch(x, y6, roof);
  const sash = (x: number, y: number, w = 9, h = 20) => { c.box(x - w - 2, y - h - 2, x + w + 2, y + 2, BAND); c.box(x - w, y - h, x + w, y, '9bd8f8'); c.box(x - w, y - h, x - 1, y - (h >> 1), 'd6f1fd'); c.col(x, y - h, y, BAND); c.row(x - w, x + w, y - (h >> 1), BAND); c.row(x - w - 3, x + w + 3, y + 3, SHADE); };
  const curtain = (x: number, y: number, w: number, h: number) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) c.col(x + s * (w - i), y - h, y, i % 2 ? FOLD : CARPET); c.box(x - w - 1, y - h - 2, x + w + 1, y - h - 1, GOLD); };

  // The stairs: a broad red one out of the hall, as in the picture, and a narrower one from each floor to the next.
  const flight = (id: string, solid: boolean) => {
    const p = points.find((q) => q.id === id)!, [x0, y0] = p.at, [x1, top] = p.to!, dir = Math.sign(x1 - x0), rise = y0 - top, run = Math.abs(x1 - x0), n = rise / 4, w = run / n, X = (i: number) => Math.round(x0 + dir * i * w);
    for (let i = 0; i < n; i++) { const [a, b] = [X(i), X(i + 1) - dir].sort((p, q) => p - q), h = y0 - (i + 1) * 4; c.box(a, h, b, solid ? y0 - 2 : Math.min(y0 - 2, h + 9), solid ? '3a2a26' : WOOD); c.box(a, h, b, h + (solid ? 8 : 3), CARPET); c.row(a, b, h, 'ea4a52'); c.row(a, b, h + (solid ? 8 : 3), FOLD); }
    if (solid) for (let i = 2; i < n - 1; i++) { const h = y0 - i * 4 + 10; if (h < y0 - 3) c.col(X(i), h, y0 - 3, i % 2 ? WOOD : '2c1f1d'); }
    for (let i = 0; i <= n; i++) { const x = X(i), h = y0 - i * 4; c.col(x, h - 11, h - 1, i % (solid ? 1 : 2) ? BOARD : BLACK); }
    c.line([[x0, y0 - 12], [x1, top - 12]], BLACK); c.line([[x0, y0 - 11], [x1, top - 11]], BLACK);
    for (const [x, h] of [[x0 - dir, y0], [x1, top]]) { c.box(x - 1, h - 15, x + 1, h - 1, BLACK); c.round(x, h - 16, 2, 2, solid ? GOLD : BOARD); }
    for (let i = 0; i <= rise; i++) street.dot(x0 + (dir * i * run) / rise, y0 - i, 3, 2);
  };

  // 1: the great hall. The way in is the front door, in the foot of the tower. It is in the wall that is cut away, so its doorstep and the
  // path show in front. Hats on pegs behind it, because a hat says who somebody is.
  const [dx] = at('front-door'), boxer = (x: number, y: number) => { person(c, x, y, '3e6a9a', '733e39'); c.box(x - 3, y - 7, x + 2, y - 3, '3e6a9a'); c.box(x - 5, y - 6, x - 3, y - 3, 'c0cbdc'); c.box(x + 2, y - 6, x + 4, y - 3, 'c0cbdc'); c.row(x - 2, x + 2, y - 12, '8b9bb4'); }; // a guard, with gauntlets
  c.box(dx - 13, y1 - 1, dx + 13, y1 + 8, CARPET); for (const x of [dx - 12, dx + 12]) c.col(x, y1 - 1, y1 + 8, GOLD); c.box(dx - 17, G + 9, dx + 17, G + 12, BAND); c.box(dx - 20, G + 13, dx + 20, G + 16, SHADE); const path = new Mask(W, H).area([[dx - 18, G + 17], [dx + 18, G + 17], [dx + 26, H + 1], [dx - 26, H + 1]]); c.fill(path, 'cbb89a'); c.speckle(path, ['ddccb0', 'b09c7e'], 0.12, [2, 6], roll); street.area([[dx - 12, y1], [dx + 12, y1], [dx + 20, H + 1], [dx - 20, H + 1]]);
  c.box(dx - 24, y1 - 45, dx + 24, y1 - 44, WOOD); for (const [i, k, u] of [[-20, '3e8948', 'e8b84a'], [-10, '733e39', 'e43b44'], [0, '124e89', 'ffffff'], [10, 'e8b84a', '733e39'], [20, 'a22633', 'c0cbdc']] as [number, string, string][]) { const x = dx + i; c.row(x - 3, x + 3, y1 - 41, k); c.box(x - 1, y1 - 44, x + 2, y1 - 42, k); c.row(x - 1, x + 2, y1 - 42, u); }
  for (const s of [-1, 1]) boxer(dx + s * 23, y1 + 2); lantern(c, mid, y2 + 15, lamps);
  // Behind the piano a white doorway, with a red curtain and the light of the next room.
  const [fx] = at('fireplace'), [bx] = at('bar'), px = T0 - 38, wx = T1 + 22;
  c.box(wx - 10, y1 - 40, wx + 10, y1 - 2, BAND); c.box(wx - 7, y1 - 37, wx + 7, y1 - 2, 'e8a25a'); c.box(wx - 7, y1 - 37, wx + 7, y1 - 24, 'f4c07a'); curtain(wx, y1 - 2, 7, 34);
  // The fireplace: its chimney, crossed arms and a shield over the mantel, and candles on it.
  rocks(fx - 23, fx + 23, y2 + 8, y1 - 1); for (const x of [fx - 24, fx + 24]) c.col(x, y2 + 8, y1 - 1, '3b2d22'); c.box(fx - 27, y1 - 34, fx + 27, y1 - 31, '3a2620'); c.row(fx - 27, fx + 27, y1 - 35, WOOD);
  c.line([[fx - 11, y1 - 56], [fx + 11, y1 - 41]], 'c0cbdc'); c.line([[fx + 11, y1 - 56], [fx - 11, y1 - 41]], 'c0cbdc'); c.round(fx, y1 - 49, 6, 6, '733e39'); c.round(fx, y1 - 49, 4, 4, 'c0cbdc'); c.round(fx, y1 - 49, 1, 1, GOLD);
  for (const i of [-23, -17, 17, 23]) { c.box(fx + i - 1, y1 - 41, fx + i, y1 - 36, 'ffffff'); c.dot(fx + i, y1 - 43, GOLD); }
  c.box(fx - 14, y1 - 24, fx + 14, y1 - 2, BLACK); c.round(fx, y1 - 24, 14, 5, BLACK, true); for (const [i, h, k] of [[-7, 9, 'e8641e'], [-2, 15, 'f77622'], [4, 12, 'e8641e'], [8, 7, 'f77622'], [-3, 8, GOLD], [3, 6, GOLD]] as [number, number, string][]) for (let j = 0; j < h; j++) c.row(fx + i - ((h - j) >> 2), fx + i + ((h - j) >> 2), y1 - 5 - j, k);
  c.box(fx - 10, y1 - 5, fx + 10, y1 - 3, WOOD); for (let x = fx - 14; x <= fx + 14; x += 4) c.col(x, y1 - 14, y1 - 2, '2e2a36'); c.row(fx - 14, fx + 14, y1 - 15, '2e2a36'); lamps.push([fx, y1 - 9]);
  // The bar, with a gold mirror over it.
  c.box(bx - 30, y1 - 59, bx + 30, y1 - 31, 'b87a1e'); c.box(bx - 29, y1 - 58, bx + 29, y1 - 32, GOLD); c.box(bx - 26, y1 - 55, bx + 26, y1 - 35, '6f8a9a'); c.box(bx - 26, y1 - 55, bx + 26, y1 - 48, '8fb0bd'); for (let i = 0; i < 12; i++) { c.dot(bx - 20 + i, y1 - 38 - i, 'd6f1fd'); c.dot(bx - 16 + i, y1 - 38 - i, 'd6f1fd'); } for (const [i, j] of [[-30, -59], [30, -59], [-30, -31], [30, -31]]) c.round(bx + i, y1 + j, 2, 2, 'f4c03a');
  c.box(bx - 31, y1 - 27, bx + 31, y1 - 26, WOOD); for (let i = -28; i <= 28; i += 4) { const k = ['3e8948', 'b86f50', '733e39', 'e8b84a', '8d5fc4'][(roll() * 5) | 0]; c.box(bx + i, y1 - 32, bx + i + 1, y1 - 28, k); c.dot(bx + i, y1 - 34, k); }
  person(c, bx - 1, y1 - 12, 'ffffff', 'e8b84a'); c.box(bx - 33, y1 - 13, bx + 33, y1 - 2, BLACK); for (let x = bx - 30; x < bx + 30; x += 12) c.box(x, y1 - 10, x + 8, y1 - 4, '3a2620'); c.box(bx - 35, y1 - 15, bx + 35, y1 - 13, '4a2a22'); for (const i of [-24, -12, 14, 26]) mug(c, bx + i, y1 - 16);
  for (const i of [-22, -8, 6, 20]) { c.box(bx + i - 3, y1 - 8, bx + i + 3, y1 - 7, BLACK); c.col(bx + i - 2, y1 - 6, y1 + 2, BLACK); c.col(bx + i + 2, y1 - 6, y1 + 2, BLACK); c.box(bx + i - 2, y1 - 9, bx + i + 2, y1 - 9, 'a33c26'); } person(c, bx + 21, y1 - 5, '8d5fc4', 'b86f50');
  // A leather sofa, and a low table on a red rug in front of the fire.
  c.box(R - 26, y1 - 13, R - 6, y1 - 1, '6b3a22'); c.box(R - 26, y1 - 7, R - 6, y1 - 3, '8a4e2e'); for (const x of [R - 29, R - 6]) { c.round(x + 1, y1 - 8, 3, 3, '8a4e2e'); c.box(x - 1, y1 - 7, x + 3, y1 - 1, '6b3a22'); } c.box(R - 23, y1 - 12, R - 18, y1 - 7, CARPET); person(c, R - 11, y1 - 3, '3e8948', '3f2832');
  c.box(fx - 24, y1 + 2, fx + 24, y1 + 4, CARPET); c.row(fx - 22, fx + 22, y1 + 3, GOLD); c.box(fx - 10, y1 - 5, fx + 10, y1 - 4, SHINE); for (const i of [-9, 8]) c.box(fx + i, y1 - 3, fx + i + 1, y1 + 2, WOOD);
  flight('stairs-1', true);
  // The piano, at the foot of the stairs, with its lamp.
  c.box(px - 11, y1 - 19, px + 11, y1 - 2, BLACK); c.box(px - 9, y1 - 17, px + 9, y1 - 13, '3a3040'); c.box(px - 12, y1 - 11, px + 12, y1 - 9, BLACK); for (let x = px - 10; x < px + 10; x += 2) c.dot(x, y1 - 11, 'ffffff'); c.box(px + 4, y1 - 24, px + 8, y1 - 20, 'f4d9a0'); c.col(px + 6, y1 - 20, y1 - 19, GOLD); lamps.push([px + 6, y1 - 22]); person(c, px - 3, y1 + 2, 'e43b44', 'f6757a'); c.box(px - 6, y1 + 1, px + 1, y1 + 1, BLACK);
  // Two round chandeliers, full of little lamps under shades.
  for (const [x, r] of [[px - 2, 18], [bx - 4, 0]].slice(0, 1)) { const y = y2 + 23; for (const i of [-r / 2, 0, r / 2]) c.line([[x, y2 + 8], [x + i, y - 2]], BLACK); c.row(x - r, x + r, y, BLACK); c.row(x - r + 2, x + r - 2, y + 1, '9a7a4a'); for (let i = -r; i <= r; i += 6) { c.box(x + i - 1, y - 4, x + i + 1, y - 2, FOST); c.dot(x + i, y - 1, 'b9dbe6'); } lamps.push([x - (r >> 1), y - 3], [x + (r >> 1), y - 3]); }

  // 2: the feast hall: one long table, where a toast can last for hours, and where a Leader is said goodbye to. In the tower, the toilets
  // that everybody shares, because nothing that the fields can use is wasted.
  const [ex] = at('feast-table'), [ox] = at('toilets');
  for (const i of [-60, 60]) sash(ex + i, y2 - 16, 8, 16); c.box(ex - 26, y2 - 35, ex + 26, y2 - 18, CARPET); c.row(ex - 27, ex + 27, y2 - 36, GOLD); c.row(ex - 26, ex + 26, y2 - 18, GOLD);
  const shovel = (x: number, y: number) => { c.col(x, y - 10, y, 'c49a62'); c.row(x - 2, x + 2, y - 11, 'c49a62'); c.box(x - 2, y, x + 2, y + 4, 'a87846'); c.dot(x, y + 5, 'a87846'); }, corkscrew = (x: number, y: number) => { c.box(x - 4, y - 11, x + 4, y - 10, 'a87846'); c.col(x, y - 9, y - 4, 'c0cbdc'); for (let i = 0; i < 9; i++) c.dot(x + [0, 1, 0, -1][i % 4], y - 4 + i, 'ffffff'); };
  shovel(ex - 12, y2 - 25); corkscrew(ex + 12, y2 - 24);
  const coats = ['e43b44', '3e8948', 'e8b84a', '0099db', '8d5fc4', 'f77622', 'c0cbdc'], hats = ['733e39', '124e89', 'a22633', 'e8b84a', '3e8948'];
  for (let i = 0; i < 9; i++) { const x = ex - 72 + i * 18; if (i === 4) continue; person(c, x, y2 - 5, coats[(i * 3) % 7], ['3f2832', 'e8b84a', 'b86f50'][i % 3]); c.box(x - 3, y2 - 12, x + 2, y2 - 9, coats[(i * 3) % 7]); if (i % 2) { c.row(x - 3, x + 3, y2 - 16, hats[i % 5]); c.box(x - 1, y2 - 18, x + 1, y2 - 17, hats[i % 5]); } }
  person(c, ex, y2 - 7, 'ffffff', '8b9bb4'); c.col(ex + 3, y2 - 21, y2 - 14, 'e4a672'); c.box(ex + 2, y2 - 25, ex + 5, y2 - 22, GOLD); c.row(ex + 2, ex + 5, y2 - 26, 'ffffff'); // the tamada, and the toast
  c.box(ex - 80, y2 - 9, ex + 80, y2 - 7, 'fff6dc'); for (let x = ex - 80; x < ex + 80; x += 8) c.box(x, y2 - 6, x + 4, y2 - 5, x % 16 ? CARPET : 'fff6dc'); for (const i of [-76, -38, 0, 38, 75]) c.box(ex + i, y2 - 4, ex + i + 1, y2, WOOD);
  for (let x = ex - 75; x < ex + 75; x += 12) { const k = roll(); if (k < 0.45) mug(c, x, y2 - 10); else if (k < 0.75) { c.box(x - 3, y2 - 10, x + 3, y2 - 10, 'c0cbdc'); c.box(x - 2, y2 - 13, x + 2, y2 - 11, k < 0.6 ? 'b86f50' : 'e8b84a'); } else { c.box(x, y2 - 15, x + 1, y2 - 10, '3e8948'); c.dot(x, y2 - 16, 'c49a62'); } }
  c.box(ox - 22, y2 - 10, ox + 22, y2 - 1, BOARD); c.row(ox - 23, ox + 23, y2 - 11, SHINE); for (const i of [-15, 0, 15]) { c.round(ox + i, y2 - 11, 4, 1, BLACK); c.box(ox + i - 5, y2 - 8, ox + i + 5, y2 - 3, WOOD); } person(c, ox - 15, y2 - 9, 'f77622', '3f2832'); sash(ox + 8, y2 - 20, 6, 13); lantern(c, ox - 8, y2 - 30, lamps);
  c.box(mid - 18, y2 - 7, mid + 18, y2 - 6, BOARD); for (const i of [-15, 14]) c.box(mid + i, y2 - 5, mid + i + 1, y2, WOOD); for (const i of [-12, -4, 5, 12]) { c.box(mid + i - 1, y2 - 12, mid + i + 1, y2 - 8, ['3e8948', 'b86f50', '8d5fc4', 'e8b84a'][(i + 12) % 4]); c.dot(mid + i, y2 - 13, 'c49a62'); } sash(mid, y2 - 17, 9, 14); // in the tower, what is drunk next

  // 3: the courtroom, where the two Leaders sit side by side under the same roof, with the Prosperity Treaty before them.
  const [cx] = at('courtroom'), [sx] = at('scientist');
  c.box(cx - 40, y3 - 5, cx + 20, y3, WOOD); c.row(cx - 40, cx + 20, y3 - 6, CARPET);
  for (const [i, k, u, hold] of [[-26, '3e8948', '733e39', shovel], [6, '8d5fc4', 'a22633', corkscrew]] as [number, string, string, (x: number, y: number) => void][]) { const x = cx + i; c.box(x - 9, y3 - 32, x + 9, y3 - 7, BOARD); c.box(x - 7, y3 - 30, x + 7, y3 - 14, k); c.round(x, y3 - 32, 9, 3, GOLD, true); hold(x + 13, y3 - 20); c.box(x - 4, y3 - 15, x + 4, y3 - 8, u); person(c, x, y3 - 8, u, '3f2832'); c.box(x - 4, y3 - 14, x + 4, y3 - 10, u); c.row(x - 4, x + 4, y3 - 19, k); c.box(x - 2, y3 - 22, x + 2, y3 - 20, k); c.box(x - 10, y3 - 12, x - 8, y3 - 7, BOARD); c.box(x + 8, y3 - 12, x + 10, y3 - 7, BOARD); }
  const tx = cx + 50; c.box(tx - 18, y3 - 35, tx + 18, y3 - 14, BOARD); c.box(tx - 16, y3 - 33, tx + 16, y3 - 16, '15131f'); for (let j = 0; j < 5; j++) for (let x = tx - 14; x < tx + 13;) { const n = 1 + ((roll() * 5) | 0); c.row(x, Math.min(tx + 14, x + n), y3 - 31 + j * 3, j ? 'c0cbdc' : 'ffffff'); x += n + 2; }
  person(c, tx - 9, y3 + 1, 'ffffff', 'f6757a'); papers(c, tx + 1, y3 + 2); for (const [i, k] of [[22, '0099db'], [32, 'e8b84a'], [42, 'be4a2f']] as [number, string][]) person(c, tx + i, y3 - 1, k); c.box(tx + 18, y3 - 2, tx + 46, y3 - 1, BOARD); boxer(cx - 48, y3 + 1); for (const i of [-12, 12]) sash(mid + i, y3 - 15, 7, 16); boxer(mid, y3 + 1);
  // Across the tower, the study of the Courtroom Scientist, whom Forway sends: books, seeds that sprout, and glass.
  shelf(c, S + 10, S + 22, y3 - 1, 30, roll); person(c, sx + 2, y3 - 7, 'ffffff', 'f6757a'); c.box(sx - 10, y3 - 6, sx + 18, y3, WOOD); c.box(sx - 11, y3 - 8, sx + 19, y3 - 7, BOARD); for (const [i, k] of [[-7, '63c74d'], [12, '6fe0d8'], [16, 'f6757a']] as [number, string][]) { c.box(sx + i - 1, y3 - 12, sx + i + 1, y3 - 9, k); c.dot(sx + i, y3 - 13, 'ffffff'); } sash(sx + 6, y3 - 18, 6, 13);

  // 4: a room for each of the Leaders: the Farm King's with what grows, the Alcohol King's with what is brewed.
  const [gx] = at('farm-king'), [ax] = at('alcohol-king'), wall = (gx + ax) >> 1;
  striped(wall, R, y5 + 8, y4 - 1, STRIPES[0]); arch(wall - 4, y4, y5 + 8);
  const bed = (x: number, y: number, k: string) => { c.box(x - 19, y - 18, x - 16, y, WOOD); c.box(x + 17, y - 11, x + 19, y, WOOD); c.box(x - 16, y - 8, x + 17, y - 3, 'ffffff'); c.box(x - 6, y - 9, x + 17, y - 3, k); for (let i = -2; i < 17; i += 6) c.box(x + i, y - 9, x + i + 2, y - 3, GOLD); c.round(x - 11, y - 9, 4, 2, 'fff6dc'); };
  bed(gx + 2, y4 - 1, '3e8948'); shovel(gx + 30, y4 - 18); sash(gx + 2, y4 - 18, 8, 13); for (const i of [-34, -26]) { c.box(gx + i - 3, y4 - 5, gx + i + 3, y4, 'b86f50'); c.col(gx + i, y4 - 15, y4 - 6, '3e8948'); c.dots([[gx + i - 1, y4 - 12], [gx + i + 1, y4 - 10], [gx + i - 2, y4 - 14], [gx + i + 2, y4 - 15]], '63c74d'); c.dot(gx + i, y4 - 16, 'e8b84a'); } c.box(gx + 25, y4 - 7, gx + 37, y4, 'a87846'); for (let x = gx + 26; x < gx + 37; x += 3) c.round(x, y4 - 8, 1, 1, ['e43b44', 'e8b84a', '63c74d'][x % 3]);
  const barrel = (x: number, y: number) => { c.round(x, y - 6, 6, 6, 'a87846'); c.round(x, y - 6, 4, 4, 'c49a62'); c.box(x - 1, y - 7, x, y - 6, WOOD); };
  bed(ax - 6, y4 - 1, '8d5fc4'); c.box(ax - 27, y4 - 35, ax - 12, y4 - 19, 'b87a1e'); c.box(ax - 26, y4 - 34, ax - 13, y4 - 20, 'ead4aa'); corkscrew(ax - 19, y4 - 23); sash(ax + 6, y4 - 18, 8, 13); for (const [i, j] of [[22, 0], [35, 0], [28, 11]]) barrel(ax + i, y4 - j);
  person(c, ax + 14, y4 + 2, 'a22633', '3f2832'); person(c, gx + 23, y4 + 2, '733e39', 'e8b84a');
  c.box(mid - 14, y4 - 7, mid + 14, y4 - 6, BOARD); c.box(mid - 1, y4 - 5, mid + 1, y4, WOOD); mug(c, mid - 6, y4 - 8); mug(c, mid + 5, y4 - 8); for (const i of [-20, 18]) { c.box(mid + i, y4 - 5, mid + i + 4, y4 - 4, CARPET); c.box(mid + i + 1, y4 - 3, mid + i + 3, y4, WOOD); } sash(mid, y4 - 16, 9, 16); // a table in the window

  // 5: the guards, who are always in packs: bunks, and their gauntlets on the wall. 
  const [qx] = at('guards'), [zx] = at('lookout');
  for (const i of [-62, -32]) for (const j of [0, 15]) { c.box(qx + i - 13, y5 - 5 - j, qx + i + 13, y5 - 3 - j, BOARD); c.box(qx + i - 12, y5 - 8 - j, qx + i + 12, y5 - 6 - j, '3e6a9a'); c.box(qx + i - 12, y5 - 9 - j, qx + i - 6, y5 - 7 - j, 'ffffff'); for (const s of [-14, 14]) c.col(qx + i + s, y5 - 24, y5, WOOD); }
  c.box(qx - 10, y5 - 30, qx + 30, y5 - 29, WOOD); for (let i = 0; i < 5; i++) { const x = qx - 7 + i * 8; c.box(x, y5 - 28, x + 4, y5 - 23, 'c0cbdc'); c.row(x, x + 4, y5 - 25, '8b9bb4'); c.box(x + 1, y5 - 22, x + 3, y5 - 20, GOLD); } c.box(qx - 4, y5 - 7, qx + 24, y5 - 6, BOARD); for (const i of [-2, 21]) c.box(qx + i, y5 - 5, qx + i + 1, y5, WOOD); mug(c, qx + 2, y5 - 8); mug(c, qx + 10, y5 - 8); mug(c, qx + 17, y5 - 8); boxer(qx - 8, y5 + 1); boxer(qx + 30, y5 + 1); boxer(qx + 56, y5 + 1); barrel(qx + 74, y5); barrel(qx + 87, y5);
  for (const i of [-12, 12]) sash(mid + i, y5 - 15, 7, 16); c.box(mid - 12, y5 - 4, mid + 12, y5 - 3, BOARD); for (const i of [-10, 9]) c.box(mid + i, y5 - 2, mid + i + 1, y5, WOOD);
  // 6 and 7: the loft, with sacks, crates and barrels, and over it the top of the tower, where one sees the fields all round.
  const [lx] = at('loft'), crate = (x: number, y: number) => { c.box(x - 6, y - 11, x + 6, y, 'c49a62'); c.box(x - 5, y - 10, x + 5, y - 1, 'a87846'); c.line([[x - 5, y - 10], [x + 5, y - 1]], 'c49a62'); }, sack = (x: number, y: number) => { c.round(x, y, 6, 9, 'ead4aa', true); c.box(x - 2, y - 10, x + 2, y - 9, 'b09c7e'); };
  for (const [i, j] of [[-20, 0], [-6, 0], [-13, 12], [24, 0]]) crate(lx + i, y6 - j); for (const i of [38, 50, 62]) sack(lx + i, y6 - 1); for (const [i, j] of [[88, 0], [101, 0], [94, 11]]) barrel(lx + i, y6 - j); for (const i of [-20, -7, 6]) sack(S + 30 + i, y6 - 1); sash(mid, y6 - 13, 9, 14);
  for (const i of [-20, 0, 20]) sash(zx + i, y7 - 10, 6, 13); boxer(zx + 12, y7 + 1);

  // Beside the stairs: barrels, a bench, plants, and at the top a picture of the three Smart Ladies, whom everybody looks up to.
  for (const [i, j] of [[76, 0], [88, 0], [82, 11]]) barrel(L + i, y2 - j); c.box(L + 4, y3 - 6, L + 26, y3 - 5, BOARD); for (const i of [6, 23]) c.box(L + i, y3 - 4, L + i + 1, y3, WOOD); person(c, L + 11, y3 - 5, 'e8b84a', '733e39'); person(c, L + 21, y3 - 5, '0099db', 'b86f50');
  for (const i of [76, 90]) { c.box(L + i - 4, y4 - 6, L + i + 4, y4, 'b86f50'); c.round(L + i, y4 - 11, 6, 6, '3e8948'); c.round(L + i - 1, y4 - 13, 3, 3, '63c74d'); }
  const vx = (S + 7 + T0 - 7) >> 1; shelf(c, S + 14, S + 28, y4 - 1, 30, roll); c.box(vx + 2, y4 - 12, vx + 28, y4 - 1, '6b3a22'); c.box(vx + 2, y4 - 6, vx + 28, y4 - 3, '8a4e2e'); c.box(vx + 5, y4 - 11, vx + 11, y4 - 6, 'e8b84a'); person(c, vx + 20, y4 - 3, '8d5fc4', 'e8b84a'); c.box(vx - 23, y5 - 36, vx + 23, y5 - 14, 'b87a1e'); c.box(vx - 21, y5 - 34, vx + 21, y5 - 16, 'bfe0c8'); c.box(vx - 21, y5 - 20, vx + 21, y5 - 16, '8cc46a'); for (const [i, k, u] of [[-13, 'e43b44', 'e8b84a'], [0, '8d5fc4', '733e39'], [13, '0099db', 'b86f50']] as [number, string, string][]) { c.round(vx + i, y5 - 21, 6, 4, k); c.box(vx + i - 2, y5 - 29, vx + i + 2, y5 - 25, 'e4a672'); c.row(vx + i - 4, vx + i + 4, y5 - 30, u); c.box(vx + i - 2, y5 - 32, vx + i + 2, y5 - 31, u); }

  for (const id of ['stairs-2', 'stairs-3', 'stairs-4', 'stairs-5']) flight(id, false);
  // From the loft a ladder goes up inside the tower.
  { const p = points.find((q) => q.id === 'ladder')!, [x, y] = p.at; c.box(x - 6, y7 - 1, x + 6, y7 + 7, DARK); for (const i of [-4, 4]) c.col(x + i, y7 - 9, y - 1, 'c49a62'); for (let j = y7 - 7; j < y; j += 4) c.row(x - 4, x + 4, j, 'e0bc82'); street.area([[x - 3, y7], [x + 4, y7], [x + 4, y], [x - 3, y]]); }
  for (const [x, y] of [[ex - 38, y2], [ex + 38, y2], [L + 82, y3], [cx + 23, y3], [L + 14, y4], [wall - 9, y4], [ax + 24, y4], [L + 82, y5], [qx + 42, y5], [lx + 6, y6], [S + 50, y6]]) lantern(c, x, y - 29, lamps);
  const tall: Record<string, number> = { 'front-door': 32, fireplace: 44, bar: 44, 'feast-table': 26, courtroom: 34 };
  for (const p of points) tall[p.id] ??= p.kind === 'stairs' ? 18 : 22;
  return { street, floor, blocked: new Mask(W, H, new Uint8Array(W * H).fill(1)), lamps, exits: [], tall };
}
