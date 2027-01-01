// The map on the page: draws the items, and says what is pressed. What changes the map is in hands.ts, and only the editor
// has that: the map other websites show (src/shared-map/) is this same one without it.
import { PanZoom, type Box } from '../../components/reusable/pan-zoom.ts';
import { loading, loadingPicture } from '../../components/reusable/loading.ts';
import { placeSpot, spotOf } from '../../atlas/actions.ts';
import { isDistrict } from '../../atlas/districts.ts';
import { MOVING } from '../../atlas/layers.ts';
import type { Key, Point } from '../../atlas/model.ts';
import { seasonFile, townOf } from '../../atlas/towns.ts';
import type { App } from './app.ts';
import * as draw from './draw.ts';
import type { Hands } from './hands.ts';
import { lampsOf } from './grounds.ts';
import { sceneOf } from './scene.ts';

const NEVER = 1e-9;
/** What draw-regions.ts draws, from the ground up. */
const REGIONS = ['water', 'economy', 'lands', 'creatures', 'measures'];

export class MapView {
  readonly app: App;
  /** What is pressed and read: the shapes, the pins and their names. */
  readonly svg: SVGSVGElement;
  /** The pictures. What moves, the weather and the night lie between the two, so that a name can be read in the dark. */
  private ground = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private stage: PanZoom;
  readonly groups: Record<string, SVGGElement> = {};
  private shown = '';
  private tiles = new Set<string>();
  /** Draws the factions, once main.ts has loaded that part. */
  ages: Pick<typeof import('./draw-factions.ts'), 'factions' | 'flags'> | null = null;
  /** Draws the danger and the encounters, once main.ts has loaded that part. */
  perils: ((app: App) => string) | null = null;
  /** Draws the waters, the lands, the economic regions and where a creature lives, once that part is loaded. */
  regions: ((app: App) => Record<string, string>) | null = null;
  /** Draws the shops and markets, once that part is loaded. */
  shops: ((app: App) => string) | null = null;
  /** Draws where the 3D models stand, once that part is loaded, and what a press on one does. */
  models: { draw: () => string; press: (id: string) => void } | null = null;
  /** The heights and depths, and the brushes that change them, once that part is loaded. */
  heights: { draw: () => void; look: () => void } | null = null;
  /** Draws the ways of the Winga mail, once that part is loaded (try-out.ts). */
  mail: (() => string) | null = null;
  /** The road circles with a ring, and the ones that are done. */
  private marked = { ringed: new Set<string>(), done: new Set<string>() };
  private painting = 0;
  /** The Detailed View's pictures on the world map, once that part is loaded. */
  private towns: import('./details.ts').DetailLayer | null = null;
  /** Everything that moves, once that part is loaded. */
  private life: import('./life.ts').LifeLayer | null = null;
  private lampsAt: typeof import('./life.ts').lampsAt | null = null;
  /** The two ways to show the weather, once each was asked for, and which of them is on. */
  private weathers: { full?: import('./sky.ts').Weathers; light?: import('./light-weather.ts').LightWeather } = {};
  private raining: App['weather'] | null = null;
  private clearUp: (() => void) | null = null;
  /** Where the reader was on the world map before going into a place, to come back to. */
  private left: { at: Point; k: number } | null = null;
  private landing = false;
  /** What drags, reshapes and places things (hands.ts). Without it the map is only to look at. */
  hands: Hands | null = null;
  /** Day and night, and the two widgets: what they are, and how each is taken away again. */
  private daylight: { painter: import('./daylight.ts').Daylight; stop: (() => void) | null } | null = null;
  private widgets: { painter: import('./widgets.ts').Widgets; stop: (() => void) | null } | null = null;
  /** Puts the picture of the open place in its season, once there is one (pixel-art.ts). */
  private wearSeason: (() => void) | null = null;
  private seasons: { painter: import('./seasons.ts').Seasons; stop: (() => void) | null } | null = null;
  /** Set by main.ts: told where the pointer is. */
  onhover: (at: Point | null) => void = () => {};
  /** Told what was pressed on the world map, on nothing too, after it was selected. */
  onpress: (key: Key | null, at: Point) => void = () => {};
  /** Told when the map has come closer, or gone farther away, by a step of its labels (map.css). */
  onstep: () => void = () => {};
  /** Told when the map has moved or zoomed (src/shared-map/draw-trip.ts). */
  onmove: () => void = () => {};

