// Buildings that look like one place only, drawn from its pictures in HusbandOutWorld's World Lore and on the world map.
// As in sprites.ts, every drawing is given the middle of its foot.
import type { Point } from '../model.ts';
import { WINDOW, dice, type Canvas } from './canvas.ts';
import type { Draw } from './sprites.ts';

export interface Yard {
  /** Half its width and half its height, in pixels. */
  rx: number; ry: number;
  /** How far its middle is above the foot of the drawing. */
  up: number;
  /** Rings from the inside out, for a yard with a moat: the pavement, the four quarters, and the water with a bridge to each quarter. */
  moat?: { pavement: Point; quarters: Point };
}
/** Sanbi Castle: the drawing has the wall, the lawn and the three towers in it. */
export const WALLED: Yard = { rx: 40, ry: 29, up: 27 };
/** Forway's palace, as on the world map: black tower, white pavement, four quarters, the moat, and four bridges. */
export const MOATED: Yard = { rx: 40, ry: 31, up: 8, moat: { pavement: [24, 14], quarters: [31, 22] } };

const DARK = '3f2832', WHITE = 'ffffff';

/** Sanbi Castle, as on the world map: a ring wall of stones with one red gate in the north, flowers along the inside, the long
 *  white house with its smoking chimney, and a path to each of the three round towers. */
export const sanbiCastle: Draw = (c, x, y, { lamps }) => {
  const cy = y - 29, rx = 38, ry = 26, roll = dice('sanbi castle'), inside = (X: number, Y: number, less: number) => (X / (rx - less)) ** 2 + (Y / (ry - less)) ** 2 < 1;
  for (let X = -rx; X <= rx; X++) { const low = Math.round(ry * Math.sqrt(Math.max(0, 1 - (X / rx) ** 2))); c.col(x + X, cy + low, cy + low + 3, X % 5 ? '6e6f74' : '4e4f56'); c.shade(x + X + 1, cy + low + 4); }
  for (let Y = -ry; Y <= ry; Y++) for (let X = -rx; X <= rx; X++) {
    if (!inside(X, Y, 0)) continue;
    const turn = (Math.atan2(Y / ry, X / rx) / Math.PI + 1) * 34, wall = !inside(X, Y, 4), joint = turn % 1 < 0.2 || (!inside(X, Y, 2) && inside(X, Y, 1.4));
    c.dot(x + X, cy + Y, wall ? (joint ? '5e5f66' : !inside(X, Y, 1) ? 'dcd8c8' : (turn | 0) % 3 ? 'b9b5a6' : 'a29f94') : !inside(X, Y, 7) ? (roll() < 0.24 ? ['f6757a', 'fee761', 'f77622', 'ff8ade'][(roll() * 4) | 0] : roll() < 0.4 ? '265c42' : '2f7a45') : roll() < 0.07 ? '6fbf5a' : roll() < 0.06 ? '4c9a45' : '58a84c');
  }
  // the gate
  c.round(x, cy - ry + 4, 5, 7, '7a1f2c', true); c.box(x - 5, cy - ry + 4, x + 5, cy - ry + 6, '7a1f2c'); c.round(x, cy - ry + 5, 3, 5, 'b0303c', true); c.box(x - 3, cy - ry + 5, x + 3, cy - ry + 6, 'b0303c'); c.box(x - 1, cy - ry + 1, x + 1, cy - ry + 3, '4fc1ee'); c.box(x - 2, cy - ry + 7, x + 2, cy - ry + 11, 'd9bf92');
  // the paths, the house and its chimney
  const foot = cy - 3, l = x - 18, r = x + 14;
  for (const i of [-12, 0, 12]) { c.box(x + i - 2, foot + 1, x + i - 1, cy + 8, 'd9bf92'); c.col(x + i, foot + 1, cy + 8, 'b39a70'); }
  for (let i = l; i <= r + 4; i++) c.shade(i + 1, foot + 1);
  c.box(l, foot - 8, r, foot, WHITE); c.row(l, r, foot - 4, 'dfe4ee'); c.col(r, foot - 8, foot, '9fadc2');
  for (let j = 0; j < 7; j++) c.row(l - 1 + (j >> 2), r - (j >> 2), foot - 9 - j, j === 0 ? '24505f' : j === 6 ? '6fb0c0' : '3f7f92'); for (let i = l + 2; i < r - 1; i += 5) { c.row(i, i + 2, foot - 11, '2f6678'); c.row(i + 2, i + 4, foot - 13, '2f6678'); }
  for (let i = l + 2; i < r - 1; i += 4) { c.box(i, foot - 7, i, foot - 6, WINDOW); c.box(i, foot - 3, i, foot - 2, WINDOW); }
  for (const i of [-13, -1, 11]) { c.box(x + i - 1, foot - 3, x + i + 1, foot, '8a5232'); c.row(x + i - 2, x + i + 2, foot - 5, 'c0cbdc'); }
  c.box(r + 1, foot - 19, r + 4, foot, 'f2efe6'); c.col(r + 4, foot - 19, foot, 'b4b0a0'); c.row(r + 1, r + 4, foot - 19, '8c8a7e'); c.round(r + 4, foot - 22, 2, 1, 'e6ecf2'); c.round(r + 7, foot - 25, 2, 1, 'f4f7fa');
  // the towers
  for (const i of [-13, 0, 13]) {
    const X = x + i, Y = cy + 17 + (i ? 0 : 1), stripe = (n: number) => (((n + 9) >> 1) % 2 ? '4a7fd0' : WHITE); for (let q = -4; q <= 6; q++) c.shade(X + q, Y + 1);
    for (let q = -4; q <= 4; q++) c.col(X + q, Y - 9, Y, q === 4 ? '9fadc2' : stripe(q)); c.row(X - 5, X + 5, Y - 10, 'dfe4ee'); c.row(X - 4, X + 4, Y - 9, '9fadc2');
    for (let q = -3; q <= 3; q++) c.col(X + q, Y - 14, Y - 11, q === 3 ? '9fadc2' : stripe(q + 1)); c.box(X, Y - 6, X, Y - 5, WINDOW); c.box(X, Y - 13, X, Y - 12, WINDOW);
    for (let j = 0; j < 7; j++) { const q = Math.max(0, 4 - ((j * 5) >> 3)); c.row(X - q, X + q, Y - 15 - j, j === 0 ? '24505f' : '3f7f92'); c.dot(X - q, Y - 15 - j, '6fb0c0'); }
    lamps.push([X, Y - 3]);
  }
  lamps.push([x, cy - ry + 2], [x - 13, foot - 2], [x + 11, foot - 2]);
};

