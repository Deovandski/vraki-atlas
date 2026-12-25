// What the ground is around every town, traced from Deovandski's world map (drafts/scenery.json, written by tools/scenery.ts).
// The city views draw a town's outskirts from it, so the coast, the rivers and the mountains are where the map has them.
import type { Point } from '../model.ts';

/** One letter covers this many map units each way. */
export const CELL = 2;
/** What each letter is. The first three are wet. */
export const GROUNDS = {
  w: 'water', b: 'boiling water', l: 'water with reeds and lily pads', f: 'forest', t: 'redtree forest', g: 'grass', s: 'savanna', d: 'desert', m: 'brown mountain',
  i: 'snow and ice', k: 'grey rock', c: 'cliff', e: 'beach', h: "Hifuna's dead ground", a: 'ash',
} as const;
export type Ground = keyof typeof GROUNDS;
export const LETTERS = Object.keys(GROUNDS).join('');
export const WET = 'wbl';
/** Repeated letters as a number and the letter: 12w3f. */
export const pack = (row: string): string => row.replace(/(.)\1+/g, (run, l: string) => `${run.length}${l}`);
export const unpack = (row: string): string => row.replace(/(\d+)(\w)/g, (_, n: string, l: string) => l.repeat(Number(n)));

export class Scenery {
  private readonly on: Uint8Array;
  private readonly w: number;
  private readonly h: number;
  constructor(file: { rows: string[] }) {
    const rows = file.rows.map(unpack);
    this.h = rows.length; this.w = rows[0]?.length ?? 0; this.on = new Uint8Array(this.w * this.h);
    rows.forEach((r, y) => { for (let x = 0; x < this.w; x++) this.on[y * this.w + x] = LETTERS.indexOf(r[x]); });
  }
  /** The ground at a spot of the world map, with round edges instead of square cells: the four nearest cells vote, first on wet or dry. */
  at([X, Y]: Point): Ground {
    const { w, h, on } = this, fx = X / CELL - 0.5, fy = Y / CELL - 0.5, x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y;
    const cell = (i: number, j: number) => on[Math.max(0, Math.min(h - 1, j)) * w + Math.max(0, Math.min(w - 1, i))];
    const four: [number, number][] = [[cell(x, y), (1 - u) * (1 - v)], [cell(x + 1, y), u * (1 - v)], [cell(x, y + 1), (1 - u) * v], [cell(x + 1, y + 1), u * v]];
    let wet = 0; for (const [k, part] of four) if (k < WET.length) wet += part;
    let best = 0, most = -1;
    for (const [k] of four) { if ((k < WET.length) !== wet >= 0.5) continue; let sum = 0; for (const [q, part] of four) if (q === k) sum += part; if (sum > most) { most = sum; best = k; } }
    return LETTERS[best] as Ground;
  }
}
