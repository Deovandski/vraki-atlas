// The Layers panel: the groups that fold (src/atlas/layer-groups.ts), what is on in each, and the choices of a layer
// right under it. What those choices do to the map is in try-out.ts, which loads when one of them is first used.
import * as act from '../../atlas/actions.ts';
import {
  COLOURS,
  GROUPS,
  NEAR,
  SETS,
  SHORT,
  UNDER,
  isOn,
  layersOf,
  switchColour,
  switchGroup,
} from '../../atlas/layer-groups.ts';
import type { GroupId, Layer } from '../../atlas/layers.ts';
import { keyOf } from '../../atlas/model.ts';
import type { App } from './app.ts';
import { esc } from './draw.ts';
import { field, hidePickers, option, showPickers, sides, zoneNames } from './panels.ts';

type Part = GroupId | 'base';
/** What this panel remembers: the groups that are open, and whether more than one colour may be on. */
export const state = {
  open: new Set<string>(['colour']),
  many: false,
  /** How close the map is, as map.css counts it. */
  close: 0,
  /** The route with a ring on its circles, by its two ends, and how many of them are done. */
  ring: '',
  done: 0,
};
const was = new Map<string, string[] | undefined>();

const ICONS: Record<Part, string> = {
  base: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 5"/><circle cx="15.5" cy="9" r="1.3"/>',
  places: '<path d="M12 21s7-6.4 7-11.5a7 7 0 0 0-14 0C5 14.600 12 21 12 21Z"/><circle cx="12" cy="9.500" r="2.500"/>',
  ways: '<path d="M5 20c0-5 14-5 14-10 0-4-9-2-9-6"/><circle cx="5" cy="20" r="1.500"/><circle cx="10" cy="4" r="1.500"/>',
  colour:
    '<path d="M12 3s6.500 7 6.500 11.500a6.500 6.500 0 0 1-13 0C5.500 10 12 3 12 3Z"/><path d="M12 18a3.500 3.500 0 0 1-3.500-3.500"/>',
  moves: '<path d="M3 9c4-2 7 0 9 4 2-4 5-6 9-4-3 1-4 3-5 6-1 2-3 3-4 3s-3-1-4-3c-1-3-2-5-5-6Z"/>',
  sky: '<circle cx="9" cy="9" r="3.500"/><path d="M9 2.500v1M2.500 9h1M4.400 4.400l.7.7M13.600 4.400l-.7.7M8 20h9a3.500 3.500 0 0 0 .4-7A5 5 0 0 0 8 14a3 3 0 0 0 0 6Z"/>',
};

/** Whether the world map lies under what is open. */
const onMap = (app: App): boolean => app.view === 'world' || app.atlas.frame(app.view)?.space === 'world';
/** The layers of a group that are offered where the map is now. */
const offered = (app: App, group: GroupId): Layer[] =>
  layersOf(group).filter(
    ({ id, view, elsewhere }) =>
      !elsewhere &&
      (app.view === 'world' || view === 'both') &&
      (onMap(app) || id !== 'roads') &&
      (id !== 'zones' || app.atlas.all('zones').length > 0),
  );
const called = ({ id, title }: Layer): string => SHORT[id] ?? title;

/** A few choices of which one is on, as chips. */
export const chips = (name: string, all: [string, string][], now: unknown, type = 'radio'): string =>
  `<span class="chips">${all
    .map(
      ([value, words]) =>
        `<label class="chip"><input type="${type}" name="${name}" value="${value}" id="f-${name}-${value}"${(now instanceof Set ? now.has(value) : String(now) === value) ? ' checked' : ''}><span>${words}</span></label>`,
    )
    .join('')}</span>`;
/** The same, for something that only happens once. */
export const does = (what: string, all: [string, string][]): string =>
  `<span class="chips">${all.map(([value, words]) => `<button type="button" class="chip" data-do="${what}" value="${value}" id="do-${what}-${value}">${words}</button>`).join('')}</span>`;
export const quiet = (words: string): string => `<p class="quiet">${words}</p>`;
export const range = (name: string, words: string, max: number, value: number, says: string): string =>
  field(
    `${words}: <output id="o-${name}">${says}</output>`,
    `<input type="range" name="${name}" id="f-${name}" min="0" max="${max}" value="${value}">`,
  );
