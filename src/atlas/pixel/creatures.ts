// The animals, traders and people that move over the map, drawn in code as sheets of frames beside each other, all facing
// right. A colour of 0 is see-through. `npm run life` writes them to life/pixel/, and a picture made by hand can take the
// place of any of them (life/README.md). They are drawn after the illustrations of the World Lore. No screen code.
import type { Point } from '../model.ts';
import { Canvas, Mask, hex } from './canvas.ts';

export interface Sheet { id: string; w: number; h: number; frames: number; px: Uint32Array }
const INK = '17131f';

/** Draws in units of its own, `by` pixels each, so a small sprite comes from the same shapes as the large one. */
class Pen {
  readonly to: Canvas;
  private by: number;
  constructor(w: number, h: number, by: number) { this.to = new Canvas(w, h); this.by = by; }
  private at = ([x, y]: Point): Point => [x * this.by, y * this.by];
  area(points: Point[], c: string): void { this.to.fill(new Mask(this.to.w, this.to.h).area(points.map(this.at)), c); }
  line(points: Point[], width: number, c: string): void { this.to.fill(new Mask(this.to.w, this.to.h).line(points.map(this.at), Math.max(1.1, width * this.by)), c); }
  oval(x: number, y: number, rx: number, ry: number, c: string): void { this.to.fill(new Mask(this.to.w, this.to.h).dot(x * this.by, y * this.by, Math.max(0.8, rx * this.by), Math.max(0.8, ry * this.by)), c); }
  dot(x: number, y: number, c: string): void { this.to.dot(Math.round(x * this.by), Math.round(y * this.by), c); }
  /** A dark line around everything drawn so far. */
  outline(): void {
    const { px, w, h } = this.to, was = px.slice(), on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && was[y * w + x] !== 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!was[y * w + x] && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) px[y * w + x] = hex(INK);
  }
}
/** How high the wings are in each frame: 1 all the way up, -1 down. The way down is quicker than the way up. */
const FLAP = [1, 0.45, -0.35, -0.8, -0.3, 0.4];

