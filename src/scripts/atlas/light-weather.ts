// The light way to show the weather (Deovandski, 2026-12-27): on the world map only a sign over each city, and once a
// town's picture is large enough, a little rain or snow over it. It is there for games whose days go by fast, first of
// all The Lenders of Vraki, and shows here what they do. The rules are weather/light.json, and the steps without a
// screen are src/atlas/light-weather.ts.
import light from '../../../weather/light.json';
import { inside, drops, nearness, shownDay, signMarkup, type LightRules } from '../../atlas/light-weather.ts';
import type { Point } from '../../atlas/model.ts';
import { beat } from '../../atlas/pace.ts';
import { weatherWords } from '../../atlas/sky.ts';
import type { Kind } from '../../atlas/weather.ts';
import { gameUnit } from '../../atlas/zoom.ts';
import type { Seen } from './details.ts';
import { esc } from './draw.ts';
import type { Lying, Painter } from './life.ts';
import { WeatherLine, weatherAt } from './place-weather.ts';
import { sceneOf } from './scene.ts';
import type { SkyHost } from './sky.ts';

const RULES = light as unknown as LightRules,
  NOON = 0.5;
/** A white picture that fades out at its border, as the towns' pictures do. A haze is this, in its colour. */
function softly([r, g, b]: readonly number[]): HTMLCanvasElement {
  const made = document.createElement('canvas');
  made.width = 64;
  made.height = 40;
  const pen = made.getContext('2d')!,
    image = pen.createImageData(64, 40);
  for (let i = 0; i < 64 * 40; i++)
    image.data.set([r, g, b, 255 * inside(RULES, ((i % 64) + 0.5) / 64, (Math.floor(i / 64) + 0.5) / 40)], i * 4);
  pen.putImageData(image, 0, 0);
  return made;
}

export class LightWeather implements Painter {
  readonly place = 'over';
  private app: SkyHost;
  private signs: SVGGElement;
  private line: WeatherLine;
  private lying: () => Lying[];
  /** What the signs show now, so that they are only drawn again when they change. */
  private drawn = '';
  private day = NaN;
  private time = 0;
  private seconds = 0;
  /** How much of each weather a town has, easing from the last one to the next. */
  private over = new Map<string, Map<Kind, number>>();
  private hazes = new Map<Kind, HTMLCanvasElement>();

  /** `signs` is a group of the map's drawing, over the pins. `lying` says where the towns' pictures are. */
  constructor(app: SkyHost, box: HTMLElement, signs: SVGGElement, lying: () => Lying[]) {
    this.app = app;
    this.signs = signs;
    this.lying = lying;
    this.line = new WeatherLine(box);
  }
  hide(): void {
    this.line.hide();
    this.signs.innerHTML = '';
    this.drawn = '';
    this.over.clear();
  }

  paint(pen: CanvasRenderingContext2D, seen: Seen, day: number, to: (at: Point) => Point): void {
    const now = performance.now(),
      { app } = this,
      gone = day === this.day ? 0 : Math.min(0.1, (now - this.time) / 1000),
      shown = shownDay(RULES, day, app.pace) + NOON;
    this.time = now;
    this.day = day;
    this.seconds += beat(gone, app.pace);
    this.line.say(app, shown);
    this.sign(shown);
    const unit = gameUnit(innerWidth, innerHeight),
      here = new Set<string>();
    for (const { id, from, size } of this.towns(to)) {
      const much = nearness(RULES, size[0] / unit),
        weather = much > 0 ? weatherAt(app, id, shown)?.weather : undefined;
      if (!weather) continue;
      here.add(id);
      // Where the fog never lifts, it is there on a rainy day too.
      this.ease(id, weather.fog ? [weather.kind, 'fog'] : [weather.kind], gone);
      this.fall(pen, from, size, much, this.over.get(id)!, unit);
    }
    for (const id of this.over.keys()) if (!here.has(id)) this.over.delete(id);
  }

