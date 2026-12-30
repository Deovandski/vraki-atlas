// Which places of a town stand in the water: by the outline of its own layout, or by the ground of the world map. A town's
// picture can't tell, because its houses are drawn many times larger than life and cover the shore. Vraki-Wanderer, where
// people walk through the towns, shows it at once. Without a screen, for tools/test-dry.ts.
import { inside } from './districts.ts';
import type { Item, Layout, Point } from './model.ts';
import { WET, type Scenery } from './pixel/scenery.ts';
import { WATERSIDE } from './pixel/view.ts';

/** What a place stands on when it is meant to be over the water (`over_water` in a layout): posts, or roots of its own. */
export const OVER_WATER = ['posts', 'roots'] as const;
/** The map's shore is about this rough, in units of the world map, so a place this close to land is on it. */
const ROUGH = 2;

type Shape = Item & { kind: string; points: Point[]; closed?: boolean };
type Place = Item & { id: string; kind: string; at: Point; over_water?: string };

/** The places in the water that don't say why, with how far they are from land in the layout's units. */
export function drowned(layout: Layout, scenery?: Scenery): { id: string; far: number }[] {
  const shapes = [...((layout.ground as Shape[]) ?? []), ...((layout.districts as Shape[]) ?? [])],
    rings = (...kinds: string[]) =>
      shapes.filter((s) => kinds.includes(s.kind) && s.closed !== false && s.points.length > 2).map((s) => s.points),
    seas = rings('water'),
    dry = rings('island', 'tribe-land', 'level'),
    onMap = layout.frame.space === 'world' && layout.frame.view !== 'front' ? scenery : undefined;
  const wet = (p: Point) =>
    !dry.some((r) => inside(p, r)) && (seas.some((r) => inside(p, r)) || (!!onMap && WET.includes(onMap.at(p))));
  const out: { id: string; far: number }[] = [];
  for (const p of (layout.places as Place[]) ?? []) {
    if (p.over_water || WATERSIDE(p) || !wet(p.at)) continue;
    let far = 0;
    const land = () =>
      Array.from({ length: 24 }, (_, a) => (a * Math.PI) / 12).some(
        (a) => !wet([p.at[0] + far * Math.cos(a), p.at[1] + far * Math.sin(a)]),
      );
    do far += 0.5;
    while (far < 40 && !land());
    if (far > ROUGH) out.push({ id: p.id, far });
  }
  return out;
}
