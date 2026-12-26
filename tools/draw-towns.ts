// Draws the pixel pictures of layouts that have none in views/ (the villages with no name yet), each in a worker thread of
// its own: one takes most of a second. The ground comes with them, for whoever walks there. Used by tools/data.ts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import type { Layout, Point } from '../src/atlas/model.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';
import { groundOf, type Ground } from '../src/atlas/strolls.ts';
import { pixelView, type Looks } from '../src/atlas/pixel/view.ts';

export interface Drawn {
  id: string;
  w: number;
  h: number;
  rgb: Uint8Array;
  from: Point;
  scale: number;
  ground: Ground;
}

export async function drawTowns(layouts: Layout[]): Promise<Drawn[]> {
  const threads = Math.min(os.availableParallelism(), layouts.length);
  const parts = await Promise.all(
    Array.from(
      { length: threads },
      (_, t) =>
        new Promise<Drawn[]>((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: layouts.filter((_, i) => i % threads === t),
          });
          worker.once('message', resolve);
          worker.once('error', reject);
          worker.once('exit', (code) => {
            if (code) reject(new Error(`Drawing the towns stopped (${code})`));
          });
        }),
    ),
  );
  return parts.flat();
}

if (!isMainThread) {
  const drafts = path.resolve(import.meta.dirname, '..', 'drafts'),
    read = (file: string): unknown => JSON.parse(fs.readFileSync(path.join(drafts, file), 'utf8'));
  const looks = read('pixel.json') as Looks,
    scenery = new Scenery(read('scenery.json') as { rows: string[] });
  parentPort!.postMessage(
    (workerData as Layout[]).map((layout): Drawn => {
      const {
          picture: { w, h, px },
          data,
        } = pixelView(layout, looks, scenery),
        rgb = new Uint8Array(w * h * 3);
      px.forEach((c, i) => {
        rgb[i * 3] = c >> 16;
        rgb[i * 3 + 1] = (c >> 8) & 255;
        rgb[i * 3 + 2] = c & 255;
      });
      return {
        id: layout.id,
        w,
        h,
        rgb,
        from: data.frame.from as Point,
        scale: data.frame.scale,
        ground: groundOf(data),
      };
    }),
  );
}
