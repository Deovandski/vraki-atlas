// The backers of The Lenders of Vraki: who can stand behind the player's guild, each with a bonus and a catch. They are
// game design, not lore, so they live in the game's repository (data/backers.json there, whose _about explains the
// fields) and are kept apart from the factions' history. One thing here ties the two: a backer's `faction`.
import { START, YEARS, levelAt, type Book } from './factions.ts';
import { keyOf, slug, type Atlas, type Item, type Key } from './model.ts';

export interface Backer extends Item {
  id: string;
  name: string;
  group: string;
  lane: string;
  lane_later?: string;
  faction?: string;
  place?: string;
  years?: string;
  lore: string;
  bonus_name: string;
  bonus: string;
  later_from?: number;
  later_bonus_name?: string;
  later_bonus?: string;
  catch: string;
  note?: string;
  ruling: string;
}
type Edits = Record<Key, Item | null>;

export const GROUPS: Record<string, string> = {
  opening: 'The opening six',
  today: 'Today’s factions',
  'before-novels': 'New factions before the novels',
  'after-novels': 'New factions after the novels',
};
export const LANES: Record<string, string> = {
  fair: 'Fair',
  neutral: 'Neutral',
  shark: 'Shark',
  hidden: 'Hidden',
  rival: 'Rival',
};
/** Fields a backer only has when there is something in them. */
const OPTIONAL = ['lane_later', 'faction', 'place', 'years', 'later_from', 'later_bonus_name', 'later_bonus', 'note'];

export const backersOf = (atlas: Atlas): Backer[] => atlas.all('backers').map(([, b]) => b as Backer);
export const inLane = (all: Backer[], lane: string): Backer[] => (lane ? all.filter((b) => b.lane === lane) : all);

export function edit(atlas: Atlas, id: string, fields: Record<string, unknown>): Edits {
  const key = keyOf('backers', id),
    was = atlas.get(key);
  if (!was) return {};
  const now: Item = { ...was, ...fields };
  for (const k of OPTIONAL) if (now[k] === '' || now[k] === undefined) delete now[k];
  return { [key]: now };
}
export function add(atlas: Atlas, name: string): { edits: Edits; id: string } {
  const id = atlas.freeId('backers', slug(name));
  const made: Backer = {
    id,
    name,
    group: 'today',
    lane: 'neutral',
    lore: '',
    bonus_name: '',
    bonus: '',
    catch: '',
    ruling: 'waiting',
  };
  return { id, edits: { [keyOf('backers', id)]: made } };
}
/** When a backer's faction is on the map, in the slider's steps: "830 to the end", "955 to 1085, 1205 to the end". */
export function yearsOnMap(book: Book, faction: string): string {
  const holds = book.holds.filter((h) => h.faction === faction),
    spans: string[] = [];
  let from = 0;
  for (const y of YEARS) {
    const on = holds.some((h) => levelAt(h.years, y) > 0);
    if (on && !from) from = y;
    if (!on && from) {
      spans.push(`${from} to ${y}`);
      from = 0;
    }
  }
  if (from) spans.push(from === START ? 'the whole time' : `${from} to the end`);
  return spans.join(', ');
}
