// Day and night over the map and over a town, painted with everything that moves (life.ts). Deovandski, 2026-12-26: "put
// up an overlay of the day/night cycle on the world map", crossing it instead of one mask over the whole screen, and
// "Yes" to the same in the town pictures. How dark it is comes from the day alone (src/atlas/sun.ts). The sun and the
// moon themselves aren't drawn: "the timekeeper on the bottom left already shows the moon and day cycle".
import rules from '../../../daylight/daylight.json';
import { FLAME, FOST, hex } from '../../atlas/pixel/canvas.ts';
import { glow, night, sunOver, type Sun } from '../../atlas/sun.ts';
import type { Point } from '../../atlas/model.ts';
import type { Seen } from './details.ts';
import type { Painter } from './life.ts';
import { sceneOf, type SceneHost } from './scene.ts';

/** One cell of the shade, in pixels of the map. Between two cells the browser blends. */
const CELL = 32;
/** The night is drawn this much smaller than the screen: it has no edges to lose. */
const COARSE = 2;
const mix = (a: number, b: number, by: number): number => a + (b - a) * by;

/** Something that shines at night: where on the screen, and how far its light reaches, in pixels. */
export interface Lamp {
  at: Point;
  reach: number;
  /** How much of it there is, up to 1, which is also what it is when it isn't said. */
  strength?: number;
  /** It burns, as a campfire or a torch does. Everything else is a Fost stone, and white. */
  fire?: boolean;
}
const rgb = (colour: string): string => [16, 8, 0].map((by) => (hex(colour) >> by) & 255).join(', ');
/** A soft round spot of light, in one colour. */
function spotOf(colour: string): HTMLCanvasElement {
  const side = 64,
    out = document.createElement('canvas');
  out.width = side;
  out.height = side;
  const pen = out.getContext('2d')!,
    light = pen.createRadialGradient(side / 2, side / 2, 0, side / 2, side / 2, side / 2);
  light.addColorStop(0, `rgba(${colour}, 1)`);
  light.addColorStop(0.35, `rgba(${colour}, .6)`);
  light.addColorStop(1, `rgba(${colour}, 0)`);
  pen.fillStyle = light;
  pen.fillRect(0, 0, side, side);
  return out;
}

export class Daylight implements Painter {
  readonly place = 'last';
  /** How much of the night there is, up to 1. */
  private most: number;
  private app: SceneHost;
  private lamps: (seen: Seen) => Lamp[];
  private sun: Sun;
  /** Where the clock's place is: with one light for the whole map, it is the light of this spot. */
  private home: Point;
  private shade = document.createElement('canvas');
  private image: ImageData;
  private day = NaN;
  private dark = document.createElement('canvas');
  /** A lamp takes the night away around it, and leaves some of its own colour: white from a Fost stone, yellow from a fire
   *  (Deovandski, 2026-12-30: "make sure to switch over the light in the houses from yellow to white"). */
  private hole = spotOf('0, 0, 0');
  private white = spotOf(rgb(FOST));
  private warm = spotOf(rgb(FLAME));
  /** The moon's colour, which the World Lore gives the night too, as red, green and blue. */
  private green = [1, 3, 5].map((n) => parseInt(rules.moon.colour.slice(n, n + 2), 16));

  /** `lamps` is what shines on the screen right now. `thin` is for a map with lines and marks to read, which the night
   *  lies over: it is less dark there. */
  constructor(app: SceneHost, lamps: (seen: Seen) => Lamp[], thin = false) {
    const { size, places } = app.world,
      home = places.find((p) => p.id === rules.clock.place);
    this.app = app;
    this.most = thin ? 0.75 : 1;
    this.lamps = lamps;
    this.home = [Number(home?.x ?? size[0] / 2), Number(home?.y ?? size[1] / 2)];
    this.sun = sunOver(app.world);
    this.shade.width = Math.ceil(size[0] / CELL) + 1;
    this.shade.height = Math.ceil(size[1] / CELL) + 1;
    this.image = this.shade.getContext('2d')!.createImageData(this.shade.width, this.shade.height);
  }