/** Tolerideme Castle, from its picture: a mansion of five floors in red brick with white stone bands, a round tower with a
 *  slate cone at its corner, small cones and chimneys along the roof, and a hedge in front. */
export const TOLERIDEME = { brick: '9a3f2a', dark: '6e2a20', light: 'bb5a3e', stone: 'f2e6da', shade: 'c4b0a4', slate: '4a5468', slateDark: '2f374a', slateLight: '76839c' };
export const toleridemeCastle: Draw = (c, x, y, { lamps }) => {
  const k = TOLERIDEME, FLOOR = 7, high = FLOOR * 5, l = x - 24, r = x + 24;
  for (let i = l; i <= r + 3; i++) for (const j of [1, 2]) c.shade(i + 1, y + j);
  // chimneys and the steep roof behind the front
  for (const i of [-20, -11, 11, 20]) { c.box(x + i - 1, y - high - 13, x + i + 1, y - high - 4, k.dark); c.box(x + i - 1, y - high - 13, x + i, y - high - 4, k.brick); c.row(x + i - 2, x + i + 2, y - high - 12, k.stone); c.row(x + i - 1, x + i + 1, y - high - 14, 'd9573c'); }
  for (let j = 0; j < 7; j++) c.row(l + (j >> 1), r - (j >> 1), y - high - 1 - j, j === 6 ? k.slateLight : j % 3 === 0 ? k.slateDark : k.slate);
  // the two wings, floor over floor
  c.box(l, y - high, r, y, k.brick); c.box(x + 8, y - high, r, y, '8a3726'); for (let j = 1; j < high; j += 2) for (let i = l + (j % 4 === 1 ? 0 : 2); i <= r; i += 5) c.dot(i, y - j, i > x + 7 ? k.dark : k.light);
  for (let f = 0; f <= 5; f++) { c.row(l, r, y - f * FLOOR, f ? k.stone : k.shade); if (f) c.row(l, r, y - f * FLOOR + 1, k.dark); }
  for (let f = 0; f < 5; f++) for (const i of [-22, -17, -12, 10, 15, 20]) { const Y = y - f * FLOOR; c.box(x + i, Y - 5, x + i + 3, Y - 1, k.stone); c.box(x + i + 1, Y - 4, x + i + 2, Y - 2, WINDOW); }
  c.box(l, y - high, l, y, k.light); c.box(r, y - high, r, y, k.dark);
  for (const i of [-15, 16]) { c.box(x + i - 3, y - high - 6, x + i + 3, y - high - 1, k.stone); c.box(x + i - 1, y - high - 4, x + i + 1, y - high - 2, WINDOW); for (let j = 0; j < 7; j++) { const q = 4 - ((j * 4) / 6 | 0); c.row(x + i - q, x + i + q, y - high - 7 - j, j ? k.slate : k.slateDark); c.dot(x + i - q, y - high - 7 - j, k.slateLight); } }
  // the round tower, a storey taller
  const top = y - high - 7;
  for (let i = -7; i <= 7; i++) c.col(x + i, top, y + (Math.abs(i) < 5 ? 1 : 0), i < -5 ? k.light : i > 3 ? k.dark : k.brick);
  for (let f = 1; f <= 6; f++) { const Y = y - f * FLOOR; c.row(x - 7, x + 7, Y, k.stone); c.row(x + 4, x + 7, Y, k.shade); c.row(x - 7, x + 7, Y + 1, k.dark); }
  for (let f = 1; f < 6; f++) for (const i of [-5, -1, 3]) { const Y = y - f * FLOOR; c.box(x + i, Y - 5, x + i + 2, Y - 1, i === 3 ? k.shade : k.stone); c.box(x + i + 1, Y - 4, x + i + 1, Y - 2, WINDOW); }
  for (let j = 0; j < 16; j++) { const q = Math.round(9 * (1 - j / 16) ** 1.15); c.row(x - q, x + q, top - 1 - j, j ? k.slate : k.slateDark); c.row(x - q, x - (q >> 1), top - 1 - j, j % 4 ? k.slateLight : k.slate); c.dot(x + q, top - 1 - j, k.slateDark); } c.col(x, top - 19, top - 16, 'fee761');
  // the door in its white frame, the step, and the hedge on both sides
  c.box(x - 4, y - 7, x + 4, y, k.stone); c.row(x - 5, x + 5, y - 8, WHITE); c.round(x, y - 4, 2, 2, DARK, true); c.box(x - 2, y - 4, x + 2, y, '733e39'); c.col(x, y - 5, y, DARK); c.box(x - 5, y + 1, x + 5, y + 2, 'dcd0c4'); c.row(x - 5, x + 5, y + 2, k.shade);
  for (const [a, b] of [[l - 1, x - 7], [x + 7, r + 1]]) { c.box(a, y - 2, b, y + 1, '2f7a45'); c.row(a, b, y - 3, '4c9a45'); c.row(a, b, y + 1, '1d5c33'); for (let i = a; i < b; i += 3) c.dot(i, y - 2, '63c74d'); }
  lamps.push([x - 6, y - 4], [x + 6, y - 4], [x, top + 4]);
};

