// The default heights and depths of the whole world map (elevation/README.md), worked out from elevation/elevation.json, the
// ground on the map (drafts/scenery.json), the zones and the shade of the painted sea (elevation/sea-shade.json). No screen
// code, no dice and no dates. Only + − × ÷ and square roots, so that every computer writes the same file.
import { inside } from './districts.ts';
import type { Point } from './model.ts';

export interface ElevationRules {
  format: number;
  step: number;
  zones: { id: string; height?: number; river?: number; relief: number; rugged?: number }[];
  plateaus: { id: string; name: string; zones: string[]; pieces?: Piece[] }[];
  ridges: Ridge[];
  waters: { id: string; zone: string; level: number; deepest: number }[];
  seas: { id: string; deepest: number }[];
  trenches: { id: string; line: [number, number, number][]; reach: number }[];
  /** Ground that lies higher than the rest of its zone. */
  lifts: { id: string; at: Point; height: number; reach: number }[];
  /** Ground that a town needs at one height: all of it near the spot, and less and less farther out. */
  spots: { id: string; at: Point; height: number; reach: number }[];
  /** The exact tops of the mountains, because the grid can miss one. */
  peaks: { id: string; at: Point; height: number }[];
  /** Towns whose own height isn't that of the ground at their pin. */
  places: { id: string; height: number }[];
  /** What was read as land and is sea. */
  specks: { id: string; at: Point; reach: number }[];
}
export interface Ridge {
  id: string;
  /** The crest. */
  line: [number, number, number][];
  reach?: number;
  paint?: string;
  rim?: number;
  /** A range with painted snow: the height where the snow begins, and how deep the ravines in its slopes are. */
  snow?: number;
  spurs?: number;
}
/** Ground beyond the border of a plateau's zones that stands on top of its cliff all the same. */
export interface Piece {
  id: string;
  /** Where the cliff runs instead: from one corner of the zones' border to another. */
  line: Point[];
  /** Metres: the dry ground, and the bed of a river. */
  height: number;
  river: number;
}
export interface ZoneShape {
  id: string;
  kind: string;
  shapes: Point[][];
}

/** The sums are done this fine, in units of the map. */
const FINE = 5;
const W = 4000 / FINE + 1,
  H = 2000 / FINE + 1,
  N = W * H;
/** One unit of the map in km. */
const KM = 1.5;

const ease = (f: number): number => (f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f));
const mix = (a: number, b: number, f: number): number => a + (b - a) * f;

/** How far every spot is from the nearest one that is on, in units of the map (Felzenszwalb and Huttenlocher's exact way). */
function far(on: (i: number) => boolean): Float64Array {
  const BIG = 1e9,
    d = new Float64Array(N).map((_, i) => (on(i) ? 0 : BIG));
  const line = (n: number, get: (i: number) => number, put: (i: number, v: number) => void): void => {
    const f = new Float64Array(n),
      v = new Int32Array(n),
      z = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) f[i] = get(i);
    let k = 0;
    z[0] = -BIG;
    z[1] = BIG;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (s <= z[k] && k > 0) {
        k--;
        s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      }
      if (s > z[k]) k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = BIG;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      put(q, (q - v[k]) * (q - v[k]) + f[v[k]]);
    }
  };
  for (let x = 0; x < W; x++)
    line(
      H,
      (y) => d[y * W + x],
      (y, v) => (d[y * W + x] = v),
    );
  for (let y = 0; y < H; y++)
    line(
      W,
      (x) => d[y * W + x],
      (x, v) => (d[y * W + x] = v),
    );
  return d.map((v) => Math.min(1e6, Math.sqrt(v) * FINE));
}

/** How far (x, y) is from a line of spots with a height, the height at the nearest spot of it, how far along the line that
 *  spot is, and on which side of the line (x, y) lies. */
