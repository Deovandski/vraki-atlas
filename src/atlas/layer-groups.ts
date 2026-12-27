// The groups that the layers of the map stand in, for the Layers panel (src/scripts/atlas/layer-groups.ts) and for the
// Layers menu of the map on other websites (src/shared-map/). Which group a layer is in is on its own line in layers.ts.
// No screen code.
import { LAYERS, type GroupId, type Layer } from './layers.ts';

export interface Group {
  id: GroupId;
  title: string;
}
/** From the top. Above them the panel has the pictures, which aren't layers. */
export const GROUPS: readonly Group[] = [
  { id: 'places', title: 'Places' },
  { id: 'ways', title: 'Roads and travel' },
  { id: 'colour', title: 'Colours over the map' },
  { id: 'moves', title: 'What moves' },
  { id: 'sky', title: 'Seasons, sky and time' },
];
/** The layers of a group, in their own order. */
export const layersOf = (group: GroupId): Layer[] => LAYERS.filter((l) => l.group === group);
/** The layers that colour the ground. One at a time, unless somebody wants more. */
export const COLOURS: readonly string[] = layersOf('colour').map((l) => l.id);

/** What a layer is called where the group already says the rest. */
export const SHORT: Record<string, string> = {
  'bahyum-meter': 'Bahyum-meter',
  creatures: 'Creatures and plants',
  danger: 'Danger',
  factions: 'Factions',
  numbers: 'Circle numbers',
};
/** A layer that only adds to another one, and is offered under it while that one is on. */
export const UNDER: Record<string, string> = { numbers: 'roads' };
/** The layers that only show up close: from which step of the zoom (map.css), what to say until then, and a place where
 *  there is something to see. */
export const NEAR: Record<string, { from: number; words: string; at: string }> = {
  'bahyum-meter': { from: 4, words: 'Shows up close at the Moody Castle.', at: 'bahyum' },
  districts: { from: 1, words: 'Shows closer to a city.', at: 'sanbi' },
  landmarks: { from: 2, words: 'Shows closer to a city.', at: 'sanbi' },
  people: { from: 4, words: 'Shows up close in a town.', at: 'sanbi' },
};

/** A ready-made choice of layers, with the kind of pictures that goes with it. */
export interface LayerSet {
  id: string;
  title: string;
  layers: readonly string[];
  detail: 'pixel' | 'none';
}
/** What husbandoutworld.com and the campaign's website have on when their map opens (tools/map_page.py and
 *  site/js/map.js there). */
const ELSEWHERE = ['cities', 'villages', 'pois', 'landmarks', 'roads'];
export const SETS: readonly LayerSet[] = [
  { id: 'usual', title: 'Usual', layers: LAYERS.filter((l) => !l.off).map((l) => l.id), detail: 'pixel' },
  {
    id: 'travel',
    title: 'Travel',
    layers: ['cities', 'villages', 'unnamed', 'roads', 'numbers', 'small-roads', 'measures', 'traders', 'seasons'],
    detail: 'pixel',
  },
  {
    id: 'sky',
    title: 'Sky',
    layers: ['cities', 'seasons', 'weather', 'daylight', 'time-keeper', 'wingas'],
    detail: 'pixel',
  },
  { id: 'husbandoutworld', title: 'HusbandOutWorld', layers: ELSEWHERE, detail: 'none' },
  { id: 'campaign', title: 'Campaign', layers: ELSEWHERE, detail: 'pixel' },
  { id: 'nothing', title: 'Everything off', layers: [], detail: 'none' },
];
/** The layers that are off when a set is on. */
export const hiddenBy = (set: LayerSet): Set<string> =>
  new Set(LAYERS.filter((l) => !set.layers.includes(l.id)).map((l) => l.id));
/** Is it exactly this set that is on? */
export const isOn = (set: LayerSet, { hidden, detail }: { hidden: ReadonlySet<string>; detail: string }): boolean =>
  (set.detail === 'none') === (detail === 'none') &&
  LAYERS.every(({ id }) => hidden.has(id) !== set.layers.includes(id));

/** Switches a whole group, and remembers in `was` what was on in it, so that a second press brings that back. Without
 *  anything to bring back it turns on what a new browser has on, or everything where that is nothing. */
export function switchGroup(
  ids: readonly string[],
  hidden: Set<string>,
  was: string[] | undefined,
): string[] | undefined {
  const on = ids.filter((id) => !hidden.has(id));
  if (on.length) {
    for (const id of ids) hidden.add(id);
    return on;
  }
  const usual = ids.filter((id) => !LAYERS.find((l) => l.id === id)?.off);
  for (const id of was?.length ? was : usual.length ? usual : ids) hidden.delete(id);
  return undefined;
}
/** Turns a colour on or off. Unless `more` than one may be on, the others go. */
export function switchColour(id: string, on: boolean, hidden: Set<string>, more: boolean): void {
  if (on && !more) for (const other of COLOURS) hidden.add(other);
  hidden[on ? 'delete' : 'add'](id);
}
