// The scenery: what the ground is at every spot of the world map (sea, river, reeds, forest, desert, mountain, …), traced
// from Deovandski's map into drafts/scenery.json, so the city views draw each place's real surroundings.
//
//   node tools/scenery.ts --lore ../husbandoutworld            trace it again, after the map's picture (in HusbandOutWorld) or the zones change
//   node tools/scenery.ts --lore ../husbandoutworld --look x.png   and draw what was read, to compare it with the map
//
// It reads two pictures of the same map, because each one covers something: World Map Metadata.png has his notes and roads
// written over it, and World Map (No Names).png has the towns standing on it. A spot is read by its colour from whichever
// shows it; what both cover, and the clouds over the Endless Forest, is filled in from its zone and from what is beside it.
// The file's format is at the top of src/atlas/pixel/scenery.ts. Never edit it by hand: run this again.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import type { Point } from '../src/atlas/model.ts';
import { Mask } from '../src/atlas/pixel/canvas.ts';
import { CELL, LETTERS, pack, type Ground } from '../src/atlas/pixel/scenery.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  args = process.argv.slice(2);
const after = (flag: string) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
const lore = after('--lore'),
  look = after('--look');
if (!lore) {
  console.error('Say where the HusbandOutWorld clone is: node tools/scenery.ts --lore ../husbandoutworld');
  process.exit(1);
}
const MAPS = 'Legacy/Behind The Scenes/Illustrations/World Map/',
  NOTES = 'World Map Metadata.png',
  PLAIN = 'World Map (No Names).png';
const W = 4000,
  H = 2000,
  N = W * H;

const roads = JSON.parse(fs.readFileSync(path.join(ROOT, 'world/world-map.json'), 'utf8')) as {
  circles: { id: number; x: number; y: number }[];
  routes: { ids: number[] }[];
};
const { zones } = JSON.parse(fs.readFileSync(path.join(ROOT, 'world/zones.json'), 'utf8')) as {
  zones: { id: string; kind: string; shapes: Point[][] }[];
};
const zoneAt = new Uint8Array(N).fill(255);
zones.forEach((z, n) => {
  // Rings of one zone: its outline, then holes and other pieces. Counting all of them together handles both.
  const count = new Uint8Array(N);
  for (const ring of z.shapes) {
    const m = new Mask(W, H).area(ring);
    for (let i = 0; i < N; i++) count[i] ^= m.on[i];
  }
  for (let i = 0; i < N; i++) if (count[i]) zoneAt[i] = n;
});
const zoneOf = (i: number) => zones[zoneAt[i]] ?? { id: '', kind: '' };

const UNKNOWN = 0,
  is = (k: Ground) => LETTERS.indexOf(k) + 1,
  WATER = is('w');
/** Where reeds and lily pads grow on the water: Fost Run, the Cruro swamps, and the arm of the delta that ends at Sanbi. */
const wetland = new Mask(
  W,
  H,
  zoneAt.map((z) => (['fost-run', 'cruro-swamps'].includes(zones[z]?.id) ? 1 : 0)),
)
  .grow(10)
  .area([
    [2420, 850],
    [2620, 850],
    [2625, 935],
    [2575, 935],
    [2540, 905],
    [2495, 920],
    [2500, 962],
    [2428, 968],
    [2422, 930],
  ]);
