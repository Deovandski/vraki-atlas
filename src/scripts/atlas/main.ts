// Starts the editor on the home page: loads the map, puts back what this browser remembers, and joins the map, the
// panels and the buttons together. Loaded by src/pages/index.astro.
import * as act from '../../atlas/actions.ts';
import {
  Atlas,
  HISTORY,
  checkFile,
  keyOf,
  layoutList,
  splitKey,
  type Item,
  type Key,
  type Layout,
} from '../../atlas/model.ts';
import { loading } from '../../components/reusable/loading.ts';
import { AUTHOR } from '../../atlas/credits.ts';
import { isDistrict } from '../../atlas/districts.ts';
import { paceOf } from '../../atlas/pace.ts';
import { BY_YEAR, hiddenLayers, savedLayers, type SavedLayers } from '../../atlas/layers.ts';
import { COLOURS, NEAR, SETS, hiddenBy, switchColour } from '../../atlas/layer-groups.ts';
import { trail, waysIn } from '../../atlas/enter.ts';
import { changeRows } from '../../atlas/words.ts';
import { isPixel } from '../../atlas/towns.ts';
import type { ElevationFile } from '../../atlas/relief.ts';
import type { Travel } from '../../atlas/travel.ts';
import { LOOK_KEY as LOOK, WORK_KEY as WORK } from '../../lib/kept.ts';
import type { App, Official, World } from './app.ts';
import { esc } from './draw.ts';
import * as fac from '../../atlas/factions.ts';
import { Hands } from './hands.ts';
import * as groups from './layer-groups.ts';
import { MapView } from './map.ts';
import * as panels from './panels.ts';
import { begin, from, type Drafts } from './start.ts';

const $ = <T extends Element = HTMLElement>(q: string): T => document.querySelector<T>(q)!;
const root = $('#atlas'),
  svg = $<SVGSVGElement>('#map'),
  said = $('#said'),
  where = $('#where');
const base = document.documentElement.dataset.base ?? '';

start().catch((error: unknown) => {
  console.error(error);
  said.textContent = `The map could not be loaded: ${error instanceof Error ? error.message : String(error)}. Reload the page to try again.`;
  root.classList.add('has-failed');
});

