// What a website can ask of the shared map, and how it says so on the element. No page in here, so it can be tested.
import { LAYERS } from '../atlas/layers.ts';
import { MONTHS, dayOf } from '../atlas/clock.ts';
import type { Names } from './names.ts';
import type { Words } from './words.ts';

/** The layers another website can have: the Atlas's own, without the ones that are only for it, and the pictures of the
 *  towns, which are a choice of their own there. */
export const LAYER_IDS: readonly string[] = [...LAYERS.filter((l) => !l.own).map((l) => l.id), 'towns'];

/** Where something on the map leads. `spoilers` says so beside the link. */
export type To = string | { href: string; spoilers?: boolean };
/** A button of the page's own, beside what the map says about what was pressed. */
export interface Action {
  words: string;
  run: () => void;
}

export interface Options {
  /** The layers that are on to begin with. */
  on?: string[];
  /** The layers a reader can switch, in the Atlas's order. Left out: all of them. Empty: no Layers button. */
  offer?: string[];
  /** The Vraki day the map shows: [day, month 1 to 4, year], or a number of the clock. Left out: today's, in 1039 A.G. */
  day?: [number, number, number] | number;
  /** Things move, and the map shows its clock. Without it the day stands still. */
  clock?: boolean;
  /** The danger that shows first. */
  danger?: 'bandits' | 'nature' | 'hash';
  /** The line under the map that says what was pressed. */
  caption?: boolean;
  /** The towns change with the seasons too. That takes more files (map/index.json, "towns-by-season"). */
  townSeasons?: boolean;
  /** The kind of land, the creature or the faction that shows first, by its id. */
  land?: string;
  creature?: string;
  faction?: string;
  /** Where things lead, by key ('places/forway'), or the address of a file with them: the line under the map has links. */
  links?: string | Record<string, To>;
  /** The same for one press at a time. It comes before `links`. */
  link?: (pressed: Pressed) => To | null | undefined;
  /** Buttons of the page's own for what was pressed. */
  actions?: (pressed: Pressed) => Action[];
  /** The words in the page's language (words.ts), and the names on the map by key (names.ts). */
  words?: Partial<Words>;
  names?: Names;
  /** The address of a file with both: { "words": { … }, "names": { … } }. map/words.json has them all in English. */
  language?: string;
  /** The box to find a place in. */
  find?: boolean;
  /** Keeps which layers are on in the reader's browser, in local storage under this name. Left out: nothing is kept. */
  remember?: string;
  /** 'light': the weather layer is a sign over each city, and a little rain or snow close by. Left out: clouds and rain. */
  weather?: 'full' | 'light';
  /** How much snow lies in the seasons, 0 to 1. Left out: what the weather of the day brings. */
  snow?: number;
  /** Where data/ is. Left out: beside the folder this script is in. */
  base?: string;
}
/** What a press on the map hands to the page around it, as the detail of `vraki-map:press`. */
export interface Pressed {
  /** 'places', 'circles', 'zones' or 'unnamed', and the id there; null on bare ground. A region, a creature or a
   *  faction that a page opened has the name of its layer here: 'water', 'creatures', … */
  list: string | null;
  id: string | null;
  kind: string | null;
  name: string | null;
  /** Where the map was pressed, in its 4000 x 2000 units. */
  at: [number, number];
  /** The zone there. */
  zone: { id: string; name: string } | null;
  /** Who holds the ground there in 1039 A.G., the strongest first: 1 present, 2 strong. */
  factions: { id: string; name: string; level: number; once?: true }[];
  /** The roads a circle is on, as the ids of the two places. */
  routes: [string, string][];
  /** The regions there, of the layers that are on. */
  regions: { layer: string; id: string; name: string }[];
}

const list = (words: string | undefined): string[] | undefined =>
  words === undefined ? undefined : words.split(/[\s,]+/).filter(Boolean);
const said = (word: string | undefined, usual: boolean): boolean =>
  word === undefined ? usual : !['off', 'no', 'false'].includes(word);

/** <div data-vraki-map data-on="cities roads" data-offer="…" data-day="14 3 1039" data-clock data-links="links.json"> */
export function readOptions(data: Record<string, string | undefined>): Options {
  const day = list(data.day)?.map(Number);
  return {
    on: list(data.on),
    offer: list(data.offer),
    day: day?.length === 3 && day.every(Number.isFinite) ? (day as [number, number, number]) : undefined,
    clock: said(data.clock, false),
    danger: ['bandits', 'nature', 'hash'].includes(data.danger ?? '') ? (data.danger as Options['danger']) : undefined,
    caption: said(data.caption, true),
    townSeasons: said(data.townSeasons, false),
    land: data.land,
    creature: data.creature,
    faction: data.faction,
    links: data.links,
    language: data.language,
    find: said(data.find, true),
    remember: data.remember,
    weather: data.weather === 'light' ? 'light' : undefined,
    snow: data.snow === undefined || !Number.isFinite(Number(data.snow)) ? undefined : Number(data.snow),
    base: data.base,
  };
}

/** The layers that are off. A name that is no layer is told, because it is a typing error on somebody's page. */
export function hiddenOf({ on }: Options, tell: (words: string) => void = console.warn): Set<string> {
  const wrong = on?.filter((id) => !LAYER_IDS.includes(id)) ?? [];
  if (wrong.length) tell(`The Vraki map has no layer called ${wrong.join(', ')}. It has ${LAYER_IDS.join(', ')}.`);
  const off = new Set(LAYERS.filter((l) => l.own || (on ? !on.includes(l.id) : l.off || l.moves)).map((l) => l.id));
  if (on ? !on.includes('towns') : false) off.add('towns');
  return off;
}

/** A day as the clock counts it. The middle of the day, so that it is light. */
export function dayFrom(day: Options['day']): number | undefined {
  if (!Array.isArray(day)) return day;
  const [date, month, year] = day,
    at = MONTHS[month - 1];
  if (!at || date < 1 || date > at.days || year < 1)
    throw new Error(`The Vraki map can't show day ${date} of month ${month}, ${year} A.G.`);
  return dayOf(year, month - 1, date) + 0.5;
}