  constructor(svg: SVGSVGElement, app: App) {
    this.svg = svg;
    this.app = app;
    svg.innerHTML = '<g></g>';
    this.ground.innerHTML = '<g></g>';
    this.ground.setAttribute('class', 'atlas__ground');
    this.ground.setAttribute('aria-hidden', 'true');
    svg.before(this.ground);
    for (const id of [
      'art',
      'details',
      'names',
      'banners',
      'zones',
      ...REGIONS,
      'factions',
      'danger',
      'districts',
      'layout',
      'small-roads',
      'roads',
      'mail-ways',
      'trip',
      'landmarks',
      'shops',
      'models',
      'unnamed',
      'villages',
      'pois',
      'cities',
      'signs',
      'flags',
      'notes',
      'handles',
      'draft',
    ]) {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', `layer layer--${id}`);
      (['art', 'details', 'banners'].includes(id) ? this.ground : svg).firstElementChild!.append(g);
      this.groups[id] = g;
    }
    this.stage = new PanZoom(svg, {
      bounds: [0, 0, 4000, 2000],
      maxZoom: 120,
      tap: (at, target) => this.tap(at, target),
      grab: (at, target) => this.hands?.grab(at, target),
      hold: (at) => this.hands?.hold(at) ?? false,
      hover: (at) => this.onhover(at),
      onview: () => this.zoomed(),
      closest: (part) => this.dynamic()?.closest(part) ?? null,
      step: (closer) => this.step(closer),
      wheel: app.guest?.wheel,
    });
  }

