// A picture of a model, for whoever looks at a pull request: from the front and a little above, with somebody of 1.7
// metres beside it and a line on the ground at every metre. Drawn dot by dot, so it needs no browser and no graphics card.
import { mesh, bounds } from './mesh.ts';
import type { Part, V3 } from './model.ts';

export interface Solid {
  colour: string;
  /** It gives light, so it is as bright from every side. */
  glows?: true;
  at: number[];
  tri: number[];
}
const SOMEBODY: Part[] = [
  {
    id: 'body',
    form: 'tube',
    paint: '',
    basis: 'proposed',
    source: '',
    path: [
      [0, 0, 0, 0.26, 0.2],
      [0, 0.85, 0, 0.36, 0.24],
      [0, 1.38, 0, 0.44, 0.24],
      [0, 1.44, 0, 0.12, 0.12],
    ],
  },
  { id: 'head', form: 'ball', paint: '', basis: 'proposed', source: '', at: [0, 1.57, 0], size: [0.2, 0.26, 0.22] },
];
const unit = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const SKY = 0xe8eef2,
  GROUND = 0xc9c6bd,
  LINE = 0xb5b1a6,
  FINE = 3;

/** One 0xrrggbb a dot. `turn` is how far the reader has walked round it, clockwise from its front. */
export function picture(solids: Solid[], w = 480, h = 360, turn = -32): Uint32Array {
  const [lo, hi] = bounds(solids),
    size = Math.max(...hi.map((v, i) => v - lo[i]), 1.7),
    who = SOMEBODY.map((p) =>
      mesh({ ...p, at: [hi[0] + 0.45 + (p.at?.[0] ?? 0), p.at?.[1] ?? 0, (lo[2] + hi[2]) / 2] }),
    ),
    all: Solid[] = [...solids, ...who.map((m) => ({ ...m, colour: '8a8f98' }))],
    [from, to] = bounds(all),
    middle = from.map((v, i) => (v + to[i]) / 2) as V3,
    a = (turn * Math.PI) / 180,
    // Where the reader is, seen from the middle, and what is right and up for them.
    back = unit([-Math.sin(a) * 0.9, 0.42, Math.cos(a) * 0.9]),
    right = unit(cross([0, 1, 0], back)),
    up = cross(back, right),
    far = size * 2.6,
    W = w * FINE,
    H = h * FINE,
    zoom = H * 1.55,
    sun = unit([0.35 + right[0], 1.5, 0.35 + right[2]]),
    px = new Uint32Array(W * H).fill(SKY),
    near = new Float64Array(W * H).fill(Infinity);
  // The ground, dot by dot.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const ray = [0, 1, 2].map(
          (k) => (right[k] * (x + 0.5 - W / 2)) / zoom - (up[k] * (y + 0.5 - H / 2)) / zoom - back[k],
        ) as V3,
        t = (middle[1] + back[1] * far) / -ray[1];
      if (ray[1] >= 0) continue;
      const g = [0, 2].map((k) => middle[k] + back[k] * far + ray[k] * t),
        line = g.some((v) => Math.abs(v - Math.round(v)) < 0.012 * (size / 4));
      px[y * W + x] = Math.hypot(g[0] - middle[0], g[1] - middle[2]) > size * 1.5 ? SKY : line ? LINE : GROUND;
      near[y * W + x] = t + 1e-4;
    }
  for (const { at, tri, colour, glows } of all) {
    const eye = Array.from({ length: at.length / 3 }, (_, i) => {
      const p = [0, 1, 2].map((k) => at[i * 3 + k] - middle[k]) as V3,
        depth = far - dot(p, back);
      return [W / 2 + (dot(p, right) / depth) * zoom, H / 2 - (dot(p, up) / depth) * zoom, depth] as V3;
    });
    for (let i = 0; i < tri.length; i += 3) {
      const [p, q, r] = [0, 1, 2].map((k) => at.slice(tri[i + k] * 3, tri[i + k] * 3 + 3) as V3),
        [A, B, C] = [0, 1, 2].map((k) => eye[tri[i + k]]),
        whole = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (whole >= 0) continue; // its back: a hole in a model shows as a hole here
      const n = unit(cross([q[0] - p[0], q[1] - p[1], q[2] - p[2]], [r[0] - p[0], r[1] - p[1], r[2] - p[2]])),
        lit = glows ? 1.05 : 0.62 + 0.42 * Math.max(0, dot(n, sun)),
        c = [0, 2, 4].reduce(
          (v, k) => v * 256 + Math.min(255, Math.round(parseInt(colour.slice(k, k + 2), 16) * lit)),
          0,
        );
      const [x0, x1] = [Math.min(A[0], B[0], C[0]), Math.max(A[0], B[0], C[0])],
        [y0, y1] = [Math.min(A[1], B[1], C[1]), Math.max(A[1], B[1], C[1])];
      for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, y1); y++)
        for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W - 1, x1); x++) {
          const [X, Y] = [x + 0.5, y + 0.5],
            b = ((X - A[0]) * (C[1] - A[1]) - (Y - A[1]) * (C[0] - A[0])) / whole,
            g = ((B[0] - A[0]) * (Y - A[1]) - (B[1] - A[1]) * (X - A[0])) / whole;
          if (b < 0 || g < 0 || b + g > 1) continue;
          const depth = 1 / ((1 - b - g) / A[2] + b / B[2] + g / C[2]);
          if (depth >= near[y * W + x]) continue;
          near[y * W + x] = depth;
          px[y * W + x] = c;
        }
    }
  }
  // Three dots by three make one, so the edges are soft.
  return Uint32Array.from({ length: w * h }, (_, i) => {
    let [r, g, b] = [0, 0, 0];
    for (let k = 0; k < FINE * FINE; k++) {
      const c = px[(Math.floor(i / w) * FINE + Math.floor(k / FINE)) * W + (i % w) * FINE + (k % FINE)];
      r += c >> 16;
      g += (c >> 8) & 255;
      b += c & 255;
    }
    return [r, g, b].reduce((v, s) => v * 256 + Math.round(s / (FINE * FINE)), 0);
  });
}
