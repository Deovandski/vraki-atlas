// What the parts of the editor share.
import type { View } from '../../atlas/actions.ts';
import type { Atlas, Item, Key, Point } from '../../atlas/model.ts';

export interface Route { from: string; to: string; ids: number[]; circles: number }
export interface World { places: Item[]; unnamed: Item[]; circles: Item[]; routes: Route[]; lanes: Route[]; looks: Record<string, string>; scale: { km_per_px: number }; pictures: { plain: string; names: string }; size: Point }
export interface Official { repo: string; commit: string; pictures: Record<string, { file: string; size: Point }>; sketch: { size: Point; tile: number } }

/** What the next press on the map does. A spot is done at once; a shape takes a corner per press until it's finished. */
export type Armed =
  | { kind: 'spot'; words: string; put: (at: Point) => void }
  | { kind: 'shape'; words: string; closed: boolean; points: Point[]; finish: (points: Point[]) => void };

export interface App {
  atlas: Atlas;
  world: World;
  official: Official;
  base: string;
  view: View;
  selected: Key | null;
  corner: string | null;
  armed: Armed | null;
  /** Layers that are off. */
  hidden: Set<string>;
  background: 'plain' | 'names' | 'sketch' | 'none';
  zoneBy: string;
  year: number | null;
  select(key: Key | null, how?: { go?: boolean; panel?: boolean }): void;
  open(view: View): void;
  arm(armed: Armed | null): void;
  /** Say something in the line under the map. */
  say(words: string): void;
  redraw(): void;
}
