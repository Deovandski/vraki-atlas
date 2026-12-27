// The regions as the map gets them (tools/data/steps/regions.ts writes them): picked field by field from the official
// files, so that nothing else of those files gets through. No page in here, so it can be tested.
import type { Creature, Land, Region, Regions, Water } from '../atlas/regions.ts';
import type { Item, Point } from '../atlas/model.ts';

export interface Sources {
  world: {
    size: Point;
    economy?: { id: string; name: string; color: string }[];
    distances?: Regions['distances'];
    heights?: Regions['heights'];
    danger?: { places?: Record<string, { r: number }> };
  };
  water: {
    size: Point;
    bands: Regions['bands'];
    regions: { id: string; name: string; color: string; band: number; label: Point; zones: string[] }[];
  };
  habitats: {
    areas: (Region & { region?: string; tag?: string })[];
    entries: (Omit<Creature, 'id' | 'also'> & { also?: string[] })[];
  };
  zones: { zones: (Item & { economy?: string[] })[] };
}
export const slug = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function regionsFor({ world, water, habitats, zones }: Sources): Regions {
  // The waters were measured on a map of their own size.
  const larger = world.size[0] / water.size[0],
    ground = ({ id, name, color = '', label, zones, towns, shapes }: Region): Region => ({
      id,
      name,
      color,
      ...(label ? { label } : {}),
      ...(zones ? { zones } : {}),
      ...(towns ? { towns } : {}),
      ...(shapes ? { shapes } : {}),
    });
  return {
    water: water.regions.map((r): Water => ({
      ...ground(r),
      label: [Math.round(r.label[0] * larger), Math.round(r.label[1] * larger)],
      band: r.band,
    })),
    bands: water.bands.map(({ n, name, color }) => ({ n, name, color })),
    economy: (world.economy ?? []).map(({ id, name, color }) => ({
      id,
      name,
      color,
      zones: zones.zones.filter((z) => z.economy?.includes(id)).map((z) => String(z.id)),
    })),
    lands: habitats.areas
      .filter((a) => a.region)
      .map((a): Land => ({ ...ground(a), kind: a.region!, tag: a.tag ?? '' })),
    areas: habitats.areas.filter((a) => !a.region).map(ground),
    creatures: habitats.entries.map(({ name, group, category, tags, main, also = [], edge }) => ({
      id: slug(name),
      name,
      group,
      category,
      tags,
      main,
      also,
      ...(edge?.length ? { edge } : {}),
    })),
    distances: (world.distances ?? []).map(({ km, x, y }) => ({ km, x, y })),
    heights: (world.heights ?? []).map(({ km, x, y }) => ({ km, x, y })),
    around: Object.fromEntries(Object.entries(world.danger?.places ?? {}).map(([id, { r }]) => [id, r])),
  };
}
