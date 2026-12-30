// The parts of a model as triangles: metres, x east, y up, z south, and the front looks south. The same part always
// gives the same numbers, so models/made/ only changes when a shape does.
import type { Ball, Box, Part, Shape, Sheet, Tube, Turned, V2, V3 } from './model.ts';

/** Corners and the direction each one looks, three numbers apiece, and triangles that go round against the clock. */
export interface Mesh {
  at: number[];
  look: number[];
  tri: number[];
}
export const SIDES = 24;
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const empty = (): Mesh => ({ at: [], look: [], tri: [] });
const add = (m: Mesh, p: V3, n: V3): number => {
  m.at.push(...p);
  m.look.push(...n);
  return m.at.length / 3 - 1;
};
/** A flat side with corners of its own, so its edges stay sharp. The corners go against the clock. */
function flat(m: Mesh, corners: V3[], tris: [number, number, number][]): void {
  const [a, b, c] = tris[0],
    n = unit(cross(sub(corners[b], corners[a]), sub(corners[c], corners[a]))),
    from = m.at.length / 3;
  for (const p of corners) add(m, p, n);
  for (const t of tris) m.tri.push(...t.map((i) => i + from));
}
const quad = (m: Mesh, a: V3, b: V3, c: V3, d: V3): void =>
  flat(
    m,
    [a, b, c, d],
    [
      [0, 1, 2],
      [0, 2, 3],
    ],
  );

function box({ size: [w, h, d] }: Box): Mesh {
  const m = empty(),
    x = w / 2,
    z = d / 2;
  quad(m, [-x, 0, z], [x, 0, z], [x, h, z], [-x, h, z]);
  quad(m, [x, 0, -z], [-x, 0, -z], [-x, h, -z], [x, h, -z]);
  quad(m, [x, 0, z], [x, 0, -z], [x, h, -z], [x, h, z]);
  quad(m, [-x, 0, -z], [-x, 0, z], [-x, h, z], [-x, h, -z]);
  quad(m, [-x, h, z], [x, h, z], [x, h, -z], [-x, h, -z]);
  quad(m, [-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]);
  return m;
}
const circle = (i: number, n: number): V2 => {
  const a = (2 * Math.PI * (i % n)) / n;
  return [Math.sin(a), Math.cos(a)];
};
function ball({ size }: Ball, sides = SIDES): Mesh {
  const m = empty(),
    rows = sides / 2,
    half = size.map((s) => s / 2);
  for (let r = 0; r <= rows; r++)
    for (let i = 0; i <= sides; i++) {
      const [ring, up] = [Math.sin((Math.PI * r) / rows), Math.cos((Math.PI * r) / rows)],
        [s, c] = circle(i, sides),
        p: V3 = [s * ring, up, c * ring];
      add(m, p.map((v, k) => v * half[k]) as V3, unit(p.map((v, k) => v / half[k]) as V3));
    }
  grid(m, rows, sides, (r) => [r === 0, r === rows - 1]);
  return m;
}
/** Joins rows of `n` + 1 corners each, from the top one down. `ends` says where a row is a single point. */
function grid(m: Mesh, rows: number, n: number, ends: (r: number) => [boolean, boolean]): void {
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < n; i++) {
      const a = r * (n + 1) + i,
        b = a + n + 1,
        [top, foot] = ends(r);
      if (!foot) m.tri.push(a, b, b + 1);
      if (!top) m.tri.push(a, b + 1, a + 1);
    }
}
/** Each stretch of the outline has corners of its own: round the middle it is smooth, and from one stretch to the next it
 *  has an edge. Outside is on the right of the
 *  outline, as one goes along it: write the outside of a wall from its foot up. */
function turned({ profile, sides = SIDES }: Turned): Mesh {
  const m = empty();
  for (let k = 1; k < profile.length; k++) {
    const [r0, y0] = profile[k - 1],
      [r1, y1] = profile[k],
      [, n, up] = unit([0, y1 - y0, r0 - r1]),
      from = m.at.length / 3;
    for (const [r, y] of [
      [r0, y0],
      [r1, y1],
    ])
      for (let i = 0; i <= sides; i++) {
        const [s, c] = circle(i, sides);
        add(m, [s * r, y, c * r], [s * n, up, c * n]);
      }
    for (let i = 0; i < sides; i++) {
      const a = from + i,
        b = a + sides + 1;
      if (r0 > 0) m.tri.push(a, a + 1, b + 1);
      if (r1 > 0) m.tri.push(a, b + 1, b);
    }
  }
  return m;
}
const area = (p: V2[]): number =>
  p.reduce((n, [x, y], i) => {
    const [a, b] = p[(i + 1) % p.length];
    return n + x * b - a * y;
  }, 0) / 2;
