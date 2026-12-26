// Going into places from the map (Deovandski, 2026-12-26: "just let me enter into "enterable places" by clicking their
// icon on the world map inside the detailed view like the Sinoi game does. If something is missing, or unlinked, add it
// under the "Add" tab to be resolved"). Which icons lead somewhere, and the way back out (what leads nowhere yet is in shut.ts). It is all
// read from the layouts and the doors (drafts/sides.json), so a new layout or a new door joins by itself. No screen code.
import { nameOfLayout } from './actions.ts';
import { keyOf, splitKey, type Atlas, type Item, type Key, type Point } from './model.ts';
import type { Second } from './pixel/inside.ts';
import type { Side } from './pixel/sides.ts';

/** Where an icon leads: the layout of a place or a second view. A building many towns have is entered in `place`. */
export interface Go {
  view: string;
  place?: string;
}

const known = new WeakMap<Atlas, { revision: number; second: Second; ways: ReadonlyMap<Key, Go> }>();
/** Every icon that leads somewhere, on the world map and in a layout. */
export function waysIn(atlas: Atlas, second: Second): ReadonlyMap<Key, Go> {
  const had = known.get(atlas);
  if (had?.revision === atlas.revision && had.second === second) return had.ways;
  const ways = new Map<Key, Go>(),
    named = new Map(atlas.all('places').flatMap(([key, p]) => (p.marker ? [[String(p.marker), key] as const] : [])));
  for (const id of atlas.layouts()) {
    const icon = [keyOf('places', id), keyOf('unnamed', id), named.get(id)].find((key) => key && atlas.has(key));
    if (icon) ways.set(icon, { view: id });
  }
  for (const { view, point, to } of second.doors) {
    if (!point || second.sides.some((s) => s.id === view)) continue;
    const key = keyOf(`layout:${view}/places`, point),
      spot = atlas.get(key),
      go = { view: to, place: view };
    if (!spot) continue;
    ways.set(key, go);
    if (typeof spot.ref === 'string') ways.set(keyOf('places', spot.ref), go);
  }
  known.set(atlas, { revision: atlas.revision, second, ways });
  return ways;
}
/** The views that stand on the world map by themselves, with no door to them: the lighthouses. */
export const alone = (second: Second): (Side & { at: Point; of: string })[] =>
  second.sides.filter(
    (s): s is Side & { at: Point; of: string } => !!s.at && !!s.of && !second.doors.some((d) => d.to === s.id),
  );

/** One step of the way back out. `side` is null for the layout itself. */
export interface Step {
  name: string;
  view: string;
  side: string | null;
}
const NAMES: Partial<Record<Side['side'], string>> = {
  inside: 'Inside',
  lighthouse: 'Lighthouse',
  embassy: 'Embassy',
  grounds: 'Castle grounds',
};
/** From the place on the world map to what is open, which is the last one. */
export function trail(atlas: Atlas, second: Second, view: string, side: string | null): Step[] {
  if (view === 'world') return [];
  const name = nameOfLayout(atlas, view),
    out: Step[] = [],
    find = (id?: string | null) => second.sides.find((s) => s.id === id);
  let at = find(side);
  if (at?.side === 'outside') return [{ name, view, side: at.id }];
  for (; at; at = find(at.parent))
    out.unshift({
      name: at.name ?? (at.side === 'embassy' && at.of ? 'Palace' : (NAMES[at.side] ?? at.id)),
      view,
      side: at.id,
    });
  // A town inside its mountain is entered from outside, so its layout is one step in.
  const outside = second.sides.find((s) => s.of === view && s.side === 'outside');
  return outside
    ? [{ name, view, side: outside.id }, { name: 'Inside', view, side: null }, ...out]
    : [{ name, view, side: null }, ...out];
}

/** Where a building with a view of its own stands in the layout, when the layout has it: a village's lighthouse. */
export function standsIn(atlas: Atlas, view: string, side: Side): Point | null {
  const b = atlas.all(`layout:${view}/buildings`).find(([, it]) => it.kind === side.side)?.[1] as Item | undefined,
    points = b?.points as Point[] | undefined;
  if (!points?.length) return null;
  const middle = (n: number[]) => (Math.min(...n) + Math.max(...n)) / 2;
  return [middle(points.map((p) => p[0])), middle(points.map((p) => p[1]))];
}