function along(x: number, y: number, pts: [number, number, number][]): [number, number, number, number] {
  let best = Infinity,
    high = 0,
    gone = 0,
    way = 0,
    hand = 1;
  for (let i = 0; i < Math.max(1, pts.length - 1); i++) {
    const a = pts[i],
      b = pts[Math.min(i + 1, pts.length - 1)],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      size = dx * dx + dy * dy,
      f = size ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / size)) : 0,
      p = x - a[0] - f * dx,
      q = y - a[1] - f * dy,
      d = Math.sqrt(p * p + q * q);
    if (d < best) {
      best = d;
      high = mix(a[2], b[2], f);
      way = gone + f * Math.sqrt(size);
      hand = dx * q - dy * p < 0 ? -1 : 1;
    }
    gone += Math.sqrt(size);
  }
  return [best, high, way, hand];
}

/** A number between -1 and 1 for a corner of a made-up net, always the same one. */
function corner(i: number, j: number, k: number): number {
  let h = Math.imul(i + 1013, 374761393) ^ Math.imul(j + 2027, 668265263) ^ Math.imul(k + 31, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h ^= h >>> 16;
  return ((h >>> 0) % 20001) / 10000 - 1;
}
/** Gentle hills and hollows, `size` units from one to the next. */
function swell(x: number, y: number, size: number, k: number): number {
  const u = x / size,
    v = y / size,
    i = Math.floor(u),
    j = Math.floor(v),
    a = ease(u - i),
    b = ease(v - j);
  return mix(mix(corner(i, j, k), corner(i + 1, j, k), a), mix(corner(i, j + 1, k), corner(i + 1, j + 1, k), a), b);
}

/** Smooth a field: every free spot settles between its own wish and its neighbours. `reach` is how far a wish carries.
 *  `side` keeps spots of different sides apart, such as the top and the foot of a cliff. */
function settle(
  wish: Float64Array,
  reach: number,
  fixed: (i: number) => number | undefined,
  skip: (i: number) => boolean,
  side: Uint8Array,
): Float64Array {
  const h = new Float64Array(wish),
    pin = new Uint8Array(N),
    pull = (FINE * FINE) / (reach * reach);
  for (let i = 0; i < N; i++) {
    const v = fixed(i);
    if (v !== undefined) {
      h[i] = v;
      pin[i] = 1;
    } else if (skip(i)) pin[i] = 2;
  }
  for (let round = 0; round < 260; round++)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (pin[i]) continue;
        let sum = wish[i] * pull,
          n = pull;
        if (x > 0 && pin[i - 1] !== 2 && side[i - 1] === side[i]) ((sum += h[i - 1]), n++);
        if (x < W - 1 && pin[i + 1] !== 2 && side[i + 1] === side[i]) ((sum += h[i + 1]), n++);
        if (y > 0 && pin[i - W] !== 2 && side[i - W] === side[i]) ((sum += h[i - W]), n++);
        if (y < H - 1 && pin[i + W] !== 2 && side[i + W] === side[i]) ((sum += h[i + W]), n++);
        h[i] = h[i] + 1.6 * (sum / n - h[i]);
      }
  return h;
}

/** How deep the sea is for a shade of the painted water, 0 (palest) to 1 (darkest), and the deepest its region gets. */
export function depthOf(shade: number, most: number): number {
  const steps: [number, number][] = [
    [0, 15],
    [0.12, 60],
    [0.3, 140],
    [0.45, 0.16 * most],
    [0.62, 0.45 * most],
    [0.82, 0.82 * most],
    [1, most],
  ];
  for (let i = 1; i < steps.length; i++)
    if (shade <= steps[i][0]) {
      const [a, b] = [steps[i - 1], steps[i]];
      return mix(a[1], b[1], (shade - a[0]) / (b[0] - a[0]));
    }
  return most;
}

/** The shade of the sea anywhere: what is written over the picture is filled in from around it, and the brush strokes are
 *  smoothed out. */
