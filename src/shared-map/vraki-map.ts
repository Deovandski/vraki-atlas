// The world map of Vraki for any other website: the Atlas's own map, only to look at. `npm run build` makes it into files
// under map/ (tools/shared-map.ts), and a website copies those and the data they open (map/index.json lists them), so
// that nothing on its pages comes from another site.
//
//   <div data-vraki-map data-on="cities villages landmarks roads"></div>
//   <script type="module" src="map/vraki-map.js"></script>
//
// or, from a script:
//
//   import { mount } from './map/vraki-map.js';
//   const map = await mount(document.querySelector('#here'), { on: ['cities', 'roads'], link: (p) => … });
//
// The options are in options.ts, on the element as data-on, data-offer, data-day, data-clock, data-danger, data-caption,
// data-town-seasons and data-base. A press picks a place, and the element sends `vraki-map:press` with what is there
// (Pressed in options.ts). The element gets the map as `vrakiMap`, and sends `vraki-map:ready`.
//
// It lives in a shadow root, so the page's styles don't reach in and its own don't leak out. A page colours it with
// --vraki-map-paper, --vraki-map-ink, --vraki-map-rule, --vraki-map-accent and --vraki-map-font, and gives it its size
// with a height or an aspect-ratio on the element. It saves nothing and sends nothing.
import { covers, nameOf, spotOf } from '../atlas/actions.ts';
import { bookOf, holders, levelNumber, NOW } from '../atlas/factions.ts';
import { LAYERS } from '../atlas/layers.ts';
import { keyOf, splitKey, type Key, type Point } from '../atlas/model.ts';
import type { App } from '../scripts/atlas/app.ts';
import { MapView } from '../scripts/atlas/map.ts';
import { begin, from } from '../scripts/atlas/start.ts';
import mapCss from '../styles/map.css?inline';
import movingCss from '../styles/moving.css?inline';
import { FORMAT, type MapData } from './data.ts';
import { dayFrom, hiddenOf, LAYER_IDS, readOptions, type Options, type Pressed } from './options.ts';
import css from './shared-map.css?inline';
import { speak, type Word } from './words.ts';

export type { Options, Pressed };
/** What a page can do with a map that is there. */
export interface VrakiMap {
  /** Picks an item, such as 'places/forway', or nothing. */
  select(key: string | null): void;
  /** Moves the map to an item. */
  goTo(key: string): void;
  fit(): void;
  /** Turns a layer on or off, or says whether it is on. */
  layer(id: string, on?: boolean): boolean;
  /** Shows another day. */
  day(day: NonNullable<Options['day']>): void;
}

type Danger = 'bandits' | 'nature' | 'hash';
const DANGERS: Danger[] = ['bandits', 'nature', 'hash'];
const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let sheets: CSSStyleSheet[] | undefined;
/** The styles, read once for every map on the page. */
function styles(): CSSStyleSheet[] {
  return (sheets ??= [mapCss, movingCss, css].map((text) => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    return sheet;
  }));
}
/** The data, once for each address: two maps on a page read the same. */
const loads = new Map<string, Promise<MapData>>();
function load(base: string): Promise<MapData> {
  const known = loads.get(base);
  if (known) return known;
  const coming = from(base)<MapData>('map.json');
  loads.set(base, coming);
  coming.catch(() => loads.delete(base));
  return coming;
}