/** World Lore › Beasts, Flinga: teal and violet, a hooked black beak, red feathers swept back from the head, wings of skin and a spiked tail. */
function flinga(p: Pen, frame: number): void {
  const u = FLAP[frame % FLAP.length], y = 36 - u * 2;
  const wing = (dx: number, dy: number, skin: string, rib: string, arm: string) => {
    const root: Point = [47 + dx, y - 2 + dy], back: Point = [31 + dx, y + 1 + dy], bend: Point = [45 + dx - 2 * Math.abs(u), y + dy - 17 * u - 3], tip: Point = [12 + dx + 9 * Math.abs(u), y + dy - 33 * u + 2];
    const mid = (a: Point, b: Point, t: number, sag: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * Math.sign(u || 1)];
    p.area([root, bend, tip, mid(tip, back, 0.25, 4), mid(tip, back, 0.42, -1), mid(tip, back, 0.62, 4), mid(tip, back, 0.8, 0), back], skin);
    p.line([bend, mid(tip, back, 0.42, -1)], 1, rib); p.line([bend, mid(tip, back, 0.8, 0)], 1, rib);
    p.line([root, bend, tip], 2.2, arm);
  };
  wing(5, -2, '2c2350', '3d3169', '1c4350');
  p.line([[34, y + 1], [22, y + 5 - u], [10, y + 4 + u * 2], [5, y + 1 + u * 3]], 2.4, '1f5560'); // the tail
  for (const [x, dy] of [[27, 1], [21, 2.4], [15, 2.2]] as const) p.area([[x, y + dy], [x + 3, y + dy + 1], [x, y + dy - 3]], '2f7f86');
  p.area([[6, y + 1 + u * 3], [3, y - 2 + u * 3], [0, y + 1 + u * 3], [3, y + 4 + u * 3]], 'd8342c');
  p.area([[30, y - 1], [42, y - 6], [52, y - 5], [56, y - 1], [50, y + 5], [38, y + 5]], '1f6470'); // the body
  p.area([[37, y + 4], [52, y + 1], [49, y + 5], [40, y + 6]], '6c4a94');
  p.line([[37, y + 5], [31, y + 8]], 1.4, '39264f'); // legs, folded back
  p.line([[51, y - 2], [57, y - 8]], 6, '27808a'); // neck and head
  p.oval(59, y - 9, 4.6, 3.8, '2f8f98');
  for (const [x, dy] of [[45, -17], [44, -13], [47, -9]] as const) p.line([[58, y - 12], [x, y + dy]], 1.8, dy === -13 ? 'f05a3c' : 'd8342c');
  p.area([[61, y - 13], [70, y - 9], [72, y - 4], [69, y - 6], [61, y - 6]], '14121a'); // the beak
  p.line([[63, y - 10], [69, y - 8]], 0.9, '4a4656');
  p.oval(60, y - 10, 1.1, 1.1, 'ffd84d');
  wing(0, 0, '47388a', '6450b4', '27808a');
}
/** World Lore › Fauna, Winga: a blue parrot with a yellow belly and a white face. It carries the mail in a black pouch on its back. */
function winga(p: Pen, frame: number, guard = false): void {
  const u = FLAP[frame % FLAP.length], y = 21 - u * 1.5;
  const wing = (dx: number, dy: number, top: string, mid: string, end: string) => {
    const root: Point = [25 + dx, y - 3 + dy], back: Point = [15 + dx, y + dy];
    const flat = 1 - Math.abs(u), out = 7 + 11 * flat, lead = u > 0 ? 17 : 23, trail = u > 0 ? 13 : 12; // held flat, a wing is swept back
    const row = (from: number, to: number, c: string) => p.area([[root[0] - 1 - from * out, root[1] - lead * u * from - from * flat * 3], [root[0] - 1 - to * out, root[1] - lead * u * to - to * flat * 3], [back[0] - out * 0.7 * to - 1, back[1] - trail * u * to + 2], [back[0] - out * 0.7 * from, back[1] - trail * u * from + 2]], c);
    row(0.66, 1.12, end); row(0.33, 0.7, mid); row(0, 0.38, top);
  };
  wing(4, -1.5, '9c2a26', 'b98a25', '1d4c94');
  p.area([[15, y], [2, y + 5], [0, y + 8], [5, y + 8], [17, y + 4]], '1f5fb4'); // the tail
  p.line([[14, y + 4], [3, y + 7]], 1.2, 'd8342c');
  p.area([[13, y], [20, y - 5], [28, y - 5], [31, y - 1], [26, y + 5], [17, y + 5]], '2f7fd8');
  p.area([[17, y + 4], [30, y], [26, y + 5], [19, y + 6]], 'f2c62e');
  p.oval(31, y - 6, 4.6, 4.4, '2f7fd8');
  p.oval(33, y - 5.4, 2.4, 2.4, 'f4f1ea');
  p.area([[34, y - 8], [39, y - 6], [39.5, y - 2], [37, y - 3.6], [34, y - 3.4]], '1a1820');
  p.dot(32.6, y - 6.4, INK);
  if (guard) { // an armoured guard of Forway in the saddle, with a bow
    p.line([[27, y - 8], [29, y - 3]], 1.6, '2a2630');
    p.line([[20, y - 4], [23, y - 2], [25, y + 1]], 2, '8a8f9c');
    p.line([[21, y - 6], [21.6, y - 11]], 5, 'e6e8ee');
    p.oval(22, y - 14, 2.7, 2.7, 'f6f7fa'); p.line([[22.6, y - 14], [24.6, y - 14]], 1, '39415a');
    p.line([[26, y - 16], [28, y - 12], [26, y - 7]], 1.1, '8a5a2c');
  } else { // the small pouch on its back, and Forway's round emblem in front, on the same strap
    p.line([[23, y - 5], [28, y - 2], [27, y + 4]], 1.2, '23202b');
    p.area([[15, y - 3], [17, y - 10], [24, y - 11], [24, y - 4]], '23202b'); p.line([[16.4, y - 7], [24, y - 8]], 0.9, '4b465a'); p.dot(20.4, y - 6.6, 'ffd84d');
    p.oval(28.6, y + 0.4, 2.3, 2.3, '23202b'); p.dot(28, y - 0.4, 'd98236'); p.dot(29, y - 0.4, 'd8342c'); p.dot(28, y + 0.6, '2f9a3c'); p.dot(29, y + 0.6, '2f7fd8');
  }
  wing(0, 0, 'd8342c', 'f2c62e', '2f7fd8');
}
/** An Egua, by the drawing in World Lore › Fauna: a shaggy dappled pony with an orange mane. Its feet are on `y`, its chest at `x`. */
function egua(p: Pen, x: number, y: number, frame: number): void {
  const swing = [[3, -3], [1, -1], [-3, 3], [-1, 1]][frame % 4], leg = (at: number, by: number, c: string) => { p.line([[at, y - 8], [at + by * 0.5, y - 4], [at + by, y]], 2.2, c); };
  leg(x - 13, swing[1], '3b2d26'); leg(x - 2, swing[0], '3b2d26');
  p.line([[x - 15, y - 13], [x - 18, y - 9], [x - 18, y - 5]], 2.2, 'c46a26');
  p.area([[x - 16, y - 13], [x - 11, y - 15], [x - 2, y - 14], [x + 1, y - 10], [x - 3, y - 6], [x - 13, y - 6], [x - 16, y - 9]], '8b7463');
  for (const [dx, dy] of [[-13, -11], [-10, -8], [-6, -9], [-3, -11]] as const) p.dot(x + dx, y + dy, 'b3a08e');
  leg(x - 11, swing[0], '5a4538'); leg(x, swing[1], '5a4538');
  p.line([[x - 1, y - 12], [x + 4, y - 18]], 5, '8b7463');
  p.line([[x + 4, y - 18], [x + 9, y - 15]], 4, '9b8372');
  p.dot(x + 5.4, y - 18.4, INK); p.line([[x + 3, y - 21], [x + 4, y - 23]], 1.2, '6f5b4c');
  p.line([[x + 3, y - 20], [x - 1, y - 17], [x - 4, y - 13]], 2.4, 'd98236');
}
function somebody(p: Pen, x: number, y: number, coat: string, dark: string, hat: string): void {
  p.line([[x, y], [x + 0.6, y - 6]], 5, coat); p.line([[x - 1.6, y], [x - 1, y - 6]], 1.4, dark);
  p.oval(x + 1, y - 9.4, 2.7, 2.7, 'e0ac7e');
  p.area([[x - 3, y - 10.4], [x + 6, y - 10.4], [x + 3, y - 12], [x + 2.4, y - 14], [x - 1, y - 14], [x - 1.4, y - 12]], hat);
}
/** An Egua before a covered wagon, with the trader on its bench. */
function wagon(p: Pen, frame: number): void {
  const y = 31, spin = (frame * Math.PI) / 8;
  p.line([[31, y - 7], [42, y - 9]], 1.3, '5a3d24');
  somebody(p, 32, y - 11, '3d6f8f', '2c5570', '6b4a2a');
  p.area([[4, y - 11], [30, y - 11], [28, y - 5], [6, y - 5]], '8a5a2c'); p.line([[5, y - 8], [29, y - 8]], 0.9, '6d4420');
  p.area([[4, y - 11], [5, y - 21], [9, y - 25], [22, y - 25], [27, y - 21], [28, y - 11]], 'efe3c6');
  p.area([[4, y - 11], [5, y - 21], [9, y - 25], [12, y - 25], [9, y - 18], [9, y - 11]], 'd2c09a');
  for (const x of [15, 21]) p.line([[x, y - 24.5], [x + 1, y - 12]], 0.9, 'd2c09a');
  for (const x of [10, 24]) {
    p.oval(x, y - 4, 4.6, 4.6, '4a311b'); p.oval(x, y - 4, 3, 3, 'b98a52');
    for (const a of [spin, spin + Math.PI / 2]) p.line([[x - Math.cos(a) * 3, y - 4 - Math.sin(a) * 3], [x + Math.cos(a) * 3, y - 4 + Math.sin(a) * 3]], 0.9, '4a311b');
  }
  egua(p, 53, y, frame);
}
/** A trader's boat: one sail, and crates on the deck. */
function boat(p: Pen, frame: number): void {
  const y = 34 + [0, 0, 1, 1][frame % 4], full = [0, 1, 1.6, 1][frame % 4];
  p.line([[21, y - 5], [21, y - 31]], 1.6, '5a3d24');
  p.area([[22, y - 30], [31 + full, y - 22], [34 + full, y - 13], [22, y - 9]], 'f3ead2'); p.area([[22, y - 17], [33 + full, y - 16], [34 + full, y - 13], [22, y - 12]], 'd8342c');
  p.area([[20, y - 28], [11 - full, y - 10], [20, y - 9]], 'd8c9a4');
  p.area([[21, y - 34], [21, y - 31], [15 - full, y - 32]], 'f2c62e');
  p.area([[9, y - 10], [15, y - 10], [15, y - 5], [9, y - 5]], 'b98a52'); p.line([[9, y - 7.6], [15, y - 7.6]], 0.9, '8a5a2c');
  somebody(p, 33, y - 5, '3d6f8f', '2c5570', '6b4a2a');
  p.area([[3, y - 6], [42, y - 7], [37, y + 1], [9, y + 1]], '8a5a2c'); p.line([[4, y - 5], [41, y - 6]], 1.3, 'b98a52'); p.line([[8, y - 1.6], [38, y - 2]], 0.9, '6d4420');
}
/** Somebody in the street, seen from as far as the houses are: 4 pixels wide and 7 high, walking. */
const COATS = ['b8443c', '3d6f8f', '4f8a4a', 'c9973a', '7a559b', 'e8e0cf'], HAIR = ['2a1d16', '6b4423', 'c08a3e', '1d1d26', '8e8e96', '7c3422'], SKIN = ['e0ac7e', '9a6440', 'f0c8a0', '6e4630', 'c98d5c', 'e0ac7e'];
function walker(to: Canvas, x: number, who: number, frame: number): void {
  const coat = COATS[who], legs = '2e2a38';
  to.row(x + 1, x + 2, 1, HAIR[who]); to.dot(x + 1, 2, HAIR[who]); to.dot(x + 2, 2, SKIN[who]);
  to.box(x + 1, 3, x + 2, 5, coat); to.dot(x + (frame % 2 ? 3 : 0), 4, coat);
  if (frame % 2) { to.dot(x + 1, 6, legs); to.dot(x + 2, 6, legs); } else { to.dot(x, 6, legs); to.dot(x + 3, 6, legs); }
}

