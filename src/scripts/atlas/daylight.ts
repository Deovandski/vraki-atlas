// Day and night over the world map, painted with everything that moves (life.ts). Deovandski, 2026-12-26: "put up an
// overlay of the day/night cycle on the world map", with the sun and the moon "tracking" instead of one mask over the
// whole screen. Where they are comes from the day alone (src/atlas/sun.ts). The sun and the moon stand at the edge of
// the map, on the side where somebody in the middle of it would see them.
import rules from '../../../daylight/daylight.json';
import { Sun, glow, night } from '../../atlas/sun.ts';
import type { Point } from '../../atlas/model.ts';
import type { App } from './app.ts';
import type { Seen } from './details.ts';
import type { Painter } from './life.ts';

/** One cell of the shade, in pixels of the map. Between two cells the browser blends. */
const CELL = 32;
const mix = (a: number, b: number, by: number): number => a + (b - a) * by;

export class Daylight implements Painter {
  readonly place = 'last';
  private app: Pick<App, 'world' | 'view'>;
  private sun: Sun;
  private noon: Point;
  private shade = document.createElement('canvas');
  private image: ImageData;
  private day = NaN;
  /** The moon's colour, which the World Lore gives the night too, as red, green and blue. */
  private green = [1, 3, 5].map((n) => parseInt(rules.moon.colour.slice(n, n + 2), 16));

  constructor(app: Pick<App, 'world' | 'view'>) {
    const { size, places, scale } = app.world,
      home = places.find((p) => p.id === rules.clock.place);
    this.app = app;
    this.noon = [Number(home?.x ?? size[0] / 2), Number(home?.y ?? size[1] / 2)];
    this.sun = new Sun(rules, this.noon[0], size[1], scale.km_per_px);
    this.shade.width = Math.ceil(size[0] / CELL) + 1;
    this.shade.height = Math.ceil(size[1] / CELL) + 1;
    this.image = this.shade.getContext('2d')!.createImageData(this.shade.width, this.shade.height);
  }

  paint(pen: CanvasRenderingContext2D, seen: Seen, day: number, to: (at: Point) => Point): void {
    if (this.app.view !== 'world') return;
    if (day !== this.day) this.cast(day);
    this.day = day;
    const { size } = this.app.world,
      [x0, y0] = to([0, 0]),
      [x1, y1] = to(size),
      half = (CELL / 2) * seen.k;
    pen.save();
    pen.beginPath();
    pen.rect(x0, y0, x1 - x0, y1 - y0);
    pen.clip();
    pen.imageSmoothingEnabled = true;
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(
      this.shade,
      x0 - half,
      y0 - half,
      this.shade.width * CELL * seen.k,
      this.shade.height * CELL * seen.k,
    );
    pen.restore();
    // The part of the map on the screen, with room for the clock and the buttons at the top and the words at the foot.
    const wide = pen.canvas.clientWidth,
      high = pen.canvas.clientHeight,
      left = Math.max(0, x0),
      right = Math.min(wide, x1),
      top = Math.max(60, y0),
      foot = Math.min(high - 40, y1);
    if (right - left < 160 || foot - top < 120) return;
    this.stand(pen, day, [left, top, right, foot]);
  }

  /** The shade of the whole map, a dot for each cell. */
  private cast(day: number): void {
    const { sun, image, shade } = this,
      { data } = image,
      { look, mode } = rules,
      s = sun.sun(day),
      m = sun.moon(day),
      lit = sun.lit(day);
    for (let j = 0, i = 0; j < shade.height; j++)
      for (let n = 0; n < shade.width; n++, i += 4) {
        const at: Point = mode.is === 'whole' ? this.noon : [n * CELL, j * CELL],
          { height } = sun.seen(s, at),
          dark = night(height),
          red = glow(height) * 0.34;
        let bright = 0;
        if (dark > 0) bright = lit * Math.min(1, Math.max(0, (sun.seen(m, at).height + 4) / 30));
        const deep = dark * mix(look.dark, look.moonlit, bright),
          all = red + deep * (1 - red);
        if (!all) {
          data[i + 3] = 0;
          continue;
        }
        for (let c = 0; c < 3; c++)
          data[i + c] =
            (look.glow[c] * red * (1 - deep) + this.green[c] * mix(look.night, look.moonlight, bright) * deep) /
            (red * (1 - deep) + deep);
        data[i + 3] = all * 255;
      }
    shade.getContext('2d')!.putImageData(image, 0, 0);
  }

  /** The sun and the moon, at the edge of what is on the screen. */
  private stand(pen: CanvasRenderingContext2D, day: number, box: [number, number, number, number]): void {
    const { sun } = this,
      { size } = this.app.world,
      middle: Point = rules.mode.is === 'whole' ? this.noon : [size[0] / 2, size[1] / 2],
      r = 13,
      room = r + 12;
    const at = (side: number): Point => {
      const [left, top, right, foot] = box,
        a = (side * Math.PI) / 180,
        wide = (right - left) / 2 - room,
        high = (foot - top) / 2 - room,
        // On a rounded frame, so neither ever jumps around a corner.
        by = 1 / Math.pow(Math.pow(Math.abs(Math.sin(a)), 6) + Math.pow(Math.abs(Math.cos(a)), 6), 1 / 6);
      return [(left + right) / 2 + Math.sin(a) * by * wide, (top + foot) / 2 - Math.cos(a) * by * high];
    };
    const m = sun.seen(sun.moon(day), middle),
      s = sun.seen(sun.sun(day), middle),
      up = (height: number): number => Math.min(1, Math.max(0, (height + 5) / 6));
    if (up(m.height) > 0) {
      // By day it is only a pale one.
      pen.globalAlpha = up(m.height) * mix(0.55, 1, night(s.height));
      this.moon(pen, at(m.side), r - 1, sun.age(day));
    }
    if (up(s.height) > 0) {
      pen.globalAlpha = up(s.height);
      const [x, y] = at(s.side),
        light = pen.createRadialGradient(x, y, r * 0.6, x, y, r * 2.2),
        low = glow(s.height);
      light.addColorStop(0, `rgba(255, ${Math.round(mix(222, 150, low))}, ${Math.round(mix(110, 60, low))}, .8)`);
      light.addColorStop(1, 'rgba(255, 200, 90, 0)');
      pen.fillStyle = light;
      pen.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);
      pen.fillStyle = low > 0.5 ? '#ff9d4a' : '#ffdf6b';
      pen.strokeStyle = 'rgba(120, 66, 10, .75)';
      pen.lineWidth = 1.5;
      pen.beginPath();
      pen.arc(x, y, r, 0, 7);
      pen.fill();
      pen.stroke();
    }
    pen.globalAlpha = 1;
  }
  /** A green moon with its phase. South of the equator the lit side of a growing moon is the left one. */
  private moon(pen: CanvasRenderingContext2D, [x, y]: Point, r: number, age: number): void {
    const grows = age < 0.5,
      bulge = Math.cos(age * 2 * Math.PI) * r;
    pen.fillStyle = '#12242a';
    pen.beginPath();
    pen.arc(x, y, r, 0, 7);
    pen.fill();
    pen.fillStyle = rules.moon.colour;
    pen.beginPath();
    pen.arc(x, y, r, Math.PI / 2, -Math.PI / 2, !grows);
    pen.ellipse(x, y, Math.abs(bulge), r, 0, -Math.PI / 2, Math.PI / 2, grows ? bulge > 0 : bulge < 0);
    pen.fill();
    pen.strokeStyle = 'rgba(214, 255, 222, .8)';
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.arc(x, y, r, 0, 7);
    pen.stroke();
  }
}
