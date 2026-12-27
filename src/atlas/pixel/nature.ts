// The country around a town: the ground, the water, the trees and the mountains of every kind of land in scenery.ts.
import type { Point } from '../model.ts';
import { Canvas, Mask, dice } from './canvas.ts';
import type { Ground } from './scenery.ts';
import { CROPS as GROWS, PLANTS, STONE as ROCK, same } from './seasons.ts';
import { TREES, tree, type Tree } from './sprites.ts';

/** How each kind of land is painted, and what grows there: `trees` is how full of them it is, 1 being a closed forest. */
export interface Country { base: string; specks: string[]; light: string; trees: number; kinds: keyof typeof TREES; shore: [string, string, string] }
const SAND: [string, string, string] = ['ead4aa', 'd9bf92', 'f6e6c4'];
export const COUNTRY: Record<Ground, Country> = {
  w: { base: '0077be', specks: ['2ba6e0'], light: '4fc1ee', trees: 0, kinds: 'forest', shore: SAND },
  b: { base: '5cc8c8', specks: ['a8e6e0'], light: 'd8f6f0', trees: 0, kinds: 'forest', shore: ['b8a494', '96847c', 'd8c6b8'] },
  l: { base: '2f8f8a', specks: ['3a9a7a'], light: '5fae96', trees: 0, kinds: 'forest', shore: ['6b7a42', '5b6a38', '7d8c50'] },
  f: { base: '3e8948', specks: ['4c9a45', '357a40'], light: '63c74d', trees: 0.86, kinds: 'forest', shore: SAND },
  t: { base: '6f9a45', specks: ['7ba84c', '7a1f3d'], light: 'd94fc0', trees: 0.86, kinds: 'redtree', shore: SAND },
  g: { base: '5a9c48', specks: ['68aa50', '4c8c40'], light: '8fd05a', trees: 0.2, kinds: 'plains', shore: SAND },
  s: { base: 'b0b45c', specks: ['bdc068', 'a0a450'], light: 'd6d680', trees: 0.12, kinds: 'savanna', shore: SAND },
  d: { base: 'e4c078', specks: ['ecca86', 'd8b26a'], light: 'f6dc9a', trees: 0.05, kinds: 'desert', shore: ['8fbf5a', '63a04d', 'c8c860'] },
  m: { base: '94744e', specks: ['a08058', '846644'], light: 'b8956a', trees: 0.06, kinds: 'rock', shore: ['b8956a', 'a08058', 'd9bf92'] },
  i: { base: 'e2ecf4', specks: ['ffffff', 'd2dfeb'], light: 'ffffff', trees: 0.12, kinds: 'snow', shore: ['c0e8ff', 'ffffff', 'a9d4ec'] },
  k: { base: '8e8a88', specks: ['9c9896', '7e7a7a'], light: 'b4b0ac', trees: 0.04, kinds: 'rock', shore: ['b4b0ac', '9c9896', 'c8c4c0'] },
  c: { base: '7d6440', specks: ['8c7048', '6c5636'], light: 'a08858', trees: 0.05, kinds: 'rock', shore: ['a08858', '8c7048', 'c0a878'] },
  e: { base: 'd9bf92', specks: ['ead4aa', 'c8ac7e'], light: 'f6e6c4', trees: 0.02, kinds: 'plains', shore: SAND },
  h: { base: '9c9064', specks: ['a89c70', '8c8058'], light: 'c0b080', trees: 0.13, kinds: 'hifuna', shore: ['7a8a5a', '6a7a50', '8c9c68'] },
  a: { base: '6a5c5a', specks: ['766866', '5c4f4e'], light: '8c7c78', trees: 0.1, kinds: 'ash', shore: ['a48a7a', '94796a', 'b49a8a'] },
};
export const WATERS = {
  salt: { edge: 'c0e8ff', near: '2ba6e0', mid: '0077be', deep: '0a68ad', marks: ['2ba6e0', '4fc1ee'] },
  fresh: { edge: 'c0e8ff', near: '5cc4ec', mid: '2ba6e0', deep: '1c93d0', marks: ['8fd6f5', '5cc4ec'] },
  swamp: { edge: '9cc4a0', near: '4f9a8a', mid: '3a7f78', deep: '2f6c6a', marks: ['5fae96', '4f9a8a'] },
  hot: { edge: 'fff6dc', near: 'a8e6e0', mid: '5cc8c8', deep: '3aaeb8', marks: ['d8f6f0', 'a8e6e0'] },
  fog: { edge: 'e2ecf4', near: '8fb4cc', mid: '6a94b4', deep: '557fa2', marks: ['a9c6d8', '8fb4cc'] },
  sewage: { edge: '8f7a3a', near: '6e5a2a', mid: '5a4522', deep: '4a371c', marks: ['8f7a3a', '7a8a2c'] },
} as const;

