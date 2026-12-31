// The sound library and the facts under it: the shape of the files in sounds/. sounds/README.md says what each field is.

/** How sure a line is. `guessed` lists the parts of it that are proposed although the rest isn't. */
export interface Sure {
  basis: string;
  source?: string;
  guessed?: string[];
}
export interface Sound {
  id: string;
  name: string;
  what: string;
  kind: string;
  file: string;
  seconds: number;
  loop?: boolean;
  /** What in Vraki it can be played for: `voices/<voice>/<call>`, `ground/<material>` or `water/<kind>`. */
  plays?: string[];
  source: string;
  author: string;
  licence: string;
  sha256: string;
}
export interface Library {
  format: number;
  status: string;
  kinds: Record<string, string>;
  /** `for_all`: free for everything, earning money with it included. */
  licences: { id: string; for_all?: boolean; name: string; link: string; asks: string }[];
  /** `own`: a project of Deovandski's, whose sounds may have any of the licences. */
  sources: { id: string; own?: boolean; name: string; link: string }[];
  sounds: Sound[];
}

export const HOURS = ['dawn', 'day', 'dusk', 'night'];
export const SEASONS = ['spring', 'summer', 'fall', 'winter'];
export const OFTEN = ['often', 'sometimes', 'rarely'];
/** What brings a call about. A call without it comes by itself. */
export const WHEN = ['attacked', 'birth-or-death', 'close', 'startled'];
/** The calls that are heard only in some of the places where the creature lives. */
export const ONLY = ['embassies', 'forests'];

export interface Call extends Sure {
  id: string;
  says: string;
  when?: string;
  like?: Sure & { animal: string; latin?: string };
  hours: string[];
  often: string;
  metres: number;
  seasons?: string[];
  only?: string[];
}
export interface Voice {
  name: string;
  in_towns?: boolean;
  seasons?: string[];
  also_in?: string[];
  calls: Call[];
}
/** A voice that has no entry in world/habitats.json, so it says itself where it lives. */
export interface Other extends Voice, Sure {
  id: string;
  main: string[];
  also: string[];
}
export interface Voices {
  format: number;
  voices: Voice[];
  others: Other[];
  silent: (Sure & { name: string; why: string })[];
  untold: string[];
}

export interface Material extends Sure {
  id: string;
  foot: string;
  hoof: string;
  wheel: string;
}
export interface Ground {
  format: number;
  materials: Material[];
  wet: Record<string, string>;
  roads: Sure & { material: string };
  /** The roads between the kingdoms and Forway (`main_roads` in world/travel.json). */
  roads_main: Sure & { material: string };
  roads_in: (Sure & { zones: string[]; material: string })[];
  streets: Record<string, string>;
  towns: (Sure & { ids: string[]; material: string })[];
  ways: Record<string, string>;
  lands: Record<string, string>;
  gaits: (Sure & { id: string; km_h: number; beats: number; stride_m: number })[];
  steps: (Sure & { id: string; km_h: number; step_m: number })[];
}
export interface WaterFacts {
  format: number;
  kinds: (Sure & { id: string; says: string; metres: number })[];
  regions: Record<string, string>;
  towns: (Sure & { id: string; kind: string })[];
  spots: (Sure & { at: string; kind: string; metres?: number })[];
}
export interface Facts {
  voices: Voices;
  ground: Ground;
  water: WaterFacts;
}
/** A list by name, without the line that says how sure it is. */
export const plain = (list: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(list).filter(([key]) => !['basis', 'source', 'guessed'].includes(key)));
