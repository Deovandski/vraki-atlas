// How fast the days go by on the map, in seconds for one day. No screen code.
/** From slow to fast. Any faster, and the clouds of the next hours aren't ready in time (sky.ts). */
export const PACES: readonly number[] = [300, 120, 60, 40, 20, 10, 5];
/** Deovandski, 2026-12-26: "By default each day is 20 seconds." */
export const PACE = 20;

/** The next pace, faster with 1 and slower with -1. At either end it stays. */
export const nextPace = (now: number, by: 1 | -1): number =>
  PACES[Math.min(PACES.length - 1, Math.max(0, PACES.indexOf(paceOf(now)) + by))];
/** A pace out of what a browser remembers. */
export const paceOf = (saved: unknown): number => (PACES.includes(saved as number) ? (saved as number) : PACE);
/** "20 s a day", "5 min a day" */
export const paceWords = (pace: number): string => `${pace < 120 ? `${pace} s` : `${pace / 60} min`} a day`;

/** Wings, feet and rain go faster and slower with the days, but never so fast that they flicker or so slow that they
 *  stand still: how many seconds of theirs go by in `passed` real ones. */
export const beat = (passed: number, pace: number): number => passed * Math.min(2, Math.max(0.4, PACE / pace));
