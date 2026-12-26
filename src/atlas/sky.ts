// The sky over the whole map at one moment, cell by cell, for drawing the clouds and the rain. The weather itself is
// src/atlas/weather.ts. No screen code. A moment is a few thousand sums, so it can be worked out a few cells at a time.
import type { Point } from './model.ts';
import type { Climate, Kind, Weather, makeWeather } from './weather.ts';

/** How each weather looks: its cloud's colour, and how much of the ground it covers. The colours are Sinoi the Fisherman's (its weather.json, `clouds`). */
export const LOOK: Record<Kind, { cloud: [number, number, number]; covers: number }> = {
  clear: { cloud: [255, 255, 255], covers: 0 },
  cloudy: { cloud: [255, 255, 255], covers: 0.62 },
  rain: { cloud: [154, 163, 181], covers: 0.72 },
  storm: { cloud: [93, 101, 119], covers: 0.8 },
  fog: { cloud: [216, 221, 227], covers: 0.6 },
  snow: { cloud: [230, 236, 244], covers: 0.66 },
};
/** The look of a moment's weather. Rain in the fog is thicker than either, and as pale as the two together. */
export const lookOf = ({ kind, fog }: Pick<Weather, 'kind' | 'fog'>): (typeof LOOK)[Kind] => {
  const one = LOOK[kind],
    other = LOOK.fog;
  return fog && kind !== 'fog'
    ? {
        cloud: [0, 1, 2].map((i) => (one.cloud[i] + other.cloud[i]) / 2) as [number, number, number],
        covers: 1 - (1 - one.covers) * (1 - other.covers),
      }
    : one;
};
/** A cell is this wide on the map, and the grid goes this many cells past its edges, because clouds drift in. */
export const CELL = 40,
  PAST = 2;
/** Moments are this far apart, in half timehunks. What is drawn in between eases from one to the next. */
export const STEP = 2;

export interface Moment {
  step: number;
  kinds: Kind[];
  /** Red, green, blue and cover (0 to 1) of each cell, its edges softened. */ colours: Float32Array;
  done: number;
}

export class Sky {
  readonly wide: number;
  readonly high: number;
  private weather: ReturnType<typeof makeWeather>;
  private climateAt: (at: Point) => Climate;
  private size: Point;
  private climates: Climate[] = [];

  constructor(weather: ReturnType<typeof makeWeather>, size: Point, climateAt: (at: Point) => Climate) {
    this.weather = weather;
    this.size = size;
    this.climateAt = climateAt;
    this.wide = Math.ceil(size[0] / CELL) + 2 * PAST;
    this.high = Math.ceil(size[1] / CELL) + 2 * PAST;
  }
  /** Which moment a day is in: `step` counts from day 0. */
  static step(day: number): number {
    return Math.floor((day * 16) / STEP);
  }
  static day(step: number): number {
    return (step * STEP) / 16;
  }

  start(step: number): Moment {
    return { step, kinds: [], colours: new Float32Array(this.wide * this.high * 4), done: 0 };
  }
  /** Works out some more cells of a moment. True once all of them are there. */
  more(moment: Moment, cells = Infinity): boolean {
    const all = this.wide * this.high,
      { colours, kinds } = moment,
      hunks = moment.step * STEP,
      day = Math.floor(hunks / 16),
      hunk = hunks - day * 16;
    if (moment.done >= all) return true;
    const to = Math.min(all, moment.done + cells);
    for (let i = moment.done; i < to; i++) {
      const x = ((i % this.wide) - PAST + 0.5) * CELL,
        y = (Math.floor(i / this.wide) - PAST + 0.5) * CELL;
      const weather = this.weather.at(
        day,
        hunk,
        x,
        y,
        (this.climates[i] ??= this.climateAt([
          Math.min(this.size[0] - 1, Math.max(1, x)),
          Math.min(this.size[1] - 1, Math.max(1, y)),
        ])),
      );
      const { cloud, covers } = lookOf(weather);
      kinds[i] = weather.kind;
      for (let c = 0; c < 3; c++) colours[i * 4 + c] = cloud[c] * covers;
      colours[i * 4 + 3] = covers;
    }
    moment.done = to;
    if (to < all) return false;
    this.soften(colours);
    return true;
  }
  /** Rounds the corners off the cells: each takes a part of its neighbours, twice. The colours count by how thick the cloud is. */
  private soften(colours: Float32Array): void {
    const { wide, high } = this,
      next = new Float32Array(colours.length);
    for (let pass = 0; pass < 2; pass++)
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
      ]) {
        for (let y = 0; y < high; y++)
          for (let x = 0; x < wide; x++) {
            const here = (y * wide + x) * 4,
              back = (Math.max(0, y - dy) * wide + Math.max(0, x - dx)) * 4,
              on = (Math.min(high - 1, y + dy) * wide + Math.min(wide - 1, x + dx)) * 4;
            for (let c = 0; c < 4; c++)
              next[here + c] = (colours[back + c] + 2 * colours[here + c] + colours[on + c]) / 4;
          }
        colours.set(next);
      }
    for (let i = 0; i < colours.length; i += 4)
      if (colours[i + 3] > 0) for (let c = 0; c < 3; c++) colours[i + c] /= colours[i + 3];
  }
  /** The weather of the cell around a spot of the map. */
  kind(moment: Moment, [x, y]: Point): Kind {
    const i = Math.floor(x / CELL) + PAST,
      j = Math.floor(y / CELL) + PAST;
    return i < 0 || j < 0 || i >= this.wide || j >= this.high ? 'clear' : moment.kinds[j * this.wide + i];
  }
}

const WORDS: Record<Kind, string> = {
  clear: 'Clear',
  cloudy: 'Cloudy',
  rain: 'Rain',
  storm: 'Storm',
  fog: 'Fog',
  snow: 'Snow',
};
/** "Rain, 8 ºC", or "Rain and fog, 27 ºC" */
export const weatherWords = ({ kind, temp, fog }: Weather): string =>
  `${WORDS[kind]}${fog && kind !== 'fog' ? ' and fog' : ''}, ${Math.round(temp) || 0} ºC`.replace('-', '−');
