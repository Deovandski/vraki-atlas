// The moving things over the map: Flingas, Wingas, traders and the people in the towns, on a canvas over the SVG.
// Far away each is a black dot, closer by a small sprite, and then a larger one with more in it. Loaded after the map
// (map.ts). Who is where is src/atlas/life.ts (the world, from the date) and src/atlas/strolls.ts (a town).
import daylight from '../../../daylight/daylight.json';
import { loading, loadingPicture } from '../../components/reusable/loading.ts';
import { covers, nameOf, placeSpot } from '../../atlas/actions.ts';
import { boats, onLand } from '../../atlas/boats.ts';
import { MONTHS, dateOf, dateWords, dayOf, dayOnEarth } from '../../atlas/clock.ts';
import { NOW } from '../../atlas/factions.ts';
import { wayIn } from '../../atlas/gates.ts';
import { Life, type Kind, type Mover } from '../../atlas/life.ts';
import { MOVING } from '../../atlas/layers.ts';
import { keyOf, type Point } from '../../atlas/model.ts';
import { PACE, PACES, beat, lasts, paceWords } from '../../atlas/pace.ts';
import { Town, type Ground, type Hour, type Stroller } from '../../atlas/strolls.ts';
import { night, sunOver, type Sun } from '../../atlas/sun.ts';
import { post, storms, type MailRules, type MailWorld, type Stretch } from '../../atlas/winga.ts';
import type { App } from './app.ts';
import type { Lamp } from './daylight.ts';
import type { Seen } from './details.ts';
import { grounds } from './grounds.ts';
import { W, climates } from './place-weather.ts';
import { sceneOf, type SceneHost } from './scene.ts';

/** What it needs from the page around it: the editor's App has all of it, and the Mail page's map (mail-sky.ts) has only this. */
export type LifeHost = SceneHost &
  Pick<App, 'travel' | 'base' | 'hidden' | 'still' | 'pace' | 'say' | 'keepLook' | 'guest'>;
interface Sheet {
  file: string;
  w: number;
  h: number;
  frames: number;
  image: HTMLImageElement;
  ready: boolean;
}
interface Index {
  types: Record<string, Record<string, Omit<Sheet, 'image' | 'ready'>>>;
  goods: { id: string; name: string; holders: string[] }[];
}
/** Where a town's picture lies: its middle and its size, in the units of the map that is open. */
export interface Lying {
  id: string;
  at: Point;
  size: Point;
}
/** Something else that moves with the same clock, such as the weather. Its canvas is in pixels of the screen. The night
 *  comes 'last', over the clouds too. */
export interface Painter {
  place: 'under' | 'over' | 'last';
  paint: (pen: CanvasRenderingContext2D, seen: Seen, day: number, to: (at: Point) => Point) => void;
}

const LAYERS: Record<Kind, string> = { flinga: 'flingas', winga: 'wingas', trader: 'traders' },
  PEOPLE = 'people';
/** Below the first zoom everybody is a dot, from the second on a sprite. Then the larger sprites, and those twice as large. */
const DOT = 0.8,
  SPRITE = 1,
  LARGE = 1.7,
  LARGER = 5.5;
/** A town's people come out once a dot of its picture is this large on the screen, in pixels. */
const ALIVE = 0.75;
/** From how far away a town at night is one light, and from how close it is all of its lamps, in the same pixels. */
const [ONE_LIGHT, ALL_LAMPS] = [0.22, 0.45];
const clamp = (n: number, a = 0, b = 1): number => Math.min(b, Math.max(a, n));
/** The lamps of a picture on the screen: its corner is at a spot there, and each of its pixels is `dot` wide. The
 *  more of them there are, the less far each one reaches: otherwise a town with a lamp on its houses is as light as by day. */
export const lampsAt = (lamps: Point[], [x0, y0]: Point, dot: number, on: Element): Lamp[] => {
  const reach = dot * clamp(24 * Math.sqrt(45 / lamps.length), 8, 24);
  return lamps.flatMap(([x, y]) => {
    const at: Point = [x0 + x * dot, y0 + y * dot];
    return at[0] > -reach && at[1] > -reach && at[0] < on.clientWidth + reach && at[1] < on.clientHeight + reach
      ? [{ at, reach }]
      : [];
  });
};

