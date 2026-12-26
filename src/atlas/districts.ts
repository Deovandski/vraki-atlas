// The districts of a kingdom or a city: `districts` of the kind `district` in drafts/layouts/<town>.json, or the levels of
// Gandew, which are its districts. Like the zones of the world, neighbours share every corner of their border, so nothing
// opens or overlaps when one moves. No screen code, so tools/test-districts.ts can check it.
import { layoutList, splitKey, type Atlas, type Item, type Key, type Point } from './model.ts';

export interface District extends Item {
  id: string;
  kind: string;
  name: string;
  points: Point[];
}

/** A district with borders of its own, by its key. Unlike a field or a village it covers the ground, so it is picked and
 *  reshaped like a zone, and never dragged away by accident. */
export const isDistrict = (key: Key, item: Item | null | undefined): boolean =>
  item?.kind === 'district' && layoutList(splitKey(key).list)?.part === 'districts';

/** The districts of one town. */
export const districtsOf = (atlas: Atlas, town: string): [Key, District][] =>
  (atlas.all(`layout:${town}/districts`) as [Key, District][]).filter(
    ([, d]) => (d.kind === 'district' || d.kind === 'level') && Array.isArray(d.points) && !!d.name,
  );

/** Every district there is, for the world map. */
export const allDistricts = (atlas: Atlas): [Key, District][] =>
  atlas
    .all('places')
    .filter(([, p]) => p.kind === 'city')
    .flatMap(([key]) => districtsOf(atlas, splitKey(key).id));

/** Whether a spot is inside an area. */
export function inside([x, y]: Point, ring: Point[]): boolean {
  let within = false;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) within = !within;
  });
  return within;
}
/** Where its name goes: the middle of its ground, not of the box around it. */
export function heart(ring: Point[]): Point {
  let size = 0,
    x = 0,
    y = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length],
      part = a[0] * b[1] - b[0] * a[1];
    size += part;
    x += (a[0] + b[0]) * part;
    y += (a[1] + b[1]) * part;
  });
  return size ? [x / (3 * size), y / (3 * size)] : ring[0];
}
/** The district a spot of the town is in. */
export const districtAt = (districts: District[], at: Point): District | null =>
  districts.find((d) => inside(at, d.points)) ?? null;

const side = (a: Point, b: Point, p: Point) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

/** What is wrong with the borders of one town's districts, in words: two that overlap, or a corner in the middle of a
 *  neighbour's border, which would open a gap as soon as one of them moves. */
export function borderProblems(districts: District[]): string[] {
  const out: string[] = [];
  const has = (d: District, p: Point) => d.points.some((q) => q[0] === p[0] && q[1] === p[1]);
  districts.forEach((d, i) => {
    if (districts.slice(0, i).some((q) => q.name === d.name)) out.push(`Two districts are called ${d.name}`);
    for (const other of districts) {
      if (other === d) continue;
      for (const p of d.points) {
        if (has(other, p)) continue;
        const between = other.points.some((a, n) => {
          const b = other.points[(n + 1) % other.points.length],
            long = Math.hypot(b[0] - a[0], b[1] - a[1]),
            along = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / long;
          return Math.abs(side(a, b, p)) / long < 0.05 && along > 0 && along < long;
        });
        if (between) out.push(`${d.name} has a corner at ${p.join(', ')} that ${other.name} lacks`);
        else if (inside(p, other.points)) out.push(`${d.name} reaches into ${other.name} at ${p.join(', ')}`);
      }
    }
    for (const other of districts.slice(i + 1))
      d.points.forEach((a, n) => {
        const b = d.points[(n + 1) % d.points.length];
        other.points.forEach((p, m) => {
          const q = other.points[(m + 1) % other.points.length];
          if (side(a, b, p) * side(a, b, q) < 0 && side(p, q, a) * side(p, q, b) < 0)
            out.push(`The borders of ${d.name} and ${other.name} cross near ${a.join(', ')}`);
        });
      });
  });
  return out;
}
