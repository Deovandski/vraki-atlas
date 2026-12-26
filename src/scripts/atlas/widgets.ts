// The Time Keeper and Today's Bahyum-meter, at the foot of the world map on the left. Both are HusbandOutWorld's own
// widgets, copied as they are (tools/data/steps/widgets.ts), and they show the map's moment instead of the reader's.
// Deovandski, 2026-12-26: "have the time keeper on screen highlighting the current time. Also show the castle mood by
// importing both widgets from the HusbandOutWorld repo and putting on the bottom left of the world map."
import { dateOf } from '../../atlas/clock.ts';
import type { App } from './app.ts';
import type { Seen } from './details.ts';
import type { Painter } from './life.ts';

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
/** By the id of their layer. */
const KINDS: Record<string, Kind> = {
  'time-keeper': {
    file: 'time-keeper',
    what: () => window.TimeKeeper,
    says: (el) =>
      el.querySelectorAll('.time-keeper__pick .time-keeper__name')[window.TimeKeeper!.now()!]?.textContent ?? '',
  },
  'bahyum-meter': {
    file: 'castle-mood',
    what: () => window.CastleMood,
    says: (el) => el.querySelector('[data-cm-name]')?.textContent ?? '',
  },
};
export const WIDGETS = Object.keys(KINDS);

export class Widgets implements Painter {
  readonly place = 'last';
  private app: App;
  private box = document.createElement('div');
  private boxes = new Map<string, { box: HTMLElement; ready: boolean }>();
  private told = '';

  constructor(app: App, foot: Element) {
    this.app = app;
    this.box.className = 'atlas__widgets';
    foot.prepend(this.box);
    for (const id of WIDGETS) {
      const box = document.createElement('div');
      box.hidden = true;
      this.box.append(box);
      this.boxes.set(id, { box, ready: false });
    }
  }
  /** Shows the ones whose layer is on, and fetches one the first time. */
  draw(): void {
    const { app } = this;
    for (const id of WIDGETS) {
      const on = app.view === 'world' && !app.hidden.has(id),
        its = this.boxes.get(id)!;
      if (on && !its.box.firstChild) void this.fetch(id);
      its.box.hidden = !on || !its.ready;
    }
    this.told = '';
  }
  private async fetch(id: string): Promise<void> {
    const kind = KINDS[id],
      { box } = this.boxes.get(id)!,
      from = `${this.app.base}/data/widgets`;
    box.innerHTML = '<div data-place="inline" data-panel="above" data-glow></div><span aria-hidden="true"></span>';
    try {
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
      this.boxes.get(id)!.ready = true;
      this.draw();
    } catch (error) {
      console.warn(error); // the map works without it
    }
  }

  paint(_pen: CanvasRenderingContext2D, _seen: Seen, day: number): void {
    const { year, of, time } = dateOf(day),
      now = `${year}/${of}/${Math.floor(time * 16)}`;
    if (now === this.told) return;
    this.told = now;
    window.TimeKeeper?.follow?.(Math.floor(time * 16) * 90);
    window.CastleMood?.follow?.({ year, doy: of + 1 });
    for (const [id, { box, ready }] of this.boxes) if (ready) box.lastElementChild!.textContent = KINDS[id].says(box);
  }
}
