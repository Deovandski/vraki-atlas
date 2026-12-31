// Sanbi Castle, from Deovandski's floor plans (Kingdoms.md › Sanbi's Castle, pictures 43 to 48) and Volumes 1 and 2: its grounds inside
// the wall, and the two floors of the castle. The floors of its towers are in tower.ts. Seen from above, with the walls' fronts showing, on a grid of 4 pixels a cell.
// The rooms, doors and furniture were laid out with the Sinoi the Fisherman project, so the two fit each other to the pixel.
// What stands on the floors, and how large it is, is models/places/ (.claude/rules/models.md): it is only drawn here.
import first from '../../../models/places/sanbi-castle-1.json' with { type: 'json' };
import second from '../../../models/places/sanbi-castle-2.json' with { type: 'json' };
import stairs from '../../../models/shapes/castle-staircase.json' with { type: 'json' };
import type { Box, Place, Shape, Thing, Tube } from '../../models/model.ts';
import { surfaceOf, type Surface } from '../../models/rooms.ts';
import type { Point } from '../model.ts';
import type { Canvas } from './canvas.ts';

export const CELL = 4, COLS = 160, ROWS = 100;
/** `#` is a wall. The rest can be walked on: w wood, s stone, b bath tiles, c carpet, g grass, p path, and 0 to 9 the rooms of the castle's house. */
export type Grid = string[][];
export interface Drawn { grid: Grid; lamps: Point[] }

export const noise = (x: number, y: number) => ((Math.imul(x * 73 + 11, 19349663) ^ Math.imul(y * 151 + 7, 83492791)) >>> 8) % 100;
const part = (c: string, i: number) => parseInt(c.slice(i, i + 2), 16);
/** A rectangle by its corner and its size. A colour of eight digits is seen through, like a shadow. */
export function rect(c: Canvas, x: number, y: number, w: number, h: number, colour: string): void {
  const X = Math.round(x), Y = Math.round(y), [W, H] = [Math.round(w), Math.round(h)];
  if (W < 1 || H < 1) return;
  if (colour.length < 8) { c.box(X, Y, X + W - 1, Y + H - 1, colour); return; }
  const a = part(colour, 6) / 255, over = [part(colour, 0), part(colour, 2), part(colour, 4)];
  const mix = (n: number, k: number) => Math.round(n * (1 - a) + over[k] * a);
  for (let j = Y; j < Y + H; j++) for (let i = X; i < X + W; i++) c.blend(i, j, (old) => (mix(old >> 16, 0) << 16) | (mix((old >> 8) & 255, 1) << 8) | mix(old & 255, 2));
}

const WALL = { face: ['c9d3d8', 'e4e8e4', 'f6f4ea'], top: '3b6f96', edge: '274e70' };
const GROUND: Record<string, [string, string, string]> = {
  w: ['a9764a', 'b38052', '96653d'], s: ['d8d2c0', 'e1dccb', 'c6bfab'], b: ['9fc4d6', 'b0d1e0', '8bb3c7'], c: ['7d3345', '8a3b4e', '6b2a3b'],
  g: ['5a9a45', '64a54d', '4f8c3d'], p: ['d9bd8b', 'e2c898', 'c9ab78'],
};
/** The ground and the walls of a grid: white plaster fronts with blue tops. `floors` is what lies in the rooms 0 to 9, and `foot` the colour at the foot of a wall. `walls` is the plaster of those rooms. */
export function tiles(c: Canvas, g: Grid, floors: Surface[] = [], foot = WALL.edge, walls: string[] = []): void {
  const open = (x: number, y: number) => (g[y]?.[x] ?? '#') !== '#';
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const k = g[y][x], X = x * CELL, Y = y * CELL;
    if (k !== '#') {
      const own = floors[Number(k)], n = noise(x, y), [plain, light, dark] = own ? [own.colour, shade(own.colour, 1.06), shade(own.colour, 0.89)] : GROUND[k];
      rect(c, X, Y, 4, 4, n < 62 ? plain : n < 88 ? light : dark);
      if (own ? own.look === 'planks' : k === 'w') { rect(c, X, Y + 3, 4, 1, dark); if ((x + (y % 3) * 5) % 11 === 0) rect(c, X, Y, 1, 3, dark); }
      if (own ? own.look === 'tiles' : k === 's' || k === 'b') { if (x % 4 === 0) rect(c, X, Y, 1, 4, dark); if (y % 4 === 0) rect(c, X, Y, 4, 1, dark); }
      if (own?.pattern && x % 4 === 2 && y % 4 === 2) { rect(c, X, Y - 1, 1, 3, own.pattern.colour); rect(c, X - 1, Y, 3, 1, own.pattern.colour); }
      if (!open(x, y - 1)) rect(c, X, Y, 4, 3, '00000038');
      if (!open(x - 1, y)) rect(c, X, Y, 1, 4, '00000030');
      continue;
    }
    const up = [1, 2, 3].find((i) => open(x, y + i));
    if (up) { const own = walls[Number(g[y + up][x])]; rect(c, X, Y, 4, 4, own && own !== WALL.face[2] ? shade(own, [0.82, 0.93, 1][up - 1]) : WALL.face[up - 1]); if (up === 1) rect(c, X, Y + 3, 4, 1, g[y + 1][x] === 'g' ? WALL.edge : foot); if ((x + up * 2) % 5 === 0) rect(c, X, Y, 1, 4, '0000001c'); if (up === 3) rect(c, X, Y, 4, 1, 'ffffff30'); continue; }
    const by = [-1, 0, 1, 2, 3, 4, 5].some((j) => [-1, 0, 1].some((i) => open(x + i, y + j)));
    rect(c, X, Y, 4, 4, by ? WALL.top : WALL.edge);
    if (by && noise(x, y) > 85) rect(c, X, Y, 2, 1, 'ffffff1e');
  }
}