  /** The towns whose pictures are on the screen, and where: the corner and the size there. */
  private towns(to: (at: Point) => Point): { id: string; from: Point; size: Point }[] {
    const { app } = this,
      box = (id: string, a: Point, b: Point) => {
        const [x0, y0] = to(a),
          [x1, y1] = to(b);
        return { id, from: [x0, y0] as Point, size: [x1 - x0, y1 - y0] as Point };
      };
    if (app.view === 'world')
      return this.lying().map(({ id, at: [x, y], size: [w, h] }) =>
        box(id, [x - w / 2, y - h / 2], [x + w / 2, y + h / 2]),
      );
    const scene = sceneOf(app);
    return scene.inside ? [] : [box(app.view, scene.from, scene.to)];
  }
  private ease(id: string, kinds: Kind[], gone: number): void {
    const parts = this.over.get(id);
    if (!parts || !gone) {
      this.over.set(id, new Map(kinds.map((k) => [k, 1])));
      return;
    }
    for (const k of kinds) if (!parts.has(k)) parts.set(k, 0);
    for (const [k, part] of parts) {
      const on = kinds.includes(k),
        next = Math.min(1, Math.max(0, part + (on ? gone : -gone)));
      if (next > 0 || on) parts.set(k, next);
      else parts.delete(k);
    }
  }

  // ---- the signs over the cities
  private sign(shown: number): void {
    const { app } = this,
      cities = app.view === 'world' ? app.atlas.all('places').filter(([, p]) => p.kind === 'city') : [],
      is = `${shown} ${cities.map(([, p]) => `${p.id} ${p.x} ${p.y}`).join()}`;
    if (is === this.drawn) return;
    this.drawn = is;
    const { size, above, fill, rim } = RULES.chip,
      r = size / 2;
    this.signs.innerHTML = cities
      .map(([, p]) => {
        const here = weatherAt(app, String(p.id), shown);
        if (!here) return '';
        const { weather } = here;
        return `<g class="weather-sign" transform="translate(${p.x} ${p.y})"><g class="fix"><g transform="translate(0 ${-above})"><title>${esc(`${p.name}: ${weatherWords(weather)}`)}</title><circle r="${r - 0.5}" fill="${fill}" stroke="${rim}"/><g transform="scale(${(r * 1.6) / 16})">${signMarkup(RULES.signs[weather.kind])}</g></g></g></g>`;
      })
      .join('');
  }

  // ---- close by
  private fall(
    pen: CanvasRenderingContext2D,
    [x0, y0]: Point,
    [wide, high]: Point,
    much: number,
    parts: Map<Kind, number>,
    unit: number,
  ): void {
    for (const [kind, part] of parts) {
      const haze = RULES.haze[kind],
        falls = RULES.falls[kind],
        solid = much * part;
      if (!solid) continue;
      if (haze) {
        let soft = this.hazes.get(kind);
        if (!soft) this.hazes.set(kind, (soft = softly(haze)));
        pen.globalAlpha = haze[3] * solid;
        pen.imageSmoothingEnabled = true;
        pen.drawImage(soft, x0, y0, wide, high);
      }
      if (!falls) continue;
      const [w, long] = falls.size.map((n) => n * unit),
        far = Math.hypot(falls.drift / falls.speed, 1),
        lean = [(falls.drift / falls.speed / far) * long, long / far],
        color = `rgb(${falls.color.slice(0, 3).join()})`;
      pen.strokeStyle = color;
      pen.fillStyle = color;
      pen.lineWidth = w;
      let i = 0;
      for (const [x, y, here] of drops(RULES, falls, wide / unit, high / unit, this.seconds)) {
        const at = [x0 + x * wide, y0 + y * high];
        pen.globalAlpha = falls.color[3] * solid * here;
        if (long > w) {
          pen.beginPath();
          pen.moveTo(at[0], at[1]);
          pen.lineTo(at[0] + lean[0], at[1] + lean[1]);
          pen.stroke();
        } else {
          const side = w * (i++ % 3 ? 1 : 0.6);
          pen.fillRect(Math.round(at[0]), Math.round(at[1]), side, side);
        }
      }
    }
  }
}