/** Ground that rises and falls softly, for thinning things out: the same for the same word, about 0 to 1. */
export function drift(word: string): (x: number, y: number) => number {
  const roll = dice(word), waves = Array.from({ length: 6 }, () => [(roll() - 0.5) * 0.06, (roll() - 0.5) * 0.08, roll() * 7]);
  return (x, y) => { let a = 0; for (const p of waves) a += Math.sin(x * p[0] + y * p[1] + p[2]); return 0.5 + a / 7; };
}
/** The pixels of one kind of ground. */
export function ofKind(ground: Uint8Array, w: number, h: number, letters: string, want: string): Mask {
  const m = new Mask(w, h), ok = [...letters].map((l) => (want.includes(l) ? 1 : 0));
  for (let i = 0; i < ground.length; i++) m.on[i] = ok[ground[i]];
  return m;
}

export function paintWater(c: Canvas, m: Mask, s: (typeof WATERS)[keyof typeof WATERS], roll: () => number): void {
  const d = m.far(true), at = (f: (n: number) => boolean) => m.where((x, y) => f(d[y * m.w + x]));
  c.dyed(same, () => { c.fill(m, s.mid); c.fill(at((n) => n > 18), s.deep); c.fill(at((n) => n < 5), s.near); c.fill(at((n) => n < 3), s.edge); c.speckle(at((n) => n > 5), [...s.marks], 0.011, [2, 5], roll); });
}
/** Lily pads and reeds. */
export function reeds(c: Canvas, m: Mask, roll: () => number): void { c.dyed(PLANTS, () => reedsOf(c, m, roll)); }
function reedsOf(c: Canvas, m: Mask, roll: () => number): void {
  for (let y = 2; y < c.h; y += 5) for (let x = 2; x < c.w; x += 7) {
    const X = x + ((roll() * 6) | 0), Y = y + ((roll() * 4) | 0), k = roll();
    if (!m.at(X, Y) || !m.at(X + 3, Y) || k < 0.35) continue;
    if (k < 0.75) { c.row(X, X + 2, Y, '4c9a45'); c.dot(X + 1, Y + 1, '3e8948'); if (k > 0.69) c.dot(X + 1, Y - 1, 'f6757a'); } else { c.col(X, Y - 4, Y, '63a04d'); c.col(X + 2, Y - 3, Y, '4c8c40'); c.dot(X, Y - 5, 'b8956a'); }
  }
}
/** Bare rock that falls away towards the south. */
export function rock(c: Canvas, m: Mask, roll: () => number, [base, dark, light, top, crack]: string[] = ['9a7350', '7d5a3e', 'b58a62', 'c79a6b', '5e4130']): void {
  c.dyed(ROCK, () => rockOf(c, m, roll, [base, dark, light, top, crack]));
}
function rockOf(c: Canvas, m: Mask, roll: () => number, [base, dark, light, top, crack]: string[]): void {
  c.fill(m, base); c.speckle(m, [dark, light], 0.16, [1, 2], roll); c.fill(m.where((_x, y) => !m.at(_x, y - 5)), top);
  for (let x = 0; x < c.w; x += 5) { const y = (roll() * c.h) | 0; for (let j = y; j < y + 90; j++) if (m.at(x, j) && m.at(x, j - 7) && (j - y) % 34 < 14) c.dot(x, j, crack); }
}