const choice = (id: string, title: string, all: string): string =>
  all ? `<select name="show-${id}" id="f-show-${id}" aria-label="${title}">${all}</select>` : quiet('Loading…');

/** The way to choose something under a layer that is on. `choices` lists what a region layer can show
 *  (draw-regions.ts). */
type Choices = ((app: App, id: string) => string) | undefined;
const UNDERS: Record<string, (app: App, choices: Choices) => string> = {
  zones: (app) =>
    quiet('Colour them by') +
    chips(
      'zoneBy',
      [
        ['kind', 'Land or water'],
        ['hash', 'Hash band'],
        ['nature', 'Nature danger'],
        ['bandits', 'Bandit danger'],
      ],
      app.zoneBy,
    ) +
    `<button type="button" class="small" data-do="fold" value="zone-names" id="fold-zone-names" aria-expanded="${state.open.has('zone-names')}">${state.open.has('zone-names') ? 'Close the names' : 'Change the zones’ names'}</button>` +
    (state.open.has('zone-names') ? zoneNames(app) : ''),
  lands: (app) =>
    chips(
      'show-lands',
      [
        ['forests', 'Forests'],
        ['highlands', 'Highlands'],
        ['lowlands', 'Lowlands'],
        ['open-land', 'Open land'],
        ['swamps', 'Swamps'],
      ],
      app.region.land,
    ),
  creatures: (app, choices) => choice('creatures', 'Which creature or plant', choices?.(app, 'creatures') ?? ''),
  factions: (app) =>
    choice(
      'factions',
      'Which faction',
      option('', 'Every faction', app.history.faction) +
        app.atlas
          .all('factions')
          .map(([, f]): [string, string] => [String(f.id), String(f.name)])
          .sort((a, b) => a[1].localeCompare(b[1]))
          .map(([id, name]) => option(id, name, app.history.faction))
          .join(''),
    ) + quiet('The events, and what each of them holds, are in the Factions tab.'),
  danger: (app) =>
    chips(
      'show-danger',
      [
        ['bandits', 'Bandits'],
        ['nature', 'Nature'],
        ['hash', 'Hash'],
      ],
      app.danger.show,
    ) + quiet('The chances and the encounters are in the Danger tab.'),
  roads: (app) => {
    const routes = [...app.world.routes, ...app.world.lanes],
      name = (id: string) => String(app.atlas.get(`places/${id}`)?.name ?? id),
      ring = ringed(app);
    return app.view !== 'world'
      ? ''
      : field(
          'Put a ring on the circles of',
          `<select name="ring" id="f-ring">${option('', 'No route', state.ring)}${routes
            .map((r): [string, string] => [`${r.from} ${r.to}`, `${name(r.from)} to ${name(r.to)}`])
            .sort((a, b) => a[1].localeCompare(b[1]))
            .map(([id, words]) => option(id, words, state.ring))
            .join('')}</select>`,
        ) + (ring.length ? range('done', 'Circles that are done', ring.length, state.done, String(state.done)) : '');
  },
  models: (app, choices) => choices?.(app, 'models') || quiet('Loading…'),
  elevation: (app, choices) => choices?.(app, 'elevation') || quiet('Loading…'),
  shops: (app, choices) =>
    choice('shops', 'Which type of shop', choices?.(app, 'shops') ?? '') + quiet(choices?.(app, 'shops-about') ?? ''),
  'trip-planner': () => '<div id="trip-here"></div>',
  seasons: (app) =>
    quiet('Go to') +
    does('season', [
      ['spring', 'Spring'],
      ['summer', 'Summer'],
      ['fall', 'Fall'],
      ['winter', 'Winter'],
    ]) +
    range('snow', 'Snow on the ground', 100, (app.snow ?? 0) * 100, snowWords(app)) +
    (app.snow == null ? '' : does('no-snow', [['', 'Back to the weather']])),
  weather: (app) =>
    chips(
      'show-weather',
      [
        ['full', 'Clouds, rain and snow'],
        ['light', 'A sign over each city'],
      ],
      app.weather,
    ) +
    quiet(`Go to the next day in ${app.view === 'world' ? 'Sanbi' : esc(act.nameOfLayout(app.atlas, app.view))} with`) +
    does('weather', [
      ['clear', 'Clear sky'],
      ['rain', 'Rain'],
      ['storm', 'A storm'],
      ['fog', 'Fog'],
      ['snow', 'Snow'],
    ]) +
    quiet(`The wind and the odds are on the <a href="${app.base}/climate/">Climate/Weather page</a>.`),
  daylight: () => range('hour', 'Time of day', 95, 48, ''),
};
export const snowWords = (app: App): string =>
  app.snow == null ? 'as the weather brings it' : `${Math.round(app.snow * 100)}%`;