/** Puts the map into an element, and says when it is there. */
export async function mount(host: HTMLElement, options: Options = {}): Promise<VrakiMap> {
  const t = speak(options.words),
    base = (options.base ?? new URL(/* @vite-ignore */ '..', import.meta.url).href).replace(/\/$/, ''),
    offered = LAYER_IDS.filter((id) => options.offer?.includes(id) ?? true),
    hidden = hiddenOf(options),
    page = host.shadowRoot ?? host.attachShadow({ mode: 'open' });
  page.adoptedStyleSheets = styles();
  page.innerHTML = `<div class="atlas__map">
    <svg id="map" tabindex="0" role="application" aria-label="${esc(t('map'))}"></svg>
    <div class="atlas__zoom">${(['closer', 'further', 'fit'] as const)
      .map(
        (id) =>
          `<button type="button" data-do="${id}" aria-label="${esc(t(id))}" title="${esc(t(id))}">${ICON[id]}</button>`,
      )
      .join('')}</div>
    <details class="layers"${offered.length ? '' : ' hidden'}><summary>${esc(t('layers'))}</summary><fieldset><legend class="unseen">${esc(t('layers'))}</legend>${inOrder(
      offered,
    )
      .map(
        (id) =>
          `<label><input type="checkbox" value="${id}"${hidden.has(id) ? '' : ' checked'}>${esc(t(`layer-${id}` as Word))}</label>${id === 'danger' ? dangers(t, options.danger) : ''}`,
      )
      .join('')}</fieldset></details>
    <p class="hint" aria-hidden="true">${esc(t('wheel'))}</p>
    <p class="atlas__line" role="status"${options.caption === false ? ' hidden' : ''}>${esc(t('loading'))}</p>
  </div>`;
  const $ = <T extends Element>(q: string): T => page.querySelector<T>(q)!,
    svg = $<SVGSVGElement>('#map'),
    line = $<HTMLElement>('.atlas__line'),
    say = (words: string): void => void (line.textContent = words);

  let data: MapData;
  try {
    data = await load(base);
    if (data.format !== FORMAT) throw new Error(`map.json has format ${data.format}, and this script reads ${FORMAT}.`);
  } catch (error) {
    say(t('failed'));
    line.hidden = false;
    throw error;
  }
  const begun = begin(data, base);
  if (!options.townSeasons)
    begun.details = Object.fromEntries(
      Object.entries(begun.details).map(([kind, all]) => [
        kind,
        Object.fromEntries(Object.entries(all).map(([id, it]) => [id, { ...it, year: undefined }])),
      ]),
    );

  // The wheel and one finger belong to the page until the map is pressed, and again once something else is.
  const awake = (): boolean => page.activeElement === svg;
  let hinting = 0;
  const app: App = {
    ...begun,
    hidden,
    detail: hidden.has('towns') ? 'none' : 'pixel',
    danger: { ...begun.danger, show: options.danger ?? 'bandits' },
    pixel: true,
    picking: false,
    ways: new Map(),
    guest: {
      clock: options.clock ?? false,
      day: dayFrom(options.day),
      wheel() {
        if (awake()) return true;
        const hint = $('.hint');
        hint.classList.add('is-shown');
        clearTimeout(hinting);
        hinting = window.setTimeout(() => hint.classList.remove('is-shown'), 1600);
        return false;
      },
      press: (key, at) => pressed(key, at),
    },
    pick() {},
    select(key) {
      app.selected = key;
      map.draw();
    },
    goIn() {},
    open() {},
    enter() {},
    arm() {},
    say,
    redraw: () => map.draw(),
    keepLook() {},
  };
  const { atlas } = app,
    map = new MapView(svg, app);
  const touch = (): void => void (svg.style.touchAction = awake() ? 'none' : 'pan-y');
  touch();
  svg.addEventListener('focus', touch);
  svg.addEventListener('blur', touch);

  /** What is at a spot, for the page around the map and for the line under it. */
  function whatIsAt(key: Key | null, at: Point): Pressed {
    const { list, id } = key ? splitKey(key) : { list: null, id: null },
      item = key ? atlas.get(key) : undefined,
      spot = (item && spotOf(item)) || at,
      zone = list === 'zones' ? item : atlas.all('zones').find(([, z]) => covers(z.shapes as Point[][], spot))?.[1],
      ground = item?.kind === 'city' ? `place:${id}` : zone ? String(zone.id) : '';
    return {
      list,
      id,
      kind:
        list === 'circles'
          ? 'circle'
          : list === 'zones'
            ? 'zone'
            : list === 'unnamed'
              ? 'unnamed'
              : item
                ? String(item.kind)
                : null,
      name: key ? (list === 'unnamed' ? null : list === 'circles' ? id : nameOf(atlas, key)) : null,
      at: [Math.round(at[0]), Math.round(at[1])],
      zone: zone ? { id: String(zone.id), name: String(zone.name) } : null,
      factions: holders(bookOf(atlas), ground, NOW, 'all').map((h) => ({
        id: h.faction.id,
        name: h.faction.name,
        level: levelNumber(h.level),
      })),
    };
  }
  function tell(it: Pressed): void {
    const said: string[] = [];
    if (it.kind) {
      const kind = t(`kind-${it.kind}` as Word);
      said.push(it.kind === 'circle' ? `${kind} ${it.name}` : it.name ? `${it.name}, ${kind.toLowerCase()}` : kind);
    } else if (it.zone) said.push(t('zone', { zone: it.zone.name }));
    if (!hidden.has('factions') && it.zone)
      said.push(it.factions.length ? t('held', { factions: it.factions.map((f) => f.name).join(', ') }) : t('nobody'));
    const level = hidden.has('danger') ? null : levels?.(it);
    if (level) said.push(level);
    say(said.length ? `${said.join('. ')}.` : t('hint'));
    const to = options.link?.(it);
    if (!to) return;
    const a = document.createElement('a');
    a.href = to;
    a.textContent = t('more');
    line.append(' ', a);
  }
  function pressed(key: Key | null, at: Point): void {
    const it = whatIsAt(key, at);
    app.selected = key;
    map.draw();
    // A page that shows the place its own way says so with preventDefault(), and the line stays as it was.
    if (
      host.dispatchEvent(
        new CustomEvent('vraki-map:press', { detail: it, bubbles: true, composed: true, cancelable: true }),
      )
    )
      tell(it);
  }

  /** The factions and the danger come when they are first shown. */
  let levels: ((it: Pressed) => string | null) | undefined;
  async function bring(): Promise<void> {
    if (!hidden.has('factions')) map.ages ??= await import('../scripts/atlas/draw-factions.ts');
    if (!hidden.has('danger') && !map.perils) {
      const [drawn, levelsOf] = await Promise.all([
        import('../scripts/atlas/draw-danger.ts'),
        from(base)<import('../scripts/atlas/draw-danger.ts').Data>('map-danger.json'),
      ]);
      drawn.loadDanger(levelsOf);
      map.perils = drawn.perils;
      levels = (it) => {
        const show = app.danger.show as Danger,
          spot = it.list === 'circles' ? levelsOf.ground.spots[it.id!] : undefined,
          city = it.kind === 'city' && levelsOf.ground.towns[it.id!] ? `place:${it.id}` : null,
          n = spot ? drawn.levelsOf(app, spot, NOW)[show] : it.zone && drawn.levelOf(app, city ?? it.zone.id, show),
          word = n && levelsOf.danger.types.find((d) => d.id === show)?.levels[n - 1];
        return word ? t('level', { danger: t(`danger-${show}`), level: word }) : null;
      };
    }
  }
  const redraw = (): void => {
    map.draw();
    bring().then(
      () => map.draw(),
      (error: unknown) => {
        console.error(error);
        say(t('failed'));
      },
    );
  };
  function layer(id: string, on?: boolean): boolean {
    if (!LAYER_IDS.includes(id)) throw new Error(`The Vraki map has no layer called ${id}.`);
    if (on !== undefined && on === hidden.has(id)) {
      hidden[on ? 'delete' : 'add'](id);
      if (id === 'towns') app.detail = on ? 'pixel' : 'none';
      const box = page.querySelector<HTMLInputElement>(`.layers [value="${id}"]`);
      if (box) box.checked = on;
      redraw();
    }
    return !hidden.has(id);
  }

  $('.layers').addEventListener('change', (e) => {
    const box = e.target as HTMLInputElement;
    if (box.type === 'checkbox') {
      layer(box.value, box.checked);
      return;
    }
    app.danger.show = box.value;
    layer('danger', true);
    redraw();
  });
  page.addEventListener('keydown', (e) => {
    const open = $<HTMLDetailsElement>('.layers[open], .layers');
    if ((e as KeyboardEvent).key !== 'Escape' || !open.open) return;
    open.open = false;
    open.querySelector('summary')!.focus();
    e.stopPropagation();
  });
  $('.atlas__zoom').addEventListener('click', (e) => {
    const what = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do;
    if (what === 'fit') map.fit();
    else if (what) map.zoom(what === 'closer');
  });

  say(t('hint'));
  redraw();
  const its: VrakiMap = {
    select: (key) => app.select(key && atlas.has(key) ? key : null),
    goTo: (key) => map.goTo(keyOf(splitKey(key).list, splitKey(key).id)),
    fit: () => map.fit(),
    layer,
    day: (day) => map.goToDay(dayFrom(day)!),
  };
  (host as HTMLElement & { vrakiMap?: VrakiMap }).vrakiMap = its;
  host.dispatchEvent(new CustomEvent('vraki-map:ready', { detail: its, bubbles: true }));
  return its;
}

const ICON = {
  closer: '+',
  further: '−',
  fit: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
};
/** As in the Atlas's own list, with the pictures of the towns first. */
const inOrder = (ids: string[]): string[] => ['towns', ...LAYERS.map((l) => l.id)].filter((id) => ids.includes(id));
/** Which of the three kinds the danger layer shows. */
const dangers = (t: ReturnType<typeof speak>, first: string = DANGERS[0]): string =>
  `<span class="which">${DANGERS.map((id) => `<label><input type="radio" name="danger" value="${id}"${id === first ? ' checked' : ''}>${esc(t(`danger-${id}`))}</label>`).join('')}</span>`;

/** Every element of the page that asks for a map and has none yet. */
export function mountAll(within: ParentNode = document): void {
  for (const host of within.querySelectorAll<HTMLElement>('[data-vraki-map]'))
    if (!host.shadowRoot) mount(host, readOptions(host.dataset)).catch((error: unknown) => console.error(error));
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountAll());
else mountAll();
