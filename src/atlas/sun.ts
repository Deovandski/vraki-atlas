// Where the sun and the moon are over a spot of the map, from the day alone. No screen code: src/scripts/atlas/
// daylight.ts draws it. The numbers, and where each comes from, are in daylight/daylight.json, and the steps are
// explained in daylight/README.md. Angles are in degrees.
import rules from '../../daylight/daylight.json' with { type: 'json' };
import type { Item, Point } from './model.ts';
import { YEAR, dateOf } from './clock.ts';

export interface SunRules {
  mode: { is: string };
  planet: { km_around: number; middle_south: number; tilt: number };
  midsummer: { of: number };
  moon: { days: number; full: { year: number; of: number }; colour: string };
  look: { dark: number; moonlit: number; night: number; moonlight: number; glow: number[] };
}
export interface Spot {
  /** Degrees above the horizon, and below it with a minus. */ height: number;
  /** Which way to look: 0 is north, 90 east, 180 south, 270 west. */ side: number;
}
/** What is the same all over the map at one moment. */
export interface Moment {
  /** How far the sun is past its highest point, over the clock's place. */ hour: number;
  /** How far south of the equator it stands. */ south: number;
}

const RAD = Math.PI / 180;
const turn = (degrees: number): number => ((degrees % 360) + 360) % 360;

export class Sun {
  readonly rules: SunRules;
  /** Degrees for one pixel of the map, across and down. */
  readonly across: number;
  readonly down: number;
  private middle: number;
  private noon: number;

  /** `noon` is how far from the left the clock's place is, `high` how high the map is, both in the map's pixels. */
  constructor(rules: SunRules, noon: number, high: number, kmPerPx: number) {
    this.rules = rules;
    this.noon = noon;
    this.middle = high / 2;
    this.down = (kmPerPx * 360) / rules.planet.km_around;
    this.across = this.down / Math.cos(rules.planet.middle_south * RAD);
  }
  /** How far south a row of the map lies. */
  south(y: number): number {
    return this.rules.planet.middle_south + (y - this.middle) * this.down;
  }
  /** How far south of the equator something stands that is `on` degrees past the sun's midsummer place. */
  private leans(on: number): number {
    return Math.asin(Math.sin(this.rules.planet.tilt * RAD) * Math.cos(on * RAD)) / RAD;
  }
  private season(day: number): number {
    const { of, time } = dateOf(day);
    return ((of + time - (this.rules.midsummer.of - 1)) / YEAR) * 360;
  }
  sun(day: number): Moment {
    return { hour: (dateOf(day).time - 0.5) * 360, south: this.leans(this.season(day)) };
  }
  /** Where the moon is in its month, 0 to 1: 0 is new, a half is full. Before the half it grows. */
  age(day: number): number {
    const { days, full } = this.rules.moon,
      since = day - (full.year * YEAR + full.of - 1);
    return (((since / days + 0.5) % 1) + 1) % 1;
  }
  /** The part of the moon that is lit, 0 to 1. */
  lit(day: number): number {
    return (1 - Math.cos(this.age(day) * 2 * Math.PI)) / 2;
  }
  /** The moon follows the sun over the sky, later every day, and a full one stands opposite the sun. */
  moon(day: number): Moment {
    const behind = this.age(day) * 360;
    return { hour: this.sun(day).hour - behind, south: this.leans(this.season(day) + behind) };
  }
  /** Where something stands in the sky of a spot of the map. With `whole`, every spot has the clock's place's hour. */
  seen({ hour, south }: Moment, [x, y]: Point): Spot {
    const at = this.south(y) * RAD,
      h = (hour + (x - this.noon) * this.across) * RAD,
      s = south * RAD;
    const up = Math.sin(at) * Math.sin(s) + Math.cos(at) * Math.cos(s) * Math.cos(h),
      north = Math.sin(at) * Math.cos(s) * Math.cos(h) - Math.cos(at) * Math.sin(s),
      east = -Math.cos(s) * Math.sin(h);
    return { height: Math.asin(Math.max(-1, Math.min(1, up))) / RAD, side: turn(Math.atan2(east, north) / RAD) };
  }
  /** When the sun comes up and goes down at a spot on a day, in days past midnight on the clock, or nothing where it
   *  doesn't. East of the clock's place that can be before the clock says so. */
  risesAndSets(day: number, [x, y]: Point): [number, number] | null {
    const { south } = this.sun(Math.floor(day) + 0.5),
      at = this.south(y) * RAD,
      cos = (Math.sin(-0.833 * RAD) - Math.sin(at) * Math.sin(south * RAD)) / (Math.cos(at) * Math.cos(south * RAD));
    if (cos < -1 || cos > 1) return null;
    const half = Math.acos(cos) / RAD / 360,
      noon = 0.5 - ((x - this.noon) * this.across) / 360;
    return [noon - half, noon + half];
  }
}

/** The sun and the moon over the world map, by the clock of the place in daylight.json. */
export function sunOver(world: { size: Point; places: Item[]; scale: { km_per_px: number } }): Sun {
  const home = world.places.find((p) => p.id === rules.clock.place);
  return new Sun(rules, Number(home?.x ?? world.size[0] / 2), world.size[1], world.scale.km_per_px);
}

const ease = (n: number): number => {
  const c = Math.min(1, Math.max(0, n));
  return c * c * (3 - 2 * c);
};
/** How much of the night there is with the sun this high: none from 4 degrees up, all of it from 10 below. */
export const night = (height: number): number => ease((4 - height) / 14);
/** How much of the red of a sunrise or a sunset there is. */
export const glow = (height: number): number => ease(1 - Math.abs(height + 1) / 9);
