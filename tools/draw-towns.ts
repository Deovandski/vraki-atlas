// Draws the pixel pictures of the towns for the whole year, in worker threads: one takes about a second. The ground comes
// with them, for whoever walks there. Used by tools/data/steps/details.ts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import type { Layout, Point } from '../src/atlas/model.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';
import { sideView } from '../src/atlas/pixel/sides.ts';
import { momentsOf } from '../src/atlas/seasons.ts';
import { groundOf, type Ground } from '../src/atlas/strolls.ts';
import { pixelView, type Looks } from '../src/atlas/pixel/view.ts';

/** A town to draw. With `side`, it is that second view of it: the one from outside. */
export interface Order {
  layout: Layout;
  side?: string;
}
export interface Drawn {
  id: string;
  w: number;
  h: number;
  /** One picture for each of YEAR (src/atlas/pixel/canvas.ts), or only the summer's where there are no seasons. */
  rgb: Uint8Array[];
  /** When each pixel turns. */
  turn: Uint8Array | null;
  from: Point;
  scale: number;
  ground: Ground | null;
}

/** `take` gets each town as it is ready, and a thread goes on when it is done with it, so that they never pile up. */
export async function drawTowns(orders: Order[], take: (drawn: Drawn) => Promise<void>): Promise<void> {
  const left = [...orders];
  await Promise.all(
    Array.from(
      { length: Math.min(os.availableParallelism(), orders.length) },
      () =>
        new Promise<void>((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url)),
            next = () => {
              const order = left.shift();
              if (order) worker.postMessage(order);
              else worker.terminate().then(() => resolve(), reject);
            };
          worker.on('message', (drawn: Drawn) => void take(drawn).then(next, reject));
          worker.once('error', reject);
          next();
        }),
    ),
  );
}

if (!isMainThread) {
  const drafts = path.resolve(import.meta.dirname, '..', 'drafts'),
    read = (file: string): unknown => JSON.parse(fs.readFileSync(path.join(drafts, file), 'utf8'));
  const looks = read('pixel.json') as Looks,
    scenery = new Scenery(read('scenery.json') as { rows: string[] }),
    second = read('sides.json') as Parameters<typeof sideView>[1];
  parentPort!.on('message', ({ layout, side }: Order) => {
    const view = side && second.sides.find((s) => s.id === side),
      { picture, data } = view
        ? sideView(view, second, layout, looks, scenery, true)
        : pixelView(layout, looks, scenery, second, true),
      { w, h, layers, things } = picture;
    const drawn: Drawn = {
      id: layout.id,
      w,
      h,
      rgb: layers.map((px) => {
        const out = new Uint8Array(w * h * 3);
        px.forEach((c, i) => {
          out[i * 3] = c >> 16;
          out[i * 3 + 1] = (c >> 8) & 255;
          out[i * 3 + 2] = c & 255;
        });
        return out;
      }),
      turn: things && momentsOf(things),
      from: data.frame.from as Point,
      scale: data.frame.scale,
      ground: view ? null : groundOf(data, layout),
    };
    parentPort!.postMessage(drawn);
  });
}
