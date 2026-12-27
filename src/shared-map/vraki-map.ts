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
// The options are in options.ts, and most of them can stand on the element as data-on, data-offer, data-day, data-links
// and so on. A press picks a place, and the element sends `vraki-map:press` with what is there (Pressed in options.ts).
// The element gets the map as `vrakiMap`, and sends `vraki-map:ready`.
//
// It lives in a shadow root, so the page's styles don't reach in and its own don't leak out. A page colours it with
// --vraki-map-paper, --vraki-map-ink, --vraki-map-rule, --vraki-map-accent and --vraki-map-font, and gives it its size
// with a height or an aspect-ratio on the element. The colours go on something around the element, never on it: the map
// makes its own from them, and `--vraki-map-accent: var(--accent)` beside its own --accent comes out empty. It sends nothing, and it saves nothing unless a page asks for that
// (`remember`).
import { covers, nameOf, spotOf } from '../atlas/actions.ts';
import { bookOf, holders, levelNumber, NOW } from '../atlas/factions.ts';
import { LAYERS } from '../atlas/layers.ts';
import { splitKey, type Key, type Point } from '../atlas/model.ts';
import { REGIONAL, groundOf, outline, shownOf, type Region, type Regions } from '../atlas/regions.ts';
import type { App } from '../scripts/atlas/app.ts';
import { MapView } from '../scripts/atlas/map.ts';
import { begin, from } from '../scripts/atlas/start.ts';
import mapCss from '../styles/map.css?inline';
import movingCss from '../styles/moving.css?inline';
import { FORMAT, type MapData } from './data.ts';
import { find, type Found } from './find.ts';
import { hiddenNow, keep, kept } from './kept.ts';
import { factionsOn, lineOf } from './line.ts';
import { baseOf, esc, once, own, styled } from './loads.ts';
import { kindKey, renamed, renamedRegions, type Names } from './names.ts';
import { dayFrom, hiddenOf, LAYER_IDS, readOptions, type Options, type Pressed, type To } from './options.ts';
import css from './shared-map.css?inline';
import { speak, type Word, type Words } from './words.ts';

export type { Options, Pressed };
/** What a page can do with a map that is there. */
export interface VrakiMap {
  /** Picks an item, such as 'places/forway', or nothing. */
  select(key: string | null): void;
  /** Moves the map to an item. */
  goTo(key: string): void;
  /** Shows a thing: turns its layer on, picks it, moves there and says what it is. 'places/forway', 'circles/12',
   *  'zones/…', 'water/F1', 'lands/…', 'economy/…', 'creatures/ambiru' or 'factions/…'. False when there is none. */
  open(key: string): Promise<boolean>;
  fit(): void;
  /** Turns a layer on or off, or says whether it is on. */
  layer(id: string, on?: boolean): boolean;
  /** Shows another day. */
  day(day: NonNullable<Options['day']>): void;
  /** How much snow lies in the seasons, 0 to 1, or null for what the weather brings. */
  snow(much: number | null): void;
  /** Marks road circles: the ones of a route with a ring, and the ones that are done. */
  marks(circles: { ringed?: Iterable<number | string>; done?: Iterable<number | string> }): void;
  /** Shows that the next press on the map is an answer to something the page asked. */
  asking(on: boolean): void;
  /** What the map is made of, for the trip planner (vraki-travel.ts). */
  readonly inside: { app: App; map: MapView; t: ReturnType<typeof speak> };
}

