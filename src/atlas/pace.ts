// How fast the days go by on the map, in seconds for one day. No screen code.
/** From slow to fast. Any faster, and the clouds of the next hours aren't ready in time (sky.ts). */
export const PACES: readonly number[] = [300, 240, 180, 120, 90, 60, 45, 30, 20, 15, 10, 5];
/** Deovandski, 2026-12-27: "Also by default have it 1 day = 60 s". It was 20 for a day. */
export const PACE = 60;

/** A pace out of what a browser remembers. */
export const paceOf = (saved: unknown): number => (PACES.includes(saved as number) ? (saved as number) : PACE);
/** "20 s", "5 min" */
export const lasts = (pace: number): string => (pace < 120 ? `${pace} s` : `${pace / 60} min`);
/** "1 day = 20 s". Never "20 s a day": that number gets smaller as the days get faster, which reads backward. */
export const paceWords = (pace: number): string => `1 day = ${lasts(pace)}`;

/** Wings, feet and rain go faster and slower with the days, but never so fast that they flicker or so slow that they
 *  stand still: how many seconds of theirs go by in `passed` real ones. */
export const beat = (passed: number, pace: number): number => passed * Math.min(2, Math.max(0.4, PACE / pace));
