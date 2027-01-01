// What a brush does to the heights of the map (relief.ts), without a screen: one stroke works on a mask, so that going over
// a spot twice in one stroke doesn't count twice, and a second stroke does.
import type { HeightChanges } from './elevation.ts';
import type { Item, Point } from './model.ts';
import type { Heights } from './relief.ts';

export type Tool = 'raise' | 'lower' | 'level' | 'smooth' | 'back';
export interface Brush {
  tool: Tool;
  /** From its middle to its edge, in units of the map. */
  reach: number;
  /** Raise and lower: how many metres in the middle. Level: the height to come to. */
  metres: number;
}
/** What a spot of the grid is, for a brush: the ground, the floor of the sea or of a lake, and the top of a cliff or not. A
 *  stroke stays on what it began on. */
export function groundOf(h: Heights, i: number): string {
  const w = h.waterAt(i),
    { step } = h.file;
  return (
    (w === 's' || (w >= '1' && w <= '9') ? w : 'land') + h.onTop((i % h.wide) * step, Math.floor(i / h.wide) * step)
  );
}
/** Land stays above the sea, the sea floor below it, and the floor of a lake below its water. */
export function within(h: Heights, i: number, metres: number): number {
  const w = h.waterAt(i),
    v = Math.round(metres);
  if (w === 's') return Math.max(-12000, Math.min(-1, v));
  if (w >= '1' && w <= '9') return Math.max(-12000, Math.min(h.file.waters[Number(w) - 1].level - 1, v));
  return Math.max(1, Math.min(12000, v));
}
/** The grid's spot nearest to a spot of the map. */
export function nearest(h: Heights, [x, y]: Point): number {
  const { step } = h.file;
  return (
    Math.max(0, Math.min(h.high - 1, Math.round(y / step))) * h.wide +
    Math.max(0, Math.min(h.wide - 1, Math.round(x / step)))
  );
}
export const fieldOf = (h: Heights, i: number): string =>
  `${(i % h.wide) * h.file.step}-${Math.floor(i / h.wide) * h.file.step}`;

export class Stroke {
  private h: Heights;
  private brush: Brush;
  private usual: (i: number) => number;
  private on: string;
  /** How strongly each spot was brushed, 0 to 1, and how high it was before. */
  private much = new Map<number, number>();
  private was = new Map<number, number>();
  private last: Point | null = null;

  /** `usual` is the height a spot has without anybody's change. */
  constructor(h: Heights, brush: Brush, from: Point, usual: (i: number) => number) {
    this.h = h;
    this.brush = brush;
    this.usual = usual;
    this.on = groundOf(h, nearest(h, from));
  }
  /** Brushes on to there, and changes the heights. Gives back the part of the map that is different, in units. */
  to(at: Point): [number, number, number, number] | null {
    const from = this.last ?? at,
      far = Math.sqrt((at[0] - from[0]) ** 2 + (at[1] - from[1]) ** 2),
      steps = Math.max(1, Math.ceil(far / Math.max(2, this.brush.reach / 4)));
    this.last = at;
    const touched = new Set<number>();
    for (let n = 1; n <= steps; n++)
      this.dab([from[0] + ((at[0] - from[0]) * n) / steps, from[1] + ((at[1] - from[1]) * n) / steps], touched);
    if (!touched.size) return null;
    const { wide, ground } = this.h,
      { step } = this.h.file;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    // all of them first, because smoothing looks at the neighbours as they were before the stroke
    const next = [...touched].map((i): [number, number] => [i, this.next(i)]);
    for (const [i, v] of next) {
      ground[i] = v;
      const [x, y] = [(i % wide) * step, Math.floor(i / wide) * step];
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
    return [x0 - step, y0 - step, x1 + step, y1 + step];
  }
  private dab([x, y]: Point, touched: Set<number>): void {
    const { h, brush } = this,
      { step } = h.file,
      // a small brush still gets the spot it is on
      reach = Math.max(brush.reach, step * 0.75);
    for (let j = Math.max(0, Math.ceil((y - reach) / step)); j <= Math.min(h.high - 1, (y + reach) / step); j++)
      for (let i = Math.max(0, Math.ceil((x - reach) / step)); i <= Math.min(h.wide - 1, (x + reach) / step); i++) {
        const o = j * h.wide + i,
          d = Math.sqrt((i * step - x) ** 2 + (j * step - y) ** 2) / reach;
        if (d >= 1 || groundOf(h, o) !== this.on) continue;
        const f = 1 - d,
          much = Math.min(1, f * f * (3 - 2 * f) * 1.25);
        if (much <= (this.much.get(o) ?? 0)) continue;
        this.much.set(o, much);
        if (!this.was.has(o)) this.was.set(o, h.ground[o]);
        touched.add(o);
      }
  }
  private next(i: number): number {
    const { h, brush } = this,
      much = this.much.get(i)!,
      was = this.was.get(i)!;
    if (brush.tool === 'back') return much > 0.4 ? this.usual(i) : was;
    let to = brush.metres;
    if (brush.tool === 'raise') to = was + brush.metres;
    if (brush.tool === 'lower') to = was - brush.metres;
    if (brush.tool === 'smooth') to = this.around(i);
    return within(h, i, was + (to - was) * much);
  }
  /** The average of what is around a spot, as it was before this stroke. */
  private around(i: number): number {
    const { h } = this,
      x = i % h.wide,
      y = Math.floor(i / h.wide);
    let sum = 0,
      n = 0;
    for (let b = Math.max(0, y - 2); b <= Math.min(h.high - 1, y + 2); b++)
      for (let a = Math.max(0, x - 2); a <= Math.min(h.wide - 1, x + 2); a++) {
        const o = b * h.wide + a;
        if (groundOf(h, o) !== this.on) continue;
        sum += this.was.get(o) ?? h.ground[o];
        n++;
      }
    return sum / n;
  }
  /** Puts everything back as it was. */
  undo(): void {
    for (const [i, v] of this.was) this.h.ground[i] = v;
  }
  /** The heights that were changed, written into the item that holds them all. */
  done(item: Item): HeightChanges {
    const out = { ...item } as HeightChanges;
    for (const [i, was] of this.was) {
      const now = this.h.ground[i],
        field = fieldOf(this.h, i);
      if (now === was && !(this.brush.tool === 'back' && field in out)) continue;
      if (now === this.usual(i)) delete out[field];
      else out[field] = now;
    }
    return out;
  }
}
