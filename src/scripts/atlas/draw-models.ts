// Where the 3D models stand, as SVG, and what the panel says under that layer. From far away a town has one sign with how
// many models it has. Up close each thing has its own over the spot where it stands, and the lamps along a road are dots.
// The sums are in src/atlas/model-places.ts. It loads when the layer is first shown.
import { nameOfLayout } from '../../atlas/actions.ts';
import { boxOf, inView, modelTowns, type Here, type ModelTown } from '../../atlas/model-places.ts';
import type { Point } from '../../atlas/model.ts';
import type { Use } from '../../models/where.ts';
import type { App } from './app.ts';
import { esc } from './draw.ts';
import type { MapView } from './map.ts';

/** public/data/models/where.json (tools/data/steps/models.ts). */
export interface Where {
  models: { id: string; name: string; what: string }[];
  uses: Use[];
}

/** A cube, for something that has a model. */
const CUBE =
  '<g class="model__cube"><path d="M0-9 8-4.500 0 0-8-4.500Z" fill="#c9fbff"/><path d="M-8-4.500 0 0V9L-8 4.500Z" fill="#3fd0d8"/><path d="M8-4.500 0 0V9L8 4.500Z" fill="#1c8a91"/></g>';
const at = ([x, y]: Point): string => `transform="translate(${x} ${y})"`;
const HIT = '<circle class="hit" r="14"/>';

export class Models {
  private app: App;
  private map: MapView;
  private where: Where;
  private panel: () => void;

  /** `panel` opens the panel at this layer. The address may ask for a model: ?model=<its id>&at=<a town>, from the Models
   *  page. Then it is shown, and the address is as before. */
  constructor(app: App, map: MapView, where: Where, panel: () => void) {
    this.app = app;
    this.map = map;
    this.where = where;
    this.panel = panel;
    const asked = new URLSearchParams(location.search),
      model = asked.get('model');
    if (model === null) return;
    history.replaceState(null, '', location.pathname + location.hash);
    this.press(model);
    this.show(asked.get('at') ?? '');
  }

  /** Chooses a model, and shows it in the panel. */
  press(id: string): void {
    this.app.region.model = id;
    this.panel();
    this.app.redraw();
  }

  /** The model that was chosen, or nothing for all of them. */
  private get chosen(): Where['models'][number] | undefined {
    return this.where.models.find((m) => m.id === this.app.region.model);
  }
  private name(id: string): string {
    return this.where.models.find((m) => m.id === id)?.name ?? id;
  }
  private get towns(): ModelTown[] {
    const { app, where } = this;
    return modelTowns(app.atlas, app.second, where.uses, app.details.pixel ?? {}, this.chosen?.id);
  }
  /** What stands in the layout or the second view that is open. */
  private get here(): Here {
    const { app, where } = this;
    return inView(app.atlas, app.second, where.uses, app.side ?? app.view, this.chosen?.id);
  }

  /** The layer. */
  draw = (): string =>
    this.app.view === 'world'
      ? this.towns.map((town) => this.sign(town) + this.close(town)).join('')
      : this.close(this.here);

  private sign({ id, at: spot, models, marks, rows }: ModelTown): string {
    const words = this.chosen ? '' : String(models.length),
      title = `${nameOfLayout(this.app.atlas, id)}: ${models.map((m) => this.name(m)).join(', ')}: press to go in`;
    return `<g class="pin model model--town${marks.length || rows.length ? ' model--far' : ''}" data-door="${esc(id)}" ${at(spot)}><g class="fix"><g transform="translate(0 -20)">${HIT}${CUBE}<text x="12" y="4">${words}</text></g></g><title>${esc(title)}</title></g>`;
  }
  private close({ marks, rows }: Here): string {
    const dots = rows.map(({ model, at: spots }) => {
      const d = spots.map(([x, y]) => `M${x} ${y}h.001`).join('');
      return `<g class="model-row"><path class="model-row__rim" d="${d}"/><path d="${d}"/><title>${esc(this.name(model))}</title></g>`;
    });
    return (
      dots.join('') +
      marks
        .map(({ model, at: spot, where }) => {
          const name = this.name(model);
          return `<g class="pin model model--one" data-model="${esc(model)}" ${at(spot)}><g class="fix"><path class="model__stem" d="M0 0V-14"/><g transform="translate(0 -22)">${HIT}${CUBE}<text x="12" y="4">${esc(name)}</text></g></g><title>${esc(where && where !== name ? `${name}, ${where}` : name)}: press to choose it</title></g>`;
        })
        .join('')
    );
  }

