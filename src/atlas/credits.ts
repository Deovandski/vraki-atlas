// Who drew what, and whose tool this is: the one place the names come from. The site is public, so its words name
// Deovandski and the illustrators instead of saying "you" (Deovandski, 2026-12-24: "It needs to actively say my name or
// the illustrator's name"). "You" is left for whoever is reading: what to press, and their own browser.
import type { Frame } from './model.ts';

export const AUTHOR = 'Deovandski';

/** The series' illustrators, always credited together (Deovandski, 2026-12-24: "We do not need to go down to exactly who did what"). */
export const ILLUSTRATORS = 'Mitsukiven and Feiourm';

/** Who drew what a layout was traced from: the illustrators for a city map, or Deovandski's tracking map. */
export function drawnBy(frame: Frame | undefined): string {
  return frame?.space === 'picture' ? ILLUSTRATORS : AUTHOR;
}
