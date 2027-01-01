// The hands of the editor: what turns presses and drags on the map into edits. main.ts gives them to its map (map.ts), and
// the map that other websites show has none, so nothing can be moved there.
import type { Drag } from '../../components/reusable/pan-zoom.ts';
import { moveBy, moveTo, nameOf, spotOf } from '../../atlas/actions.ts';
import { layoutList, reshapeZones, splitKey, type Item, type Key, type Point } from '../../atlas/model.ts';
import type { App } from './app.ts';
import * as draw from './draw.ts';
import type { MapView } from './map.ts';

export class Hands {
  private app: App;
  private map: MapView;
  /** The selected icon was held, so lifting the finger doesn't go in. */
  kept = false;

  constructor(map: MapView) {
    this.app = map.app;
    this.map = map;
    map.hands = this;
  }

  // ---- presses and drags
  /** Held still, or pressed with the right button: an icon a press goes in at is selected, to move it or change it. */
  hold(at: Point): boolean {
    const { app } = this;
    if (app.armed || app.picking) return false;
    const key = this.map.under(at)[0];
    if (!key || !app.ways.has(key)) return false;
    if (key === app.selected) {
      this.kept = true; // it may be on its way to being dragged
      return false;
    }
    app.select(key);
    app.say(`${nameOf(app.atlas, key)} is selected. Drag it to move it.`);
    this.map.svg.focus({ preventScroll: true });
    return true;
  }
  /** Puts down what is being placed or drawn, or picks a corner. False when the press is for the map itself. */
  tap(at: Point, target: Element): boolean {
    const { app } = this,
      armed = app.armed;
    if (armed?.kind === 'spot' || armed?.kind === 'brush') {
      armed.put(at);
      return true;
    }
    if (armed) {
      armed.points.push([Math.round(at[0] * 10) / 10, Math.round(at[1] * 10) / 10]);
      app.redraw();
      return true;
    }
    if (app.picking) return false;
    const corner = target.closest<SVGGElement>('[data-corner]'),
      between = target.closest<SVGGElement>('[data-between]');
    if (corner) {
      app.corner = corner.dataset.corner!;
      app.redraw();
      return true;
    }
    if (between) {
      this.addCorner(between.dataset.between!, null);
      return true;
    }
    return false;
  }
  grab(from: Point, target: Element): Drag | null {
    this.kept = false;
    const { app } = this,
      key = app.selected;
    if (app.armed?.kind === 'brush') return app.armed.grab(from);
    if (!key || app.armed) return null;
    const between = target.closest<SVGGElement>('[data-between]');
    if (between) {
      return {
        move: (to) => between.setAttribute('transform', `translate(${to[0]} ${to[1]})`),
        end: (to) => this.addCorner(between.dataset.between!, to),
        cancel: () => {},
      };
    }
    const corner = target.closest<SVGGElement>('[data-corner]');
    if (corner) {
      const id = corner.dataset.corner!;
      return {
        move: (to) => {
          corner.setAttribute('transform', `translate(${to[0]} ${to[1]})`);
          this.preview(this.withCorner(id, to) ?? {});
        },
        end: (to) => {
          app.corner = id;
          app.atlas.commit(`Reshape ${key}`, this.withCorner(id, to) ?? {});
        },
        cancel: () => app.redraw(),
      };
    }
    if (this.map.isGround(key) || !this.map.under(from).includes(key)) return null;
    const by = (to: Point): Record<Key, Item | null> => moveBy(app.atlas, key, to[0] - from[0], to[1] - from[1]);
    return {
      move: (to) => this.preview(by(to)),
      end: (to) => app.atlas.commit(`Move ${nameOf(app.atlas, key)}`, by(to)),
      cancel: () => app.redraw(),
    };
  }
  /** Show items where they would go, without changing them yet. */
  private preview(items: Record<Key, Item | null>): void {
    for (const [key, item] of Object.entries(items)) {
      const el = item && this.map.svg.querySelector(`[data-key="${CSS.escape(key)}"]`);
      if (!el || !item) continue;
      const shape = draw.ringsOf(key, item),
        spot = spotOf(item);
      if (shape) {
        const d = shape.closed ? draw.ringsPath(shape.rings) : draw.linePath(shape.rings[0], false);
        el.querySelectorAll('path').forEach((p) => p.setAttribute('d', d));
      } else if (spot) el.setAttribute('transform', `translate(${spot[0]} ${spot[1]})`);
    }
    this.map.groups.handles.querySelectorAll('.corner--new').forEach((el) => el.remove());
  }

