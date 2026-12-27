// The Detailed View on the world map: every place's picture lies on the map where the place is, however far out the map
// is zoomed (Static), or comes into view with the zoom, as in The Lenders of Vraki (Dynamic; the rules are in zoom.ts).
// Loaded when a view is on (map.ts). Far away a small copy is opened; the full one waits until it's close.
import { placeSpot } from '../../atlas/actions.ts';
import type { Point } from '../../atlas/model.ts';
import { wear, type Wear } from '../../atlas/seasons.ts';
import { fade, townOf, type Detail, type Town } from '../../atlas/towns.ts';
import { closest, crowded, gameUnit, openAt, seenAt, stepTo, type Lies } from '../../atlas/zoom.ts';
import type { App } from './app.ts';

/** `inside` is the picture of a town in its mountain, under the one from outside: only when Dynamic. */
interface Shown {
  town: Town & Lies;
  village: boolean;
  el: SVGGElement;
  image: SVGImageElement;
  inside: SVGImageElement | null;
  edits: string;
}
/** The part of the map that is on the screen, and its zoom. */
export interface Seen {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  k: number;
}

const SMALL = 160; // pixels across a small copy (tools/data.ts)

export class DetailLayer {
  private shown = new Map<string, Shown>();
  private kind = '';
  private order = '';
  /** Places changed here, drawn again: by place, with the changes the drawing has. */
  private drawn = new Map<string, { edits: string; href: string; inside?: string; at: Omit<Detail, 'file'> }>();
  private drawing = 0;
  /** How the greens of a town look today (seasons.ts), or nothing for as they were drawn. */
  wearing: (at: Point) => Wear | null = () => null;
  private worn = new Map<string, string | Promise<string>>();
  private app: App;
  private group: SVGGElement;
  private seen: () => Seen;
  constructor(app: App, group: SVGGElement, seen: () => Seen) {
    this.app = app;
    this.group = group;
    this.seen = seen;
  }

  clear(): void {
    clearTimeout(this.drawing);
    this.group.replaceChildren();
    this.shown.clear();
    this.order = '';
  }

  /** Puts the pictures where the places are now. */
  draw(): void {
    const { app } = this,
      files = app.details[app.detail] ?? {},
      dynamic = app.zooming === 'dynamic',
      kind = `${app.detail} ${app.zooming}`;
    if (this.kind !== kind) {
      this.clear();
      this.kind = kind;
    }
    this.group.classList.toggle('is-dynamic', dynamic);
    const villages = dynamic
      ? app.atlas
          .all('places')
          .filter(([, p]) => p.kind === 'village')
          .map(([, p]): Point => [Number(p.x), Number(p.y)])
      : [];
    const changed = app.pixel ? this.changes() : new Map<string, string>(),
      ids = new Set(app.atlas.layouts().filter((id) => files[id] || changed.has(id)));
    for (const [id, { el }] of this.shown)
      if (!ids.has(id)) {
        el.remove();
        this.shown.delete(id);
      }
    let added = false;
    for (const id of ids) {
      const edits = changed.get(id) ?? '',
        at = this.fresh(id, edits)?.at ?? files[id] ?? this.guess(id),
        lies = townOf(app.atlas, id, at),
        spot = placeSpot(app.atlas, id);
      const local = app.atlas.frame(id)?.space === 'local',
        unnamed = id.startsWith('unnamed-');
      let it = this.shown.get(id);
      if (!lies || !spot) {
        it?.el.remove();
        this.shown.delete(id);
        continue;
      }
      const town = { ...lies, id, spot };
      if (dynamic && local && !unnamed) town.size = crowded(spot, villages, at.size);
      if (!it) {
        const el = document.createElementNS('http://www.w3.org/2000/svg', 'g'),
          image = this.picture(),
          inside = dynamic && files[id]?.inside ? this.picture() : null;
        el.append(...(inside ? [inside, image] : [image]));
        el.dataset.town = id;
        it = { town, village: unnamed || app.atlas.get(`places/${id}`)?.kind === 'village', el, image, inside, edits };
        this.shown.set(id, it);
        added = true;
      }
      Object.assign(it, { town, edits });
      const {
        at: [x, y],
        size: [w, h],
      } = town;
      it.el.setAttribute('transform', `translate(${x} ${y})`);
      for (const image of [it.image, it.inside]) {
        image?.style.setProperty('--least', String(town.least / w));
        for (const [name, value] of Object.entries({ x: -w / 2, y: -h / 2, width: w, height: h }))
          image?.setAttribute(name, String(value));
      }
    }
    // Small ones over large ones, so a village stays visible beside a city.
    if (added && !dynamic)
      this.group.append(...[...this.shown.values()].sort((a, b) => b.town.size[0] - a.town.size[0]).map((s) => s.el));
    this.look();
  }