/** Cuts an outline into triangles, one ear at a time. It goes against the clock. Null when it crosses itself. */
export function ears(outline: V2[]): [number, number, number][] | null {
  const left = outline.map((_, i) => i),
    out: [number, number, number][] = [],
    side = (a: V2, b: V2, c: V2): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  while (left.length > 2) {
    const at = left.findIndex((_, i) => {
      const [a, b, c] = [left.at(i - 1)!, left[i], left[(i + 1) % left.length]],
        [p, q, r] = [outline[a], outline[b], outline[c]];
      return (
        side(p, q, r) > 1e-9 &&
        left.every(
          (j) =>
            j === a ||
            j === b ||
            j === c ||
            !(side(p, q, outline[j]) >= 0 && side(q, r, outline[j]) >= 0 && side(r, p, outline[j]) >= 0),
        )
      );
    });
    if (at < 0) return null;
    out.push([left.at(at - 1)!, left[at], left[(at + 1) % left.length]]);
    left.splice(at, 1);
  }
  return out;
}
function sheet({ plane, outline, thick }: Sheet): Mesh {
  const m = empty(),
    round = area(outline) < 0 ? [...outline].reverse() : outline,
    cut = ears(round),
    put = ([a, b]: V2, t: number): V3 => (plane === 'front' ? [a, b, t] : plane === 'side' ? [-t, b, a] : [a, -t, b]);
  if (!cut) throw new Error('its outline crosses itself');
  // [x, y] with z towards the reader, [z, y] with -x, and [x, z] with -y: each is a right hand.
  const front = round.map((p) => put(p, thick / 2)),
    back = round.map((p) => put(p, -thick / 2));
  flat(m, front, cut);
  flat(
    m,
    back,
    cut.map(([a, b, c]) => [a, c, b]),
  );
  round.forEach((_, i) => {
    const j = (i + 1) % round.length;
    quad(m, back[i], back[j], front[j], front[i]);
  });
  return m;
}
type Five = Tube['path'][number];
/** The path with the bends in it: a smooth line through every point (Catmull and Rom's). */
export function bent({ path, curve = 1, closed = false }: Pick<Tube, 'path' | 'curve' | 'closed'>): Five[] {
  const n = path.length,
    get = (i: number): Five => (closed ? path[(i + n) % n] : path[Math.max(0, Math.min(n - 1, i))]),
    out: Five[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++)
    for (let k = 0; k < curve; k++) {
      const t = k / curve,
        [a, b, c, d] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
      out.push(
        b.map((_, j) => {
          const v =
            b[j] +
            (t / 2) *
              (c[j] - a[j] + t * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j] + t * (3 * (b[j] - c[j]) + d[j] - a[j])));
          return j > 2 ? Math.max(0.001, v) : v;
        }) as Five,
      );
    }
  if (!closed) out.push(path[n - 1]);
  return out;
}
function tube(part: Tube): Mesh {
  const { sides = SIDES / 2, closed = false } = part,
    m = empty(),
    path = bent(part),
    n = path.length,
    p = path.map(([x, y, z]): V3 => [x, y, z]),
    way = p.map((_, i) =>
      unit(
        sub(closed ? p[(i + 1) % n] : p[Math.min(n - 1, i + 1)], closed ? p[(i - 1 + n) % n] : p[Math.max(0, i - 1)]),
      ),
    );
  // Which way is wide: level where the path starts, or east where it starts upright, and from there never twisted.
  let wide = Math.abs(way[0][1]) > 0.999 ? ([1, 0, 0] as V3) : unit(cross([0, 1, 0], way[0]));
  const rings = path.map(([x, y, z, w, h], i) => {
    const off = dot(wide, way[i]);
    wide = unit(sub(wide, way[i].map((v) => v * off) as V3));
    const high = cross(way[i], wide);
    return Array.from({ length: sides + 1 }, (_, k): [V3, V3] => {
      const [s, c] = circle(k, sides),
        mix = (a: number, b: number): V3 => [0, 1, 2].map((j) => wide[j] * a + high[j] * b) as V3,
        from = mix((c * w) / 2, (s * h) / 2);
      return [[x + from[0], y + from[1], z + from[2]], unit(mix(c / w, s / h))];
    });
  });
  if (closed) rings.push(rings[0]);
  for (const ring of rings) for (const [at, look] of ring) add(m, at, look);
  for (let r = 0; r + 1 < rings.length; r++)
    for (let i = 0; i < sides; i++) {
      const a = r * (sides + 1) + i,
        b = a + sides + 1;
      m.tri.push(a, a + 1, b + 1, a, b + 1, b);
    }
  if (!closed) {
    const fan = Array.from({ length: sides - 2 }, (_, i): [number, number, number] => [0, i + 1, i + 2]);
    flat(
      m,
      rings
        .at(-1)!
        .slice(0, sides)
        .map(([at]) => at),
      fan,
    );
    flat(
      m,
      rings[0].slice(0, sides).map(([at]) => at),
      fan.map(([a, b, c]) => [a, c, b]),
    );
  }
  return m;
}