const sheet = (id: string, w: number, h: number, frames: number, by: number, draw: (p: Pen, frame: number) => void): Sheet => {
  const px = new Uint32Array(w * frames * h);
  for (let f = 0; f < frames; f++) {
    const pen = new Pen(w, h, by);
    draw(pen, f);
    pen.outline();
    for (let y = 0; y < h; y++) px.set(pen.to.px.subarray(y * w, (y + 1) * w), y * w * frames + f * w);
  }
  return { id, w, h, frames, px };
};
/** Every sheet. The -small ones are for when the map is farther away. */
export function creatures(): Sheet[] {
  const people = new Canvas(4 * COATS.length * 2, 7);
  COATS.forEach((_, i) => { walker(people, i * 8, i, 0); walker(people, i * 8 + 4, i, 1); });
  return [
    sheet('flinga', 74, 70, 6, 1, flinga), sheet('flinga-small', 30, 28, 6, 0.4, flinga),
    sheet('winga', 41, 42, 6, 1, winga), sheet('winga-small', 19, 19, 6, 0.45, winga),
    sheet('guard', 41, 42, 6, 1, (p, f) => winga(p, f, true)), sheet('guard-small', 25, 26, 6, 0.6, (p, f) => winga(p, f, true)),
    sheet('wagon', 64, 33, 4, 1, wagon), sheet('wagon-small', 27, 14, 4, 0.42, wagon),
    sheet('boat', 45, 37, 4, 1, boat), sheet('boat-small', 19, 16, 4, 0.42, boat),
    { id: 'people', w: 4, h: 7, frames: COATS.length * 2, px: people.px },
  ];
}
