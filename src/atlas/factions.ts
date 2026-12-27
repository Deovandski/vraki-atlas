// The factions through the years: how strong each one is on each zone and city, and what a person can change about it.
// No page in here, so it can be tested. The data is drafts/factions.json, whose "_about" explains the fields.
import { Atlas, keyOf, slug, splitKey, type Item, type Key } from './model.ts';
import type { Edits } from './actions.ts';

export const START = 680,
  NOW = 1039,
  END = 1390,
  STEP = 5;
/** The years the slider stops at: every five, and the year of the novels. */
export const YEARS: readonly number[] = [
  ...Array.from({ length: (END - START) / STEP + 1 }, (_, i) => START + i * STEP),
  NOW,
].sort((a, b) => a - b);
export const LEVELS = ['Not there', 'Present', 'Strong', 'Runs it'] as const;
export const RULINGS: Record<string, string> = {
  waiting: 'Not ruled yet',
  approved: 'Approved',
  change: 'Needs changes',
  rejected: 'Turned down',
};
export const SHOWS = { all: 'Everything', old: 'No new factions', settled: 'No proposals' } as const;
export type Show = keyof typeof SHOWS;
/** [year, strength]: 0 not there, 1 present, 2 strong, 3 runs it. */
export type Step = [number, number];
export type Basis = 'written' | 'ruled' | 'proposed';

export interface Faction extends Item {
  id: string;
  name: string;
  color: string;
  new: boolean;
  ruling: string;
  about: string;
  why?: string;
}
export interface Hold extends Item {
  id: string;
  faction: string;
  ground: string;
  years: Step[];
  written: [number, number][];
  ruled: number[];
  /** Held once and not any more, on a map that shows one year alone (src/shared-map/data.ts). */
  once?: true;
  proposed?: [number, number][];
}
export interface FactionEvent extends Item {
  id: string;
  faction: string;
  year: number | null;
  text: string;
  source?: string;
  basis: Basis;
}
export interface Base extends Item {
  id: string;
  faction: string;
  place: string;
  from: number | null;
  to: number | null;
  basis: Basis;
}
export interface WorldEvent {
  year: number;
  text: string;
  source: string;
}

/** Everything about the factions as it is now, sorted out once per change. */
export interface Book {
  factions: Map<string, Faction>;
  holds: Hold[];
  byGround: Map<string, Hold[]>;
  events: FactionEvent[];
  bases: Base[];
}
const books = new WeakMap<Atlas, { revision: number; book: Book }>();
export function bookOf(atlas: Atlas): Book {
  const kept = books.get(atlas);
  if (kept?.revision === atlas.revision) return kept.book;
  const list = <T extends Item>(name: string) => atlas.all(name).map(([, it]) => it as T);
  const factions = new Map(list<Faction>('factions').map((f) => [f.id, f]));
  const mine = <T extends { faction: string }>(all: T[]) => all.filter((it) => factions.has(it.faction));
  const book: Book = {
    factions,
    holds: mine(list<Hold>('holds')),
    byGround: new Map(),
    events: mine(list<FactionEvent>('events')),
    bases: mine(list<Base>('bases')),
  };
  for (const h of book.holds) book.byGround.set(h.ground, [...(book.byGround.get(h.ground) ?? []), h]);
  books.set(atlas, { revision: atlas.revision, book });
  return book;
}

export const holdKey = (faction: string, ground: string): Key => keyOf('holds', `${faction}@${ground}`);
/** The zone or the city a ground is, as an item of the map. */
export const groundKey = (ground: string): Key =>
  ground.startsWith('place:') ? keyOf('places', ground.slice(6)) : keyOf('zones', ground);
export const groundName = (atlas: Atlas, ground: string): string =>
  String(atlas.get(groundKey(ground))?.name ?? ground.replace('place:', ''));

export function levelAt(years: Step[], y: number): number {
  for (let i = 0; i < years.length; i++) {
    const [b, m] = years[i];
    if (y === b) return m;
    if (y < b) {
      if (!i) return 0;
      const [a, l] = years[i - 1];
      return l + ((m - l) * (y - a)) / (b - a);
    }
  }
  return 0;
}
/** A strength that has nearly faded doesn't count any more. */
export const FAINT = 0.25;
/** The nearest of LEVELS. Anything that still shows is at least present. */
export const levelNumber = (l: number): number => (l < FAINT ? 0 : Math.max(1, Math.round(l)));

