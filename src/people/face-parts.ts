// The parts a face is put together from: heads, hair, clothes, hats and small things, 48 x 48 pixels, seen from the front.
// Everything is drawn here, pixel by pixel, in the way of The Lenders of Vraki's portraits of loan sharks
// (tools/shark_portraits.py there), so both look like one set. No picture is made by an image generator.
//
// A part has no colours of its own. Each pixel is an ink: a role ("skin", "hair", "main"…) or a fixed colour, with what is
// mixed into it. face.ts gives the roles their colours when it puts somebody together. So one drawing of a braid does for
// every hair colour, and any game can do the same from people/faces.vpfc.gz (people/README.md says how).

export const SIZE = 48;
type Spot = [number, number];
type Inside = (x: number, y: number) => boolean;
/** What a pixel is painted with: "skin", or "skin>2a1636*0.34" for skin with 34% of that colour mixed in. */
export type Ink = string;

const LINE = '1d1420', VIOLET = '2a1636', WARM = 'fff1cf', WHITE = 'fbf6ec', RED = 'e0574a', GOLD = 'e8bd4e', FUR = 'e6d3a3', FUR_MARK = 'a98f6a';
const mix = (c: Ink, to: string, t: number): Ink => `${c}>${to}*${Number(t.toFixed(3))}`;
/** Shadow, middle, light: shadows go to violet, light to warm. */
const ramp = (c: Ink): [Ink, Ink, Ink] => [mix(c, VIOLET, 0.34), c, mix(c, WARM, 0.3)];

class Part {
  readonly px = new Map<number, Ink>();
  dot(x: number, y: number, c: Ink): void { x = Math.trunc(x); y = Math.trunc(y); if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) this.px.set(y * SIZE + x, c); }
  at(x: number, y: number): Ink | undefined { return x >= 0 && y >= 0 && x < SIZE && y < SIZE ? this.px.get(y * SIZE + x) : undefined; }
  dots(spots: Spot[], c: Ink): void { for (const [x, y] of spots) this.dot(x, y, c); }
  /** The same on both sides of the face. Its middle lies between two pixels. */
  both(x: number, y: number, c: Ink): void { this.dot(23 - x, y, c); this.dot(24 + x, y, c); }
  /** Fills what's inside, lit from the upper left, with a dark line around it. */
  shape(inside: Inside, color: Ink, line = true, light: Spot = [-0.5, -0.8]): void {
    const spots: Spot[] = [], on = new Set<number>(), key = (x: number, y: number): number => (y + 10) * 100 + x + 10;
    for (let y = -4; y < SIZE + 6; y++) for (let x = -4; x < SIZE + 4; x++) if (inside(x + 0.5, y + 0.5)) { spots.push([x, y]); on.add(key(x, y)); }
    if (!spots.length) return;
    const xs = spots.map((s) => s[0]), ys = spots.map((s) => s[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const [dark, mid, lite] = ramp(color), edge = mix(color, LINE, 0.88);
    for (const [x, y] of spots) {
      const u = ((x - (x0 + x1) / 2) / Math.max(1, (x1 - x0) / 2)) * light[0] + ((y - (y0 + y1) / 2) / Math.max(1, (y1 - y0) / 2)) * light[1];
      this.dot(x, y, u > 0.52 ? lite : u < -0.42 ? dark : mid);
    }
    if (line) for (const [x, y] of spots) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!on.has(key(x + dx, y + dy))) this.dot(x + dx, y + dy, edge);
  }
}

const ellipse = (cx: number, cy: number, rx: number, ry: number): Inside => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const poly = (points: Spot[]): Inside => (x, y) => {
  let hit = false;
  points.forEach(([ax, ay], i) => { const [bx, by] = points[(i + 1) % points.length]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit; });
  return hit;
};
/** The right half of an outline, from top to bottom, and the same on the left. */
const mirrored = (points: Spot[]): Inside => poly([...points.map(([x, y]): Spot => [24 + x, y]), ...points.map(([x, y]): Spot => [24 - x, y]).reverse()]);

export type Build = 'thin' | 'plain' | 'round' | 'broad' | 'giant' | 'lean' | 'small' | 'child';
/** `drop` moves the face down, to make room for a tall hat. */
export interface Head { id: string; build: Build; woman: boolean; drop?: number }
//                                          rx    ry    jaw  neck shoulders middle
const BUILDS: Record<Build, [number, number, number, number, number, number]> = {
  thin: [8, 10.8, 0.5, 3.2, 15, 21], plain: [8.8, 10.3, 0.62, 3.8, 17, 21], round: [10.2, 9.8, 0.86, 4.8, 20, 21], broad: [9.8, 10.4, 0.84, 5.4, 21, 21],
  giant: [10, 11, 0.8, 6.4, 25, 19], lean: [9.2, 11.4, 0.66, 5.6, 23, 19], small: [8.6, 8.6, 0.66, 3.4, 14, 25],
  child: [8.8, 8.4, 0.84, 2.8, 11.5, 27],
};
const sexes = (builds: Build[]): Head[] => builds.flatMap((build) => [{ id: `${build}-m`, build, woman: false }, { id: `${build}-f`, build, woman: true }]);
/** Four builds of humans, two of Darfaries, one of Wozefaries, and one for every child. */
export const HEADS: Head[] = sexes(['thin', 'plain', 'round', 'broad', 'giant', 'lean', 'small', 'child']);
/** Heads that only somebody of the lore has, with the parts that are drawn for it. */
export const ONLY: (Head & { parts: RegExp })[] = [
  { id: 'kaiana', build: 'plain', woman: true, drop: 6, parts: /^(backdrop|hair-back\/curls|hair\/curls|body\/plain|ears\/human|head|eyes\/wide.*|nose\/small|mouth.*|age.*|hat\/witch)$/ },
  { id: 'hiromi', build: 'giant', woman: false, drop: 4, parts: /^(backdrop|hair\/mohawk|body\/vest|gear\/collar|veins|ears\/pointed|head|eyes\/plain.*|nose\/wide|mouth.*|teeth|age.*|extra\/mask)$/ },
  { id: 'posaqui', build: 'thin', woman: false, drop: 3, parts: /^(backdrop|hair\/short|body\/leather|gear\/pearl|ears\/human|head|eyes\/plain.*|nose\/small|mouth.*|age.*|hat\/feather)$/ },
  { id: 'stinger', build: 'plain', woman: false, drop: 5, parts: /^(backdrop|body\/plain|gear\/spikes|hat\/stinger)$/ },
];

/** Where everything is on a head. */
function measure(h: Head) {
  const [rx, ry, wide, thick, shoulder, middle] = BUILDS[h.build], big = h.build === 'giant' || h.build === 'lean', cy = middle + (h.drop ?? 0), jaw = wide - (h.woman ? 0.1 : 0);
  const top = cy - ry, chin = cy + ry, collar = chin + (big ? 1.5 : 2.6);
  return {
    ...h, rx, ry, cy, top, chin, jaw, shoulder: shoulder - (h.woman && big ? 2 : 0), collar, big, small: h.build === 'small', heavy: ['round', 'broad', 'giant'].includes(h.build),
    neck: thick - (h.woman ? (big ? 1.2 : 0.6) : 0), y0: Math.round(collar), gap: rx < 9.4 ? 3 : 4, eye: Math.round(cy + (h.build === 'small' ? 0.4 : 0)), nose: Math.round(cy + ry * 0.34), mouth: Math.round(cy + ry * 0.62), h: Math.round(top),
    skull: mirrored([[rx * 0.5, top], [rx * 0.86, top + 2.5], [rx, cy - 2], [rx * 0.98, cy + 2], [rx * (0.62 + jaw * 0.36), cy + ry * 0.62], [rx * jaw * 0.62, chin]]),
  };
}
type Face = ReturnType<typeof measure>;
type Drawing = (p: Part, f: Face) => void;

const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const backdrop: Drawing = (p) => {
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const step = Math.max(0, Math.min(4, Math.trunc((1 - Math.hypot(x - 24, y - 18) / 34) * 4 + BAYER[y % 4][x % 4] / 16)));
    p.dot(x, y, mix('ground', '16121c', 0.62 - (step * 0.37) / 4));
  }
};

