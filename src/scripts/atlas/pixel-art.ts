// A layout as the games show it, for the map: loaded when it's first turned on, since the drawing is its own piece of code.
import { PARTS, keyOf, type Atlas, type Layout } from '../../atlas/model.ts';
import { Scenery } from '../../atlas/pixel/scenery.ts';
import { sideView } from '../../atlas/pixel/sides.ts';
import { pixelView } from '../../atlas/pixel/view.ts';
import type { App } from './app.ts';
import { name } from './draw.ts';

/** A layout as it is now, with the changes made here. */
function layoutNow(atlas: Atlas, id: string): Layout {
  const out = { ...atlas.get(keyOf(`layout:${id}/head`, id)), id } as Layout;
  for (const part of PARTS) out[part] = atlas.all(`layout:${id}/${part}`).map(([, item]) => item);
  return out;
}

/** What the ground is around every town (drafts/scenery.json), opened once. Without it a town still gets drawn, on plain ground. */
let country: Promise<Scenery | undefined> | undefined;
const scenery = (app: App) => (country ??= fetch(`${app.base}/data/scenery.json`, { cache: 'no-cache' })
  .then(async (res) => (res.ok ? new Scenery(await res.json() as { rows: string[] }) : Promise.reject(new Error(String(res.status)))))
  .catch((error: unknown) => { console.error(error); country = undefined; return undefined; }));

export async function showPixelArt(app: App, id: string, art: Element): Promise<void> {
  const side = app.side, around = await scenery(app);
  if (app.view !== id || app.side !== side || app.under !== 'pixel') return; // another town was opened while this was loading
  const second = app.second.sides.find((s) => s.id === side), town = layoutNow(app.atlas, id);
  if (second && !around) return app.say('The picture could not be loaded. Check your connection and open it again.');
  const { picture: { w, h, px }, data } = second ? sideView(second, app.second.points, town, app.looks, around!) : pixelView(town, app.looks, around);
  const canvas = document.createElement('canvas'), { from, scale } = second ? { from: [0, 0], scale: 1 } : data.frame;
  canvas.width = w; canvas.height = h;
  const pen = canvas.getContext('2d')!, image = pen.createImageData(w, h);
  px.forEach((c, i) => { image.data.set([c >> 16, (c >> 8) & 255, c & 255, 255], i * 4); });
  pen.putImageData(image, 0, 0);
  art.querySelectorAll('.pixel-art').forEach((old) => old.remove());
  // The layout isn't drawn over a second view, so its named spots come with the picture.
  const names = second ? data.points.filter((p) => p.name).map((p) => name(p.at, String(p.name))).join('') : '';
  art.insertAdjacentHTML('beforeend', `<image class="pixel-art" href="${canvas.toDataURL()}" x="${from[0]}" y="${from[1]}" width="${w / scale}" height="${h / scale}"/>${names && `<g class="pixel-art">${names}</g>`}`);
}