const DANGERS = ['bandits', 'nature', 'hash'] as const;
type Danger = (typeof DANGERS)[number];
/** The layers that need map-regions.json. */
const OF_REGIONS = [...REGIONAL, 'measures'];
/** The layers that show one thing at a time. */
const CHOICES = ['danger', 'factions', 'lands', 'creatures'];
/** The layer that shows an item of the map. */
const LAYER_OF: Record<string, string> = {
  city: 'cities',
  village: 'villages',
  landmark: 'landmarks',
  poi: 'pois',
  water: 'pois',
};
/** Puts the map into an element, and says when it is there. */
export async function mount(host: HTMLElement, options: Options = {}): Promise<VrakiMap> {
  const page = host.shadowRoot ?? host.attachShadow({ mode: 'open' }),
    language = await own<{ words?: Partial<Words>; names?: Names }>(options.language),
    names: Names = { ...language?.names, ...options.names },
    t = speak({ ...language?.words, ...options.words }),
    base = baseOf(options.base, import.meta.url),
    data$ = from(base),
    offered = LAYER_IDS.filter((id) => options.offer?.includes(id) ?? true),
    was = kept(options.remember),
    hidden = hiddenNow(hiddenOf(options), was),
    full = document.fullscreenEnabled;
  page.adoptedStyleSheets = styled(mapCss, movingCss, css);
  page.innerHTML = `<div class="atlas__map">
    <svg id="map" tabindex="0" role="application" aria-label="${esc(t('map'))}"></svg>
    <div class="atlas__zoom">${(['closer', 'further', 'fit', ...(full ? (['full'] as const) : [])] as const)
      .map(
        (id) =>
          `<button type="button" data-do="${id}" aria-label="${esc(t(id))}" title="${esc(t(id))}">${ICON[id]}</button>`,
      )
      .join('')}</div>
    <div class="tools">
      <details class="find"${options.find === false ? ' hidden' : ''}><summary aria-label="${esc(t('find'))}" title="${esc(t('find'))}">${ICON.find}</summary>
        <input type="search" autocomplete="off" aria-label="${esc(t('find'))}" placeholder="${esc(t('find'))}"><ul aria-label="${esc(t('found'))}"></ul></details>
      <details class="layers"${offered.length ? '' : ' hidden'}><summary>${esc(t('layers'))}</summary><fieldset><legend class="unseen">${esc(t('layers'))}</legend>${inOrder(
        offered,
      )
        .map(
          (id) =>
            `<label><input type="checkbox" value="${id}"${hidden.has(id) ? '' : ' checked'}>${esc(t(`layer-${id}` as Word))}</label>${CHOICES.includes(id) ? `<select data-of="${id}" aria-label="${esc(t(`layer-${id}` as Word))}" hidden></select>` : ''}`,
        )
        .join('')}</fieldset></details>
    </div>
    <p class="hint" aria-hidden="true">${esc(t('wheel'))}</p>
    <p class="atlas__line" role="status"${options.caption === false ? ' hidden' : ''}>${esc(t('loading'))}</p>
  </div>`;
  const $ = <T extends Element>(q: string): T => page.querySelector<T>(q)!,
    svg = $<SVGSVGElement>('#map'),
    line = $<HTMLElement>('.atlas__line'),
    say = (words: string): void => void (line.textContent = words);

  let data: MapData;
  try {
    data = await once(`${base} map.json`, () => data$<MapData>('map.json'));
    if (data.format !== FORMAT) throw new Error(`map.json has format ${data.format}, and this script reads ${FORMAT}.`);
  } catch (error) {
    say(t('failed'));
    line.hidden = false;
    throw error;
  }
  const begun = begin(renamed(data, names), base);
  if (!options.townSeasons)
    begun.details = Object.fromEntries(
      Object.entries(begun.details).map(([kind, all]) => [
        kind,
        Object.fromEntries(Object.entries(all).map(([id, it]) => [id, { ...it, year: undefined }])),
      ]),
    );
  /** Where things lead. The map doesn't wait for a file with it. */
  let links: Record<string, To> = typeof options.links === 'object' ? options.links : {};
  if (typeof options.links === 'string') own<Record<string, To>>(options.links).then((all) => (links = all ?? {}));

  // The wheel and one finger belong to the page until the map is pressed, and again once something else is.
  const awake = (): boolean => page.activeElement === svg || document.fullscreenElement === host;
  let hinting = 0;
  const app: App = {
    ...begun,
    hidden,
    detail: hidden.has('towns') ? 'none' : 'pixel',
    weather: options.weather ?? 'full',
    danger: { ...begun.danger, show: was?.danger ?? options.danger ?? 'bandits' },
    region: {
      land: was?.land ?? options.land ?? begun.region.land,
      creature: was?.creature ?? options.creature ?? '',
    },
    history: { ...begun.history, faction: (was ? was.faction : options.faction) ?? null },
    pixel: true,
    picking: false,
    ways: new Map(),
    guest: {
      clock: options.clock ?? false,
      day: dayFrom(options.day),
      snow: options.snow,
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
      draw();
    },
    goIn() {},
    open() {},
    enter() {},
    arm() {},
    say,
    redraw: () => draw(),
    keepLook() {},
  };
  if (app.history.faction && !bookOf(app.atlas).factions.has(app.history.faction)) app.history.faction = null;
  const { atlas } = app,
    map = new MapView(svg, app),
    marked = { ringed: new Set<string>(), done: new Set<string>() };
  function draw(): void {
    map.draw();
    mark();
  }
  /** What the page marks, on the circles of the roads and on the same ones in the colours of the danger. */
  function mark(): void {
    for (const el of svg.querySelectorAll<SVGElement>('.pin--circle, .peril')) {
      const id = (el.dataset.key ?? el.dataset.ground ?? '').slice('circles/'.length);
      el.classList.toggle('is-ringed', marked.ringed.has(id));
      el.classList.toggle('is-done', marked.done.has(id));
    }
  }
  const touch = (): void => void (svg.style.touchAction = awake() ? 'none' : 'pan-y');
  touch();
  svg.addEventListener('focus', touch);
  svg.addEventListener('blur', touch);

  // ---------------------------------------------------------------- what is where
  const routes = [...app.world.routes, ...app.world.lanes];
  /** The city whose round area a spot is in, or the village where a faction's ground is only that. */
  const cityAt = ([x, y]: Point): string | undefined =>
    Object.entries(app.world.danger?.places ?? {})
      .map(([id, { r }]) => {
        const p = atlas.get(`places/${id}`);
        return { id, far: p ? Math.hypot(Number(p.x) - x, Number(p.y) - y) / r : Infinity };
      })
      .filter(({ far }) => far <= 1)
      .sort((a, b) => a.far - b.far)[0]?.id;
  function whatIsAt(key: Key | null, at: Point): Pressed {
    const { list, id } = key ? splitKey(key) : { list: null, id: null },
      item = key ? atlas.get(key) : undefined,
      spot = (item && spotOf(item)) || at,
      zone = list === 'zones' ? item : atlas.all('zones').find(([, z]) => covers(z.shapes as Point[][], spot))?.[1],
      city = list === 'zones' ? undefined : cityAt(spot),
      ground = city ? `place:${city}` : zone ? String(zone.id) : '';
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
        ...(h.hold.once ? { once: true as const } : {}),
      })),
      routes:
        list === 'circles' ? routes.filter((r) => r.ids.map(String).includes(id!)).map((r) => [r.from, r.to]) : [],
      regions: (regional?.regionsAt(app, spot) ?? []).map(({ layer, region }) => ({
        layer,
        id: region.id,
        name: region.name,
      })),
    };
  }
  function tell(it: Pressed): void {
    line.replaceChildren(
      lineOf(it, {
        app,
        t,
        names,
        regions,
        level: levels,
        links,
        linkOf: (p) => options.link?.(p) ?? links[`${p.list}/${p.id}`],
        actions: options.actions,
        open: (key) => void open(key),
      }),
    );
    line.scrollTop = 0;
  }
  /** Tells the page. One that shows the place its own way says so with preventDefault(), and the line stays as it was. */
  function announce(it: Pressed): void {
    const event = new CustomEvent('vraki-map:press', { detail: it, bubbles: true, composed: true, cancelable: true });
    if (host.dispatchEvent(event)) tell(it);
  }
  function pressed(key: Key | null, at: Point): void {
    const it = whatIsAt(key, at);
    app.selected = key;
    draw();
    announce(it);
  }

  // ---------------------------------------------------------------- what comes when it is first shown
  let levels: ((it: Pressed) => string | null) | undefined,
    regional: typeof import('../scripts/atlas/draw-regions.ts') | undefined,
    regions: Regions | undefined;
  async function bringRegions(): Promise<void> {
    if (regional) return;
    const [drawn, all] = await Promise.all([
      import('../scripts/atlas/draw-regions.ts'),
      once(`${base} map-regions.json`, () => data$<Regions>('map-regions.json')),
    ]);
    if (regional) return;
    regions = renamedRegions(all, names);
    drawn.loadRegions(app, regions);
    map.regions = drawn.regions;
    regional = drawn;
  }
  async function bringDanger(): Promise<void> {
    if (map.perils) return;
    const [drawn, of] = await Promise.all([
      import('../scripts/atlas/draw-danger.ts'),
      once(`${base} map-danger.json`, () => data$<import('../scripts/atlas/draw-danger.ts').Data>('map-danger.json')),
    ]);
    drawn.loadDanger(of);
    map.perils = drawn.perils;
    levels = (it) => {
      const show = app.danger.show as Danger,
        spot = it.list === 'circles' ? of.ground.spots[it.id!] : undefined,
        near = it.list === 'zones' ? undefined : cityAt(it.at),
        city = near && of.ground.towns[near] ? `place:${near}` : null,
        n = spot ? drawn.levelsOf(app, spot, NOW)[show] : it.zone && drawn.levelOf(app, city ?? it.zone.id, show),
        word = n && of.danger.types.find((d) => d.id === show)?.levels[n - 1];
      return word ? t('level', { danger: t(`danger-${show}`), level: names[kindKey(word)] ?? word }) : null;
    };
  }
  const bring = async (): Promise<void> =>
    void (await Promise.all([
      hidden.has('factions') ||
        map.ages ||
        import('../scripts/atlas/draw-factions.ts').then((drawn) => void (map.ages = drawn)),
      hidden.has('danger') || bringDanger(),
      OF_REGIONS.every((id) => hidden.has(id)) || bringRegions(),
    ]));
  const redraw = (): Promise<void> => {
    draw();
    return bring().then(
      () => {
        draw();
        offerChoices();
      },
      (error: unknown) => {
        console.error(error);
        say(t('failed'));
      },
    );
  };

  // ---------------------------------------------------------------- the layers
  /** What a layer can show, once it is on and its data is here. */
  function offerChoices(): void {
    const option = (id: string, words: string, now: string | null) =>
      `<option value="${esc(id)}"${id === (now ?? '') ? ' selected' : ''}>${esc(words)}</option>`;
    for (const select of page.querySelectorAll<HTMLSelectElement>('[data-of]')) {
      const id = select.dataset.of!,
        all = hidden.has(id)
          ? ''
          : id === 'danger'
            ? DANGERS.map((d) => option(d, t(`danger-${d}`), app.danger.show)).join('')
            : id === 'factions'
              ? option('', t('everyone'), app.history.faction) +
                factionsOn(app)
                  .map((f) => option(f.id, f.name, app.history.faction))
                  .join('')
              : (regional?.choices(app, id, t) ?? '');
      select.hidden = !all;
      select.innerHTML = all;
    }
  }
  function remember(): void {
    keep(options.remember, {
      layers: Object.fromEntries(offered.map((id) => [id, !hidden.has(id)])),
      danger: app.danger.show,
      land: app.region.land,
      creature: app.region.creature || undefined,
      faction: app.history.faction,
    });
  }
  function show(id: string, on: boolean): void {
    hidden[on ? 'delete' : 'add'](id);
    if (id === 'towns') app.detail = on ? 'pixel' : 'none';
    const box = page.querySelector<HTMLInputElement>(`.layers [value="${id}"]`);
    if (box) box.checked = on;
  }
  function layer(id: string, on?: boolean): boolean {
    if (!LAYER_IDS.includes(id)) throw new Error(`The Vraki map has no layer called ${id}.`);
    if (on !== undefined && on === hidden.has(id)) {
      show(id, on);
      void redraw();
    }
    return !hidden.has(id);
  }
  $('.layers').addEventListener('change', (e) => {
    const it = e.target as HTMLInputElement | HTMLSelectElement;
    if (it instanceof HTMLInputElement) layer(it.value, it.checked);
    else if (it.dataset.of === 'creatures') void open(`creatures/${it.value}`);
    else {
      if (it.dataset.of === 'danger') app.danger.show = it.value;
      else if (it.dataset.of === 'lands') app.region.land = it.value;
      else app.history.faction = it.value || null;
      draw();
    }
    remember();
  });

  // ---------------------------------------------------------------- opening something by its key
  const boxOf = (rings: Point[][]): [number, number, number, number] | null => {
    const all = rings.flat();
    if (!all.length) return null;
    const xs = all.map((p) => p[0]),
      ys = all.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  async function open(key: string): Promise<boolean> {
    const cut = key.indexOf('/'),
      list = key.slice(0, cut),
      id = key.slice(cut + 1),
      known = { zone: null, factions: [], routes: [], at: [0, 0] as [number, number] };
    if (['places', 'circles', 'zones', 'unnamed'].includes(list)) {
      const item = atlas.get(key as Key);
      if (!item) return false;
      show(list === 'places' ? LAYER_OF[String(item.kind)] : list === 'circles' ? 'roads' : list, true);
      app.selected = key as Key;
      await redraw();
      map.goTo(key as Key);
      announce(whatIsAt(key as Key, spotOf(item) ?? (item.label as Point)));
      return true;
    }
    if (list === 'factions') {
      const faction = bookOf(atlas).factions.get(id);
      if (!faction) return false;
      show(list, true);
      app.history.faction = id;
      app.selected = null;
      await redraw();
      const its = [...bookOf(atlas).byGround].filter(([, all]) => all.some((h) => h.faction === id)),
        rings = its.flatMap(([ground]) => {
          if (!ground.startsWith('place:')) return (atlas.get(`zones/${ground}`)?.shapes ?? []) as Point[][];
          const place = atlas.get(`places/${ground.slice(6)}`),
            [x, y, r] = [Number(place?.x), Number(place?.y), app.world.danger?.places?.[ground.slice(6)]?.r ?? 80];
          return place ? [[[x - r, y - r] as Point, [x + r, y + r] as Point]] : [];
        }),
        box = boxOf(rings);
      if (box) map.show(box);
      announce({ ...known, list, id, kind: list, name: faction.name, regions: [] });
      return true;
    }
    if (!(REGIONAL as readonly string[]).includes(list)) return false;
    try {
      await bringRegions();
    } catch (error) {
      console.error(error);
      say(t('failed'));
      return false;
    }
    const all = regions!,
      it = all[list as (typeof REGIONAL)[number]].find((r) => r.id === id);
    if (!it) return false;
    let where: Region[];
    if (list === 'creatures') {
      const creature = all.creatures.find((c) => c.id === id)!;
      app.region.creature = id;
      where = creature.main.map((ref) => groundOf(all, ref)).filter((r) => !!r);
    } else {
      const land = all.lands.find((l) => l.id === id);
      if (list === 'lands' && land) app.region.land = land.kind;
      where = shownOf(all, list as 'water', app.region.land).filter((r) => r.id === id);
    }
    show(list, true);
    app.selected = null;
    await redraw();
    const box = boxOf(where.flatMap((r) => outline(atlas, all, r)));
    if (box) map.show(box);
    announce({
      ...known,
      list,
      id,
      kind: list,
      name: it.name,
      regions: list === 'creatures' ? [] : [{ layer: list, id, name: it.name }],
    });
    return true;
  }

  // ---------------------------------------------------------------- finding something
  const finder = $<HTMLDetailsElement>('.find'),
    typed = $<HTMLInputElement>('.find input'),
    results = $<HTMLUListElement>('.find ul');
  /** Everything that can be found: what the page's own layers can show. */
  function findable(): Found[] {
    const can = (id: string) => offered.includes(id) || !hidden.has(id),
      of = (list: string, kind?: Word) =>
        atlas.all(list).map(([key, it]) => ({
          key,
          name: String(it.name ?? it.id),
          what: t(kind ?? (`kind-${it.kind}` as Word)),
          layer: list === 'places' ? LAYER_OF[String(it.kind)] : list === 'circles' ? 'roads' : list,
        }));
    return [
      ...of('places'),
      ...of('circles', 'kind-circle'),
      ...of('zones', 'kind-zone'),
      ...of('factions', 'kind-factions'),
      ...(regions
        ? REGIONAL.flatMap((layer) =>
            regions![layer].map((r) => ({
              key: `${layer}/${r.id}`,
              name: r.name,
              what: t(`kind-${layer}` as Word),
              layer,
            })),
          )
        : []),
    ].filter(({ layer }) => can(layer));
  }
  let all: Found[] = [];
  function look(): void {
    const its = find(all, typed.value);
    results.innerHTML = its.length
      ? its
          .map(
            (it) =>
              `<li><button type="button" data-open="${esc(it.key)}">${esc(it.name)} <small>${esc(it.what)}</small></button></li>`,
          )
          .join('')
      : typed.value.trim()
        ? `<li>${esc(t('none'))}</li>`
        : '';
  }
  finder.addEventListener('toggle', () => {
    if (!finder.open) return;
    $<HTMLDetailsElement>('.layers').open = false;
    all = findable();
    typed.focus();
    if (REGIONAL.some((id) => offered.includes(id)))
      bringRegions().then(
        () => {
          all = findable();
          look();
        },
        (error: unknown) => console.error(error),
      );
  });
  $('.layers').addEventListener('toggle', () => {
    if ($<HTMLDetailsElement>('.layers').open) finder.open = false;
  });
  typed.addEventListener('input', look);
  typed.addEventListener('keydown', (e) => {
    const first = results.querySelector<HTMLElement>('button');
    if (e.key === 'Enter') first?.click();
    else if (e.key === 'ArrowDown') first?.focus();
    else return;
    e.preventDefault();
  });
  results.addEventListener('keydown', (e) => {
    const way = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key] as
      'nextElementSibling' | undefined;
    if (!way) return;
    e.preventDefault();
    const next = (e.target as Element).closest('li')?.[way]?.querySelector<HTMLElement>('button');
    (next ?? (e.key === 'ArrowUp' ? typed : null))?.focus();
  });
  results.addEventListener('click', (e) => {
    const key = (e.target as Element).closest<HTMLElement>('[data-open]')?.dataset.open;
    if (!key) return;
    finder.open = false;
    void open(key);
    svg.focus({ preventScroll: true });
  });

  page.addEventListener('keydown', (e) => {
    const open = page.querySelector<HTMLDetailsElement>('.tools [open]');
    if ((e as KeyboardEvent).key !== 'Escape' || !open) return;
    open.open = false;
    open.querySelector('summary')!.focus();
    e.preventDefault();
    e.stopPropagation();
  });
  $('.atlas__zoom').addEventListener('click', (e) => {
    const what = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do;
    if (what === 'fit') map.fit();
    else if (what === 'full')
      void (document.fullscreenElement === host ? document.exitFullscreen() : host.requestFullscreen()).catch(
        (error: unknown) => console.error(error),
      );
    else if (what) map.zoom(what === 'closer');
  });

  say(t('hint'));
  void redraw();
  const its: VrakiMap = {
    select: (key) => app.select(key && atlas.has(key as Key) ? (key as Key) : null),
    goTo: (key) => map.goTo(key as Key),
    open,
    fit: () => map.fit(),
    layer,
    day: (day) => map.goToDay(dayFrom(day)!),
    snow: (much) => map.snow(much),
    marks({ ringed, done }) {
      if (ringed) marked.ringed = new Set([...ringed].map(String));
      if (done) marked.done = new Set([...done].map(String));
      mark();
    },
    asking: (on) => void page.querySelector('.atlas__map')!.classList.toggle('is-asking', on),
    inside: { app, map, t },
  };
  (host as HTMLElement & { vrakiMap?: VrakiMap }).vrakiMap = its;
  host.dispatchEvent(new CustomEvent('vraki-map:ready', { detail: its, bubbles: true }));
  return its;
}

const ICON = {
  closer: '+',
  further: '−',
  fit: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 2h12v12H2ZM2 8h12M8 2v12" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  full: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  find: '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><circle cx="6.8" cy="6.8" r="4.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m10.3 10.3 4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};
/** As in the Atlas's own list, with the pictures of the towns first. */
const inOrder = (ids: string[]): string[] => ['towns', ...LAYERS.map((l) => l.id)].filter((id) => ids.includes(id));

/** Every element of the page that asks for a map and has none yet. */
export function mountAll(within: ParentNode = document): void {
  for (const host of within.querySelectorAll<HTMLElement>('[data-vraki-map]'))
    if (!host.shadowRoot) mount(host, readOptions(host.dataset)).catch((error: unknown) => console.error(error));
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountAll());
else mountAll();