// ---------------------------------------------------------------- hair
const deep = mix('hair', '1a1020', 0.18);
/** Hair over the skull: how far down at the temples, and how far down the middle. */
const cap = (f: Face, side: number, drop: number, part = 0): Inside => (x, y) => ((x - 24) / (f.rx + 1.4)) ** 2 + ((y - f.cy) / (f.ry + 1.8)) ** 2 <= 1 && y < f.top + drop + Math.abs(x - 24 + part) ** 1.6 * side;
/** Hair that hangs behind the head, down to `to`. `tips` is its other colour, for whoever has two. */
const hanging = (to: (f: Face) => number, more: number, at: number, end: number): Drawing => (p, f) => {
  const wide = f.rx + more, low = to(f), inside = mirrored([[wide * 0.6, f.top - 2], [wide, f.cy - 4], [wide + at, f.cy + 4], [wide - end, low]]);
  p.shape(inside, deep);
  for (let y = Math.round(f.cy + 3); y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (inside(x + 0.5, y + 0.5) && p.at(x, y) !== mix(deep, LINE, 0.88)) p.dot(x, y, mix('tips', '1a1020', 0.18));
};
const HAIR_BACK: Record<string, Drawing> = {
  long: hanging((f) => f.chin + 12, 2.6, 0.6, 0.8), bob: hanging((f) => f.chin + 1, 2.6, 1, 1.6), wild: hanging((f) => f.chin + 1, 4, 0.6, 1.6), braid: hanging((f) => f.chin, 2.6, 0.6, 1.6), shaggy: hanging((f) => f.chin - 1, 2.8, 0.8, 2.2),
  bun: (p, f) => p.shape(ellipse(24, f.top - 2.5, 5, 4.4), 'hair'),
  tail: (p, f) => { p.shape(poly([[24 + f.rx - 3, f.top], [24 + f.rx + 4, f.top - 3], [24 + f.rx + 6.5, f.cy], [24 + f.rx + 4.6, f.chin + 6], [24 + f.rx + 2.4, f.chin + 1], [24 + f.rx + 2, f.cy]]), deep); },
  curly: (p, f) => { for (const [dx, dy, r] of [[-f.rx - 0.5, -3, 4], [f.rx + 0.5, -3, 4], [-f.rx - 0.6, 2.5, 3.6], [f.rx + 0.6, 2.5, 3.6]]) p.shape(ellipse(24 + dx, f.cy + dy, r, r), mix('hair', '1a1020', 0.12)); },
  pigtails: (p, f) => { for (const s of [-1, 1]) { p.shape(poly([[24 + s * (f.rx - 1), f.cy - 3], [24 + s * (f.rx + 4), f.cy - 4], [24 + s * (f.rx + 6), f.cy + 3], [24 + s * (f.rx + 4.4), f.chin + 4], [24 + s * (f.rx + 1.6), f.cy + 6]]), deep); p.dots([[24 + s * Math.round(f.rx + 2) - (s < 0 ? 1 : 0), Math.round(f.cy) - 3], [24 + s * Math.round(f.rx + 2) - (s < 0 ? 1 : 0), Math.round(f.cy) - 2]], 'trim'); } },
  topknot: (p, f) => { p.shape(ellipse(24, f.top - 3.4, 3, 3.6), 'hair'); for (let x = 0; x < 3; x++) p.both(x, f.h - 1, 'trim'); },
  parted: hanging((f) => f.chin - 2, 2.2, 0.4, 1.4),
  curls: (p, f) => { for (const side of [-1, 1]) for (let k = 0; k < 5; k++) p.shape(ellipse(24 + side * (f.rx + 1 + (k % 2) * 0.8), f.cy - 1 + k * 3.6, 3.4, 2.8), k > 2 ? 'hair' : mix('hair', '1a1020', 0.1)); },
};
const HAIR: Record<string, Drawing> = {
  bald: (p, f) => {
    for (const side of [-1, 1]) p.shape((x, y) => ellipse(24, f.cy, f.rx + 1.4, f.ry)(x, y) && !ellipse(24, f.cy - 1, f.rx - 0.6, f.ry + 4)(x, y) && f.cy - 5 < y && y < f.cy + 3 && (x - 24) * side > 0, 'hair', false);
    p.dots([[20, f.h + 2], [21, f.h + 2], [20, f.h + 3]], mix('skin', 'ffffff', 0.45));
  },
  shaved: (p, f) => p.shape(cap(f, 0.13, 2.6), mix('skin', '3a3038', 0.42), false),
  short: (p, f) => p.shape(cap(f, 0.16, 3.4), 'hair'),
  thinning: (p, f) => p.shape(cap(f, 0.17, 1.2), 'hair'),
  slick: (p, f) => { p.shape(cap(f, 0.1, 3.4, 3.5), 'hair'); for (let x = 17; x < 31; x += 3) p.dots([[x, f.h + 1], [x + 1, f.h]], ramp('hair')[2]); },
  fringe: (p, f) => { p.shape(cap(f, 0.03, 5.4), 'hair'); for (let x = 18; x < 31; x += 3) p.dots([[x, f.h + 4], [x, f.h + 5]], ramp('hair')[0]); p.dots([[19, f.h + 1], [20, f.h + 1], [22, f.h]], ramp('hair')[2]); },
  bun: (p, f) => { p.shape(cap(f, 0.13, 2.6), 'hair'); p.dots([[23, f.h + 1], [23, f.h], [24, f.h + 2]], ramp('hair')[0]); },
  // For whoever isn't an adventurer
  parted: (p, f) => { p.shape((x, y) => cap(f, 0.1, 6)(x, y) && y < f.top + 1.6 + Math.abs(x - 21) * 0.62, 'hair'); for (let y = 0; y < 3; y++) p.dot(21, f.h + y, mix('skin', VIOLET, 0.15)); p.dots([[26, f.h + 1], [27, f.h + 2], [17, f.h + 2]], ramp('hair')[2]); },
  topknot: (p, f) => { p.shape(cap(f, 0.14, 2.6), 'hair'); for (const x of [20, 24, 28]) p.dots([[x, f.h], [x, f.h + 1]], ramp('hair')[0]); },
  crown: (p, f) => { p.shape(cap(f, 0.17, 2.6), 'hair'); for (let k = -3; k < 4; k++) p.shape(ellipse(24 + k * 3, f.top + 0.4 + k * k * 0.32, 2.1, 1.8), 'hair'); },
  curly: (p, f) => { for (const [dx, dy, r] of [[-6.5, 1.5, 3.6], [-2.6, -0.6, 3.8], [2.2, -0.8, 3.8], [6.4, 1.4, 3.6]]) p.shape(ellipse(24 + dx, f.top + dy, r, r - 0.3), 'hair'); },
  curls: (p, f) => { p.shape(cap(f, 0.12, 3.6), 'hair'); for (const x of [17, 20, 26, 29]) p.shape(ellipse(x + 0.5, f.top + 5, 1.7, 2), 'hair', false); },
  mohawk: (p, f) => {
    p.shape(cap(f, 0.13, 2.4), mix('skin', '3a3038', 0.3), false);
    p.shape(poly([[21, f.top + 4], [19.6, f.top - 3], [21, f.top - 7], [23, f.top - 4], [24.6, f.top - 8], [26, f.top - 4], [28.4, f.top - 6.5], [28, f.top], [26.6, f.top + 4]]), 'hair');
    for (let y = f.h - 7; y < f.h + 4; y++) for (let x = 25; x < 30; x++) if (p.at(x, y) && ramp('hair').includes(p.at(x, y)!)) p.dot(x, y, 'tips');
  },
  wild: (p, f) => { const { rx, cy, top } = f; p.shape(poly([[24 - rx - 2, cy - 1], [24 - rx - 4, cy - 7], [24 - rx, cy - 8], [24 - rx, top - 3], [20, top], [21, top - 5], [25, top - 1], [29, top - 5], [30, top], [24 + rx + 1, top - 2], [24 + rx, cy - 8], [24 + rx + 4, cy - 6], [24 + rx + 2, cy - 1], [24 + rx - 1, cy - 4], [29, top + 4], [26, top + 6], [23, top + 3.6], [19, top + 6], [24 - rx + 1, cy - 4]]), 'hair'); },
  shaggy: (p, f) => { const { rx, cy, top } = f; p.shape(poly([[24 - rx - 1.6, cy + 1], [24 - rx - 1.4, cy - 6], [24 - rx + 2, top - 1], [21, top - 2.4], [27, top - 2.4], [24 + rx - 2, top - 1], [24 + rx + 1.4, cy - 6], [24 + rx + 1.6, cy + 1], [24 + rx - 1, cy - 3], [30, top + 7.4], [28, top + 4], [25, top + 8], [22.6, top + 4], [19, top + 7.6], [24 - rx + 1, cy - 3]]), 'hair'); },
};
HAIR.long = HAIR.bob = HAIR.braid = HAIR.tail = HAIR.pigtails = (p, f) => {
  p.shape(cap(f, 0.17, 2.4), 'hair');
  p.dots([[23, f.h], [23, f.h + 1], [24, f.h + 1]], ramp('hair')[0]);
  p.both(Math.round(f.rx) - 4, f.h + 1, ramp('hair')[2]); p.both(Math.round(f.rx) - 3, f.h + 2, ramp('hair')[2]);
};
/** In front of the clothes. */
const HAIR_OVER: Record<string, Drawing> = {
  braid: (p, f) => { for (let k = 0; k < 5; k++) p.shape(ellipse(24 + f.rx + 1.6 - k * 0.3, f.chin - 2 + k * 3.4, 2.4, 2.1), 'hair'); p.dots([[24 + Math.round(f.rx), Math.round(f.chin + 14)], [25 + Math.round(f.rx), Math.round(f.chin + 14)]], 'trim'); },
};

// ---------------------------------------------------------------- clothes
const DARK_SKIN = mix('skin', VIOLET, 0.08);
const neckline = (p: Part, f: Face, depth: number, wide: number): void => p.shape(mirrored([[wide, f.y0 - 2], [wide * 0.7, f.y0 + depth * 0.5], [0.6, f.y0 + depth]]), DARK_SKIN, false);
const shoulders = (f: Face): Inside => mirrored([[f.neck + 1.5, f.collar], [f.shoulder * 0.72, f.collar + 3.2], [f.shoulder, f.collar + 8], [f.shoulder + 1.5, 56]]);
const body = (clothes: Drawing): Drawing => (p, f) => {
  p.shape(mirrored([[f.neck, f.chin - 5], [f.neck, f.collar + 2], [f.neck + 1, f.collar + 6]]), mix('skin', VIOLET, 0.18));
  p.shape(shoulders(f), 'main', true, [-0.55, -0.6]);
  clothes(p, f);
};
const isMain = (p: Part, x: number, y: number): boolean => ramp('main').includes(p.at(x, y) ?? '');
/** One for each way of dressing in the lore, and a plain one. */
const CLOTHES: Record<string, Drawing> = {
  // Sanbi: leather with fish scales
  leather: (p, f) => {
    for (let y = f.y0 + 4; y < SIZE; y += 3) for (let x = 0; x < 24; x += 4) { const o = x + ((y - f.y0) % 2 ? 2 : 0); for (const at of [24 + o, 23 - o]) if (isMain(p, at, y)) { p.dot(at, y, ramp('main')[2]); if (isMain(p, at + 1, y + 1)) p.dot(at + 1, y + 1, ramp('main')[0]); } }
    neckline(p, f, 6, f.neck + 1);
    for (let i = 0; i < 6; i++) p.both(Math.max(0, Math.round(f.neck + 1.8 - i * 0.9)), f.y0 + i, 'trim');
  },
  // Freeish: white, with embroidery in another colour
  linen: (p, f) => {
    neckline(p, f, 6, f.neck + 0.8);
    for (let x = 0; x < Math.round(f.neck) + 3; x++) { const y = f.y0 + 6 - x; p.both(x, y, 'trim'); p.both(x, y + 2, x % 2 ? mix('trim', 'ffffff', 0.35) : 'trim'); }
    for (let y = f.y0 + 10; y < SIZE; y += 3) { p.both(0, y, 'trim'); p.both(1, y + 1, mix('trim', 'ffffff', 0.3)); }
  },
  // Gandew: fur
  fur: (p, f) => {
    p.shape(mirrored([[f.neck + 2, f.y0 - 3], [f.neck + 7, f.y0 - 1], [f.neck + 9, f.y0 + 4], [5, f.y0 + 12], [0.6, f.y0 + 15]]), FUR);
    neckline(p, f, 6, f.neck + 0.6);
    for (const [x, y] of [[7, 0], [9, 2], [11, 4], [8, 5], [6, 7], [10, 7]]) for (let k = 0; k < 3; k++) p.both(Math.round(f.neck) - 5 + x + k - 1, f.y0 + y + (k >> 1), FUR_MARK);
    p.shape(ellipse(24, f.y0 + 13, 2.6, 2.6), 'trim');
  },
  // Tolerideme: stripes and colours
  stripes: (p, f) => {
    for (let y = f.y0; y < SIZE; y++) for (let x = 1; x < 24; x += 4) for (const at of [24 + x, 23 - x]) if (isMain(p, at, y)) p.dot(at, y, mix('trim', LINE, 0.1));
    for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) p.both(Math.round(f.neck) - 1 + i - (k >> 1), f.y0 + k, k === 3 ? mix('main', LINE, 0.6) : ramp('main')[2]);
    neckline(p, f, 3, f.neck + 0.2);
    p.dots([[23, f.y0 + 6], [23, f.y0 + 10]], GOLD);
  },
  vest: (p, f) => { p.shape(mirrored([[f.neck + 1, f.y0 - 1], [5.5, f.y0 + 4], [3.4, f.y0 + 18]]), 'trim'); neckline(p, f, 5, f.neck + 0.4); for (let y = f.y0 + 6; y < SIZE; y += 3) p.both(5, y, GOLD); },
  // Flatland: two sides folded over each other
  robe: (p, f) => {
    for (let i = 0; i < 24; i++) { const x = Math.round(f.neck + 2 - i * 0.55); for (let k = 0; k < 3; k++) { const c = k === 1 ? 'trim' : mix('trim', VIOLET, 0.25); p.dot(24 + x + k - 1, f.y0 + i, c); if (x > -3) p.dot(24 - x - k, f.y0 + i, c); } }
    neckline(p, f, 5, f.neck + 0.2);
  },
  // Sundeath: a broad collar of beads
  beads: (p, f) => {
    neckline(p, f, 3, f.neck + 1);
    [3, 5, 7, 9].forEach((r, i) => { for (let a = 0; a <= 60; a++) { const t = ((Math.PI / 2) * a) / 60, R = f.neck + r; p.both(Math.trunc(R * Math.sin(t)), Math.trunc(f.y0 - 2 + R * 0.8 * Math.cos(t)), i % 2 ? GOLD : 'trim'); } });
  },
  // A high collar, as adventurers wear under their armour
  plain: (p, f) => {
    p.shape(mirrored([[f.neck + 0.8, f.chin - 0.5], [f.neck + 1.2, f.y0 + 2], [2, f.y0 + 3.6]]), mix('trim', LINE, 0.2));
    for (let y = f.y0 + 5; y < SIZE; y++) p.dot(23, y, ramp('main')[0]);
  },
};

