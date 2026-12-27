// The light way to show the weather: a sign over each city, and close by only a little rain or snow (Deovandski,
// 2026-12-27). The numbers are weather/light.json, and which weather it is comes from weather.ts. No screen code:
// src/scripts/atlas/light-weather.ts draws it here, and weather/light_weather.gd takes the same steps for the games.
import type { Point } from './model.ts';
import type { Kind } from './weather.ts';

type Four = [r: number, g: number, b: number, solid: number];
export interface Falls {
  every: number;
  speed: number;
  drift: number;
  size: Point;
  sway: number;
  color: Four;
}
export type Shape =
  ['dot', string, number, number, number] | ['line', string, number, ...number[]] | ['fill', string, ...number[]];
export interface LightRules {
  format: number;
  spans: number[];
  least: number;
  near: Point;
  edge: number;
  chip: { size: number; above: number; fill: string; rim: string };
  falls: Partial<Record<Kind, Falls>>;
  haze: Partial<Record<Kind, Four>>;
  signs: Record<Kind, Shape[]>;
  examples: [number, number, number, number][];
}

/** How many days a sign stays, when a day takes this many seconds. */
export const spanOf = ({ spans, least }: LightRules, seconds: number): number =>
  spans.find((s) => s * seconds >= least) ?? spans.at(-1)!;
/** The day whose noon the signs show now. */
export function shownDay(rules: LightRules, day: number, seconds: number): number {
  const span = spanOf(rules, seconds);
  return Math.floor(day / span) * span + Math.floor(span / 2);
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** How much rain a town has when its picture is this wide on the screen: none from afar. */
export const nearness = ({ near }: LightRules, wide: number): number => smooth(near[0], near[1], wide);
/** How much there is at a spot of the picture (0 to 1 both ways): it fades out as the picture does (`fade` in towns.ts). */
export const inside = ({ edge }: LightRules, x: number, y: number): number =>
  smooth(0, edge, 1 - ((x * 2 - 1) ** 4 + (y * 2 - 1) ** 4) ** 0.25);

/** A drop: its spot in the picture, 0 to 1 both ways, and how much of it there is. */
export type Drop = [x: number, y: number, much: number];
/** The most drops one town has, so that a large screen stays quick. */
export const MOST = 260;
const part = (n: number): number => n - Math.floor(n);
/** What falls on a picture of this size after so many seconds. It keeps its place in the picture while the map zooms. */
export function* drops(rules: LightRules, falls: Falls, wide: number, high: number, seconds: number): Generator<Drop> {
  const all = Math.min(MOST, Math.floor((wide * high) / falls.every));
  for (let i = 0; i < all; i++) {
    const own = 0.8 + 0.1 * (i % 5),
      y = part(i * 0.754878 + seconds * falls.speed * own),
      x = part(i * i * 0.618034 + seconds * falls.drift * own + Math.sin(seconds * 0.8 + i) * falls.sway),
      much = inside(rules, x, y);
    if (much > 0.02) yield [x, y, much];
  }
}

/** A sign as SVG, on a field from -8 to 8 both ways. */
export function signMarkup(shapes: readonly Shape[]): string {
  const pairs = (n: number[]): string => n.map((v, i) => (i % 2 ? `${v} ` : `${v},`)).join('');
  return shapes
    .map((shape) => {
      if (shape[0] === 'dot') return `<circle cx="${shape[2]}" cy="${shape[3]}" r="${shape[4]}" fill="${shape[1]}"/>`;
      if (shape[0] === 'fill')
        return `<polygon points="${pairs(shape.slice(2) as number[]).trim()}" fill="${shape[1]}"/>`;
      return `<polyline points="${pairs(shape.slice(3) as number[]).trim()}" fill="none" stroke="${shape[1]}" stroke-width="${shape[2]}" stroke-linecap="round"/>`;
    })
    .join('');
}