export class LifeLayer {
  /** The moment that is shown: a Vraki day, with the time behind the point. */
  day: number;
  private playing: boolean;
  private app: LifeHost;
  /** Nobody is a dot here, however far away the map is. */
  private close: boolean;
  /** The map was scrolled off the screen. */
  private away = false;
  private paths: Stretch[] = [];
  private canvas: HTMLCanvasElement;
  private pen: CanvasRenderingContext2D;
  private box: HTMLElement;
  private seen: () => Seen;
  private lying: () => Lying[];
  private painters = new Set<Painter>();
  private index: Index | null = null;
  private sheets = new Map<string, Sheet>();
  private life: Life | null = null;
  private towns = new Map<string, { ground: Ground; town: Town } | 'coming' | 'none'>();
  private frame = 0;
  private last = 0;
  /** What wings and feet go by, in the towns too: seconds that are a little longer or shorter when the days are (pace.ts). */
  private seconds = 0;
  private sun: Sun;
  /** The fires of the traders who camp on the screen. */
  private fires: Lamp[] = [];
  private drawn: { at: Point; r: number; says: () => string }[] = [];

  /** `map` is what the moving things lie over. */
  constructor(app: LifeHost, map: Element, seen: () => Seen, lying: () => Lying[], close = false) {
    this.app = app;
    this.close = close;
    this.seen = seen;
    this.lying = lying;
    this.sun = sunOver(app.world);
    // The novels' year, on today's date: in 1039 A.G. the Flingas stayed for the winter.
    const { month, date, time } = dateOf(dayOnEarth(new Date()));
    this.day = app.guest?.day ?? dayOf(NOW, month, date) + time;
    this.playing = !app.still && app.guest?.clock !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'atlas__life';
    this.canvas.setAttribute('aria-hidden', 'true');
    map.after(this.canvas);
    this.pen = this.canvas.getContext('2d')!;
    this.box = document.createElement('div');
    this.box.className = 'atlas__clock';
    this.box.innerHTML = `<button type="button" class="clock__play"></button><details><summary title="Choose another date"></summary><form>
      <label class="field"><span>Day</span><input name="date" inputmode="numeric" maxlength="3" autocomplete="off"></label>
      <label class="field"><span>Month</span><select name="month">${MONTHS.map((m, i) => `<option value="${i}">${m.name}, ${m.season.toLowerCase()}</option>`).join('')}</select></label>
      <label class="field"><span>Year, A.G.</span><input name="year" inputmode="numeric" maxlength="4" autocomplete="off"></label>
      <button class="main">Go to this date</button></form></details>
      <div class="clock__pace" dir="ltr" role="group" aria-label="How fast the days go by" style="--usual: ${PACES.indexOf(PACE) / (PACES.length - 1)}">
        <span>Slow</span><button type="button" title="Back to ${paceWords(PACE)}"></button><span>Fast</span>
        <small>${lasts(PACES[0])}</small><input type="range" min="0" max="${PACES.length - 1}" step="1" aria-label="Speed, from slow to fast"><small>${lasts(PACES[PACES.length - 1])}</small></div>`;
    this.canvas.after(this.box);
    this.button.addEventListener('click', () => {
      this.playing = !this.playing;
      app.still = !this.playing;
      app.keepLook();
      this.tell();
      this.look();
    });
    const go = (pace: number): void => {
      app.pace = pace;
      app.keepLook();
      this.tell();
    };
    this.speed.addEventListener('input', () => go(PACES[Number(this.speed.value)]));
    this.reading.addEventListener('click', () => go(PACE));
    const panel = this.box.querySelector('details')!,
      form = this.box.querySelector('form')!;
    panel.addEventListener('toggle', () => {
      if (panel.open) this.fill(form);
    });
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        panel.open = false;
        panel.querySelector('summary')!.focus();
        e.stopPropagation();
      }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.goTo(form)) panel.open = false;
    });
    document.addEventListener('visibilitychange', () => this.look());
    new ResizeObserver(() => this.look()).observe(map);
    new IntersectionObserver((seen) => {
      this.away = !seen[seen.length - 1].isIntersecting;
      this.look();
    }).observe(map);
    this.tell();
  }

  /** Stops it on a moment that somebody asked for. The next visit moves again, unless it was stopped by its button. */
  pause(): void {
    if (!this.playing) return;
    this.playing = false;
    this.tell();
    this.look();
  }
  private get button(): HTMLButtonElement {
    return this.box.querySelector('.clock__play')!;
  }
  /** The meter of the speed: to the right is always faster. */
  private get speed(): HTMLInputElement {
    return this.box.querySelector('.clock__pace input')!;
  }
  /** What it stands at. A press goes back to the usual speed. */
  private get reading(): HTMLButtonElement {
    return this.box.querySelector('.clock__pace button')!;
  }
  private tell(): void {
    this.reading.textContent = paceWords(this.app.pace);
    this.speed.value = String(PACES.indexOf(this.app.pace));
    this.speed.setAttribute('aria-valuetext', paceWords(this.app.pace));
    this.button.textContent = this.playing ? '❚❚' : '▶';
    this.button.setAttribute('aria-label', this.playing ? 'Stop everything that moves' : 'Let everything move');
    this.button.title = this.playing ? 'Pause' : 'Play';
  }
  private fill(form: HTMLFormElement): void {
    const { year, month, date } = dateOf(this.day),
      put = (name: string, v: number) => {
        (form.elements.namedItem(name) as HTMLInputElement).value = String(v);
      };
    put('year', year);
    put('month', month);
    put('date', date);
  }
  private goTo(form: HTMLFormElement): boolean {
    const read = (name: string) => Number((form.elements.namedItem(name) as HTMLInputElement).value),
      year = read('year'),
      month = read('month'),
      date = read('date');
    if (!Number.isInteger(year) || year < 1 || year > 9999) {
      this.app.say('The year is a number from 1 to 9999.');
      return false;
    }
    if (!Number.isInteger(date) || date < 1 || date > MONTHS[month].days) {
      this.app.say(`${MONTHS[month].name} has ${MONTHS[month].days} days.`);
      return false;
    }
    this.day = dayOf(year, month, date) + 0.5;
    this.app.say(`This is what moves on ${dateWords(this.day)}`);
    this.look();
    return true;
  }
  /** Adds something that is painted with every frame. Call what it returns to take it away again. */
  add(painter: Painter): () => void {
    this.painters.add(painter);
    this.look();
    return () => {
      this.painters.delete(painter);
      this.look();
    };
  }

  // ---- what there is to show
  private open(): void {
    if (this.index || this.frame < 0) return;
    this.frame = -1; // on its way
    const get = async <T>(file: string): Promise<T> => {
      const res = await fetch(`${this.app.base}/data/${file}`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${file}: ${res.status}`);
      return res.json() as Promise<T>;
    };
    loading(
      'what moves',
      Promise.all([
        get<Index>('life/index.json'),
        // An older copy of the official map has no list of paths: no Winga flies then.
        get<{ paths: Stretch[] }>('paths.json').catch(() => ({ paths: [] })),
      ]),
    ).then(
      ([index, { paths }]) => {
        this.index = index;
        this.paths = paths;
        this.frame = 0;
        this.draw();
      },
      (error: unknown) => {
        console.error(error);
        this.app.say('What moves on the map could not be loaded. Check your connection and reload the page.');
      },
    );
  }
  /** A sheet of the type that the Detailed View shows, or the pixel one where that type has none. */
  private sheet(id: string): Sheet | null {
    const { types } = this.index!,
      at = types[this.app.detail]?.[id] ?? types.pixel[id],
      known = this.sheets.get(at.file);
    if (known) return known.ready ? known : null;
    const image = new Image(),
      sheet: Sheet = { ...at, image, ready: false };
    image.onload = () => {
      sheet.ready = true;
      if (!this.playing) this.look();
    };
    loadingPicture('what moves', `${this.app.base}/data/${at.file}`);
    image.src = `${this.app.base}/data/${at.file}`;
    this.sheets.set(at.file, sheet);
    return null;
  }
  /** The map changed: the roads and the towns are read again. */
  draw(): void {
    const { app } = this;
    this.life = null;
    this.box.hidden =
      (!!app.side && sceneOf(app).inside) ||
      (!!app.guest && (!app.guest.clock || MOVING.every((id) => app.hidden.has(id))));
    if (this.index) {
      const { atlas } = app,
        zones = atlas.all('zones'),
        region = new Map<string, string[]>();
      const spot = (id: string): Point | null => {
        const p = atlas.get(keyOf('places', id));
        return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? [Number(p.x), Number(p.y)] : null;
      };
      const places = atlas.all('places').map(([, p]) => p),
        circles = atlas.all('circles').map(([, c]) => c),
        rules = (app.travel as Partial<MailRules>).winga_mail,
        mail =
          rules && this.paths.length
            ? post(
                {
                  places,
                  circles,
                  unnamed: atlas.all('unnamed').map(([, p]) => p),
                  lanes: app.world.lanes,
                } as unknown as MailWorld,
                { winga_mail: rules },
                this.paths,
              )
            : null,
        bad = rules && storms(rules, W, climates(app));
      this.life = new Life({
        spot,
        sun: (day, at) => this.sun.risesAndSets(day, at),
        wayIn: (town, circle) => wayIn(atlas, town, circle),
        boats: boats(atlas, this.paths),
        onLand: onLand(this.paths),
        circles,
        roads: [...app.world.routes, ...app.world.lanes],
        size: app.world.size,
        name: (id) => nameOf(atlas, keyOf('places', id)),
        // The mail times of every game.
        mail: mail ?? { posts: [], days: () => undefined, line: () => [], own: [], rests: [] },
        held: mail && bad ? (from, to, day) => mail.held(from, to, day, bad) : undefined,
        cities: places.filter((p) => p.kind === 'city').map((p) => String(p.id)),
        main: app.travel.fares?.main_roads ?? [],
        goods: (id) => {
          const at = spot(id),
            here =
              region.get(id) ??
              (at && (zones.find(([, z]) => covers(z.shapes as Point[][], at))?.[1].economy as string[] | undefined)) ??
              [];
          region.set(id, here);
          return this.index!.goods.filter((g) => g.holders.some((h) => here.includes(h)));
        },
      });
    }
    this.look();
  }

  // ---- the loop: it runs only while something moves and can be seen
  /** Paints once, and goes on by itself while it plays. */
  look(): void {
    const { hidden, side } = this.app,
      on =
        !(side && sceneOf(this.app).inside) &&
        ([...Object.values(LAYERS), PEOPLE].some((id) => !hidden.has(id)) || this.painters.size > 0);
    this.canvas.hidden = !on;
    if (!this.index) {
      if (on) this.open();
      return;
    }
    if (!on || document.hidden || this.away) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
      this.last = 0;
      return;
    }
    if (!this.frame) this.frame = requestAnimationFrame((time) => this.run(time));
  }
  private run(time: number): void {
    this.frame = 0;
    const seen = this.seen(),
      passed = this.playing && this.last ? Math.min(0.1, (time - this.last) / 1000) : 0;
    this.last = this.playing ? time : 0;
    this.seconds += beat(passed, this.app.pace);
    this.day += passed / this.app.pace;
    this.paint(seen);
    if (this.playing) this.look();
  }

  private paint(seen: Seen): void {
    const { canvas, pen, app } = this,
      dots = Math.min(devicePixelRatio || 1, 2),
      { clientWidth: w, clientHeight: h } = canvas;
    if (canvas.width !== Math.round(w * dots) || canvas.height !== Math.round(h * dots)) {
      canvas.width = Math.round(w * dots);
      canvas.height = Math.round(h * dots);
    }
    pen.setTransform(dots, 0, 0, dots, 0, 0);
    pen.clearRect(0, 0, w, h);
    pen.imageSmoothingEnabled = false;
    this.drawn = [];
    this.fires = [];
    const to = ([x, y]: Point): Point => [(x - seen.x0) * seen.k, (y - seen.y0) * seen.k],
      paint = (place: Painter['place']) => {
        for (const p of this.painters)
          if (p.place === place) {
            pen.save();
            p.paint(pen, seen, this.day, to);
            pen.restore();
          }
      };
    paint('under');
    const towns = this.lying().filter(({ size }) => (size[0] * seen.k) / 640 >= ALIVE);
    if (!app.hidden.has(PEOPLE)) for (const t of towns) this.town(t, seen, to);
    if (app.view === 'world') {
      const kinds = new Set((Object.keys(LAYERS) as Kind[]).filter((k) => !app.hidden.has(LAYERS[k])));
      for (const m of this.life?.at(this.day, kinds) ?? [])
        this.mover(m, seen, to, app.hidden.has(PEOPLE) ? [] : towns);
    }
    paint('over');
    paint('last');
    pen.globalAlpha = 1;
    const words = dateWords(this.day),
      summary = this.box.querySelector('summary')!;
    if (summary.textContent !== words) summary.textContent = words;
  }

  /** One frame of a sheet, its feet or its middle on a spot, `by` pixels for each of its own. */
  private sprite(id: string, frame: number, [x, y]: Point, by: number, left: boolean, foot: boolean): boolean {
    const s = this.sheet(id);
    if (!s) return false;
    const { pen } = this,
      dots = Math.min(devicePixelRatio || 1, 2),
      even = (n: number) => Math.round(n * dots) / dots,
      own = this.index!.types.pixel[id],
      w = own.w * by,
      h = own.h * by;
    pen.save();
    pen.translate(even(x), even(y));
    if (left) pen.scale(-1, 1);
    pen.drawImage(s.image, (frame % s.frames) * s.w, 0, s.w, s.h, even(-w / 2), even(foot ? -h : -h / 2), w, h);
    pen.restore();
    return true;
  }
  private shadow([x, y]: Point, w: number, solid: number): void {
    const { pen } = this;
    pen.globalAlpha = 0.28 * solid;
    pen.fillStyle = '#0b0918';
    pen.beginPath();
    pen.ellipse(x, y, w, w * 0.36, 0, 0, 7);
    pen.fill();
  }

  private mover(m: Mover, seen: Seen, to: (at: Point) => Point, towns: Lying[]): void {
    const { pen, canvas } = this,
      [x, y] = to(m.at),
      { k } = seen,
      edge = 90;
    if (x < -edge || y < -edge * 2 || x > canvas.clientWidth + edge || y > canvas.clientHeight + edge * 2) return;
    let there = m.there;
    // Inside a town that is close, its own traders and Wingas are out: these would be giants among them.
    if (m.kind !== 'flinga')
      for (const { at, size } of towns)
        there *= clamp(
          (Math.max(Math.abs(m.at[0] - at[0]) / size[0], Math.abs(m.at[1] - at[1]) / size[1]) * 2 - 0.75) * 4,
        );
    if (there <= 0.02) return;
    const near = this.close ? 1 : clamp((k - DOT) / (SPRITE - DOT)),
      big = m.kind === 'flinga';
    if (near < 1) {
      const r = (big ? 3.2 : 2) * (k < 0.35 ? 0.85 : 1);
      pen.globalAlpha = there * (1 - near);
      pen.fillStyle = 'rgba(255, 255, 255, .6)';
      pen.beginPath();
      pen.arc(x, y, r + 1, 0, 7);
      pen.fill();
      pen.fillStyle = '#0a0a0f';
      pen.beginPath();
      pen.arc(x, y, r, 0, 7);
      pen.fill();
    }
    let reach = 14;
    const camps = m.kind === 'trader' && m.rests && !m.boat && !m.roof;
    if (camps)
      this.fires.push({ at: [x, y], reach: 7 + 9 * near * (k >= LARGER ? 3 : k >= LARGE ? 2 : 1), fire: true });
    if (near > 0) {
      const large = k >= LARGE,
        by = k >= LARGER ? 2 : 1,
        name = m.kind === 'trader' ? (m.boat ? 'boat' : 'wagon') : m.kind,
        s = this.index!.types.pixel[large ? name : `${name}-small`],
        left = m.to[0] < 0;
      const step = this.seconds + (m.id.length * 7 + m.id.charCodeAt(m.id.length - 1)) * 0.37,
        frame = m.rests ? 0 : Math.floor(step * (big ? 7 : m.kind === 'winga' ? 11 : 6)),
        high = m.kind === 'trader' ? 0 : s.h * by * (big ? 0.95 : 0.7) * Math.max(0.55, m.up);
      this.shadow([x, y], s.w * by * (m.kind === 'trader' ? 0.42 : 0.24), there * near);
      pen.globalAlpha = there * near;
      this.sprite(large ? name : `${name}-small`, frame, [x, y - high], by, left, m.kind === 'trader');
      if (camps) this.fire([x + (left ? -1 : 1) * ((s.w * by) / 2 + 3 * by), y], by * (large ? 1.6 : 1));
      reach = Math.max(reach, (s.w * by) / 2);
      this.drawn.push({ at: [x, y - high - (m.kind === 'trader' ? (s.h * by) / 2 : 0)], r: reach, says: m.says });
    } else this.drawn.push({ at: [x, y], r: reach, says: m.says });
  }

  /** A small campfire, its foot on a spot. */
  private fire([x, y]: Point, by: number): void {
    const { pen } = this,
      high = Math.floor(this.seconds * 6) % 2;
    const dot = (colour: string, i: number, j: number, w: number, h: number) => {
      pen.fillStyle = colour;
      pen.fillRect(Math.round(x + i * by), Math.round(y - j * by), Math.ceil(w * by), Math.ceil(h * by));
    };
    dot('#733e39', -2, 1, 5, 1);
    dot('#f77622', -1, 3 + high, 3, 2 + high);
    dot('#fee761', 0, 2, 1, 1);
  }

  // ---- the towns
  /** What shines in the towns and on the roads that are on the screen, for the night (daylight.ts). */
  lamps(seen: Seen): Lamp[] {
    const out = [...this.fires];
    for (const { id, at, size } of this.lying()) {
      const dot = (size[0] * seen.k) / 640,
        x0 = (at[0] - size[0] / 2 - seen.x0) * seen.k,
        y0 = (at[1] - size[1] / 2 - seen.y0) * seen.k;
      // Farther away the lamps run together into the light of the whole town, and one turns into the other on the way.
      const close = Math.min(1, Math.max(0, (dot - ONE_LIGHT) / (ALL_LAMPS - ONE_LIGHT))),
        lamps = close > 0 ? this.groundOf(id)?.lamps : undefined,
        fire = daylight.lamps.torches.includes(id);
      for (const lamp of lampsAt(lamps ?? [], [x0, y0], dot, this.canvas)) out.push({ ...lamp, strength: close, fire });
      if (close < 1)
        out.push({
          at: [x0 + (size[0] * seen.k) / 2, y0 + (size[1] * seen.k) / 2],
          reach: Math.max(5, size[1] * seen.k * 0.55),
          strength: 1 - close,
          fire,
        });
    }
    return out;
  }
  private groundOf(id: string): Ground | null {
    this.townOf(id);
    const known = this.towns.get(id);
    return typeof known === 'object' ? known.ground : null;
  }
  private townOf(id: string): Town | null {
    const own = grounds.get(id),
      known = this.towns.get(id);
    if (own && (typeof known !== 'object' || known.ground !== own)) return this.settle(id, own);
    if (known) return typeof known === 'object' ? known.town : null;
    this.towns.set(id, 'coming');
    loading('the towns', fetch(`${this.app.base}/data/details/ground/${id}.json`))
      .then(async (res) => (res.ok ? ((await res.json()) as Ground) : null))
      .then(
        (ground) => {
          if (this.towns.get(id) !== 'coming') return;
          if (ground) this.settle(id, ground);
          else this.towns.set(id, 'none');
          if (!this.playing) this.look();
        },
        () => {
          this.towns.set(id, 'none');
        },
      );
    return null;
  }
  private settle(id: string, ground: Ground): Town {
    const { year } = dateOf(this.day),
      counts = (this.app.atlas.get(keyOf(`layout:${id}/head`, id))?.people ?? []) as {
        year: number | null;
        count: number;
      }[];
    const people =
      counts.reduce<{ year: number | null; count: number } | null>(
        (best, p) => (best && Math.abs((best.year ?? year) - year) <= Math.abs((p.year ?? year) - year) ? best : p),
        null,
      )?.count ?? 0;
    const town = new Town(id, ground, people);
    this.towns.set(id, { ground, town });
    return town;
  }
  private town({ id, at, size }: Lying, seen: Seen, to: (at: Point) => Point): void {
    const w = size[0] * seen.k,
      h = size[1] * seen.k,
      [x0, y0] = to([at[0] - size[0] / 2, at[1] - size[1] / 2]),
      { clientWidth, clientHeight } = this.canvas;
    if (x0 > clientWidth || y0 > clientHeight || x0 + w < 0 || y0 + h < 0) return;
    const dot = w / 640,
      coming = clamp((dot - ALIVE) / 0.2),
      name = nameOf(this.app.atlas, keyOf(`layout:${id}/head`, id));
    for (const s of this.townOf(id)?.at(this.seconds, this.hour(at, id)) ?? [])
      this.stroller(s, [x0 + s.at[0] * dot, y0 + s.at[1] * dot], dot, coming, name);
  }
  /** The time of day in a town. `at` is where it is on the map that is open, which isn't always the world's. */
  private hour(at: Point, id: string): Hour {
    const { app, day, sun } = this,
      spot = app.view === 'world' ? at : (placeSpot(app.atlas, id) ?? [app.world.size[0] / 2, app.world.size[1] / 2]);
    return {
      day,
      sun: sun.risesAndSets(day, spot) ?? [0.25, 0.75],
      dark: night(sun.seen(sun.sun(day), spot).height),
    };
  }
  private stroller(s: Stroller, [x, y]: Point, dot: number, coming: number, town: string): void {
    const { pen } = this,
      solid = s.there * coming,
      people = s.look === 'people',
      small = people ? 'people' : `${s.look}-small`,
      size = this.index!.types.pixel[small];
    // From far they are dots here too, before their coats can be told apart.
    if (people && dot < 1.1) {
      pen.globalAlpha = solid;
      pen.fillStyle = '#0a0a0f';
      pen.fillRect(x - 1, y - 2, 2, 3);
      return;
    }
    const by = people ? Math.max(dot, 1.7) : dot,
      high = s.high * dot,
      frame = people
        ? s.who * 2 + (s.moves ? Math.floor(this.seconds * 5 + s.who) % 2 : 0)
        : s.moves
          ? Math.floor(this.seconds * (s.high ? 11 : 6))
          : 0,
      flies = s.high > 0;
    this.shadow([x, y], (size.w * by) / (flies ? 5 : 2.4), solid);
    pen.globalAlpha = solid;
    this.sprite(small, frame, [x, y - high], by, s.left, !flies);
    const says = {
      people: `Somebody in the streets of ${town}.`,
      wagon: `A trader in ${town}, with a wagon and an Egua.`,
      boat: `A trader's boat in ${town}.`,
      winga: `A Winga with mail, at the embassy of ${town}.`,
      guard: `A guard of Forway on a Big Winga, watching over the embassy of ${town}.`,
    }[s.look];
    this.drawn.push({
      at: [x, y - high - (flies ? 0 : (size.h * by) / 2)],
      r: Math.max(9, (size.w * by) / 2),
      says: () => says,
    });
  }

  /** Tells what moves at a spot of the screen, if anything does. */
  press([x, y]: Point): boolean {
    let best: { says: () => string } | null = null,
      least = 1;
    for (const d of this.drawn) {
      const far = Math.hypot(d.at[0] - x, d.at[1] - y) / d.r;
      if (far < least) {
        least = far;
        best = d;
      }
    }
    if (best) this.app.say(best.says());
    return !!best;
  }
}
