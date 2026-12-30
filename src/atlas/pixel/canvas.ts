// A small picture made of flat colours, and masks over it. No screen code, no libraries and no Math.random, so the same
// layout gives the same pixels everywhere: in Node (tools/views.ts) and in the editor (src/scripts/atlas/pixel.ts).
import daylight from '../../../daylight/daylight.json' with { type: 'json' };
import type { Point } from '../model.ts';

/** The one colour every window has, and nothing else: whoever shows the picture lights them at night by it. */
export const WINDOW = '41587a';
/** The light of a Fost stone, white as in the World Lore: every lamp has it. Fire is only where a torch, a hearth or a camp burns. */
export const FOST = daylight.lamps.colour.slice(1);
/** The light of a torch, for the towns that light their streets with fire (`torches` in daylight/daylight.json). */
export const FLAME = 'fee761';
export const hex = (c: string): number => parseInt(c, 16);
/** Random numbers that are the same every time for the same word (mulberry32 over an FNV hash). */
export function dice(word: string): () => number {
  let a = 2166136261;
  for (const c of word) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Which pixels a thing covers. */
export class Mask {
  readonly on: Uint8Array;
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number, on?: Uint8Array) { this.w = w; this.h = h; this.on = on ?? new Uint8Array(w * h); }
  at(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.on[(y | 0) * this.w + (x | 0)] === 1; }
  set(x: number, y: number): void { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.on[(y | 0) * this.w + (x | 0)] = 1; }
  // Plain loops: a view combines hundreds of these.
  or(o: Mask): Mask { const m = new Mask(this.w, this.h), a = this.on, b = o.on, r = m.on; for (let i = 0; i < r.length; i++) r[i] = a[i] | b[i]; return m; }
  and(o: Mask): Mask { const m = new Mask(this.w, this.h), a = this.on, b = o.on, r = m.on; for (let i = 0; i < r.length; i++) r[i] = a[i] & b[i]; return m; }
  not(o: Mask): Mask { const m = new Mask(this.w, this.h), a = this.on, b = o.on, r = m.on; for (let i = 0; i < r.length; i++) r[i] = a[i] & (b[i] ^ 1); return m; }
  where(f: (x: number, y: number) => boolean): Mask { const { w, h, on } = this, m = new Mask(w, h); for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (on[i] === 1 && f(x, y)) m.on[i] = 1; return m; }
  /** Steps to the nearest pixel that is (or, with `inside`, isn't) in the mask. */
  far(inside = false): Uint16Array {
    const { w, h, on } = this, d = new Uint16Array(w * h), want = inside ? 0 : 1;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { let v = on[i] === want ? 0 : 9999; if (x && d[i - 1] + 1 < v) v = d[i - 1] + 1; if (y && d[i - w] + 1 < v) v = d[i - w] + 1; d[i] = v; }
    for (let y = h - 1, i = w * h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, i--) { let v = d[i]; if (x < w - 1 && d[i + 1] + 1 < v) v = d[i + 1] + 1; if (y < h - 1 && d[i + w] + 1 < v) v = d[i + w] + 1; d[i] = v; }
    return d;
  }
  grow(n: number): Mask { const d = this.far(), m = new Mask(this.w, this.h); for (let i = 0; i < d.length; i++) if (d[i] <= n) m.on[i] = 1; return m; }
  shrink(n: number): Mask { const d = this.far(true), m = new Mask(this.w, this.h); for (let i = 0; i < d.length; i++) if (d[i] > n) m.on[i] = 1; return m; }
  area(points: Point[]): this {
    const ys = points.map((p) => p[1]);
    for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(this.h - 1, Math.ceil(Math.max(...ys))); y++) {
      const cuts: number[] = [];
      points.forEach((a, i) => { const b = points[(i + 1) % points.length]; if ((a[1] > y) !== (b[1] > y)) cuts.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])); });
      cuts.sort((p, q) => p - q);
      for (let i = 0; i + 1 < cuts.length; i += 2) for (let x = Math.max(0, Math.ceil(cuts[i])); x <= Math.min(this.w - 1, Math.floor(cuts[i + 1])); x++) this.on[y * this.w + x] = 1;
    }
    return this;
  }
  /** A line this many pixels wide, with round corners. */
  line(points: Point[], width: number): this {
    walk(points, 0.5, (x, y) => this.dot(x, y, width / 2));
    return this;
  }
  dot(x: number, y: number, rx: number, ry = rx): this {
    for (let Y = Math.floor(y - ry); Y <= Math.ceil(y + ry); Y++) for (let X = Math.floor(x - rx); X <= Math.ceil(x + rx); X++) if (((X - x) / rx) ** 2 + ((Y - y) / ry) ** 2 < 1) this.set(X, Y);
    return this;
  }
}