  // ---- drawing
  draw(): void {
    const { app, groups } = this,
      look = {
        selected: app.selected,
        year: app.year,
        zoneBy: app.zoneBy,
        districts: !app.hidden.has('districts'),
        ways: app.detail === 'none' ? undefined : app.ways,
      },
      world = app.view === 'world';
    const viewKey = `${app.view}${app.side ? ` ${app.side}` : ''}|${app.background}|${app.view === 'world' ? '' : app.detail}|${JSON.stringify(app.atlas.frame(app.view)?.bounds ?? '')}`;
    if (viewKey !== this.shown) this.drawArt(viewKey);
    this.paint();
    const on = (id: string, markup: () => string) => {
      groups[id].innerHTML = app.hidden.has(id) ? '' : markup();
    };
    // Drawn once, so that it doesn't load again with every press.
    if (world && !app.hidden.has('banners'))
      groups.banners.innerHTML ||= draw.picture(app, 'pictures/world-map-banners.webp', app.world.size);
    else groups.banners.innerHTML = '';
    this.svg.classList.toggle('all-numbers', !app.hidden.has('numbers'));
    on('zones', () => (world ? draw.zones(app.atlas, look) : ''));
    const areas = world ? this.regions?.(app) : undefined;
    for (const id of REGIONS) on(id, () => areas?.[id] ?? '');
    on('factions', () => (world ? (this.ages?.factions(app) ?? '') : ''));
    on('danger', () => (world ? (this.perils?.(app) ?? '') : ''));
    on('districts', () => (world ? draw.districts(app.atlas) : ''));
    groups.flags.innerHTML = world && !app.hidden.has('factions') ? (this.ages?.flags(app) ?? '') : '';
    on('roads', () => (this.onWorldMap() ? draw.roads(app.atlas, app.world, app.travel, look, app.view) : ''));
    on('mail-ways', () => (world ? (this.mail?.() ?? '') : ''));
    on('shops', () => (world ? (this.shops?.(app) ?? '') : ''));
    on('models', () => this.models?.draw() ?? '');
    this.heights?.draw();
    on('small-roads', () => (this.onWorldMap() ? draw.smallRoads(app.atlas, app.world) : ''));
    const spots = world ? draw.places(app.atlas, look, app.second) : {};
    for (const id of ['cities', 'villages', 'pois', 'landmarks', 'unnamed']) on(id, () => spots[id] ?? '');
    groups.layout.innerHTML = world || app.side ? '' : draw.layout(app.atlas, app.view, look, app.second);
    on('notes', () => (app.side ? '' : draw.notes(app.atlas, app.view, look)));
    this.svg.classList.toggle('in-layout', !world);
    this.svg.classList.toggle('is-armed', !!app.armed);
    this.svg.classList.toggle('has-factions', !app.hidden.has('factions'));
    this.svg.classList.toggle('has-danger', !app.hidden.has('danger'));
    this.svg.classList.toggle('is-picking', app.picking);
    for (const layer of [this.groups.factions, this.groups.danger]) {
      const ground = layer.querySelector('path.is-chosen, circle.is-chosen'),
        above = layer.querySelector('.peril');
      if (ground) layer.insertBefore(ground, above);
    }
    // The chosen thing is drawn last, on top of its neighbours.
    const chosen = this.svg.querySelector('.is-selected[data-key]');
    // A district only goes over the other districts: the places on it stay on top.
    const districts = chosen?.classList.contains('part--district') && this.svg.querySelectorAll('.part--district');
    if (districts) districts[districts.length - 1].after(chosen!);
    else chosen?.parentElement?.append(chosen);
    this.hands?.draw();
    this.mark();
    this.drawLife();
  }
  /** Marks road circles: the ones of a route with a ring, and the ones that are done. */
  marks({ ringed, done }: { ringed?: Iterable<number | string>; done?: Iterable<number | string> }): void {
    if (ringed) this.marked.ringed = new Set([...ringed].map(String));
    if (done) this.marked.done = new Set([...done].map(String));
    this.mark();
  }
  /** On the circles of the roads, and on the same ones in the colours of the danger. */
  private mark(): void {
    for (const el of this.svg.querySelectorAll<SVGElement>('.pin--circle, .peril')) {
      const id = (el.dataset.key ?? el.dataset.ground ?? '').slice('circles/'.length);
      el.classList.toggle('is-ringed', this.marked.ringed.has(id));
      el.classList.toggle('is-done', this.marked.done.has(id));
    }
  }
  /** The pixel picture under a layout, drawn again a moment after the layout changes. */
  private paint(): void {
    const { app } = this,
      id = app.view,
      old = this.groups.art.querySelector('.pixel-art');
    clearTimeout(this.painting);
    this.svg.classList.toggle('on-pixel-art', id !== 'world' && app.pixel);
    this.drawTowns();
    if (id === 'world' || !app.pixel) {
      old?.remove();
      this.groups.names.innerHTML = '';
      return;
    }
    this.painting = window.setTimeout(
      async () => {
        const { showPixelArt, wearSeason } = await loading('this place', import('./pixel-art.ts'));
        this.wearSeason = () => void wearSeason(this.wearing());
        await showPixelArt(app, id, this.groups.art, this.groups.names, () => this.wearing());
        this.life?.look();
      },
      old ? 600 : 0,
    );
  }
  /** Flingas, Wingas, traders and the people in the towns: they come after the map itself. */
  private drawLife(): void {
    if (this.life) {
      this.life.draw();
      this.drawWeather();
      this.drawDay();
      this.drawSeasons();
      return;
    }
    if (this.app.guest && MOVING.every((id) => this.app.hidden.has(id))) return; // nothing there needs it
    loading('what moves', import('./life.ts')).then(
      ({ LifeLayer, lampsAt }) => {
        if (this.life) return;
        this.lampsAt = lampsAt;
        this.life = new LifeLayer(
          this.app,
          this.ground,
          () => this.seen(),
          () => this.lying(),
        );
        this.life.draw();
        this.drawWeather();
        this.drawDay();
        this.drawSeasons();
      },
      () => {
        /* the map works without them */
      },
    );
  }
  /** The weather, painted with what moves: clouds and rain over everything, or the light way. */
  private drawWeather(): void {
    const { app, life, weathers } = this,
      way = app.hidden.has('weather') ? null : app.weather;
    if (this.raining !== way) {
      this.clearUp?.();
      this.clearUp = null;
      if (this.raining) weathers[this.raining]?.hide();
      this.raining = way;
    }
    if (!way || this.clearUp || !life) return;
    const painter = weathers[way];
    if (painter) {
      this.clearUp = life.add(painter);
      return;
    }
    const box = this.svg.parentElement!.querySelector<HTMLElement>('.atlas__clock')!,
      come =
        way === 'full'
          ? import('./sky.ts').then(({ Weathers }) => (weathers.full ??= new Weathers(app, box)))
          : import('./light-weather.ts').then(
              ({ LightWeather }) =>
                (weathers.light ??= new LightWeather(app, box, this.groups.signs, () => this.lying())),
            );
    loading<unknown>('the weather', come).then(
      () => this.drawWeather(),
      () => {
        /* the map works without it */
      },
    );
  }
  /** Day and night over whatever lies under the sky, the Time Keeper at the foot, and the meter over the Moody Castle. */
  private drawDay(): void {
    const { app } = this,
      life = this.life!,
      on = (...ids: string[]) => ids.some((id) => !app.hidden.has(id));
    const shift = (its: { painter: import('./life.ts').Painter; stop: (() => void) | null }, show: boolean) => {
      if (show) its.stop ??= life.add(its.painter);
      else {
        its.stop?.();
        its.stop = null;
      }
    };
    const missing = () => {
      /* the map works without them */
    };
    if (this.daylight) shift(this.daylight, on('daylight'));
    else if (on('daylight'))
      loading('day and night', import('./daylight.ts')).then(({ Daylight }) => {
        this.daylight ??= { painter: new Daylight(app, (seen) => this.lamps(seen)), stop: null };
        shift(this.daylight, on('daylight'));
      }, missing);
    if (this.widgets) {
      const { painter } = this.widgets;
      shift(this.widgets, on('bahyum-meter', 'time-keeper'));
      painter.draw(on('bahyum-meter', 'time-keeper'));
      life.look();
    } else if (on('bahyum-meter', 'time-keeper'))
      loading('the Time Keeper', import('./widgets.ts')).then(({ Widgets }) => {
        if (this.widgets) return;
        const painter = new Widgets(app, this.svg.parentElement!.querySelector('.atlas__foot')!, () => this.lying());
        painter.onready = () => life.look();
        this.widgets = { painter, stop: null };
        this.drawDay();
      }, missing);
  }
  /** The world map in the season of the date, where the map as it was painted would be. */
  private drawSeasons(): void {
    const { app } = this,
      life = this.life!,
      on = !app.hidden.has('seasons');
    if (!this.seasons) {
      if (!on || (app.background !== 'plain' && app.view === 'world')) return;
      loading('the seasons', import('./seasons.ts')).then(
        ({ Seasons }) => {
          if (this.seasons) return;
          const painter = new Seasons(app, this.ground);
          painter.onready = () => life.look();
          painter.onwear = () => {
            this.towns?.look();
            this.wearSeason?.();
          };
          this.seasons = { painter, stop: null };
          this.drawSeasons();
        },
        () => {
          /* the map works without them */
        },
      );
      return;
    }
    // Inside a place without the map around it nothing is painted, so nobody else would take it away.
    if (!this.ground.querySelector('.the-map')) this.seasons.painter.leave();
    if (on) this.seasons.stop ??= life.add(this.seasons.painter);
    else if (this.seasons.stop) {
      this.seasons.stop();
      this.seasons.stop = null;
      this.seasons.painter.hide();
    }
  }
  /** How the place that is open looks today: in the season of its spot on the world map. */
  private wearing(): import('../../atlas/seasons.ts').Dress | null {
    const { spot } = sceneOf(this.app);
    return (spot && this.seasons?.painter.wears(spot)) ?? null;
  }
  /** What shines at night on the screen: the lamps of the towns that are close, or those of a second view. */
  private lamps(seen: import('./details.ts').Seen): import('./daylight.ts').Lamp[] {
    const { side } = this.app;
    if (!side) return this.life!.lamps(seen);
    return this.lampsAt?.(lampsOf.get(side) ?? [], [-seen.x0 * seen.k, -seen.y0 * seen.k], seen.k, this.svg) ?? [];
  }
  /** The part of the map on the screen. */
  seen(): import('./details.ts').Seen {
    const { width, height } = this.svg.getBoundingClientRect(),
      [x0, y0] = this.stage.toDrawing([0, 0]),
      [x1, y1] = this.stage.toDrawing([width, height]);
    return { x0, y0, x1, y1, k: this.stage.view.k };
  }
  /** Where the towns' pictures are that people can walk in. */
  private lying(): import('./life.ts').Lying[] {
    const { app } = this,
      { view, detail } = app;
    if (detail === 'none' || app.side) return [];
    if (view === 'world') return this.towns?.here() ?? [];
    const at = app.details[detail]?.[view];
    if (!at) return [];
    const size: Point = [at.size[0] / at.scale, at.size[1] / at.scale];
    return [{ id: view, at: [at.from[0] + size[0] / 2, at.from[1] + size[1] / 2], size }];
  }
  private drawTowns(): void {
    const { app } = this;
    if (app.view !== 'world' || app.detail === 'none') {
      this.towns?.clear();
      return;
    }
    if (this.towns) {
      this.towns.draw();
      this.stage.settle();
      return;
    }
    loading('the towns', import('./details.ts')).then(
      ({ DetailLayer }) => {
        this.towns ??= new DetailLayer(app, this.groups.details, () => this.seen());
        this.towns.wearing = (at) => this.seasons?.painter.wears(at) ?? null;
        this.drawTowns();
      },
      () => app.say('The pictures of the cities could not be loaded. Check your connection and reload the page.'),
    );
  }
  /** Is this view measured on the world map? */
  onWorldMap(): boolean {
    return this.app.view === 'world' || (!this.app.side && this.app.atlas.frame(this.app.view)?.space === 'world');
  }