/** The Three Smart Ladies of Tolerideme: three round ladies of red clay side by side in pale dresses, the one in the middle under a wide pink hat, the other two waving. */
export const smartLadies: Draw = (c, x, y, { lamps }) => {
  const clay = 'c9623f', deep = '8f3f2b', warm = 'e58a62', cloth = 'f7dfe2', fold = 'd9a9b4';
  c.box(x - 14, y - 3, x + 14, y, '8b9bb4'); c.row(x - 14, x + 14, y - 4, 'dfe4ee'); c.row(x - 14, x + 14, y, '5a6988'); for (let i = -14; i <= 16; i++) c.shade(x + i, y + 1); c.box(x - 3, y - 2, x + 3, y - 1, 'fee761');
  for (const i of [-9, 9, 0]) {
    const X = x + i, Y = y - 5 - (i ? 0 : 1), s = Math.sign(i);
    c.round(X, Y - 3, 5, 4, deep); c.round(X, Y - 3, 5, 3, fold); c.round(X - 1, Y - 4, 4, 3, cloth); c.row(X - 4, X + 4, Y, clay); c.dots([[X - 4, Y], [X + 4, Y]], deep);
    if (s) { c.line([[X + s * 4, Y - 6], [X + s * 6, Y - 12]], clay); c.dot(X + s * 6, Y - 13, warm); c.dot(X + s * 5, Y - 12, warm); c.dot(X - s * 4, Y - 5, clay); c.dot(X - s * 4, Y - 4, clay); } else c.dots([[X - 5, Y - 5], [X - 5, Y - 4], [X + 5, Y - 5], [X + 5, Y - 4]], clay);
    c.round(X, Y - 9, 2, 2, clay); c.dot(X - 1, Y - 10, warm); c.dot(X + 2, Y - 8, deep);
    if (i) { c.row(X - 2, X + 2, Y - 11, deep); c.row(X - 1, X + 1, Y - 12, deep); } else { c.row(X - 5, X + 5, Y - 11, 'e85f86'); c.row(X - 4, X + 4, Y - 12, 'ff9ab4'); c.row(X - 2, X + 2, Y - 13, 'f6757a'); c.row(X - 1, X + 1, Y - 14, 'ff9ab4'); }
  }
  lamps.push([x - 12, y - 5], [x + 12, y - 5]);
};

