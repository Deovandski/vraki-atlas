// How a map begins, for the editor (main.ts) and for the map that other websites show (src/shared-map/): what was loaded,
// put together, and how everything stands before anybody has pressed anything.
import { NOW, type WorldEvent } from '../../atlas/factions.ts';
import { hiddenLayers } from '../../atlas/layers.ts';
import { Atlas, type Item, type Layout } from '../../atlas/model.ts';
import { PACE } from '../../atlas/pace.ts';
import { NONE } from '../../atlas/pixel/inside.ts';
import type { Looks } from '../../atlas/pixel/view.ts';
import { standIn, type Kind } from '../../atlas/towns.ts';
import type { App } from './app.ts';

/** public/data/drafts.json (tools/data/steps/drafts.ts), or the part of it that a map needs. */
export interface Drafts {
  zones: { zones: Item[] };
  layouts: Layout[];
  details: App['details'];
  kinds: Kind[];
  whole: App['whole'];
  unplaced?: Item[];
  bandits?: Item[];
  backers?: Item[];
  /** The heights Deovandski changed (elevation/changes.json). */
  elevation?: Item;
  pixel?: Looks;
  second?: App['second'];
  factions?: Record<'factions' | 'holds' | 'events' | 'bases', Item[]> & { world: WorldEvent[] };
}
export type Loaded = Pick<App, 'official' | 'world' | 'travel'> & { drafts: Drafts };
/** What there is of an App before anything can be done with it. */
export type Begun = Omit<
  App,
  'pixel' | 'picking' | 'ways' | 'pick' | 'select' | 'goIn' | 'open' | 'enter' | 'arm' | 'say' | 'redraw' | 'keepLook'
>;

/** Reads a file of data that lies under this address. */
export const from =
  (base: string) =>
  async <T>(file: string): Promise<T> => {
    const res = await fetch(`${base}/data/${file}`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    return res.json() as Promise<T>;
  };

export function begin({ official, world, travel, drafts }: Loaded, base: string): Begun {
  const { zones, layouts, unplaced, factions, bandits, backers, elevation } = drafts;
  return {
    atlas: new Atlas({ world, zones, layouts, unplaced, factions, bandits, backers, elevation }, official.commit),
    world,
    travel,
    official,
    base,
    view: 'world',
    selected: null,
    corner: null,
    armed: null,
    hidden: hiddenLayers(),
    still: false,
    pace: PACE,
    background: 'plain',
    detail: 'pixel',
    zooming: 'static',
    weather: 'full',
    details: standIn(drafts.details, drafts.kinds),
    kinds: drafts.kinds,
    whole: drafts.whole,
    second: drafts.second ?? NONE,
    side: null,
    looks: drafts.pixel ?? { places: {}, things: {} },
    zoneBy: 'kind',
    year: null,
    history: { year: NOW, show: 'all', faction: null, ground: null, event: null, world: factions?.world ?? [] },
    danger: { show: 'bandits', season: 'spring', ground: null },
    region: { land: 'forests', creature: '' },
    game: { backer: null, lane: '' },
  };
}