/** Spots the pictures can't tell by colour, because a note, a town or a lighthouse is drawn over them. */
const PATCHES: { ground: Ground; at: Point[]; only?: Ground[]; why: string }[] = [
  {
    ground: 'w',
    at: [
      [2630, 980],
      [2656, 1000],
      [2676, 1035],
      [2682, 1100],
      [2654, 1100],
      [2642, 1044],
      [2622, 1004],
    ],
    why: "the delta's mouth, under Fastwater's lighthouse",
  },
  {
    ground: 'g',
    at: [
      [2378, 996],
      [2414, 996],
      [2414, 1052],
      [2378, 1052],
    ],
    only: ['w'],
    why: 'the number of people under Sanbi',
  },
  {
    ground: 'g',
    at: [
      [2210, 205],
      [2330, 205],
      [2330, 312],
      [2210, 312],
    ],
    only: ['c', 't', 'e', 'f'],
    why: "Tolerideme's island, under its streets",
  },
  {
    ground: 'g',
    at: [
      [1690, 780],
      [1860, 780],
      [1860, 910],
      [1690, 910],
    ],
    only: ['c', 'e', 'w'],
    why: 'Forway',
  },
  {
    ground: 'k',
    at: [
      [2660, 260],
      [2820, 260],
      [2820, 430],
      [2660, 430],
    ],
    only: ['c'],
    why: 'the grey peaks by Wingarest',
  },
  {
    ground: 'g',
    at: [
      [1390, 1090],
      [1640, 1090],
      [1640, 1330],
      [1390, 1330],
    ],
    only: ['c', 'k', 'l'],
    why: "Deltacross's islands, under its streets",
  },
  {
    ground: 'i',
    at: [
      [1230, 742],
      [1246, 744],
      [1230, 768],
      [1212, 796],
      [1198, 790],
      [1214, 764],
    ],
    only: ['m'],
    why: 'the thin streaks of snow on the crest south-west of Old Fuhrair',
  },
];
/** Aldemeri: its straight channels are in its layout (drafts/layouts/aldemeri.json), so only the river is read here. */
const CHANNELS = [2700, 740, 2900, 872];
/** The lighthouses drawn on both pictures (the middle of each): what is under one is read from beside it. */
const LIGHTHOUSES: Point[] = [
  [1906, 1050],
  [2220, 986],
  [2420, 1076],
  [2528, 824],
  [2660, 1060],
  [1704, 1204],
  [2570, 1428],
  [2374, 1516],
  [2278, 1760],
  [2886, 1246],
  [3090, 1180],
  [3482, 1246],
  [1516, 1476],
  [1486, 1704],
  [1220, 1626],
  [1242, 1894],
  [3406, 336],
  [3304, 724],
  [3054, 874],
];

/** How much colour snow may have, and how wide a gap in it is only a shadow, a rock or a house, in units of the map. */
const SNOW = 0.24,
  GAP = 14;

