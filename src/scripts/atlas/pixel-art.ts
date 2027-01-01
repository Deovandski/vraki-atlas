// A layout as the games show it, for the map: loaded when it's first turned on, since the drawing is its own piece of code.
import { loading, loadingPicture } from '../../components/reusable/loading.ts';
import { PARTS, keyOf, type Atlas, type Layout, type Point } from '../../atlas/model.ts';
import { Scenery } from '../../atlas/pixel/scenery.ts';
import { sideView, type Side } from '../../atlas/pixel/sides.ts';
import type { Canvas } from '../../atlas/pixel/canvas.ts';
import { pixelView } from '../../atlas/pixel/view.ts';
import type { App } from './app.ts';
import type { Dress } from '../../atlas/seasons.ts';
import { groundOf } from '../../atlas/strolls.ts';
import { door, name } from './draw.ts';
import { grounds, lampsOf } from './grounds.ts';
import { Wardrobe, yearOfDrawing, type TownYear } from './town-year.ts';

/** A layout as it is now, with the changes made here. */
function layoutNow(atlas: Atlas, id: string): Layout {
  const out = { ...atlas.get(keyOf(`layout:${id}/head`, id)), id } as Layout;
  for (const part of PARTS) out[part] = atlas.all(`layout:${id}/${part}`).map(([, item]) => item);
  return out;
}

/** What the ground is around every town (drafts/scenery.json), opened once. Without it a town still gets drawn, on plain ground. */
let country: Promise<Scenery | undefined> | undefined;
const scenery = (app: App) =>
  (country ??= loading('this place', fetch(`${app.base}/data/scenery.json`, { cache: 'no-cache' }))
    .then(async (res) =>
      res.ok ? new Scenery((await res.json()) as { rows: string[] }) : Promise.reject(new Error(String(res.status))),
    )
    .catch((error: unknown) => {
      console.error(error);
      country = undefined;
      return undefined;
    }));

/** Draws a town as its layout is now, or its second view, for the whole year. */
export async function drawTown(
  app: App,
  id: string,
  second?: Side,
): Promise<{
  picture: Canvas;
  from: Point;
  scale: number;
  points: { name: string | null; at: Point }[];
  doors: { at: Point; to: string; words: string }[];
}> {
  const around = await scenery(app),
    town = layoutNow(app.atlas, id);
  if (second && !around) throw new Error('scenery.json');
  const { picture, data } = second
    ? sideView(second, app.second, town, app.looks, around!, true)
    : pixelView(town, app.looks, around, app.second, true);
  if (second) lampsOf.set(second.id, data.lamps);
  else grounds.set(id, groundOf(data, town));
  const { from, scale } = second ? { from: [0, 0] as Point, scale: 1 } : data.frame;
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
    picture,
    from: from as Point,
    scale,
    points: second ? [...data.points.filter((p) => !data.doors?.some((d) => d.point === p.id)), ...rooms] : [],
    doors,
  };
}

/** The picture that is open, and how it looks. Inside a mountain or a building there are no seasons (`still`). */
let drawings = 0;
let open: { image: SVGImageElement; year: TownYear; still: boolean; key: string } | null = null;
const wardrobe = new Wardrobe((key) => !!open?.image.isConnected && open.key === key);
/** Puts the open picture in its season. */
export async function wearSeason(today: Dress | null): Promise<void> {
  const it = open;
  if (!it?.image.isConnected) return;
  const dress = it.still ? null : today,
    key = Wardrobe.key(it.year, dress);
  if (it.key === key) return;
  it.key = key;
  try {
    const url = await wardrobe.get(it.year, dress);
    if (it === open && it.key === key) it.image.setAttribute('href', url);
  } catch (error) {
    if (it === open && it.key === key) {
      it.key = '';
      console.error(error);
    }
  }
}

/** Draws the town that is open, or its second view, and puts it on the map in its season. */
export async function showPixelArt(
  app: App,
  id: string,
  art: Element,
  over: Element,
  dress: () => Dress | null,
): Promise<void> {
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
  const { picture, from, scale, points, doors } = drawn,
    own = app.whole[app.detail]?.[side ?? id]; // one by the illustrators goes over the drawn one
  // The layout isn't drawn over a second view, so its named spots come with the picture.
  const names = points
    .filter((p) => p.name)
    .map((p) => name(p.at, String(p.name)))
    .concat(doors.map((d) => door(d.at, d.to, d.words)))
    .join('');
  const image = document.createElementNS('http://www.w3.org/2000/svg', 'image'),
    old = [...art.querySelectorAll('.pixel-art')];
  image.classList.add('pixel-art');
  for (const [name, value] of Object.entries({
    x: from[0],
    y: from[1],
    width: picture.w / scale,
    height: picture.h / scale,
  }))
    image.setAttribute(name, String(value));
  art.append(image);
  open = null;
  // One by the illustrators stays as they painted it.
  if (own) {
    loadingPicture('this place', `${app.base}/data/${own}.webp`);
    image.setAttribute('href', `${app.base}/data/${own}.webp`);
  } else {
    const year = yearOfDrawing(`${side ?? id} ${(drawings += 1)}`, picture);
    open = { image, year, still: picture.layers.length < 2, key: '' };
    await wearSeason(dress());
    if (!image.isConnected) return; // another place was opened meanwhile
  }
  for (const gone of old) gone.remove();
  over.innerHTML = names;
}