// ---- What stands in the rooms, each one by its top left corner; people by their feet.
export const chest = (c: Canvas, x: number, y: number, w: number, h: number, top: string, front: string, d = 5) => { rect(c, x + 2, y + h, w, 3, '00000030'); rect(c, x, y, w, h - d, top); rect(c, x, y + h - d, w, d, front); rect(c, x, y, w, 1, 'ffffff40'); };
export const BOOKS = ['b8433a', '3b7a57', 'd9a441', '3a5fa8', 'e8dfc6'], JARS = ['c94f4f', '7ec06a', 'd9a441', '7e6bc4'], WOOD = '6b4326';
export const THINGS = {
  table: (c: Canvas, x: number, y: number, w = 40, h = 16) => { chest(c, x, y, w, h, 'c48a52', '7e4f2a'); rect(c, x + 2, y + 2, w - 4, 1, 'd9a26a'); },
  desk: (c: Canvas, x: number, y: number, w = 34, h = 16) => { chest(c, x, y, w, h, '8f5a34', '5f3a20', 7); rect(c, x + 5, y + 2, 9, 6, 'f5efda'); rect(c, x + 6, y + 4, 6, 1, '8b9bb4'); rect(c, x + 18, y + 3, 7, 5, 'e6dcc0'); rect(c, x + w - 6, y + 2, 2, 5, '2b4a86'); },
  shelf: (c: Canvas, x: number, y: number, w = 30, h = 20) => { chest(c, x, y, w, h, '7a4b2a', '5a351c', 14); for (let i = 2; i < w - 3; i += 3) { rect(c, x + i, y + h - 13, 2, 5, BOOKS[(i * 7 + x) % 5]); rect(c, x + i, y + h - 6, 2, 5, BOOKS[(i * 5 + x + 2) % 5]); } },
  bed: (c: Canvas, x: number, y: number, w = 28, h = 40) => { chest(c, x, y, w, h, '3f78a8', '2a5479', 4); rect(c, x + 2, y + h - 14, w - 4, 8, 'f6f4ea'); rect(c, x + 3, y + 8, w - 6, 1, '5b8fb5'); rect(c, x, y, w, 2, WOOD); },
  couch: (c: Canvas, x: number, y: number, w = 34, h = 16, k = 'a8443f') => { chest(c, x, y, w, h, k, '7a2f2c', 4); rect(c, x, y, w, 4, 'c35c54'); rect(c, x, y, 4, h, '8d3834'); rect(c, x + w - 4, y, 4, h, '8d3834'); },
  crate: (c: Canvas, x: number, y: number, w = 14, h = 14) => { chest(c, x, y, w, h, 'b98d55', '8a6235', 7); rect(c, x + 1, y + h - 6, w - 2, 1, '5f3a20'); rect(c, x + (w >> 1), y + h - 7, 1, 7, '5f3a20'); },
  barrel: (c: Canvas, x: number, y: number) => { rect(c, x + 1, y + 12, 12, 3, '00000030'); rect(c, x + 1, y, 10, 13, '8a5a30'); rect(c, x + 1, y, 10, 4, 'a9764a'); for (const j of [5, 9]) rect(c, x, y + j, 12, 1, '474052'); },
  rug: (c: Canvas, x: number, y: number, w = 60, h = 30, k = '2f6ea5') => { rect(c, x, y, w, h, 'e9d7a6'); rect(c, x + 2, y + 2, w - 4, h - 4, k); rect(c, x + 5, y + 5, w - 10, h - 10, 'e9d7a655'); for (let i = 1; i < w; i += 4) for (const j of [-1, h]) rect(c, x + i, y + j, 1, 1, 'e9d7a6'); },
  mannequin: (c: Canvas, x: number, y: number, k = 'd7638b') => { rect(c, x + 1, y + 13, 7, 2, '00000030'); rect(c, x + 3, y, 3, 3, 'e8dfc6'); rect(c, x + 1, y + 3, 7, 6, k); rect(c, x, y + 8, 9, 3, k); rect(c, x + 4, y + 11, 1, 3, '5f3a20'); },
  fire: (c: Canvas, x: number, y: number, w = 22, h = 22) => { rect(c, x, y, w, h, 'a7a294'); rect(c, x + 3, y + 6, w - 6, h - 6, '33261f'); rect(c, x + 6, y + 13, w - 12, 9, 'e0672a'); rect(c, x + 8, y + 16, w - 16, 6, 'ffd166'); rect(c, x - 1, y, w + 2, 3, 'c9c4b4'); },
  /** Steps that go up, lighter as they rise, or `down`, into the dark. */
  stairs: (c: Canvas, x: number, y: number, w = 40, h = 28, down = false) => { for (let i = 0; i < h; i += 4) { const s = down ? Math.max(40, 210 - i * 5) : Math.min(248, 120 + i * 4); rect(c, x, y + i, w, 4, [s, s - 8, s - 22].map((n) => n.toString(16).padStart(2, '0')).join('')); rect(c, x, y + i + 3, w, 1, '00000050'); } rect(c, x - 2, y, 2, h, '5f3a20'); rect(c, x + w, y, 2, h, '5f3a20'); },
  tub: (c: Canvas, x: number, y: number) => { chest(c, x, y, 30, 18, 'f6f4ea', 'c9d3d8'); rect(c, x + 4, y + 3, 22, 8, '6fb7d8'); rect(c, x + 6, y + 4, 6, 1, 'e2f6fd'); },
  toilet: (c: Canvas, x: number, y: number) => { chest(c, x, y, 10, 12, 'f6f4ea', 'c9d3d8', 4); rect(c, x + 2, y + 2, 6, 4, '6fb7d8'); },
  board: (c: Canvas, x: number, y: number, w = 40, h = 18) => { rect(c, x, y, w, h, WOOD); rect(c, x + 2, y + 2, w - 4, h - 4, '2f4a3c'); for (let i = 5; i < w - 8; i += 6) for (const j of [5, 11]) rect(c, x + i, y + j + (i % 3), 4, 1, 'eef6e8'); },
  map: (c: Canvas, x: number, y: number, w = 34, h = 13) => { rect(c, x - 1, y - 1, w + 2, h + 2, WOOD); rect(c, x, y, w, h, '3f83b5'); rect(c, x + 4, y + 2, 13, 8, '69a552'); rect(c, x + 13, y + 4, 12, 6, 'd9bd8b'); rect(c, x + 27, y + 3, 3, 3, '69a552'); },
  pane: (c: Canvas, x: number, y: number, w = 14) => { rect(c, x, y, w, 9, WALL.top); rect(c, x + 1, y + 1, w - 2, 7, 'a9def2'); rect(c, x + 2, y + 2, 2, 2, 'e2f6fd'); rect(c, x + (w >> 1), y + 1, 1, 7, WALL.top); },
  jars: (c: Canvas, x: number, y: number, w = 40) => { chest(c, x, y, w, 20, WOOD, '4d2f1a', 14); for (let i = 3; i < w - 4; i += 6) { rect(c, x + i, y + 8, 4, 5, JARS[(i / 3) % 4]); rect(c, x + i, y + 14, 4, 5, JARS[(i / 3 + 2) % 4]); rect(c, x + i, y + 8, 1, 2, 'ffffff80'); } },
  machine: (c: Canvas, x: number, y: number) => { chest(c, x, y, 26, 24, '6d7482', '474e5c', 14); rect(c, x + 4, y + 12, 7, 7, '59d6c5'); rect(c, x + 15, y + 12, 8, 2, 'c94f4f'); rect(c, x + 15, y + 16, 8, 2, 'd9a441'); rect(c, x + 8, y - 6, 4, 6, '474e5c'); },
  bones: (c: Canvas, x: number, y: number) => { rect(c, x, y + 2, 9, 1, 'e8dfc6'); for (const i of [2, 6]) rect(c, x + i, y, 1, 5, 'e8dfc6'); rect(c, x + 11, y, 4, 4, 'e8dfc6'); rect(c, x + 12, y + 1, 1, 1, '2c2636'); },
  /** The long table, with a chair at every plate. */
  feast: (c: Canvas, x: number, y: number, w: number, h: number) => { for (let i = 5; i < h - 9; i += 14) for (const X of [x - 11, x + w + 2]) { rect(c, X, y + i, 9, 9, 'd9a441'); rect(c, X + 2, y + i + 2, 5, 5, 'a8303c'); } chest(c, x, y, w, h, '8f2436', '56131f'); for (let i = 7; i < h - 8; i += 14) { rect(c, x + 3, y + i, 5, 5, 'f6f4ea'); rect(c, x + w - 8, y + i, 5, 5, 'f6f4ea'); if (i % 28 === 7) { rect(c, x + w / 2 - 1, y + i - 1, 2, 5, 'ffd166'); rect(c, x + w / 2 - 1, y + i + 4, 2, 2, 'c98f2f'); } } },
  person: (c: Canvas, x: number, y: number, k = '3a5fa8', skin = 'd99a6c', hair = '2b2230') => { rect(c, x - 3, y, 8, 2, '00000040'); for (const i of [-2, 1]) rect(c, x + i, y - 5, 2, 5, '3b3140'); rect(c, x - 3, y - 11, 7, 7, k); rect(c, x - 2, y - 16, 5, 5, skin); rect(c, x - 2, y - 17, 5, 2, hair); },
  guard: (c: Canvas, x: number, y: number) => { THINGS.person(c, x, y, 'e6e8ee', 'd99a6c', '23202b'); rect(c, x + 5, y - 17, 1, 17, '8a6235'); rect(c, x + 4, y - 20, 3, 3, 'e6e8ee'); },
};
/** A lamp of glowing stone on a stand. */
export const lamp = (c: Canvas, x: number, y: number, lamps: Point[]) => { rect(c, x - 4, y - 6, 13, 13, 'e9fff430'); rect(c, x, y + 4, 5, 9, '5f3a20'); rect(c, x - 1, y - 3, 7, 7, 'e9fff4'); rect(c, x + 1, y - 1, 3, 3, 'b6f0d4'); lamps.push([x + 2, y]); };

