// The parts of the files in world/ that the checks and the list of paths read. world/README.md says what each file is.
import type { WingaRule } from '../atlas/winga.ts';
import type { Point } from '../atlas/model.ts';

/** A place by its id, or a road circle by its number. */
export type End = string | number;
type Area = { id: string; zones?: string[]; towns?: string[] };
export interface Zone {
  id: string;
  kind: string;
  region: string;
  economy: string[];
  table?: string;
  hash: number;
  nature: number;
  bandits: number;
  shapes: Point[][];
}
export interface ZoneFile {
  size: Point;
  regions: Record<string, unknown>;
  zones: Zone[];
}
export interface World {
  size: Point;
  scale: { km_per_px: number };
  zones: { id: string }[];
  places: { id: string; name: string; kind: string; x: number; y: number; in?: string; off_map?: unknown }[];
  unnamed: { id: string; x: number; y: number }[];
  /** `boat` is where a boat is when it is at a circle that is drawn on land. */
  circles: { id: number; x: number; y: number; look: string; zone?: string; boat?: Point }[];
  routes: { from: string; to: string; ids: number[] }[];
  lanes: { from: string; to?: string; ids: number[] }[];
  /** The corners of a boat's way between two ends, by hand, where the map's picture hides the river. `dry` goes by land. */
  boat_ways: { id: string; points: Point[]; dry?: boolean }[];
  small_roads: { id: string; to: End }[];
  economy: { id: string }[];
  factions: {
    id: string;
    areas: { id: string; zones?: string[]; reach?: string[]; town?: string; village?: string }[];
  }[];
  danger: { places: Record<string, unknown> };
}
export interface Travel {
  fares: { main_roads: [string, string][] };
  ways: { id: string; land_only?: boolean }[];
  ashore: string[];
  private_only: { places: string[] };
  guild_rides: { id: string; name: string; house: string; stops?: Record<string, string>; roads: [string, string][] }[];
  crossings: { name: string; place: string; sides?: string[][]; runs?: { stops: string[][] } }[];
  winga_mail: WingaRule & {
    /** The circles farther than `shore_km` from land, where no Winga flies. */
    open_ocean: number[];
    shore_km: number;
    avoids: End[];
    goes_round: string[];
    flights: [End, End][];
    flight_px: number;
  };
}
export interface WaterRegions {
  regions: { id: string; zones: string[] }[];
}
export interface Habitats {
  areas: Area[];
  entries: { name: string; main: string[]; also: string[] }[];
}
export interface Calendar {
  months: { id: string; name: string; season: string; days: number }[];
  week: { id: string; name: string; embassies?: boolean }[];
}
/** From and to. */
type Span = [number, number];
export interface Creature {
  name: string;
  cm: Span;
  hours?: string[];
  best?: string[];
  seasons?: Record<string, number>;
  pearls?: Span;
  alive?: Span;
  source: string;
}
export interface Path {
  id: string;
  a: End;
  b: End;
  on: string;
  roads: string[];
  who: string[];
  zones: string[];
  points?: Point[];
  /** The way a boat takes, where the straight one goes ashore, and the numbers of the corners it reaches over land. */
  line?: Point[];
  dry?: number[];
}
export interface WorldFiles {
  world: World;
  zones: ZoneFile;
  waters: WaterRegions;
  habitats: Habitats;
  travel: Travel;
  calendar: Calendar;
  creatures: { creatures: Creature[] };
}
