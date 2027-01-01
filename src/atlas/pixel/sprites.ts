// What stands in a pixel city view. Every drawing is given the middle of its foot, and says how tall it is.
import { FOST, WINDOW, dice, type Canvas } from './canvas.ts';
import { DRAWINGS, turns } from './seasons.ts';
import { bathhouse, MOATED, WALLED, nest, sanbiCastle, smartLadies, toleridemeCastle, type Yard } from './landmarks.ts';

export { WINDOW };
export type Roof = [roof: string, shade: string, light: string];
export const ROOFS: Record<string, Roof> = {
  blue: ['0099db', '124e89', '4fc1ee'], navy: ['3a77b8', '124e89', '5b9bd8'], deep: ['1b6fa8', '0d3a66', '2ba6e0'], teal: ['2f9c95', '1d5c63', '6fd0c0'],
  red: ['be4a2f', '733e39', 'f77622'], brick: ['a33c26', '5a2a22', 'd9573c'], brown: ['b86f50', '733e39', 'e4a672'], bark: ['733e39', '3f2832', 'b86f50'],
  orange: ['e07b39', '8f4a2b', 'f7a65e'],
  green: ['3e8948', '265c42', '63c74d'], moss: ['2f7a45', '193c3e', '63c74d'], lime: ['63c74d', '3e8948', 'a8e06a'],
  straw: ['e8b84a', 'a5714c', 'fee08a'], hay: ['d99f3e', '8f5f45', 'f6d070'], clay: ['d2925f', '8f5f45', 'ead4aa'], sand: ['ead4aa', 'b8956a', 'fff6dc'],
  slate: ['5a6988', '3a4466', '8b9bb4'], ice: ['c0cbdc', '8b9bb4', 'ffffff'], white: ['ffffff', '8b9bb4', 'ffffff'], pink: ['f6757a', 'b55088', 'ffb6b9'], violet: ['8d5fc4', '4d2f7a', 'c49bf0'],
};
const DARK = '3f2832', WOOD = 'b86f50', PLANK = '733e39';
export type Draw = (c: Canvas, x: number, y: number, o: Dress) => void;
export interface Dress { roof: Roof; wall: string; w: number; floors: number; sign?: string; flag?: string; chimney?: boolean; /** A Fost lamp hangs over the door of a house. */ lit?: boolean; lamps: [number, number][] }

function shadow(c: Canvas, x: number, y: number, w: number): void { for (let i = -(w >> 1); i < (w >> 1) + 3; i++) for (const j of [0, 1]) c.shade(x + i + 1, y + j + 1); }
const side = (wall: string) => (wall === 'ffffff' || wall === 'c0cbdc' ? '9fadc2' : 'b8956a');

export const house: Draw = (c, x, y, { roof, wall, w, chimney, lit, lamps }) => {
  const l = x - (w >> 1), r = l + w - 1, t = y - 5; shadow(c, x, y, w);
  c.box(l, y - 4, r, y, wall); c.col(r, y - 4, y, side(wall));
  for (let j = 0; j < 5; j++) c.row(l - 1 + (j === 4 ? 1 : 0), r + 1 - (j === 4 ? 1 : 0), t - j, roof[j < 1 ? 1 : 0]);
  c.row(l, r, t - 4, roof[2]); for (let i = l + 1; i < r; i += 3) c.dot(i, t - 2, roof[1]);
  c.row(l - 2, r + 2, t + 1, DARK); if (chimney) c.box(r - 2, t - 7, r - 1, t - 4, PLANK);
  c.box(x - 1, y - 2, x, y, DARK); for (let i = l + 2; i < r - 1; i += 4) if (Math.abs(i - x + 1) > 2) c.box(i, y - 3, i + 1, y - 2, WINDOW);
  if (lit) { c.row(x - 2, x + 1, y - 3, DARK); c.row(x - 1, x, y - 3, FOST); lamps.push([x, y - 3]); }
};
export const hall: Draw = (c, x, y, { roof, wall, w, floors, flag, sign, lamps }) => {
  const l = x - (w >> 1), r = l + w - 1, h = 5 * floors + 1, t = y - h; shadow(c, x, y, w);
  c.box(l, t + 1, r, y, wall); c.box(r - 1, t + 1, r, y, side(wall));
  for (let j = 0; j < 6; j++) c.row(l - 2 + (j >> 1), r + 2 - (j >> 1), t - j, roof[j === 0 ? 1 : 0]);
  c.row(l + 1, r - 1, t - 6, roof[2]); for (let i = l; i < r; i += 3) c.dot(i, t - 3, roof[1]);
  c.row(l - 2, r + 2, t + 1, DARK);
  for (let f = 0; f < floors; f++) for (let i = l + 2; i < r - 2; i += 4) if (f > 0 || Math.abs(i + 0.5 - x) > 2) c.box(i, y - 3 - 5 * f, i + 1, y - 2 - 5 * f, WINDOW);
  c.box(x - 1, y - 3, x + 1, y, DARK);
  if (flag) { c.col(x, t - 14, t - 7, '5a6988'); c.box(x + 1, t - 14, x + 5, t - 11, flag); }
  if (sign) { c.box(r + 1, y - 8, r + 4, y - 5, sign); c.dot(r + 1, y - 9, DARK); }
  lamps.push([x, y - 2]);
};
const stilt: Draw = (c, x, y, o) => { for (const i of [-4, 0, 3]) c.col(x + i, y - 3, y + 1, DARK); c.row(x - 5, x + 4, y - 3, PLANK); house(c, x, y - 4, { ...o, w: Math.min(o.w, 9), chimney: false }); };
const hut: Draw = (c, x, y, { roof, lamps }) => {
  shadow(c, x, y, 12); c.box(x - 5, y - 4, x + 5, y, 'b8956a'); for (let i = -5; i <= 5; i += 2) c.col(x + i, y - 4, y, 'a5714c');
  for (let j = 0; j < 8; j++) c.row(x - 8 + j, x + 8 - j, y - 5 - j, roof[j % 3 === 0 ? 1 : 0]);
  c.box(x - 1, y - 3, x + 1, y, DARK); c.box(x + 3, y - 3, x + 4, y - 2, WINDOW); lamps.push([x, y - 2]);
};
const castle: Draw = (c, x, y, { roof, wall, lamps }) => {
  const s = side(wall), g = roof[0] === 'ffffff' ? ROOFS.slate : roof; shadow(c, x, y, 34); c.box(x - 16, y - 9, x + 16, y, wall);
  for (let i = x - 16; i < x + 16; i += 3) c.box(i, y - 11, i + 1, y - 10, wall);
  for (const [tx, th, tw] of [[x - 14, 20, 7], [x + 14, 20, 7], [x, 28, 9]]) {
    const l = tx - (tw >> 1), foot = tx === x ? 6 : 0, n = tw > 7 ? 8 : 6;
    c.box(l, y - th, l + tw - 1, y - foot, wall); c.box(l + tw - 2, y - th, l + tw - 1, y - foot, s);
    for (let j = 0; j < n; j++) { const q = Math.max(0, (tw >> 1) + 1 - Math.floor((j * ((tw >> 1) + 1)) / n)); c.row(tx - q, tx + q, y - th - j, g[j === 0 ? 1 : 0]); }
    c.col(tx, y - th - 11, y - th - 8, '5a6988'); c.box(tx + 1, y - th - 11, tx + 3, y - th - 10, 'fee761');
    c.box(tx, y - th + 4, tx + 1, y - th + 6, WINDOW); if (tx !== x) c.box(tx, y - 9, tx + 1, y - 7, WINDOW);
  }
  c.round(x, y - 4, 4, 5, DARK, true); c.box(x - 4, y - 4, x + 4, y, DARK); c.box(x - 1, y - 6, x, y, PLANK); lamps.push([x - 7, y], [x + 7, y]);
};
/** Forway's black tower, the four colours of its quarters at its foot. */
const palace: Draw = (c, x, y, { lamps }) => {
  shadow(c, x, y, 40); c.box(x - 19, y - 12, x + 19, y, '3a4466');
  for (const [i, k] of [[-19, 'b86f50'], [-13, '63c74d'], [10, '0099db'], [16, 'e43b44']] as [number, string][]) { c.box(x + i, y - 22, x + i + 3, y - 6, '262b44'); c.box(x + i, y - 26, x + i + 3, y - 22, k); c.box(x + i + 1, y - 28, x + i + 2, y - 26, k); }
  for (const [w, a, b] of [[11, 38, 0], [8, 54, 38], [5, 70, 54], [3, 80, 70]]) {
    c.box(x - w, y - a, x + w, y - b, '262b44'); c.box(x - w, y - a, x - w + 1, y - b, '5a6988'); c.box(x + w - 2, y - a, x + w, y - b, '181425'); c.box(x - w - 1, y - a, x + w + 1, y - a + 1, '3a4466');
    for (let q = y - a + 5; q < y - b - 2; q += 7) { c.box(x - 1, q, x, q + 2, WINDOW); if (w > 6) { c.box(x - w + 4, q, x - w + 4, q + 2, WINDOW); c.box(x + w - 5, q, x + w - 5, q + 2, WINDOW); } }
  }
  c.round(x, y - 4, 5, 6, '181425', true); c.box(x - 5, y - 4, x + 5, y, '181425'); lamps.push([x - 8, y], [x + 8, y], [x, y - 40]);
};
/** A public building of Forway's own, such as a school: the embassy of the illustration (by Mitsukiven and Feiourm) made small.
 *  Black brick in two steps, flat tops with battlements, and hard corners in red (`styles` in models/houses.json). */
