// What the Climate page needs from the official map, and its graphs' numbers, worked out once at the build from weather/weather.json.
import fs from 'node:fs';
import { covers } from '../atlas/actions';
import {
  SPAN,
  placeClimate,
  placeWinds,
  regionYear,
  windMap,
  type PlaceClimate,
  type Spot,
  type WindMap,
  type Winds,
} from '../atlas/climate';
import { END, NOW, START } from '../atlas/factions';
import type { Ground } from '../atlas/ground';
import { makeWeather, type WeatherData } from '../atlas/weather';

type Point = [number, number];
interface Zone {
  id: string;
  region: string;
  kind: string;
  label: Point;
  shapes: Point[][];
}
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;
const data = read<WeatherData>('weather/weather.json'),
  ground = read<Ground>('weather/ground.json'),
  W = makeWeather(data, ground);
const world = read<{ places: { id: string; name: string; kind: string; x?: number; y?: number }[] }>(
  'public/data/world-map.json',
);
const map = read<{ zones: Zone[]; regions: Record<string, string> }>('public/data/zones.json');
export const LAST = NOW;

/** `kingdom` is one of the Four Kingdoms. `zone` is where it lies, for its climate. */
export interface Town {
  id: string;
  name: string;
  kingdom: boolean;
  zone: string;
  x: number;
  y: number;
  climate: string;
  /** The fog never lifts there. */
  foggy: boolean;
}
/** A region of the map. Its spots are the middles of its zones. */
export interface Region {
  id: string;
  name: string;
  water: boolean;
  spots: { zone: string; x: number; y: number }[];
}

const FOUR = ['freeish', 'gandew', 'sanbi', 'tolerideme'];
const byName = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, 'en');
const zoneAt = (at: Point): string => map.zones.find((z) => covers(z.shapes, at))?.id ?? '';
const climateOf = (id: string, zone: string) =>
  data.places[id] || W.zoneClimate[zone] ? W.place(id, zone) : W.climate('coast');

export const towns: Town[] = world.places
  .filter((p) => p.kind === 'city' && p.x !== undefined && p.y !== undefined)
  .map((p) => {
    const x = p.x!,
      y = p.y!,
      zone = zoneAt([x, y]);
    const { name: climate, always_fog: foggy = false } = climateOf(p.id, zone);
    return { id: p.id, name: p.name, kingdom: FOUR.includes(p.id), zone, x, y, climate, foggy };
  })
  .sort(byName);
export const regions: Region[] = Object.entries(map.regions)
  .map(([id, name]) => {
    const mine = map.zones.filter((z) => z.region === id);
    return {
      id,
      name,
      water: mine.some((z) => z.kind === 'salt' || z.kind === 'fresh'),
      spots: mine.map((z) => ({ zone: z.id, x: z.label[0], y: z.label[1] })),
    };
  })
  .filter((r) => r.spots.length)
  .sort(byName);

/** `ages` are the first and the last year the Atlas knows. */
export interface ClimateTable {
  last: number;
  span: number;
  ages: [number, number];
  /** `winds` are those of the four seasons. */
  towns: (Town & PlaceClimate & { winds: Winds[] })[];
  regions: (Region & { years: { mean: number; wet: number }[] })[];
  wind: WindMap;
  /** The mountains, for the wind of one day. */
  ground: Ground;
}
let made: ClimateTable | undefined;
export function table(): ClimateTable {
  return (made ??= {
    last: LAST,
    span: SPAN,
    ages: [START, END],
    towns: towns.map((t) => ({
      ...t,
      ...placeClimate(W, { x: t.x, y: t.y, climate: climateOf(t.id, t.zone) }, LAST),
      winds: placeWinds(W, t.x, t.y, LAST),
    })),
    regions: regions.map((r) => {
      const spots: Spot[] = r.spots.map((s) => ({ ...s, climate: climateOf('', s.zone) }));
      return { ...r, years: Array.from({ length: SPAN }, (_, i) => regionYear(W, spots, LAST - SPAN + 1 + i)) };
    }),
    wind: windMap(W, LAST),
    ground,
  });
}
