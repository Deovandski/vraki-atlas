// The inside of Forway's palace, the Black Castle, cut open from the side. Its lowest seven floors are Forway's embassy, the same as
// everywhere (embassy.ts); over them are the floors for Sapphire adventurers and officials, and under the ground is the research
// (City.md › Forway › Forway Palace). How many upper floors there are, and what stands in them, is Claude's proposal.
import type { Canvas } from './canvas.ts';
import { BOARD, DARK, EDGE, GOLD, LIT, PAPER, PLANK, QUARTERS, STONE, desk, guard, insideEmbassy, lantern, mug, papers, person, shelf, shine } from './embassy.ts';
import type { Floor } from './inside.ts';
import type { SidePoint } from './sides.ts';

export function insidePalace(c: Canvas, points: SidePoint[], layout: unknown, floors: Floor[]): ReturnType<typeof insideEmbassy> {
  return insideEmbassy(c, points, layout, floors, (level, at, lamps, roll) => {
    const [cellar, sapphire, hall] = [level(0), level(8), level(9)];

    // Its long banners, in the colours of the two quarters that have no pillar beside it, and the sapphire over the eighth floor.
    for (const [x, k] of [[sapphire.x[0] - 20, QUARTERS[1]], [sapphire.x[1] + 20, QUARTERS[3]]] as [number, string][]) { c.col(x, sapphire.y - 34, level(7).y - 42, EDGE); c.box(x - 6, sapphire.y - 32, x + 6, sapphire.y - 8, k); c.box(x - 6, sapphire.y - 32, x + 6, sapphire.y - 31, GOLD); for (let i = -6; i <= 6; i++) c.col(x + i, sapphire.y - 7, sapphire.y - 7 + 3 - (Math.abs(i) >> 1), k); }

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

    shelf(c, x0 + 46, x0 + 86, y - 1, 30, roll); c.box(x0 + 12, y - 9, x0 + 24, y, BOARD); c.row(x0 + 12, x0 + 24, y - 5, PLANK); c.box(x0 + 27, y - 7, x0 + 37, y, BOARD); c.row(x0 + 27, x0 + 37, y - 4, PLANK); flask(x0 + 20, '6fe0d8'); // what the experiments are made with

    // The eighth: where Sapphire adventurers meet, with a sapphire on the wall.
    const [sx] = at('sapphire-adventurers'), s = sapphire.y; for (const [i, w] of [[-4, 0], [-3, 2], [-2, 4], [-1, 5], [0, 5], [1, 4], [2, 3], [3, 2], [4, 1], [5, 0]]) c.row(sx - w, sx + w, s - 26 + i, i < 0 ? '7fb4f5' : '2f6fd0'); c.dots([[sx - 2, s - 28], [sx - 3, s - 27]], 'ffffff');
    c.box(sx - 9, s - 6, sx + 9, s - 5, 'a87846'); c.box(sx - 1, s - 5, sx + 1, s, PLANK); mug(c, sx - 5, s - 7); mug(c, sx + 5, s - 7); person(c, sx - 14, s - 1, '124e89', 'e8b84a'); person(c, sx + 14, s - 1, '124e89', 'a22633'); shelf(c, sapphire.x[0] + 82, sapphire.x[0] + 96, s - 1, 28, roll);
    // The ninth: the long table where the kings and the cities' people sit down once a year.
    const [hx] = at('officials'), h = hall.y; shine(c, hx - 30, h - 21, 5, 8); shine(c, hx + 26, h - 21, 5, 8); QUARTERS.forEach((k, i) => { const x = hx - 13 + i * 7; c.box(x, h - 32, x + 4, h - 17, k); c.dot(x + 2, h - 16, k); });
    for (const [i, k] of [[-25, 'e8b84a'], [-13, '3f2832'], [0, 'c0cbdc'], [13, 'b86f50']] as [number, string][]) { c.box(hx + i - 3, h - 15, hx + i + 3, h - 4, PLANK); person(c, hx + i, h - 4, ['8d5fc4', 'a22633', GOLD, '3e8948'][(i + 25) % 4], k); }
    desk(c, hx - 6, h, 28); papers(c, hx - 18, h); papers(c, hx + 7, h); c.box(hx - 5, h - 10, hx - 2, h - 9, PAPER);

    for (const [f, xs] of [[cellar, [rx - 62, bx - 58, x0 + 26]], [sapphire, [sx - 26, sx + 11]], [hall, [hx - 40, hx + 40]]] as [Floor, number[]][]) for (const x of xs) lantern(c, x, f.y - 29, lamps);
    c.box(x0 - 8, level(1).y + 7, x1 + 8, level(1).y + 9, STONE);
  });
}
