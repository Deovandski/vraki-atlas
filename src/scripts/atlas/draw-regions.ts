// The regions on the map, as SVG: the waters, the land, the economic regions, where one creature or plant lives, and the
// distances and heights that are written on the map. What they are is in src/atlas/regions.ts. It loads, with its data,
// when the first of them is shown.
import { placeSpot } from '../../atlas/actions.ts';
import {
  GROUPS,
  LANDS,
  REGIONAL,
  groundOf,
  outline,
  regionAt,
  shownOf,
  type Creature,
  type Region,
  type Regions,
} from '../../atlas/regions.ts';
import type { Point } from '../../atlas/model.ts';
import type { App } from './app.ts';
import { speak, type Word } from '../../shared-map/words.ts';
import { esc, name, ringsPath } from './draw.ts';

/** What was loaded (public/data/map-regions.json). Another website has it in its own language, so it is kept by map. */
const loaded = new WeakMap<App, Regions>();
export const loadRegions = (app: App, all: Regions): void => void loaded.set(app, all);
export const regionsOf = (app: App): Regions => loaded.get(app)!;

/** The creature or plant that is shown: the first one of the list to begin with. */
export const creatureOf = (app: App): Creature => {
  const all = byKind(regionsOf(app).creatures);
  return all.find((c) => c.id === app.region.creature) ?? all[0];
};
const order = Object.keys(GROUPS);
/** Fauna, Flora and Beasts, each by its kinds and then A to Z. */
export const byKind = (all: Creature[]): Creature[] =>
  [...all].sort(
    (a, b) =>
      order.indexOf(a.group) - order.indexOf(b.group) ||
      a.category.localeCompare(b.category) ||
      a.name.localeCompare(b.name),
  );

const label = (at: Point | undefined, words: string, cls = ''): string =>
  at
    ? `<g transform="translate(${at[0]} ${at[1]})"><g class="fix"><text class="region__name${cls}" text-anchor="middle">${esc(words)}</text></g></g>`
    : '';
const shape = (app: App, r: Region, cls: string, color = r.color): string =>
  `<path class="region ${cls}" d="${ringsPath(outline(app.atlas, regionsOf(app), r))}" style="--region:${esc(color)}"/>`;

/** Every layer that is on, by its id. */
export function regions(app: App): Record<string, string> {
  const all = regionsOf(app),
    out: Record<string, string> = {},
    on = (id: string) => !app.hidden.has(id);
  for (const id of ['water', 'economy', 'lands'] as const)
    if (on(id)) {
      const its = shownOf(all, id, app.region.land);
      out[id] =
        its.map((r) => shape(app, r, `region--${id}`)).join('') +
        its.map((r) => label(r.label ?? middle(app, r), r.name)).join('');
    }
  if (on('creatures')) {
    const it = creatureOf(app),
      color = GROUPS[it.group],
      draw = (refs: string[], cls: string) =>
        refs
          .map((ref) => groundOf(all, ref))
          .filter((r) => !!r)
          .map((r) => shape(app, r, cls, color))
          .join('');
    out.creatures =
      draw(it.also, 'region--also') +
      draw(it.main, 'region--home') +
      (it.edge ?? [])
        .map((id) => [placeSpot(app.atlas, id), app.atlas.get(`places/${id}`)?.name] as const)
        .map(([at, words]) => (at ? name(at, String(words)) : ''))
        .join('');
  }
  if (on('measures'))
    out.measures =
      all.distances.map((d) => label([d.x, d.y], `${d.km} km`, ' region__name--far')).join('') +
      all.heights.map((h) => label([h.x, h.y], `▲ ${h.km} km`, ' region__name--high')).join('');
  return out;
}
/** Where the name of a region goes that has no spot of its own: in the middle of its largest part. */
function middle(app: App, r: Region): Point | undefined {
  const [largest] = outline(app.atlas, regionsOf(app), r);
  if (!largest) return undefined;
  const xs = largest.map((p) => p[0]),
    ys = largest.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** The regions of the layers that are on at a spot. */
export function regionsAt(app: App, at: Point): { layer: string; region: Region }[] {
  const all = regionsOf(app);
  return REGIONAL.filter((id) => id !== 'creatures' && !app.hidden.has(id)).flatMap((layer) => {
    const region = regionAt(app.atlas, all, shownOf(all, layer as 'water', app.region.land), at);
    return region ? [{ layer, region }] : [];
  });
}

/** The choice under a layer that shows one thing at a time, in the words of the page's language. */
export function choices(app: App, id: string, say = speak()): string {
  const option = (value: string, words: string, chosen: boolean) =>
    `<option value="${esc(value)}"${chosen ? ' selected' : ''}>${esc(words)}</option>`;
  if (id === 'lands') return LANDS.map((k) => option(k, say(`land-${k}` as Word), k === app.region.land)).join('');
  if (id !== 'creatures') return '';
  const now = creatureOf(app).id,
    groups = new Map<string, Creature[]>();
  for (const c of byKind(regionsOf(app).creatures)) {
    const head = `${say(`group-${c.group.toLowerCase()}` as Word)} · ${c.category}`;
    groups.set(head, [...(groups.get(head) ?? []), c]);
  }
  return [...groups]
    .map(
      ([head, its]) =>
        `<optgroup label="${esc(head)}">${its.map((c) => option(c.id, c.name, c.id === now)).join('')}</optgroup>`,
    )
    .join('');
}