/** What an adventurer wears over it, more with every rank. The stone at the collar has the colour of the rank. */
const strap = (p: Part, f: Face): void => {
  const on = (x: number, y: number): boolean => shoulders(f)(x + 0.5, y + 0.5) && y > f.y0 + 1, from = 24 - f.shoulder * 0.6;
  for (let x = Math.round(from); x < SIZE; x++) { const y = Math.round(f.y0 + 3 + (x - from) * 0.66); for (let k = -1; k < 5; k++) if (on(x, y + k)) p.dot(x, y + k, k < 0 || k > 3 ? mix('strap', LINE, 0.7) : k === 0 ? mix('strap', WARM, 0.35) : k === 3 ? mix('strap', VIOLET, 0.3) : 'strap'); }
};
const stone = (p: Part, f: Face): void => { p.shape(ellipse(24, f.y0 + 5, 2.1, 2.1), 'gem'); p.dot(23, f.y0 + 4, mix('gem', 'ffffff', 0.75)); };
/** A plate over each shoulder, with a second one that shows under it. */
const pads = (p: Part, f: Face, wide: number, tall: number, color: Ink): void => {
  for (const s of [-1, 1]) {
    const x0 = 24 + s * f.shoulder * 0.8, y0 = f.collar + 8, tilt = (x: number): number => (x - x0) * s * 0.34, dome = (down: number): Inside => (x, y) => ((x - x0) / wide) ** 2 + ((y - y0 - down - tilt(x)) / tall) ** 2 <= 1 && y < y0 + down + tilt(x) + 1.4;
    p.shape(dome(3), mix(color, VIOLET, 0.2)); p.shape(dome(0), color);
  }
};
const GEAR: Record<string, Drawing> = {
  pearl: (p, f) => { strap(p, f); stone(p, f); },
  amethyst: (p, f) => { strap(p, f); pads(p, f, 5.2, 5.4, 'strap'); stone(p, f); },
  aquamarine: (p, f) => {
    strap(p, f); pads(p, f, 6, 6.4, 'steel'); stone(p, f);
  },
  sapphire: (p, f) => {
    p.shape((x, y) => shoulders(f)(x, y) && y > f.y0 + 6 - Math.abs(x - 24) * 0.1 && Math.abs(x - 24) < f.shoulder * 0.72, 'steel');
    pads(p, f, 6.8, 7.4, 'steel');
    for (const s of [-1, 1]) for (let i = -5; i < 6; i++) p.dot(24 + s * f.shoulder * 0.8 + i, f.collar + 9 + i * s * 0.34, GOLD);
    for (let i = 0; i < 6; i++) p.both(i, f.y0 + 9 + i * 0.5, GOLD);
    stone(p, f);
  },
  // Hiromi's fur and the Stinger's spikes
  collar: (p, f) => { for (let k = 0; k < 9; k++) p.shape(ellipse(24 + (k - 4) * 3.1, f.y0 + 3.4 - Math.abs(k - 4) * 0.7, 2.7, 3), 'e9e6e2'); },
  spikes: (p, f) => {
    pads(p, f, 7, 7.4, 'steel');
    for (const s of [-1, 1]) for (const [a, b, c] of [[0.6, 4, -4], [0.95, 3, -6], [1.2, 7, 1]]) p.shape(poly([[24 + s * (f.shoulder * a - 1.4), f.collar + b], [24 + s * (f.shoulder * a + 1.6 + (a > 1 ? 4 : 1)), f.collar + c], [24 + s * (f.shoulder * a + 1.6), f.collar + b + 1]]), 'dcd2d6');
    p.shape(mirrored([[6, f.y0 + 7], [4, f.y0 + 12], [1, f.y0 + 14]]), 'cfcad6');
  },
};

