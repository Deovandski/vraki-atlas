// A town cut into a mountain, seen from the front: one great cone, and a level step for every tier, like a terraced field.
import type { Point } from '../model.ts';
import { Mask, dice, type Canvas } from './canvas.ts';
import { DUNES, STONE } from './seasons.ts';

export interface Tier { floor: Mask; top: Point[]; rim: Point[] }
/** Draws the mountain and its tiers. Each tier is the layout's outline of it; `foot` is how far down the mountain goes. */
export function terraces(c: Canvas, tiers: Point[][], word: string): { floors: Mask; walls: Mask } { return c.dyed(STONE, () => cone(c, tiers, word)); }
function cone(c: Canvas, tiers: Point[][], word: string): { floors: Mask; walls: Mask } {
  const { w: W, h: H } = c, roll = dice(`${word} mountain`), full = new Mask(W, H, new Uint8Array(W * H).fill(1)), floors = new Mask(W, H), walls = new Mask(W, H);
  const box = tiers.map((p) => ({ l: Math.min(...p.map((q) => q[0])), r: Math.max(...p.map((q) => q[0])), t: Math.min(...p.map((q) => q[1])), b: Math.max(...p.map((q) => q[1])) })).sort((a, b) => a.t - b.t);
  const high = box[0], low = box[box.length - 1], top = Math.max(12, high.t - (high.r - high.l) * 0.36), mid = (high.l + high.r) / 2;
  // The desert it stands in, and the dunes behind it.
  c.dyed(DUNES, () => { c.fill(full, 'f0c97c'); c.speckle(full, ['f6d794', 'e6bb6a'], 0.03, [4, 16], roll); });
  for (let n = 0; n < 5; n++) { const a = roll() * 7, y0 = 30 + n * 34; c.dyed(DUNES, () => c.speckle(full.where((x, y) => Math.abs(y - y0 - 12 * Math.sin(x / 90 + a)) < 5), ['e2b566', 'd9a858'], 0.12, [6, 20], roll)); }
  // Its outline: a little wider than each tier where the tier is, and spreading at the foot.
  const marks: [number, number, number][] = [[top, mid, mid], ...box.map((b): [number, number, number] => [b.t + 4, b.l - 7, b.r + 7]), [H + 10, low.l - (H - low.t) * 0.62, low.r + (H - low.t) * 0.62]];
  const side = (y: number, k: 1 | 2) => { let i = 0; while (i < marks.length - 2 && marks[i + 1][0] < y) i++; const [a, b] = [marks[i], marks[i + 1]], t = Math.max(0, (y - a[0]) / (b[0] - a[0])); return a[k] + (b[k] - a[k]) * t; };
  const hill = full.where((x, y) => y >= top && x > side(y, 1) + 2 * Math.sin(y / 5) && x < side(y, 2) + 2 * Math.sin(y / 4 + 2));
  const lit = (x: number, y: number) => (x - side(y, 1)) / Math.max(1, side(y, 2) - side(y, 1));
  // Rock in long ribs that spread towards the foot.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hill.at(x, y)) { const u = lit(x, y), k = Math.sin(u * 61 + Math.sin(u * 17) * 3) + 0.5 * Math.sin(u * 147) + (0.45 - u) * 1.3; c.dot(x, y, k > 1 ? 'c49a62' : k > 0.2 ? 'b0864f' : k > -0.7 ? '9a7343' : '7d5a36'); }
  // Snow, from the top down to the highest tier's street.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (hill.at(x, y) && y < high.t + 26 + 7 * Math.sin(x / 9) + 4 * Math.sin(x / 3.7)) { const k = Math.sin(lit(x, y) * 40) + (0.5 - lit(x, y)) * 2; c.dot(x, y, k > 0.1 ? 'ffffff' : k > -0.8 ? 'dfe8f2' : 'b8c8da'); }
  tiers.forEach((p) => {
    const f = new Mask(W, H).area(p), n = box.findIndex((b) => b.t === Math.min(...p.map((q) => q[1]))), cold = n === 0;
    // The step is cut straight into the rock: a high wall behind it, and a sheer drop in front.
    const cut = (up: number, down: number) => { const m = new Mask(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (f.at(x, y)) { if (!f.at(x, y - 1)) for (let j = 1; j <= up; j++) m.set(x, y - j); if (!f.at(x, y + 1)) for (let j = 1; j <= down; j++) m.set(x, y + j); } return m.and(hill).not(f); };
    const back = cut(20, 0), drop = cut(0, 17);
    c.fill(back, cold ? '8f9cb4' : '8a6238'); c.fill(back.where((x) => x % 7 < 2), cold ? '7d8ca4' : '75522e'); c.fill(back.where((x, y) => !back.at(x, y - 2)), cold ? 'ffffff' : 'd2a86c');
    c.fill(drop, '6b4a2c'); c.fill(drop.where((x) => (x * 5) % 11 < 3), '7d5a36'); c.fill(drop.where((x, y) => !drop.at(x, y + 2)), '4e3420');
    c.fill(f, cold ? 'cfd8e4' : 'b9806a'); // the map's red stones, and snow on the highest
    for (let y = 0; y < H; y += 4) for (let x = (y >> 2) % 2 ? 0 : 3; x < W; x += 6) if (f.at(x, y) && f.at(x + 4, y + 2)) c.box(x, y, x + 4, y + 2, cold ? (roll() < 0.5 ? 'e2ecf4' : 'dbe4ee') : roll() < 0.5 ? 'c99078' : 'ad7460');
    for (let i = 0; i < f.on.length; i++) if (f.on[i]) floors.on[i] = 1; else if (back.on[i] || drop.on[i]) walls.on[i] = 1;
  });
  return { floors, walls: hill.not(floors) };
}

/** The inside of a mountain, cut open from above: solid rock, a wall wherever it meets the floor, and its front with the doors. */
export function cavern(c: Canvas, rock: Mask, front: number, roll: () => number): void {
  const { w: W } = c, wall = rock.where((x, y) => { for (let j = 1; j <= 11; j++) if (y + j < front && !rock.at(x, y + j)) return true; return false; });
  c.fill(rock, '5a4030'); c.speckle(rock, ['503829', '644837', '4a3325'], 0.05, [3, 9], roll); c.speckle(rock, ['75553f'], 0.008, [1, 3], roll);
  c.fill(rock.not(rock.shrink(3)), '6e4f3a');
  c.fill(wall, 'b8875a'); c.fill(wall.where((x, y) => (x * 7 + (y >> 2) * 3) % 13 < 3), 'a5764c'); c.fill(wall.where((x) => x % 9 === 0), '8f6440'); c.fill(wall.where((x, y) => !wall.at(x, y - 1)), 'e0b884'); c.fill(wall.where((x, y) => !rock.at(x, y + 1)), '6b4a30');
  // Its front: a sheer face of sandstone over the desert, open where the roads go in.
  const face = rock.where((_x, y) => y >= front - 20); c.fill(face, 'd9a866'); c.fill(face.where((x, y) => (x * 5 + (y >> 3)) % 17 < 5), 'c8965a'); c.fill(face.where((x, y) => (x + (y >> 1)) % 23 < 2), 'a87846'); c.fill(face.where((_x, y) => y < front - 18), 'f0cc90'); c.fill(face.where((_x, y) => y >= front - 2), '8f6440');
  for (let x = 1; x < W - 1; x++) for (let y = front - 20; y < front; y++) if (face.at(x, y) && (!face.at(x - 1, y) || !face.at(x + 1, y))) { c.dot(x, y, '733e39'); }
}
