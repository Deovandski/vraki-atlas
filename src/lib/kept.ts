// The names under which this website keeps things in the browser's local storage, besides Settings and the welcome
// (src/lib/site.ts). Each is in PRIVACY.md. All of them start with PREFIX, because Settings › Master reset removes
// whatever does, and deovandski.github.io is shared with Deovandski's other sites, whose things it must leave alone.
export const PREFIX = 'vraki-atlas-';
/** The changes to the map, in the shape of the file they are saved to. */
export const WORK_KEY = 'vraki-atlas-work';
/** Which layers and pictures are on. */
export const LOOK_KEY = 'vraki-atlas-look';
/** The changes to a fact sheet: this for Bahyum Castle, and with "-<place>" after it for the others. */
export const FACTS_KEY = 'vraki-atlas-facts';