// ---- The things of models/places/, drawn as large as they are there.
/** Its top left corner, how wide it is, how far its top goes back, how much of its front shows, its colour, and where it looks. */
type Piece = (c: Canvas, x: number, y: number, w: number, d: number, f: number, k: string | undefined, t: Thing, lamps: Point[], metres: number) => void;
/** A colour, lighter (over 1) or darker. */
export const shade = (k: string, by: number) => [0, 2, 4].map((i) => Math.min(255, Math.round(part(k, i) * by)).toString(16).padStart(2, '0')).join('');
const block = (c: Canvas, x: number, y: number, w: number, d: number, f: number, top: string) => chest(c, x, y, w, d + f, top, shade(top, 0.64), f);
/** The back of a seat is on the side away from where it looks. */
const back = (c: Canvas, x: number, y: number, w: number, h: number, faces: number, n: number, k: string) => { if (faces === 180) rect(c, x, y, w, n, k); else if (faces === 0) rect(c, x, y + h - n, w, n, k); else rect(c, faces === 90 ? x : x + w - n, y, n, h, k); };
/** Rows of small things on the front of a shelf that looks south, and on top of one that doesn't. */
const rows = (c: Canvas, x: number, y: number, w: number, d: number, f: number, colours: string[], south: boolean) => {
  if (south) for (let i = 2; i < w - 3; i += 3) for (const [n, j] of [d + 1, d + 1 + (f >> 1)].entries()) rect(c, x + i, y + j, 2, (f >> 1) - 2, colours[(i * (n ? 5 : 7) + n * 2 + 1) % colours.length]);
  else for (let i = 2; i < (w > d ? w : d) - 3; i += 3) rect(c, w > d ? x + i : x + 2, w > d ? y + 2 : y + i, w > d ? 2 : w - 4, w > d ? d - 3 : 2, colours[(i * 7 + 1) % colours.length]);
};
export const PIECES: Record<string, Piece> = {
  basket: (c, x, y, w, d, f) => { rect(c, x + 1, y + d + f - 2, w, 3, '00000030'); rect(c, x, y + 1, w, d + f - 2, 'a9764a'); for (let j = 3; j < d + f - 2; j += 3) for (let i = (j / 3) % 2 ? 0 : 2; i < w - 1; i += 4) rect(c, x + i, y + j, 2, 1, 'd9b27c'); rect(c, x, y, w, 3, 'd9b27c'); rect(c, x + 2, y + 1, w - 4, 2, 'f6f4ea'); },
  bathtub: (c, x, y, w, d, f, k = 'f6f4ea') => { block(c, x, y, w, d, f, k); rect(c, x + 4, y + 3, w - 8, d - 5, '6fb7d8'); rect(c, x + 6, y + 4, 6, 1, 'e2f6fd'); },
  barrel: (c, x, y, w, d, f, k) => { rect(c, x + 1, y + d + f - 3, w, 4, '00000030'); rect(c, x, y + 1, w - 1, d + f - 4, k ?? '8a5a30'); rect(c, x, y, w - 1, 4, k ? shade(k, 1.25) : 'a9764a'); for (const j of [5, 9]) rect(c, x - 1, y + j, w + 1, 1, '474052'); },
  /** Its pillow is at the end it looks away from. */
  bed: (c, x, y, w, d, f, k = '3f78a8', t) => { block(c, x, y, w, d, f, k); rect(c, x, y, w, 2, WOOD); rect(c, x + 3, y + 9, w - 6, 1, shade(k, 1.2)); const Y = t.faces === 0 ? y + d - 14 : y + 4; rect(c, x + 5, Y, w - 10, 10, 'f6f4ea'); rect(c, x + 5, Y + 9, w - 10, 1, 'c9d3d8'); if (t.faces === 0) rect(c, x, y + d + f - 5, w, 5, WOOD); },
  bench: (c, x, y, w, d, f) => block(c, x, y, w, d, f, 'a8713f'),
  blackboard: (c, x, y, w, d) => { rect(c, x, y, w, d, WOOD); rect(c, x + 1, y + 1, w - 1, d - 2, '474e5c'); for (let j = 4; j < d - 3; j += 5) rect(c, x + 2, y + j, 1, 3, 'eef6e8'); },
  bookshelf: (c, x, y, w, d, f, k = '7a4b2a', t) => { block(c, x, y, w, d, f, k); rows(c, x, y, w, d, f, BOOKS, t.faces === 180); },
  cabinet: (c, x, y, w, d, f, k = '7a4b2a', t) => {
    block(c, x, y, w, d, f, k); if (t.faces !== 180) { rect(c, x + 2, y + d + 2, w - 4, f - 4, shade(k, 0.5)); return; }
    for (let i = 3; i < w - 10; i += 15) { rect(c, x + i, y + d + 1, 13, f - 2, shade(k, 0.4)); for (let n = 0; n < 4; n++) for (const j of [2, 8]) { rect(c, x + i + 1 + n * 3, y + d + j, 2, 4, [...JARS, 'a9def2'][(i + n * 2 + j) % 5]); rect(c, x + i + 1 + n * 3, y + d + j, 1, 1, 'ffffffa0'); } }
  },
  cauldron: (c, x, y, w, d, f) => { const X = x + (w >> 1), Y = y + (w >> 1), r = w >> 1, h = Math.round(r * 0.7); void d; rect(c, x + 2, Y + f, w, 5, '00000030'); for (let j = f; j >= 0; j--) c.round(X, Y + j, r - (j > f - 2 ? 2 : 0), h, j > f - 3 ? '23202b' : '3a3a46'); c.round(X, Y, r, h, '5a5f6e'); c.round(X, Y, r - 2, h - 2, '4f9a5a'); rect(c, X - 3, Y - 2, 3, 2, '9fdc8a'); rect(c, X + 2, Y + 1, 2, 1, '9fdc8a'); },
  chair: (c, x, y, w, d, f, k = 'd9a441', t) => { const n = t.size![1] > 1.3 ? 5 : 2, seat = k === 'a8303c' ? k : 'b8433a'; rect(c, x + 1, y + d + f - 2, w, 3, '00000030'); rect(c, x, y + f - 3, w, d + 3, shade(k, 0.7)); rect(c, x + 1, y + f - 2, w - 2, d - 1, seat); back(c, x, y + f - 3 - (t.faces === 180 ? n : 0), w, d + 3 + (t.faces === 180 ? n : 0), t.faces, t.faces === 180 ? n + 2 : 2, k); if (t.faces === 0) rect(c, x, y + f + d - n - 1, w, n + 1, shade(k, 0.85)); },
  /** It lies over a counter, so it is drawn as high as that. */
  cloth: (c, x, y, w, d) => { rect(c, x, y - 6, w, d + 1, 'b5d6e2'); rect(c, x, y - 6, w, 1, 'dcecf1'); rect(c, x + 5, y - 3, 6, 3, '3f7fb5'); rect(c, x + 3, y - 4, 2, 5, '3f7fb5'); },
  /** A round lamp of glowing water that hangs from the ceiling. */
  chandelier: (c, x, y, w, d, f, _, t, lamps) => { const [X, Y] = t.at!, r = (w >> 1) - 1; void f; void x; void y; void d; c.round(X, Y, r, r * 0.75, '2f7f96'); c.round(X, Y - 1, r - 1, r * 0.75 - 1, '7fdcea'); c.round(X, Y - 1, r * 0.45, r * 0.35, 'f2ffff'); lamps.push([X, Y]); },
  couch: (c, x, y, w, d, f, k = 'a8443f', t) => { block(c, x, y, w, d, f, k); const [lit, side] = [shade(k, 1.22), shade(k, 0.82)], h = d + f - (t.faces === 0 ? 0 : 3); if (t.faces % 180) { rect(c, x, y, w, 3, side); rect(c, x, y + h - 4, w, 4, side); } else { rect(c, x, y, 4, h, side); rect(c, x + w - 4, y, 4, h, side); } back(c, x, y, w, h, t.faces, 4, lit); },
  counter: (c, x, y, w, d, f, k = 'c48a52') => { chest(c, x, y, w, d + f, k, '56301f', f); for (let i = 5; i < w - 4; i += 8) rect(c, x + i, y + d + 2, 1, f - 3, '3b2116'); },
  crate: (c, x, y, w, d, f, k) => { chest(c, x, y, w, d + f, k ?? 'b98d55', k ? shade(k, 0.7) : '8a6235', f); if (k) for (let i = 2; i < w - 3; i += 3) rect(c, x + i, y + 2, 2, Math.max(1, d - 4), i % 2 ? '3a5fa8' : '7fdcea'); rect(c, x + 1, y + d + 1, w - 2, 1, '5f3a20'); rect(c, x + (w >> 1), y + d, 1, f, '5f3a20'); },
  dartboard: (c, x, y, w) => { rect(c, x, y - 15, w, 13, '3a5fa8'); rect(c, x + 1, y - 14, w - 2, 11, 'e08a34'); rect(c, x + 4, y - 13, w - 8, 9, '7e4f9a'); const X = x + (w >> 1); c.round(X, y - 9, 3, 3, 'b8433a'); rect(c, X - 1, y - 11, 2, 2, '3b9a57'); rect(c, X, y - 9, 2, 2, '3b9a57'); },
  desk: (c, x, y, w, d, f, k = '8f5a34') => { block(c, x, y, w, d, f, k); const [i, j] = w > d ? [w * 0.18, d * 0.25] : [w * 0.2, d * 0.15]; rect(c, x + i, y + j, 7, 5, 'f5efda'); rect(c, x + i + 1, y + j + 2, 5, 1, '8b9bb4'); if (w > d) { rect(c, x + w * 0.6, y + j + 1, 6, 4, 'e6dcc0'); rect(c, x + w * 0.45, y + j, 3, 3, '3a5fa8'); rect(c, x + w * 0.85, y + j, 2, 4, '2b4a86'); } else { rect(c, x + i + 1, y + d * 0.55, 6, 5, 'e6dcc0'); rect(c, x + w * 0.55, y + d * 0.42, 3, 3, '2b2230'); rect(c, x + i, y + d * 0.8, 7, 4, 'f5efda'); } },
  /** A door that is only seen from above: the wall it is in stands with its back to us. */
  door: (c, x, y, w, _, __, k = WOOD) => { rect(c, x, y - 1, w, 3, k); rect(c, x, y - 1, w, 1, shade(k, 1.3)); rect(c, x + w - 4, y, 2, 1, 'ffd166'); },
  fireplace: (c, x, y, w, d, f, k = 'a7a294', t, lamps) => { block(c, x, y, w, d, f, k); rect(c, x, y + 3, w - 3, d - 4, '33261f'); rect(c, x + 1, y + 6, w - 5, d - 10, 'e0672a'); rect(c, x + 2, y + 9, w - 7, d - 16, 'ffd166'); lamps.push([Math.round(t.at![0]) - 4, Math.round(t.at![1])]); },
  /** A glass jar of glowing water stands or hangs. The others are glowing stone on a stand. */
  lamp: (c, x, y, w, d, f, _, t, lamps) => {
    if (t.model !== 'jar-lamp') { lamp(c, x, y + d + f - 13, lamps); return; }
    const X = x + (w >> 1), Y = y + d + f - 5; rect(c, X - 7, Y - 7, 14, 14, 'e9fff428'); rect(c, X - 3, Y - 5, 7, 2, '8a5230'); rect(c, X - 4, Y - 3, 9, 8, 'b6f0d4'); rect(c, X - 3, Y - 2, 7, 6, 'f2ffff'); lamps.push([X, Y]);
  },
  mannequin: (c, x, y, w, d, f, k = 'd7638b') => { const X = x + (w >> 1) - 4, Y = y + d + f - 15; rect(c, X + 1, Y + 13, 7, 2, '00000030'); rect(c, X + 3, Y, 3, 3, '6d7482'); rect(c, X + 1, Y + 3, 7, 6, k); rect(c, X + 2, Y + 6, 5, 2, 'e9c46a'); rect(c, X, Y + 8, 9, 3, k); rect(c, X + 4, Y + 11, 1, 3, '474e5c'); },
  /** A white board of coloured buttons, on a wall that looks south. */
  noticeboard: (c, x, y, w, d, f) => { const Y = y + d + f - 15; rect(c, x, Y, w, 12, 'c9d3d8'); rect(c, x + 1, Y + 1, w - 2, 8, 'fdfdf8'); for (let i = 3; i < w - 3; i += 3) for (const j of [2, 4, 6]) if ((i * 7 + j * 5) % 4) rect(c, x + i, Y + j, 1, 1, JARS[(i + j * 3) % 4]); for (let i = 2; i < w - 6; i += 7) rect(c, x + i, Y + 9, 6, 3, 'a9def2'); },
  oven: (c, x, y, w, d, f, k = 'c98a86', t, lamps) => { block(c, x, y, w, d, f, k); for (let j = 2; j < d; j += 4) for (let i = (j >> 2) % 2 ? 1 : 4; i < w - 2; i += 6) rect(c, x + i, y + j, 3, 1, shade(k, 0.82)); rect(c, x, y + 5, w - 4, d - 8, '33261f'); rect(c, x + 1, y + 8, w - 6, d - 14, 'e0672a'); rect(c, x + 2, y + 11, w - 8, d - 20, 'ffd166'); lamps.push([Math.round(t.at![0]) - 4, Math.round(t.at![1])]); },
  paper: (c, x, y, w, d, _, k = 'fdfdf8') => { rect(c, x, y, w, d, k); rect(c, x + 3, y + 4, w - 6, 2, 'b8433a'); },
  easel: (c, x, y, w, d, f, k = 'fdfdf8') => { rect(c, x, y + d + f - 16, w, 13, WOOD); rect(c, x + 1, y + d + f - 15, w - 2, 10, k); },
  /** On a wall that looks south one sees it. On the others it is a strip along the wall. */
  painting: (c, x, y, w, d, _, __, t) => {
    if (t.model === 'cloud-fisher') { rect(c, x, y, 4, d, WOOD); rect(c, x + 1, y + 2, 3, d - 4, '8ecae6'); rect(c, x + 1, y + 7, 3, 12, 'fdfdf8'); rect(c, x + 1, y + d - 14, 3, 9, '2b5a9a'); return; }
    if (t.size![0] < 0.6) { const [n, m] = t.faces % 180 ? [3, d] : [w, 13]; rect(c, x, t.faces % 180 ? y : y - 15, n, m, 'c9c4d6'); rect(c, x, t.faces % 180 ? y : y - 15, n, m - 1, t.colour ?? 'fdfdf8'); if (t.faces === 180) { rect(c, x + 3, y - 11, w - 7, 3, '8a5cc0'); rect(c, x + 4, y - 8, 1, 3, '8a5cc0'); rect(c, x + w - 6, y - 8, 1, 3, '8a5cc0'); } else rect(c, x + 1, y + 4, 1, d - 9, '8a5cc0'); return; }
    if (t.model === 'sanbi-drawing') { rect(c, x, y - 14, w, 12, 'fdfdf8'); for (const [i, j, n, m] of [[2, 2, 9, 1], [2, 2, 1, 6], [2, 8, 14, 1], [10, 2, 1, 4], [10, 5, 7, 1], [5, 4, 3, 1]]) rect(c, x + i, y - 14 + j, n, m, '2b2230'); rect(c, x + 13, y - 12, 4, 2, '5b8fb5'); rect(c, x + w - 5, y - 5, 3, 2, '3a5fa8'); return; }
    if (t.faces === 180) { rect(c, x, y - 15, w, 13, '3a5fa8'); rect(c, x + 1, y - 14, w - 2, 11, 'dfe4e4'); for (let i = 4; i < w - 5; i += 5) { rect(c, x + i, y - 11, 3, 3, i % 2 ? 'c98d62' : 'd99a6c'); rect(c, x + i, y - 12, 3, 1, '3b3140'); rect(c, x + i - 1, y - 8, 5, 5, i % 3 ? '3a5fa8' : '7e6bc4'); } return; }
    if (t.faces === 0) { rect(c, x, y - 1, w, 2, 'd9a441'); return; }
    rect(c, x, y, 4, d, WOOD); rect(c, x + 1, y + 1, 3, d - 2, t.id === 'world-map' ? '3f83b5' : 'e8dfc6'); if (t.id === 'world-map') { rect(c, x + 1, y + 5, 2, d - 14, '69a552'); rect(c, x + 2, y + 10, 2, d - 18, 'd9bd8b'); } else rect(c, x + 1, y + 4, 2, d - 8, '5b8fb5');
  },
  /** Up the wall behind it. */
  pipe: (c, x, y, w, d, f, _, t) => { const Y = y + d + f - 1 - (t.up ? 6 : 0), n = t.up ? 8 : 12; rect(c, x, Y - n, 3, n, '8a5230'); rect(c, x, Y - n, 1, n, 'b87a4a'); void w; },
  platform: (c, x, y, w, d, f, k = '7a4b2a') => { rect(c, x, y, w, d + f, k); rect(c, x + w - 2, y, 2, d + f, shade(k, 1.35)); rect(c, x, y + d + f - 2, w, 2, shade(k, 0.7)); },
  rack: (c, x, y, w, d, f, __, t) => {
    if (t.model === 'hanging-pans') { for (let j = 1; j < d - 4; j += 7) { rect(c, x, y + j, 3, 5, '2b2733'); rect(c, x, y + j + 1, 1, 2, '6d7482'); } return; }
    if (t.model === 'plate-rack') { const Y = y + d + f - 11; rect(c, x, Y + 5, w, 1, WOOD); for (let i = 1; i < w - 2; i += 3) { rect(c, x + i, Y, 2, 5, 'fdfdf8'); rect(c, x + i, Y + 1, 1, 3, '8fb4cc'); } return; }
    if (t.faces === 180) { y += d + f; rect(c, x, y - 14, w, 1, WOOD); for (let i = 2; i < w - 4; i += 6) { rect(c, x + i + 1, y - 13, 1, 2, WOOD); rect(c, x + i, y - 11, 4, 7, i % 4 ? '8a5a8f' : 'b0675a'); } } else for (let j = 0; j < d; j += 3) rect(c, x, y + j, 3, 2, ['b8433a', '3a5fa8', 'd9a441'][(j / 3) % 3]); },
  rug: (c, x, y, w, d, _, k = '2f6ea5') => THINGS.rug(c, x, y, w, d, k),
  shelf: (c, x, y, w, d, f, k = '7a4b2a', t) => {
    if (t.model === 'small-shelves') { for (const [n, j] of [-14, -10, -6].entries()) { const Y = y + d + f + j; rect(c, x, Y + 2, w, 1, WOOD); for (let i = 1; i < w - 2; i += 3) rect(c, x + i, Y, 2, 2, ['a9def2', 'd9a441', 'fdfdf8'][(n + i) % 3]); } return; }
    block(c, x, y, w, d, f, k); rows(c, x, y, w, d, f, t.id === 'towels' ? ['7e6bc4', '6a58ad', 'e8a0bf'] : t.id.startsWith('jars') ? [...JARS, 'e8dfc6'] : BOOKS, t.faces === 180); },
  sink: (c, x, y, w, d, f, _, t) => { block(c, x, y, w, d, f, 'c9d3d8'); rect(c, x + 2, y + 2, w - 4, d - 3, '6fb7d8'); const [i, j] = t.faces === 270 ? [w - 2, d >> 1] : t.faces === 90 ? [0, d >> 1] : [w >> 1, 0]; rect(c, x + i, y + j - 3, 2, 5, '8a7f70'); },
  stairs: (c, _x, _y, _w, _d, _f, _k, t, _lamps, metres) => { if (t.model === STAIRS.id) staircase(c, t, metres, false); },
  stool: (c, x, y, w, d, f, k = 'a8713f') => { rect(c, x + 1, y + d + f - 3, w, 3, '00000030'); rect(c, x + 1, y + d, w - 2, f - 1, '5f3a20'); rect(c, x, y, w, d, k); rect(c, x, y, w, 1, 'ffffff40'); },
  table: (c, x, y, w, d, f, k = 'c48a52', t) => {
    if (t.model === 'battlefield-table') { block(c, x, y, w, d, f, '8a5a34'); rect(c, x + 2, y + 2, w - 4, d - 4, '6fa04e'); rect(c, x + 2, y + (d >> 1), w - 4, 3, '4f9ac4'); rect(c, x + (w >> 1), y + 2, 4, d - 4, 'd9bd8b'); for (let i = 5; i < w - 4; i += 6) { rect(c, x + i, y + 5, 2, 4, 'b8433a'); rect(c, x + i + 2, y + d - 9, 2, 4, '2b4a86'); } return; }
    block(c, x, y, w, d, f, k); rect(c, x + 2, y + 2, w - 4, 1, shade(k, 1.2)); },
  toilet: (c, x, y, w, d, f, k = 'b98d55') => { block(c, x, y, w, d, f, k); rect(c, x + 2, y + 2, w - 4, d - 4, '33261f'); },
  wardrobe: (c, x, y, w, d, f, k = '7a4b2a', t) => { block(c, x, y, w, d, f, k); if (t.faces === 180) { rect(c, x + (w >> 1), y + d + 1, 1, f - 2, shade(k, 0.4)); for (const i of [-3, 3]) rect(c, x + (w >> 1) + i, y + d + (f >> 1), 1, 2, 'd9a441'); } else rect(c, t.faces === 90 ? x + w - 3 : x, y, 3, d, shade(k, 0.8)); rect(c, x + 2, y + 2, w - 6, 1, shade(k, 1.25)); },
  worktop: (c, x, y, w, d, f, k = 'c48a52') => { block(c, x, y, w, d, f, k); rect(c, x + 2, y + 2, w - 4, 1, shade(k, 1.15)); },
};
/** What is on the front of something that doesn't stand along a wall of the house: the colour at `i` along it and `j` up, or none. */
const FRONTS: Record<string, (t: Thing, i: number, j: number, w: number, f: number) => string | undefined> = {
  blackboard: (_, i, j, w, f) => (i < 2 || i > w - 3 || j < 1 || j > f - 2 ? WOOD : (i * 3 + j * 5) % 11 < 2 ? ['f2b8d0', 'fdfdf8', 'd9a441'][i % 3] : '474e5c'),
  cabinet: (t, i, j, w, f) => (j === f - 2 || i % 14 === 1 || i > w - 2 ? shade(t.colour ?? '7a4b2a', 0.45) : i % 14 === 8 && j % 5 === 2 ? 'd9a441' : undefined),
  easel: (_, i, j, w, f) => (j < 4 ? (i === 3 || i === w - 4 ? WOOD : 'none') : i < 1 || i > w - 2 || j > f - 2 ? WOOD : ['fdfdf8', '8ecae6', 'e88fb4', '6fa04e'][((i >> 2) + (j >> 1)) % 4]),
  shelf: (t, i, j, _, f) => { const row = f > 10 ? f >> 1 : f, k = j % row; return k > row - 3 || i % 5 < 1 ? undefined : (t.id.startsWith('jars') ? [...JARS, 'e8dfc6'] : ['b8433a', 'd9a441', 'a9def2', '7ec06a', 'e8dfc6'])[((i / 5) * 3 + (j > row ? 2 : 0)) % 5 | 0]; },
  bookshelf: (t, i, j, _, f) => { const row = t.model === 'wall-bookshelf' ? 4 : f >> 1, k = j % row; return k > row - 2 || i % 3 === 0 ? undefined : BOOKS[((i / 3 | 0) * 7 + (j / row | 0) * 2) % 5]; },
  crate: (t, i, j, w, f) => (j === f - 2 || i === w >> 1 ? shade(t.colour ?? 'b98d55', 0.5) : undefined),
  oven: (_, i, j, w, f) => (i > 2 && i < w - 3 && j < f - 2 ? (j < 2 ? 'ffd166' : '33261f') : undefined),
};
/** Something that stands at an angle, as along the round wall of a tower: its front if one sees it, its sides, and its top. */
function turned(c: Canvas, t: Thing, metres: number, f: number, lift: number): void {
  const a = (t.faces * Math.PI) / 180, [ux, uy] = [-Math.cos(a), -Math.sin(a)], [vx, vy] = [Math.sin(a), -Math.cos(a)], [w, d] = [t.size![0] / metres, t.size![2] / metres], [X, Y] = t.at!, k = t.colour ?? ({ easel: 'c9a066', crate: 'b98d55', table: 'c48a52', blackboard: WOOD, paper: 'fdfdf8' }[t.kind] ?? '7a4b2a');
  const reach = Math.ceil(Math.hypot(w, d) / 2) + 1, on = (x: number, y: number): Point | null => { const [i, j] = [(x - X) * ux + (y - Y) * uy, (x - X) * vx + (y - Y) * vy]; return Math.abs(i) <= w / 2 && Math.abs(j) <= d / 2 ? [i, j] : null; };
  const each = (up: number, colour: (i: number, j: number) => string | undefined) => { for (let y = Math.floor(Y) - reach; y <= Y + reach; y++) for (let x = Math.floor(X) - reach; x <= X + reach; x++) { const q = on(x + 0.5, y + 0.5), hue = q && colour(q[0], q[1]); if (hue && hue !== 'none') rect(c, x, y - up, 1, 1, hue); } };
  if (t.kind === 'paper') { each(0, (i, j) => (Math.abs(i) < w / 2 - 3 && Math.abs(j) < d / 2 - 4 && Math.floor(j / 3) % 2 === 0 ? shade(k, 0.72) : k)); return; }
  if (!lift) each(-3, () => '00000030');
  for (let h = 0; h < f; h++) each(lift + h, (i, j) => { const front = vy > 0.2 && j > d / 2 - 1.6; return (front ? FRONTS[t.kind]?.(t, Math.floor(i + w / 2), h, Math.round(w), f) : undefined) ?? (t.kind === 'easel' ? (front ? 'none' : undefined) : shade(k, front ? 0.68 : 0.55)); });
  each(lift + f, (i, j) => (t.kind === 'easel' && j < d / 2 - 2 ? undefined : vy <= 0.2 && /shelf/.test(t.kind) && Math.abs(j) < d / 2 - 2 && Math.abs(i) < w / 2 - 2 && Math.floor(i + 99) % 3 ? BOOKS[(Math.floor((i + 99) / 3) * 7) % 5] : j > d / 2 - 1.5 ? shade(k, 1.25) : k));
}
/** Whether it stands on something else. */
const raised = (t: Thing): boolean => ['jar-lamp', 'crate', 'oven'].includes(t.model ?? t.kind) && t.up !== undefined && t.up <= 1.2;
/** Every thing of one floor: what lies on the ground first, then from the back to the front, and what hangs from the ceiling last. */
export function furnish(c: Canvas, place: Place, metres: number, lamps: Point[]): void {
  const px = (m: number) => Math.max(1, Math.round(m / metres)), order = (t: Thing) => (t.kind === 'rug' || t.kind === 'platform' ? 0 : t.kind === 'paper' ? 1 : t.model === 'jar-lamp' && t.up! > 1.5 ? 2000 : t.kind === 'stairs' ? 1 : t.kind === 'chandelier' ? 2000 : t.kind === 'cloth' || t.model === 'hanging-pans' ? 1500 : 500 + t.at![1] + (t.size![t.faces % 180 ? 0 : 2] / metres) / 2 + (raised(t) ? 60 : 0));
  for (const t of [...place.things].sort((a, b) => order(a) - order(b))) {
    const [wide, high, deep] = t.size!, [w, d] = t.faces % 180 ? [px(deep), px(wide)] : [px(wide), px(deep)], f = t.kind === 'blackboard' && t.faces % 90 ? 11 : deep < 0.1 ? 0 : Math.min(14, Math.max(t.kind === 'platform' ? 1 : 4, Math.round(high * 7))), draw = PIECES[t.kind];
    if (!draw) throw new Error(`models/places/${place.view}.json: ${t.id} is a ${t.kind}, which has no drawing in src/atlas/pixel/castle.ts.`);
    // What stands on a table or hangs on a round wall is drawn that much higher.
    const lift = t.faces % 90 || raised(t) ? Math.round(Math.min(t.up ?? 0, 1.2) * 7) : 0;
    if (t.faces % 90) { turned(c, t, metres, f, lift); if (t.kind === 'oven') lamps.push([Math.round(t.at![0]), Math.round(t.at![1]) - lift]); continue; }
    draw(c, Math.round(t.at![0] - w / 2), Math.round(t.at![1] + d / 2) - d - f - lift, w, d, f, t.colour, t, lamps, metres);
  }
}