  /** What the panel has under the layer. */
  under(): string {
    const { app, chosen } = this,
      option = (id: string, words: string): string =>
        `<option value="${esc(id)}"${(chosen?.id ?? '') === id ? ' selected' : ''}>${esc(words)}</option>`,
      select = `<select name="show-models" id="f-show-models" aria-label="Which 3D model">${option('', 'Every model')}${this.where.models.map((m) => option(m.id, m.name)).join('')}</select>`,
      page = `${app.base}/models/${chosen ? `#${chosen.id}` : ''}`;
    if (!chosen) return `${select}<p class="quiet">${this.says()} <a href="${page}">See them all in 3D</a></p>`;
    const towns = this.towns
      .map(({ id }) => [id, nameOfLayout(app.atlas, id)])
      .sort((a, b) => a[1].localeCompare(b[1]));
    return `${select}<a class="model-card" href="${esc(page)}"><img src="${esc(`${app.base}/data/models/${chosen.id}.png`)}" alt="" width="480" height="360"><span>Turn it round in 3D</span></a><p class="quiet">${esc(chosen.what)}</p><p class="quiet">${this.says()}</p>${
      towns.length
        ? `<span class="chips" role="group" aria-label="Go to">${towns.map(([id, name]) => `<button type="button" class="chip" data-do="show-model" value="${esc(id)}" id="show-model-${esc(id)}">${esc(name)}</button>`).join('')}</span>`
        : ''
    }`;
  }
  /** Where the chosen one is, or all of them, in a sentence or two. */
  private says(): string {
    const { app, chosen } = this,
      world = app.view === 'world';
    if (chosen && !this.where.uses.some((u) => u.model === chosen.id))
      return 'It has no place on the map: a game puts it where it needs it.';
    const all: Here[] = world ? this.towns : [this.here],
      n = (count: (h: Here) => number): number => all.reduce((sum, h) => sum + count(h), 0),
      marks = n((h) => h.marks.length),
      lamps = n((h) => h.rows.reduce((sum, r) => sum + r.at.length, 0)),
      homes = all.filter((h) => h.houses.length).length,
      live = all.filter((h) => h.folk.length).length,
      parts = [
        marks && `${marks} at ${marks === 1 ? 'a spot of its' : 'spots of their'} own`,
        lamps && `${lamps.toLocaleString('en')} along the roads`,
        homes && (world ? `on the houses of ${homes} ${homes === 1 ? 'place' : 'places'}` : 'on every house'),
        live && (world ? `in the streets of ${live} ${live === 1 ? 'place' : 'places'}` : 'in the streets'),
      ].filter(Boolean),
      where = world ? 'On the map' : 'Here';
    return [
      parts.length ? `${where}: ${parts.join(', ')}.` : 'There is none here.',
      homes && live
        ? 'Houses, and people who go about, have no mark of their own.'
        : homes
          ? 'A house has no mark of its own.'
          : live
            ? 'People who go about have no mark of their own.'
            : '',
      !chosen && world ? 'The number is how many models a town has. Come closer to see where each stands.' : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  /** Brings the chosen model of a town into view, on the world map. */
  show(town: string): void {
    const { app, map } = this;
    if (app.view !== 'world') {
      app.open('world');
      map.draw();
    }
    const it = this.towns.find((t) => t.id === town);
    if (!it) return map.fit();
    // A phone shows less of the map, so there it has to be a smaller part of it to be as close.
    const { clientWidth, clientHeight } = map.svg,
      least = Math.min(it.marks.length ? 10 : 36, clientWidth / 24, clientHeight / 24),
      [x0, y0, x1, y1] = boxOf(it) ?? [...it.at, ...it.at],
      [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2],
      [w, h] = [Math.max(least, (x1 - x0) / 2), Math.max(least, (y1 - y0) / 2)];
    map.show([x - w, y - h, x + w, y + h]);
  }
}