  paint(pen: CanvasRenderingContext2D, seen: Seen, day: number, to: (at: Point) => Point): void {
    const scene = sceneOf(this.app);
    if (scene.inside || !(scene.world || scene.spot)) return;
    const { dark } = this,
      { clientWidth, clientHeight } = pen.canvas,
      w = Math.ceil(clientWidth / COARSE),
      h = Math.ceil(clientHeight / COARSE);
    if (!w || !h) return;
    if (dark.width !== w || dark.height !== h) {
      dark.width = w;
      dark.height = h;
    }
    const on = dark.getContext('2d')!,
      [x0, y0] = to(scene.from),
      [x1, y1] = to(scene.to);
    on.setTransform(1 / COARSE, 0, 0, 1 / COARSE, 0, 0);
    on.globalCompositeOperation = 'source-over';
    on.globalAlpha = 1;
    on.clearRect(0, 0, clientWidth, clientHeight);
    on.save();
    on.beginPath();
    on.rect(x0, y0, x1 - x0, y1 - y0);
    on.clip();
    if (scene.world) {
      if (day !== this.day) this.cast(day);
      this.day = day;
      const [left, top] = to([0, 0]),
        half = (CELL / 2) * seen.k;
      on.imageSmoothingEnabled = true;
      on.imageSmoothingQuality = 'high';
      on.drawImage(
        this.shade,
        left - half,
        top - half,
        this.shade.width * CELL * seen.k,
        this.shade.height * CELL * seen.k,
      );
    } else {
      const [r, g, b, a] = this.over(day)(scene.spot!);
      on.fillStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
      on.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    const now = this.sun.sun(day);
    for (const { at, reach, strength = 1, fire } of this.lamps(seen)) {
      const [x, y] = at,
        where: Point = scene.world ? [seen.x0 + x / seen.k, seen.y0 + y / seen.k] : scene.spot!,
        much = night(this.sun.seen(now, rules.mode.is === 'whole' ? this.home : where).height) * strength;
      if (much < 0.02) continue;
      for (const [light, how, solid] of [
        [this.hole, 'destination-out', 0.85],
        [fire ? this.warm : this.white, 'source-over', 0.3],
      ] as const) {
        on.globalCompositeOperation = how;
        on.globalAlpha = much * solid;
        on.drawImage(light, x - reach, y - reach, reach * 2, reach * 2);
      }
    }
    on.restore();
    pen.imageSmoothingEnabled = true;
    pen.globalAlpha = this.most;
    pen.drawImage(dark, 0, 0, w * COARSE, h * COARSE);
  }

  /** The colour of the light at a moment: red, green, blue, and how much of it lies over what is there. */
  private over(day: number): (at: Point) => [number, number, number, number] {
    const { sun, green } = this,
      { look, mode } = rules,
      s = sun.sun(day),
      m = sun.moon(day),
      lit = sun.lit(day);
    return (spot) => {
      const at = mode.is === 'whole' ? this.home : spot,
        { height } = sun.seen(s, at),
        dark = night(height),
        red = glow(height) * 0.34;
      let bright = 0;
      if (dark > 0) bright = lit * Math.min(1, Math.max(0, (sun.seen(m, at).height + 4) / 30));
      const deep = dark * mix(look.dark, look.moonlit, bright),
        all = red + deep * (1 - red);
      if (!all) return [0, 0, 0, 0];
      const [r, g, b] = green.map(
        (c, i) =>
          (look.glow[i] * red * (1 - deep) + c * mix(look.night, look.moonlight, bright) * deep) /
          (red * (1 - deep) + deep),
      );
      return [r, g, b, all];
    };
  }
  /** The shade of the whole map, a dot for each cell. */
  private cast(day: number): void {
    const { image, shade } = this,
      { data } = image,
      over = this.over(day);
    for (let j = 0, i = 0; j < shade.height; j++)
      for (let n = 0; n < shade.width; n++, i += 4) {
        const [r, g, b, a] = over([n * CELL, j * CELL]);
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = a * 255;
      }
    shade.getContext('2d')!.putImageData(image, 0, 0);
  }
}