function spread(sea: { step: number; rows: string[] }): (x: number, y: number) => number {
  const rows = sea.rows.map((r) => r.match(/../g)!.map((v) => (v === '--' ? -1 : Number(v) / 99))),
    h = rows.length,
    w = rows[0].length,
    known = rows.flat().map((v) => v >= 0),
    v = rows.flat().map((v) => (v >= 0 ? v : 0.25));
  const around = (i: number): number => {
    const x = i % w,
      y = (i - x) / w,
      to = [x ? i - 1 : i, x < w - 1 ? i + 1 : i, y ? i - w : i, y < h - 1 ? i + w : i];
    return (v[to[0]] + v[to[1]] + v[to[2]] + v[to[3]]) / 4;
  };
  for (let round = 0; round < 400; round++) for (let i = 0; i < v.length; i++) if (!known[i]) v[i] = around(i);
  for (let round = 0; round < 3; round++) {
    const next = v.map((a, i) => (a + around(i)) / 2);
    next.forEach((a, i) => (v[i] = a));
  }
  return (x, y) => {
    const i = Math.min(w - 2, Math.floor(x / sea.step)),
      j = Math.min(h - 2, Math.floor(y / sea.step)),
      a = x / sea.step - i,
      b = y / sea.step - j,
      o = j * w + i;
    return Math.max(0, Math.min(1, mix(mix(v[o], v[o + 1], a), mix(v[o + w], v[o + w + 1], a), b)));
  };
}