  private picture(): SVGImageElement {
    const image = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    image.addEventListener('load', () => image.classList.add('has-come'), { once: true });
    return image;
  }
  /** The towns whose own picture is on the screen, for whoever walks in them. One that is seen from outside has nobody to show. */
  here(): { id: string; at: Point; size: Point }[] {
    const seen = this.seen();
    return [...this.shown]
      .filter(
        ([
          id,
          {
            el,
            town: {
              at: [x, y],
              size: [w, h],
            },
          },
        ]) =>
          el.style.display !== 'none' &&
          x + w / 2 > seen.x0 &&
          x - w / 2 < seen.x1 &&
          y + h / 2 > seen.y0 &&
          y - h / 2 < seen.y1 &&
          !this.app.second.sides.some((s) => s.of === id && s.side === 'outside'),
      )
      .map(
        ([
          id,
          {
            town: { at, size },
          },
        ]) => ({ id, at, size }),
      );
  }
  private lies(): Lies[] {
    return [...this.shown.values()].map((it) => it.town);
  }
  /** How far in the map goes with this part of it on the screen, in the game. */
  closest(part: [number, number, number, number]): number {
    return closest(this.lies(), part) * gameUnit(innerWidth, innerHeight);
  }
  /** Where one step of the game's zoom goes, from what is in the middle of the screen. */
  step({ at, k }: { at: Point; k: number }, closer: boolean, width: number, height: number): { at: Point; k: number } {
    const unit = gameUnit(innerWidth, innerHeight),
      to = stepTo(
        this.lies(),
        /^places\/(.+)/.exec(this.app.selected ?? '')?.[1] ?? null,
        [width / unit, height / unit],
        { at, k: k / unit },
        closer,
      );
    return { at: to.at, k: to.k * unit };
  }

  /** Opens the pictures that are on the screen, as sharp as this zoom needs. */
  look(): void {
    if (this.app.zooming === 'dynamic') this.follow();
    else this.lie();
  }
  /** Dynamic: each picture is there as much as the game shows it at this zoom. */
  private follow(): void {
    const { app } = this,
      seen = this.seen(),
      k = seen.k / gameUnit(innerWidth, innerHeight),
      dots = Math.min(devicePixelRatio, 2),
      here: Shown[] = [];
    let next: string | undefined;
    for (const [id, it] of this.shown) {
      const {
          at: [x, y],
          size: [w, h],
        } = it.town,
        there = seenAt(it.village, k);
      const on = there > 0 && x + w / 2 > seen.x0 && x - w / 2 < seen.x1 && y + h / 2 > seen.y0 && y - h / 2 < seen.y1;
      it.el.style.display = on ? '' : 'none';
      if (!on) continue;
      here.push(it);
      const near = w * seen.k * dots > SMALL * 1.25,
        own = this.fresh(id, it.edits),
        files = app.details[app.detail]?.[id],
        open = it.inside ? openAt(w, k) : 0;
      if (it.edits && !own) next ??= id;
      for (const [image, file, drawn, solid] of [
        [it.image, files?.file, own?.href, 1 - open * open],
        [it.inside, files?.inside, own?.inside, open],
      ] as const) {
        if (!image) continue;
        image.style.opacity = String(there * solid);
        image.classList.toggle('is-dots', app.pixel && w * seen.k * dots >= 640);
        if (!solid) continue;
        if (drawn) this.show(image, drawn, it);
        else if (file) this.show(image, this.file(image, file, near), it);
      }
    }
    // The widest first, and the one in the middle of the screen on top of those its size.
    const far = ({ town: { at } }: Shown) =>
      Math.hypot(at[0] - (seen.x0 + seen.x1) / 2, at[1] - (seen.y0 + seen.y1) / 2);
    const middle = here.length ? here.reduce((a, b) => (far(b) < far(a) ? b : a)) : null,
      wide = (it: Shown) => it.town.size[0] * (it === middle ? 0.6 : 1);
    here.sort((a, b) => wide(b) - wide(a));
    const order = here.map((it) => it.town.id).join(' ');
    if (order !== this.order) {
      this.order = order;
      this.group.append(...here.map((it) => it.el));
    }
    clearTimeout(this.drawing);
    if (next) this.drawing = window.setTimeout(() => this.redraw(next), 600);
  }
  /** Static: every picture is there, at least as large as can be seen. */
  private lie(): void {
    const { app } = this,
      seen = this.seen(),
      dots = Math.min(devicePixelRatio, 2);
    let next: string | undefined;
    for (const [id, it] of this.shown) {
      const {
          at: [x, y],
          size: [w, h],
          least,
        } = it.town,
        grown = Math.max(1, least / (w * seen.k)),
        [a, b] = [(w * grown) / 2, (h * grown) / 2];
      if (x + a < seen.x0 || x - a > seen.x1 || y + b < seen.y0 || y - b > seen.y1) continue;
      const near = w * grown * seen.k * dots > SMALL * 1.25,
        own = this.fresh(id, it.edits),
        file = app.details[app.detail]?.[id]?.file;
      if (own) {
        this.show(it.image, own.href, it);
        continue;
      }
      if (it.edits && (near || !file)) next ??= id; // drawing one takes a moment, so only where it can be seen
      if (file) this.show(it.image, this.file(it.image, file, near), it);
    }
    clearTimeout(this.drawing);
    if (next) this.drawing = window.setTimeout(() => this.redraw(next), 600);
  }
  /** The file for this zoom. A picture that is open in full stays so. */
  private file(image: SVGImageElement, file: string, near: boolean): string {
    const full = `${this.app.base}/data/${file}.webp`;
    return near || image.dataset.of === full ? full : `${this.app.base}/data/${file}-small.webp`;
  }
  private show(image: SVGImageElement, href: string, { town, edits }: Shown): void {
    const { app } = this,
      made = app.details[app.detail]?.[town.id],
      // A picture by the illustrators stays as they painted it.
      wears = app.detail === 'pixel' || made?.stand || edits ? this.wearing(town.spot) : null,
      key = `${href} ${wears?.key ?? ''}`;
    image.dataset.of = href;
    if (image.dataset.is === key) return;
    image.dataset.is = key;
    if (!wears) {
      image.setAttribute('href', href);
      return;
    }
    let worn = this.worn.get(key);
    if (!worn) {
      worn = dressed(href, wears).catch(() => href);
      this.worn.set(key, worn);
      // As many as every town has twice over: the oldest goes, unless it's on the screen.
      for (const [old, url] of this.worn) {
        if (this.worn.size <= 300) break;
        if (this.group.querySelector(`image[data-is="${CSS.escape(old)}"]`)) continue;
        this.worn.delete(old);
        void Promise.resolve(url).then((u) => u.startsWith('blob:') && URL.revokeObjectURL(u));
      }
    }
    if (!image.hasAttribute('href')) image.setAttribute('href', href);
    void Promise.resolve(worn).then((url) => {
      if (image.dataset.is === key) image.setAttribute('href', url);
    });
  }