/** The circles of the route that was chosen for the ring. */
export const ringed = (app: App): number[] =>
  [...app.world.routes, ...app.world.lanes].find((r) => `${r.from} ${r.to}` === state.ring)?.ids ?? [];

function under(app: App, id: string, choices: Choices): string {
  const more = [
    ...Object.keys(UNDER)
      .filter((it) => UNDER[it] === id && app.view === 'world')
      .map((it) =>
        row(
          app,
          layersOf('ways').find((l) => l.id === it)!,
          choices,
        ),
      ),
    UNDERS[id]?.(app, choices) ?? '',
  ].join('');
  return more && `<div class="under">${more}</div>`;
}
function row(app: App, layer: Layer, choices: Choices): string {
  const { id } = layer,
    on = !app.hidden.has(id),
    near = NEAR[id];
  return `<label class="check"><input type="checkbox" name="layer" value="${id}" id="f-layer-${id}"${on ? ' checked' : ''}><span>${UNDER[id] ? layer.title : called(layer)}</span></label>${
    on && far(app, id)
      ? `<p class="quiet far">${near.words} <button type="button" class="small" data-do="near" value="${id}" id="near-${id}">Go there</button></p>`
      : ''
  }${on ? under(app, id, choices) : ''}`;
}
/** Is the map too far away for this layer to show? */
const far = (app: App, id: string): boolean => app.view === 'world' && !!NEAR[id] && state.close < NEAR[id].from;
/** Which of the layers that are on have to come closer. When it changes, the panel is drawn again. */
export const farLayers = (app: App): string =>
  Object.keys(NEAR)
    .filter((id) => !app.hidden.has(id) && far(app, id))
    .join(' ');

/** The colours: one at a time, or several when somebody wants that. */
function colours(app: App, all: Layer[], choices: Choices): string {
  const on = all.filter(({ id }) => !app.hidden.has(id)),
    names = all.map((l): [string, string] => [l.id, called(l)]);
  return `${state.many ? chips('colour', names, new Set(on.map((l) => l.id)), 'checkbox') : chips('colour', [['', 'None'], ...names], on[0]?.id ?? '')}${on
    .map(
      (l) => (state.many && on.length > 1 && UNDERS[l.id] ? `<h3>${called(l)}</h3>` : '') + under(app, l.id, choices),
    )
    .join(
      '',
    )}<label class="check"><input type="checkbox" name="many" id="f-many"${state.many ? ' checked' : ''}><span>Show more than one</span></label>`;
}

function pictures(app: App): string {
  const kind = app.kinds.find((k) => k.id === app.detail)?.name;
  return `${{ plain: 'World map', sketch: 'Tracking map', none: 'No map' }[app.background]}, ${kind ? `${kind} towns` : 'only the pins'}`;
}
function group(id: Part, title: string, says: string, body: () => string, count?: [number, number]): string {
  const open = state.open.has(id);
  return `<section class="group"><div class="group__head"><button type="button" data-do="fold" value="${id}" id="fold-${id}" aria-expanded="${open}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[id]}</svg><span><b>${title}</b><small>${esc(says)}</small></span>${count ? `<i>${count[0]} of ${count[1]}</i>` : ''}</button>${
    count
      ? `<input type="checkbox" name="group" value="${id}" id="f-group-${id}"${count[0] ? ' checked' : ''}${count[0] && count[0] < count[1] ? ' data-some' : ''} aria-label="Everything in ${title}">`
      : ''
  }</div>${open ? `<div class="group__body">${body()}</div>` : ''}</section>`;
}

