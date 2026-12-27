// A town's picture on a day of the year, put together in the browser from the ones it has for every season (dressTown() in
// src/atlas/seasons.ts). They are files for a town as it is official, and canvases for one that was drawn here just now.
import { YEAR } from '../../atlas/pixel/canvas.ts';
import { dressTown, momentsOf, type Dress, type Painted } from '../../atlas/seasons.ts';
import { seasonFile } from '../../atlas/towns.ts';

/** The pictures of one town over the year. */
export interface TownYear {
  /** Says which town this is, and which drawing of it. */
  id: string;
  get: (id: Painted | 'turn') => Promise<ImageData | undefined>;
  /** The address of a picture that needs nothing done to it, when there is one. */
  href?: (id: Painted) => string;
}

/** From the files of the build (tools/data/steps/details.ts). The small ones have no order of the trees. */
export function yearOfFiles(file: string, small: boolean): TownYear {
  const href = (id: Painted | 'turn') => `${seasonFile(file, id)}${small ? '-small' : ''}.webp`;
  return {
    id: href('summer'),
    href,
    get: async (id) => {
      if (small && id === 'turn') return undefined;
      const image = new Image();
      image.src = href(id);
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [image.naturalWidth, image.naturalHeight];
      const pen = canvas.getContext('2d', { willReadFrequently: true })!;
      pen.drawImage(image, 0, 0);
      return pen.getImageData(0, 0, canvas.width, canvas.height);
    },
  };
}

/** From a drawing that was made here. `solid` says how solid each pixel is. */
export function yearOfDrawing(
  id: string,
  { w, h, layers, things }: { w: number; h: number; layers: readonly Uint32Array[]; things: Uint16Array | null },
  solid: (x: number, y: number) => number = () => 1,
): TownYear {
  const picture = (of: ArrayLike<number>, grey = false): ImageData => {
    const out = new ImageData(w, h);
    for (let i = 0; i < of.length; i++) {
      const c = grey ? of[i] * 0x10101 : of[i];
      out.data.set([c >> 16, (c >> 8) & 255, c & 255, 255 * solid(i % w, Math.floor(i / w))], i * 4);
    }
    return out;
  };
  return {
    id,
    get: (at) => {
      if (at === 'turn') return Promise.resolve(things ? picture(momentsOf(things), true) : undefined);
      return Promise.resolve(picture(layers[YEAR.indexOf(at)] ?? layers[0]));
    },
  };
}

/** The picture as an address to show it from: one of the files, or a new one. */
export async function dressed(year: TownYear, dress: Dress | null): Promise<string> {
  const to = dress?.to ?? 'summer',
    from = dress?.from ?? 'summer';
  if (year.href && from === to && !dress?.cover) {
    const href = year.href(to),
      ready = new Image();
    ready.src = href;
    await ready.decode();
    return href;
  }
  const [a, b, turn, snow] = await Promise.all([
    year.get(from),
    from === to ? undefined : year.get(to),
    year.get('turn'),
    dress?.cover ? year.get('snow') : undefined,
  ]);
  if (dress) dressTown({ from: a!.data, to: (b ?? a!).data, turn: turn?.data, snow: snow?.data }, a!.width, dress);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [a!.width, a!.height];
  canvas.getContext('2d')!.putImageData(a!, 0, 0);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
  if (!blob) throw new Error(year.id);
  const url = URL.createObjectURL(blob),
    ready = new Image();
  ready.src = url;
  await ready.decode(); // so that nothing blinks when it takes the other one's place
  return url;
}

/** Pictures that were put together, by town and looks, one after the other: a town at a time keeps the map moving. */
export class Wardrobe {
  private made = new Map<string, Promise<string>>();
  private last: Promise<unknown> = Promise.resolve();
  private inUse: (key: string) => boolean;
  constructor(inUse: (key: string) => boolean) {
    this.inUse = inUse;
  }
  static key = (year: TownYear, dress: Dress | null): string => `${year.id} ${dress?.key ?? ''}`;
  get(year: TownYear, dress: Dress | null): Promise<string> {
    const key = Wardrobe.key(year, dress),
      known = this.made.get(key);
    if (known) return known;
    // Long gone from the screen by the time it is this one's turn: then it's made when it is asked for again.
    const url = this.last.then(() => {
      if (this.inUse(key)) return dressed(year, dress);
      throw new Error(`${key}: nobody shows it any more`);
    });
    this.last = url.catch(() => this.made.delete(key));
    this.made.set(key, url);
    // As many as every town has twice over: the oldest goes, unless it's on the screen.
    for (const [old, gone] of this.made) {
      if (this.made.size <= 300) break;
      if (old === key || this.inUse(old)) continue;
      this.made.delete(old);
      gone.then(
        (u) => u.startsWith('blob:') && URL.revokeObjectURL(u),
        () => {},
      );
    }
    return url;
  }
}
