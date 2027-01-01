// What the parts of the editor share.
import type { Drag } from '../../components/reusable/pan-zoom.ts';
import type { View } from '../../atlas/actions.ts';
import type { Show, WorldEvent } from '../../atlas/factions.ts';
import type { SmallRoad } from '../../atlas/gates.ts';
import type { Go } from '../../atlas/enter.ts';
import type { Second } from '../../atlas/pixel/inside.ts';
import type { Looks } from '../../atlas/pixel/view.ts';
import type { Details, Kind } from '../../atlas/towns.ts';
import type { Atlas, Item, Key, Point } from '../../atlas/model.ts';
import type { Travel } from '../../atlas/travel.ts';

export interface Route {
  from: string;
  to: string;
  ids: number[];
  circles: number;
}
export interface World {
  places: Item[];
  unnamed: Item[];
  circles: Item[];
  routes: Route[];
  lanes: Route[];
  looks: Record<string, string>;
  /** The small roads to the villages no road between towns reaches. */
  small_roads?: SmallRoad[];
  danger?: { places?: Record<string, { r: number }> };
  zones?: { id: string; table: string }[];
  scale: { km_per_px: number };
  pictures: { plain: string };
  size: Point;
}
export interface Official {
  repo: string;
  commit: string;
  pictures: Record<string, { file: string; size: Point }>;
  sketch: { size: Point; tile: number };
}

/** What the next press on the map does. A spot is done at once; a shape takes a corner per press until it's finished, and a
 *  brush works until it is put away. */
export type Armed =
  | { kind: 'spot'; words: string; put: (at: Point) => void }
  | { kind: 'brush'; words: string; put: (at: Point) => void; grab: (from: Point) => Drag }
  | { kind: 'shape'; words: string; closed: boolean; points: Point[]; finish: (points: Point[]) => void };

/** How a map behaves on another website (src/shared-map/). */
export interface Guest {
  /** The clock shows while something on the map moves. Without it the map stands still, on `day`. */
  clock: boolean;
  /** The Vraki day it shows (src/atlas/clock.ts). Left out: today's date, in the novels' year. */
  day?: number;
  /** Whether the wheel zooms now, or scrolls the page the map is in. */
  wheel: () => boolean;
  /** The map was pressed there, on this item or on nothing. */
  press: (key: Key | null, at: Point) => void;
}

export interface App {
  atlas: Atlas;
  world: World;
  /** The travel rules (world/travel.json). */
  travel: Travel;
  official: Official;
  base: string;
  view: View;
  selected: Key | null;
  corner: string | null;
  armed: Armed | null;
  /** How high the towns are, once the heights are loaded (elevation.ts). */
  heights?: {
    townHeight: (id: string) => { own: number | null; ground: number } | null;
    setTown: (id: string, metres: number | null) => void;
  };
  /** Layers that are off. */
  hidden: Set<string>;
  /** Everything that moves on the map was stopped (life.ts), and stays so on the next visit. */
  still: boolean;
  /** How many seconds a day on the map takes (src/atlas/pace.ts). */
  pace: number;
  background: 'plain' | 'sketch' | 'none';
  /** The Detailed View: which kind of picture the cities and villages have, on the world map and under a layout ('pixel', 'pixel-illustrators', …), or 'none'. */
  detail: string;
  /** Its switch, on the world map: the pictures come into view with the zoom, as in The Lenders of Vraki, or are there at every zoom. */
  zooming: 'dynamic' | 'static';
  /** How the Weather layer shows it: clouds, rain and snow over everything, or the light way (light-weather.ts). */
  weather: 'full' | 'light';
  /** How much snow lies, 0 to 1, when somebody said so. Otherwise it is what the weather brings. */
  snow?: number | null;
  details: Details;
  /** The kinds of picture, and whether the one that is shown is pixel art: the drawn pictures, or the illustrators' over them. */
  kinds: Kind[];
  readonly pixel: boolean;
  /** The pictures that go over the drawn ones, whole, by kind and then by view: for a layout and a second view. */
  whole: Record<string, Record<string, string>>;
  /** The second views (drafts/sides.json), and the one that is shown in place of the layout: only to look at, nothing in it moves. */
  second: Second;
  side: string | null;
  /** How towns look in their pixel pictures (drafts/pixel.json). */
  looks: Looks;
  zoneBy: string;
  year: number | null;
  /** The factions: the slider's year, what is shown, and which faction, ground and event are open. */
  history: {
    year: number;
    show: Show;
    faction: string | null;
    ground: string | null;
    event: string | null;
    world: WorldEvent[];
  };
  /** The Danger panel: what the map shows (a kind of danger, a chance, or an event of danger/encounters.json), the season, and the circle, zone or city that is open. */
  danger: { show: string; season: string; ground: string | null };
  /** The regions: which kind of land is shown, and which creature or plant (draw-regions.ts); and which type of shop, or
   *  nothing for all of them (draw-shops.ts); and the same for the 3D models (draw-models.ts). */
  region: { land: string; creature: string; shop?: string; model?: string };
  /** The Backers panel: the one that is open, and the lane that is shown. */
  game: { backer: string | null; lane: string };
  /** The Factions or the Danger panel is open, so a press on the map picks a zone, a city or a circle for it. */
  readonly picking: boolean;
  pick(ground: string | null): void;
  /** Something asked where a spot is, such as the trip planner: the next press on the world map answers it. */
  asked?: ((key: Key | null, at: Point) => void) | null;
  select(key: Key | null, how?: { go?: boolean; panel?: boolean }): void;
  /** The icons a press goes in at. None while the Detailed View is off: a press then selects, as everything else does. */
  readonly ways: ReadonlyMap<Key, Go>;
  /** Goes in where an icon leads, coming closer first on the world map. */
  goIn(go: Go): void;
  /** Opens a map: `side` is one of its second views, null its layout, and left out the one it opens with. */
  open(view: View, side?: string | null): void;
  /** Opens one of the views of a place: a second one, or its main one. A building many towns have is opened in `place`. */
  enter(view: string, place?: string): void;
  arm(armed: Armed | null): void;
  /** Say something in the line under the map. */
  say(words: string): void;
  redraw(): void;
  /** Remember how the map looks in this browser. */
  keepLook(): void;
  /** Set on another website. In the Atlas itself there is none. */
  guest?: Guest;
}