const gothic: Draw = (c, x, y, { floors, lamps }) => {
  const w = 19, l = x - (w >> 1), r = l + w - 1, t = y - 5 * floors - 1, [STONE, SHADE, BAND, RED] = ['32323c', '181425', '4a4a58', 'a01c28']; shadow(c, x, y, w);
  const step = (a: number, b: number, top: number, foot: number) => {
    c.box(a, top, b, foot, STONE); c.box(b - 1, top, b, foot, SHADE); c.row(a, b, top, BAND);
    for (let i = a; i < b; i += 4) c.box(i, top - 2, i + 1, top - 1, STONE);
    c.box(b - 1, top - 2, b, top - 1, SHADE); c.col(a, top - 2, foot, RED); c.col(b, top - 2, foot, RED);
  };
  step(l + 4, r - 4, t - 7, t); step(l, r, t, y);
  for (let f = 1; f < floors; f++) c.row(l + 1, r - 2, y - 5 * f - 1, BAND);
  for (let f = 0; f < floors; f++) for (const i of [l + 3, l + 6, r - 7, r - 4]) if (f > 0 || Math.abs(i - x) > 3) c.col(i, y - 3 - 5 * f, y - 2 - 5 * f, WINDOW);
  for (const i of [x - 3, x, x + 3]) c.col(i, t - 4, t - 3, WINDOW);
  for (const i of [x - 4, x + 4]) { c.col(i, t, y, SHADE); c.dot(i, t - 1, SHADE); }
  c.box(x - 2, y - 5, x + 2, y, SHADE); c.row(x - 2, x + 2, y - 5, RED); c.box(x - 1, y - 3, x + 1, y, '733e39'); c.row(x - 1, x, y - 6, FOST); lamps.push([x, y - 6]);
};
const fountain: Draw = (c, x, y) => { c.round(x, y, 7, 3, '8b9bb4'); c.round(x, y - 1, 5, 2, '2ce8f5'); c.box(x - 1, y - 8, x + 1, y - 2, 'c0cbdc'); c.box(x - 2, y - 9, x + 2, y - 8, '0099db'); c.dots([[x - 3, y - 5], [x + 3, y - 5], [x - 2, y - 6], [x + 2, y - 6]], 'ffffff'); };
const awning = (c: Canvas, x0: number, x1: number, y: number, k: string) => { for (let q = x0; q <= x1; q++) c.col(q, y, y + 2 + ((q - x0) % 2), ((q - x0) >> 1) % 2 === 0 ? k : 'ffffff'); };
const market: Draw = (c, x, y, { roof, lamps }) => {
  [[-13, -6], [0, -8], [13, -6], [-7, 3], [7, 3]].forEach(([dx, dy], i) => {
    const X = x + dx, Y = y + dy; shadow(c, X, Y, 10); c.box(X - 5, Y - 3, X + 4, Y, WOOD); c.row(X - 4, X + 3, Y - 4, ['63c74d', 'f77622', '2ce8f5', 'e43b44', 'fee761'][i]); c.dots([[X - 3, Y - 4], [X + 1, Y - 4]], 'ffffff');
    awning(c, X - 5, X + 4, Y - 9, roof[0] === 'ffffff' ? '0099db' : roof[0]); c.dots([[X - 5, Y - 5], [X + 4, Y - 5]], DARK);
  });
  lamps.push([x, y - 6], [x - 8, y + 1], [x + 8, y + 1]);
};
const stall: Draw = (c, x, y, { lamps }) => { shadow(c, x, y, 12); c.box(x - 6, y - 4, x + 5, y, WOOD); c.row(x - 5, x + 4, y - 5, 'fee761'); awning(c, x - 7, x + 6, y - 11, 'f77622'); c.col(x - 6, y - 7, y, DARK); c.col(x + 5, y - 7, y, DARK); lamps.push([x, y - 3]); };
const factory: Draw = (c, x, y, o) => { hall(c, x, y, { ...o, w: 18, roof: ROOFS.slate, wall: 'c0cbdc', floors: 1 }); for (const q of [-6, -1]) { c.box(x + q, y - 18, x + q + 2, y - 10, PLANK); c.row(x + q, x + q + 2, y - 18, DARK); } };
/** As on the world map: a black tower like Forway's castle, a banner on each side, and two great windows lit under the dome. */
const lighthouse: Draw = (c, x, y, { lamps }) => {
  shadow(c, x, y, 14); c.box(x - 6, y - 3, x + 6, y, '3a4466');
  for (let j = 3; j < 26; j++) { const w = 5 - (j > 9 ? 1 : 0); c.row(x - w, x + w, y - j, '262b44'); c.dot(x - w, y - j, '5a6988'); c.dot(x + w, y - j, '181425'); if (j % 4 === 0) c.row(x - w + 1 + (j % 3), x - w + 2 + (j % 3), y - j, '3a4466'); }
  for (const j of [8, 13, 18, 23]) c.box(x, y - j, x, y - j + 1, WINDOW);
  c.box(x - 5, y - 22, x - 3, y - 10, '3e8948'); c.dot(x - 4, y - 9, '3e8948'); c.box(x + 3, y - 22, x + 5, y - 10, '0099db'); c.dot(x + 4, y - 9, '0099db');
  c.box(x - 8, y - 28, x + 8, y - 26, '8b9bb4'); c.row(x - 8, x + 8, y - 26, '5a6988'); c.row(x - 7, x + 7, y - 29, 'c0cbdc');
  c.round(x, y - 32, 6, 6, '262b44'); c.box(x - 6, y - 32, x + 6, y - 30, '262b44'); c.box(x - 5, y - 35, x - 1, y - 31, '2ce8f5'); c.box(x + 1, y - 35, x + 5, y - 31, '2ce8f5'); c.dots([[x - 5, y - 35], [x + 5, y - 35]], '262b44'); c.dots([[x - 3, y - 33], [x + 3, y - 33]], 'ffffff');
  c.box(x - 2, y - 41, x + 2, y - 38, '3a4466'); c.box(x - 1, y - 40, x + 1, y - 39, FOST); c.row(x - 1, x + 1, y - 42, '262b44'); c.dot(x, y - 43, '262b44'); c.box(x - 1, y - 3, x + 1, y, PLANK);
  lamps.push([x - 3, y - 33], [x + 3, y - 33], [x, y - 39]);
};
/** The Moody Castle of Bahyum, as on the world map: a crag of a tower full of windows, with redtrees growing on it. */
const moody: Draw = (c, x, y, { lamps }) => {
  shadow(c, x, y, 58);
  for (let j = 0; j <= 92; j++) { // it narrows in uneven steps
    const k = j / 92, step = Math.floor(j / 13), l = Math.round(27 - 13 * k - (step % 2) * 2 + 2 * Math.sin(j / 3.1)), r = Math.round(26 - 10 * k - ((step + 1) % 2) * 3 + 2 * Math.sin(j / 2.7 + 1));
    c.row(x - l, x + r, y - j, '6e5f58'); c.row(x - l, x - l + 4, y - j, '8c7a6e'); c.row(x + r - 9, x + r, y - j, '4f433f'); c.dot(x - l, y - j, 'a8968a');
    if (j % 13 === 12) { c.row(x - l - 2, x + r + 2, y - j, '3f3432'); c.row(x - l - 2, x + 4, y - j - 1, 'a8968a'); }
    if (j % 4 === 1) for (let i = x - l + 5 + ((j * 7) % 9); i < x + r - 4; i += 11) c.row(i, i + 3, y - j, (i + j) % 3 ? '5e504a' : '7d6c62');
  }
  for (let j = 16; j < 88; j += 13) for (let i = -18 + ((j / 13) | 0) % 2 * 4; i < 18; i += 8) { const lean = 1 - (j / 92) * 0.42; c.box(x + i * lean, y - j - 5, x + i * lean + 2, y - j, '2b2422'); c.box(x + i * lean, y - j - 3, x + i * lean + 1, y - j - 1, WINDOW); }
  for (const [i, j, h] of [[-27, 20, 24], [24, 8, 30], [-22, 58, 18], [17, 52, 22]]) { c.box(x + i, y - j - h, x + i + 7, y - j, '7d6c62'); c.box(x + i + 5, y - j - h, x + i + 7, y - j, '4f433f'); for (let q = 0; q < 6; q++) c.row(x + i - 1 + (q >> 1), x + i + 8 - (q >> 1), y - j - h - q, q ? '54443f' : '3f3432'); c.box(x + i + 2, y - j - h + 4, x + i + 3, y - j - h + 7, WINDOW); }
  c.box(x - 28, y - 9, x + 27, y, 'c4a27a'); c.box(x - 28, y - 10, x + 27, y - 9, 'e4c49a'); c.row(x - 28, x + 27, y, '7d5a3e'); for (let i = -24; i < 24; i += 7) if (Math.abs(i) > 5) { c.box(x + i, y - 7, x + i + 2, y - 3, '733e39'); c.box(x + i, y - 6, x + i + 1, y - 4, FOST); lamps.push([x + i, y - 5]); }
  c.round(x, y - 6, 5, 6, '2b2422', true); c.box(x - 5, y - 6, x + 5, y, '2b2422'); c.box(x - 3, y - 6, x + 3, y, PLANK); c.col(x, y - 6, y, '2b2422');
  for (const [i, j, r, k] of [[-12, 94, 10, '7a1f3d'], [2, 98, 12, '7a1f3d'], [13, 92, 8, '7a1f3d'], [-20, 78, 7, '7a1f3d'], [-10, 97, 8, 'b0288a'], [4, 101, 9, 'b0288a'], [14, 94, 5, 'b0288a'], [-21, 80, 5, 'b0288a'], [-8, 100, 5, 'e85fd0'], [6, 104, 6, 'e85fd0'], [-22, 82, 3, 'e85fd0'], [15, 96, 3, 'e85fd0']] as [number, number, number, string][]) c.round(x + i, y - j, r, Math.round(r * 0.62), k);
  c.dots([[x - 6, y - 102], [x + 9, y - 106], [x + 3, y - 104], [x - 22, y - 83]], 'ffb0f0');
};
const watchtower: Draw = (c, x, y, { lamps }) => { shadow(c, x, y, 9); for (const i of [-4, 4]) c.col(x + i, y - 13, y, PLANK); for (let j = 0; j < 12; j++) { const k = Math.round(-4 + (j * 8) / 11); c.dot(x + k, y - j, WOOD); c.dot(x - k, y - j, WOOD); } c.box(x - 6, y - 16, x + 6, y - 13, WOOD); c.row(x - 6, x + 6, y - 13, DARK); c.box(x - 4, y - 20, x + 4, y - 17, '2b2422'); for (let j = 0; j < 5; j++) c.row(x - 7 + j, x + 7 - j, y - 21 - j, j % 2 ? 'a33c26' : PLANK); lamps.push([x, y - 18]); };
/** What is left of a house: broken walls, moss, and stones fallen around it. No two are alike. */
export function ruins(c: Canvas, x: number, y: number, word: string, cold = false): void {
  const roll = dice(word), [mid, lit, dark, moss] = cold ? ['8b9bb4', 'c0cbdc', '5a6988', 'ffffff'] : ['8c8a7e', 'b4b0a0', '5e5a52', '6f8a3e'], wide = 5 + ((roll() * 5) | 0), tall = 4 + ((roll() * 6) | 0);
  c.round(x, y, wide + 2, 2, cold ? 'b8c8d8' : '7d7a5c'); for (let n = 0; n < 6; n++) { const i = Math.round((roll() - 0.5) * (wide * 2 + 8)), j = Math.round((roll() - 0.4) * 4); c.box(x + i, y + j - 1, x + i + 1, y + j, roll() < 0.5 ? mid : dark); c.dot(x + i, y + j - 1, lit); }
  let top = tall;
  for (let i = -wide; i <= wide; i++) { // the back wall, broken off unevenly
    top = Math.max(1, Math.min(tall + 3, top + ((roll() * 5) | 0) - 2)); if (roll() < 0.14) top = 1;
    c.col(x + i, y - 2 - top, y - 2, i > wide - 2 ? dark : mid); c.dot(x + i, y - 2 - top, roll() < 0.5 ? moss : lit); if ((i + wide) % 4 === 1 && top > 4) c.box(x + i, y - 5, x + i + 1, y - 4, dark);
  }
  for (const i of [-wide, wide]) { const h = 2 + ((roll() * tall) | 0); c.box(x + i - 1, y - h, x + i, y, i < 0 ? lit : dark); c.dot(x + i - 1, y - h, moss); }
  c.row(x - wide + 1, x + wide - 2, y - 1, dark); if (roll() < 0.6) c.row(x - 2, x + 1, y - 2, moss);
}
const ruin: Draw = (c, x, y) => ruins(c, x, y, `ruin ${x},${y}`);
const coldRuin: Draw = (c, x, y) => ruins(c, x, y, `ruin ${x},${y}`, true);
/** A house of Fuhrair: stone under snow, no door, and holes for windows. */
const snowHouse: Draw = (c, x, y) => { shadow(c, x, y, 13); c.box(x - 6, y - 7, x + 6, y, '8b9bb4'); c.box(x + 4, y - 7, x + 6, y, '5a6988'); c.row(x - 6, x + 6, y, '5a6988'); for (let j = 0; j < 4; j++) c.row(x - 7 + j, x + 7 - j, y - 8 - j, 'ffffff'); c.row(x - 7, x + 7, y - 7, 'c0cbdc'); for (const [i, j] of [[-4, 5], [0, 4], [3, 5]]) c.box(x + i, y - j, x + i + 1, y - j + 1, '262b44'); };
/** The way into a mountain: a frame of pale stone around a curtain. */
const gateway: Draw = (c, x, y, { lamps }) => { c.box(x - 13, y - 19, x + 13, y, 'ead4aa'); for (let i = -13; i < 13; i += 4) c.box(x + i, y - 19, x + i + 2, y - 18, 'fff6dc'); c.box(x - 11, y - 16, x + 11, y, '733e39'); c.box(x - 9, y - 14, x + 9, y, 'b86f50'); for (let j = 0; j < 12; j++) c.row(x - 1 - (j >> 1), x + (j >> 1), y - 11 + j, '3f2832'); c.row(x - 13, x + 13, y, '8f5f45'); lamps.push([x, y - 3], [x - 12, y - 8], [x + 12, y - 8]); };
/** A house of Gandew: tall, boarded, with a wide tiled roof. */
export const towerHouse: Draw = (c, x, y, { roof, floors }) => { const h = 7 + floors * 5; shadow(c, x, y, 9); c.box(x - 4, y - h, x + 4, y, 'c98f5a'); c.box(x + 2, y - h, x + 4, y, '9a6a3e'); c.box(x - 4, y - h, x + 4, y - h + 3, 'ead4aa'); c.box(x - 2, y - h + 1, x - 1, y - h + 2, WINDOW); c.box(x + 1, y - h + 1, x + 2, y - h + 2, WINDOW); c.row(x - 6, x + 6, y - h + 4, roof[1]); c.row(x - 5, x + 5, y - h + 5, roof[0]); for (let j = 0; j < 4; j++) c.row(x - 6 + j, x + 6 - j, y - h - 1 - j, roof[j === 0 ? 1 : j === 3 ? 2 : 0]); c.box(x - 1, y - 3, x, y, DARK); };
/** Gandew's Grand Hall, built into the last of the mountain: the tallest roofs of the kingdom, one over the other. */
const grandHall: Draw = (c, x, y, { roof, lamps }) => {
  shadow(c, x, y, 40);
  for (const [w, a, b] of [[20, 0, 15], [14, 15, 30], [9, 30, 44]]) { c.box(x - w, y - b, x + w, y - a, 'c98f5a'); c.box(x + w - 4, y - b, x + w, y - a, '9a6a3e'); c.box(x - w, y - b, x + w, y - b + 4, 'ead4aa'); for (let i = -w + 2; i < w - 2; i += 5) c.box(x + i, y - b + 6, x + i + 1, y - b + 8, WINDOW); for (let j = 0; j < 5; j++) c.row(x - w - 5 + j * 2, x + w + 5 - j * 2, y - b - j, roof[j === 0 ? 1 : j === 4 ? 2 : 0]); c.dots([[x - w - 5, y - b - 1], [x + w + 5, y - b - 1]], roof[0]); }
  c.box(x - 1, y - 54, x, y - 48, DARK); c.box(x + 1, y - 54, x + 5, y - 51, 'e43b44'); c.box(x - 5, y - 9, x + 5, y, PLANK); c.box(x - 3, y - 8, x + 3, y, DARK); lamps.push([x - 8, y - 2], [x + 8, y - 2]);
};
/** A ring of sand to fight in. */
const arena = (sand: string, wall: string): Draw => (c, x, y) => { c.round(x, y - 4, 13, 6, wall); c.round(x, y - 5, 13, 6, '5e4130'); c.round(x, y - 4, 11, 4, sand); c.dots([[x - 4, y - 4], [x + 3, y - 5], [x + 5, y - 3]], wall); };
/** A tree of Hifuna, as in the drawing of its Wood People: a split red trunk, long roots in the air, and leaves in yellow clumps. */
/** A Cruro's hut, as on the world map: a round tower of wood under a crown of pink leaves. */
const cruroHut: Draw = (c, x, y, { lamps }) => {
  for (let j = 0; j < 17; j++) { const w = j < 5 ? 6 : j < 11 ? 5 : 6; c.row(x - w, x + w, y - j, j === 5 || j === 11 ? '3e8948' : j % 4 === 3 ? '8f5f45' : 'b86f50'); c.dot(x + w, y - j, '733e39'); c.dot(x + w - 1, y - j, '8f5f45'); c.dot(x - w + 1, y - j, 'd99a6c'); }
  c.box(x - 1, y - 5, x + 1, y, '3f2832'); c.dot(x, y - 6, '3f2832');
  for (const [i, j, r] of [[-6, -18, 3], [6, -18, 3], [0, -19, 4], [-3, -22, 3], [4, -22, 3]]) c.round(x + i, y + j + 1, r, r - 1, '8c1f4a');
  for (const [i, j, r] of [[-6, -19, 2], [6, -19, 2], [0, -20, 3], [-3, -23, 2], [4, -23, 2]]) c.round(x + i, y + j, r, r, 'd13aa0');
  c.dots([[x - 6, y - 20], [x - 2, y - 24], [x + 4, y - 24], [x + 1, y - 21], [x + 6, y - 20], [x - 3, y - 19]], 'ff8ade'); for (let i = -6; i <= 8; i++) c.shade(x + i, y + 1); lamps?.push([x, y - 3]);
};
const hifunaTree: Draw = (c, x, y) => {
  shadow(c, x, y, 30); const bark = '5a1420', red = '7a1f2c', root = 'c08a54';
  for (const [dir, up, far] of [[-1, 6, 34], [1, 9, 36], [-1, 15, 26], [1, 18, 24], [-1, -1, 30], [1, 0, 28]]) for (let i = 3; i < far; i++) { const j = up * (1 - i / far) + 4 * Math.sin(i / 5 + up); c.dot(x + dir * i, y - Math.round(j) - (up > 5 ? 3 : 0), i % 7 ? root : '9a6a3e'); if (i < far / 2) c.dot(x + dir * i, y - Math.round(j) - (up > 5 ? 3 : 0) + 1, '9a6a3e'); }
  for (let j = 0; j < 12; j++) { const s = Math.round(2 + (12 - j) * 0.45); c.box(x - s - 2, y - j, x - s + 1, y - j, bark); c.box(x + s - 1, y - j, x + s + 2, y - j, red); } c.row(x - 11, x - 5, y, bark); c.row(x + 5, x + 11, y, bark);
  c.box(x - 4, y - 24, x + 4, y - 11, red); c.box(x - 4, y - 24, x - 2, y - 11, bark); for (const j of [13, 17, 21]) c.row(x - 4, x + 4, y - j, root);
  for (let i = 0; i < 16; i++) { c.dot(x - 3 - i, y - 24 - Math.round(i * 0.7), bark); c.dot(x + 3 + i, y - 24 - Math.round(i * 0.7), bark); c.dot(x - (i >> 2), y - 24 - i, bark); c.dot(x + (i >> 2), y - 24 - i, red); }
  const clumps: [number, number, number][] = [[-22, -30, 7], [-15, -39, 8], [-4, -43, 8], [8, -42, 8], [18, -36, 8], [24, -28, 6], [-9, -31, 7], [6, -31, 8], [-27, -24, 5], [14, -26, 5]];
  for (const [i, j, r] of clumps) c.round(x + i, y + j + 1, r, Math.round(r * 0.7), '7d6410'); for (const [i, j, r] of clumps) { c.round(x + i - 1, y + j - 1, r - 1, Math.round(r * 0.6), 'c8c060'); c.round(x + i + 2, y + j + 1, r - 4, 2, 'cc8a1c'); c.dots([[x + i - 3, y + j - 2], [x + i - 1, y + j - 3]], 'e6de8a'); }
  c.dots([[x - 15, y - 37], [x + 9, y - 40], [x + 19, y - 33], [x - 21, y - 28]], 'e85fd0'); c.dots([[x - 14, y - 37], [x + 10, y - 40], [x + 20, y - 33], [x - 20, y - 28]], '2ce8f5');
};
const stadium: Draw = (c, x, y) => { c.round(x, y - 6, 14, 8, '8b9bb4'); c.round(x, y - 8, 14, 8, 'ead4aa'); c.round(x, y - 8, 9, 4, WOOD); c.round(x, y - 8, 8, 3, 'e4a672'); };
const bell: Draw = (c, x, y, o) => { hall(c, x, y, { ...o, w: 8, roof: ROOFS.white, wall: 'c0cbdc', floors: 2 }); c.box(x - 1, y - 20, x + 1, y - 17, 'fee761'); };
const tent: Draw = (c, x, y, { sign, lamps }) => { for (let j = 0; j < 7; j++) c.row(x - 7 + j, x + 7 - j, y - j, j % 2 ? sign ?? 'be4a2f' : PLANK); c.box(x - 1, y - 3, x + 1, y, DARK); lamps.push([x, y - 1]); };
const mill: Draw = (c, x, y, o) => { house(c, x, y, { ...o, w: 9, roof: ROOFS.brown }); for (const r of [4, 5]) c.ring(x - 8, y - 4, r, PLANK); c.row(x - 12, x - 4, y - 4, WOOD); c.col(x - 8, y - 8, y, WOOD); };
const lift: Draw = (c, x, y, { lamps }) => { shadow(c, x, y, 14); c.box(x - 7, y - 9, x + 6, y, WOOD); c.box(x - 7, y - 10, x + 6, y - 9, PLANK); c.box(x - 4, y - 7, x + 3, y, DARK); c.box(x - 3, y - 6, x + 2, y - 1, FOST); c.col(x - 1, y - 6, y - 1, WOOD); c.ring(x, y - 13, 4, 'c0cbdc'); lamps.push([x, y - 3]); };
const geyser: Draw = (c, x, y) => { c.round(x, y, 7, 3, 'c79a6b'); c.round(x, y, 5, 2, '4fc1ee'); for (let j = 2; j < 13; j++) c.row(x - 1 - (j >> 2), x + 1 + (j >> 2), y - j, j % 3 ? 'c0e8ff' : 'ffffff'); };
const bigTree: Draw = (c, x, y) => { c.box(x - 4, y - 16, x + 4, y, PLANK); c.box(x - 4, y - 16, x - 2, y, WOOD); for (const [dx, dy, r, k] of [[0, -26, 16, '265c42'], [-11, -22, 10, '265c42'], [11, -22, 10, '265c42'], [-2, -30, 13, '3e8948'], [-9, -26, 7, '3e8948'], [-4, -34, 7, '63c74d']] as [number, number, number, string][]) c.round(x + dx, y + dy, r, Math.round(r * 0.75), k); };
/** The Tastyleaf Tree, as on the world map: a black trunk with wide roots and a crown of pale blue leaves. */
const tastyleafTree: Draw = (c, x, y) => {
  for (let j = 0; j < 20; j++) { const w = j < 5 ? 11 - j : 6; c.row(x - w, x + w, y - j, '262b44'); c.row(x - w + 1, x - w + 2, y - j, '3a4466'); c.dot(x + w - 1, y - j, '181425'); } c.box(x - 1, y - 9, x + 1, y - 2, '181425');
  const tufts: [number, number, number][] = [[-22, -24, 8], [22, -24, 8], [-12, -22, 8], [12, -22, 8], [-26, -32, 7], [26, -32, 7], [0, -26, 10], [-16, -36, 10], [16, -36, 10], [-7, -45, 9], [8, -45, 9], [0, -36, 11]];
  const leaves = (some: typeof tufts, less = 0) => { for (const [i, j, r] of some) c.round(x + i, y + j + 2, r - less, Math.round((r - less) * 0.75), '3a8fb7'); for (const [i, j, r] of some) c.round(x + i, y + j, r - less, Math.round((r - less) * 0.7), '8fdcf2'); for (const [i, j, r] of some) { c.round(x + i - 2, y + j - 2, r - less - 4, 2, 'd8fbff'); c.dots([[x + i + 3, y + j + 1], [x + i + 1, y + j + 3], [x + i - 4, y + j + 2]], '5cb8dc'); } };
  c.only(['summer'], () => leaves(tufts));
  // "Leaves fall every Fall" (World Lore › Flora, Tastyleaf): half of them lie around it then, winter leaves its boughs bare, and in spring they grow back.
  c.only(['spring', 'fall', 'winter', 'snow'], () => tufts.forEach(([i, j], n) => c.line([[x + Math.sign(i) * 3, y - 14 - (n % 3) * 3], [x + i * 0.6, y + j * 0.75], [x + i, y + j]], n % 2 ? '262b44' : '3a4466')));
  c.only(['spring'], () => leaves(tufts, 3));
  c.only(['fall'], () => { leaves(tufts.filter((_, n) => n % 2 === 0), 2); for (let n = 0; n < 60; n++) { const a = n * 2.4, r = 9 + (n % 23); c.dot(Math.round(x + r * 1.3 * Math.cos(a)), Math.round(y + 2 + r * 0.42 * Math.sin(a)), n % 3 ? 'd8fbff' : '8fdcf2'); } });
};
const statue: Draw = (c, x, y) => { c.box(x - 4, y - 3, x + 4, y, '8b9bb4'); c.box(x - 1, y - 9, x + 1, y - 4, 'be4a2f'); for (let j = 0; j < 5; j++) { c.row(x - 7 + j, x - 2, y - 8 - j, 'be4a2f'); c.row(x + 2, x + 7 - j, y - 8 - j, 'be4a2f'); } c.box(x, y - 12, x + 2, y - 10, 'f77622'); };
/** Wingarest's Red Winga Statue, dot by dot after its symbol on the world map, by Mitsukiven and Feiourm. Its model is red-winga-statue. */
const RED_WINGA = [
  '......r.ppp......', '......rpWWkk.....', '......ppkWWkk....', '.WW...pWkkkp..WW.', 'WWpm..ppppp..mpWW', 'WWpmmmpqpqpmmmpWW', 'Wrpmmmpppppmmmprr', 'rrpdddpqpqpdddprr',
  'rrpdddpppppdddprr', 'rrpdddmpppmdddprr', 'ppppppmmmmmpppppp', 'rrprrr.mmm.rrrprr', '.rr.rr.r.r.rr.rr.', '.r..r..r.r..r..r.', '......mpppm......', '......mmmmm......',
];
const redWinga: Draw = (c, x, y) => {
  const k: Record<string, string> = { W: 'f8dcf8', p: 'ff8cff', q: 'cc6ecc', m: '964284', d: '781016', r: 'c01c28', k: '181425' }; shadow(c, x, y, 7);
  RED_WINGA.forEach((row, j) => [...row].forEach((q, i) => { if (k[q]) c.dot(x - 8 + i, y - 15 + j, k[q]); }));
};
/** The Goodbye Cliff's ballista from the side, shooting to the right, with the hollows for the babies along its bed. Its model is goodbye-cliff-ballista. */
const ballista: Draw = (c, x, y) => {
  shadow(c, x, y, 20); c.row(x - 10, x + 9, y, DARK); for (const i of [-9, -2, 8]) c.col(x + i, y - 3, y - 1, PLANK);
  c.box(x - 10, y - 5, x + 10, y - 4, PLANK); c.row(x - 10, x + 10, y - 6, 'e4a672'); for (let i = -8; i < 9; i += 2) c.dot(x + i, y - 6, PLANK);
  c.box(x + 4, y - 14, x + 6, y, DARK); c.col(x + 4, y - 14, y, PLANK); c.row(x + 3, x + 7, y - 15, PLANK); c.box(x + 7, y - 12, x + 8, y - 7, 'ead4aa');
  c.dots([[x + 6, y - 9], [x + 5, y - 9], [x + 4, y - 10], [x + 3, y - 10], [x + 2, y - 11], [x + 1, y - 11], [x, y - 12]], WOOD); for (let i = 0; i < 10; i++) c.dot(x - 1 - i, y - 11 + (i >> 1), 'ead4aa');
};
/** A village well under a small roof. */
const well: Draw = (c, x, y, { lamps }) => { shadow(c, x, y, 13); c.round(x, y - 2, 6, 3, '8b9bb4'); c.round(x, y - 3, 6, 3, 'c0cbdc'); c.round(x, y - 3, 4, 1, '124e89'); c.col(x - 5, y - 13, y - 3, PLANK); c.col(x + 5, y - 13, y - 3, PLANK); for (let j = 0; j < 4; j++) c.row(x - 8 + j * 2, x + 8 - j * 2, y - 13 - j, j ? 'b86f50' : DARK); c.col(x, y - 12, y - 6, 'ead4aa'); c.box(x - 1, y - 7, x + 1, y - 5, WOOD); lamps.push([x + 5, y - 8]); };
const pit: Draw = (c, x, y) => { c.round(x, y - 3, 12, 6, '7d5a3e'); c.round(x, y - 2, 10, 4, '5e4130'); c.round(x, y - 1, 7, 2, DARK); c.col(x + 9, y - 14, y - 4, PLANK); c.row(x + 1, x + 9, y - 14, PLANK); c.col(x + 1, y - 13, y - 5, 'c0cbdc'); };
const mine: Draw = (c, x, y, { lamps }) => { c.round(x, y, 9, 9, '8b9bb4', true); c.round(x, y, 5, 6, DARK, true); c.col(x - 5, y - 6, y, WOOD); c.col(x + 5, y - 6, y, WOOD); c.row(x - 5, x + 5, y - 7, WOOD); lamps.push([x, y - 2]); };
const arch: Draw = (c, x, y) => { for (const i of [-7, 5]) c.box(x + i, y - 9, x + i + 2, y, '8b9bb4'); c.box(x - 8, y - 12, x + 8, y - 10, 'c0cbdc'); };
/** Sundeath's main door: pale stone, and open. */
const stoneDoor: Draw = (c, x, y, { lamps }) => {
  c.box(x - 27, y - 37, x + 27, y + 1, '8b8aa8'); c.box(x - 25, y - 35, x - 18, y + 1, 'c0c4dc'); c.box(x + 18, y - 35, x + 25, y + 1, 'a8abc6'); c.box(x - 30, y - 42, x + 30, y - 36, 'd8dcec'); c.row(x - 30, x + 30, y - 42, 'ffffff'); c.row(x - 30, x + 30, y - 36, '6e6d8c'); c.box(x - 17, y - 35, x + 17, y + 1, 'd9b27c'); c.box(x - 17, y - 35, x + 17, y - 24, '5a4a52');
  c.round(x, y - 25, 14, 9, 'd9b27c'); c.box(x - 9, y - 20, x + 9, y + 1, 'f6e6c4'); c.box(x - 17, y - 24, x - 12, y + 1, '7a4a2a'); c.box(x + 12, y - 24, x + 17, y + 1, '6b3f24'); c.col(x - 15, y - 22, y, 'fee761'); c.col(x + 15, y - 22, y, 'fee761');
  c.round(x, y - 39, 4, 2, 'fee761'); for (const i of [x - 21, x + 21]) { c.box(i - 1, y - 22, i + 1, y - 19, 'f2a65e'); c.dot(i, y - 23, 'fff6dc'); lamps.push([i, y - 22]); }
};
/** A way into the mountain from one of its terraces, cut in the wall behind it. */
const doorway: Draw = (c, x, y, { lamps }) => { c.box(x - 10, y - 21, x + 10, y, '3a281e'); c.box(x - 9, y - 20, x + 9, y, 'a87846'); c.round(x, y - 11, 6, 7, '241a1c'); c.box(x - 6, y - 11, x + 6, y, '241a1c'); c.box(x - 6, y - 3, x + 6, y, '5a4030'); c.box(x - 11, y - 23, x + 11, y - 20, '8a4836'); c.row(x - 9, x + 9, y - 24, 'b86f50'); for (const i of [-8, 8]) { c.dot(x + i, y - 9, 'fff6dc'); c.dot(x + i, y - 8, 'fee761'); lamps.push([x + i, y - 9]); } };
const farm: Draw = (c, x, y, o) => { for (let j = 0; j < 6; j++) c.row(x + 3, x + 20, y - 1 - j * 2, ['63c74d', 'fee761', '3e8948'][j % 3]); hall(c, x - 5, y, { ...o, w: 12, floors: 1, roof: ROOFS.red }); };
const pyramid: Draw = (c, x, y) => { shadow(c, x, y, 34); for (let j = 0; j < 20; j++) { c.row(x - 20 + j, x, y - j, j % 4 ? 'f6d79a' : 'd9b070'); c.row(x, x + 20 - j, y - j, j % 4 ? 'c79a6b' : 'a5714c'); } c.box(x - 2, y - 4, x + 1, y, DARK); };
const hive: Draw = (c, x, y) => { for (const [dx, s] of [[-9, 0], [0, 4], [9, 0]]) { for (let j = 0; j < 9 + s; j++) { const w = j < 6 + s ? 4 : 4 - (j - 5 - s); c.row(x + dx - w, x + dx + w, y - j, j % 3 ? 'e8b84a' : 'a5714c'); } c.box(x + dx - 1, y - 2, x + dx, y - 1, DARK); } };