// ---------------------------------------------------------------- at work
/** What people wear over their clothes for their trade. An apron, a cloak or a coat has the colour of the strap, armour that
 *  of the steel. The guards wear what Mitsukiven and Feiourm gave them (Illustrations › Guards). */
const WOOD = '8a6238', METAL = 'b9b7c4';
const pockets = (p: Part, f: Face, c: Ink): void => { for (const s of [-1, 1]) p.shape((x, y) => Math.abs(x - 24 - s * f.shoulder * 0.42) < 3.2 && y > f.y0 + 9, c); };
const quiver = (p: Part): void => { p.shape(poly([[5, 26], [11, 24], [14, 44], [8, 46]]), WOOD); for (const [x, y] of [[5, 21], [7, 19], [9, 20]]) { p.dots([[x, y + 5], [x, y + 4], [x + 1, y + 3]], WOOD); p.shape(poly([[x - 1.4, y + 3], [x + 0.6, y - 2], [x + 2.6, y + 2.6]]), METAL); } };
const WORK: Record<string, Drawing> = {
  apron: (p, f) => { for (const s of [-1, 1]) for (let y = f.y0 + 1; y < f.y0 + 8; y++) for (let k = 0; k < 2; k++) p.dot(24 + s * (f.neck + 1.6 + (y - f.y0) * 0.16) + k - 1, y, k ? 'strap' : mix('strap', LINE, 0.5)); p.shape(mirrored([[f.neck + 1.6, f.y0 + 7], [f.neck + 3.4, f.y0 + 9], [f.neck + 5.4, 52]]), 'strap'); },
  suspenders: (p, f) => { for (const s of [-1, 1]) for (let y = f.y0 + 1; y < SIZE; y++) if (shoulders(f)(24 + s * (f.neck + 3), y + 0.5)) for (let k = -1; k < 3; k++) p.dot(24 + s * (f.neck + 3) + k - 1, y, k < 0 || k > 1 ? mix('strap', LINE, 0.6) : k ? 'strap' : mix('strap', WARM, 0.35)); },
  scarf: (p, f) => { p.shape(poly([[26, f.y0 + 2], [31, f.y0 + 2], [31.5, f.y0 + 12], [27, f.y0 + 13]]), 'trim'); p.shape(ellipse(24, f.y0 + 1, f.neck + 3.4, 3), 'trim'); p.dots([[28, f.y0 + 10], [30, f.y0 + 10]], mix('trim', LINE, 0.5)); },
  cloak: (p, f) => { p.shape((x, y) => mirrored([[f.neck + 2, f.collar - 1.5], [f.shoulder * 0.76, f.collar + 1.6], [f.shoulder + 1.4, f.collar + 7], [f.shoulder + 3, 56]])(x, y) && Math.abs(x - 24) > (y - f.y0) * 0.42 - 0.6, 'strap'); p.shape(ellipse(24, f.y0 + 2.5, 1.9, 1.9), GOLD); },
  coat: (p, f) => {
    p.shape((x, y) => shoulders(f)(x, y) && Math.abs(x - 24) > Math.max(1.4, 5 - (y - f.y0) * 0.3), 'strap');
    for (const s of [-1, 1]) p.shape(poly([[24 + s * (f.neck + 1.6), f.y0 - 1.5], [24 + s * (f.neck + 5), f.y0 + 3], [24 + s * 3.4, f.y0 + 12], [24 + s * 2.6, f.y0 + 9]]), mix('strap', WARM, 0.22));
  },
  chain: (p, f) => { for (let a = 0; a <= 40; a++) { const t = ((Math.PI / 2) * a) / 40, R = f.neck + 5; p.both(Math.trunc(R * Math.sin(t)), Math.trunc(f.y0 + 1 + R * 0.75 * Math.cos(t)), a % 4 < 2 ? GOLD : mix(GOLD, LINE, 0.4)); } p.shape(ellipse(24, f.y0 + 10, 2.3, 2.3), GOLD); },
  necklace: (p, f) => { for (let a = 0; a <= 8; a++) { const t = ((Math.PI / 2) * a) / 8, R = f.neck + 2; p.both(Math.trunc(R * Math.sin(t)), Math.trunc(f.y0 + R * 0.7 * Math.cos(t)), a % 2 ? mix(WHITE, VIOLET, 0.25) : WHITE); } },
  rags: (p, f) => { for (const [x, y, w, h] of [[-0.62, 8, 5, 4], [0.5, 10, 4, 4], [-0.1, 13, 4, 3]]) { const x0 = Math.round(24 + x * f.shoulder), y0 = f.y0 + y; p.shape((a, b) => a > x0 && a < x0 + w && b > y0 && b < y0 + h, mix('trim', 'a9998a', 0.4)); p.dots([[x0 - 1, y0 + 1], [x0 + w, y0 + 2], [x0 + 1, y0 - 1]], mix('trim', LINE, 0.6)); } },
  satchel: (p, f) => { strap(p, f); const x = Math.round(24 - f.shoulder * 0.1); p.dots([[x, f.y0 + 8], [x + 1, f.y0 + 8], [x, f.y0 + 9], [x + 1, f.y0 + 9]], GOLD); },
  sash: (p, f) => { for (let x = 0; x < SIZE; x++) { const y = Math.round(f.y0 + 1 + (24 + f.shoulder * 0.62 - x) * 0.7); for (let k = 0; k < 6; k++) if (shoulders(f)(x + 0.5, y + k + 0.5)) p.dot(x, y + k, k === 0 || k === 5 ? mix('trim', LINE, 0.6) : k === 1 ? mix('trim', WARM, 0.35) : 'trim'); } },
  'guard-sanbi': (p, f) => { p.shape((x, y) => shoulders(f)(x, y) && Math.abs(x - 24) > 5.4 - (y - f.y0) * 0.12, '4a5044'); for (const s of [-1, 1]) { p.dots([[24 + s * 7, f.y0 + 7], [24 + s * 6, f.y0 + 8], [24 + s * 5, f.y0 + 9]], GOLD); p.dots([[24 + s * 4, f.y0 + 10], [24 + s * 3, f.y0 + 11]], WOOD); } },
  'guard-tolerideme': (p, f) => { pockets(p, f, '2b2430'); for (const s of [-1, 1]) for (const k of [-2, 0, 2]) p.dots([[24 + s * f.shoulder * 0.42 + k, f.y0 + 8], [24 + s * f.shoulder * 0.42 + k, f.y0 + 7]], k ? '4f8f5a' : '6a6fd0'); },
  'guard-forway': (p, f) => { p.shape((x, y) => shoulders(f)(x, y) && y > f.y0 + 1 && Math.abs(x - 24) < f.shoulder * 0.7, 'steel'); p.shape(mirrored([[f.neck + 2.6, f.y0 - 2], [f.neck + 3, f.y0 + 3], [1, f.y0 + 6]]), 'steel'); strap(p, f); pads(p, f, 5.4, 5.6, 'steel'); },
  'guard-gandew': (p, f) => { p.shape((x, y) => shoulders(f)(x, y) && y > f.y0 + 3, 'steel'); pads(p, f, 7, 7, 'steel'); for (let y = f.y0 + 8; y < SIZE; y++) p.both(0, y, mix('steel', LINE, 0.5)); for (let k = 0; k < 9; k++) p.shape(ellipse(24 + (k - 4) * 3, f.y0 + 3 - Math.abs(k - 4) * 0.6, 2.4, 2.7), 'e9e6e2'); },
  'guard-freeish': (p, f) => {
    p.shape((x, y) => shoulders(f)(x, y) && y > f.y0 + 3 - Math.abs(x - 24) * 0.12, 'steel');
    for (const s of [-1, 1]) for (const d of [0, 4]) p.shape(poly([[24 + s * (f.shoulder * 0.7 + d), f.collar + 5], [24 + s * (f.shoulder * 0.82 + d), f.collar - 2 + d], [24 + s * (f.shoulder * 0.7 + 3 + d), f.collar + 6]]), 'steel');
    pads(p, f, 6, 6, 'steel');
    ([[-5, 11], [-3, 10], [-1, 11], [1, 9], [3, 10], [5, 9]] as Spot[]).forEach(([x, y]) => p.dots([[24 + x, f.y0 + y], [25 + x, f.y0 + y]], '2f8f4a'));
  },
};
/** What sticks out behind a shoulder. */
const shaft = (p: Part, top: number, c: Ink = WOOD): void => p.shape(poly([[6, top], [8, top], [11, 50], [9, 50]]), c);
const TOOLS: Record<string, Drawing> = {
  fork: (p) => { shaft(p, 17); for (const x of [2, 6, 10]) p.shape(poly([[x, 6], [x + 1.6, 6], [x + 1.6, 16], [x, 16]]), METAL); p.shape(poly([[2, 15], [11.6, 15], [11.6, 17.4], [2, 17.4]]), METAL); },
  scythe: (p) => { shaft(p, 10); p.shape(poly([[5, 9], [9, 8], [18, 9], [23, 14], [17, 12], [9, 12]]), METAL); },
  rod: (p) => { p.shape(poly([[3, 1], [4.4, 1], [12, 50], [9.6, 50]]), 'b08a50'); for (let y = 2; y < 30; y++) p.dot(2, y, 'd8d4dc'); p.dots([[2, 30], [3, 31], [2, 32], [1, 31]], RED); },
  harpoon: (p) => { shaft(p, 14); p.shape(poly([[7, 2], [10.6, 10], [8, 9], [8, 16], [6, 16], [6, 9], [3.4, 10]]), METAL); },
  hammer: (p) => { shaft(p, 14); p.shape(poly([[1.6, 8], [13, 8], [13, 15], [1.6, 15]]), METAL); },
  pick: (p) => { shaft(p, 10); p.shape(poly([[0.6, 17], [2.6, 11], [7, 8], [12, 9], [17, 14], [11, 12], [7, 11.6], [4, 13.4]]), METAL); },
  axe: (p) => { shaft(p, 8); p.shape(poly([[8, 9], [12, 6.6], [15, 12], [12, 18], [8, 15]]), METAL); },
  crook: (p) => { shaft(p, 14); for (const [r, c] of [[4.6, WOOD]] as [number, Ink][]) p.shape((x, y) => { const d = Math.hypot(x - 10, y - 12); return d < r && d > r - 2.2 && !(x > 11 && y > 13); }, c); },
  oar: (p) => { shaft(p, 16); p.shape(ellipse(6.6, 11, 3.4, 8.4), 'b08a50'); },
  broom: (p) => { shaft(p, 16); p.shape(poly([[4.6, 16], [9.4, 16], [12, 4], [2, 4]]), 'c9a25a'); for (const x of [4, 6, 8, 10]) for (let y = 5; y < 12; y += 1) if (y % 3) p.dot(x, y, mix('c9a25a', LINE, 0.35)); for (let x = 4; x < 10; x++) p.dot(x, 15, RED); },
  shovel: (p) => { shaft(p, 15); p.shape(poly([[3, 5], [7, 2.6], [11, 5], [10.6, 13], [7, 16], [3.4, 13]]), METAL); },
  bow: (p) => { p.shape((x, y) => { const d = Math.hypot((x - 13) / 11, (y - 25) / 22); return d < 1 && d > 0.86 && x < 12; }, WOOD); for (let y = 5; y < 46; y++) p.dot(12, y, 'd8d4dc'); },
  lute: (p) => { shaft(p, 12); p.shape(poly([[4, 6], [9, 5], [9.6, 13], [5, 13]]), WOOD); p.dots([[3, 7], [3, 10], [10, 7], [10, 10]], GOLD); for (let y = 14; y < SIZE; y++) p.dot(7 + Math.trunc((y - 12) / 13), y, 'd8d4dc'); },
  quiver,
  club: (p) => { p.shape(poly([[3, 4], [8, 3], [12, 48], [8, 48]]), METAL); for (const [x, y] of [[1, 8], [10, 10], [2, 16], [11, 19], [3, 24], [11, 28]]) p.dots([[x, y], [x + 1, y]], WHITE); },
};