/** The windows and doors. One sees the front of what is in a wall that looks south, and only the top edge in the others. */
export function open(c: Canvas, place: Place, metres: number): void {
  const [frame, blue, brown] = ['6e1f2a', '3a6ea5', '8a5a30'];
  for (const o of place.openings ?? []) {
    const w = Math.round(o.size[0] / metres), [x, y] = o.at, X = Math.round(x - w / 2), Y = Math.round(y - w / 2), flat = o.faces % 180 === 0;
    if (o.kind === 'window') {
      // A tower's windows have a brown frame, and no flower in the glass.
      if (o.model === 'tower-window') {
        if (o.faces !== 180) { const [i, j, n, m] = flat ? [X, y, w, 5] : [o.faces === 90 ? x - 5 : x, Y, 5, w]; rect(c, i, j, n, m, brown); rect(c, i + (flat ? 2 : 1), j + (flat ? 1 : 2), n - (flat ? 4 : 2), m - (flat ? 2 : 4), 'a9def2'); continue; }
        for (let j = 0; j < 12; j++) { const in_ = [12, 7, 4, 2, 1][j] ?? 0; rect(c, X + in_, y - 13 + j, w - in_ * 2, 1, brown); if (j && j < 11) rect(c, X + in_ + 2, y - 13 + j, w - in_ * 2 - 4, 1, j < 5 ? 'd3eef7' : 'a9def2'); }
        rect(c, x - 1, y - 12, 2, 10, brown); rect(c, X, y - 7, w, 1, brown); continue;
      }
      if (o.faces !== 180) { const [i, j, n, m] = flat ? [X, y, w, 4] : [o.faces === 90 ? x - 4 : x, Y, 4, w]; rect(c, i, j, n, m, 'a9def2'); rect(c, i, j, flat ? 1 : 4, flat ? 4 : 1, 'dfe6ea'); rect(c, flat ? i + n - 1 : i, flat ? j : j + m - 1, flat ? 1 : 4, flat ? 4 : 1, 'dfe6ea'); continue; }
      for (let j = 0; j < 11; j++) { const in_ = [6, 3, 1][j] ?? 0; rect(c, X + in_, y - 12 + j, w - in_ * 2, 1, 'aebcc4'); if (j) rect(c, X + in_ + 1, y - 12 + j, w - in_ * 2 - 2, 1, j < 4 ? 'd3eef7' : 'a9def2'); }
      const m = X + (w >> 1); rect(c, m - 1, y - 11, 2, 3, 'e8a0bf'); rect(c, m - 3, y - 9, 6, 1, 'e8a0bf'); rect(c, m, y - 8, 1, 7, 'aebcc4'); rect(c, X + 1, y - 8, w - 2, 1, 'aebcc4');
    } else if (o.model === 'tower-door') {
      // Shut, it is a blue line in the wall. Open, it has its frame on both sides, and its leaf into the first room.
      if (o.shut) { const [i, j, n, m] = flat ? [X, o.faces ? y - 4 : y, w, 4] : [o.faces === 90 ? x - 4 : x, Y, 4, w]; rect(c, i, j, n, m, frame); rect(c, i + (flat ? 2 : 1), j + (flat ? 1 : 2), n - (flat ? 4 : 2), m - (flat ? 2 : 4), blue); rect(c, flat ? i + n - 6 : i + 2, flat ? j + 2 : j + m - 6, 1, 1, 'd9a441'); continue; }
      const deep = flat ? 20 : 12, [i, j, n, m] = flat ? [X, y - 10, w, deep] : [x - 6, Y, deep, w];
      for (const e of [0, 1]) rect(c, flat ? i + e * (n - 2) : i, flat ? j : j + e * (m - 2), flat ? 2 : n, flat ? m : 2, frame);
      const way = o.faces === 90 || o.faces === 180 ? 1 : -1; if (flat) { rect(c, X + w - 3, way > 0 ? y + 10 : y - 10 - w, 3, w, blue); rect(c, X + w - 3, way > 0 ? y + 10 : y - 10 - w, 1, w, shade(blue, 1.3)); rect(c, X + w - 4, way > 0 ? y + 7 + w : y - 7 - w, 1, 2, 'd9a441'); } else { rect(c, way > 0 ? x + 6 : x - 6 - w, Y + w - 3, w, 3, blue); rect(c, way > 0 ? x + 6 : x - 6 - w, Y + w - 3, w, 1, shade(blue, 1.3)); rect(c, way > 0 ? x + 3 + w : x - 4 - w, Y + w - 2, 2, 1, 'd9a441'); }
    } else if (o.rooms.length === 2) {
      // A door between two rooms stands open, so that one sees the way through: its frame on both sides, and its leaf into the first of them.
      for (const j of [y - 11, y + 8]) rect(c, x - 4, j, 8, 2, frame); const at = o.faces === 90 ? y - 9 : y + 5, i = o.faces === 90 ? x + 4 : x - 4 - w;
      rect(c, i, at + 3, w, 1, '00000040'); rect(c, i, at, w, 3, blue); rect(c, i, at, w, 1, shade(blue, 1.3)); rect(c, o.faces === 90 ? i + w - 3 : i + 1, at + 1, 2, 1, 'd9a441');
    } else if (o.door) {
      const north = o.faces === 180; for (const [k, i] of [[0, X], [1, X + w - 3]]) { const j = north ? y : y - 13; rect(c, i, j, 3, 13, brown); rect(c, k ? i + 2 : i, j, 1, 13, shade(brown, 0.7)); rect(c, i + 1, north ? j + 10 : j + 2, 1, 1, 'd9a441'); }
    } else if (o.faces !== 180) { rect(c, X, y, w, 4, brown); rect(c, x, y, 1, 4, '5a351c'); }
    else { for (let j = 0; j < 12; j++) { const in_ = [6, 3, 1][j] ?? 0; rect(c, X + in_, y - 12 + j, w - in_ * 2, 1, '5a351c'); if (j) rect(c, X + in_ + 1, y - 12 + j, w - in_ * 2 - 2, 1, brown); } rect(c, x, y - 11, 1, 11, '5a351c'); for (const i of [-3, 3]) rect(c, x + i, y - 5, 1, 2, 'd9a441'); }
  }
}