/** Whether a hold is in the lore, ruled by Deovandski, or proposed, in one year. */
export function basisAt(faction: Faction, hold: Hold, y: number): Basis {
  const after = hold.years.findIndex(([a]) => a >= y),
    next = hold.years[after]?.[0],
    before = next === y ? y : hold.years[after - 1]?.[0];
  if (hold.ruled.includes(next) && hold.ruled.includes(before)) return 'ruled';
  if (hold.written.some(([a, b]) => y >= a && y <= b)) return 'written';
  return faction.ruling === 'approved' && !hold.proposed?.some(([a, b]) => y >= a && y <= b) ? 'ruled' : 'proposed';
}
function strength(faction: Faction, hold: Hold, y: number, show: Show): number {
  if (faction.ruling === 'rejected' || (show === 'old' && faction.new)) return 0;
  const l = levelAt(hold.years, y);
  return l < FAINT || (show === 'settled' && basisAt(faction, hold, y) === 'proposed') ? 0 : l;
}
export interface Holder {
  faction: Faction;
  hold: Hold;
  level: number;
  basis: Basis;
}
/** Who is on a ground in a year, the strongest first. */
export function holders(book: Book, ground: string, y: number, show: Show, only: string | null = null): Holder[] {
  return (book.byGround.get(ground) ?? [])
    .filter((h) => !only || h.faction === only)
    .map((hold) => {
      const faction = book.factions.get(hold.faction)!;
      return { faction, hold, level: strength(faction, hold, y, show), basis: basisAt(faction, hold, y) };
    })
    .filter((h) => h.level > 0)
    .sort((a, b) => b.level - a.level);
}
/** How much ground a faction holds in a year: its strengths added up. */
export function reach(book: Book, faction: string, y: number, show: Show): number {
  const f = book.factions.get(faction);
  return f ? book.holds.reduce((sum, h) => (h.faction === faction ? sum + strength(f, h, y, show) : sum), 0) : 0;
}
/** What happened since the slider's stop before this year. */
export function eventsAt(book: Book, y: number, show: Show, only: string | null): FactionEvent[] {
  const since = [...YEARS].reverse().find((a) => a < y) ?? 0;
  return book.events
    .filter((e) => {
      const f = book.factions.get(e.faction)!;
      return (
        e.year !== null &&
        e.year > since &&
        e.year <= y &&
        (!only || e.faction === only) &&
        f.ruling !== 'rejected' &&
        !(show === 'old' && f.new) &&
        !(show === 'settled' && e.basis === 'proposed')
      );
    })
    .sort((a, b) => a.year! - b.year!);
}

// ---------------------------------------------------------------- changes

/** The steps after a strength is set in one year. From the last step on it stays as set, until another year says
 *  otherwise. `set` are the years that were touched. */
export function withLevel(years: Step[], y: number, level: number): { years: Step[]; set: number[] } {
  const was = levelAt(years, y),
    before = years.filter(([a]) => a < y),
    after = years.filter(([a]) => a > y),
    last = before.at(-1);
  const steps: Step[] = [...before],
    set = [y];
  if (!after.length && !years.some(([a]) => a === y)) {
    if (!level) return { years, set: [] };
    // They were gone and come back: they stay gone until now, instead of growing all along.
    if (last && last[1] > 0 && last[0] + 1 < y) {
      steps.push([last[0] + 1, 0]);
      set.push(last[0] + 1);
    }
    if (last && last[0] < y - STEP) {
      steps.push([y - STEP, 0]);
      set.push(y - STEP);
    }
  }
  steps.push([y, level]);
  if (after.length && was > 0 && after.every(([, l]) => l === was)) {
    const end = after.at(-1)![0];
    if (level) {
      steps.push([end, level]);
      set.push(end);
    }
  } else if (after.length) steps.push(...after);
  else if (level && y < END) {
    steps.push([END, level]);
    set.push(END);
  }
  return { years: steps, set: set.sort((a, b) => a - b) };
}
function saved(hold: Hold, years: Step[], set: number[]): Item | null {
  if (!years.some(([, l]) => l > 0)) return null;
  const ruled = years.map(([y]) => y).filter((y) => set.includes(y) || hold.ruled.includes(y));
  return { ...hold, years, ruled };
}
export function setLevel(atlas: Atlas, faction: string, ground: string, y: number, level: number): Edits {
  const key = holdKey(faction, ground),
    hold = (atlas.get(key) as Hold | undefined) ?? {
      id: splitKey(key).id,
      faction,
      ground,
      years: [],
      written: writtenBefore(atlas, key),
      ruled: [],
    };
  const next = withLevel(keepLore(hold, y), y, level);
  return next.set.length ? { [key]: saved(hold, next.years, next.set) } : {};
}
/** The steps with the ends of the lore's years pinned, so a strength set outside them doesn't bend what is written. */
function keepLore(hold: Hold, y: number): Step[] {
  const years = [...hold.years],
    prev = years.findLast(([a]) => a < y)?.[0] ?? y,
    next = years.find(([a]) => a > y)?.[0] ?? y;
  if (years.some(([a]) => a === y) || hold.written.some(([a, b]) => y >= a && y <= b)) return years;
  for (const end of hold.written.flat()) if (end > prev && end < next) years.push([end, levelAt(hold.years, end)]);
  return years.sort((a, b) => a[0] - b[0]);
}
/** A hold that was taken away and is set again still knows which years the lore covers. */
const writtenBefore = (atlas: Atlas, key: Key) => (atlas.base.get(key) as Hold | undefined)?.written ?? [];