// ---------------------------------------------------------------- the face
const warm = mix('skin', 'd4553f', 0.2), dark = ramp('skin')[0];
const ear = (points: (s: number, f: Face) => Inside): Drawing => (p, f) => { for (const s of [-1, 1]) p.shape(points(s, f), mix('skin', 'a04a3a', 0.12)); };
const EARS: Record<string, Drawing> = {
  human: ear((s, f) => ellipse(24 + s * (f.rx + 0.3), f.cy + 0.5, 1.9, 2.7)),
  pointed: ear((s, f) => poly([[24 + s * (f.rx - 1), f.cy - 2.5], [24 + s * (f.rx + 4.6), f.cy - 4.4], [24 + s * (f.rx + 2.6), f.cy + 1], [24 + s * (f.rx - 1), f.cy + 3]])),
};
const VEINS: Drawing = (p, f) => { for (const s of [1, -1]) for (const [x, y] of [[2, 2], [2, 3], [3, 4], [1, 5], [3, 1]]) p.dot(24 + s * x - (s < 0 ? 1 : 0), Math.round(f.chin) + y - 1, 'c2402f'); };
type Mood = 'glad' | 'usual' | 'cross';
export const MOODS: readonly Mood[] = ['glad', 'usual', 'cross'];
/** plain, narrow or wide: how the eyes are cut. */
const eyes = (cut: string, mood: Mood): Drawing => (p, f) => {
  const { gap, eye: y } = f, brow = mix('hair', LINE, 0.4), lift = { glad: [0, 0, 0, 1], usual: [0, 0, 0, 0], cross: [2, 1, 0, 0] }[mood], thick = !f.woman || f.heavy;
  for (let i = 0; i < 4; i++) { const at = y - 4 + lift[i] - (mood === 'glad' ? 1 : 0) - (cut === 'wide' && mood !== 'cross' ? 1 : 0); p.both(gap - 1 + i, at, brow); if (thick && i < 3) p.both(gap - 1 + i, at + 1, brow); }
  if (mood === 'glad') { p.both(gap, y, LINE); p.both(gap + 1, y - 1, LINE); p.both(gap + 2, y, LINE); p.both(gap, y - 1, dark); p.both(gap + 2, y - 1, dark); }
  else {
    for (let i = 0; i < 3; i++) { p.both(gap + i, y, WHITE); p.both(gap + i, y - 1, LINE); if (cut === 'wide') { p.both(gap + i, y - 1, i === 1 ? 'eye' : WHITE); p.both(gap + i, y - 2, LINE); } }
    p.both(gap + 1, y, cut === 'wide' ? mix('eye', LINE, 0.35) : 'eye');
    if (cut === 'narrow') { p.both(gap, y, dark); p.both(gap + 3, y - 1, mix('skin', LINE, 0.6)); } else p.both(gap + 1, y + 1, mix('skin', VIOLET, 0.2));
    if (mood === 'cross') p.both(gap, y - 2, brow);
  }
  if (f.woman) { p.both(gap + 3, y - 1, LINE); if (mood !== 'glad') p.both(gap + 3, y - 2, mix('skin', LINE, 0.65)); }
};
const NOSES: Record<string, Drawing> = {
  small: (p, f) => { p.dot(24, f.nose - 1, dark); p.dots([[23, f.nose], [24, f.nose]], mix(dark, 'a03a2a', 0.15)); p.dot(23, f.nose - 1, ramp('skin')[2]); },
  long: (p, f) => { p.dots([[24, f.nose - 3], [24, f.nose - 2], [24, f.nose - 1], [24, f.nose]], dark); p.dots([[23, f.nose + 1], [24, f.nose + 1]], mix(dark, 'a03a2a', 0.15)); p.dots([[23, f.nose - 1], [23, f.nose]], ramp('skin')[2]); },
  wide: (p, f) => { p.dots([[24, f.nose - 2], [24, f.nose - 1]], dark); p.dots([[22, f.nose], [23, f.nose], [24, f.nose], [25, f.nose]], mix(dark, 'a03a2a', 0.15)); p.dot(23, f.nose - 1, ramp('skin')[2]); },
};
const mouth = (mood: Mood): Drawing => (p, f) => {
  const { mouth: y, woman } = f, lip = woman ? mix('skin', 'a8322f', 0.72) : mix('skin', '5a1f24', 0.62);
  if (mood === 'glad' || woman) for (let i = 0; i < 2; i++) { p.both(f.gap + 2 + i, f.nose - 1, warm); p.both(f.gap + 1 + i, f.nose, warm); }
  if (mood === 'glad') {
    for (let x = 0; x < 3; x++) p.both(x, y, woman ? lip : LINE); p.both(3, y - 1, LINE);
    for (let x = 0; x < 2; x++) p.both(x, y + 1, woman ? mix(lip, 'ffffff', 0.25) : mix('skin', '5a1f24', 0.3));
    if (f.heavy && !f.big) { for (let x = 0; x < 3; x++) { p.both(x, y, WHITE); p.both(x, y + 1, lip); } p.both(3, y, LINE); }
  } else if (mood === 'usual') {
    for (let x = 0; x < 2; x++) p.both(x, y, woman ? lip : LINE); p.both(2, y, mix('skin', '5a1f24', 0.45));
    if (woman) p.both(0, y + 1, mix(lip, 'ffffff', 0.2));
  } else { for (let x = 0; x < 2; x++) p.both(x, y, LINE); p.both(2, y + 1, LINE); p.both(3, y + 1, mix('skin', VIOLET, 0.4)); }
};
/** Darfaries and Wozefaries have bottom teeth that stick out (Lore), and a Wozefaries' are shorter. */
const TEETH: Drawing = (p, f) => { for (let k = 0; k < (f.big ? 4 : 2); k++) { p.both(k < 3 ? 3 : 4, f.mouth + 1 - k, WHITE); p.both(k < 3 ? 4 : 5, f.mouth + 1 - k, mix('skin', LINE, 0.6)); } };
const AGES: Record<string, Drawing> = {
  grown: (p, f) => { p.both(f.gap + 1, f.eye + 2, dark); p.both(4, f.mouth - 2, dark); },
  old: (p, f) => { p.both(f.gap + 1, f.eye + 2, dark); p.both(4, f.mouth - 2, dark); p.both(f.gap + 2, f.eye + 2, dark); p.both(5, f.mouth - 1, dark); p.both(f.gap + 4, f.eye + 1, dark); for (let x = 0; x < 3; x++) p.both(x, f.h + 5, mix('skin', VIOLET, 0.24)); },
};
const BEARDS: Record<string, Drawing> = {
  full: (p, f) => {
    p.shape((x, y) => (f.skull(x, y - 2.5) && y > f.mouth + 0.4 - Math.abs(x - 24) * 0.55) || (f.skull(x, y) && y > f.mouth - 1 && Math.abs(x - 24) > 3.4 && y > f.cy + 3), 'hair');
    for (let x = 0; x < 4; x++) p.both(x, f.mouth - 2 + (x > 2 ? 1 : 0), 'hair');
  },
  long: (p, f) => { p.shape(mirrored([[f.rx - 2, f.mouth - 1], [f.rx - 1.4, f.chin], [5, f.chin + 7], [0.6, f.chin + 11]]), 'hair'); for (let x = 0; x < 4; x++) p.both(x, f.mouth - 2 + (x > 2 ? 1 : 0), 'hair'); for (let x = 0; x < 5; x += 2) for (let y = 0; y < 5; y++) p.both(x, Math.round(f.chin) + y, ramp('hair')[0]); },
  handlebar: (p, f) => { for (let x = 0; x < 6; x++) { const y = f.mouth - 1 - (x > 3 ? x - 3 : 0); p.both(x, y, 'hair'); if (x < 4) p.both(x, y - 1, mix('hair', WARM, 0.2)); } p.both(6, f.mouth - 5, 'hair'); },
  goatee: (p, f) => { p.shape(mirrored([[2.6, f.mouth + 1.6], [2.2, f.chin + 1.4], [0.6, f.chin + 3]]), 'hair'); for (let x = 0; x < 3; x++) p.both(x, f.mouth - 1 - (x === 0 ? 1 : 0), 'hair'); },
  moustache: (p, f) => { for (let x = 0; x < 5; x++) { const y = f.mouth - 2 + (x > 2 ? 1 : 0) - (x === 4 ? 1 : 0); p.both(x, y, 'hair'); if (x < 4) p.both(x, y + 1, mix('hair', LINE, 0.35)); } },
  sideburns: (p, f) => { for (let k = 0; k < 8; k++) for (let i = 0; i < (k > 1 ? 3 : 2); i++) p.both(Math.round(f.rx) - 3 - Math.trunc(k / 5) + i, Math.round(f.cy) - 1 + k, i ? 'hair' : mix('hair', LINE, 0.3)); },
  stubble: (p, f) => { for (let y = f.mouth - 1; y < f.chin; y++) for (let x = 0; x < 9; x++) if ((x + y) % 2 && f.skull(24 + x + 0.5, y + 0.5) && (y > f.mouth + 1 || x > 3)) p.both(x, y, mix('skin', '3a3038', 0.3)); },
};

