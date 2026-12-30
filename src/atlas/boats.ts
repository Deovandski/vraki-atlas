// The ways the boats take on the water, from world/paths.json (made by src/world/water.ts). No screen code.
import { keyOf, type Atlas, type Point } from './model.ts';
import type { Stretch } from './winga.ts';

/** The way between two neighbours of a road, corner by corner, and the numbers of the corners that are reached over land. */
export type Boats = (a: string | number, b: string | number) => { line: Point[]; dry: number[] } | null;

/** The ways of a map. One that was worked out for a place or a circle that is somewhere else by now is left out. */
export function boats(atlas: Atlas, paths: Stretch[]): Boats {
  const ways = new Map(paths.flatMap((s) => (s.line ? [[s.id, s]] : [])));
  const stays = (id: string | number) => {
    const key = keyOf(typeof id === 'number' ? 'circles' : 'places', id),
      [now, then] = [atlas.get(key), atlas.base.get(key)];
    return now?.x === then?.x && now?.y === then?.y;
  };
  return (a, b) => {
    const s = ways.get(`${a}~${b}`),
      back = s ? undefined : ways.get(`${b}~${a}`);
    if (!(s ?? back) || !stays(a) || !stays(b)) return null;
    if (s) return { line: s.line!, dry: s.dry ?? [] };
    const { line, dry = [] } = back!;
    return { line: line!.slice().reverse(), dry: dry.map((n) => line!.length - n).reverse() };
  };
}
/** Whether the last stretch to a town is on land. A dock can have a road along its quay, as the east bank of Deltacross has. */
export function onLand(paths: Stretch[]): (town: string, circle: number) => boolean {
  const land = new Set(paths.flatMap((s) => (s.on === 'land' ? [s.id] : [])));
  return (town, circle) => land.has(`${town}~${circle}`);
}
