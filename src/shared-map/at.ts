// What is at a spot of the world map: the thing that was pressed, its zone, who holds the ground, the roads and the
// regions. For the shared map, which hands it to the page, and for the line under the Atlas's own map.
import { covers, nameOf, spotOf } from '../atlas/actions.ts';
import { bookOf, holders, levelNumber, type Show } from '../atlas/factions.ts';
import { splitKey, type Key, type Point } from '../atlas/model.ts';
import type { App } from '../scripts/atlas/app.ts';
import type { Pressed } from './options.ts';

/** The city whose round area a spot is in, or the village where a faction's ground is only that. */
export const cityAt = ({ atlas, world }: App, [x, y]: Point): string | undefined =>
  Object.entries(world.danger?.places ?? {})
    .map(([id, { r }]) => {
      const p = atlas.get(`places/${id}`);
      return { id, far: p ? Math.hypot(Number(p.x) - x, Number(p.y) - y) / r : Infinity };
    })
    .filter(({ far }) => far <= 1)
    .sort((a, b) => a.far - b.far)[0]?.id;

/** `regional` is draw-regions.ts, once a layer that needs it was on. */
export function whatIsAt(
  app: App,
  key: Key | null,
  at: Point,
  when: { year: number; show: Show },
  regional?: Pick<typeof import('../scripts/atlas/draw-regions.ts'), 'regionsAt'>,
): Pressed {
  const { atlas, world } = app,
    { list, id } = key ? splitKey(key) : { list: null, id: null },
    item = key ? atlas.get(key) : undefined,
    spot = (item && spotOf(item)) || at,
    zone = list === 'zones' ? item : atlas.all('zones').find(([, z]) => covers(z.shapes as Point[][], spot))?.[1],
    city = list === 'zones' ? undefined : cityAt(app, spot),
    ground = city ? `place:${city}` : zone ? String(zone.id) : '';
  return {
    list,
    id,
    kind:
      list === 'circles'
        ? 'circle'
        : list === 'zones'
          ? 'zone'
          : list === 'unnamed'
            ? 'unnamed'
            : item
              ? String(item.kind)
              : null,
    name: key ? (list === 'unnamed' ? null : list === 'circles' ? id : nameOf(atlas, key)) : null,
    at: [Math.round(at[0]), Math.round(at[1])],
    zone: zone ? { id: String(zone.id), name: String(zone.name) } : null,
    factions: holders(bookOf(atlas), ground, when.year, when.show).map((h) => ({
      id: h.faction.id,
      name: h.faction.name,
      level: levelNumber(h.level),
      ...(h.hold.once ? { once: true as const } : {}),
    })),
    routes:
      list === 'circles'
        ? [...world.routes, ...world.lanes].filter((r) => r.ids.map(String).includes(id!)).map((r) => [r.from, r.to])
        : [],
    regions: (regional?.regionsAt(app, spot) ?? []).map(({ layer, region }) => ({
      layer,
      id: region.id,
      name: region.name,
    })),
  };
}

/** The word for how dangerous it is there in a year, by the kind of danger that the map shows. */
export function dangerAt(
  app: App,
  it: Pressed,
  year: number,
  drawn: Pick<typeof import('../scripts/atlas/draw-danger.ts'), 'levelsOf' | 'levelOf'>,
  of: import('../scripts/atlas/draw-danger.ts').Data,
): string | null {
  const type = of.danger.types.find((d) => d.id === app.danger.show);
  if (!type) return null; // the map shows a chance, or an event
  const spot = it.list === 'circles' ? of.ground.spots[it.id!] : undefined,
    near = it.list === 'zones' ? undefined : cityAt(app, it.at),
    city = near && of.ground.towns[near] ? `place:${near}` : null,
    n = spot ? drawn.levelsOf(app, spot, year)[type.id] : it.zone && drawn.levelOf(app, city ?? it.zone.id, type.id);
  return (n && type.levels[n - 1]) || null;
}
