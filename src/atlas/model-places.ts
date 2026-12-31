// Where the 3D models stand, for their layer on the map: on the world map, in an open layout, and in a second view. The
// list comes from src/models/where.ts. A model at a spot of a town follows that spot when it is dragged. No screen code.
import type { Use } from '../models/where.ts';
import { nameOf, placeSpot } from './actions.ts';
import { keyOf, type Atlas, type Point } from './model.ts';
import type { Second } from './pixel/inside.ts';
import { onMap, type Detail } from './towns.ts';

/** What a guard's post is called when it isn't a place of the layout. */
const POSTS: Record<string, string> = { road: 'at a gate', dock: 'at a landing' };
/** One thing with a model that has a spot of its own. */
export interface Mark {
  model: string;
  at: Point;
  /** What it stands at or in: a place of the layout, or a room. */
  where: string;
}
/** A row of the same model along a road. */
export interface Row {
  model: string;
  at: Point[];
}
/** What is in one view, in its own units. `houses` are the models that hang on every house, and `folk` the
 *  people who go about: neither has a spot. */
export interface Here {
  marks: Mark[];
  rows: Row[];
  houses: string[];
  folk: string[];
}
/** A town on the world map with everything in it, its second views too. */
export interface ModelTown extends Here {
  id: string;
  at: Point;
  models: string[];
}

/** The towns that a view belongs to. A building that many towns have, such as the embassy, belongs to each of them. */
export function townsOf(second: Second, view: string): string[] {
  const side = second.sides.find((s) => s.id === view);
  if (!side) return [view];
  if (side.of) return [side.of];
  if (side.parent) return townsOf(second, side.parent);
  return [
    ...new Set(second.doors.filter((d) => d.to === view && d.view !== view).flatMap((d) => townsOf(second, d.view))),
  ];
}

/** What stands in a layout or in a second view: of one model, or of all of them. */
export function inView(atlas: Atlas, second: Second, uses: readonly Use[], view: string, model = ''): Here {
  const here: Here = { marks: [], rows: [], houses: [], folk: [] };
  for (const u of uses) {
    // What people wear is only told of when somebody asks for it, or every town would have fifty things.
    if (u.view !== view || (model ? u.model !== model : u.kind === 'worn')) continue;
    if (u.as === 'houses') here.houses.push(u.model);
    else if (u.as === 'folk') here.folk.push(u.model);
    else if (u.as === 'road') here.rows.push({ model: u.model, at: u.at! });
    else {
      const key = keyOf(`layout:${view}/places`, u.point ?? ''),
        spot = atlas.get(key)?.at ?? second.points.find((p) => p.side === view && p.id === u.point)?.at,
        at = u.at?.[0] ?? (Array.isArray(spot) ? (spot as Point) : undefined);
      if (!at) continue; // the spot was removed in the editor
      const room = second.rooms.find((r) => r.view === view && r.id === u.room)?.name;
      here.marks.push({
        model: u.model,
        at,
        where: room ?? POSTS[u.kind ?? ''] ?? (atlas.has(key) ? nameOf(atlas, key) : ''),
      });
    }
  }
  return here;
}

/** Every town with a model, and where on the world map each one is. `pictures` are the Pixel (AI) ones. */
export function modelTowns(
  atlas: Atlas,
  second: Second,
  uses: readonly Use[],
  pictures: Record<string, Detail>,
  model = '',
): ModelTown[] {
  const towns = new Map<string, Set<string>>();
  for (const u of uses)
    if (model ? u.model === model : u.kind !== 'worn')
      for (const town of townsOf(second, u.view)) towns.set(town, (towns.get(town) ?? new Set()).add(u.model));
  return [...towns].flatMap(([id, models]): ModelTown[] => {
    const at = placeSpot(atlas, id);
    if (!at) return [];
    const here = inView(atlas, second, uses, id, model),
      there = (p: Point): Point[] => {
        const spot = onMap(atlas, id, p, pictures[id]);
        return spot ? [spot] : [];
      };
    return [
      {
        id,
        at,
        models: [...models],
        marks: here.marks.flatMap((m) => there(m.at).map((spot) => ({ ...m, at: spot }))),
        rows: here.rows.map((r) => ({ ...r, at: r.at.flatMap(there) })).filter((r) => r.at.length),
        houses: here.houses,
        folk: here.folk,
      },
    ];
  });
}

/** The part of the map with everything of a town in it that has a spot of its own, or null when nothing has. */
export function boxOf({ marks, rows }: Here): [number, number, number, number] | null {
  const all = [...marks.map((m) => m.at), ...rows.flatMap((r) => r.at)];
  if (!all.length) return null;
  const [xs, ys] = [all.map((p) => p[0]), all.map((p) => p[1])];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
