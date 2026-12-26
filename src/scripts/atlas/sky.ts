// Clouds, rain, storms, fog and snow over the map and over a town, painted with everything that moves (life.ts).
// Deovandski, 2026-12-26: "adding weather effects like cloud layers or rain. Bringing over some of the system sinoo already did".
// The rain, the snow and the flash follow Sinoi the Fisherman's weather_overlay.gd. Which weather it is comes from the
// date (src/atlas/weather.ts), so it is the weather of every game on that day.
import rules from '../../../weather/weather.json';
import { covers } from '../../atlas/actions.ts';
import { keyOf, type Point } from '../../atlas/model.ts';
import { CELL, PAST, STEP, Sky, lookOf, weatherWords, type Moment } from '../../atlas/sky.ts';
import { makeWeather, type Climate, type Kind, type Weather, type WeatherData } from '../../atlas/weather.ts';
import type { App } from './app.ts';
import type { Seen } from './details.ts';
import type { Painter } from './life.ts';

const data = rules as unknown as WeatherData,
  W = makeWeather(data);
/** What it needs from the page around it, as LifeHost does (life.ts). */
export type SkyHost = Pick<App, 'atlas' | 'world' | 'view' | 'selected' | 'details' | 'detail'>;
/** The clouds are drawn this much smaller than the screen, so they are made of pixels like the towns under them. */
const COARSE = 3;
const clamp = (n: number, a = 0, b = 1): number => Math.min(b, Math.max(a, n));

/** Puffs of cloud on a square that repeats: how much is taken out of a flat layer of cloud. */
function puffs(): HTMLCanvasElement {
  const side = 128,
    tile = document.createElement('canvas');
  tile.width = side;
  tile.height = side;
  const pen = tile.getContext('2d')!,
    image = pen.createImageData(side, side);
  const dice = (x: number, y: number, n: number): number => {
    let h = Math.imul((x % n) + 1, 374761393) ^ Math.imul((y % n) + 1, 668265263) ^ Math.imul(n, 2147483647);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const smooth = (f: number): number => f * f * (3 - 2 * f);
  const layer = (x: number, y: number, n: number): number => {
    const u = (x / side) * n,
      v = (y / side) * n,
      i = Math.floor(u),
      j = Math.floor(v),
      a = smooth(u - i),
      b = smooth(v - j);
    return (
      (dice(i, j, n) * (1 - a) + dice(i + 1, j, n) * a) * (1 - b) +
      (dice(i, j + 1, n) * (1 - a) + dice(i + 1, j + 1, n) * a) * b
    );
  };
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const thin = 0.5 * layer(x, y, 5) + 0.3 * layer(x, y, 11) + 0.2 * layer(x, y, 23);
      image.data[(y * side + x) * 4 + 3] = 255 * 0.92 * smooth(clamp((thin - 0.3) / 0.4));
    }
  pen.putImageData(image, 0, 0);
  return tile;
}

export class Weathers implements Painter {
  readonly place = 'over';
  private app: SkyHost;
  private sky: Sky;
  private moments: [Moment, Moment, Moment] | null = null;
  private pictures = new Map<Moment, HTMLCanvasElement>();
  private clouds = document.createElement('canvas');
  private tile = puffs();
  private words: HTMLElement;
  private day = NaN;
  private time = 0;
  /** Seconds the rain has fallen, and what is left of the last flash. They stand still while the map does. */
  private seconds = 0;
  private flash = { left: 0, at: [0, 0] as Point };
  /** Over a town: how much there is of each weather, easing from the last one to the next. */
  private over = { town: '', parts: new Map<Kind, number>() };

  constructor(app: SkyHost, box: HTMLElement) {
    this.app = app;
    this.sky = new Sky(W, app.world.size, (at) => W.climate(W.zoneClimate[this.zone(at)] ?? 'coast'));
    this.words = document.createElement('output');
    this.words.className = 'clock__weather';
    box.append(this.words);
  }
  /** The painter was taken away: nothing says the weather any more. */
  hide(): void {
    this.words.hidden = true;
  }