async function start(): Promise<void> {
  const get = from(base);
  const [official, world, travel, drafts] = await loading(
    'the map',
    Promise.all([
      get<Official>('index.json'),
      get<World>('world-map.json'),
      get<Travel>('travel.json'),
      get<Drafts>('drafts.json'),
    ]),
  );
  const begun = begin({ official, world, travel, drafts }, base),
    { atlas } = begun;

  let panel = 'layers';
  // Redrawing the panel replaces its fields and buttons, so it waits until the key or the press that changed something
  // is over: Tab has moved to the next field, and a button pressed right after typing still gets its press.
  let due = false,
    pressing = false;
  const flush = (): void => {
    if (due && !pressing) {
      due = false;
      draw();
    }
  };
  let ages: typeof import('./history.ts') | undefined,
    game: typeof import('./backers.ts') | undefined,
    perils: typeof import('./danger.ts') | undefined,
    shut: typeof import('./shut.ts') | undefined,
    areas: typeof import('./draw-regions.ts') | undefined,
    levels: { drawn: typeof import('./draw-danger.ts'); data: import('./draw-danger.ts').Data } | undefined,
    stores: typeof import('./draw-shops.ts') | undefined,
    stood: import('./draw-models.ts').Models | undefined,
    heights: import('./elevation.ts').Elevation | undefined,
    tries: import('./try-out.ts').TryOut | undefined;
  const sideWords = (id: string): string => {
    const side = app.second.sides.find((s) => s.id === id)!;
    return `${act.nameOfLayout(atlas, side.of ?? app.view)}, ${panels.wordsOf(side).what}. This view is only to look at.${app.second.doors.some((d) => d.view === id) ? ' Press a purple door to go through it.' : ''}`;
  };
  /** What is open, for the address: Back and Forward of the browser go through the places, and a link opens one. */
  const address = (): string => {
    if (app.view === 'world') return '';
    const first = app.pixel ? panels.firstSide(app) : null;
    return `#${app.view}${app.side === first ? '' : `/${app.side ?? 'layout'}`}`;
  };
  const openAddress = (): void => {
    const [view, side] = decodeURIComponent(location.hash.slice(1)).split('/');
    app.open(
      view || 'world',
      side === 'layout' ? null : app.second.sides.some((s) => s.id === side) ? side : undefined,
    );
  };
  const noWays: App['ways'] = new Map();
  const app: App = {
    ...begun,
    get pixel() {
      return isPixel(app.kinds, app.detail);
    },
    get ways() {
      return app.detail === 'none' ? noWays : waysIn(atlas, app.second);
    },
    get picking() {
      return BY_YEAR.includes(panel) && app.view === 'world' && !app.hidden.has(panel) && !app.armed;
    },
    pick(ground) {
      if (panel === 'danger') perils?.pickSpot(app, ground);
      else ages?.pickGround(app, ground);
      if (ground && !narrow()) root.classList.add('is-open');
    },
    select(key, how = {}) {
      if (key !== app.selected) app.corner = null;
      if (key) app.side = null; // it is in the layout, so the layout shows
      app.selected = key;
      if (key && isDistrict(key, atlas.get(key))) app.hidden.delete('districts');
      if (key && how.panel !== false) openPanel('selected', !narrow());
      app.redraw();
      if (key && how.go) map.goTo(key);
    },
    goIn(go) {
      const side = app.second.sides.find((s) => s.id === go.view),
        place = go.place ?? side?.of ?? go.view;
      const enter = (): void => {
        app.open(place, side?.id);
        if (narrow()) root.classList.remove('is-open');
      };
      if (app.view === 'world') map.comeTo(place, enter);
      else enter();
    },
    open(view, side) {
      if (view !== 'world' && !atlas.frame(view)) view = 'world';
      app.view = view;
      app.selected = null;
      app.corner = null;
      app.armed = null;
      app.year = null;
      if (view !== 'world' && side && !app.pixel) app.detail = 'pixel';
      app.side = !app.pixel ? null : side === undefined || view === 'world' ? panels.firstSide(app) : side;
      if (location.hash !== address()) history.pushState(null, '', location.pathname + location.search + address());
      if (panel === 'selected') panel = 'layers';
      app.redraw();
      app.say(
        view === 'world'
          ? 'The world map.'
          : app.side
            ? sideWords(app.side)
            : `The layout of ${act.nameOfLayout(atlas, view)}.`,
      );
    },
    enter(view, place) {
      if (view === 'back') view = app.view; // out of a building many towns have, to the town it was entered from
      const side = app.second.sides.find((s) => s.id === view);
      app.open(place ?? side?.of ?? (side ? app.view : view), side?.id ?? null);
      if (narrow()) root.classList.remove('is-open');
    },
    arm(armed) {
      app.armed = armed;
      app.corner = null;
      if (armed) app.side = null;
      if (armed && narrow()) root.classList.remove('is-open');
      app.redraw();
      if (armed) svg.focus({ preventScroll: true });
    },
    say(words) {
      said.textContent = words;
    },
    redraw() {
      due = true;
      if (!pressing) setTimeout(flush);
    },
    keepLook: () => keepLook(),
  };

  // ---- what this browser remembers
  try {
    const look = JSON.parse(localStorage.getItem(LOOK) ?? '{}') as SavedLayers & {
      background?: string;
      detail?: string;
      zooming?: string;
      weather?: string;
      zoneBy?: string;
      still?: boolean;
      day_takes?: number;
      open?: string[];
      many?: boolean;
    };
    app.still = !!look.still;
    // It was `pace` until 2026-12-27, and every browser had kept the usual speed of that time under it.
    app.pace = paceOf(look.day_takes);
    app.hidden = hiddenLayers(look);
    if (look.background === 'sketch' || look.background === 'none') app.background = look.background;
    if (look.zooming === 'dynamic') app.zooming = look.zooming;
    if (look.weather === 'light') app.weather = look.weather;
    if (look.detail === 'none' || (look.detail && app.details[look.detail])) app.detail = look.detail;
    if (look.zoneBy) app.zoneBy = look.zoneBy;
    if (Array.isArray(look.open)) groups.state.open = new Set(look.open);
    // A browser from before the groups may have more than one colour on, and keeps them.
    groups.state.many = look.many ?? COLOURS.filter((id) => !app.hidden.has(id)).length > 1;
  } catch {
    /* nothing saved, or a private window */
  }
  let trouble = '';
  try {
    const kept = localStorage.getItem(WORK);
    if (kept) {
      const file: unknown = JSON.parse(kept);
      checkFile(file);
      atlas.load(file);
      atlas.forgetSteps();
    }
  } catch (error) {
    trouble = `The work saved in this browser could not be opened (${error instanceof Error ? error.message : 'damaged'}). It stays there until something is changed.`;
  }

  const map = new MapView(svg, app),
    hands = new Hands(map);
  const keepLook = (): void => {
    try {
      localStorage.setItem(
        LOOK,
        JSON.stringify({
          ...savedLayers(app.hidden),
          background: app.background,
          detail: app.detail,
          zooming: app.zooming,
          weather: app.weather,
          zoneBy: app.zoneBy,
          still: app.still,
          day_takes: app.pace,
          open: [...groups.state.open],
          many: groups.state.many,
        }),
      );
    } catch {
      /* only a convenience */
    }
  };
  let saving = 0;
  const keep = (): void => {
    clearTimeout(saving);
    saving = 0;
    try {
      const file = atlas.toFile();
      if (file.changes.length) localStorage.setItem(WORK, JSON.stringify(file));
      else localStorage.removeItem(WORK);
    } catch {
      app.say('This browser can’t keep the changes. Save the JSON file before closing the page.');
    }
  };
  atlas.onchange = () => {
    // What was selected may be gone, or a layout may have been taken back.
    if (app.selected && !atlas.has(app.selected)) {
      app.selected = null;
      app.corner = null;
    }
    if (app.view !== 'world' && !atlas.frame(app.view)) app.open('world');
    clearTimeout(saving);
    saving = window.setTimeout(keep, 250);
    app.redraw();
  };
  addEventListener('pagehide', () => {
    if (saving) keep();
  });
  // Another tab changed the map: show its work, so the two never overwrite each other.
  addEventListener('storage', (e) => {
    if (e.key !== WORK) return;
    try {
      const file: unknown = e.newValue ? JSON.parse(e.newValue) : { format: 'vraki-atlas', version: 1, changes: [] };
      checkFile(file);
      atlas.replaceWith(file);
      clearTimeout(saving);
      saving = 0;
      app.say('Another tab changed the map, and this one now shows the same.');
    } catch {
      /* not ours */
    }
  });

  // ---- panels
  const narrow = (): boolean => matchMedia('(max-width: 860px)').matches;
  /** A panel whose script loads when it is first opened. */
  const later =
    (panel: () => ((app: App, el: HTMLElement) => void) | undefined) =>
    (_: App, el: HTMLElement): void => {
      const show = panel();
      if (show) show(app, el);
      else el.innerHTML = '<section><p>Loading…</p></section>';
    };
  const notLoaded = (what: string) => () =>
    app.say(`${what} could not be loaded. Check your connection and try again.`);
  const underLayer = (app: App, id: string): string =>
    (id === 'shops'
      ? stores?.choices(app)
      : id === 'shops-about'
        ? stores?.about(app)
        : id === 'models'
          ? stood?.under()
          : id === 'elevation'
            ? heights?.under()
            : areas?.choices(app, id)) ?? '';
  const views: Record<string, (app: App, el: HTMLElement) => void> = {
    layers: (app, el) => groups.layersPanel(app, el, underLayer),
    add: (app, el) => panels.addPanel(app, el, shut?.shutPlaces),
    selected: panels.selectedPanel,
    factions: later(() => ages?.historyPanel),
    danger: later(() => perils?.dangerPanel),
    backers: later(() => game?.backersPanel),
    changes: panels.changesPanel,
  };
  /** The layers whose script loads when they are first shown, or when their panel is opened. */
  const loads: Record<string, () => void> = {
    danger: () => withPerils(() => {}),
    elevation: () => {
      if (heights) return;
      const all = Promise.all([import('./elevation.ts'), get('elevation.json'), get('scenery.json')]);
      loading('the heights', all, 'elevation').then(([{ Elevation }, file, scenery]) => {
        if (heights) return;
        map.heights = heights = new Elevation(app, map, file as ElevationFile, scenery as { rows: string[] });
        Object.assign(actions, heights.actions());
        app.heights = heights;
        app.redraw();
      }, notLoaded('The heights'));
    },
    factions: () => withAges(() => {}),
    'mail-ways': () =>
      withTries((tries) => {
        if (!map.mail)
          loading('the mail ways', tries.mail(), 'mail-ways').then(() => app.redraw(), notLoaded('The mail ways'));
      }),
    models: () => {
      if (stood) return;
      const all = Promise.all([import('./draw-models.ts'), get('models/where.json')]);
      loading('the 3D models', all, 'models').then(([{ Models }, where]) => {
        map.models = stood ??= new Models(app, map, where as import('./draw-models.ts').Where, () => {
          groups.state.open.add('places');
          openPanel('layers');
        });
        app.redraw();
      }, notLoaded('The 3D models'));
    },
    shops: () => {
      if (stores) return;
      loading('the shops', import('./draw-shops.ts'), 'shops').then((loaded) => {
        stores = loaded;
        map.shops = loaded.shops;
        app.redraw();
      }, notLoaded('The shops'));
    },
    'trip-planner': () => withTries(() => app.redraw()),
    ...Object.fromEntries(['water', 'economy', 'lands', 'creatures', 'measures'].map((id) => [id, withRegions])),
  };
  function loadShown(): void {
    for (const [id, load] of Object.entries(loads)) if (!app.hidden.has(id)) load();
  }
  function openPanel(id: string, open = true): void {
    // The Factions panel works on the factions of the map, and a press there picks a zone, so nothing stays selected.
    loads[id]?.();
    if (id === 'backers' && !game)
      loading('the backers', import('./backers.ts')).then((loaded) => {
        if (!game) Object.assign(actions, loaded.backerActions(app, go));
        game = loaded;
        app.redraw();
      }, notLoaded('The backers'));
    // Each of these colours the whole map, so opening one puts the others away.
    if (BY_YEAR.includes(id) && panel !== id) {
      app.selected = null;
      app.corner = null;
      for (const other of BY_YEAR) app.hidden.add(other);
      app.hidden.delete(id);
      keepLook();
      if (app.view === 'world')
        app.say(
          id === 'danger' ? 'Press a road circle, a zone or a city.' : 'Press a zone or a city to see who is there.',
        );
    }
    panel = id;
    if (open) root.classList.add('is-open');
    draw();
  }
  function draw(): void {
    // Selecting something or another side is no step of its own, so Back doesn't stop at it.
    if (location.hash !== address()) history.replaceState(null, '', location.pathname + location.search + address());
    drawTrail(); // first, because it can make the map smaller
    map.draw();
    const el = $('#panel'),
      active = document.activeElement as HTMLInputElement | null,
      held = active && el.contains(active) ? active.id : '',
      scroll = el.scrollTop,
      same = el.dataset.panel === panel;
    views[panel](app, el);
    if (tries) tries.shown();
    else if (document.querySelector('#f-hour')) withTries((tries) => tries.shown());
    el.dataset.panel = panel;
    el.scrollTop = same ? scroll : 0;
    if (held && same) document.getElementById(held)?.focus({ preventScroll: true });
    for (const tab of root.querySelectorAll<HTMLButtonElement>('[role="tab"]')) {
      tab.setAttribute('aria-selected', String(tab.dataset.panel === panel));
      tab.tabIndex = tab.dataset.panel === panel ? 0 : -1;
    }
    $('#panel').setAttribute('aria-labelledby', `tab-${panel}`);
    $('#n-changes').textContent = String(changeRows(atlas).length || '');
    $('#n-waiting').textContent = String(
      atlas.all('unplaced').length + atlas.all('unnamed').length + (shut?.count(app) ?? 0) || '',
    );
    const undo = $<HTMLButtonElement>('[data-do="undo"]'),
      redo = $<HTMLButtonElement>('[data-do="redo"]');
    undo.disabled = !atlas.canUndo;
    redo.disabled = !atlas.canRedo;
    undo.title = atlas.canUndo ? `Undo: ${atlas.canUndo}` : 'Nothing to undo';
    redo.title = atlas.canRedo ? `Redo: ${atlas.canRedo}` : 'Nothing to redo';
    drawTimeline();
    const banner = $('#banner');
    banner.hidden = !app.armed;
    if (app.armed) {
      $('#banner-words').textContent = app.armed.words;
      $('[data-do="finish"]').hidden = app.armed.kind !== 'shape';
      // a stroke is kept as soon as it is made, so there is nothing to cancel
      $('[data-do="cancel"]').textContent = app.armed.kind === 'brush' ? 'Done' : 'Cancel';
    }
  }
  /** The way back out, in the bar while a place is open: the world map, the place, and what is open in it. */
  function drawTrail(): void {
    const el = $('#trail'),
      steps = trail(atlas, app.second, app.view, app.side),
      markup = [
        '<button type="button" data-do="world">World map</button>',
        ...steps.map(({ name }, i) =>
          i < steps.length - 1
            ? `<button type="button" data-do="step" value="${i}">${esc(name)}</button>`
            : `<span aria-current="page">${esc(name)}</span>`,
        ),
      ].join('<i aria-hidden="true">›</i>');
    el.hidden = !steps.length;
    if (el.dataset.markup === markup) return;
    el.innerHTML = markup;
    el.dataset.markup = markup;
  }
  /** One step of it: from a floor to the castle, from a town to the world map. */
  function stepOut(): void {
    const back = trail(atlas, app.second, app.view, app.side).at(-2);
    if (back) app.open(back.view, back.side);
    else app.open('world');
  }
  /** Shows something of the list of what can't be entered: each press goes to the next one, when several are the same. */
  function showShut(keys: Key[]): void {
    const key = keys[(keys.indexOf(app.selected ?? '') + 1) % keys.length],
      l = layoutList(splitKey(key).list),
      view = l?.place ?? 'world';
    if (app.view !== view || app.side) app.open(view, null);
    if (l?.part === 'head' || !atlas.has(key)) return;
    const { kind } = atlas.get(key)!,
      layer = { city: 'cities', village: 'villages', landmark: 'landmarks' }[String(kind)] ?? 'pois';
    if (!l) app.hidden.delete(key.startsWith('unnamed/') ? 'unnamed' : layer);
    app.select(key, { go: true, panel: false });
    app.say(`${act.nameOf(atlas, key)} can’t be entered yet.`);
  }

  // ---- the year slider
  const slider = $<HTMLInputElement>('#slider'),
    yearBox = $<HTMLInputElement>('#year'),
    timeline = $('#timeline');
  slider.max = String(fac.YEARS.length - 1);
  let playing = 0;
  const stop = (): void => {
    clearInterval(playing);
    playing = 0;
  };
  const setYear = (y: number): void => {
    app.history.year = y;
    if (app.picking && panel === 'factions' && app.history.ground && !playing)
      ages?.pickGround(app, app.history.ground);
    else app.redraw();
  };
  /** The slider's stop before or after the year. */
  const step = (by: number): void => {
    const y = app.history.year,
      next = by > 0 ? fac.YEARS.find((a) => a > y) : [...fac.YEARS].reverse().find((a) => a < y);
    if (next !== undefined) setYear(next);
  };
  function play(): void {
    if (playing) {
      stop();
      app.redraw();
      return;
    }
    if (app.history.year >= fac.END) app.history.year = fac.START;
    playing = window.setInterval(() => {
      step(1);
      if (app.history.year >= fac.END) stop();
    }, 600);
    app.redraw();
  }
  function drawTimeline(): void {
    const { year } = app.history,
      on = app.view === 'world' && BY_YEAR.some((id) => !app.hidden.has(id)),
      at = fac.YEARS.findLastIndex((y) => y <= year);
    timeline.hidden = !on;
    root.classList.toggle('has-timeline', on);
    if (!on) {
      stop();
      return;
    }
    slider.value = String(at);
    slider.setAttribute('aria-valuetext', `${year} A.G.`);
    if (document.activeElement !== yearBox || playing) yearBox.value = String(year);
    $('#play').textContent = playing ? 'Pause' : 'Play';
  }
  slider.addEventListener('input', () => {
    stop();
    setYear(fac.YEARS[Number(slider.value)]);
  });
  yearBox.addEventListener('focus', stop);
  yearBox.addEventListener('change', () => {
    const y = Number(yearBox.value);
    if (Number.isInteger(y) && y >= fac.START && y <= fac.END) setYear(y);
    else {
      yearBox.value = String(app.history.year);
      app.say(`The years run from ${fac.START} to ${fac.END}.`);
    }
  });

  // ---- everything that is pressed
  const actions: Record<string, (value: string) => void> = {
    undo: () => atlas.undo(),
    redo: () => atlas.redo(),
    in: () => map.zoom(true),
    out: () => map.zoom(false),
    fit: () => map.fit(),
    toggle: () => {
      root.classList.toggle('is-open');
      $('[data-do="toggle"]').setAttribute('aria-expanded', String(root.classList.contains('is-open')));
    },
    cancel: () => app.arm(null),
    finish: () => {
      if (app.armed?.kind === 'shape') app.armed.finish(app.armed.points);
    },
    world: () => app.open('world'),
    open: (id) => app.open(id),
    'go-in': (key) => {
      const go = app.ways.get(key) ?? waysIn(atlas, app.second).get(key);
      if (go) app.goIn(go);
    },
    step: (n) => {
      const step = trail(atlas, app.second, app.view, app.side)[Number(n)];
      if (step) app.open(step.view, step.side);
    },
    'show-model': (town) => stood?.show(town),
    'show-shut': (keys) => showShut(keys.split(' ')),
    'shut-in': (city) => {
      panels.add.city = panels.add.city === city ? '' : city;
      app.redraw();
    },
    nothing: (keys) => shut?.sayInside(app, keys.split(' '), shut.NOTHING),
    fold: (id) => {
      groups.fold(id);
      keepLook();
      app.redraw();
    },
    set: (id) => {
      const set = SETS.find((s) => s.id === id)!;
      app.hidden = hiddenBy(set);
      if (set.detail === 'none' || app.detail === 'none') app.detail = set.detail;
      loadShown();
      keepLook();
      app.redraw();
    },
    near: (id) => {
      if (NEAR[id].from < 4) return map.goTo(`places/${NEAR[id].at}`);
      // A phone shows less of the map, so there it has to be a smaller part of it to be as close.
      const [x, y] = act.placeSpot(atlas, NEAR[id].at)!,
        { clientWidth, clientHeight } = document.getElementById('map')!,
        far = Math.min(36, clientWidth / 12, clientHeight / 12);
      map.show([x - far, y - far, x + far, y + far]);
    },
    season: (id) => withTries((tries) => tries.season(id)),
    weather: (kind) =>
      withTries((tries) => tries.weather(kind, document.getElementById(`do-weather-${kind}`)?.textContent ?? kind)),
    'no-snow': () => {
      map.snow(null);
      app.redraw();
    },
    side: (id) => {
      const [view, place] = id.split('/').reverse();
      app.enter(view, place);
    },
    start: (id) => {
      atlas.commit(`Start the layout of ${id}`, act.startLayout(atlas, id));
      app.open(id);
      openPanel('add');
    },
    year: () => {
      app.year = null;
      app.redraw();
    },
    place: (key) => panels.placeWaiting(app, key),
    'world-spot': (key) => {
      app.open('world');
      app.select(key, { go: true });
    },
    // The list of unnamed places stays open, to go on to the next one.
    'show-marker': (key) => {
      if (app.view !== 'world') app.open('world');
      app.hidden.delete('unnamed');
      app.select(key, { go: true, panel: false });
    },
    corner: () => {
      hands.removeCorner();
    },
    back: () => {
      if (app.selected) atlas.takeBack([app.selected]);
    },
    remove: () => remove(),
    go: (key) => go(key),
    'undo-one': (keys) => {
      atlas.takeBack(keys.split(' '));
      app.say('Taken back. Undo brings it back again.');
    },
    save: () => save(),
    copy: () => {
      navigator.clipboard.writeText(JSON.stringify(atlas.toFile(), null, 1)).then(
        () => app.say('Copied. Paste it in the project chat.'),
        () => app.say('The browser refused to copy. Save the file instead.'),
      );
    },
    load: () => $<HTMLInputElement>('#file').click(),
    clear: () => $<HTMLDialogElement>('#clear').showModal(),
    play,
    earlier: () => {
      stop();
      step(-1);
    },
    later: () => {
      stop();
      step(1);
    },
    novels: () => {
      stop();
      setYear(fac.NOW);
    },
  };
  /** What the Layers panel can try out with the map is loaded when it is first used. */
  function withTries(then: (tries: import('./try-out.ts').TryOut) => void): void {
    if (tries) {
      then(tries);
      return;
    }
    loading('the tools', import('./try-out.ts'), 'try-out').then(({ TryOut }) => {
      then((tries ??= new TryOut(app, map)));
    }, notLoaded('That'));
  }
  /** The factions are loaded when they are first opened, so the page opens as fast without them. */
  function withAges(then: () => void): void {
    if (ages) {
      then();
      return;
    }
    loading('the factions', import('./history.ts')).then((loaded) => {
      if (!ages) {
        ages = loaded;
        map.ages = loaded;
        Object.assign(actions, loaded.historyActions(app, map, setYear));
      }
      then();
      app.redraw();
    }, notLoaded('The factions'));
  }
  /** The same for the waters, the lands, and where everything lives. */
  function withRegions(): void {
    if (areas) return;
    loading(
      'the regions',
      Promise.all([import('./draw-regions.ts'), get<import('../../atlas/regions.ts').Regions>('map-regions.json')]),
    ).then(([drawn, all]) => {
      drawn.loadRegions(app, all);
      areas = drawn;
      map.regions = drawn.regions;
      app.redraw();
    }, notLoaded('The regions'));
  }
  /** The same for the danger and the encounters, with their data. */
  function withPerils(then: () => void): void {
    if (perils) {
      then();
      return;
    }
    loading(
      'the danger',
      Promise.all([
        import('./danger.ts'),
        import('./draw-danger.ts'),
        get<import('./draw-danger.ts').Data>('danger.json'),
      ]),
    ).then(([loaded, drawn, data]) => {
      if (!perils) {
        drawn.loadDanger(data);
        levels = { drawn, data };
        perils = loaded;
        map.perils = drawn.perils;
        Object.assign(actions, loaded.dangerActions(app, setYear));
      }
      then();
      app.redraw();
    }, notLoaded('The danger'));
  }
  root.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLButtonElement>('[data-do]');
    if (el) {
      actions[el.dataset.do!]?.(el.value);
      return;
    }
    const tab = (e.target as Element).closest<HTMLElement>('[role="tab"]');
    if (!tab) return;
    const again = tab.dataset.panel === panel && root.classList.contains('is-open') && narrow();
    if (again) root.classList.remove('is-open');
    else openPanel(tab.dataset.panel!);
  });
  $('[role="tablist"]').addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const tabs = [...root.querySelectorAll<HTMLElement>('[role="tab"]')],
      next = tabs.at((tabs.findIndex((t) => t.dataset.panel === panel) + step) % tabs.length)!;
    e.preventDefault();
    openPanel(next.dataset.panel!);
    next.focus();
  });

  function remove(): void {
    const key = app.selected;
    if (!key) return;
    const why = act.keeps(atlas, key);
    if (why) {
      app.say(why);
      return;
    }
    const name = act.nameOf(atlas, key);
    atlas.commit(`Remove ${name}`, act.remove(atlas, key));
    app.say(`${name} removed. Undo brings it back.`);
  }
  /** Go to where a change was made. */
  function go(key: Key): void {
    const { list } = splitKey(key),
      l = layoutList(list),
      item = atlas.get(key) ?? atlas.base.get(key);
    if (list === 'elevation') {
      if (app.view !== 'world') app.open('world');
      groups.state.open.add('colour');
      switchColour('elevation', true, app.hidden, groups.state.many);
      openPanel('layers');
      const box = heights?.changedBox();
      if (box) map.show(box);
      return;
    }
    if (list === 'backers') {
      app.game.backer = splitKey(key).id;
      openPanel('backers');
      return;
    }
    if ((HISTORY as readonly string[]).includes(list)) {
      if (app.view !== 'world') app.open('world');
      openPanel('factions');
      stop();
      withAges(() => ages!.showHistory(app, key, setYear));
      return;
    }
    if (list === 'bandits') {
      if (app.view !== 'world') app.open('world');
      openPanel('danger');
      withPerils(() => {
        app.danger.show = 'bandits';
        perils!.pickSpot(app, splitKey(key).id);
        map.goTo(perils!.spotKey(splitKey(key).id));
      });
      return;
    }
    const view = l ? l.place : key.startsWith('notes/') ? String(item?.view ?? 'world') : 'world';
    if (app.view !== view) app.open(view);
    if (key.startsWith('zones/')) app.hidden.delete('zones');
    if (key.startsWith('circles/')) app.hidden.delete('roads');
    if (atlas.has(key) && !key.startsWith('unplaced/') && l?.part !== 'head') app.select(key, { go: true });
    else app.redraw();
  }
  function save(): void {
    const file = atlas.toFile(),
      day = new Date(),
      two = (n: number) => String(n).padStart(2, '0');
    const name = `vraki-atlas-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}-${two(day.getHours())}${two(day.getMinutes())}.json`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1) + '\n'], { type: 'application/json' }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    app.say(
      `Saved ${name}. It becomes official once ${AUTHOR} hands it over and Claude has checked it. The changes stay here too.`,
    );
  }
  $<HTMLInputElement>('#file').addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement,
      file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const read: unknown = JSON.parse(await file.text());
      checkFile(read);
      atlas.load(read, `Open ${file.name}`);
      openPanel('changes');
      app.say(
        `Opened ${file.name}: ${read.changes.length} change${read.changes.length === 1 ? '' : 's'} on top of what was here. Undo takes them off again.`,
      );
    } catch (error) {
      app.say(error instanceof SyntaxError ? 'That is not a JSON file.' : (error as Error).message);
    }
  });
  $<HTMLDialogElement>('#clear').addEventListener('close', (e) => {
    const dialog = e.target as HTMLDialogElement;
    if (dialog.returnValue === 'yes') {
      atlas.takeBack(atlas.changes().map((c) => c.key));
      app.say('Back to the official map. Undo brings the changes back until the page is closed.');
    }
    dialog.returnValue = '';
  });

  // ---- the pictures
  const viewSaid = (): void =>
    app.say(app.side ? sideWords(app.side) : `The layout of ${act.nameOfLayout(atlas, app.view)}.`);
  panels.onPick((which, id) => {
    if (which === 'background') {
      app.background = id as App['background'];
      // Nothing covers the tracking map (Deovandski, 2026-12-26). A Detailed View can still be chosen on top of it.
      if (id === 'sketch' && app.detail !== 'none') {
        app.detail = 'none';
        app.side = null;
        app.say(`The Detailed View is off, so all of ${AUTHOR}’s tracking map shows.`);
      }
    } else if (which === 'zooming') {
      app.zooming = id as App['zooming'];
      app.say(
        id === 'dynamic'
          ? 'Dynamic: zoom in on a city to see its picture, as in The Lenders of Vraki.'
          : 'Static: the pictures are there at every zoom.',
      );
    } else {
      app.detail = id;
      if (app.view === 'world')
        app.say(
          panels.missing(app) || (id === 'none' ? 'Only the pins.' : 'Zoom in on a place to see its picture up close.'),
        );
      else {
        app.side = app.pixel && !app.selected && !app.armed ? panels.firstSide(app) : null;
        viewSaid();
      }
    }
    keepLook();
    app.redraw();
  });

  // ---- everything that is typed or ticked
  const el = $('#panel');
  el.addEventListener('pointerdown', () => {
    pressing = true;
  });
  for (const over of ['pointerup', 'pointercancel'])
    addEventListener(
      over,
      () =>
        setTimeout(() => {
          pressing = false;
          flush();
        }),
      { capture: true },
    );
  el.addEventListener('focusin', (e) => {
    if ((e.target as Element).matches('input, textarea, select')) stop();
  }); // playing would redraw what is being typed
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    if (panel === 'factions') ages?.startFaction(app, $<HTMLInputElement>('#new-faction'));
    else if (panel === 'backers') game?.startBacker(app, $<HTMLInputElement>('#new-backer'));
    else panels.startAdding(app);
  });
  el.addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement;
    if (panel === 'layers' && input.type === 'range') {
      if (input.name === 'hour') withTries((tries) => tries.hour(Number(input.value)));
      else if (input.name === 'snow') {
        map.snow(Number(input.value) / 100);
        $('#o-snow').textContent = groups.snowWords(app);
      } else if (input.name === 'done') {
        groups.state.done = Number(input.value);
        $('#o-done').textContent = input.value;
        ring();
      } else heights?.slide(input);
      return;
    }
    if (panel === 'add' && input.name in panels.add && input.tagName === 'INPUT') {
      panels.add[input.name as 'name'] = input.value;
      if (input.name === 'find') {
        const at = input.selectionStart;
        draw();
        $<HTMLInputElement>('#f-find').setSelectionRange(at, at);
      }
    }
  });
  // Enter (or Tab) after a new name goes on to the next unnamed place: its own row is gone by then.
  el.addEventListener('keydown', (e) => {
    const input = e.target as HTMLInputElement;
    if (
      input.name !== 'marker-name' ||
      !input.value.trim() ||
      e.shiftKey ||
      e.isComposing ||
      (e.key !== 'Enter' && e.key !== 'Tab')
    )
      return;
    e.preventDefault();
    const all = [...el.querySelectorAll<HTMLInputElement>('[name="marker-name"]')],
      next = all[all.indexOf(input) + 1] ?? all.at(-2);
    input.blur(); // names it, and draws the list again
    if (next) document.getElementById(next.id)?.focus();
  });
  el.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement,
      { name, value } = input;
    if (panel === 'add') {
      if (name === 'inside') return shut?.sayInside(app, input.dataset.keys!.split(' '), value);
      if (name === 'marker-name') return panels.nameUnnamed(app, input);
      if (name in panels.add) panels.add[name as 'name'] = value;
      if (name === 'type') {
        panels.add.kind = '';
        app.redraw();
      }
      return;
    }
    if (panel === 'factions') return ages?.editHistory(app, input);
    if (panel === 'danger') return perils?.editDanger(app, input);
    if (panel === 'backers') return game?.editBacker(app, input);
    if (panel === 'selected') return panels.editField(app, hands, name, input);
    if (name === 'zone-name') return panels.renameZone(app, input);
    if (name === 'layer') {
      if (input.checked) app.hidden.delete(value);
      else app.hidden.add(value);
      loads[value]?.();
    } else if (heights?.choose(input)) {
      return app.redraw();
    } else if (groups.choose(app, input)) {
      loadShown();
      ring();
    } else if (name === 'side') {
      app.open(app.view, value || null);
    } else if (name === 'zoneBy') app.zoneBy = value;
    else if (name === 'show-weather') app.weather = value === 'light' ? 'light' : 'full';
    else if (name === 'show-lands') app.region.land = value;
    else if (name === 'show-creatures') app.region.creature = value;
    else if (name === 'show-shops') app.region.shop = value;
    else if (name === 'show-models') app.region.model = value;
    else if (name === 'year') {
      const y = parseInt(value, 10);
      app.year = Number.isFinite(y) ? y : null;
    }
    keepLook();
    app.redraw();
  });
  const ring = (): void => {
    const ringed = groups.ringed(app);
    map.marks({ ringed, done: ringed.slice(0, groups.state.done) });
  };
  addEventListener('popstate', openAddress);

  // ---- find a place
  const find = $<HTMLInputElement>('#find'),
    found = $('#found');
  const search = (): void => {
    const q = find.value.trim().toLowerCase();
    const hits = !q
      ? []
      : [
          ...atlas.all('places'),
          ...atlas.all('zones'),
          ...atlas.all('factions'),
          ...atlas.all('backers'),
          ...atlas.all('unplaced'),
        ]
          .map(([key, it]) => ({ key, name: String(it.name), it, at: String(it.name).toLowerCase().indexOf(q) }))
          .filter((h) => h.at >= 0)
          .sort((a, b) => a.at - b.at || a.name.localeCompare(b.name))
          .slice(0, 12);
    const circle =
      /^\d+$/.test(q) && atlas.has(`circles/${q}`)
        ? [{ key: `circles/${q}`, name: `Road circle ${q}`, it: atlas.get(`circles/${q}`)! }]
        : [];
    const kind = (h: { key: Key; it: Item }) =>
      h.key.startsWith('zones/')
        ? 'Zone'
        : h.key.startsWith('factions/')
          ? 'Faction'
          : h.key.startsWith('backers/')
            ? 'Backer in the game'
            : h.key.startsWith('unplaced/')
              ? 'Waiting for a spot'
              : h.key.startsWith('circles/')
                ? 'Road circle'
                : `${act.PLACE_KINDS[h.it.kind as 'city'] ?? 'Place'}${h.it.in ? ` in ${act.nameOf(atlas, `places/${h.it.in}`)}` : ''}`;
    found.innerHTML =
      [...circle, ...hits]
        .map(
          (h) =>
            `<li><button type="button" value="${esc(h.key)}"><b>${esc(h.name)}</b><span>${esc(kind(h))}</span></button></li>`,
        )
        .join('') || (q ? '<li class="quiet">Nothing by that name.</li>' : '');
    found.hidden = !q;
  };
  find.addEventListener('input', search);
  find.addEventListener('focus', search);
  find.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') found.querySelector('button')?.click();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      found.querySelector('button')?.focus();
    }
  });
  found.addEventListener('click', (e) => {
    const key = (e.target as Element).closest('button')?.value;
    if (!key) return;
    found.hidden = true;
    find.value = '';
    if (key.startsWith('unplaced/')) {
      openPanel('add');
      panels.placeWaiting(app, key);
    } else go(key);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!(e.target as Element).closest('.find')) found.hidden = true;
  });

  // ---- keys
  svg.addEventListener(
    'keydown',
    (e) => {
      const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key],
        step = e.shiftKey ? 10 : 1;
      if (by && !e.ctrlKey && !e.metaKey && hands.nudge(by[0] * step, by[1] * step)) e.preventDefault();
      else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (app.armed?.kind === 'shape') {
          app.armed.points.pop();
          app.redraw();
        } else if (!hands.removeCorner()) remove();
      } else if (e.key === 'Enter' && app.armed?.kind === 'shape') actions.finish('');
      else if (e.key === 'Enter' && !app.armed && app.selected && app.ways.has(app.selected))
        actions['go-in'](app.selected);
    },
    { capture: true },
  );
  addEventListener('keydown', (e) => {
    const typing = (e.target as Element).closest?.('input, textarea, select, dialog');
    if (e.key === 'Escape' && !(e.target as Element).closest?.('dialog')) {
      if (!found.hidden) {
        found.hidden = true;
        return;
      }
      if (app.armed) app.arm(null);
      else if (typing) return;
      else if (app.picking) {
        if (panel === 'factions' && !app.history.ground) app.history.faction = null;
        app.pick(null);
      } else if (app.selected || app.view === 'world') app.select(null);
      else stepOut();
    }
    if (typing || !(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === 'z') {
      e.preventDefault();
      if (e.shiftKey) atlas.redo();
      else atlas.undo();
    }
    if (key === 'y') {
      e.preventDefault();
      atlas.redo();
    }
  });

  map.onhover = (at) => {
    heights?.hover(at);
    if (!at || app.side) {
      where.textContent = '';
      return;
    }
    const units = app.view !== 'world' && atlas.frame(app.view)?.space === 'local' ? ' m' : '';
    const high = app.view === 'world' && !app.hidden.has('elevation') ? heights?.words(at) : '';
    where.textContent = `x ${Math.round(at[0])}${units}, y ${Math.round(at[1])}${units}${high && `: ${high}`}`;
  };
  // What is at a spot, in the line under the map. A creature that is pressed there shows where it lives.
  map.onpress = (key, at) =>
    withTries((tries) =>
      said.replaceChildren(
        ...(app.hidden.has('elevation') || !heights ? [] : [`${heights.words(at)}. `]),
        tries.at(key, at, areas, levels, (it) => {
          app.region.creature = splitKey(it as Key).id;
          app.hidden.delete('creatures');
          app.redraw();
        }),
      ),
    );
  // Some layers only show up close, and the panel says so.
  let far = '';
  map.onstep = () => {
    groups.state.close = Number(svg.dataset.close);
    if (far === (far = groups.farLayers(app)) || panel !== 'layers') return;
    app.redraw();
  };
  // The Models page leads here with ?model= in the address, which draw-models.ts reads.
  if (location.search.includes('model=')) app.hidden.delete('models');
  loadShown();
  import('./shut.ts').then(
    (loaded) => {
      shut = loaded;
      app.redraw();
    },
    () => {
      /* the map works without that list */
    },
  );
  if (narrow()) root.classList.remove('is-open');
  root.classList.add('is-ready');
  if (atlas.frame(decodeURIComponent(location.hash.slice(1)).split('/')[0])) openAddress();
  else draw();
  app.say(
    trouble ||
      (atlas.changes().length
        ? 'The changes from last time are here.'
        : app.detail === 'none'
          ? 'Press something to select it. Drag it to move it.'
          : 'Press a place to go in. Hold it to select it, then drag it to move it.'),
  );
}