export interface Made {
  step: number;
  /** Metres, a row for every step down the map: the ground, also under water. */
  ground: number[][];
  /** What is on top of it: `.` nothing, `s` the sea, `r` a river or a swamp, a number for a lake (its place in `waters`). */
  water: string[];
}
export function makeElevation(
  rules: ElevationRules,
  letterAt: (x: number, y: number) => string,
  zones: ZoneShape[],
  sea: { step: number; rows: string[] },
): Made {
  // which zone every spot is in
  const zoneAt = new Int16Array(N).fill(-1);
  zones.forEach((z, n) => {
    for (let y = 0; y < H; y++) {
      const Y = Math.min(1999.5, y * FINE + 0.01),
        cuts: number[] = [];
      for (const ring of z.shapes)
        ring.forEach((a, i) => {
          const b = ring[(i + 1) % ring.length];
          if (a[1] > Y !== b[1] > Y) cuts.push(a[0] + ((Y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
        });
      cuts.sort((a, b) => a - b);
      for (let c = 0; c + 1 < cuts.length; c += 2)
        for (let x = Math.max(0, Math.ceil(cuts[c] / FINE)); x * FINE <= cuts[c + 1] && x < W; x++)
          zoneAt[y * W + x] = n;
    }
  });
  const at = (i: number): [number, number] => [(i % W) * FINE, Math.floor(i / W) * FINE];
  const letter = new Array<string>(N);
  for (let i = 0; i < N; i++) {
    const [x, y] = at(i);
    letter[i] = rules.specks.some((s) => along(x, y, [[s.at[0], s.at[1], 0]])[0] < s.reach)
      ? 'w'
      : letterAt(Math.min(3999, x), Math.min(1999, y));
  }
  const kind = (i: number): string => zones[zoneAt[i]]?.kind ?? '',
    zone = (i: number): string => zones[zoneAt[i]]?.id ?? '';
  const rule = new Map(rules.zones.map((z) => [z.id, z])),
    seas = new Map(rules.seas.map((s) => [s.id, s]));
  const wet = (i: number): boolean => 'wb'.includes(letter[i]);
  // the sea: water in a salt zone, and water of no zone
  const salt = new Uint8Array(N);
  for (let i = 0; i < N; i++)
    salt[i] =
      (wet(i) || letter[i] === 'l') &&
      (kind(i) === 'salt' || (kind(i) !== 'fresh' && kind(i) !== 'swamp' && zoneAt[i] < 0))
        ? 1
        : 0;
  // lakes: water of a lake's zone that is wider than a stream
  const lakeAt = new Int8Array(N).fill(-1);
  const shore = far((i) => !wet(i));
  const core = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const n = rules.waters.findIndex((w) => w.zone === zone(i));
    if (n >= 0 && wet(i) && shore[i] >= 9) core[i] = 1;
  }
  const near = far((i) => core[i] === 1);
  for (let i = 0; i < N; i++) {
    const n = rules.waters.findIndex((w) => w.zone === zone(i));
    if (n >= 0 && wet(i) && near[i] <= 9) lakeAt[i] = n;
  }
  const side = new Uint8Array(N),
    pieceAt: (Piece | undefined)[] = new Array(N);
  rules.plateaus.forEach((p, n) => {
    for (let i = 0; i < N; i++) if (p.zones.includes(zone(i))) side[i] = n + 1;
    for (const { piece, ring } of cliffOf(p, zones).pieces)
      for (let i = 0; i < N; i++)
        if (!side[i] && inside(at(i), ring)) {
          side[i] = n + 1;
          pieceAt[i] = piece;
        }
  });

  const toSea = far((i) => salt[i] === 1);
  const wish = new Float64Array(N),
    relief = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const r = rule.get(zone(i));
    wish[i] = r?.river ? 1 + (toSea[i] * KM * r.river) / 100 : (r?.height ?? 40);
    relief[i] = r?.relief ?? 20;
    const [x, y] = at(i);
    for (const l of rules.lifts) {
      const [d] = along(x, y, [[l.at[0], l.at[1], 0]]);
      wish[i] = mix(wish[i], Math.max(wish[i], l.height), ease(1 - d / l.reach));
    }
  }
  /** What a piece of a plateau says about a spot of it. */
  const given = (i: number): number | undefined =>
    pieceAt[i] && ('wl'.includes(letter[i]) ? pieceAt[i].river : pieceAt[i].height);
  const river = (i: number): boolean => !!rule.get(zone(i))?.river && 'wl'.includes(letter[i]);
  const none = new Uint8Array(N);
  const soft = settle(
    relief,
    15,
    () => undefined,
    () => false,
    none,
  );
  const land = settle(
    wish,
    26,
    (i) =>
      salt[i] ? 0 : lakeAt[i] >= 0 ? rules.waters[lakeAt[i]].level : (given(i) ?? (river(i) ? wish[i] : undefined)),
    () => false,
    side,
  );
  // the hills: none at the water's edge, and as high as the zone says inland
  const toWater = far((i) => salt[i] === 1 || lakeAt[i] >= 0 || river(i));
  const ground = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const [x, y] = at(i),
      calm = ease(toWater[i] / 45),
      hills = swell(x, y, 90, 1) * 0.5 + swell(x, y, 42, 2) * 0.35 + swell(x, y, 22, 3) * 0.15;
    ground[i] = land[i] + hills * soft[i] * calm;
  }
  /** A range with painted snow. The snow is its highest part: it climbs from the snow line to the crest, and the slopes below
   *  climb to the snow line. They are steep and uneven: sharp spurs with ravines between them, others on each side. */
  const snowy = (r: Ridge): void => {
    // the slope begins a little before the painted rock
    const skirt = 32,
      within = far((i) => !r.paint!.includes(letter[i])),
      past = far((i) => r.paint!.includes(letter[i])),
      line = r.snow!,
      // 0 on a spur or a top, 1 in the middle of a ravine or a pass
      gap = (way: number, size: number, k: number): number => Math.min(1, 1.7 * Math.abs(swell(way, 0, size, k)));
    for (let i = 0; i < N; i++) {
      const [x, y] = at(i),
        [d, crest, way, hand] = along(x, y, r.line);
      if (d > r.reach! || side[i] || salt[i]) continue;
      if (letter[i] === 'i') {
        const top = Math.max(line + 200, crest),
          calm = rules.peaks.reduce((a, p) => Math.min(a, along(x, y, [[p.at[0], p.at[1], 0]])[0]), 1e6),
          pass = top - 0.35 * (top - line) * gap(way, 34, 21) * ease(calm / 30);
        ground[i] = Math.max(ground[i], line + (pass - line) * (bare[i] / (bare[i] + d)));
        continue;
      }
      // the slope goes up to the snow, or to the crest where that has none
      let best = ground[i];
      for (const [far, top] of [
        [toSnow[i], line],
        [d, Math.min(line, crest)],
      ]) {
        const foot = Math.max(0, skirt + within[i] - past[i]),
          q = foot / (foot + far || 1),
          p = q * (0.6 + 0.4 * q) * ease(toSea[i] / 20) * ease(toLake[i] / 50),
          cut = r.spurs! * 4 * p * (1 - p) * gap(way + 0.35 * d, 26, hand > 0 ? 22 : 23);
        best = Math.max(best, Math.min(line - 1, ground[i] + (top - ground[i]) * p - cut));
      }
      ground[i] = best;
    }
  };
  // the mountains: from the painted foot to the crest. A slope ends before the shore
  const toLake = far((i) => lakeAt[i] >= 0);
  const bare = far((i) => letter[i] !== 'i'),
    toSnow = far((i) => letter[i] === 'i');
  for (const r of rules.ridges) {
    if (r.snow) {
      snowy(r);
      continue;
    }
    const edge = r.paint ? far((i) => !r.paint!.includes(letter[i])) : null;
    for (let i = 0; i < N; i++) {
      const [x, y] = at(i),
        [straight, high] = along(x, y, r.line);
      if (straight > (r.reach ?? 130) || side[i]) continue;
      const q1 = swell(x, y, 30, 7),
        q2 = swell(x, y, 14, 8),
        // spurs and valleys: the foot of a mountain is never a straight line beside its crest
        d = r.rim ? straight : Math.max(0, straight + (16 * q1 + 8 * q2) * Math.min(1, straight / 25));
      let p = r.reach ? 1 - d / r.reach : 0;
      if (edge) {
        const q = edge[i] / (edge[i] + d || 1);
        p = r.reach ? (p + Math.min(1, q) * Math.min(1, 2 * p)) / 2 : q;
      }
      if (r.rim) p = d <= r.rim ? 1 : Math.max(0, 1 - (d - r.rim) / (r.reach! - r.rim));
      p *= ease(toSea[i] / 45) * (r.rim ? 1 : ease(toLake[i] / 50));
      if (p <= 0) continue;
      const steep = p * (0.62 + 0.38 * p) * (1 + 0.16 * (1 - p) * (q1 + 0.6 * q2));
      const h = ground[i] + (high - ground[i]) * steep;
      if (h > ground[i] && !salt[i]) ground[i] = h;
    }
  }
  for (const s of rules.spots)
    for (let i = 0; i < N; i++) {
      const [x, y] = at(i),
        [d] = along(x, y, [[s.at[0], s.at[1], 0]]);
      if (d < s.reach && !side[i] && letter[i] !== 'i')
        ground[i] = mix(ground[i], s.height, ease((1 - d / s.reach) * 1.5));
    }
  // the floors of the lakes and of the sea
  const most = settle(
    new Float64Array(N).map((_, i) => seas.get(zone(i))?.deepest ?? 3500),
    60,
    () => undefined,
    () => false,
    none,
  );
  const shadeAt = spread(sea);
  const toLand = far((i) => !salt[i]);
  const deepIn = rules.waters.map((_, n) => {
    const e = far((i) => lakeAt[i] !== n);
    return { e, top: e.reduce((a, b) => Math.max(a, b), 0) };
  });
  for (let i = 0; i < N; i++) {
    if (salt[i]) {
      const [x, y] = at(i);
      let deep = depthOf(shadeAt(x, y), most[i]);
      for (const t of rules.trenches) {
        const [d, v] = along(x, y, t.line);
        deep = Math.max(deep, v * ease(1 - d / t.reach) * ease(toLand[i] / 45));
      }
      const rough = 1 + 0.1 * (swell(x, y, 70, 11) + 0.5 * swell(x, y, 30, 12)) * ease((deep - 150) / 800);
      ground[i] = -Math.max(1, deep * rough * ease(0.25 + toLand[i] / 22));
    } else if (lakeAt[i] >= 0) {
      const w = rules.waters[lakeAt[i]],
        { e, top } = deepIn[lakeAt[i]];
      ground[i] = w.level - Math.max(1, w.deepest * ease(e[i] / (top * 0.85)));
    } else ground[i] = Math.max(1, ground[i]);
  }
  const out: number[][] = [],
    water: string[] = [];
  for (let y = 0; y <= 2000; y += rules.step) {
    const row: number[] = [];
    let w = '';
    for (let x = 0; x <= 4000; x += rules.step) {
      const i = (y / FINE) * W + x / FINE;
      row.push(Math.round(ground[i]));
      w += salt[i] ? 's' : lakeAt[i] >= 0 ? String(lakeAt[i] + 1) : river(i) ? 'r' : '.';
    }
    out.push(row);
    water.push(w);
  }
  return { step: rules.step, ground: out, water };
}