const STAIRS = stairs as unknown as Shape;
/** A spot of the staircase's model on the picture. */
const onFloor = (t: Thing, metres: number, x: number, z: number): Point => [t.at![0] + x / metres, t.at![1] + z / metres];
/** The staircase from above: each step a bit lighter than the one below it, with the rails over them. From the floor above (`down`), into the dark. */
function staircase(c: Canvas, t: Thing, metres: number, down: boolean): void {
  const wood = STAIRS.paints.find((p) => p.id === 'step-wood')!.colour, blue = STAIRS.paints.find((p) => p.id === 'rail-blue')!.colour, steps = STAIRS.parts.filter((p) => p.id.startsWith('step-')) as Box[], top = Math.max(...steps.map((p) => p.at![1]));
  if (!down) { const [x, y] = onFloor(t, metres, -4.4, -3.65), [i, j] = onFloor(t, metres, 4.4, 3.65); rect(c, x + 2, j, i - x, 3, '00000040'); rect(c, i, y + 2, 3, j - y, '00000030'); }
  steps.forEach((p, n) => {
    const [x, y] = onFloor(t, metres, p.at![0] - p.size[0] / 2, p.at![2] - p.size[2] / 2), [X, Y] = [Math.round(x), Math.round(y)], w = Math.round(x + p.size[0] / metres) - X, d = Math.round(y + p.size[2] / metres) - Y, k = p.at![1] / top;
    const colour = shade(wood, down ? 0.45 + k * 0.75 : 0.8 + k * 0.7), before = steps[n - 1] ?? { at: [p.at![0], 0, p.at![2] - 1] }, [dx, dy] = [Math.sign(Math.round((p.at![0] - before.at![0]) * 10)), Math.sign(Math.round((p.at![2] - before.at![2]) * 10))];
    // The edge of a step is on the side where one comes from.
    rect(c, X, Y, w, d, colour); const edge = shade(colour, 0.62), light = shade(colour, 1.18);
    if (dx) { const e = dx > 0 ? X : X + w - 1; rect(c, e, Y, 1, d, edge); rect(c, e + dx, Y, 1, d, light); } else { const e = dy > 0 ? Y : Y + d - 1; rect(c, X, e, w, 1, edge); rect(c, X, e + dy, w, 1, light); }
  });
  for (const r of STAIRS.parts.filter((p) => p.form === 'tube' && (down ? p.id !== 'railing-up-foot' : p.id.startsWith('rail-'))) as Tube[])
    r.path.slice(1).forEach((b, n) => {
      const a = r.path[n], [ax, ay] = onFloor(t, metres, a[0], a[2]), [bx, by] = onFloor(t, metres, b[0], b[2]), many = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))), over = r.id === 'railing-up';
      for (let i = 0; i <= many; i++) { const [x, y] = [ax + ((bx - ax) * i) / many, ay + ((by - ay) * i) / many], k = (a[1] + ((b[1] - a[1]) * i) / many) / top; rect(c, x - 1, y - 1, 2, 2, over ? blue : shade(blue, down ? 0.4 + k * 0.5 : 0.75 + k * 0.3)); if (over && ax !== bx && i % 4 === 0) rect(c, x - 1, y + 1, 1, 4, 'dfe3e6'); }
    });
}
/** Nobody walks through a rail, or over the opening upstairs. */
function fences(g: Grid, t: Thing, metres: number, up: boolean): void {
  const line = (path: number[][]): void => path.slice(1).forEach(([x, z], n) => { const [i, k] = path[n]; for (let s = 0; s <= 100; s++) { const [a, b] = onFloor(t, metres, i + ((x - i) * s) / 100, k + ((z - k) * s) / 100); g[Math.floor(b / CELL)][Math.floor(a / CELL)] = '#'; } }), rails = Object.fromEntries(STAIRS.parts.filter((p) => p.form === 'tube').map((p) => [p.id, (p as Tube).path.map((q) => [q[0], q[2]])]));
  line(rails['rail-inner']); line(rails[up ? 'railing-up' : 'rail-outer']);
  if (!up) { line([rails['rail-outer'].at(-1)!, rails['rail-inner'].at(-1)!]); return; }
  const [a, b] = [rails['rail-inner'][0], rails['rail-inner'][3]]; for (let z = a[1]; z < b[1]; z += 0.2) line([[a[0], z], [b[0], z]]);
}

