// The Mail page's map of the ways: Wingas fly along them, under the weather of the day. It is the editor's own clock,
// Wingas and weather (atlas/life.ts and atlas/sky.ts), over a map that is part of the page. It saves and sends nothing.
import { Atlas, type Point, type Sources } from '../atlas/model';
import { PACE } from '../atlas/pace';
import type { Travel } from '../atlas/travel';
import { NONE } from '../atlas/pixel/inside';
import type { World } from './atlas/app';
import { Daylight } from './atlas/daylight';
import { LifeLayer, type LifeHost, type Painter } from './atlas/life';
import type { Seen } from './atlas/details';
import { Weathers, type SkyHost } from './atlas/sky';

/** How much larger than the page the map can be. */
const ZOOMS = [1, 1.6, 2.5, 4, 6];

export async function fly(box: HTMLElement): Promise<void> {
  const base = box.dataset.base!,
    get = async <T>(file: string): Promise<T> => {
      const res = await fetch(`${base}/data/${file}`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${file}: ${res.status}`);
      return res.json() as Promise<T>;
    };
  const [world, zones, travel] = await Promise.all([
    get<World>('world-map.json'),
    get<NonNullable<Sources['zones']>>('zones.json'),
    get<Travel>('travel.json'),
  ]);
  const view = box.querySelector<HTMLElement>('.wings__view')!,
    map = box.querySelector<HTMLElement>('.wings__map')!,
    says = document.getElementById('wings-says')!;
  const host: LifeHost & SkyHost = {
    atlas: new Atlas({ world, zones }),
    world,
    travel,
    base,
    view: 'world',
    detail: 'pixel',
    details: {},
    hidden: new Set(['flingas', 'traders', 'people']),
    still: false,
    pace: PACE,
    side: null,
    second: NONE,
    selected: null,
    say: (words) => {
      says.textContent = words;
    },
    keepLook: () => {},
  };
  const seen = (): Seen => {
    const k = map.clientWidth / world.size[0],
      [x0, y0] = [view.scrollLeft / k, view.scrollTop / k];
    return { x0, y0, x1: x0 + view.clientWidth / k, y1: y0 + view.clientHeight / k, k };
  };
  const life = new LifeLayer(host, view, seen, () => [], true);
  life.draw();
  const weather = new Weathers(host, box.querySelector<HTMLElement>('.atlas__clock')!);
  const night = new Daylight(host, (seen) => life.lamps(seen), true);
  for (const [id, painter, off] of [
    ['wings-weather', weather, () => weather.hide()],
    ['wings-day', night, () => {}],
  ] as [string, Painter, () => void][]) {
    const box = document.getElementById(id) as HTMLInputElement;
    let clear = () => {};
    const shown = () => {
      clear();
      clear = box.checked ? life.add(painter) : off;
      if (!box.checked) off();
    };
    box.addEventListener('change', shown);
    shown();
  }

  // Closer and farther, around the middle of what is on the screen.
  const [less, more] = box.querySelectorAll<HTMLButtonElement>('.wings__zoom button');
  let zoom = 0;
  const go = (to: number, [x, y]: Point): void => {
    zoom = Math.min(ZOOMS.length - 1, Math.max(0, to));
    map.style.width = `${ZOOMS[zoom] * 100}%`;
    const { k } = seen();
    view.scrollTo(x * k - view.clientWidth / 2, y * k - view.clientHeight / 2);
    less.disabled = zoom === 0;
    more.disabled = zoom === ZOOMS.length - 1;
    box.style.setProperty('--by', String(1 / Math.max(1, ZOOMS[zoom] * (view.clientWidth / 1000))));
    life.look();
  };
  const middle = (): Point => {
    const { x0, y0, x1, y1 } = seen();
    return [(x0 + x1) / 2, (y0 + y1) / 2];
  };
  less.addEventListener('click', () => go(zoom - 1, middle()));
  more.addEventListener('click', () => go(zoom + 1, middle()));
  view.addEventListener('scroll', () => life.look(), { passive: true });
  const { x, y } = world.places.find((p) => p.id === 'waterfall') ?? { x: 2000, y: 1000 };
  go(view.clientWidth < 600 ? 2 : 0, [Number(x), Number(y)]);

  // A press: a Winga that flies there, or else the stop. An embassy or a village tells its weather too, beside the date.
  view.addEventListener('click', (e) => {
    const at = view.getBoundingClientRect(),
      stop = (e.target as Element).closest<SVGElement>('[data-name]');
    if (life.press([e.clientX - at.left, e.clientY - at.top])) return;
    host.selected = stop?.dataset.id ? `places/${stop.dataset.id}` : null;
    says.textContent = stop?.dataset.name ?? '';
    life.look();
  });
}