// ---------------------------------------------------------------- hats and small things
const hood = (f: Face): Inside => mirrored([[5, f.top - 5], [f.rx + 4, f.cy - 6], [f.rx + 5.5, f.cy + 4], [f.rx + 4, f.chin + 6]]);
const HATS_BACK: Record<string, Drawing> = {
  hood: (p, f) => p.shape(hood(f), mix('hat', '1a1020', 0.35)),
  wrap: (p, f) => p.shape(mirrored([[6, f.top - 1], [f.rx + 2.6, f.cy - 5], [f.rx + 3.6, f.chin + 1], [f.rx + 2, f.chin + 6], [4, f.chin + 6]]), mix('hat', '1a1020', 0.25)),
};
const brim = (p: Part, f: Face, crown: Spot[], wide: number, thick: number): void => { p.shape(mirrored(crown), 'hat'); p.shape(ellipse(24, f.h + 2.2, f.rx + wide, thick), 'hat'); for (let x = 0; x < 7; x++) p.both(x, f.h - 1, 'band'); };
const HATS: Record<string, Drawing> = {
  bandana: (p, f) => {
    p.shape((x, y) => ((x - 24) / (f.rx + 1.8)) ** 2 + ((y - f.cy) / (f.ry + 2.4)) ** 2 <= 1 && y < f.top + 4.6 - Math.abs(x - 24) * 0.1, 'hat');
    p.shape(poly([[24 + f.rx, f.h + 2], [24 + f.rx + 6, f.h + 1], [24 + f.rx + 5, f.h + 5], [24 + f.rx + 1, f.h + 5]]), 'hat');
    for (let x = 17; x < 32; x += 4) p.dots([[x, f.h + 1], [x + 2, f.h + 3]], mix('hat', 'ffffff', 0.6));
  },
  headband: (p, f) => { for (let x = 0; x < Math.round(f.rx) + 2; x++) for (let k = 0; k < 3; k++) p.both(x, f.h + 3 + k - (x > f.rx - 1 ? 1 : 0), k === 2 ? mix('hat', LINE, 0.4) : k ? 'hat' : mix('hat', WARM, 0.35)); },
  flat: (p, f) => { p.shape(mirrored([[7, f.h - 3], [f.rx + 2.6, f.h - 0.5], [f.rx + 2.2, f.h + 3], [4, f.h + 3.6]]), 'hat'); p.shape((x, y) => ((x - 24) / (f.rx + 1)) ** 2 + ((y - f.h - 3.6) / 2.2) ** 2 <= 1 && y > f.h + 2.6, mix('hat', '1a1020', 0.3)); },
  wide: (p, f) => { p.shape(ellipse(24, f.h - 1.5, 7.4, 5.2), 'hat'); p.shape(ellipse(24, f.h + 2, f.rx + 7, 2.9), 'hat'); for (let x = 0; x < 7; x++) p.both(x, f.h - 1, 'band'); },
  straw: (p, f) => { brim(p, f, [[5.4, f.h - 5], [6.8, f.h - 2], [7.2, f.h + 2]], 6, 2.5); for (let x = 9; x < 39; x += 3) if (p.at(x, f.h + 3)) p.dot(x, f.h + 3, mix('hat', '6b4a20', 0.35)); },
  cap: (p, f) => { p.shape((x, y) => ((x - 24) / (f.rx + 2.6)) ** 2 + ((y - f.top - 1.5) / 6.4) ** 2 <= 1 && y < f.top + 3.6, 'hat'); for (let x = 0; x < Math.round(f.rx) + 2; x++) p.both(x, f.h + 3, x % 2 ? mix('band', '8a7a6a', 0.35) : 'band'); },
  // A small upright cap with a feather, as Posaqui wears
  feather: (p, f) => {
    p.shape(poly([[26, f.h - 2], [27, f.h - 9], [30.5, f.h - 11], [30, f.h - 5], [28.6, f.h - 1]]), mix('hat', '9fd0ff', 0.45));
    p.shape(mirrored([[f.rx - 1, f.h - 4], [f.rx + 1, f.h + 3.4]]), 'hat');
    for (let x = 0; x < Math.round(f.rx) + 1; x++) { p.both(x, f.h + 3, 'band'); p.both(x, f.h + 2, mix('band', WARM, 0.4)); }
  },
  hood: (p, f) => { const hole = mirrored([[4, f.top + 0.5], [f.rx + 0.6, f.cy - 4], [f.rx + 1.2, f.cy + 3], [f.rx * 0.8, f.chin + 2]]); p.shape((x, y) => hood(f)(x, y) && !hole(x, y), 'hat'); },
  // Against sand and sun
  wrap: (p, f) => {
    p.shape((x, y) => ((x - 24) / (f.rx + 2.4)) ** 2 + ((y - (f.cy - 2)) / (f.ry + 1.2)) ** 2 <= 1 && y < f.top + 4.4, 'hat');
    for (let x = 0; x < Math.round(f.rx) + 2; x++) { p.both(x, f.h + 4, 'band'); p.both(x, f.h + 3, mix('band', VIOLET, 0.25)); }
  },
  helmet: (p, f) => {
    p.shape((x, y) => ((x - 24) / (f.rx + 2.4)) ** 2 + ((y - f.cy) / (f.ry + 3.2)) ** 2 <= 1 && (y < f.top + 4.6 || (Math.abs(x - 24) > f.rx - 0.8 && y < f.cy + 4)), 'steel');
    for (let x = 0; x < Math.round(f.rx) + 2; x++) p.both(x, f.h + 4, mix('steel', VIOLET, 0.45));
    for (let y = f.h - 2; y < f.h + 8; y++) p.both(0, y, y > f.h + 3 ? mix('steel', VIOLET, 0.3) : GOLD);
  },
  // For work
  kerchief: (p, f) => { p.shape((x, y) => ((x - 24) / (f.rx + 2)) ** 2 + ((y - f.cy) / (f.ry + 2.4)) ** 2 <= 1 && (y < f.top + 4.2 || (Math.abs(x - 24) > f.rx - 1.2 && y < f.cy + 4)), 'hat'); for (let x = 0; x < Math.round(f.rx) + 1; x++) p.both(x, f.h + 4, x % 2 ? 'band' : mix('hat', LINE, 0.35)); },
  chef: (p, f) => { for (const [x, y, r] of [[-5, -5, 4.4], [5, -5, 4.4], [0, -7, 5.4]]) p.shape(ellipse(24 + x, f.top + y, r, r), 'hat'); p.shape(mirrored([[f.rx - 0.6, f.top - 3.6], [f.rx + 0.8, f.top + 3.4]]), 'hat'); for (let x = 0; x < Math.round(f.rx) + 1; x++) p.both(x, f.h + 3, mix('hat', LINE, 0.4)); },
  miner: (p, f) => { p.shape((x, y) => ((x - 24) / (f.rx + 2.2)) ** 2 + ((y - f.top - 2.6) / 6.6) ** 2 <= 1 && y < f.top + 3.4, 'hat'); p.shape(ellipse(24, f.h + 3.2, f.rx + 3.4, 1.5), 'hat'); p.shape(poly([[22, f.h - 1], [26, f.h - 1], [26, f.h + 2], [22, f.h + 2]]), METAL); p.shape(ellipse(24, f.h - 3, 1.6, 2.4), GOLD); p.dots([[23, f.h - 3], [24, f.h - 3]], WARM); },
  beret: (p, f) => { p.shape((x, y) => ((x - 22) / (f.rx + 4)) ** 2 + ((y - f.top + 0.4 - (x - 24) * -0.12) / 4.6) ** 2 <= 1 && y < f.top + 3.6, 'hat'); for (let x = 0; x < Math.round(f.rx); x++) p.both(x, f.h + 3, 'band'); p.dots([[21, f.h - 6], [21, f.h - 5]], 'hat'); },
  plume: (p, f) => { HATS.wide(p, f); p.shape(poly([[29, f.h - 1], [33, f.h - 9], [38, f.h - 10], [40, f.h - 6], [35, f.h - 5], [32, f.h + 0.6]]), 'band'); for (let k = 0; k < 6; k++) p.dot(31 + k, f.h - 2 - k, mix('band', WHITE, 0.5)); },
  'guard-sanbi': (p, f) => {
    p.shape(poly([[22, f.h], [23, f.h - 8], [27, f.h - 11], [26, f.h - 5], [27.4, f.h]]), mix('hat', 'ffffff', 0.25));
    p.shape((x, y) => ((x - 24) / (f.rx + 1.8)) ** 2 + ((y - f.cy) / (f.ry + 2)) ** 2 <= 1 && y < f.top + 5, 'hat');
    for (let y = f.h; y < f.h + 4; y += 2) for (let x = -7; x < 8; x += 4) if (p.at(24 + x + (y % 4 ? 2 : 0), y)) p.dot(24 + x + (y % 4 ? 2 : 0), y, mix('hat', GOLD, 0.45));
    // A dark mask around the eyes
    for (let x = 0; x < f.rx; x++) for (let y = f.eye - 4; y < f.eye + 3; y++) if (f.skull(24 + x + 0.5, y + 0.5) && !(x >= f.gap - 1 && x < f.gap + 4 && y > f.eye - 3 && y < f.eye + 2)) p.both(x, y, '3a3f42');
  },
  'guard-tolerideme': (p, f) => { HATS.wide(p, f); p.dots([[23, f.h - 3], [24, f.h - 4], [25, f.h - 3], [24, f.h - 2], [22, f.h - 4], [26, f.h - 4]], 'a765bd'); },
  'guard-forway': (p, f) => { const hole = mirrored([[5, f.top + 2.4], [f.rx - 0.2, f.cy - 4], [f.rx + 0.2, f.cy + 3], [f.rx * 0.8, f.chin + 2]]); p.shape((x, y) => mirrored([[6, f.top - 3], [f.rx + 3, f.cy - 6], [f.rx + 3.4, f.cy + 4], [f.rx + 1, f.chin + 2]])(x, y) && !hole(x, y), 'steel'); for (let x = 0; x < 8; x += 2) p.both(x, f.h + (x > 5 ? 1 : 0), LINE); for (let x = 0; x < 8; x += 2) p.both(x, f.h + 1 + (x > 5 ? 1 : 0), LINE); },
  'guard-gandew': (p, f) => {
    p.shape((x, y) => ((x - 24) / (f.rx + 2.6)) ** 2 + ((y - f.cy) / (f.ry + 3)) ** 2 <= 1 && (y < f.top + 4.8 || (Math.abs(x - 24) > f.rx - 0.6 && y < f.cy + 5)), 'steel');
    p.shape(mirrored([[1.6, f.h - 4], [1.6, f.eye]]), 'steel');
    for (const x of [4, 7]) for (let y = 0; y < 3; y++) p.both(x + (y % 2), f.h + y, mix('steel', LINE, 0.45));
  },
  'guard-freeish': (p, f) => {
    for (const s of [-1, 1]) p.shape(poly([[24 + s * (f.rx - 1), f.cy - 1], [24 + s * (f.rx + 5), f.top - 1], [24 + s * (f.rx + 3), f.cy + 3]]), 'steel');
    p.shape((x, y) => ((x - 24) / (f.rx + 2)) ** 2 + ((y - f.cy) / (f.ry + 2.4)) ** 2 <= 1 && (y < f.top + 4.6 || (Math.abs(x - 24) > f.rx - 0.8 && y < f.cy + 5)), 'steel');
    for (let x = 0; x < Math.round(f.rx) + 1; x++) p.both(x, f.h + 1, mix('steel', VIOLET, 0.3));
  },
  witch: (p, f) => {
    p.shape(poly([[17, f.h + 1], [19.5, f.h - 7], [23, f.h - 13], [30, f.h - 14], [31.5, f.h - 9.5], [28.6, f.h - 10.4], [28.4, f.h - 6], [31, f.h + 1]]), 'hat');
    p.shape(ellipse(24, f.h + 2.4, f.rx + 9, 2.8), 'hat');
    for (let x = 0; x < 7; x++) { p.both(x, f.h, '2b2430'); p.both(x, f.h - 1, 'band'); }
  },
  // Magi's band, with beads at the temples
  beads: (p, f) => { for (let x = 0; x < Math.round(f.rx) + 2; x++) { p.both(x, f.h + 3, x % 2 ? 'hat' : mix('hat', 'ffffff', 0.45)); p.both(x, f.h + 4, mix('hat', LINE, 0.4)); } for (const [x, y] of [[0, 5], [1, 7], [0, 9]]) { p.both(Math.round(f.rx) + x, f.h + y, 'bfe0ff'); p.both(Math.round(f.rx) + x, f.h + y + 1, '4f74b8'); } },
  // The Stinger never shows a face
  stinger: (p, f) => {
    p.shape(poly([[22, f.top + 1], [27, f.top - 14], [27.6, f.top + 1]]), 'e4dada'); for (let k = 0; k < 4; k++) p.dots([[24, f.h - 1 - k * 3], [25, f.h - 2 - k * 3], [26, f.h - 2 - k * 3]], '5d4a58');
    p.shape(mirrored([[5, f.top - 2.5], [f.rx + 1, f.top + 3], [f.rx + 1.6, f.cy + 2], [f.rx * 0.8, f.chin - 1], [2.4, f.chin + 2]]), 'steel');
    p.shape(mirrored([[1.6, f.eye - 1.4], [f.rx - 1, f.eye - 3.6], [f.rx - 1.6, f.eye + 1.2], [1.8, f.eye + 1.6]]), '1d1420', false);
    p.both(0, f.eye - 1, 'steel'); p.both(0, f.eye, 'steel'); p.both(0, f.eye + 1, 'steel');
    for (const y of [4, 6, 8]) for (let x = 1; x < 6 - y / 4; x++) p.both(x, f.eye + y, mix('steel', LINE, 0.75));
  },
};
/** Hair that hats don't fit over keeps its owner bareheaded. */
export const NO_HAT = ['curly', 'wild', 'mohawk', 'bun', 'shaggy', 'topknot', 'crown'];
const EXTRAS: Record<string, Drawing> = {
  scar: (p, f) => p.dots([[24 + f.gap + 2, f.eye + 2], [24 + f.gap + 2, f.eye + 3], [24 + f.gap + 1, f.eye + 4], [24 + f.gap + 1, f.eye + 5], [24 + f.gap + 2, f.eye - 5], [24 + f.gap + 2, f.eye - 4]], mix('skin', '8c2f2f', 0.62)),
  'nose-scar': (p, f) => { for (let x = -4; x < 5; x++) p.dot(24 + x, f.nose - 2 - (x > 1 ? 1 : 0), mix('skin', '8c2f2f', 0.5)); },
  freckles: (p, f) => { for (const [x, y] of [[f.gap, 0], [f.gap + 2, -1], [f.gap + 3, 1], [f.gap + 1, 1]]) p.both(x, f.nose + y - 1, mix('skin', '8a3f22', 0.42)); },
  patch: (p, f) => {
    for (let x = -Math.round(f.rx) + 1; x < f.rx; x++) p.dot(24 + x, f.eye - 2 - Math.round(x * 0.22), LINE);
    p.shape(ellipse(24 + f.gap + 1.5, f.eye + 0.5, 2.6, 2.6), '2b2430');
  },
  glasses: (p, f) => {
    for (let x = -1; x < 4; x++) { p.both(f.gap + x, f.eye - 2, GOLD); p.both(f.gap + x, f.eye + 2, GOLD); }
    for (const y of [-1, 1]) p.both(f.gap - 1, f.eye + y, GOLD); for (let y = -1; y < 2; y++) p.both(f.gap + 3, f.eye + y, GOLD); for (let x = 0; x < f.gap - 1; x++) p.both(x, f.eye - 1, GOLD);
  },
  earrings: (p, f) => [GOLD, GOLD, mix(GOLD, 'ffffff', 0.5)].forEach((c, k) => p.both(Math.round(f.rx), Math.round(f.cy) + 3 + k, c)),
  paint: (p, f) => { for (let k = 0; k < 3; k++) { p.both(f.gap + 1, f.nose - 1 + k, 'trim'); p.both(f.gap + 3, f.nose - 1 + k, 'trim'); } },
  // For whoever isn't an adventurer
  soot: (p, f) => p.dots([[24 + f.gap + 1, f.nose], [24 + f.gap + 2, f.nose], [24 + f.gap + 2, f.nose + 1], [23 - f.gap - 2, f.nose + 2], [23 - f.gap - 1, f.nose + 2], [21, f.h + 6], [22, f.h + 6]], mix('skin', '2b2430', 0.5)),
  flour: (p, f) => p.dots([[24 + f.gap + 2, f.nose], [24 + f.gap + 3, f.nose + 1], [24 + f.gap + 2, f.nose + 1], [23, f.nose], [23 - f.gap - 2, f.nose - 1]], mix('skin', 'ffffff', 0.65)),
  quill: (p, f) => { p.shape(poly([[24 + f.rx - 1, f.cy - 1], [24 + f.rx + 3, f.cy - 8], [24 + f.rx + 7, f.cy - 12], [24 + f.rx + 6, f.cy - 6], [24 + f.rx + 1.4, f.cy]]), WHITE); },
  monocle: (p, f) => { for (const [x, y] of [[-1, -1], [-1, 0], [-1, 1], [0, -2], [1, -2], [2, -2], [3, -1], [3, 0], [3, 1], [0, 2], [1, 2], [2, 2]]) p.dot(24 + f.gap + x, f.eye + y, GOLD); for (let y = 2; y < 8; y++) p.dot(24 + f.gap + 3 + (y > 4 ? 1 : 0), f.eye + y, mix(GOLD, LINE, 0.25)); },
  mole: (p, f) => p.dot(24 + f.gap + 1, f.mouth - 1, mix('skin', LINE, 0.75)),
  pipe: (p, f) => { for (let x = 1; x < 7; x++) p.dot(24 + x, f.mouth + (x > 3 ? 1 : 0), WOOD); p.shape(poly([[30, f.mouth - 2], [34, f.mouth - 2], [33.4, f.mouth + 3], [30.6, f.mouth + 3]]), WOOD); p.dots([[31, f.mouth - 3], [32, f.mouth - 3]], RED); p.dots([[32, f.mouth - 6], [33, f.mouth - 8], [32, f.mouth - 10]], 'd8d4dc'); },
  stalk: (p, f) => { for (let x = 1; x < 9; x++) p.dot(24 + x, f.mouth - (x >> 1), 'd9b45f'); p.dots([[32, f.mouth - 5], [33, f.mouth - 5], [33, f.mouth - 4], [34, f.mouth - 6]], GOLD); },
  flower: (p, f) => { const x = Math.round(24 + f.rx - 1), y = Math.round(f.cy - 5); p.dots([[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1], [x - 2, y], [x + 2, y], [x, y - 2], [x, y + 2], [x - 1, y - 1], [x + 1, y + 1], [x - 1, y + 1], [x + 1, y - 1]], 'trim'); p.dot(x, y, GOLD); },
  // The mark of Hiromi's mask
  mask: (p, f) => { for (let x = 0; x < f.rx - 1; x++) { p.both(x, f.eye - 5, 'a8805a'); p.both(x, f.eye + 2, mix('a8805a', LINE, 0.2)); } for (let y = -5; y < 3; y++) p.both(Math.round(f.rx) - 1, f.eye + y, 'a8805a'); p.both(0, f.eye - 4, 'a8805a'); p.both(0, f.eye - 3, 'a8805a'); },
};

