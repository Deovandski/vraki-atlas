// The inside of Forway's palace, the Black Tower, cut open from the side. Its lowest seven floors are Forway's embassy, the same as
// everywhere (embassy.ts); over them are the floors for Sapphire adventurers and officials, and under the ground is the research
// (City.md › Forway › Forway Palace). It is three times as tall as an embassy (Deovandski, 2026-12-26). What stands on its upper
// floors, and which ones are whose, is Claude's proposal.
import type { Canvas } from './canvas.ts';
import { BOARD, DARK, EDGE, GOLD, LIT, PAPER, PLANK, QUARTERS, STONE, desk, guard, insideEmbassy, lantern, mug, papers, person, shelf, shine } from './embassy.ts';
import type { Floor } from './inside.ts';
import type { SidePoint } from './sides.ts';

/** The first floor that is the officials'; the Sapphire adventurers have the ones between it and the embassy. */
const OFFICIALS = 15;

export function insidePalace(c: Canvas, points: SidePoint[], layout: unknown, floors: Floor[]): ReturnType<typeof insideEmbassy> {
  return insideEmbassy(c, points, layout, floors, (level, at, lamps, roll) => {
    const cellar = level(0), upper = floors.filter((f) => f.n > 7).sort((a, b) => a.n - b.n), top = upper[upper.length - 1], [mid] = at('stairs');

    // Its long banners, down the tower's sides, in the colours of the two quarters that have no pillar beside it.
    const [hang, end] = [level(13).y - 30, level(9).y]; for (const [s, k] of [[-1, QUARTERS[1]], [1, QUARTERS[3]]] as [number, string][]) { const wall = level(13).x[s < 0 ? 0 : 1] + s * 9, x = wall + s * 14; c.box(Math.min(wall, wall + s * 26), hang - 3, Math.max(wall, wall + s * 26), hang - 1, EDGE); c.box(x - 8, hang, x + 8, end, k); c.box(x - 8, hang, x + 8, hang + 2, GOLD); c.col(x + 8, hang + 3, end, DARK); for (let i = -8; i <= 8; i++) c.col(x + i, end + 1, end + 6 - (Math.abs(i) >> 1), k); }

    // Under the ground: cut rock, a laboratory, and the copies of every badge behind bars.
    const [x0, x1] = cellar.x, y = cellar.y; c.box(x0 - 7, y - 38, x1 + 7, y + 9, DARK); c.box(x0, y - 37, x1, y, '3b3542');
    for (let j = y - 34; j < y - 4; j += 6) for (let x = x0 + ((j % 12) ? 0 : 7); x < x1 - 8; x += 15) if (roll() < 0.75) c.box(x, j, x + 11, j + 3, roll() < 0.5 ? '463f4e' : '40394a');
    c.box(x0, y - 1, x1, y + 6, '6b6470'); for (let x = x0 + 4; x < x1; x += 16) c.row(x, Math.min(x1, x + 10), y + 2, '7d7682'); c.row(x0, x1, y - 1, '8b8492'); c.box(x0, y - 37, x1, y - 34, DARK);
    const [rx] = at('research'), [bx] = at('badge-repository');
    // Glass on the tables, a stone that glows in its cage, and a board full of sums.
    c.box(rx - 48, y - 30, rx - 20, y - 14, '15131f'); c.box(rx - 49, y - 31, rx - 19, y - 31, PLANK); for (let j = 0; j < 4; j++) for (let x = rx - 46; x < rx - 24;) { const n = 1 + ((roll() * 4) | 0); c.row(x, x + n, y - 28 + j * 4, j === 1 ? '6fe0d8' : 'c0cbdc'); x += n + 3; }
    const flask = (x: number, k: string) => { c.box(x - 1, y - 14, x, y - 12, 'c0cbdc'); c.box(x - 2, y - 11, x + 1, y - 9, k); c.dot(x - 2, y - 11, 'ffffff'); };
    person(c, rx - 10, y - 4, 'ffffff', 'e8b84a'); desk(c, rx - 6, y, 15); flask(rx - 16, '63c74d'); flask(rx + 1, 'f6757a'); flask(rx + 6, '4fc1ee'); person(c, rx + 50, y + 1, 'ffffff');
    c.box(rx + 18, y - 5, rx + 38, y, EDGE); c.box(rx + 20, y - 6, rx + 36, y - 6, LIT); shine(c, rx + 28, y - 15, 5, 7); for (let x = rx + 20; x <= rx + 36; x += 4) c.col(x, y - 25, y - 7, '8b9bb4'); c.row(rx + 20, rx + 36, y - 26, '8b9bb4'); lamps.push([rx + 28, y - 15]);
    const [a, b] = [bx - 40, bx + 44]; c.box(a, y - 33, b, y - 1, PLANK); for (let j = 0; j < 5; j++) for (let x = a + 2; x < b - 2; x += 5) { const q = y - 32 + j * 6; c.box(x, q, x + 3, q + 4, DARK); if (roll() < 0.9) { c.box(x + 1, q + 1, x + 2, q + 3, ['d9a866', 'b86f50', 'ead4aa', '3a4466'][(roll() * 4) | 0]); c.dot(x + 1, q + 1, ['ffffff', GOLD, '6fe0d8', 'c0cbdc'][(roll() * 4) | 0]); } }
    for (let x = a; x <= b; x += 7) c.col(x, y - 34, y - 1, '8b9bb4'); c.row(a, b, y - 18, '8b9bb4'); c.box(bx - 1, y - 20, bx + 3, y - 15, GOLD); c.dot(bx + 1, y - 17, DARK); guard(c, a - 9, y + 2);
    shelf(c, mid + 42, mid + 80, y - 1, 30, roll); c.box(x0 + 4, y - 9, x0 + 16, y, BOARD); c.row(x0 + 4, x0 + 16, y - 5, PLANK); c.box(x0 + 19, y - 7, x0 + 29, y, BOARD); c.row(x0 + 19, x0 + 29, y - 4, PLANK); flask(x0 + 12, '6fe0d8'); // what the experiments are made with

    // The upper floors: a room on each side of the stairs, `l` to `r`, with its feet at `h`.
    type Room = (l: number, r: number, h: number) => void;
    const table = (x: number, h: number, w: number) => { c.box(x - w, h - 6, x + w, h - 5, BOARD); c.box(x - 1, h - 5, x + 1, h, PLANK); };
    const lounge: Room = (l, r, h) => { const x = (l + r) >> 1; table(x, h, 9); mug(c, x - 5, h - 7); mug(c, x + 5, h - 7); person(c, x - 14, h - 1, '124e89', 'e8b84a'); person(c, x + 14, h - 1, '124e89', 'a22633'); };
    const arms: Room = (l, r, h) => { c.row(l + 4, l + 40, h - 27, BOARD); c.row(l + 4, l + 40, h - 12, BOARD); for (let i = 0; i < 6; i++) { const x = l + 8 + i * 6; c.col(x, h - 30, h - 6, i % 3 === 1 ? 'c49a62' : 'c0cbdc'); if (i % 3 === 1) c.box(x - 1, h - 32, x + 1, h - 29, 'c0cbdc'); else { c.row(x - 1, x + 1, h - 11, GOLD); c.dot(x, h - 30, 'ffffff'); } } for (const x of [l + 50, l + 64]) if (x < r - 5) { c.col(x, h - 8, h, PLANK); c.box(x - 3, h - 17, x + 3, h - 8, '2f6fd0'); c.row(x - 3, x + 3, h - 13, '7fb4f5'); c.box(x - 2, h - 22, x + 2, h - 18, 'c0cbdc'); c.row(x - 1, x + 1, h - 20, DARK); } };
    const beds: Room = (l, r, h) => { for (let x = l + 6; x + 26 <= r; x += 33) for (const j of [0, 14]) { c.box(x, h - 5 - j, x + 26, h - 3 - j, BOARD); c.box(x + 1, h - 8 - j, x + 25, h - 6 - j, '2f6fd0'); c.box(x + 1, h - 9 - j, x + 7, h - 7 - j, 'ffffff'); c.col(x, h - 22, h, PLANK); c.col(x + 26, h - 22, h, PLANK); } };
    const maps: Room = (l, r, h) => { const x = (l + r) >> 1; c.box(x - 20, h - 31, x + 20, h - 14, BOARD); c.box(x - 18, h - 29, x + 18, h - 16, 'ead4aa'); c.round(x - 6, h - 22, 8, 4, '8cc46a'); c.round(x + 9, h - 23, 5, 4, '8cc46a'); c.dots([[x - 10, h - 22], [x - 4, h - 23], [x + 8, h - 24], [x + 11, h - 21]], 'e43b44'); person(c, x - 25, h - 1, '124e89', '3f2832'); table(x + 4, h, 14); papers(c, x, h + 2); };
    const books: Room = (l, r, h) => { const x = (l + r) >> 1; shelf(c, x - 24, x - 3, h - 1, 32, roll); shelf(c, x + 3, x + 24, h - 1, 32, roll); };
    const work: Room = (l, r, h) => { const w = r - l; for (const [i, k] of [[0.25, '733e39'], [0.75, 'e8b84a']] as [number, string][]) { const x = Math.round(l + w * i); person(c, x, h - 4, '262b44', k); desk(c, x, h, 11); papers(c, x + 6, h); } c.box(l + 8, h - 30, r - 8, h - 19, PLANK); for (let x = l + 10; x < r - 12; x += 7) c.box(x, h - 28, x + 4, h - 21, roll() < 0.8 ? [PAPER, 'ead4aa', '6fa8dc'][(roll() * 3) | 0] : DARK); };
    /** Where somebody goes to speak with the representative of a kingdom or a city (City.md › Forway › Marriage). */
    const speaks = (k: string): Room => (l, r, h) => { const x = (l + r) >> 1; c.box(x - 7, h - 33, x + 7, h - 15, k); c.box(x - 7, h - 33, x + 7, h - 32, GOLD); for (let i = -7; i <= 7; i++) c.col(x + i, h - 14, h - 11 - (Math.abs(i) >> 1), k); person(c, x, h - 4, 'ffffff', '733e39'); desk(c, x, h, 13); papers(c, x + 8, h); person(c, x - 22, h + 1, 'be4a2f', 'e8b84a'); };
    const vault: Room = (l, r, h) => { const x = (l + r) >> 1; c.round(x - 12, h - 16, 14, 14, DARK); c.round(x - 12, h - 16, 13, 13, '8b9bb4'); c.round(x - 12, h - 16, 10, 10, 'c0cbdc'); c.round(x - 12, h - 16, 3, 3, EDGE); for (const [i, j] of [[8, 0], [18, 0], [13, 6]]) { c.box(x + i, h - 5 - j, x + i + 8, h - j, PLANK); c.row(x + i, x + i + 8, h - 5 - j, GOLD); c.dot(x + i + 4, h - 3 - j, GOLD); } guard(c, x + 7, h + 3); };
    const wallShine: Room = (l, r, h) => shine(c, (l + r) >> 1, h - 21, 6, 9);
    const sapphire: Room = (l, r, h) => { const x = (l + r) >> 1; for (const [i, w] of [[-4, 0], [-3, 2], [-2, 4], [-1, 5], [0, 5], [1, 4], [2, 3], [3, 2], [4, 1], [5, 0]]) c.row(x - w, x + w, h - 25 + i, i < 0 ? '7fb4f5' : '2f6fd0'); c.dots([[x - 2, h - 27], [x - 3, h - 26]], 'ffffff'); lounge(l, r, h); };
    const theirs: [Room, Room][] = [[books, sapphire], [arms, maps], [beds, wallShine], [lounge, arms], [wallShine, beds], [maps, books], [arms, lounge]];
    const officials: [Room, Room][] = [[work, speaks(QUARTERS[0])], [speaks(QUARTERS[1]), work], [work, speaks(QUARTERS[2])], [speaks(QUARTERS[3]), work], [books, wallShine], [work, books], [vault, work]];
    for (const f of upper) {
      const rooms = f.n < OFFICIALS ? theirs[(f.n - 8) % theirs.length] : officials[(f.n - OFFICIALS) % officials.length];
      if (f !== top) { rooms[0](f.x[0], mid - 36, f.y); rooms[1](mid + 36, f.x[1], f.y); }
      for (const x of [f.x[0] + 4, f.x[1] - 4]) lantern(c, x, f.y - 29, lamps);
    }
    // The highest: the long table where the kings and the cities' people sit down once a year.
    const [hx] = at('officials'), h = top.y, w = top.x[0]; for (const [i, k, coat] of [[-20, 'e8b84a', '8d5fc4'], [-8, '3f2832', 'a22633'], [4, 'c0cbdc', GOLD], [16, 'b86f50', '3e8948']] as [number, string, string][]) { c.box(hx + i - 3, h - 15, hx + i + 3, h - 4, PLANK); person(c, hx + i, h - 4, coat, k); }
    shine(c, hx - 2, h - 25, 9, 7); desk(c, hx - 2, h, 24); papers(c, hx - 12, h); papers(c, hx + 11, h); c.box(hx - 1, h - 10, hx + 2, h - 9, PAPER);
    QUARTERS.forEach((k, i) => { const x = w + 14 + i * 9; c.box(x, h - 33, x + 6, h - 14, k); c.row(x, x + 6, h - 33, GOLD); c.dot(x + 3, h - 13, k); }); guard(c, w + 60, h + 1); guard(c, w + 8, h + 1);

    for (const x of [x0 + 22, mid - 44, mid + 92]) lantern(c, x, y - 29, lamps);
    c.box(x0 - 8, level(1).y + 7, x1 + 8, level(1).y + 9, STONE);
  });
}
