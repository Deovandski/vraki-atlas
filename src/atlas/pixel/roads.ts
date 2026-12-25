// The way from a town to the edge of the picture: round the mountains and over the water where it's narrow, as a road goes.
import type { Point } from '../model.ts';

export type Cost = (x: number, y: number) => number;
const STEP = 4;

/** The cheapest way from any of `from` to the picture's border. `end` says how unwelcome each spot of the border is (Infinity: never). */
export function shortcut(from: Point[], w: number, h: number, cost: Cost, end: (at: Point) => number): Point[] | null {
  const W = Math.floor(w / STEP), H = Math.floor(h / STEP), best = new Float64Array(W * H).fill(Infinity), back = new Int32Array(W * H).fill(-1), price = new Float32Array(W * H), done = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) price[y * W + x] = cost(x * STEP + 2, y * STEP + 2);
  const heap: [number, number][] = [];
  const push = (v: number, i: number) => { let n = heap.length; heap.push([v, i]); while (n > 0) { const p = (n - 1) >> 1; if (heap[p][0] <= v) break; heap[n] = heap[p]; n = p; } heap[n] = [v, i]; };
  const pop = (): [number, number] => { const top = heap[0], last = heap.pop()!; if (heap.length) { let n = 0; for (;;) { let k = 2 * n + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= last[0]) break; heap[n] = heap[k]; n = k; } heap[n] = last; } return top; };
  for (const [x, y] of from) { const gx = Math.max(0, Math.min(W - 1, Math.floor(x / STEP))), gy = Math.max(0, Math.min(H - 1, Math.floor(y / STEP))), i = gy * W + gx; if (best[i] > 0) { best[i] = 0; push(0, i); } }
  let goal = -1, least = Infinity;
  while (heap.length) {
    const [v, i] = pop();
    if (done[i]) continue;
    if (v >= least) break;
    done[i] = 1;
    const x = i % W, y = (i / W) | 0;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) { const all = v + end([x * STEP + 2, y * STEP + 2]); if (all < least) { least = all; goal = i; } }
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const X = x + k, Y = y + j, n = Y * W + X;
      if ((!j && !k) || X < 0 || Y < 0 || X >= W || Y >= H || done[n]) continue;
      const to = v + (j && k ? 1.414 : 1) * (price[n] + price[i]) / 2;
      if (to < best[n]) { best[n] = to; back[n] = i; push(to, n); }
    }
  }
  if (goal < 0) return null;
  const way: Point[] = []; for (let i = goal; i >= 0; i = back[i]) way.push([(i % W) * STEP + 2, ((i / W) | 0) * STEP + 2]);
  return round(way.filter((_, n) => n % 5 === 0 || n === way.length - 1 || n < 2));
}
/** Rounds the corners off a line, keeping its two ends. */
function round(p: Point[]): Point[] {
  for (let turn = 0; turn < 2 && p.length > 2; turn++) p = [p[0], ...p.slice(0, -1).flatMap((a, i): Point[] => { const b = p[i + 1]; return [[a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]]; }), p[p.length - 1]];
  return p;
}