  private drawArt(viewKey: string): void {
    const { app } = this,
      sameView = this.shown.split('|')[0] === viewKey.split('|')[0],
      frame = app.view === 'world' ? undefined : app.atlas.frame(app.view);
    const art = this.groups.art,
      was = this.shown.split(/[ |]/)[0];
    if (was === 'world' && app.view !== 'world' && !this.landing) this.left = this.stage.goal;
    this.landing = false;
    this.shown = viewKey;
    this.tiles.clear();
    art.innerHTML = '';
    this.groups.names.innerHTML = '';
    let bounds: Box = [0, 0, app.world.size[0], app.world.size[1]],
      home: Box | undefined = frame?.bounds;
    if (app.side) {
      // a second view is measured in its own pixels
      const [w, h] = app.second.sides.find((s) => s.id === app.side)?.size ?? [640, 400];
      bounds = [-w / 4, -h / 4, w * 1.25, h * 1.25];
      home = [0, 0, w, h];
      art.innerHTML = `<rect class="blank" x="${-w / 4}" y="${-h / 4}" width="${w * 1.5}" height="${h * 1.5}"/>`;
    } else if (this.onWorldMap()) {
      if (app.background !== 'none') {
        const { file } = app.official.pictures[app.world.pictures.plain];
        loadingPicture('the map', `${app.base}/data/${file}`);
        art.innerHTML = draw.picture(app, file, app.world.size, 'the-map');
      }
    } else if (frame?.space === 'picture' && frame.picture) {
      // measured on the city map it was traced from, which isn't shown
      const size = frame.picture.size ?? [2400, 1266];
      bounds = [0, 0, size[0], size[1]];
      art.innerHTML = blank(bounds);
    } else if (frame) {
      const [x0, y0, x1, y1] = frame.bounds ?? [-300, -300, 300, 300],
        pad = Math.max(x1 - x0, y1 - y0);
      bounds = [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
      home = [x0, y0, x1, y1];
      art.innerHTML = blank(bounds);
    }
    // A layout under any other kind of picture shows that one, where there is one. A pixel picture is drawn from the
    // layout as it is now, which takes a moment: until then its last one is there.
    const own = app.view !== 'world' && !app.side ? app.details[app.detail]?.[app.view] : undefined,
      today = own?.year ? this.wearing() : null,
      season = today ? (today.part < 0.5 ? today.from : today.to) : 'summer';
    if (own) {
      const href = `${app.base}/data/${seasonFile(own.file, season)}.webp`;
      loadingPicture('this place', href);
      art.insertAdjacentHTML(
        'beforeend',
        `<image href="${draw.esc(href)}" x="${own.from[0]}" y="${own.from[1]}" width="${own.size[0] / own.scale}" height="${own.size[1] / own.scale}"/>`,
      );
    }
    // A door can stand at the very edge of a layout: it stays in sight.
    if (home && !app.side)
      for (const { view, at } of app.second.doors)
        if (view === app.view && at)
          home = [
            Math.min(home[0], at[0] - 12),
            Math.min(home[1], at[1] - 12),
            Math.max(home[2], at[0] + 12),
            Math.max(home[3], at[1] + 12),
          ];
    this.stage.setBounds(bounds, home);
    if (sameView) this.zoomed();
    else if (app.view === 'world' && this.left) this.stage.jump(this.left);
    else if (app.view === 'world' && was && placeSpot(app.atlas, was)) {
      const [x, y] = placeSpot(app.atlas, was)!;
      this.stage.show([x - 200, y - 200, x + 200, y + 200]);
    }
    // The whole world is a thin strip on a phone held upright, so it starts closer, on Forway and Sanbi.
    else if (app.view === 'world' && this.svg.clientHeight > this.svg.clientWidth)
      this.stage.show([1300, 500, 2700, 1500], 0);
    else this.stage.fit();
  }

  private zoomed(): void {
    const { x, y, k } = this.stage.view;
    this.ground.firstElementChild!.setAttribute('transform', `translate(${x} ${y}) scale(${k})`);
    this.ground.style.setProperty('--inv', String(1 / k));
    // How close we are, for the labels (map.css): 0 the whole map … 4 one street.
    const step = this.app.view !== 'world' ? 4 : k < 0.45 ? 0 : k < 0.9 ? 1 : k < 2 ? 2 : k < 4.5 ? 3 : 4;
    const changed = this.svg.dataset.close !== String(step);
    this.svg.dataset.close = String(step);
    if (changed) this.onstep();
    if (this.app.background === 'sketch' && this.onWorldMap()) this.drawTiles();
    if (this.app.view === 'world' && this.app.detail !== 'none') this.towns?.look();
    this.life?.look();
    this.heights?.look();
    this.hands?.drawHandles();
    this.onmove();
  }
  /** The author's tracking map comes in tiles; only the ones on the screen are opened. */
  private drawTiles(): void {
    const { sketch } = this.app.official,
      scale = this.app.world.size[0] / sketch.size[0],
      side = sketch.tile * scale;
    const { width, height } = this.svg.getBoundingClientRect();
    const [x0, y0] = this.stage.toDrawing([0, 0]),
      [x1, y1] = this.stage.toDrawing([width, height]);
    for (let y = 0; y * sketch.tile < sketch.size[1]; y++)
      for (let x = 0; x * sketch.tile < sketch.size[0]; x++) {
        const id = `${x}-${y}`;
        if (this.tiles.has(id) || x * side > x1 || (x + 1) * side < x0 || y * side > y1 || (y + 1) * side < y0)
          continue;
        this.tiles.add(id);
        loadingPicture('the tracking map', `${this.app.base}/data/sketch/${id}.webp`);
        this.groups.art.insertAdjacentHTML(
          'beforeend',
          `<image href="${draw.esc(`${this.app.base}/data/sketch/${id}.webp`)}" x="${x * side}" y="${y * side}" width="${side}" height="${side}"/>`,
        );
      }
  }

  // ---- moving around
  /** The moment that the map shows (src/atlas/clock.ts), once what moves is loaded. */
  get day(): number | undefined {
    return this.life?.day;
  }
  /** Stops the clock, so that a moment that was asked for stays. */
  pause(): void {
    this.life?.pause();
  }
  /** Shows another day. */
  goToDay(day: number): void {
    if (this.app.guest) this.app.guest.day = day;
    if (!this.life) return;
    this.life.day = day;
    this.life.look();
  }
  /** How much snow lies, 0 to 1, or null for what the weather brings. */
  snow(much: number | null): void {
    this.app.snow = much;
    this.life?.look();
  }
  /** Shows a part of the map. */
  show(box: Box): void {
    this.stage.show(box);
  }
  fit(): void {
    this.stage.fit();
  }
  zoom(closer: boolean): void {
    if (!this.step(closer)) this.stage.zoomBy(closer ? 1.6 : 1 / 1.6);
  }
  /** The Detailed View's pictures, while they follow the zoom as in the game. */
  private dynamic(): import('./details.ts').DetailLayer | null {
    const { view, detail, zooming } = this.app;
    return view === 'world' && detail !== 'none' && zooming === 'dynamic' ? this.towns : null;
  }
  /** One step of the game's zoom: into a town, when one is near. False when the zoom isn't the game's. */
  private step(closer: boolean): boolean {
    const towns = this.dynamic();
    if (!towns) return false;
    const { width, height } = this.svg.getBoundingClientRect(),
      to = towns.step(this.stage.goal, closer, width, height);
    this.stage.glide(to.at, to.k);
    return true;
  }
  /** Come closer to a place on the world map, as the games do, and then go in. Somebody who presses the map on the way stays on it. */
  comeTo(place: string, then: () => void): void {
    const { app } = this,
      frame = app.atlas.frame(place),
      picture = app.details[app.detail]?.[place],
      town = picture && townOf(app.atlas, place, picture),
      spot = placeSpot(app.atlas, place),
      { width, height } = this.svg.getBoundingClientRect();
    let [x0, y0, x1, y1]: Box = spot ? [spot[0] - 20, spot[1] - 20, spot[0] + 20, spot[1] + 20] : [0, 0, 0, 0];
    if (frame?.space === 'world' && frame.bounds) [x0, y0, x1, y1] = frame.bounds;
    else if (town)
      [x0, y0, x1, y1] = [
        town.at[0] - town.size[0] / 2,
        town.at[1] - town.size[1] / 2,
        town.at[0] + town.size[0] / 2,
        town.at[1] + town.size[1] / 2,
      ];
    if (x1 === x0) return then();
    const left = this.stage.goal;
    this.stage.glide([(x0 + x1) / 2, (y0 + y1) / 2], Math.min(width / (x1 - x0), height / (y1 - y0)) * 0.92, () => {
      if (app.view !== 'world' || app.armed) return;
      this.left = left;
      this.landing = true;
      then();
    });
  }
  /** Bring an item into view, close enough to see it. */
  goTo(key: Key): void {
    const { app } = this,
      item = app.atlas.get(key);
    if (!item) return;
    if (this.shown.split(/[ |]/)[0] !== app.view) this.draw(); // its map has only just been opened
    const shape = draw.ringsOf(key, item),
      points = shape ? shape.rings.flat() : [spotOf(item)].filter((p): p is Point => !!p);
    if (!points.length) return;
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    let box: Box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    if (box[2] - box[0] < NEVER) {
      const home = app.view === 'world' ? null : app.atlas.frame(app.view)?.bounds;
      const r = home ? (home[2] - home[0]) / 6 : item.kind === 'landmark' ? 45 : 160;
      box = [box[0] - r, box[1] - r, box[2] + r, box[3] + r];
    }
    this.stage.show(box);
  }
  /** How far a finger reaches, in the map's own measure. */
  reach(): number {
    return 22 / this.stage.view.k;
  }
  /** How close the map is: pixels of the screen for one of its own units. */
  get close(): number {
    return this.stage.view.k;
  }
  middle(): Point {
    const { width, height } = this.svg.getBoundingClientRect();
    return this.stage.toDrawing([width / 2, height / 2]);
  }

  // ---- presses
  /** What the map lies in: the page, or a shadow root on another website. */
  private get page(): Document | ShadowRoot {
    return this.svg.getRootNode() as Document | ShadowRoot;
  }
  /** What a spot on the screen is part of, when that is on this map: a page can have two of them. */
  private mine(el: Element, what: string): SVGGElement | null {
    const it = el.closest<SVGGElement>(what);
    return it && this.svg.contains(it) ? it : null;
  }
  /** What is under a spot, best first: pins crowd each other, so the nearest one counts, not the one drawn last. */
  under(at: Point): Key[] {
    const box = this.svg.getBoundingClientRect(),
      { x, y, k } = this.stage.view;
    const keys = this.page
      .elementsFromPoint(box.left + at[0] * k + x, box.top + at[1] * k + y)
      .map((el) => this.mine(el, '[data-key]')?.dataset.key)
      .filter((key): key is Key => !!key);
    const far = (key: Key): number => {
      const spot = spotOf(this.app.atlas.get(key)!);
      return spot && !this.isGround(key) ? Math.hypot(spot[0] - at[0], spot[1] - at[1]) * k : 1000;
    };
    return [...new Set(keys)].sort((a, b) => far(a) - far(b));
  }
  /** A zone or a district covers the ground: only its border moves, and anything on it comes first. */
  isGround(key: Key): boolean {
    return key.startsWith('zones/') || isDistrict(key, this.app.atlas.get(key));
  }
  private tap(at: Point, target: Element): void {
    const { app } = this;
    if (app.asked && app.view === 'world') {
      app.asked(this.under(at)[0] ?? null, at);
      return;
    }
    if (this.hands?.tap(at, target)) return;
    if (app.picking) {
      app.pick(target.closest<SVGElement>('[data-ground]')?.dataset.ground ?? null);
      return;
    }
    const model = this.mine(target, '[data-model]')?.dataset.model;
    if (model) return this.models?.press(model);
    const { left, top } = this.svg.getBoundingClientRect(),
      { x, y, k } = this.stage.view; // a door is under the layout's own drawing
    const door = this.page
      .elementsFromPoint(left + at[0] * k + x, top + at[1] * k + y)
      .map((el) => this.mine(el, '[data-door]'))
      .find(Boolean);
    const key = this.under(at)[0] ?? null;
    if (door && !(key && this.nearer(key, door, at))) {
      if (app.view === 'world') app.goIn({ view: door.dataset.door! });
      else app.enter(door.dataset.door!);
      return;
    }
    const way = key && app.ways.get(key);
    if (way && !this.hands?.kept) {
      app.goIn(way);
      return;
    }
    // Whatever moves there says what it is, when no pin is under it.
    if ((!key || this.isGround(key)) && this.life?.press([at[0] * k + x, at[1] * k + y])) return;
    if (app.guest) app.guest.press(key, at);
    else app.select(key);
    if (app.view === 'world') this.onpress(key, at);
    this.svg.focus({ preventScroll: true });
  }

  /** Is this pin nearer to where the map was pressed than the door is? A lighthouse stands close to its village. */
  private nearer(key: Key, door: Element, at: Point): boolean {
    const spot = key.startsWith('zones/') ? null : spotOf(this.app.atlas.get(key)!),
      [x, y] = (door.getAttribute('transform')!.match(/-?[\d.]+/g) ?? []).map(Number);
    return !!spot && Math.hypot(spot[0] - at[0], spot[1] - at[1]) < Math.hypot(x - at[0], y - at[1]);
  }
}

/** Plain ground with squares, for a layout with no picture under it. */
const blank = (b: Box): string =>
  `<rect class="blank" x="${b[0]}" y="${b[1]}" width="${b[2] - b[0]}" height="${b[3] - b[1]}"/><path class="grid" d="${grid(b)}"/>`;
function grid([x0, y0, x1, y1]: Box): string {
  const step = 10 ** Math.floor(Math.log10((x1 - x0) / 3)) / 2 || 50;
  let d = '';
  for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) d += `M${x} ${y0}V${y1}`;
  for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) d += `M${x0} ${y}H${x1}`;
  return d;
}
