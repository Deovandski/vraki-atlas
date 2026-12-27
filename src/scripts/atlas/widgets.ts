// Two of HusbandOutWorld's own widgets, copied as they are (tools/data/steps/widgets.ts), which show the map's moment
// instead of the reader's. The Time Keeper stands at the foot of the map on the left. Today's Bahyum-meter hangs over
// the Moody Castle and shows once that is close (Deovandski, 2026-12-26: "Instead of being on the bottom left, it will be
// when you zoom in into the actual castle on the world map, and it will only appear when you are on the detailed view of
// the Moody Castle").
import { loading } from '../../components/reusable/loading.ts';
import { dateOf } from '../../atlas/clock.ts';
import { keyOf, type Point } from '../../atlas/model.ts';
import type { App } from './app.ts';
import type { Seen } from './details.ts';
import type { Lying, Painter } from './life.ts';
import { sceneOf } from './scene.ts';

interface Widget<T> {
  load(el: HTMLElement, url: string): Promise<unknown>;
  follow?(moment: T): void;
}
declare global {
  interface Window {
    TimeKeeper?: Widget<number> & { now(): number | null };
    CastleMood?: Widget<{ year: number; doy: number }>;
  }
}
interface Kind {
  file: string;
  what: () => Window['TimeKeeper'] | Window['CastleMood'];
  /** What it says right now, which stands under it. */
  says: (el: HTMLElement) => string;
}
const METER = 'bahyum-meter',
  /** The castle that the meter hangs over: the town it is in, and its building there. */
  TOWN = 'bahyum',
  CASTLE = 'castle-1';
/** By the id of their layer. */
const KINDS: Record<string, Kind> = {
  'time-keeper': {
    file: 'time-keeper',
    what: () => window.TimeKeeper,
    says: (el) =>
      el.querySelectorAll('.time-keeper__pick .time-keeper__name')[window.TimeKeeper!.now()!]?.textContent ?? '',
  },
  [METER]: {
    file: 'castle-mood',
    what: () => window.CastleMood,
    says: (el) => el.querySelector('[data-cm-name]')?.textContent ?? '',
  },
};
/** The castle is close once a dot of its picture is this large on the screen, in pixels, or once the picture is as wide
 *  as the screen. */
const CLOSE = 0.75;

export class Widgets implements Painter {
  readonly place = 'last';
  private app: App;
  /** The towns' pictures that are on the screen (MapView). */
  private lying: () => Lying[];
  private boxes = new Map<string, { box: HTMLElement; ready: boolean }>();
  private told = '';

  /** `foot` is where the Time Keeper stands. The meter lies over the map, right before it. */
  constructor(app: App, foot: Element, lying: () => Lying[]) {
    this.app = app;
    this.lying = lying;
    const row = document.createElement('div');
    row.className = 'atlas__widgets';
    foot.prepend(row);
    const over = document.createElement('div');
    over.className = 'atlas__widgets atlas__meter';
    foot.before(over);
    for (const id of Object.keys(KINDS)) {
      const box = document.createElement('div');
      box.hidden = true;
      (id === METER ? over : row).append(box);
      this.boxes.set(id, { box, ready: false });
    }
  }
  /** Shows the ones whose layer is on, and fetches one the first time. The meter waits until the castle is close. */
  draw(any = true): void {
    const { app } = this,
      keeper = this.boxes.get('time-keeper')!,
      on = !app.hidden.has('time-keeper') && !(app.side && sceneOf(app).inside);
    if (on) this.fetch('time-keeper');
    keeper.box.hidden = !on || !keeper.ready;
    if (!any) this.boxes.get(METER)!.box.hidden = true; // nobody paints it any more
    this.told = '';
  }
  private fetch(id: string): void {
    const its = this.boxes.get(id)!,
      kind = KINDS[id],
      { box } = its,
      from = `${this.app.base}/data/widgets`;
    if (box.firstChild) return;
    box.innerHTML = `<div data-place="inline" data-panel="above" data-glow></div><span aria-hidden="true"></span>`;
    const load = async (): Promise<void> => {
      await new Promise((done, fail) => {
        const look = document.createElement('link'),
          script = document.createElement('script');
        look.rel = 'stylesheet';
        look.href = `${from}/css/${kind.file}.css`;
        script.src = `${from}/js/${kind.file}.js`;
        script.onload = done;
        script.onerror = fail;
        document.head.append(look, script);
      });
      const widget = kind.what();
      // An older copy can't be told the time: better none than one that shows the wrong moment.
      if (!widget?.follow) throw new Error(`${id} can't follow the map's clock yet`);
      await widget.load(box.firstElementChild as HTMLElement, `${from}/${kind.file}.html`);
      its.ready = true;
      this.draw();
      this.onready();
    };
    loading(id === METER ? 'the Bahyum-meter' : 'the Time Keeper', load()).catch((error: unknown) =>
      console.warn(error),
    ); // the map works without it
  }
  /** Set by MapView: something came in, so a map that stands still is painted again. */
  onready: () => void = () => {};

  /** Where the top of the Moody Castle is, if its picture is there and close enough. */
  private castle(seen: Seen, wide: number): Point | null {
    const { app } = this;
    if (app.hidden.has(METER) || app.side || (app.view !== 'world' && app.view !== TOWN)) return null;
    const town = this.lying().find((t) => t.id === TOWN),
      points = app.atlas.get(keyOf(`layout:${TOWN}/buildings`, CASTLE))?.points as Point[] | undefined;
    if (!town || !points) return null;
    const across = town.size[0] * seen.k;
    if (app.view === 'world' && across < Math.min(CLOSE * 640, wide * 0.9)) return null;
    const xs = points.map(([x]) => x),
      // Its tower is drawn taller than the ground it stands on.
      top = Math.min(...points.map(([, y]) => y)) - town.size[1] * 0.045;
    return [(Math.min(...xs) + Math.max(...xs)) / 2, top];
  }

  paint(pen: CanvasRenderingContext2D, seen: Seen, day: number, to: (at: Point) => Point): void {
    const { box, ready } = this.boxes.get(METER)!,
      { clientWidth: wide, clientHeight: high } = pen.canvas,
      at = this.castle(seen, wide),
      [x, y] = at ? to(at) : [-1, -1],
      shows = x > 0 && y > 0 && x < wide && y < high;
    if (shows) this.fetch(METER);
    box.hidden = !shows || !ready;
    if (shows) {
      // Not with a transform: its panel is placed in the window. On the world map it clears the city's own icon.
      box.style.left = `${Math.round(x - box.offsetWidth / 2)}px`;
      box.style.top = `${Math.round(y - box.offsetHeight - (this.app.view === 'world' ? 30 : 0))}px`;
    }

    const { year, of, time } = dateOf(day),
      now = `${year}/${of}/${Math.floor(time * 16)}`;
    if (now === this.told) return;
    this.told = now;
    window.TimeKeeper?.follow?.(Math.floor(time * 16) * 90);
    window.CastleMood?.follow?.({ year, doy: of + 1 });
    for (const [id, { box, ready }] of this.boxes) if (ready) box.lastElementChild!.textContent = KINDS[id].says(box);
  }
}