/** One of Flatland's two famous bathhouses, on a hill of its own with steps down to the lane between them. They face each
 *  other, so one shows its front, and the other one is seen from `behind`, with its steps on the far side. */
export const bathhouse = (behind: boolean): Draw => (c, x, y, { roof, wall, lamps }) => {
  const foot = y - 3, l = x - 9, r = x + 8, top = foot - 11;
  c.round(x + 1, y - 2, 14, 5, 'a5714c'); c.round(x, y - 4, 14, 5, 'd9a870'); c.round(x, y - 5, 12, 4, 'ead4aa');
  if (behind) for (let i = 0; i < 4; i++) c.row(x - 3, x + 2, top - 10 + i, i % 2 ? 'b8956a' : 'fff6dc');
  c.box(l, top, r, foot, wall); c.box(r - 1, top, r, foot, '9fadc2');
  for (let j = 0; j < 7; j++) c.row(l - 2 + (j >> 1), r + 2 - (j >> 1), top - j, roof[j === 0 ? 1 : j === 6 ? 2 : 0]);
  c.row(l - 2, r + 2, top + 1, DARK);
  for (let i = l + 1; i < r - 1; i += 4) { c.dot(i, top - 3, roof[1]); if (behind || Math.abs(i + 0.5 - x) > 2) c.box(i, foot - 4, i + 1, foot - 3, WINDOW); c.box(i, foot - 8, i + 1, foot - 7, WINDOW); }
  // the steam of the hot spring in it
  c.box(x + 3, top - 9, x + 5, top - 5, '8b9bb4'); c.round(x + 5, top - 11, 2, 1, 'ffffff'); c.round(x + 8, top - 13, 2, 1, 'e6ecf2');
  if (!behind) { c.box(x - 2, foot - 4, x + 1, foot, DARK); c.row(x - 3, x + 2, foot - 5, roof[0]); for (let i = 1; i <= 4; i++) c.row(x - 3, x + 2, foot + i, i % 2 ? 'fff6dc' : 'b8956a'); }
  const lamp = behind ? top - 8 : foot - 2; lamps.push([x - 5, lamp], [x + 4, lamp]);
};

