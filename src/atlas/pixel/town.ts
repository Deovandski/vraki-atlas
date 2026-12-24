// The small streets and houses of a town. A layout draws only the major roads (Deovandski, 2026-12-24: "all of them are the
// major roads. so it's actually much bigger city"), so the blocks between them are filled in here, packed like a city plan.
import type { Point } from '../model.ts';
import { Mask, dice, walk, type Canvas } from './canvas.ts';
import { WINDOW, type Roof } from './sprites.ts';

/** For every pixel, the nearest spot of the major roads: how far it is, and how far along the road. */
export function nearest(lines: Point[][], w: number, h: number): { far: Float32Array; along: Float32Array } {
  const from = new Int32Array(w * h).fill(-1), spots: [number, number, number][] = [], far = new Float32Array(w * h).fill(1e6), along = new Float32Array(w * h);
  let start = 0;
  for (const l of lines) { let n = 0; walk(l, 1, (x, y) => { n++; const X = Math.round(x), Y = Math.round(y); if (X < 0 || Y < 0 || X >= w || Y >= h) return; from[Y * w + X] = spots.length; far[Y * w + X] = 0; spots.push([X, Y, start + n]); }); start += n + 13; }
  const look = (i: number, x: number, y: number, j: number) => { const s = from[j]; if (s < 0) return; const d = Math.hypot(x - spots[s][0], y - spots[s][1]); if (d < far[i]) { far[i] = d; from[i] = s; } };
  for (let turn = 0; turn < 2; turn++) {
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) { const i = y * w + x; if (y) { look(i, x, y, i - w); if (x) look(i, x, y, i - w - 1); if (x < w - 1) look(i, x, y, i - w + 1); } if (x) look(i, x, y, i - 1); } for (let x = w - 2; x >= 0; x--) look(y * w + x, x, y, y * w + x + 1); }
    for (let y = h - 1; y >= 0; y--) { for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (y < h - 1) { look(i, x, y, i + w); if (x) look(i, x, y, i + w - 1); if (x < w - 1) look(i, x, y, i + w + 1); } if (x < w - 1) look(i, x, y, i + 1); } for (let x = 1; x < w; x++) look(y * w + x, x, y, y * w + x - 1); }
  }
  for (let i = 0; i < from.length; i++) if (from[i] >= 0) along[i] = spots[from[i]][2];
  return { far, along };
}

/** The side streets: some run beside the major roads, some away from them. */
export function lanes(built: Mask, { far, along }: { far: Float32Array; along: Float32Array }, deep: number, wide: number): Mask {
  return built.where((x, y) => { const i = y * built.w + x, d = far[i], row = Math.floor((d + deep / 2 - 4) / deep); return (d > 7 && (d - 5) % deep < 2) || (along[i] + row * 7) % wide < 2; });
}

/** One small house, three quarters from above: its foot is the bottom left corner. */
export function small(c: Canvas, x: number, y: number, w: number, tall: number, roof: Roof, wall: string, dark: string, turned: boolean): void {
  const r = x + w - 1, eave = y - tall + 1;
  c.box(x, eave, r, y, wall); c.col(r, eave, y, dark);
  if (turned) { // its gable to the street
    const mid = x + (w >> 1); c.box(x, eave - 4, r, eave - 1, roof[0]); c.col(mid, eave - 4, eave - 1, roof[2]); c.box(mid + 1, eave - 4, r, eave - 1, roof[1]); c.dot(mid, eave - 1, wall);
  } else { c.row(x, r, eave - 4, roof[2]); c.box(x, eave - 3, r, eave - 2, roof[0]); c.row(x, r, eave - 1, roof[1]); }
  c.dot(x + (w >> 1), y, '3f2832'); if (w > 5) c.dot(x + 1, y - 1, WINDOW); if (w > 6 || tall > 3) c.dot(r - 2, y - 1, WINDOW);
  if (tall > 3) for (let i = x + 1; i < r; i += 2) c.dot(i, y - 3, WINDOW);
  for (let i = x + 1; i <= r + 1; i++) c.shade(i, y + 1);
}

export interface Home { x: number; y: number; w: number; tall: number }
/** Houses in every free spot of the town, wall to wall; fuller and taller in the middle, with gardens at the edge. */
export function pack(free: Mask, edge: Uint16Array, full: number, word: string): { homes: Home[]; gardens: Point[] } {
  const roll = dice(`${word} houses`), used = new Uint8Array(free.on), homes: Home[] = [], gardens: Point[] = [], { w: W, h: H } = free;
  const fits = (x: number, y: number, w: number, h: number) => { for (let j = y - h + 1; j <= y; j++) for (let i = x; i < x + w; i++) if (i < 1 || j < 1 || i >= W - 1 || j >= H || !used[j * W + i]) return false; return true; };
  for (let y = 8; y < H; y++) for (let x = 1; x < W - 5; x++) {
    if (!used[y * W + x]) continue;
    const far = edge[y * W + x], centre = Math.min(1, far / 46), tall = centre > 0.55 && roll() < centre * 0.5 ? 5 : 3, want = 5 + ((roll() * 3.4) | 0);
    let w = want; while (w > 4 && !fits(x, y, w, tall + 2)) w--; // a roof may hide the foot of the house behind it
    if (!fits(x, y, w, tall + 2)) continue;
    const garden = roll() > full * (0.68 + 0.32 * Math.min(1, far / 16));
    if (garden) gardens.push([x + (w >> 1), y]); else homes.push({ x, y, w, tall });
    for (let j = y - tall - 1; j <= y; j++) for (let i = x; i < x + w; i++) used[j * W + i] = 0;
  }
  return { homes, gardens };
}
