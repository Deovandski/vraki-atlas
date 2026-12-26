// What is under the open sky on the page right now, for whatever paints over it: the night (daylight.ts) and the weather
// (sky.ts). It is the world map, a town's picture, or a second view that is seen from outside.
import { placeSpot } from '../../atlas/actions.ts';
import type { Point } from '../../atlas/model.ts';
import type { App } from './app.ts';

export type SceneHost = Pick<App, 'atlas' | 'world' | 'view' | 'side' | 'second' | 'details' | 'detail'>;
export interface Scene {
  /** The corners of the picture, in the units of the map that is open. */
  from: Point;
  to: Point;
  /** It is measured on the world map, so every spot of it has its own light. */
  world: boolean;
  /** Where on the world map it all is, when it isn't measured there. */
  spot: Point | null;
  /** Under a roof, or inside a mountain: no sun, no moon and no rain. */
  inside: boolean;
}
/** The second views that lie under the sky. The other ones are rooms and floors. */
const OPEN = ['outside', 'lighthouse', 'grounds'];

export function sceneOf(app: SceneHost): Scene {
  const { atlas, view, world } = app,
    whole: Scene = { from: [0, 0], to: world.size, world: true, spot: null, inside: false };
  if (view === 'world') return whole;
  const spot = placeSpot(atlas, view),
    { sides } = app.second,
    side = sides.find((s) => s.id === app.side);
  if (side)
    return {
      from: [0, 0],
      to: (side.size ?? [640, 400]) as Point,
      world: false,
      spot: (side.at as Point | undefined) ?? spot,
      inside: !OPEN.includes(side.side),
    };
  const inside = sides.some((s) => s.of === view && s.side === 'outside'),
    onMap = atlas.frame(view)?.space === 'world',
    art = app.details[app.detail]?.[view];
  if (!art) return { ...whole, world: onMap, spot, inside: inside || !onMap };
  const { from, size, scale } = art;
  return { from, to: [from[0] + size[0] / scale, from[1] + size[1] / scale], world: onMap, spot, inside };
}
