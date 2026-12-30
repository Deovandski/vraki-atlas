// The roads of a town: how wide each one is and what it is made of (`width` and `surface` on a way in drafts/layouts/).
// The city views don't use them, because their streets are drawn wider than life. A game where somebody walks does. No
// screen code, so tools/test-town-roads.ts can check it.
import type { Item, Layout, Point } from './model.ts';

/** What a road can be made of. The ids are in the games: never rename one. */
export const SURFACES: Record<string, { words: string; looks: string }> = {
  cobblestone: { words: 'Cobblestone', looks: 'large flat stones, no two alike, set in grey mortar' },
  dirt: { words: 'Dirt', looks: 'trodden earth, with nothing laid on it' },
};
/** The ways that somebody on foot or on a wagon goes along. */
const ROADS = ['main-street', 'main-road', 'ring-road', 'street', 'lane', 'trail'];
const BASES = ['drawn', 'stated', 'proposed'];

interface Way extends Item {
  id: string;
  kind: string;
  points: Point[];
  closed?: boolean;
  width?: number;
  surface?: string;
  surface_basis?: string;
}
export const isRoad = (way: Item): boolean => ROADS.includes(String(way.kind));
export const waysOf = (layout: Layout): Way[] => (layout.ways as Way[] | undefined) ?? [];

/** What is wrong with the roads of a layout, in words. A road that says nothing about itself is fine. */
export function roadProblems(layout: Layout): string[] {
  const wrong: string[] = [],
    told = (layout.roads ?? {}) as Record<string, { basis?: string; source?: string } | undefined>,
    ways = waysOf(layout);
  for (const w of ways) {
    const say = (what: string) => wrong.push(`${layout.id}/${w.id} ${what}`);
    if (w.width !== undefined && !(w.width > 0)) say(`is ${w.width} metres wide.`);
    if (w.surface !== undefined && !(w.surface in SURFACES))
      say(`is made of "${w.surface}", which is not in SURFACES.`);
    if (w.surface !== undefined && !BASES.includes(w.surface_basis ?? ''))
      say('says what it is made of, but not how sure that is ("surface_basis").');
  }
  for (const [key, one] of Object.entries(told))
    if (!BASES.includes(one?.basis ?? '') || !one?.source)
      wrong.push(`${layout.id}: "roads.${key}" needs a basis and a source.`);
  if (ways.some((w) => w.surface) && !told.surface)
    wrong.push(`${layout.id} has no source for what its roads are made of.`);
  return wrong;
}