export function layersPanel(app: App, el: HTMLElement, choices: Choices): void {
  const world = app.view === 'world',
    head = world ? undefined : app.atlas.get(keyOf(`layout:${app.view}/head`, app.view));
  const people = (head?.people as { year: number | null; count: number }[] | undefined) ?? [];
  hidePickers();
  el.innerHTML =
    (head
      ? `<section><h2>${esc(act.nameOfLayout(app.atlas, app.view))}</h2>
      <p>${head.status === 'official' ? 'This layout is official.' : 'This layout is a draft: nothing in it is official yet.'}${
        people.length
          ? ` People: ${people
              .map((p) => `${Number(p.count).toLocaleString()}${p.year ? ` in ${p.year}` : ''}`)
              .map(esc)
              .join(', ')}.`
          : ''
      }</p>
      ${((head.notes as string[] | undefined) ?? []).map((n) => `<p class="quiet">${esc(n)}</p>`).join('')}
      <div class="field field--wide"><label for="f-year">Show it in the year (A.G.)</label><div class="row"><input id="f-year" name="year" inputmode="numeric" value="${app.year ?? ''}" placeholder="Every year"><button type="button" data-do="year" value="">Every year</button></div></div>
      <button type="button" data-do="world">Back to the world map</button></section>`
      : '') +
    (world
      ? `<section class="sets" role="group" aria-label="Ready-made choices">${SETS.map((s) => `<button type="button" class="chip" data-do="set" value="${s.id}" id="set-${s.id}" aria-pressed="${isOn(s, app)}">${s.title}</button>`).join('')}</section>`
      : '') +
    group('base', 'Pictures', pictures(app), () => '<div id="pickers-here"></div>') +
    sides(app) +
    (world || !app.pixel
      ? ''
      : quiet(
          app.side
            ? 'This picture is only to look at. To move something, choose the other side.'
            : 'To see the streets and walls as lines, choose None under Pictures.',
        )) +
    (app.side
      ? ''
      : GROUPS.map(({ id, title }) => {
          const all = offered(app, id),
            on = all.filter((l) => !app.hidden.has(l.id)),
            says = on.map(called).join(', ') || 'Nothing on';
          if (!all.length) return '';
          return id === 'colour'
            ? group(id, title, says, () => colours(app, all, choices))
            : group(
                id,
                title,
                says,
                () =>
                  all
                    .filter((l) => !UNDER[l.id])
                    .map((l) => row(app, l, choices))
                    .join(''),
                [on.length, all.length],
              );
        }).join('')) +
    `<section class="quiet"><p>Official map: <a href="https://github.com/${app.official.repo}/tree/${app.official.commit}/world">Vraki Atlas ${app.official.commit.slice(0, 7)}</a>. The same map as other websites show it, in their colours and languages, is on <a href="${app.base}/map/example.html">its own page</a>.</p></section>`;
  for (const box of el.querySelectorAll<HTMLInputElement>('[data-some]')) box.indeterminate = true;
  if (state.open.has('base')) showPickers(app, onMap(app));
}

/** Something in the panel was ticked or chosen. Gives back whether it was one of these. */
export function choose(app: App, { name, value, checked }: HTMLInputElement): boolean {
  if (name === 'group') {
    const ids = offered(app, value as GroupId).map((l) => l.id);
    was.set(value, switchGroup(ids, app.hidden, was.get(value)));
  } else if (name === 'colour') {
    if (value) switchColour(value, checked, app.hidden, state.many);
    else for (const id of COLOURS) app.hidden.add(id);
  } else if (name === 'many') {
    state.many = checked;
    const on = COLOURS.filter((id) => !app.hidden.has(id));
    if (!checked) for (const id of on.slice(1)) app.hidden.add(id);
  } else if (name === 'show-factions') app.history.faction = value || null;
  else if (name === 'show-danger') app.danger.show = value;
  else if (name === 'ring') {
    state.ring = value;
    state.done = 0;
  } else return false;
  return true;
}
export function fold(id: string): void {
  if (!state.open.delete(id)) state.open.add(id);
}
