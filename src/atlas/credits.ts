// Who drew what, and whose tool this is: the one place the names come from. The site is public, so its words name
// Deovandski and the illustrators instead of saying "you" (Deovandski, 2026-12-24: "It needs to actively say my name or
// the illustrator's name"). "You" is left for whoever is reading: what to press, and their own browser.
import type { Frame } from './model.ts';

export const AUTHOR = 'Deovandski';

/** Volume 1 opens with the world map, and its credits say "Art by Mitsukiven" (HusbandOutWorld, Legacy). */
export const WORLD_MAP_BY = 'Mitsukiven';

/** The city maps, by their file in HusbandOutWorld. */
const CITY_MAPS: Record<string, { title: string; by: string }> = {
  'Legacy/Behind The Scenes/Illustrations/World Map/Sanbi City Map.png': { title: 'Sanbi city map', by: 'the series’ illustrators' },
};

/** The picture a layout is drawn over, with its credit. */
export function pictureWords(frame: Frame | undefined): string {
  const map = CITY_MAPS[frame?.picture?.path ?? ''];
  return map ? `${map.title}, by ${map.by}` : 'City map';
}

/** Who drew what a layout was traced from: its city map's illustrator, or Deovandski's tracking map. */
export function drawnBy(frame: Frame | undefined): string {
  return frame?.space === 'picture' ? CITY_MAPS[frame.picture?.path ?? '']?.by ?? 'an illustrator' : AUTHOR;
}
