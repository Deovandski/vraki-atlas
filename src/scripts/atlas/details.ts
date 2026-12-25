// The Detailed View on the world map: every place's picture lies on the map where the place is, however far out the map
// is zoomed. Loaded when a view is on (map.ts). Far away a small copy is opened; the full one waits until it's close.
import type { Point } from '../../atlas/model.ts';
import { fade, townOf, type Detail, type Town } from '../../atlas/towns.ts';
import type { App } from './app.ts';

interface Shown { town: Town; el: SVGGElement; image: SVGImageElement; file: string; edits: string }
/** The part of the map that is on the screen, and its zoom. */
export interface Seen { x0: number; y0: number; x1: number; y1: number; k: number }

const SMALL = 160; // pixels across a small copy (tools/data.ts)

export class DetailLayer {
  private shown = new Map<string, Shown>();
  private kind = '';
  /** Places changed here, drawn again: by place, with the changes the drawing has. */
  private drawn = new Map<string, { edits: string; href: string; at: Omit<Detail, 'file'> }>();
  private drawing = 0;
  private app: App;
  private group: SVGGElement;
  private seen: () => Seen;
  constructor(app: App, group: SVGGElement, seen: () => Seen) { this.app = app; this.group = group; this.seen = seen; }

  clear(): void {
    clearTimeout(this.drawing);
    this.group.replaceChildren();
    this.shown.clear();
  }

  /** Puts the pictures where the places are now. */
  draw(): void {
    const { app } = this, files = app.details[app.detail] ?? {};
    if (this.kind !== app.detail) { this.clear(); this.kind = app.detail; }
    const changed = app.detail === 'pixel' ? this.changes() : new Map<string, string>(), ids = new Set(app.atlas.layouts().filter((id) => files[id] || changed.has(id)));
    for (const [id, { el }] of this.shown) if (!ids.has(id)) { el.remove(); this.shown.delete(id); }
    let added = false;
    for (const id of ids) {
      const edits = changed.get(id) ?? '', town = townOf(app.atlas, id, this.fresh(id, edits)?.at ?? files[id] ?? this.guess(id));
      let it = this.shown.get(id);
      if (!town) { it?.el.remove(); this.shown.delete(id); continue; }
      if (!it) {
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'g'), image = document.createElementNS('http://www.w3.org/2000/svg', 'image');
        el.append(image);
        el.dataset.town = id;
        it = { town, el, image, file: '', edits };
        this.shown.set(id, it);
        added = true;
      }
      Object.assign(it, { town, edits });
      const { at: [x, y], size: [w, h] } = town;
      it.el.setAttribute('transform', `translate(${x} ${y})`);
      it.image.style.setProperty('--least', String(town.least / w));
      for (const [name, value] of Object.entries({ x: -w / 2, y: -h / 2, width: w, height: h })) it.image.setAttribute(name, String(value));
    }
    // Small ones over large ones, so a village stays visible beside a city.
    if (added) this.group.append(...[...this.shown.values()].sort((a, b) => b.town.size[0] - a.town.size[0]).map((s) => s.el));
    this.look();
  }

  /** Opens the pictures that are on the screen, as sharp as this zoom needs. */
  look(): void {
    const { app } = this, seen = this.seen(), dots = Math.min(devicePixelRatio, 2);
    let next: string | undefined;
    for (const [id, it] of this.shown) {
      const { at: [x, y], size: [w, h], least } = it.town, grown = Math.max(1, least / (w * seen.k)), [a, b] = [(w * grown) / 2, (h * grown) / 2];
      if (x + a < seen.x0 || x - a > seen.x1 || y + b < seen.y0 || y - b > seen.y1) continue;
      const near = w * grown * seen.k * dots > SMALL * 1.25, own = this.fresh(id, it.edits), file = app.details[app.detail]?.[id]?.file;
      if (own) { this.show(it, own.href); continue; }
      if (it.edits && (near || !file)) next ??= id; // drawing one takes a moment, so only where it can be seen
      if (file && !(it.file && !near)) this.show(it, `${app.base}/data/${file}${near ? '' : '-small'}.webp`);
    }
    clearTimeout(this.drawing);
    if (next) this.drawing = window.setTimeout(() => this.redraw(next), 600);
  }
  private show(it: Shown, href: string): void {
    if (it.file === href) return;
    it.file = href;
    it.image.setAttribute('href', href);
  }

  /** Which layouts were changed here, and how. */
  private changes(): Map<string, string> {
    const out = new Map<string, string>();
    for (const c of this.app.atlas.changes()) {
      const id = /^layout:([^/]+)\//.exec(c.key)?.[1];
      if (id) out.set(id, `${out.get(id) ?? ''}${JSON.stringify(c)}`);
    }
    return out;
  }
  /** The picture drawn here, if nothing changed since. */
  private fresh(id: string, edits: string) {
    const own = this.drawn.get(id);
    return edits && own?.edits === edits ? own : undefined;
  }
  /** Where the picture of a layout started here will be, until it's drawn. */
  private guess(id: string): Omit<Detail, 'file'> {
    const [x0, y0, x1] = this.app.atlas.frame(id)?.bounds ?? [0, 0, 640];
    return { from: [x0, y0], scale: 640 / (x1 - x0), size: [640, 400] };
  }
  private async redraw(id: string): Promise<void> {
    const it = this.shown.get(id), edits = it?.edits;
    if (!it || !edits) return;
    const outside = this.app.second.sides.find((s) => s.of === id && s.side === 'outside');
    const { drawTown } = await import('./pixel-art.ts'), { canvas, from, scale } = await drawTown(this.app, id, outside);
    const at = outside ? this.app.details.pixel?.[id] : { from, scale, size: [canvas.width, canvas.height] as Point };
    if (!at || this.shown.get(id)?.edits !== edits) return;
    const pen = canvas.getContext('2d')!, image = pen.getImageData(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) image.data[(y * image.width + x) * 4 + 3] = Math.round(255 * fade(x, y, image.width, image.height));
    pen.putImageData(image, 0, 0);
    this.drawn.set(id, { edits, href: canvas.toDataURL(), at });
    this.draw();
  }
}