/** An outline without its small teeth, such as the points of a row of feathers: every corner that is left is farther than
 *  `off` from a straight way past it. */
export function smoother(outline: V2[], off: number): V2[] {
  const away = ([x, y]: V2, [ax, ay]: V2, [bx, by]: V2): number => {
      const long = Math.hypot(bx - ax, by - ay);
      return long ? Math.abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / long : Math.hypot(x - ax, y - ay);
    },
    line = (p: V2[]): V2[] => {
      const far = p.map((q) => away(q, p[0], p.at(-1)!)),
        most = Math.max(...far),
        k = far.indexOf(most);
      return most > off ? [...line(p.slice(0, k + 1)), ...line(p.slice(k)).slice(1)] : [p[0], p.at(-1)!];
    },
    // The corner farthest from the first one is always kept, so there are two ways round.
    gap = outline.map((q) => Math.hypot(q[0] - outline[0][0], q[1] - outline[0][1])),
    k = gap.indexOf(Math.max(...gap)),
    out = [...line(outline.slice(0, k + 1)), ...line([...outline.slice(k), outline[0]]).slice(1, -1)];
  return out.length > 2 && (ears(out) ?? ears([...out].reverse())) ? out : outline;
}
const TEETH = 12;
const wide = (o: V2[]): number =>
  Math.max(...[0, 1].map((k) => Math.max(...o.map((p) => p[k])) - Math.min(...o.map((p) => p[k]))));
/** The parts of the light model, for a thing that is seen from across a street: straight pieces instead of bends, fewer
 *  sides, rows of points as straight edges, and without what is `near`. */
export const light = ({ parts }: Pick<Shape, 'parts'>): Part[] =>
  parts
    .filter((p) => !p.near)
    .map((p) =>
      p.form === 'turned'
        ? { ...p, sides: Math.min(p.sides ?? SIDES, 12) }
        : p.form === 'tube'
          ? { ...p, curve: 1, sides: (p.sides ?? SIDES / 2) > 8 ? 6 : 3 }
          : p.form === 'sheet' && p.outline.length > TEETH
            ? { ...p, outline: smoother(p.outline, wide(p.outline) * 0.1) }
            : p,
    );
/** One part of a model where it stands, rounded to a tenth of a millimetre. A ball has as many sides as `round`. */
export function mesh(part: Part, round = SIDES): Mesh {
  const m =
      part.form === 'box'
        ? box(part)
        : part.form === 'ball'
          ? ball(part, round)
          : part.form === 'turned'
            ? turned(part)
            : part.form === 'sheet'
              ? sheet(part)
              : tube(part),
    [x, y, z] = part.at ?? [0, 0, 0],
    a = ((part.turn ?? 0) * Math.PI) / 180,
    [s, c] = [Math.sin(a), Math.cos(a)],
    fine = (v: number): number => Math.round(v * 1e4) / 1e4 || 0;
  const out: Mesh = { at: [], look: [], tri: m.tri };
  for (let i = 0; i < m.at.length; i += 3) {
    out.at.push(
      fine(x + m.at[i] * c - m.at[i + 2] * s),
      fine(y + m.at[i + 1]),
      fine(z + m.at[i] * s + m.at[i + 2] * c),
    );
    const n = unit([m.look[i] * c - m.look[i + 2] * s, m.look[i + 1], m.look[i] * s + m.look[i + 2] * c]);
    out.look.push(...n);
  }
  return out;
}
/** The two corners of the space it takes up. */
export function bounds(meshes: { at: number[] }[]): [V3, V3] {
  const lo: V3 = [Infinity, Infinity, Infinity],
    hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (const { at } of meshes)
    at.forEach((v, i) => {
      lo[i % 3] = Math.min(lo[i % 3], v);
      hi[i % 3] = Math.max(hi[i % 3], v);
    });
  return [lo, hi];
}