  /** Which layouts were changed here, and how. A picture made by hand stays as it is. */
  private changes(): Map<string, string> {
    const out = new Map<string, string>(),
      { detail } = this.app,
      made = detail === 'pixel' ? {} : this.app.details[detail];
    for (const c of this.app.atlas.changes()) {
      const id = /^layout:([^/]+)\//.exec(c.key)?.[1];
      if (id && (!made[id] || made[id].stand)) out.set(id, `${out.get(id) ?? ''}${JSON.stringify(c)}`);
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
    const it = this.shown.get(id),
      edits = it?.edits;
    if (!it || !edits) return;
    const outside = this.app.second.sides.find((s) => s.of === id && s.side === 'outside');
    const { drawTown } = await import('./pixel-art.ts'),
      { canvas, from, scale } = await drawTown(this.app, id, outside);
    const at = outside ? this.app.details.pixel?.[id] : { from, scale, size: [canvas.width, canvas.height] as Point };
    if (!at || this.shown.get(id)?.edits !== edits) return;
    const inside = it.inside ? faded((await drawTown(this.app, id)).canvas) : undefined;
    if (this.shown.get(id)?.edits !== edits) return;
    this.drawn.set(id, { edits, href: faded(canvas), inside, at });
    this.draw();
  }
}

/** A picture in its season, as an address to show it from. */
async function dressed(href: string, wears: Wear): Promise<string> {
  const image = new Image();
  image.src = href;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(image, 0, 0);
  const all = pen.getImageData(0, 0, canvas.width, canvas.height);
  wear(all.data, wears);
  pen.putImageData(all, 0, 0);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
  if (!blob) throw new Error(href);
  const url = URL.createObjectURL(blob),
    ready = new Image();
  ready.src = url;
  await ready.decode(); // so that nothing blinks when it takes the other one's place
  return url;
}
/** A picture drawn here, fading out at its border like the others. */
function faded(canvas: HTMLCanvasElement): string {
  const pen = canvas.getContext('2d')!,
    image = pen.getImageData(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < image.width; x++)
      image.data[(y * image.width + x) * 4 + 3] = Math.round(255 * fade(x, y, image.width, image.height));
  pen.putImageData(image, 0, 0);
  return canvas.toDataURL();
}