/** Change one step of a hold, or take it out (`to` null). */
export function setStep(atlas: Atlas, key: Key, year: number, to: Step | null): Edits {
  const hold = atlas.get(key) as Hold | undefined;
  if (!hold) return {};
  const years = hold.years.filter(([a]) => a !== year && a !== to?.[0]);
  if (to) years.push(to);
  return {
    [key]: saved(
      hold,
      years.sort((a, b) => a[0] - b[0]),
      to ? [to[0]] : [],
    ),
  };
}

/** What still waits for a yes in one faction, apart from the faction itself. */
export function stillProposed(atlas: Atlas, id: string): Key[] {
  return ['holds', 'events', 'bases'].flatMap((list) =>
    atlas
      .all(list)
      .filter(([, it]) => it.faction === id && (it.basis === 'proposed' || Array.isArray(it.proposed)))
      .map(([key]) => key),
  );
}
/** Say yes to a faction and to everything proposed about it. */
export function approve(atlas: Atlas, id: string): Edits {
  const edits: Edits = { [keyOf('factions', id)]: { ...atlas.get(keyOf('factions', id))!, ruling: 'approved' } };
  for (const key of stillProposed(atlas, id)) {
    const { proposed: _proposed, ...it } = atlas.get(key)!;
    edits[key] = (it.basis ? { ...it, basis: 'ruled' } : it) as Item;
  }
  return edits;
}

export function addFaction(atlas: Atlas, name: string, color: string): { edits: Edits; id: string } {
  const id = atlas.freeId('factions', slug(name));
  return { id, edits: { [keyOf('factions', id)]: { id, name, color, new: true, ruling: 'waiting', about: '' } } };
}
/** Take away a faction a person added themselves. One of the drafts is turned down instead, so the no is kept. */
export function removeFaction(atlas: Atlas, id: string): Edits {
  const edits: Edits = { [keyOf('factions', id)]: null };
  for (const list of ['holds', 'events', 'bases'])
    for (const [key, it] of atlas.all(list)) if (it.faction === id) edits[key] = null;
  return edits;
}
export function addEvent(atlas: Atlas, faction: string, year: number): { edits: Edits; id: string } {
  const id = atlas.freeId('events', `${faction}-${year}`);
  return { id, edits: { [keyOf('events', id)]: { id, faction, year, basis: 'ruled', text: '' } } };
}
/** An event a person changes or approves is their ruling. */
export function editEvent(atlas: Atlas, id: string, fields: Partial<Pick<FactionEvent, 'year' | 'text'>>): Edits {
  const key = keyOf('events', id),
    it = atlas.get(key);
  return it ? { [key]: { ...it, ...fields, basis: 'ruled' } } : {};
}
export function addBase(faction: string, place: string, from: number | null, to: number | null): Edits {
  const id = `${faction}@${place}`;
  return { [keyOf('bases', id)]: { id, faction, place, from, to, basis: 'ruled' } };
}
export function editBase(atlas: Atlas, id: string, fields: { from?: number | null; to?: number | null }): Edits {
  const key = keyOf('bases', id),
    it = atlas.get(key);
  return it ? { [key]: { ...it, ...fields, basis: 'ruled' } } : {};
}

/** The steps that differ, in words: "1040 Strong, 1390 Strong". */
export function stepsChanged(was: Item | null, now: Item | null): string {
  const a = new Map((was as Hold | null)?.years ?? []),
    b = new Map((now as Hold | null)?.years ?? []);
  return [...new Set([...a.keys(), ...b.keys()])]
    .sort((x, y) => x - y)
    .filter((y) => a.get(y) !== b.get(y))
    .map((y) => (b.has(y) ? `${y} ${LEVELS[b.get(y)!]?.toLowerCase() ?? b.get(y)}` : `${y} taken out`))
    .join(', ');
}
/** The lore a change to a hold goes against: the years in it that were written with another strength. */
export function loreChanged(was: Hold, now: Hold | null): string[] {
  const out: string[] = [];
  for (const [from, to] of was.written) {
    const years = [...new Set([from, to, ...was.years.map(([y]) => y), ...(now?.years ?? []).map(([y]) => y)])]
      .filter((y) => y >= from && y <= to)
      .sort((a, b) => a - b);
    for (const y of years) {
      const a = levelNumber(levelAt(was.years, y)),
        b = levelNumber(levelAt(now?.years ?? [], y));
      if (a !== b) out.push(`${y} was ${LEVELS[a].toLowerCase()}, now ${LEVELS[b].toLowerCase()}`);
    }
  }
  return out;
}
