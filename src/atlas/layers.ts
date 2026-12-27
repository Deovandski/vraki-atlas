// The layers of the map and the tabs of the panel: one line each, with everything the editor has to know about it. No
// screen code. A new one is one new line, so two pull requests that each add one don't meet: keep the lines A to Z by
// id (tools/test-tidy.ts checks it), and say where it is shown with `order`.

export interface Layer {
  id: string;
  title: string;
  /** Where it stands in the list, from the top. The tens leave room between two of them. */
  order: number;
  /** Where its switch is: on the world map only, or in a layout too. */
  view: 'both' | 'world';
  /** Off until somebody turns it on. */
  off?: true;
  /** It colours the whole map by the year of the slider. Its tab has the same id, and opening that puts the others away. */
  byYear?: true;
  /** It follows the map's clock (life.ts), which loads for it. */
  moves?: true;
  /** Only in the Atlas itself: a map on another website never has it (src/shared-map/). */
  own?: true;
  /** Only on another website: the Atlas's own list doesn't offer it. */
  elsewhere?: true;
}
export interface Tab {
  id: string;
  title: string;
  order: number;
  /** The id of the number beside its name, which main.ts fills in. */
  count?: string;
}

const inOrder = <T extends { order: number }>(all: T[]): T[] => all.sort((a, b) => a.order - b.order);

// prettier-ignore
export const LAYERS: readonly Layer[] = inOrder<Layer>([
  { id: 'bahyum-meter', title: 'Bahyum-meter, at the Moody Castle up close', order: 180, view: 'both', own: true },
  { id: 'banners', title: 'Banners and city names', order: 5, view: 'world', off: true, elsewhere: true },
  { id: 'cities', title: 'Cities', order: 10, view: 'world' },
  { id: 'creatures', title: 'Creatures and plants, one at a time', order: 78, view: 'world', off: true },
  { id: 'danger', title: 'Danger and encounters, by year', order: 90, view: 'world', off: true, byYear: true },
  { id: 'daylight', title: 'Day and night', order: 160, view: 'both', moves: true },
  { id: 'districts', title: 'Districts', order: 55, view: 'both', off: true },
  { id: 'economy', title: 'Economic regions', order: 74, view: 'world', off: true },
  { id: 'factions', title: 'Factions, by year', order: 80, view: 'world', off: true, byYear: true },
  { id: 'flingas', title: 'Flingas', order: 110, view: 'world', moves: true },
  { id: 'landmarks', title: 'Landmarks in cities', order: 50, view: 'world' },
  { id: 'lands', title: 'Land regions', order: 76, view: 'world', off: true },
  { id: 'measures', title: 'Distances and heights', order: 68, view: 'world', off: true },
  { id: 'notes', title: 'Notes', order: 100, view: 'both', own: true },
  { id: 'numbers', title: 'Circle numbers, also from far away', order: 62, view: 'world', off: true, elsewhere: true },
  { id: 'people', title: 'People in the towns', order: 140, view: 'both', moves: true },
  { id: 'pois', title: 'Points of interest', order: 40, view: 'world' },
  { id: 'roads', title: 'Roads and circles', order: 60, view: 'both', off: true },
  { id: 'seasons', title: 'Seasons', order: 145, view: 'both', moves: true },
  { id: 'small-roads', title: 'Small roads to villages', order: 65, view: 'both', off: true },
  { id: 'time-keeper', title: 'Time Keeper', order: 170, view: 'both', own: true },
  { id: 'traders', title: 'Traders', order: 130, view: 'world', moves: true },
  { id: 'unnamed', title: 'Unnamed villages (?)', order: 30, view: 'world' },
  { id: 'villages', title: 'Villages', order: 20, view: 'world' },
  { id: 'water', title: 'Water regions', order: 72, view: 'world', off: true },
  { id: 'weather', title: 'Weather', order: 150, view: 'both', moves: true },
  { id: 'wingas', title: 'Wingas', order: 120, view: 'world', moves: true },
  { id: 'zones', title: 'Zones', order: 70, view: 'world', off: true },
]);

// prettier-ignore
export const TABS: readonly Tab[] = inOrder<Tab>([
  { id: 'add', title: 'Add', order: 50, count: 'n-waiting' },
  { id: 'backers', title: 'Backers', order: 40 },
  { id: 'changes', title: 'Changes', order: 70, count: 'n-changes' },
  { id: 'danger', title: 'Danger', order: 30 },
  { id: 'factions', title: 'Factions', order: 20 },
  { id: 'layers', title: 'Layers', order: 10 },
  { id: 'selected', title: 'Selected', order: 60 },
]);

/** The layers that colour the map by the year of the slider. */
export const BY_YEAR: readonly string[] = LAYERS.filter((l) => l.byYear).map((l) => l.id);

/** The layers that move, or that the map's clock decides about. */
export const MOVING: readonly string[] = LAYERS.filter((l) => l.moves).map((l) => l.id);

/** What a browser remembers about the layers: which ones were on. Until 2026-12-26 it was the ones that were off, and
 *  the factions and the danger each had a word of their own. */
export interface SavedLayers {
  layers?: Record<string, boolean>;
  hidden?: string[];
  factions?: boolean;
  danger?: boolean;
}
/** The layers that are off, for a browser that remembers `saved`. One it has never seen is as its line says. */
export function hiddenLayers(saved: SavedLayers = {}): Set<string> {
  const { layers, hidden } = saved;
  const on = ({ id, off, byYear, elsewhere }: Layer): boolean => {
    if (elsewhere) return false;
    if (layers) return layers[id] ?? !off;
    if (byYear) return !!saved[id as 'factions' | 'danger'];
    return Array.isArray(hidden) ? !hidden.includes(id) : !off;
  };
  return new Set(LAYERS.filter((l) => !on(l)).map((l) => l.id));
}
/** The same the other way round, to save it. */
export const savedLayers = (hidden: Set<string>): SavedLayers => ({
  layers: Object.fromEntries(LAYERS.map(({ id }) => [id, !hidden.has(id)])),
});
