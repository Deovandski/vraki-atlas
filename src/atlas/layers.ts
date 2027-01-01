// The layers of the map and the tabs of the panel: one line each, with everything the editor has to know about it. No
// screen code. A new one is one new line, so two pull requests that each add one don't meet: keep the lines A to Z by
// id (tools/test-tidy.ts checks it), and say where it is shown with `order`.

export interface Layer {
  id: string;
  title: string;
  /** Where it stands in the list, from the top. The tens leave room between two of them. */
  order: number;
  /** The group its switch is in (layer-groups.ts). */
  group: GroupId;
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
  /** It came after 2026-12-26, so a browser that kept its layers the old way has never seen it. */
  later?: true;
}
/** The groups of the layers. What they are called, and what is in the panel beside the layers, is in layer-groups.ts. */
export type GroupId = 'places' | 'ways' | 'colour' | 'moves' | 'sky';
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
  { id: 'bahyum-meter', title: 'Bahyum-meter, at the Moody Castle up close', order: 180, group: 'sky', view: 'both', own: true },
  { id: 'banners', title: 'Banners and city names', order: 5, group: 'places', view: 'world', off: true, elsewhere: true },
  { id: 'cities', title: 'Cities', order: 10, group: 'places', view: 'world' },
  { id: 'creatures', title: 'Creatures and plants, one at a time', order: 78, group: 'colour', view: 'world', off: true },
  { id: 'danger', title: 'Danger and encounters, by year', order: 90, group: 'colour', view: 'world', off: true, byYear: true },
  { id: 'daylight', title: 'Day and night', order: 160, group: 'sky', view: 'both', moves: true },
  { id: 'districts', title: 'Districts', order: 55, group: 'places', view: 'both', off: true },
  { id: 'economy', title: 'Economic regions', order: 74, group: 'colour', view: 'world', off: true },
  { id: 'elevation', title: 'Heights and depths', order: 71, group: 'colour', view: 'world', off: true, own: true, later: true },
  { id: 'factions', title: 'Factions, by year', order: 80, group: 'colour', view: 'world', off: true, byYear: true },
  { id: 'flingas', title: 'Flingas', order: 110, group: 'moves', view: 'world', moves: true },
  { id: 'landmarks', title: 'Landmarks in cities', order: 50, group: 'places', view: 'world' },
  { id: 'lands', title: 'Land regions', order: 76, group: 'colour', view: 'world', off: true },
  { id: 'mail-ways', title: 'Mail ways and rest stops', order: 67, group: 'ways', view: 'world', off: true, own: true, later: true },
  { id: 'measures', title: 'Distances and heights', order: 68, group: 'ways', view: 'world', off: true },
  { id: 'models', title: '3D models', order: 53, group: 'places', view: 'both', off: true, own: true, later: true },
  { id: 'notes', title: 'Notes', order: 100, group: 'places', view: 'both', own: true },
  { id: 'numbers', title: 'Circle numbers, also from far away', order: 62, group: 'ways', view: 'world', off: true, later: true },
  { id: 'people', title: 'People in the towns', order: 140, group: 'moves', view: 'both', moves: true },
  { id: 'pois', title: 'Points of interest', order: 40, group: 'places', view: 'world' },
  { id: 'roads', title: 'Roads and circles', order: 60, group: 'ways', view: 'both', off: true },
  { id: 'seasons', title: 'Seasons', order: 145, group: 'sky', view: 'both', moves: true },
  { id: 'shops', title: 'Shops and markets', order: 52, group: 'places', view: 'world', off: true, own: true, later: true },
  { id: 'small-roads', title: 'Small roads to villages', order: 65, group: 'ways', view: 'both', off: true },
  { id: 'time-keeper', title: 'Time Keeper', order: 170, group: 'sky', view: 'both', own: true },
  { id: 'traders', title: 'Traders', order: 130, group: 'moves', view: 'world', moves: true },
  { id: 'trip-planner', title: 'Trip planner', order: 69, group: 'ways', view: 'world', off: true, own: true, later: true },
  { id: 'unnamed', title: 'Unnamed villages (?)', order: 30, group: 'places', view: 'world' },
  { id: 'villages', title: 'Villages', order: 20, group: 'places', view: 'world' },
  { id: 'water', title: 'Water regions', order: 72, group: 'colour', view: 'world', off: true },
  { id: 'weather', title: 'Weather', order: 150, group: 'sky', view: 'both', moves: true },
  { id: 'wingas', title: 'Wingas', order: 120, group: 'moves', view: 'world', moves: true },
  { id: 'zones', title: 'Zones', order: 70, group: 'colour', view: 'world', off: true },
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
  const on = ({ id, off, byYear, elsewhere, later }: Layer): boolean => {
    if (elsewhere) return false;
    if (layers) return layers[id] ?? !off;
    if (later) return !off;
    if (byYear) return !!saved[id as 'factions' | 'danger'];
    return Array.isArray(hidden) ? !hidden.includes(id) : !off;
  };
  return new Set(LAYERS.filter((l) => !on(l)).map((l) => l.id));
}
/** The same the other way round, to save it. */
export const savedLayers = (hidden: Set<string>): SavedLayers => ({
  layers: Object.fromEntries(LAYERS.map(({ id }) => [id, !hidden.has(id)])),
});