/** `yard` is the ground a drawing needs to itself: no street, house or other place comes inside. */
export const SPRITES: Record<string, { draw: Draw; tall: number; wide: number; yard?: Yard }> = {
  house: { draw: house, tall: 12, wide: 12 }, hall: { draw: hall, tall: 18, wide: 16 }, gothic: { draw: gothic, tall: 22, wide: 16 }, embassy: { draw: hall, tall: 25, wide: 16 }, inn: { draw: hall, tall: 18, wide: 16 }, stilt: { draw: stilt, tall: 14, wide: 11 }, hut: { draw: hut, tall: 13, wide: 16 },
  castle: { draw: castle, tall: 40, wide: 38 }, palace: { draw: palace, tall: 80, wide: 42, yard: MOATED }, fountain: { draw: fountain, tall: 10, wide: 15 }, market: { draw: market, tall: 18, wide: 38 }, stall: { draw: stall, tall: 12, wide: 14 },
  factory: { draw: factory, tall: 18, wide: 22 }, lighthouse: { draw: lighthouse, tall: 43, wide: 17 }, stadium: { draw: stadium, tall: 16, wide: 30 }, bell: { draw: bell, tall: 20, wide: 10 }, ruin: { draw: ruin, tall: 11, wide: 18 }, 'cold-ruin': { draw: coldRuin, tall: 11, wide: 18 }, 'snow-house': { draw: snowHouse, tall: 12, wide: 15 },
  'tastyleaf-tree': { draw: tastyleafTree, tall: 53, wide: 66 }, 'cruro-hut': { draw: cruroHut, tall: 26, wide: 15 }, moody: { draw: moody, tall: 106, wide: 62 }, watchtower: { draw: watchtower, tall: 25, wide: 14 }, gateway: { draw: gateway, tall: 19, wide: 28 }, 'grand-hall': { draw: grandHall, tall: 54, wide: 46 }, tower: { draw: towerHouse, tall: 17, wide: 13 }, 'hifuna-tree': { draw: hifunaTree, tall: 50, wide: 58 },
  'hot-pit': { draw: arena('e8c078', 'a5714c'), tall: 11, wide: 28 }, 'warm-pit': { draw: arena('c99a68', '8f5f45'), tall: 11, wide: 28 }, 'snow-pit': { draw: arena('ffffff', '8b9bb4'), tall: 11, wide: 28 },
  tent: { draw: tent, tall: 8, wide: 15 }, mill: { draw: mill, tall: 12, wide: 20 }, lift: { draw: lift, tall: 18, wide: 16 }, geyser: { draw: geyser, tall: 13, wide: 14 }, tree: { draw: bigTree, tall: 42, wide: 42 }, statue: { draw: statue, tall: 13, wide: 14 }, 'red-winga': { draw: redWinga, tall: 16, wide: 14 }, ballista: { draw: ballista, tall: 16, wide: 14 },
  pit: { draw: pit, tall: 15, wide: 24 }, mine: { draw: mine, tall: 10, wide: 18 }, arch: { draw: arch, tall: 13, wide: 18 }, farm: { draw: farm, tall: 14, wide: 34 }, pyramid: { draw: pyramid, tall: 20, wide: 40 }, hive: { draw: hive, tall: 14, wide: 28 },
  'sanbi-castle': { draw: sanbiCastle, tall: 58, wide: 77, yard: WALLED }, 'tolerideme-castle': { draw: toleridemeCastle, tall: 58, wide: 50 }, 'smart-ladies': { draw: smartLadies, tall: 21, wide: 28 }, 'sting-nest': { draw: nest, tall: 32, wide: 22 },
  'stone-door': { draw: stoneDoor, tall: 42, wide: 60 }, doorway: { draw: doorway, tall: 24, wide: 24 },
  well: { draw: well, tall: 17, wide: 17 }, bathhouse: { draw: bathhouse(false), tall: 26, wide: 26 }, 'bathhouse-behind': { draw: bathhouse(true), tall: 28, wide: 26 },
  none: { draw: () => {}, tall: 4, wide: 10 },
};
// What is green on a building goes with the seasons, whoever draws it.
for (const [name, dye] of Object.entries(DRAWINGS)) { const s = SPRITES[name], draw = s.draw; s.draw = (c, x, y, o) => c.dyed(dye, () => draw(c, x, y, o)); }