export const blank = (k: string): Grid => Array.from({ length: ROWS }, () => Array<string>(COLS).fill(k));
export const put = (g: Grid, x: number, y: number, w: number, h: number, k: string) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (g[j] && i >= 0 && i < COLS) g[j][i] = k; };

/** One floor of the castle: three parts in a row, the spiral stairs in the middle one, and a chimney at the east end. */
export function castleFloor(c: Canvas, n: 1 | 2, metres: number): Drawn {
  const g = blank('g'), lamps: Point[] = [], up = n === 2, doors = [28, 76, 123], t = THINGS;
  const place = (up ? second : first) as Place, rooms = up ? ['dining-room', 'gallery', 'king-maids-office', 'monarchy-office'] : ['storage', 'atrium', 'kitchen', 'parlor', 'bath-1', 'bath-2'], floors = rooms.map((r) => surfaceOf(place, r, 'floor')!);
  put(g, 9, 20, 142, 56, '#'); put(g, 10, 24, 43, 50, '0'); put(g, 55, 24, 48, 50, '1'); put(g, 105, 24, 45, 23, '2'); put(g, 105, 51, 45, 23, '3');
  put(g, 103, 34, 2, 5, '1'); put(g, 103, 58, 2, 5, '1');
  if (up) put(g, 53, 46, 2, 7, '1');
  else {
    for (const x of doors) { put(g, x, 0, 8, 24, 'p'); put(g, x, 74, 8, 26, 'p'); }
    put(g, 53, 34, 2, 5, '1'); put(g, 38, 49, 15, 25, '#'); put(g, 39, 53, 14, 8, '4'); put(g, 39, 65, 14, 9, '5'); put(g, 53, 55, 2, 4, '1'); put(g, 53, 68, 2, 4, '1');
  }
  tiles(c, g, floors, surfaceOf(place, rooms[1], 'skirting')?.colour);
  // The balconies of the second floor, over the six doors.
  if (up) for (const x of doors) for (const y of [68, 304]) { rect(c, x * 4 - 14, y, 60, 12, 'e4e8e4'); rect(c, x * 4 - 14, y + 10, 60, 4, 'a9b6bd'); for (let i = 0; i < 60; i += 6) rect(c, x * 4 - 13 + i, y + 2, 2, 9, 'c9d3d8'); }
  open(c, place, metres);
  rect(c, 600, 172, 22, 48, 'c9764a'); rect(c, 600, 172, 22, 4, 'e09a6c'); rect(c, 604, 180, 14, 32, '33261f'); for (let i = 184; i < 212; i += 8) rect(c, 600, i, 4, 1, '8a4a2c');
  // The staircase, as its model has it. Upstairs one looks down on it through the opening in the floor (`holes`).
  if (up) for (const h of place.holes ?? []) {
    const [xs, ys] = [h.area.map((p) => p[0]), h.area.map((p) => p[1])], [x, y] = [Math.min(...xs), Math.min(...ys)], [w, d] = [Math.max(...xs) - x, Math.max(...ys) - y], under = surfaceOf(first as Place, h.below.room, 'floor')!.colour;
    rect(c, x, y, w, d, shade(under, 0.42)); for (let k = y + 3; k < y + d; k += 4) rect(c, x, k, w, 1, shade(under, 0.34));
    for (const t of [...(first as Place).things].sort((a, b) => Number(b.kind === 'rug') - Number(a.kind === 'rug'))) if (t.room === h.below.room && t.kind === 'rug') { const [n, m] = [t.size![0] / metres, t.size![2] / metres]; rect(c, t.at![0] - n / 2, t.at![1] - m / 2, n, m, shade(t.colour!, 0.45)); }
      else if (t.room === h.below.room && t.kind === 'chandelier' && t.up) { const [X, Y] = t.at!; rect(c, X - 9, Y - 6, 18, 12, 'a9def228'); c.round(X, Y, 8, 5, '2f7f96'); c.round(X, Y - 1, 7, 4, '7fdcea'); c.round(X, Y - 1, 3, 2, 'e2f6fd'); }
  }
  const flight = (first as Place).things.find((q) => q.kind === 'stairs')!; if (up) staircase(c, flight, metres, true); fences(g, flight, metres, up);
  furnish(c, place, metres, lamps);
  // Who is there, and what lies on the tables: that isn't true for good, so it is only in the picture.
  if (!up) {
    t.person(c, 520, 160, 'd7638b'); t.person(c, 552, 146, '3b3140'); t.person(c, 512, 216, '2b4a86');
    for (const [x, y, k] of [[500, 165, 'f6f4ea'], [514, 166, 'c94f4f'], [526, 165, '7ec06a'], [487, 134, 'd9a441']] as [number, number, string][]) rect(c, x, y, 5, 4, k);
    for (const x of [494, 508, 530]) { rect(c, x, 217, 3, 4, 'c0cbdc'); rect(c, x, 216, 3, 1, 'ffffff'); }
  } else {
    for (const y of [137, 200]) for (let x = 91; x < 164; x += 11) { rect(c, x, y, 5, 4, 'f6f4ea'); rect(c, x, y + 8, 5, 4, 'f6f4ea'); }
    t.person(c, 78, 166, '23202b'); t.person(c, 178, 150, 'c98f2f'); t.person(c, 176, 236, '3b7a57'); t.person(c, 588, 139, '3a5fa8', 'e8b894', 'f0d68a'); t.person(c, 540, 150, '23202b', 'd99a6c', 'c8433f');
    for (const p of place.posts ?? []) t.guard(c, p.at[0], p.at[1] + 5); t.person(c, 566, 270, '3a5fa8', '8a5a3c', '2b3a5c');
  }
  return { grid: g, lamps };
}