/** Steps along a line, `step` pixels at a time. */
export function walk(points: Point[], step: number, f: (x: number, y: number, ux: number, uy: number) => void): void {
  let left = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, ay] = points[i], [bx, by] = points[i + 1], len = Math.hypot(bx - ax, by - ay);
    if (len === 0) continue;
    const ux = (bx - ax) / len, uy = (by - ay) / len;
    let t = left;
    for (; t <= len; t += step) f(ax + ux * t, ay + uy * t, ux, uy);
    left = t - len;
  }
}

/** The pictures of a canvas that is painted for the whole year, in this order. `snow` is winter with snow on everything. */
export const YEAR = ['summer', 'spring', 'fall', 'winter', 'snow'] as const;
export type Time = (typeof YEAR)[number];
const SNOW = YEAR.indexOf('snow');
/** What becomes of a colour over the year: one for each of YEAR. */
export type Dye = (colour: string) => readonly string[];

export class Canvas {
  readonly px: Uint32Array;
  readonly w: number;
  readonly h: number;
  /** One picture for each of YEAR, or only the summer's. Whatever is painted goes on all of them at once, so that a whole year costs hardly more than a day. */
  readonly layers: readonly Uint32Array[];
  /** Which tree or house each pixel belongs to, 0 for the ground: trees turn one at a time. Only when the whole year is painted. */
  readonly things: Uint16Array | null;
  /** Where hardly any snow lies, and it never gets cold. */
  dry: (x: number, y: number) => boolean = () => false;
  /** What a place makes of a colour's year. Endlessfog's has no winter. */
  mild: ((year: readonly string[]) => readonly string[]) | null = null;
  private on: readonly number[];
  private dye: Dye | null = null;
  private inks = new Map<string, readonly number[]>();
  private readonly known = new Map<Dye | null, Map<string, readonly number[]>>();
  /** The same for the picture with snow only, because a bare tree covers less than one with leaves. */
  private readonly under: Uint16Array | null;
  private thing = 0;
  private count = 0;
  private box4 = [0, 0, 0, 0];
  constructor(w: number, h: number, year = false) {
    this.w = w; this.h = h; this.layers = (year ? YEAR : ['summer']).map(() => new Uint32Array(w * h)); this.px = this.layers[0]; this.on = this.layers.map((_, n) => n);
    this.things = year ? new Uint16Array(w * h) : null; this.under = year ? new Uint16Array(w * h) : null; this.known.set(null, this.inks);
  }
  private ink(c: string): readonly number[] {
    let out = this.inks.get(c);
    if (!out) { const year = this.dye && this.layers.length > 1 ? this.dye(c) : null; out = year ? (this.mild ? this.mild(year) : year).map(hex) : this.layers.map(() => hex(c)); this.inks.set(c, out); }
    return out;
  }
  private set(i: number, ink: readonly number[]): void {
    for (const n of this.on) this.layers[n][i] = ink[n];
    if (this.things && this.thing) { this.things[i] = this.thing; if (this.on[this.on.length - 1] !== SNOW) return; this.under![i] = this.thing; const x = i % this.w, y = (i / this.w) | 0, b = this.box4; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
  }
  /** Whatever `draw` paints has its colours over the year from `dye`. Without a year to paint, or with no dye, it's only drawn. */
  dyed<T>(dye: Dye | undefined, draw: () => T): T {
    if (!dye || this.layers.length < 2) return draw();
    const was = this.dye, inks = this.inks;
    this.dye = dye; let known = this.known.get(dye); if (!known) this.known.set(dye, (known = new Map())); this.inks = known;
    const out = draw(); this.dye = was; this.inks = inks; return out;
  }
  /** Paints only these times of the year. */
  only(times: readonly Time[], draw: () => void): void { const was = this.on; this.on = was.filter((n) => times.includes(YEAR[n])); if (this.on.length) draw(); this.on = was; }
  /** Draws one thing that stands at (x, y), and lets snow lie on it: on the highest pixels of every column, but never on a window. */
  stand(x: number, y: number, draw: () => void): void {
    if (!this.under) { draw(); return; }
    const b = (this.box4 = [this.w, this.h, -1, -1]), id = (this.thing = this.count = (this.count % 65535) + 1), snow = this.layers[SNOW], window = hex(WINDOW), thin = this.dry(x, y), mine = (i: number) => this.under![i] === id;
    draw(); this.thing = 0;
    if (this.mild || y > this.h) return; // what flies has none
    for (let X = b[0]; X <= b[2]; X++) for (let Y = b[1]; Y <= Math.min(b[3], y - 2); Y++) {
      const i = Y * this.w + X; if (!mine(i) || (Y > 0 && mine(i - this.w)) || (thin && (X + Y) % 3)) continue;
      for (let j = 0; j < (thin ? 1 : 2) && mine(i + j * this.w); j++) if (snow[i + j * this.w] !== window) snow[i + j * this.w] = j ? 0xdbe5ef : 0xffffff;
    }
  }
  /** Changes what is there already, picture by picture. */
  blend(x: number, y: number, f: (was: number) => number): void { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; const i = y * this.w + x; for (const n of this.on) this.layers[n][i] = f(this.layers[n][i]); }
  dot(x: number, y: number, c: string): void { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.set(y * this.w + x, this.ink(c)); }
  dots(at: Point[], c: string): void { for (const [x, y] of at) this.dot(x, y, c); }
  /** A filled box, both corners included. */
  box(x0: number, y0: number, x1: number, y1: number, c: string): void { const ink = this.ink(c); for (let y = Math.round(y0); y <= y1; y++) for (let x = Math.round(x0); x <= x1; x++) if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.set(y * this.w + x, ink); }
  row(x0: number, x1: number, y: number, c: string): void { this.box(x0, y, x1, y, c); }
  col(x: number, y0: number, y1: number, c: string): void { this.box(x, y0, x, y1, c); }
  /** A filled round shape; `top` keeps only its upper half. */
  round(x: number, y: number, rx: number, ry: number, c: string, top = false): void {
    for (let Y = -ry; Y <= (top ? 0 : ry); Y++) { const r = Math.round(rx * Math.sqrt(Math.max(0, 1 - (Y / (ry + 0.4)) ** 2))); this.row(x - r, x + r, y + Y, c); }
  }
  ring(x: number, y: number, r: number, c: string): void { for (let i = 0; i < 48; i++) this.dot(Math.round(x + r * Math.cos((i * Math.PI) / 24)), Math.round(y + r * Math.sin((i * Math.PI) / 24)), c); }
  line(points: Point[], c: string): void { walk(points, 0.5, (x, y) => this.dot(Math.round(x), Math.round(y), c)); }
  fill(m: Mask, c: string): void { const ink = this.ink(c); for (let i = 0; i < this.px.length; i++) if (m.on[i]) this.set(i, ink); }
  /** Short dashes of other colours over a mask: grass, waves, cobbles. */
  speckle(m: Mask, colours: string[], share: number, long: [number, number], roll: () => number): void {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (!m.on[y * this.w + x] || roll() >= share) continue;
      const c = colours[(roll() * colours.length) | 0], n = long[0] + ((roll() * (long[1] - long[0] + 1)) | 0);
      if (m.at(x + n, y)) this.row(x, x + n, y, c);
    }
  }
  /** The ground under a thing, a third darker. */
  shade(x: number, y: number): void {
    const d = (v: number, n: number) => Math.min(255, Math.round((((v >> n) & 255) * 0.68) / 4) * 4);
    this.blend(x, y, (v) => (d(v, 16) << 16) | (d(v, 8) << 8) | d(v, 0));
  }
}