/** What a colour of the map is. The zone tells apart what has the same colour: a beach and a mountain, a cloud and snow. */
function read(r: number, g: number, b: number, i: number): number {
  const { id, kind } = zoneOf(i),
    max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    v = max / 255,
    s = max ? (max - min) / max : 0;
  const d = max - min || 1,
    h = ((max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360;
  const foggy = id === 'endless-forest' || id === 'endlessboil',
    hills = /mountains/.test(id),
    sands = /desert|oasis|^midridge$/.test(id),
    rocky = id === 'nari-mountains' || (/freeish|woodland/.test(id) && id !== 'woodland-lakes');
  if (id === 'boiling-lake') return is('b');
  if (s > 0.96 && v > 0.55) return UNKNOWN; // his notes: pure red, magenta, yellow, light blue
  if (v < 0.09) return UNKNOWN; // his roads and lines
  if (h > 192 && h < 228 && s > 0.33 && s < 0.68 && v > 0.27) return WATER;
  if (h > 285 && s > 0.38 && v > 0.22 && !foggy) return is('t');
  if (h > 100 && h < 192 && s > 0.17 && s < 0.55 && v < 0.78 && wetland.on[i] && !foggy && !rocky) return is('l');
  if (id === 'hifuna') return is('h');
  if (h > 66 && h < 110 && s > 0.6) return is(sands ? 's' : 'f');
  if (foggy) return s < 0.22 && v < 0.62 ? is('a') : UNKNOWN;
  if (s < SNOW && v > 0.72 && hills && !rocky) return is('i');
  if (v > 0.56 && hills && !rocky && (s < 0.14 || (h > 150 && h < 250 && s < 0.33))) return is('i'); // snow in the shade
  if (h > 18 && h < 56 && s > 0.38 && v > 0.8 && (sands || hills)) return is('d');
  if (h > 52 && h < 192 && s > 0.26) return is(sands ? 's' : 'g');
  if (s < 0.24 && v > 0.18 && v < 0.75) return is(rocky ? 'k' : hills ? 'm' : kind === 'forest' ? 'g' : 'c');
  if (h > 8 && h < 58 && s > 0.2) return is(hills && !rocky ? 'm' : sands ? 'd' : /plains/.test(id) ? 'c' : 'e');
  return UNKNOWN;
}

const file = async (name: string, kernel: 'nearest' | 'cubic') =>
  sharp(path.join(lore, MAPS, name), { limitInputPixels: false })
    .removeAlpha()
    .resize(W, H, { fit: 'fill', kernel })
    .raw()
    .toBuffer();
const [notes, plain] = [await file(NOTES, 'nearest'), await file(PLAIN, 'cubic')];
let ground = new Uint8Array(N);
for (let i = 0; i < N; i++)
  ground[i] =
    read(notes[i * 3], notes[i * 3 + 1], notes[i * 3 + 2], i) ||
    read(plain[i * 3], plain[i * 3 + 1], plain[i * 3 + 2], i);
for (const [x, y] of LIGHTHOUSES)
  for (let j = y - 62; j < y + 48; j++)
    for (let i = x - 23; i < x + 23; i++) if (Math.abs(i - x) < 12 || j > y - 46) ground[j * W + i] = UNKNOWN;

// The roads: bare earth and stones along them are the road, not the ground.
{
  const circle = new Map(roads.circles.map((c) => [c.id, [c.x, c.y] as Point])),
    along = new Mask(W, H);
  for (const { ids } of roads.routes)
    along.line(
      ids.map((n) => circle.get(n)).filter((p): p is Point => !!p),
      30,
    );
  for (let i = 0; i < N; i++)
    if (
      along.on[i] &&
      (ground[i] === is('c') || ground[i] === is('e') || ground[i] === is('k')) &&
      !/mountains|desert|sea|coast/.test(zoneOf(i).id)
    )
      ground[i] = UNKNOWN;
}
{
  // Aldemeri's channels: water only a few spots high.
  const [x0, y0, x1, y1] = CHANNELS;
  for (let x = x0; x < x1; x++)
    for (let y = y0; y < y1; y++) {
      if (ground[y * W + x] !== WATER && ground[y * W + x] !== is('l')) continue;
      let end = y;
      while (end < y1 && (ground[end * W + x] === WATER || ground[end * W + x] === is('l'))) end++;
      if (end - y < 6) for (let k = y; k < end; k++) ground[k * W + x] = is('g');
      y = end;
    }
}

/** Fills what nothing says with what is nearest to it. */
function fill(): void {
  const from = new Int32Array(N).fill(-1);
  let edge: number[] = [];
  for (let i = 0; i < N; i++)
    if (ground[i]) {
      from[i] = i;
      const x = i % W;
      if (
        (x && !ground[i - 1]) ||
        (x < W - 1 && !ground[i + 1]) ||
        (i >= W && !ground[i - W]) ||
        (i < N - W && !ground[i + W])
      )
        edge.push(i);
    }
  while (edge.length) {
    const next: number[] = [];
    for (const i of edge) {
      const x = i % W;
      for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
        if (j >= 0 && j < N && from[j] < 0) {
          from[j] = from[i];
          ground[j] = ground[from[i]];
          next.push(j);
        }
    }
    edge = next;
  }
}
// Under the clouds: forest, or ash around the Boiling Lake.
for (let i = 0; i < N; i++)
  if (!ground[i]) {
    const { id } = zoneOf(i);
    if (id === 'endless-forest') ground[i] = is('f');
    else if (id === 'endlessboil') ground[i] = is('a');
  }
fill();

/** The pieces of one ground: which piece each spot is in, and each piece's spots. */
function pieces(inside: (i: number) => boolean): number[][] {
  const seen = new Uint8Array(N),
    out: number[][] = [];
  for (let s = 0; s < N; s++) {
    if (seen[s] || !inside(s)) continue;
    const list = [s];
    seen[s] = 1;
    for (let k = 0; k < list.length; k++) {
      const i = list[k],
        x = i % W;
      for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
        if (j >= 0 && j < N && !seen[j] && inside(j)) {
          seen[j] = 1;
          list.push(j);
        }
    }
    out.push(list);
  }
  return out;
}
const wet = (i: number) => ground[i] === WATER || ground[i] === is('l') || ground[i] === is('b');
// Letters of his notes over the sea and trunks between the trees: too small to be anything.
for (const p of pieces((i) => !wet(i))) if (p.length < 60) for (const i of p) ground[i] = WATER;
for (const p of pieces(wet)) if (p.length < 26) for (const i of p) ground[i] = UNKNOWN;
fill();
// The land, evened out: what most of the ground around a spot is. The trees and houses drawn on it are not the ground.
{
  const R = 6,
    best = new Uint16Array(N),
    now = ground.slice();
  for (let k = 1; k <= LETTERS.length; k++) {
    if (k === WATER || k === is('l') || k === is('b')) continue;
    const sum = new Uint32Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) {
      let row = 0;
      for (let x = 0; x < W; x++) {
        row += ground[y * W + x] === k ? 1 : 0;
        sum[(y + 1) * (W + 1) + x + 1] = sum[y * (W + 1) + x + 1] + row;
      }
    }
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (wet(i)) continue;
        const x0 = Math.max(0, x - R),
          x1 = Math.min(W, x + R + 1),
          y0 = Math.max(0, y - R),
          y1 = Math.min(H, y + R + 1);
        const n = sum[y1 * (W + 1) + x1] - sum[y0 * (W + 1) + x1] - sum[y1 * (W + 1) + x0] + sum[y0 * (W + 1) + x0];
        if (n > best[i]) {
          best[i] = n;
          now[i] = k;
        }
      }
  }
  ground = now;
}
// The snow along a crest is one (Deovandski, 2027-01-02: "the "snow" area has an intrusion from a "brow" area which should
// not happen"): fill what snow lies on both sides of, and leave out the flecks that are left beside it.
{
  const closed = new Mask(
    W,
    H,
    ground.map((k) => (k === is('i') ? 1 : 0)),
  )
    .grow(GAP)
    .shrink(GAP);
  for (let i = 0; i < N; i++)
    if (closed.on[i] && !wet(i) && /^fuhrair-mountains/.test(zoneOf(i).id)) ground[i] = is('i');
  // and a sunny fleck in the rock is no desert
  for (const p of pieces((i) => ground[i] === is('d') && /^fuhrair-mountains/.test(zoneOf(i).id)))
    if (p.length < 1200) for (const i of p) ground[i] = is('m');
  for (const p of pieces((i) => ground[i] === is('i'))) if (p.length < 400) for (const i of p) ground[i] = is('m');
}
for (const { ground: k, at, only } of PATCHES) {
  const m = new Mask(W, H).area(at);
  for (let i = 0; i < N; i++) if (m.on[i] && (!only || only.some((o) => ground[i] === is(o)))) ground[i] = is(k);
}
// Rivers go on under the trees drawn over them: join the pieces of one that nearly touch.
{
  const rivers = pieces(
      (i) =>
        ground[i] === WATER &&
        !/ponds|oasis|desert|sea|water|midridge/.test(zoneOf(i).id) &&
        !(i % W > CHANNELS[0] && i % W < CHANNELS[2] && i / W > CHANNELS[1] && i / W < CHANNELS[3]),
    ).filter((p) => p.length > 30),
    owner = new Int32Array(N).fill(-1);
  rivers.forEach((p, n) => {
    for (const i of p) owner[i] = n;
  });
  const joined: [number, number][] = [];
  rivers.forEach((p, n) => {
    const near = new Map<number, [number, number, number]>();
    for (const i of p) {
      const x = i % W,
        y = (i / W) | 0;
      for (let dy = -18; dy <= 18; dy += 1)
        for (let dx = -18; dx <= 18; dx += 1) {
          const X = x + dx,
            Y = y + dy;
          if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
          const o = owner[Y * W + X],
            d = dx * dx + dy * dy;
          if (o < 0 || o === n || d > 320) continue;
          if (!near.has(o) || near.get(o)![0] > d) near.set(o, [d, i, Y * W + X]);
        }
    }
    if (p.length < 6000)
      for (const [, i, j] of [...near.values()].sort((a, b) => a[0] - b[0]).slice(0, 2)) joined.push([i, j]);
  });
  const m = new Mask(W, H);
  for (const [i, j] of joined)
    m.line(
      [
        [i % W, (i / W) | 0],
        [j % W, (j / W) | 0],
      ],
      4,
    );
  for (let i = 0; i < N; i++) if (m.on[i]) ground[i] = WATER;
}

