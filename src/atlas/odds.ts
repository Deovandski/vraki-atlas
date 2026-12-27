// How likely each weather is at a place on a day, and what came of it, for the Odds tab of the Climate/Weather page (Deovandski,
// 2026-12-27: "a tab under weather/climate that lets me see the odds like status chips and % on the weather map for the given day").
// The odds are weather/weather.json's. No screen code: `npm test` checks them against counted days.
import { KINDS, WET, type Maker, type Spot } from './climate.ts';
import { YEAR } from './clock.ts';
import type { Climate, Kind } from './weather.ts';

/** A day's weather is noon's. */
export const NOON = 8;
/** How many years are asked how much of the rain falls as snow. */
const ASKED = 2000;

/** The chance of each weather, 0 to 1, in the order of KINDS. Together they are 1. */
export type Odds = number[];

/** The coldest a place can be at noon that day, or a little colder. Only below the snow's degrees is it worth counting. */
const mayFreeze = (W: Maker, spot: Spot, day: number, snowAt: number): boolean => {
  const least = Math.min(
    ...Array.from(
      { length: 12 },
      (_, i) => W.at((day % YEAR) + i * 37 * YEAR, NOON, spot.x, spot.y, spot.climate).temp,
    ),
  );
  return least < snowAt + 14;
};

/**
 * The odds of a day. The rules say how likely rain and storms are; whether they fall as snow depends on the temperature, so that part is
 * counted on the same day of many years, with the warm or cool spell of the year that is asked about.
 */
export function oddsOf(W: Maker, spot: Spot, day: number, snowAt: number): Odds {
  const [clear, cloudy, rain, storm, fog] = W.odds(day, NOON, spot.climate),
    { x, y, climate } = spot;
  let snow = 0,
    icyRain = 0,
    icyStorm = 0;
  if (mayFreeze(W, spot, day, snowAt)) {
    const here = W.spell(day + NOON / 16, x, y),
      seen = { rain: 0, storm: 0, icyRain: 0, icyStorm: 0 };
    for (let i = 0; i < ASKED; i++) {
      const that = (day % YEAR) + i * YEAR,
        sky = W.below(W.fronts(that + NOON / 16, x, y));
      if (sky < 1 - rain - storm) continue;
      const stormy = sky >= 1 - storm,
        icy = W.at(that, NOON, x, y, climate).temp - W.spell(that + NOON / 16, x, y) + here <= snowAt;
      seen[stormy ? 'storm' : 'rain']++;
      if (icy) seen[stormy ? 'icyStorm' : 'icyRain']++;
    }
    icyRain = seen.rain ? (rain * seen.icyRain) / seen.rain : 0;
    icyStorm = seen.storm ? (storm * seen.icyStorm) / seen.storm : 0;
    snow = icyRain + icyStorm;
  }
  const by: Record<Kind, number> = { clear, cloudy, fog, rain: rain - icyRain, storm: storm - icyStorm, snow };
  return KINDS.map((k) => by[k]);
}

/** What the map's chips can be about: one weather, or anything that falls. */
export type Asked = Kind | 'wet';
/** The chance of what is asked. Where the fog never lifts, it is there on every day. */
export const chance = (odds: Odds, asked: Asked, climate: Pick<Climate, 'always_fog'>): number =>
  asked === 'wet'
    ? WET.reduce((n, k) => n + odds[KINDS.indexOf(k)], 0)
    : asked === 'fog' && climate.always_fog
      ? 1
      : odds[KINDS.indexOf(asked)];
/** Did it come? */
export const came = (day: { kind: Kind; fog: boolean }, asked: Asked): boolean =>
  asked === 'wet' ? WET.includes(day.kind) : asked === 'fog' ? day.fog : day.kind === asked;

/** "28%", and never 0% or 100% for what can happen or can fail to. */
export const percent = (n: number): string =>
  n <= 0 ? '0%' : n < 0.005 ? 'under 1%' : n > 0.995 && n < 1 ? 'over 99%' : `${Math.round(n * 100)}%`;

/** The climates over the map, for painting a day's weather: a letter for each cell, row by row. */
export interface ClimateGrid {
  cell: number;
  across: number;
  down: number;
  /** The climate of each letter, from "a". */
  climates: string[];
  rows: string[];
}
export const climateAt = (g: ClimateGrid, i: number, j: number): string => g.climates[g.rows[j].charCodeAt(i) - 97];