export type Peak = [x: number, y: number, tall: number, colours: string[], snow: number];
const STONE: Record<string, string[]> = { m: ['a5835a', '7d5a3e', '5e4130', 'c4a27a'], k: ['9a9694', '6e6a6e', '4c484e', 'bcb8b4'], i: ['b4aca8', '7f8496', '5a6988', 'd2dfeb'] };
/** One mountain: its lit side to the west, its shade to the east, and snow on top when it's high enough. */
export function peak(c: Canvas, [x, y, tall, [lit, shade, dark, edge], snow]: Peak): void {
  const roll = dice(`${x},${y}`), lean = Math.round((roll() - 0.5) * tall * 0.3), wide = tall * (0.72 + roll() * 0.2);
  for (let j = 0; j <= tall; j++) {
    const k = 1 - j / tall, mid = Math.round(x + lean * (j / tall) + Math.sin(j / 2.3) * 1.2), l = Math.round(x + lean * (j / tall) - wide * k - (j % 3 === 0 ? 1 : 0)), r = Math.round(x + lean * (j / tall) + wide * k + (j % 4 === 0 ? 1 : 0)), white = j > tall * (1 - snow) + ((j * 7) % 3) - 1;
    c.row(l, mid, y - j, white ? 'ffffff' : lit); c.row(mid + 1, r, y - j, white ? 'c0cbdc' : shade); c.dot(l, y - j, white ? 'ffffff' : edge);
    if (!white) { if (j % 5 === 2 && r - mid > 4) c.row(mid + 2, mid + 2 + ((r - mid) >> 1), y - j, dark); if (j % 6 === 3 && mid - l > 5) c.row(mid - ((mid - l) >> 1), mid - 2, y - j, shade); }
  }
  for (let i = -Math.round(wide); i < wide; i++) c.shade(x + i + 2, y + 1);
}
/** Where the mountains stand: thick over the high ground, lower at its foot, and never over what has to be seen. */
export function range(high: Mask, letter: (x: number, y: number) => string, busy: Mask, word: string, size: number, snowy: boolean): Peak[] {
  const roll = dice(`${word} peaks`), deep = high.far(true), out: Peak[] = [];
  for (let y = 6; y < high.h + 26; y += 10) for (let x = -8; x < high.w + 8; x += 17) {
    const X = Math.round(x + roll() * 13 + ((y / 10) % 2) * 8), Y = Math.round(y + roll() * 7), at = (Math.min(high.h - 1, Y)) * high.w + Math.max(0, Math.min(high.w - 1, X)), k = roll();
    if (!high.on[at] || deep[at] < 4 || k < 0.12) continue;
    let tall = Math.round((9 + Math.min(20, deep[at] * 0.55) * (0.6 + k * 0.6)) * size);
    const clear = (t: number) => { for (let j = -2; j <= t; j += 3) { const w = (t * 0.9 * (t - Math.max(0, j))) / t; for (let i = -w; i <= w; i += 3) if (busy.at(X + i, Y - j)) return false; } return true; };
    while (tall > 6 && !clear(tall)) tall -= 3;
    if (tall <= 6) continue;
    const l = letter(X, Y); out.push([X, Y, tall, STONE[l] ?? STONE.m, l === 'i' ? 0.62 : snowy || tall > 24 * size ? 0.28 : 0]);
  }
  return out;
}
/** Every tree of the country, each a little off its place in the rows, so a forest closes and a plain stays open. */
export function woods(w: number, h: number, letter: (x: number, y: number) => Ground, free: (x: number, y: number) => boolean, word: string, wild: number, only?: Tree[]): { x: number; y: number; draw: (c: Canvas) => void }[] {
  const roll = dice(`${word} trees`), thick = drift(`${word} woods`), out: { x: number; y: number; draw: (c: Canvas) => void }[] = [];
  for (let y = 9, n = 0; y < h + 8; y += 5, n++) for (let x = 2 + (n % 2) * 4; x < w; x += 8) {
    const X = Math.round(x + (roll() - 0.5) * 6), Y = Math.round(y + (roll() - 0.5) * 4), k = roll(), which = roll(), land = COUNTRY[letter(Math.max(0, Math.min(w - 1, X)), Math.min(h - 1, Y))];
    const full = land.trees > 0.5 ? land.trees - 0.55 * Math.max(0, 0.42 - thick(X, Y)) * 2 : land.trees * wild * Math.max(0, thick(X, Y) * 2.6 - 0.6);
    if (k > full || !free(X, Y)) continue;
    const kinds = only && land.trees < 0.5 && 'gs'.includes(letter(X, Math.min(h - 1, Y))) ? only : TREES[land.kinds], kind = kinds[(which * kinds.length) | 0];
    out.push({ x: X, y: Y, draw: (c) => tree(c, X, Y, kind) });
  }
  return out;
}