// One letter for each square of CELL x CELL; thin rivers keep their water.
const w = W / CELL,
  h = H / CELL,
  rows: string[] = [],
  small = new Uint8Array(w * h);
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const count = new Uint8Array(LETTERS.length + 1);
    for (let j = 0; j < CELL; j++) for (let i = 0; i < CELL; i++) count[ground[(y * CELL + j) * W + x * CELL + i]]++;
    let k = 1;
    for (let n = 2; n < count.length; n++) if (count[n] > count[k]) k = n;
    if (count[WATER] * 2 >= CELL * CELL) k = WATER;
    small[y * w + x] = k;
  }
}
// Under a lighthouse the ground was filled in from beside it, in straight strips: round those off.
for (let turn = 0; turn < 4; turn++)
  for (const [lx, ly] of LIGHTHOUSES) {
    const was = small.slice();
    for (let y = (ly - 80) >> 1; y < (ly + 64) >> 1; y++)
      for (let x = (lx - 40) >> 1; x < (lx + 40) >> 1; x++) {
        const count = new Uint8Array(LETTERS.length + 1);
        let k = was[y * w + x];
        for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) count[was[Math.min(h - 1, y + j) * w + x + i]]++;
        count.forEach((n, l) => {
          if (n > count[k]) k = l;
        });
        small[y * w + x] = k;
      }
  }
