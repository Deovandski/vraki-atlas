// Gates in a town's wall: one wherever a road goes through it.
import type { Point } from '../model.ts';
import { walk, type Canvas, type Mask } from './canvas.ts';

interface Piece { x: number; y: number; draw: (c: Canvas) => void }
export interface Gate { at: Point; stand: Piece[]; lamps: Point[] }

/** The gates of a wall that follows `line`, where `street` crosses it. */
export function gates(line: Point[], street: Mask, kind: string): Gate[] {
  const steps: { x: number; y: number; ux: number; uy: number; open: boolean }[] = [], out: Gate[] = [];
  walk(line, 1, (x, y, ux, uy) => steps.push({ x, y, ux, uy, open: street.at(Math.round(x), Math.round(y)) }));
  const runs: [number, number][] = [];
  steps.forEach((s, i) => { if (!s.open) return; const last = runs.at(-1); if (last && i - last[1] < 9) last[1] = i; else runs.push([i, i]); });
  // On a closed wall the last road may be the first one again.
  if (runs.length > 1 && Math.hypot(line[0][0] - line.at(-1)![0], line[0][1] - line.at(-1)![1]) < 1 && runs[0][0] + steps.length - runs.at(-1)![1] < 9) runs.pop();
  for (const [a, b] of runs) {
    if (b - a < 2) continue; // a corner of a street, not a road through
    const m = steps[(a + b) >> 1], flat = Math.abs(m.ux) >= Math.abs(m.uy), half = Math.min(9, Math.max(4, (b - a) / 2 + 2)), x = Math.round(m.x), y = Math.round(m.y);
    const wood = kind === 'palisade' || kind === 'wood-people-wall', [mid, light, dark, beam, roof] = wood ? ['9a5b42', 'e4a672', '5e4130', '733e39', 'b86f50'] : ['8b9bb4', 'dfe4ee', '5a6988', '3a4466', '0099db'];
    const ends: Point[] = flat ? [[x - half - 2, y + Math.round((-half * m.uy) / (m.ux || 1))], [x + half + 2, y + Math.round((half * m.uy) / (m.ux || 1))]] : [[x + Math.round((-half * m.ux) / (m.uy || 1)), y - half - 1], [x + Math.round((half * m.ux) / (m.uy || 1)), y + half + 2]];
    const post = ([X, Y]: Point): Piece => ({ x: X, y: Y, draw: (c) => { for (const i of [-1, 0, 1, 2, 3]) c.shade(X + i, Y + 1); c.box(X - 2, Y - 13, X + 2, Y, mid); c.col(X - 2, Y - 13, Y, light); c.col(X + 2, Y - 13, Y, dark); c.row(X - 3, X + 3, Y - 14, light); c.row(X - 3, X + 3, Y - 13, dark); c.row(X - 2, X + 2, Y - 15, beam); c.box(X, Y - 11, X, Y - 9, 'fee761'); } });
    const [p, q] = ends;
    const over: Piece = flat
      ? { x, y: Math.max(p[1], q[1]) + 0.5, draw: (c) => { const Y = Math.min(p[1], q[1]); c.box(p[0] + 2, Y - 14, q[0] - 2, Y - 11, beam); c.row(p[0] + 1, q[0] - 1, Y - 15, roof); c.row(p[0] + 1, q[0] - 1, Y - 16, light); c.box(x - 1, Y - 14, x + 1, Y - 12, 'fee761'); } }
      : { x: q[0], y: q[1] - 0.5, draw: (c) => { // seen from its side: a roof from post to post
          for (let Y = p[1] - 16; Y < q[1] - 14; Y++) { const X = Math.round(p[0] + ((q[0] - p[0]) * (Y - p[1] + 14)) / Math.max(1, q[1] - p[1])); c.row(X - 4, X + 4, Y, Y % 3 ? roof : beam); c.dot(X - 4, Y, light); c.row(X + 3, X + 4, Y, beam); if (Y === q[1] - 15) c.row(X - 4, X + 4, Y + 1, dark); }
          c.box(q[0] - 1, q[1] - 13, q[0] + 1, q[1] - 11, 'fee761');
        } };
    if (wood) { // the two halves of the gate, open to the outside
      const leaf = (X: number, Y: number, s: number): Piece => ({ x: X, y: Y + 0.2, draw: (c) => { for (let n = 0; n < 7; n++) c.col(X + s * n, Y - 9 + (n >> 2), Y + (n >> 2), n % 2 ? mid : light); c.row(Math.min(X, X + s * 6), Math.max(X, X + s * 6), Y - 6, dark); c.row(Math.min(X, X + s * 6), Math.max(X, X + s * 6), Y - 2, dark); } });
      const centre = line.reduce((n, l) => n + l[0], 0) / line.length;
      if (!flat) out.push({ at: [x, y], stand: [leaf(p[0] + (x > centre ? 3 : -3), p[1], x > centre ? 1 : -1), leaf(q[0] + (x > centre ? 3 : -3), q[1], x > centre ? 1 : -1)], lamps: [] });
    }
    out.push({ at: [x, y], stand: [post(p), post(q), over], lamps: ends.map(([X, Y]): Point => [X, Y - 10]) });
  }
  return out;
}