/** The trees of the dead ground round Hifuna: as tall as houses, far apart. */
export function giants(w: number, h: number, ok: (x: number, y: number) => boolean, word: string): Point[] {
  const roll = dice(`${word} giants`), out: Point[] = [];
  for (let y = 48, n = 0; y < h + 30; y += 46, n++) for (let x = 14 + (n % 2) * 40; x < w; x += 82) { const X = Math.round(x + (roll() - 0.5) * 26), Y = Math.round(y + (roll() - 0.5) * 18); if (roll() < 0.86 && ok(X, Y)) out.push([X, Y]); }
  return out;
}

const CROPS: [string, string][] = [['63c74d', '3e8948'], ['e8c84a', 'd99f3e'], ['b86f50', '8f5f45'], ['8fd05a', '4c9a45'], ['c8b45a', 'a08a40']];
export function field(c: Canvas, m: Mask, [a, b]: [string, string], flat = true): void { c.dyed(GROWS, () => { c.fill(m.grow(1), '7d5a3e'); c.fill(m, a); c.fill(m.where((x, y) => (flat ? y : x) % 3 === 0), b); }); }
/** Domar Carbey, the pink wheat of Tolerideme: rows of ears, with the stalks in their shade. */
export function carbey(c: Canvas, m: Mask, roll: () => number): void { c.dyed(GROWS, () => ears(c, m, roll)); }
function ears(c: Canvas, m: Mask, roll: () => number): void {
  c.fill(m.grow(1), '7d5a3e'); c.fill(m, 'e58ac0');
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { if (!m.at(x, y)) continue; const k = y % 4, n = (x + (y >> 2) * 2) % 4; if (k === 3) c.dot(x, y, n === 1 ? '9a3f78' : 'c2609c'); else if (k === 0 && n === 1) c.dot(x, y, 'ffd6ec'); else if (k === 1 && n === 1) c.dot(x, y, 'f6a8d2'); else if (k === 2 && n === 3) c.dot(x, y, 'd274ae'); }
  c.speckle(m, ['f6dc9a'], 0.012, [0, 1], roll);
}
/** Fields on open land near a town, in strips along two directions. */
export function farms(c: Canvas, ok: Mask, near: Uint16Array, reach: number, share: number, word: string): Mask {
  const roll = dice(`${word} farms`), done = new Mask(c.w, c.h);
  for (let y = 6; y < c.h - 10; y += 19) for (let x = 4; x < c.w - 20; x += 31) {
    const X = x + ((roll() * 8) | 0), Y = y + ((roll() * 5) | 0), w = 17 + ((roll() * 10) | 0), h = 9 + ((roll() * 6) | 0), slant = Math.round((roll() - 0.5) * 6), k = roll(), crop = CROPS[(roll() * CROPS.length) | 0], flat = roll() < 0.6;
    const box: Point[] = [[X + slant, Y], [X + w + slant, Y], [X + w, Y + h], [X, Y + h]], m = new Mask(c.w, c.h).area(box); let fits = true;
    for (let j = 0; j <= h && fits; j += 3) for (let i = -2; i <= w + 4; i += 3) if (!ok.at(X + i, Y + j)) { fits = false; break; }
    if (!fits || k > share * (1.2 - near[Math.min(c.h - 1, Y) * c.w + X] / reach)) continue;
    field(c, m, crop, flat); for (let i = 0; i < m.on.length; i++) if (m.on[i]) done.on[i] = 1;
  }
  return done;
}
