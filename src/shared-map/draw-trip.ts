// A trip on the map: a dark lane, drawn out from its start, with white chevrons riding it, as Sinoi the Fisherman draws
// one. It has the group `trip` of the map (map.ts), over the roads and under the pins. It has a loop of its own, because
// it goes by real seconds and not by the map's clock, and that loop only runs while the map is on the screen.
import { chevrons, cut, lengthOf } from '../atlas/lane.ts';
import type { Point } from '../atlas/model.ts';
import type { MapView } from '../scripts/atlas/map.ts';

/** On the screen, whatever the zoom: between two chevrons, how large one is, and how far they come in a second. */
const GAP = 26,
  SIZE = 5,
  SPEED = 24;
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Shows it, and gives back how it is taken away again. */
export function drawTrip(map: MapView, points: Point[], circles: Point[]): () => void {
  const group = map.groups.trip,
    line = (part: number) =>
      `M${cut(points, part)
        .map(([x, y]) => `${x} ${y}`)
        .join('L')}`,
    pin = ([x, y]: Point, cls: string, r: number) =>
      `<g transform="translate(${x} ${y})"><circle class="fix trip__${cls}" r="${r}"/></g>`;
  group.innerHTML = `${circles.map((at) => pin(at, 'stop', 8)).join('')}
<path class="trip__edge"/><path class="trip__lane"/><path class="trip__chevrons"/>
${pin(points[0], 'from', 7)}${pin(points.at(-1)!, 'to', 7)}`;
  const riding = group.querySelector('.trip__chevrons')!,
    lanes = group.querySelectorAll<SVGPathElement>('.trip__edge, .trip__lane'),
    grow = calm() ? 0 : Math.min(1600, 300 + lengthOf(points) / 4);
  let drawn = 0,
    raf = 0,
    seen = true,
    been = 0,
    before = 0;
  const frame = (now: number): void => {
    raf = 0;
    const { x0, y0, x1, y1, k } = map.seen();
    been += before ? Math.min(100, now - before) : 0;
    before = now;
    const part = grow ? Math.min(1, been / grow) : 1,
      shown = 1 - (1 - part) ** 3,
      gap = GAP / k;
    if (shown !== drawn) for (const lane of lanes) lane.setAttribute('d', line(shown));
    drawn = shown;
    riding.setAttribute(
      'd',
      chevrons(points, {
        box: [x0, y0, x1, y1],
        gap,
        size: SIZE / k,
        shift: grow ? (((been * SPEED) / 1000) % GAP) / k : gap / 2,
        shown,
      }),
    );
    if (grow) go();
  };
  const go = (): void => void (seen && !raf && (raf = requestAnimationFrame(frame)));
  const watch = new IntersectionObserver((all) => {
    seen = all.at(-1)!.isIntersecting;
    if (seen) go();
    else {
      cancelAnimationFrame(raf);
      raf = before = 0;
    }
  });
  watch.observe(map.svg);
  map.onmove = go;
  go();
  return () => {
    seen = false;
    cancelAnimationFrame(raf);
    watch.disconnect();
    map.onmove = () => {};
    group.innerHTML = '';
  };
}