  private zone(at: Point): string {
    return String(this.app.atlas.all('zones').find(([, z]) => covers(z.shapes as Point[][], at))?.[1].id ?? '');
  }
  /** The weather of a place of the map, and whether its fog never lifts, or nothing for one that isn't on it. */
  private of(id: string, day: number): { weather: Weather; always: boolean } | null {
    const p = this.app.atlas.get(keyOf('places', id)),
      x = Number(p?.x),
      y = Number(p?.y);
    if (!p || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    const zone = this.zone([x, y]),
      climate: Climate = data.places[id] || W.zoneClimate[zone] ? W.place(id, zone) : W.climate('coast'),
      whole = Math.floor(day);
    return { weather: W.at(whole, Math.floor((day - whole) * 16), x, y, climate), always: !!climate.always_fog };
  }

  paint(pen: CanvasRenderingContext2D, seen: Seen, day: number, to: (at: Point) => Point): void {
    const now = performance.now(),
      gone = day === this.day ? 0 : Math.min(0.1, (now - this.time) / 1000),
      { view, selected } = this.app;
    this.time = now;
    this.day = day;
    if (gone > 0) this.seconds += gone;
    const wide = pen.canvas.clientWidth,
      high = pen.canvas.clientHeight;
    if (view === 'world') this.world(pen, seen, day, to, wide, high, gone);
    else this.town(pen, view, seen, day, to, wide, high, gone);
    const id = view === 'world' ? (selected?.startsWith('places/') ? selected.slice(7) : '') : view,
      here = id ? this.of(id, day) : null,
      says = here ? weatherWords(here.weather) : '';
    if (this.words.textContent !== says) this.words.textContent = says;
    this.words.hidden = !says;
  }

  // ---- the whole map
  private world(
    pen: CanvasRenderingContext2D,
    seen: Seen,
    day: number,
    to: (at: Point) => Point,
    wide: number,
    high: number,
    gone: number,
  ): void {
    const { sky } = this,
      step = Sky.step(day);
    if (this.moments?.[1].step === step) {
      const [old, now, next] = this.moments;
      this.pictures.delete(old);
      this.moments = [now, next, sky.start(step + 2)];
    } else if (this.moments?.[0].step !== step) {
      this.pictures.clear();
      this.moments = [sky.start(step), sky.start(step + 1), sky.start(step + 2)];
    }
    const [now, next, after] = this.moments!,
      part = clamp((day - Sky.day(step)) / (STEP / 16));
    sky.more(now);
    sky.more(next);
    // The one after comes a few cells at a time, so that no frame waits for it.
    if (gone > 0) sky.more(after, 240);
    const near = clamp((seen.k - 0.8) / 3),
      [dx, dy] = data.drift,
      corner = -PAST * CELL,
      size = [(sky.wide * CELL * seen.k) / COARSE, (sky.high * CELL * seen.k) / COARSE];
    this.keepOn(pen, to([0, 0]), to(this.app.world.size));
    this.cover(
      pen,
      wide,
      high,
      0.8 - 0.35 * near,
      (c) => {
        for (const [m, share, days] of [
          [now, 1 - part, day - Sky.day(step)],
          [next, part, day - Sky.day(step + 1)],
        ] as const) {
          const [x, y] = to([corner + dx * days, corner + dy * days]);
          c.globalAlpha = share;
          c.drawImage(this.picture(m), x / COARSE, y / COARSE, size[0], size[1]);
        }
      },
      seen.k,
      to([(dx * day) % 5120, (dy * day) % 5120]),
    );
    const at = (x: number, y: number): Kind =>
      sky.kind(part < 0.5 ? now : next, [seen.x0 + x / seen.k, seen.y0 + y / seen.k]);
    this.fall(pen, wide, high, seen.k < 0.8 ? 0.7 : 1 + near, (x, y) => [at(x, y), 1]);
    this.lightning(
      pen,
      wide,
      high,
      gone,
      () => {
        for (let i = 0; i < 12; i++) {
          const x = Math.random() * wide,
            y = Math.random() * high;
          if (at(x, y) === 'storm') return [x, y];
        }
        return null;
      },
      Math.max(90, 260 * seen.k),
    );
  }
  private picture(m: Moment): HTMLCanvasElement {
    let made = this.pictures.get(m);
    if (made) return made;
    made = document.createElement('canvas');
    made.width = this.sky.wide;
    made.height = this.sky.high;
    const pen = made.getContext('2d')!,
      image = pen.createImageData(made.width, made.height);
    for (let i = 0; i < m.colours.length; i++) image.data[i] = i % 4 === 3 ? m.colours[i] * 255 : m.colours[i];
    pen.putImageData(image, 0, 0);
    this.pictures.set(m, made);
    return made;
  }

  // ---- one town: the same weather over all of it
  private town(
    pen: CanvasRenderingContext2D,
    id: string,
    seen: Seen,
    day: number,
    to: (at: Point) => Point,
    wide: number,
    high: number,
    gone: number,
  ): void {
    const here = this.of(id, day),
      { over, app } = this;
    if (!here) return;
    const { weather, always } = here;
    // With no picture of the town showing, a place may still lie on the world map.
    const art = app.details[app.detail]?.[id];
    if (!art && app.atlas.frame(id)?.space === 'world') this.keepOn(pen, to([0, 0]), to(app.world.size));
    if (art)
      this.keepOn(
        pen,
        to(art.from as Point),
        to([art.from[0] + art.size[0] / art.scale, art.from[1] + art.size[1] / art.scale]),
      );
    if (over.town !== id || !gone) {
      over.town = id;
      over.parts = new Map([[weather.kind, 1]]);
    }
    if (!over.parts.has(weather.kind)) over.parts.set(weather.kind, 0);
    for (const [kind, part] of over.parts) {
      const next = clamp(part + (kind === weather.kind ? gone : -gone) / 3);
      if (next > 0 || kind === weather.kind) over.parts.set(kind, next);
      else over.parts.delete(kind);
    }
    this.cover(
      pen,
      wide,
      high,
      0.62,
      (c) => {
        for (const [kind, part] of over.parts) {
          const { cloud, covers: much } = lookOf({ kind, fog: always });
          c.globalAlpha = part * much;
          c.fillStyle = `rgb(${cloud.join()})`;
          c.fillRect(0, 0, wide, high);
        }
      },
      1,
      [-this.seconds * 9 - seen.x0 * seen.k, -this.seconds * 5 - seen.y0 * seen.k],
    );
    let most: [Kind, number] = ['clear', 0];
    for (const part of over.parts) if (part[1] > most[1]) most = part;
    this.fall(pen, wide, high, 2, () => most);
    this.lightning(
      pen,
      wide,
      high,
      gone,
      () => (most[0] === 'storm' ? [Math.random() * wide, Math.random() * high] : null),
      500,
    );
  }

  // ---- what both draw
  /** Only the picture has weather, not the empty screen around it. */
  private keepOn(pen: CanvasRenderingContext2D, [x0, y0]: Point, [x1, y1]: Point): void {
    pen.beginPath();
    pen.rect(x0, y0, x1 - x0, y1 - y0);
    pen.clip();
  }
  /** A layer of cloud, thinned out into puffs. `lay` lays it flat, on a small canvas. */
  private cover(
    pen: CanvasRenderingContext2D,
    wide: number,
    high: number,
    solid: number,
    lay: (c: CanvasRenderingContext2D) => void,
    k: number,
    [x, y]: Point,
  ): void {
    const { clouds, tile } = this,
      w = Math.ceil(wide / COARSE),
      h = Math.ceil(high / COARSE);
    if (!w || !h) return;
    if (clouds.width !== w || clouds.height !== h) {
      clouds.width = w;
      clouds.height = h;
    }
    const c = clouds.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, w, h);
    lay(c);
    // The puffs keep about the same size on the screen: they halve each time the map is twice as close.
    const side = (640 * k * 2 ** -Math.round(Math.log2(k / 0.5))) / COARSE,
      by = side / tile.width,
      puffy = c.createPattern(tile, 'repeat')!;
    puffy.setTransform(new DOMMatrix([by, 0, 0, by, (x / COARSE) % side, (y / COARSE) % side]));
    c.globalCompositeOperation = 'destination-out';
    c.globalAlpha = 1;
    c.fillStyle = puffy;
    c.fillRect(0, 0, w, h);
    pen.globalAlpha = solid;
    pen.imageSmoothingEnabled = false;
    pen.drawImage(clouds, 0, 0, w * COARSE, h * COARSE);
  }
  /** Rain and snow: `at` says what falls at a spot of the screen, and how much of it there is. */
  private fall(
    pen: CanvasRenderingContext2D,
    wide: number,
    high: number,
    by: number,
    at: (x: number, y: number) => [Kind, number],
  ): void {
    const { seconds: t } = this,
      drops = Math.min(500, (wide * high) / (1500 * by));
    const paths = { rain: new Path2D(), storm: new Path2D(), snow: new Path2D() };
    let much = 1;
    for (let i = 0; i < drops; i++) {
      const fx = (i * 0.618034) % 1,
        fy = (i * 0.754878) % 1,
        flake = i % 4;
      const y = (fy * high + t * 170 * by) % high,
        x = (fx * wide - t * 30 * by + 1e5 * wide) % wide,
        [kind, part] = at(x, y);
      if (kind === 'rain' || kind === 'storm') {
        if (kind === 'rain' && i % 3 === 0) continue;
        much = part;
        paths[kind].moveTo(x, y);
        paths[kind].lineTo(x - 2 * by, y + (kind === 'storm' ? 7 : 5) * by);
      }
      const sy = (fy * high + t * (18 + flake * 5) * by) % high,
        sx = (fx * wide + Math.sin(t * 0.8 + i) * 6 * by + wide) % wide,
        [cold, share] = at(sx, sy);
      if (cold === 'snow') {
        much = share;
        const r = (i % 3 ? 1 : 2) * by;
        paths.snow.rect(Math.round(sx), Math.round(sy), r, r);
      }
    }
    pen.globalAlpha = much;
    pen.lineWidth = Math.max(1, by * 0.8);
    pen.strokeStyle = 'rgba(40, 74, 128, .75)';
    pen.stroke(paths.rain);
    pen.strokeStyle = 'rgba(206, 224, 250, .85)';
    pen.stroke(paths.storm);
    pen.fillStyle = 'rgba(255, 255, 255, .95)';
    pen.fill(paths.snow);
  }
  /** Now and then a storm lights up: about once in eight seconds, one soft flash. */
  private lightning(
    pen: CanvasRenderingContext2D,
    wide: number,
    high: number,
    gone: number,
    find: () => Point | null,
    reach: number,
  ): void {
    const { flash } = this;
    flash.left = Math.max(0, flash.left - gone * 2.5);
    if (!flash.left && Math.random() < gone * 0.12) {
      const at = find();
      if (at) {
        flash.left = 1;
        flash.at = at;
      }
    }
    if (!flash.left || !gone) return;
    const [x, y] = flash.at,
      glow = pen.createRadialGradient(x, y, 0, x, y, reach);
    glow.addColorStop(0, `rgba(255, 255, 255, ${0.5 * flash.left})`);
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.globalAlpha = 1;
    pen.fillStyle = glow;
    pen.fillRect(0, 0, wide, high);
  }
}