/** Inside the wall: the one gate by the fountain, the castle with its six doors, and the three towers in a row along its south side. */
export function castleGrounds(c: Canvas): Drawn {
  const g = blank('#'), lamps: Point[] = [], MID = [190, 316, 442], t = THINGS;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs((x - 80) / 76) ** 3 + Math.abs((y - 51) / 47) ** 3, X = x * 4, Y = y * 4, n = noise(x, y);
    if (d < 0.86) { g[y][x] = 'g'; rect(c, X, Y, 4, 4, GROUND.g[n < 70 ? 0 : n < 90 ? 1 : 2]); if (n > 97) rect(c, X, Y, 2, 2, 'f3d25a'); }
    else if (d < 0.93) { rect(c, X, Y, 4, 4, n < 50 ? '3f7a35' : '4c8a3f'); if (n > 78) rect(c, X + 1, Y + 1, 2, 2, ['e2645a', 'e9b0d0', 'f3d25a'][n % 3]); }
    else if (d < 1.06) { rect(c, X, Y, 4, 4, y > 51 ? 'b9b3a4' : 'd2ccbc'); rect(c, X, Y + 3, 4, 1, '8e8878'); if ((x + (y % 2) * 2) % 4 === 0) rect(c, X, Y, 1, 3, '8e887880'); }
    else rect(c, X, Y, 4, 4, n < 60 ? 'd2c3a0' : 'c4b48f');
  }
  const road = (x: number, y: number, w: number, h: number) => { rect(c, x, y, w, h, 'd9bd8b'); for (let j = 0; j < h; j += 4) for (let i = 0; i < w; i += 4) { const n = noise(x + i, y + j); if (n > 80) rect(c, x + i, y + j, 3, 2, n > 90 ? 'e2c898' : 'c9ab78'); } rect(c, x, y, 1, h, 'c4a672'); rect(c, x + w - 1, y, 1, h, 'c4a672'); };
  road(308, 0, 26, 62); road(118, 54, 410, 16); road(118, 54, 18, 176); road(118, 214, 410, 16); road(512, 54, 18, 176);
  for (const [r, k] of [[[29, 13, 103, 5], 'p'], [[29, 13, 5, 45], 'p'], [[29, 53, 98, 5], 'p'], [[128, 13, 5, 45], 'p'], [[37, 19, 90, 31], '#'], [[77, 0, 6, 16], 'p']] as [[number, number, number, number], string][]) put(g, ...r, k);
  for (const x of [36, 68, 99]) put(g, x, 60, 23, 31, '#'); for (const x of [45, 77, 108]) { put(g, x, 47, 5, 4, 'p'); put(g, x, 56, 5, 16, 'p'); }
  // The gatehouse. Only the guards outside open it.
  for (const x of [286, 336]) { rect(c, x + 2, 34, 20, 4, '00000030'); rect(c, x, 0, 20, 34, 'c2bcab'); rect(c, x + 16, 0, 4, 34, 'a7a294'); rect(c, x, 30, 20, 4, '8e8878'); rect(c, x + 7, 14, 5, 8, '274e70'); rect(c, x + 8, 15, 3, 4, 'ffd166'); lamps.push([x + 9, 17]); } rect(c, 284, 0, 74, 8, WALL.top); rect(c, 284, 8, 74, 2, WALL.edge); t.guard(c, 300, 52); t.guard(c, 342, 52);

  // The castle: two floors of white plaster with balconies, a long blue roof, and the chimney at its east end.
  rect(c, 150, 196, 350, 9, '00000030'); for (let j = 0; j < 58; j++) rect(c, 150, 78 + j, 340, 1, j % 6 === 5 ? '356377' : j < 26 ? '4a8096' : '3f7388'); for (let i = 0; i < 340; i += 9) for (let j = 0; j < 3; j++) rect(c, 150 + i, 82 + ((i * 7 + j * 19) % 52), 6, 2, j === 1 ? '6b9db0' : '2f5d72'); rect(c, 150, 78, 340, 3, '6b9db0'); rect(c, 146, 134, 346, 3, '274e70');
  rect(c, 150, 137, 340, 61, 'f3f1e6'); rect(c, 150, 137, 340, 3, 'c9d3d8'); rect(c, 150, 166, 340, 1, 'dcd8ca'); rect(c, 150, 194, 340, 4, 'c9c4b4');
  rect(c, 484, 62, 22, 136, 'e4e0d2'); rect(c, 500, 62, 6, 136, 'c9c4b4'); rect(c, 482, 60, 26, 6, 'b9b3a4'); for (const [x, y, w, k] of [[488, 48, 8, '90'], [494, 36, 11, '70'], [502, 22, 13, '48'], [512, 10, 12, '28']] as [number, number, number, string][]) { rect(c, x, y, w, w - 2, `ffffff${k}`); rect(c, x + 2, y - 2, w - 4, w + 2, `ffffff${k}`); }
  const pane = (x: number, y: number) => { rect(c, x - 1, y - 1, 11, 13, 'c9d3d8'); rect(c, x, y, 9, 11, '5b8fb5'); rect(c, x + 1, y + 1, 3, 4, 'a9def2'); rect(c, x + 4, y, 1, 11, '3b6f96'); };
  for (const x of MID) { for (const dx of [-21, 12]) for (const y of [145, 176]) pane(x + dx, y); rect(c, x - 7, 144, 14, 17, '8a6235'); rect(c, x, 145, 1, 16, '5a351c'); rect(c, x - 26, 162, 52, 5, 'c9d3d8'); rect(c, x - 26, 167, 52, 3, '00000020'); for (let i = 0; i < 52; i += 5) rect(c, x - 26 + i, 155, 2, 8, 'a9b6bd'); rect(c, x - 26, 154, 52, 2, 'e4e8e4'); rect(c, x - 9, 174, 18, 24, WOOD); rect(c, x - 7, 176, 14, 22, '8a5a30'); rect(c, x, 177, 1, 21, '5a351c'); rect(c, x - 3, 187, 2, 2, 'ffd166'); rect(c, x + 3, 187, 2, 2, 'ffd166'); lamps.push([x - 12, 180], [x + 12, 180]); }
  for (const x of [253, 379]) for (const y of [145, 176]) pane(x - 4, y);

  // The towers: round, white with blue stripes, a wide storey below and a narrow one under the pointed roof. Their doors face the castle.
  const drum = (x: number, r: number, y0: number, y1: number) => { for (let i = -r; i <= r; i++) { const turn = Math.asin(i / (r + 0.5)) / Math.PI + 0.5, dip = Math.round(4 * Math.sqrt(1 - (i / (r + 1)) ** 2)), stripe = Math.floor(turn * 9) % 2 === 1; rect(c, x + i, y0 + dip, 1, y1 - y0, stripe ? (i > r * 0.5 ? '3f70a3' : '4f86c0') : i > r * 0.5 ? 'd6d6d0' : i < -r * 0.7 ? 'e4e8e4' : 'f3f1e6'); } };
  for (const x of MID) {
    road(x - 9, 228, 18, 24); rect(c, x - 40, 358, 94, 8, '00000030'); rect(c, x - 33, 366, 79, 3, '00000020');
    drum(x, 42, 284, 362); for (let i = -45; i <= 45; i++) { const dip = Math.round(4 * Math.sqrt(1 - (i / 46) ** 2)); rect(c, x + i, 278 + dip, 1, 6, 'dcd8ca'); rect(c, x + i, 284 + dip, 1, 2, 'a9b6bd'); }
    drum(x, 27, 250, 278); for (const dx of [-3]) { rect(c, x + dx - 1, 261, 9, 13, 'c9d3d8'); rect(c, x + dx, 262, 7, 11, '5b8fb5'); rect(c, x + dx + 1, 263, 2, 4, 'a9def2'); } for (const [dx, y] of [[-24, 306], [17, 306], [-4, 326]]) { rect(c, x + dx - 1, y - 1, 9, 13, 'c9d3d8'); rect(c, x + dx, y, 7, 11, '3b6f96'); rect(c, x + dx + 1, y + 1, 2, 4, 'a9def2'); lamps.push([x + dx + 3, y + 5]); }
    for (let j = 0; j < 38; j++) { const w = Math.round(((38 - j) / 38) * 32); for (let i = -w; i <= w; i++) rect(c, x + i, 250 - j + Math.round(3 * Math.sqrt(1 - (i / (w + 1)) ** 2)), 1, 1, i > w * 0.4 ? '2f5d72' : j % 7 === 0 ? '356377' : i < -w * 0.5 ? '5b93a8' : '3f7388'); } rect(c, x, 206, 1, 8, '8a6235'); rect(c, x + 1, 206, 8, 4, '4f86c0');
  }
  t.person(c, 250, 226, '3a5fa8'); t.person(c, 386, 224, 'd7638b', 'd99a6c', 'e8b84a'); t.person(c, 150, 66, 'c98f2f');
  for (const [x, y] of [[126, 262], [560, 130], [92, 150], [560, 250], [250, 300], [380, 320], [96, 250]] as Point[]) { rect(c, x - 9, y + 3, 20, 4, '00000028'); c.round(x, y, 9, 7, '3f7a35'); c.round(x - 1, y - 2, 7, 5, '64a54d'); for (const [i, j, k] of [[-4, -3, 'e2645a'], [2, -4, 'e9b0d0'], [4, 1, 'f3d25a'], [-2, 1, 'e9b0d0']] as [number, number, string][]) rect(c, x + i, y + j, 2, 2, k); }
  return { grid: g, lamps };
}

/** The grid in the letters of `walk`: x blocked, o grass, s a floor or a path. What stands on a floor doesn't block. */
export const walkOf = (grid: Grid): string[] => grid.map((row) => row.map((k) => (k === '#' ? 'x' : k === 'g' ? 'o' : 's')).join('').replace(/(.)\1+/g, (run, l: string) => `${run.length}${l}`));
