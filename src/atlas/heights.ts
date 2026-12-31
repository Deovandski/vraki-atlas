// How high the levels of a town are: `height` on a district of the kind `level` in drafts/layouts/<town>.json, in metres
// above the lowest ground of that town (Gandew's terraces, Waterfall's two halves). The city view hands them to the games
// as `levels`, with the level of each place. No screen code, so tools/test-heights.ts can check it.
import { inside } from './districts.ts';
import { BASES, type Item, type Layout, type Point } from './model.ts';

export interface Level extends Item {
  id: string;
  kind: string;
  name: string | null;
  points: Point[];
  /** Metres above the lowest ground of the town. */
  height?: number;
  height_basis?: string;
  height_source?: string;
}
/** A place just outside a level's outline still stands on it, such as a dock at its edge: this far, in the layout's units. */
const EDGE = 10;

export const levelsOf = (layout: Layout): Level[] =>
  ((layout.districts as Level[] | undefined) ?? []).filter((d) => d.kind === 'level');

/** How far a spot is from an outline, and 0 inside it. */
function away([x, y]: Point, ring: Point[]): number {
  if (inside([x, y], ring)) return 0;
  return Math.min(
    ...ring.map(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length],
        [dx, dy] = [bx - ax, by - ay],
        part = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      return Math.hypot(x - ax - part * dx, y - ay - part * dy);
    }),
  );
}
/** The level a spot stands on, or null when it is on none of them: Waterfall's Halfway Inn hangs between the two. */
export function levelAt(levels: Level[], at: Point): Level | null {
  const near = levels.map((l) => ({ l, far: away(at, l.points) })).sort((a, b) => a.far - b.far)[0];
  return near && near.far <= EDGE ? near.l : null;
}

/** What is wrong with a town's heights, in words. */
export function badHeights(layout: Layout): string[] {
  const out: string[] = [],
    levels = levelsOf(layout),
    known = levels.filter((l) => l.height !== undefined);
  for (const l of levels) {
    const say = (what: string) => out.push(`${layout.id}/${l.id} ${what}`);
    if (l.height === undefined) {
      say('has no height.');
      continue;
    }
    if (!Number.isFinite(l.height) || l.height < 0) say(`has the height ${l.height}, and it is metres, from 0 up.`);
    if (!(BASES as readonly string[]).includes(l.height_basis ?? ''))
      say('says how high it is, but not how sure that is ("height_basis").');
    if (!l.height_source) say('says how high it is, but not where that comes from ("height_source").');
  }
  if (new Set(known.map((l) => l.height)).size !== known.length)
    out.push(`${layout.id}: two levels are as high as each other.`);
  return out;
}
