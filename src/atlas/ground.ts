// How the mountains shape the wind (Deovandski, 2026-12-26: "I think for the winds you're not taking into account the mountains and how
// that affects the terrain"). From the mountains and cliffs of weather/weather.json (`land`) this works out weather/ground.json: how high
// the ground is every 50 units of the map, and how it bends a wind there. tools/weather.ts writes it; games only read it.
//
// The air near the ground takes the easy way. High ground lets less of it through, so it goes around, and hurries where there is a gap.
// What can't go around goes over the top, so far from a range nothing is left of it (`over` is how far). The calm behind a mountain
// depends on where the wind comes from that day, so weather.ts works that out itself.
//
// Only + − × ÷ and square roots, so that every computer writes the same file.
export interface Land {
  /** How much weaker the wind is right behind a mountain of 4 km or more (1 is still). */
  lee: number;
  /** On ground of `tall` km the wind is this much of the free air's; lower ground has its share of it. */
  top: number;
  tall: number;
  /** How far along a range the air goes around before it rather goes over, on the map. */
  over: number;
  /** Ground this many km high lets half of the air through. */
  half: number;
  /** Each point of a crest is [x, y, km]; `base` is how far the foot is from it. */
  mountains: { name: string; base: number; crest: [number, number, number][] }[];
  /** High flat ground; `base` is how wide its cliff is. */
  plateaus: { name: string; km: number; base: number; edge: [number, number][] }[];
}
export interface Ground {
  step: number;
  /** In tenths of a km, a row for every step down the map. */
  height: number[][];
  /** In hundredths, four for each spot: how much more of an east wind goes east, how much of it turns south, and the same for a south wind. */
  bend: number[][];
}

const ease = (f: number): number => (f <= 0 ? 0 : f >= 1 ? 1 : f * f * (3 - 2 * f));
type Pair = [number, number];
/** How far (x, y) is from a line, and how far along it the nearest spot is. */
const from = (x: number, y: number, a: ArrayLike<number>, b: ArrayLike<number>): Pair => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    size = dx * dx + dy * dy,
    f = size ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / size)) : 0,
    p = x - a[0] - f * dx,
    q = y - a[1] - f * dy;
  return [Math.sqrt(p * p + q * q), f];
};
/** How high the ground is, in km. */
export function heightAt(land: Land, x: number, y: number): number {
  let km = 0;
  for (const { base, crest } of land.mountains)
    for (let i = 0; i < Math.max(1, crest.length - 1); i++) {
      const a = crest[i],
        b = crest[Math.min(i + 1, crest.length - 1)],
        [far, f] = from(x, y, a, b);
      km = Math.max(km, (a[2] + (b[2] - a[2]) * f) * ease(1 - far / base));
    }
  for (const p of land.plateaus) {
    let near = Infinity,
      inside = false;
    p.edge.forEach((a, i) => {
      const b = p.edge[(i + 1) % p.edge.length];
      near = Math.min(near, from(x, y, a, b)[0]);
      if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) inside = !inside;
    });
    if (inside) km = Math.max(km, p.km * ease(near / p.base));
  }
  return km;
}

const CELL = 25, // the sums are done twice as fine as what is kept
  EDGE = 600, // and this far past the map, so that its border bends nothing
  STEP = 50;
export function makeGround(land: Land): Ground {
  const wide = (4000 + 2 * EDGE) / CELL + 1,
    high = (2000 + 2 * EDGE) / CELL + 1,
    open = new Float64Array(wide * high); // how much of the air gets through
  for (let j = 0; j < high; j++)
    for (let i = 0; i < wide; i++) {
      const h = heightAt(land, i * CELL - EDGE, j * CELL - EDGE) / land.half;
      open[j * wide + i] = 1 / (1 + h * h);
    }
  const between = (a: number, b: number): number => (2 * open[a] * open[b]) / (open[a] + open[b]),
    over = (CELL * CELL) / (land.over * land.over);
  // a wind of 1 to the east (or the south) everywhere, and the push `p` that keeps the air from piling up
  const solve = (e: number, s: number): Float64Array => {
    const p = new Float64Array(wide * high);
    for (let round = 0; round < 500; round++)
      for (let j = 1; j < high - 1; j++)
        for (let i = 1; i < wide - 1; i++) {
          const o = j * wide + i,
            r = between(o, o + 1),
            l = between(o, o - 1),
            d = between(o, o + wide),
            u = between(o, o - wide);
          const want =
            (r * p[o + 1] + l * p[o - 1] + d * p[o + wide] + u * p[o - wide] + (r - l) * e + (d - u) * s) /
            (r + l + d + u + over);
          p[o] = p[o] + 1.8 * (want - p[o]);
        }
    return p;
  };
  const east = solve(1, 0),
    south = solve(0, 1);
  const flow = (p: Float64Array, o: number, side: number, all: number): number =>
    (between(o, o + side) * (all + p[o + side] - p[o]) + between(o, o - side) * (all + p[o] - p[o - side])) / 2;
  const height: number[][] = [],
    bend: number[][] = [];
  for (let y = 0; y <= 2000; y += STEP) {
    const h: number[] = [],
      b: number[] = [];
    for (let x = 0; x <= 4000; x += STEP) {
      const o = ((y + EDGE) / CELL) * wide + (x + EDGE) / CELL,
        sum = [0, 0, 0, 0];
      let km = 0;
      for (let q = -1; q <= 1; q++)
        for (let r = -1; r <= 1; r++) {
          const n = o + q * wide + r,
            w = (q ? 1 : 2) * (r ? 1 : 2);
          km = km + w * heightAt(land, x + r * CELL, y + q * CELL);
          [flow(east, n, 1, 1) - 1, flow(east, n, wide, 0), flow(south, n, 1, 0), flow(south, n, wide, 1) - 1].forEach(
            (v, k) => (sum[k] = sum[k] + w * v),
          );
        }
      h.push(Math.round((km * 10) / 16));
      b.push(...sum.map((v) => Math.round((v * 100) / 16) + 0));
    }
    height.push(h);
    bend.push(b);
  }
  return { step: STEP, height, bend };
}