export type Tree = [dark: string, mid: string, light: string, shape: 'pine' | 'round' | 'palm' | 'cactus' | 'bare' | 'bush' | 'spring' | 'winter'];
export const TREES: Record<string, Tree[]> = {
  forest: [['265c42', '2f7a45', '63c74d', 'pine'], ['265c42', '2f7a45', '63c74d', 'pine'], ['3e8948', '4c9a45', 'a8e06a', 'round']],
  swamp: [['193c3e', '265c42', '3e8948', 'round'], ['265c42', '2f6a4a', '6fa04a', 'pine'], ['2b4a33', '4b6b2c', '8fae45', 'round']],
  snow: [['3f6b7d', '6f9fb5', 'ffffff', 'pine'], ['3f6b7d', '86b4c6', 'ffffff', 'pine']],
  desert: [['2f7a45', '3e8948', '63c74d', 'cactus'], ['265c42', '3e8948', '8fbf5a', 'palm'], ['2f7a45', '3e8948', '63c74d', 'cactus']],
  plains: [['3e8948', '4c9a45', 'a8e06a', 'round'], ['265c42', '2f7a45', '63c74d', 'pine']],
  redtree: [['7a1f3d', 'a33c56', 'e43b84', 'round'], ['b0288a', 'd94fc0', 'ff8fe0', 'round'], ['265c42', '2f7a45', '63c74d', 'pine']],
  rock: [['5e4130', '7d5a3e', 'b8956a', 'bare'], ['265c42', '2f7a45', '63c74d', 'pine']],
  savanna: [['4c7a35', '6a9a40', 'b8c85a', 'round'], ['5a7a35', '7d9a40', 'c8c860', 'bush']],
  hifuna: [['7d6410', 'b0a040', 'dcd478', 'bush'], ['3f2832', '5a1420', 'a5714c', 'bare'], ['7d6410', 'c8c060', 'e6de8a', 'round']],
  ash: [['3f2832', '5a4a55', '8b7a80', 'bare'], ['3f2832', '5a4a55', '8b7a80', 'bare']],
};
/** A tree as each season has it. */
export function tree(c: Canvas, x: number, y: number, kind: Tree): void {
  const all = turns(c, x, y, kind);
  if (all) for (const [times, now] of all) c.only(times, () => grown(c, x, y, now)); else grown(c, x, y, kind);
}
function grown(c: Canvas, x: number, y: number, [dark, mid, light, shape]: Tree): void {
  if (shape === 'winter' || shape === 'spring') { // no leaves, or the first ones; a crown that's left in fall has the colours of a few leaves
    c.col(x, y - 7, y, '5e4130'); c.dots([[x - 1, y - 4], [x - 2, y - 5], [x - 3, y - 6], [x + 1, y - 5], [x + 2, y - 6], [x + 3, y - 7], [x - 1, y - 7], [x - 2, y - 8], [x + 1, y - 8], [x + 1, y - 9]], '7d5a3e');
    if (shape === 'winter' && dark === mid) c.dots([[x - 3, y - 7], [x + 2, y - 7], [x, y - 9], [x - 2, y + 1], [x + 2, y], [x + 3, y + 1]], mid);
    if (shape === 'spring') { c.dots([[x - 2, y - 7], [x + 3, y - 8], [x - 1, y - 6], [x + 2, y - 5], [x - 3, y - 5], [x + 1, y - 7]], mid); c.dots([[x - 3, y - 7], [x - 1, y - 9], [x + 2, y - 8], [x + 3, y - 6], [x, y - 6], [x - 2, y - 4], [x + 1, y - 10]], light); }
    return;
  }
  if (shape === 'cactus') { c.box(x - 1, y - 8, x, y, mid); c.col(x, y - 8, y, dark); c.box(x - 4, y - 6, x - 4, y - 4, mid); c.row(x - 4, x - 1, y - 4, mid); c.box(x + 3, y - 7, x + 3, y - 5, mid); c.row(x, x + 3, y - 4, dark); c.dot(x - 1, y - 8, light); return; }
  if (shape === 'palm') { c.box(x, y - 9, x, y, WOOD); c.box(x - 1, y - 5, x - 1, y - 2, PLANK); c.row(x - 5, x + 5, y - 10, mid); c.row(x - 3, x + 3, y - 11, light); c.dots([[x - 6, y - 9], [x - 6, y - 8], [x + 6, y - 9], [x + 6, y - 8], [x - 2, y - 9], [x + 2, y - 9]], dark); return; }
  if (shape === 'bare') { c.col(x, y - 8, y, dark); c.dots([[x - 1, y - 6], [x - 2, y - 7], [x - 3, y - 8], [x + 1, y - 5], [x + 2, y - 6], [x + 3, y - 7], [x + 3, y - 8]], mid); c.dot(x, y - 9, light); return; }
  if (shape === 'bush') { c.round(x, y - 1, 3, 2, dark); c.round(x - 1, y - 2, 2, 1, mid); c.dots([[x - 2, y - 3], [x, y - 3]], light); return; }
  c.box(x - 1, y - 1, x, y, DARK);
  if (shape === 'pine') { [3, 3, 2, 3, 2, 2, 1, 1, 0].forEach((w, j) => { c.row(x - w, x + w, y - 2 - j, j % 3 === 0 ? dark : mid); c.dot(x - w, y - 2 - j, light); }); return; }
  c.round(x, y - 5, 4, 4, dark); c.round(x - 1, y - 7, 3, 2, mid); c.dots([[x - 2, y - 8], [x - 1, y - 9], [x + 1, y - 6]], light);
}

export function boat(c: Canvas, x: number, y: number, sail?: string): void {
  c.row(x - 7, x + 7, y - 1, WOOD); c.row(x - 6, x + 6, y, PLANK); c.row(x - 5, x + 5, y + 1, DARK); c.row(x - 7, x + 4, y + 3, 'c0e8ff');
  if (sail) { c.col(x, y - 12, y - 2, DARK); for (let j = 0; j < 9; j++) c.row(x + 1, x + 1 + Math.floor((j * 2) / 3), y - 11 + j, sail); }
}
