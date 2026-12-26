// A layout as the games show it, for the map: loaded when it's first turned on, since the drawing is its own piece of code.
import { PARTS, keyOf, type Atlas, type Layout, type Point } from '../../atlas/model.ts';
import { Scenery } from '../../atlas/pixel/scenery.ts';
import { sideView, type Side } from '../../atlas/pixel/sides.ts';
import { pixelView } from '../../atlas/pixel/view.ts';
import type { App } from './app.ts';
import { groundOf } from '../../atlas/strolls.ts';
import { door, name } from './draw.ts';
import { grounds, lampsOf } from './grounds.ts';

/** A layout as it is now, with the changes made here. */
function layoutNow(atlas: Atlas, id: string): Layout {
  const out = { ...atlas.get(keyOf(`layout:${id}/head`, id)), id } as Layout;
  for (const part of PARTS) out[part] = atlas.all(`layout:${id}/${part}`).map(([, item]) => item);
  return out;
}

/** What the ground is around every town (drafts/scenery.json), opened once. Without it a town still gets drawn, on plain ground. */
let country: Promise<Scenery | undefined> | undefined;
const scenery = (app: App) =>
  (country ??= fetch(`${app.base}/data/scenery.json`, { cache: 'no-cache' })
    .then(async (res) =>
      res.ok ? new Scenery((await res.json()) as { rows: string[] }) : Promise.reject(new Error(String(res.status))),
    )
    .catch((error: unknown) => {
      console.error(error);
      country = undefined;
      return undefined;
    }));

/** Draws a town as its layout is now, or its second view, on a canvas of its own. */
export async function drawTown(
  app: App,
  id: string,
  second?: Side,
): Promise<{
  canvas: HTMLCanvasElement;
  from: Point;
  scale: number;
  points: { name: string | null; at: Point }[];
  doors: { at: Point; to: string; words: string }[];
}> {
  const around = await scenery(app),
    town = layoutNow(app.atlas, id);
  if (second && !around) throw new Error('scenery.json');
  const {
    picture: { w, h, px },
    data,
  } = second ? sideView(second, app.second, town, app.looks, around!) : pixelView(town, app.looks, around, app.second);
  if (second) lampsOf.set(second.id, data.lamps);
  else grounds.set(id, groundOf(data));
  const canvas = document.createElement('canvas'),
    { from, scale } = second ? { from: [0, 0] as Point, scale: 1 } : data.frame;
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext('2d')!,
    image = pen.createImageData(w, h);
  px.forEach((c, i) => {
    image.data.set([c >> 16, (c >> 8) & 255, c & 255, 255], i * 4);
  });
  pen.putImageData(image, 0, 0);
  const spot = ([x, y]: Point): Point => [x / scale + from[0], y / scale + from[1]];
  // A door goes in or out of the mountain: out, when it leads to the view from outside, or to the main one of a place from a view of an inside.
  const out = (to: string) =>
    to === 'back' ||
    (app.second.sides.find((s) => s.id === to)?.side ??
      (second?.side === 'inside' || second?.side === 'embassy' ? 'outside' : 'inside')) === 'outside';
  // In a castle, the way out leads to the view around this one, and stairs go up or down.
  const way = (to: string) => {
    const there = app.second.sides.find((s) => s.id === to);
    return second?.n !== undefined && there?.n !== undefined
      ? there.n > second.n
        ? 'way up'
        : 'way down'
      : (second?.parent ? to === second.parent : out(to))
        ? 'way out'
        : 'way in';
  };
  // One at a spot of the layout has no mark: a press there selects the spot, and its panel opens the door.
  const doors = (data.doors ?? [])
    .filter((d) => second || !d.point)
    .map((d) => {
      const at = d.name ?? data.points.find((p) => p.id === d.point)?.name;
      return { at: spot(d.at), to: d.to, words: `${at ? `${at}: ` : ''}${way(d.to)}`.replace(/^w/, 'W') };
    });
  const middle = (n: number[]) => (Math.min(...n) + Math.max(...n)) / 2,
    rooms = (data.rooms ?? []).map((r) => ({
      name: r.name,
      at: [middle(r.area.map((p) => p[0])), middle(r.area.map((p) => p[1]))] as Point,
    }));
  return {
    canvas,
    from: from as Point,
    scale,
    points: second ? [...data.points.filter((p) => !data.doors?.some((d) => d.point === p.id)), ...rooms] : [],
    doors,
  };
}

export async function showPixelArt(app: App, id: string, art: Element): Promise<void> {
  const side = app.side;
  await scenery(app);
  if (app.view !== id || app.side !== side || !app.pixel) return; // another town was opened while this was loading
  const drawn = await drawTown(
    app,
    id,
    app.second.sides.find((s) => s.id === side),
  ).catch((error: unknown) => {
    console.error(error);
  });
  if (!drawn) return app.say('The picture could not be loaded. Check your connection and open it again.');
  const { canvas, from, scale, points, doors } = drawn,
    own = app.whole[app.detail]?.[side ?? id]; // one by the illustrators goes over the drawn one
  art.querySelectorAll('.pixel-art').forEach((old) => old.remove());
  // The layout isn't drawn over a second view, so its named spots come with the picture.
  const names = points
    .filter((p) => p.name)
    .map((p) => name(p.at, String(p.name)))
    .concat(doors.map((d) => door(d.at, d.to, d.words)))
    .join('');
  art.insertAdjacentHTML(
    'beforeend',
    `<image class="pixel-art" href="${own ? `${app.base}/data/${own}.webp` : canvas.toDataURL()}" x="${from[0]}" y="${from[1]}" width="${canvas.width / scale}" height="${canvas.height / scale}"/>${names && `<g class="pixel-art">${names}</g>`}`,
  );
}