  /** The corners of what is selected, and the shape that is being drawn. */
  draw(): void {
    this.drawHandles();
    this.drawDraft();
  }
  drawHandles(): void {
    const { app } = this;
    this.map.groups.handles.innerHTML =
      app.selected && !app.armed && !(app.selected.startsWith('zones/') && app.hidden.has('zones'))
        ? draw.handles(app.selected, app.atlas.get(app.selected), this.map.close, app.corner)
        : '';
  }
  private drawDraft(): void {
    const armed = this.app.armed;
    this.map.groups.draft.innerHTML =
      armed?.kind === 'shape'
        ? `<path class="draft" d="${draw.linePath(armed.points, armed.closed && armed.points.length > 2)}"/>` +
          armed.points
            .map(
              (p) => `<g class="corner" transform="translate(${p[0]} ${p[1]})"><g class="fix"><circle r="5"/></g></g>`,
            )
            .join('')
        : '';
  }

  // ---- corners
  private place(at: Point): Point {
    const l = this.app.selected ? layoutList(splitKey(this.app.selected).list) : null;
    const step = l && this.app.atlas.frame(l.place)?.space !== 'picture' ? 10 : 1;
    return [Math.round(at[0] * step) / step, Math.round(at[1] * step) / step];
  }
  /** What shares its border with a shape: every zone, or every closed area among a town's districts. Null for the rest. */
  private neighbours(key: Key, item: Item): [Key, Item][] | null {
    if (key.startsWith('zones/')) return this.app.atlas.all('zones');
    const { list } = splitKey(key),
      area = (d: Item) => Array.isArray(d.points) && d.closed !== false;
    return layoutList(list)?.part === 'districts' && area(item)
      ? this.app.atlas.all(list).filter(([, d]) => area(d))
      : null;
  }
  /** The items after one corner of the selected shape goes to `to` (or away, with null). */
  private withCorner(id: string, to: Point | null): Record<Key, Item> | null {
    const { atlas, selected } = this.app,
      item = selected ? atlas.get(selected) : undefined;
    if (!selected || !item) return null;
    const [r, i] = id.split(',').map(Number),
      shape = draw.ringsOf(selected, item)!,
      next = to && this.place(to);
    const kin = this.neighbours(selected, item);
    if (kin) return reshapeZones(kin, { point: shape.rings[r][i], to: next });
    const points = shape.rings[0].slice();
    if (next) points[i] = next;
    else points.splice(i, 1);
    return points.length < (shape.closed ? 3 : 2) ? null : { [selected]: { ...item, points } };
  }
  private addCorner(id: string, to: Point | null): void {
    const { app } = this,
      { atlas, selected } = app,
      item = selected ? atlas.get(selected) : undefined;
    if (!selected || !item) return;
    const [r, i] = id.split(',').map(Number),
      ring = draw.ringsOf(selected, item)!.rings[r],
      a = ring[i],
      b = ring[(i + 1) % ring.length];
    const at = this.place(to ?? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    app.corner = `${r},${i + 1}`;
    const kin = this.neighbours(selected, item);
    if (kin) atlas.commit(`Reshape ${selected}`, reshapeZones(kin, { edge: [a, b], to: at }) ?? {});
    else
      atlas.commit(`Reshape ${selected}`, {
        [selected]: { ...item, points: [...ring.slice(0, i + 1), at, ...ring.slice(i + 1)] },
      });
  }
  /** Remove the chosen corner. False when there is none. */
  removeCorner(): boolean {
    const { app } = this;
    if (!app.selected || !app.corner) return false;
    const items = this.withCorner(app.corner, null);
    app.corner = null;
    if (items) app.atlas.commit(`Reshape ${app.selected}`, items);
    else {
      app.say('That corner has to stay, or the shape would have no area.');
      app.redraw();
    }
    return true;
  }
  /** Move the chosen corner or item by a step, with the arrow keys. */
  nudge(dx: number, dy: number): boolean {
    const { app } = this,
      key = app.selected,
      item = key ? app.atlas.get(key) : undefined;
    if (!key || !item) return false;
    if (app.corner) {
      const [r, i] = app.corner.split(',').map(Number),
        p = draw.ringsOf(key, item)?.rings[r]?.[i];
      if (p) app.atlas.commit(`Reshape ${key}`, this.withCorner(app.corner, [p[0] + dx, p[1] + dy]) ?? {});
      return !!p;
    }
    if (this.map.isGround(key)) return false;
    app.atlas.commit(`Move ${nameOf(app.atlas, key)}`, moveBy(app.atlas, key, dx, dy));
    return true;
  }
  moveTo(key: Key, to: Point): void {
    this.app.atlas.commit(`Move ${nameOf(this.app.atlas, key)}`, moveTo(this.app.atlas, key, to));
  }
}