for (let y = 0; y < h; y++)
  rows.push(pack(Array.from(small.subarray(y * w, y * w + w), (k) => LETTERS[k - 1]).join('')));
const sha = (name: string) =>
  createHash('sha256')
    .update(fs.readFileSync(path.join(lore, MAPS, name)))
    .digest('hex');
const about = [
  "What the ground is at every spot of the world map, traced from Deovandski's map by tools/scenery.ts. Never edit it by hand: run that again when the map's picture or the zones change.",
  'The city views (src/atlas/pixel/) draw what is around each town from it: the coast, the rivers, the reeds, the forest, the mountains.',
  `One row a line, ${CELL} map units a letter each way, repeated letters as a number and the letter: 12w3f is 12 of water and 3 of forest. The letters are in src/atlas/pixel/scenery.ts.`,
];
fs.writeFileSync(
  path.join(ROOT, 'drafts/scenery.json'),
  `{\n "_about": [\n${about.map((a) => `  ${JSON.stringify(a)}`).join(',\n')}\n ],\n "from": ${JSON.stringify({ [NOTES]: sha(NOTES), [PLAIN]: sha(PLAIN) })},\n "cell": ${CELL},\n "rows": [\n${rows.map((r) => `  "${r}"`).join(',\n')}\n ]\n}\n`,
);
console.log('drafts/scenery.json is written. Now run `npm run views`.');

if (look) {
  const COLOURS: Record<Ground, number> = {
    w: 0x2b7bd0,
    b: 0xa8e6e0,
    l: 0x3a9a7a,
    f: 0x2f7a30,
    t: 0xe040c0,
    g: 0xa8d060,
    s: 0xc8c860,
    d: 0xf6d080,
    m: 0xa06a3a,
    i: 0xffffff,
    k: 0x808080,
    c: 0x6a5a30,
    e: 0xc8a060,
    h: 0x9a8a60,
    a: 0x504848,
  };
  const out = Buffer.alloc(w * h * 3);
  small.forEach((k, i) => out.writeUIntBE(COLOURS[LETTERS[k - 1] as Ground], i * 3, 3));
  await sharp(out, { raw: { width: w, height: h, channels: 3 } })
    .png()
    .toFile(look);
}
