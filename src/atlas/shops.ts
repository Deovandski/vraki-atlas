// The shops on the world map: where each one of a city stands on it, and what a village has. No screen code. The types are
// shops/shops.json, and the shops are spots in the layouts, so one that is moved or added in the editor follows.
import { keyOf, type Atlas, type Item, type Key, type Point } from './model.ts';
import { placeSpot } from './actions.ts';
import { townOf, type Detail } from './towns.ts';
import { typesOf, type ShopType, type Shops } from '../shops/shops.ts';

export interface Shop {
  key: Key;
  types: ShopType[];
  /** The shop's own name, where it has one. */
  name: string | null;
  /** Null in a village: that is one dot on the world map, so its shops are at the village. */
  at: Point | null;
}
export interface ShopTown {
  id: string;
  at: Point;
  shops: Shop[];
}

/** Where a spot of a city's layout is on the world map: on the town's picture, where the shop is drawn. */
function onMap(atlas: Atlas, town: string, at: Point, picture: Detail | undefined): Point | null {
  const space = atlas.frame(town)?.space;
  if (space === 'local') return null;
  if (space === 'world') return at;
  const lies = picture && townOf(atlas, town, picture);
  if (!lies) return null;
  const { from, scale, size } = picture;
  return [0, 1].map(
    (i) => Math.round((lies.at[i] + (((at[i] - from[i]) * scale) / size[i] - 0.5) * lies.size[i]) * 100) / 100,
  ) as unknown as Point;
}

/** Every town with a shop, and its shops: of one type, or all of them. `pictures` are the Pixel (AI) ones. */
export function shopTowns(atlas: Atlas, shops: Shops, pictures: Record<string, Detail>, type = ''): ShopTown[] {
  const towns: ShopTown[] = [];
  for (const id of atlas.layouts()) {
    const spot = placeSpot(atlas, id);
    if (!spot) continue;
    const its: Shop[] = [];
    for (const [key, it] of atlas.all(`layout:${id}/places`)) {
      if (!Array.isArray(it.at)) continue;
      const types = typesOf(shops, id, it as Item & { kind: string }).filter((t) => !type || t.id === type);
      if (!types.length) continue;
      const ref = typeof it.ref === 'string' ? atlas.get(keyOf('places', it.ref)) : undefined;
      its.push({
        key,
        types,
        name: (ref?.name ?? it.name ?? null) as string | null,
        at: onMap(atlas, id, it.at as Point, pictures[id]),
      });
    }
    if (its.length) towns.push({ id, at: spot, shops: its });
  }
  return towns;
}