const named = (group: string, list: Record<string, Drawing>): [string, Drawing][] => Object.entries(list).map(([k, d]) => [`${group}/${k}`, d]);
const ALL: [string, Drawing][] = [
  ['backdrop', backdrop], ...named('hair-back', HAIR_BACK), ...named('hat-back', HATS_BACK), ...named('body', Object.fromEntries(Object.entries(CLOTHES).map(([k, d]) => [k, body(d)]))), ...named('gear', GEAR), ...named('tool', TOOLS), ...named('work', WORK), ['veins', VEINS], ...named('ears', EARS),
  ['head', (p, f) => p.shape(f.skull, 'skin', true, [-0.6, -0.5])], ...['plain', 'narrow', 'wide'].flatMap((cut) => MOODS.map((m): [string, Drawing] => [`eyes/${cut}/${m}`, eyes(cut, m)])), ...named('nose', NOSES), ...named('beard', BEARDS),
  ...MOODS.map((m): [string, Drawing] => [`mouth/${m}`, mouth(m)]), ['teeth', TEETH], ...named('age', AGES), ...named('extra', EXTRAS), ...named('hair', HAIR), ...named('hair-over', HAIR_OVER), ...named('hat', HATS),
];
/** In which order the parts lie on each other. */
export const ORDER = ['backdrop', 'tool', 'hair-back', 'hat-back', 'body', 'veins', 'work', 'gear', 'ears', 'head', 'nose', 'age', 'eyes', 'beard', 'mouth', 'teeth', 'extra', 'hair', 'hair-over', 'hat'];
/** Drawn for one head only, because only somebody of the lore wears it. */
const RARE = /^(hat\/(witch|stinger)|gear\/(spikes|collar)|extra\/mask|hair(-back)?\/curls)$/;
const FOR_MEN = /^beard\//;
/** What no child has. */
const GROWN = /^(gear|tool|work|age|beard|hat\/(guard-|helmet|chef|miner|plume|beads|feather))|^extra\/(scar|nose-scar|patch|soot|flour|quill|monocle|pipe)/;

/** Every part of every head: "plain-f/hair/braid" -> its pixels. */
export function draw(): Map<string, Map<number, Ink>> {
  const out = new Map<string, Map<number, Ink>>(), put = (h: Head, name: string, d: Drawing) => { const p = new Part(); d(p, measure(h)); if (p.px.size) out.set(`${h.id}/${name}`, p.px); };
  for (const h of HEADS) for (const [name, d] of ALL) {
    if (RARE.test(name) || (FOR_MEN.test(name) && h.woman)) continue;
    if (name === 'ears/human' && ['giant', 'lean', 'small'].includes(h.build)) continue;
    if (h.build === 'child' && GROWN.test(name)) continue;
    put(h, name, d);
  }
  for (const h of ONLY) for (const [name, d] of ALL) if (h.parts.test(name)) put(h, name, d);
  return out;
}