/** The outline around several zones: the stretches of their borders that only one of them has. */
export function outline(zones: ZoneShape[], ids: string[]): Point[][] {
  const edges: [Point, Point][] = [];
  for (const z of zones)
    if (ids.includes(z.id))
      for (const r of z.shapes) {
        const area = r.reduce(
            (sum, a, i) => sum + a[0] * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * a[1],
            0,
          ),
          ring = area < 0 ? [...r].reverse() : r;
        ring.forEach((a, i) => edges.push([a, ring[(i + 1) % ring.length]]));
      }
  const has = new Set(edges.map(([a, b]) => `${a.join()}|${b.join()}`)),
    next = new Map<string, Point>();
  for (const [a, b] of edges) if (!has.has(`${b.join()}|${a.join()}`)) next.set(a.join(), b);
  const out: Point[][] = [];
  while (next.size) {
    const run: Point[] = [];
    let k = [...next.keys()][0];
    while (next.has(k)) {
      const p = next.get(k)!;
      next.delete(k);
      run.push(p);
      k = p.join();
    }
    out.push(run);
  }
  return out;
}

/** The cliff of a plateau: the border of its zones, led along the line of each of its pieces. And the ring of every piece. */
export function cliffOf(
  plateau: ElevationRules['plateaus'][number],
  zones: ZoneShape[],
): { rings: Point[][]; pieces: { piece: Piece; ring: Point[] }[] } {
  const rings = outline(zones, plateau.zones),
    pieces: { piece: Piece; ring: Point[] }[] = [];
  for (const piece of plateau.pieces ?? []) {
    const [a, b] = [piece.line[0], piece.line.at(-1)!].map((p) => p.join()),
      n = rings.findIndex((r) => [a, b].every((k) => r.some((p) => p.join() === k)));
    if (n < 0)
      throw new Error(`${plateau.id}: the line of ${piece.id} has to begin and end on a corner of its border.`);
    const ring = rings[n],
      from = ring.findIndex((p) => p.join() === a),
      turned = [...ring.slice(from), ...ring.slice(0, from)],
      to = turned.findIndex((p) => p.join() === b),
      // the two ways from one end to the other: the shorter one is what the line takes the place of
      there = turned.slice(0, to + 1),
      back = [...turned.slice(to), turned[0]],
      [old, rest] = there.length < back.length ? [there, back] : [back.reverse(), there.reverse()],
      middle = piece.line.slice(1, -1);
    rings[n] = [...rest.slice(0, -1), ...piece.line.slice(0, -1)];
    pieces.push({ piece, ring: [...old, ...middle.reverse()] });
  }
  return { rings, pieces };
}

/** What Deovandski changed in the editor, as one item: `"1200-1420": 310` is the ground on a spot of the grid, in metres, and
 *  `"gandew": 4000` the height of a town. */
export type HeightChanges = { id: string } & Record<string, number | string | undefined>;
/** The spot of the grid that a field is about, or null for a town. */
export function spotOf(field: string): Point | null {
  const m = /^(\d+)-(\d+)$/.exec(field);
  return m ? [Number(m[1]), Number(m[2])] : null;
}