/** A nest of the Sweet Stings: spires of red earth like a termite mound, taller than a house, with holes that drip honey. */
export const nest: Draw = (c, x, y) => {
  const roll = dice(`nest ${x} ${y}`), flip = roll() < 0.5 ? -1 : 1, up = (roll() * 7) | 0;
  for (let i = -9; i <= 11; i++) for (const j of [0, 1]) c.shade(x + i, y + j);
  for (const [i, h, w, j] of [[2 * flip, 24 + up, 5, -3], [-5 * flip, 15 + (up >> 1), 4, -1], [7 * flip, 10, 3, 0], [-1 * flip, 7, 4, 1]]) {
    const X = x + i, Y = y + j;
    for (let q = 0; q <= h; q++) { const k = 1 - q / h, half = Math.max(q > h - 2 ? 0 : 1, Math.round(w * (0.35 + 0.65 * k) + 0.8 * Math.sin(q * 0.9 + i))); c.row(X - half, X + half, Y - q, 'c4683a'); c.row(X - half, X - half + (half >> 1), Y - q, q % 5 ? 'e08a50' : 'f0a868'); c.row(X + half - (half >> 1), X + half, Y - q, '8a4224'); if (q % 4 === 1) c.dot(X + ((q * 3) % 3) - 1, Y - q, 'a8532e'); }
    for (let q = 3; q < h - 4; q += 6) { const a = X - 1 + (((q / 6) | 0) % 2); c.box(a, Y - q - 2, a + 1, Y - q, DARK); c.dot(a, Y - q + 1, 'fee761'); if (roll() < 0.6) c.dot(a + 1, Y - q + 2, 'f7a622'); }
  }
};

/** A flower as big as a person, that the Sweet Stings feed on. */
export function flower(c: Canvas, x: number, y: number, n: number): void {
  const [petal, dark, heart] = [['f6757a', 'b55088', 'fee761'], ['c49bf0', '8d5fc4', 'fee761'], ['ffffff', 'c0cbdc', 'f7a622'], ['fee761', 'f7a622', '733e39'], ['4fc1ee', '0099db', 'fff6dc']][n % 5];
  c.shade(x + 1, y + 1); c.shade(x + 2, y + 1); c.col(x, y - 4, y, '2f7a45'); c.dots([[x - 1, y - 1], [x + 1, y - 2]], '63c74d');
  c.box(x - 1, y - 9, x + 1, y - 5, petal); c.box(x - 2, y - 8, x + 2, y - 6, petal); c.row(x - 1, x + 1, y - 5, dark); c.dot(x + 2, y - 6, dark); c.dot(x, y - 7, heart);
}

/** A Sweet Sting in the air, as in its picture: gold, black stripes, a white collar and pale wings. Its shadow is on the ground at (x, y). */
export function sweetSting(c: Canvas, x: number, y: number, high: number, left: boolean): void {
  for (let i = -5; i <= 5; i++) for (const j of [0, 1]) if (Math.abs(i) < 5 - j) c.shade(x + i, y + j);
  const s = left ? 1 : -1, Y = y - high, dot = (i: number, j: number, k: string) => c.dot(x + i * s, Y + j, k), bar = (a: number, b: number, j: number, k: string) => { for (let i = a; i <= b; i++) dot(i, j, k); };
  bar(-1, 1, 3, '3a3a44'); dot(-2, 4, '3a3a44'); dot(1, 4, '3a3a44'); dot(4, 3, '3a3a44'); dot(5, 4, '3a3a44'); // legs
  bar(-7, -4, -1, 'e8b84a'); bar(-8, -4, 0, 'e8b84a'); bar(-7, -4, 1, 'c98f2a'); bar(-7, -4, -2, 'f6d070'); bar(-7, -6, 0, '181425'); bar(-7, -6, -1, '181425'); dot(-7, -1, 'ffffff'); dot(-9, 1, '8b9bb4'); dot(-8, 2, '8b9bb4'); dot(-9, -3, DARK); dot(-10, -4, DARK); // head
  for (const j of [-2, -1, 0, 1, 2]) bar(-3, -2, j, j > 0 ? 'd8d0dc' : 'ffffff'); // collar
  bar(-1, 1, -1, 'f6d070'); bar(-1, 1, 0, 'e8b84a'); bar(-1, 1, 1, 'c98f2a'); bar(-1, 1, 2, 'c98f2a');
  bar(2, 7, -1, 'f6d070'); bar(2, 9, 0, 'e8b84a'); bar(2, 9, 1, 'e8b84a'); bar(2, 8, 2, 'c98f2a'); for (const i of [2, 5, 8]) for (const j of [-1, 0, 1, 2]) if (i < 8 || j > -1) dot(i, j, '181425'); dot(10, 1, '181425');
  bar(-1, 3, -2, 'c9d3e4'); bar(0, 6, -3, 'eef3fa'); bar(1, 8, -4, 'ffffff'); bar(3, 9, -5, 'c9d3e4'); // wings
}
