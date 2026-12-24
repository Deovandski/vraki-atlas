// A layout as the games show it, for the map: loaded when it's first turned on, since the drawing is its own piece of code.
import { PARTS, keyOf, type Atlas, type Layout } from '../../atlas/model.ts';
import { pixelView } from '../../atlas/pixel/view.ts';
import type { App } from './app.ts';

/** A layout as it is now, with the changes made here. */
function layoutNow(atlas: Atlas, id: string): Layout {
  const out = { ...atlas.get(keyOf(`layout:${id}/head`, id)), id } as Layout;
  for (const part of PARTS) out[part] = atlas.all(`layout:${id}/${part}`).map(([, item]) => item);
  return out;
}

export function showPixelArt(app: App, id: string, art: Element): void {
  if (app.view !== id || app.under !== 'pixel') return; // another town was opened while this was loading
  const { picture: { w, h, px }, data: { frame } } = pixelView(layoutNow(app.atlas, id), app.looks), canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const pen = canvas.getContext('2d')!, image = pen.createImageData(w, h);
  px.forEach((c, i) => { image.data.set([c >> 16, (c >> 8) & 255, c & 255, 255], i * 4); });
  pen.putImageData(image, 0, 0);
  art.querySelector('.pixel-art')?.remove();
  art.insertAdjacentHTML('beforeend', `<image class="pixel-art" href="${canvas.toDataURL()}" x="${frame.from[0]}" y="${frame.from[1]}" width="${w / frame.scale}" height="${h / frame.scale}"/>`);
}
