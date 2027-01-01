// Changes in plain words, for the Changes list and tools/apply.ts.
import { PART_WORDS, nameOf, nameOfLayout, partners } from './actions.ts';
import type { SetLevel } from '../danger/danger.ts';
import { spotOf } from './elevation.ts';
import { groundName, RULINGS, stepsChanged } from './factions.ts';
import { layoutList, splitKey, type Atlas, type Item, type Key, type ListedChange } from './model.ts';

const LIST_WORDS: Record<string, string> = {
  places: 'place',
  unnamed: 'unnamed village',
  circles: 'road circle',
  zones: 'zone',
  unplaced: 'waiting name',
  notes: 'note',
  factions: 'the faction',
  events: 'what happened to',
  bases: 'a base of',
  backers: 'the backer',
};
const SPOT = ['x', 'y', 'at', 'cx', 'cy'],
  SHAPE = ['points', 'shapes'];
const FIELDS: Record<string, string> = {
  n: 'number',
  pop: 'population',
  in: 'city',
  from: 'first year',
  to: 'last year',
  look: 'road colour',
  closed: 'area or line',
  surface: 'what it is made of',
  surface_basis: 'how sure what it is made of is',
  height: 'height in metres',
  height_basis: 'how sure its height is',
  height_source: 'where its height comes from',
  lamps: 'metres between its street lamps',
  lamps_basis: 'how sure its street lamps are',
  color: 'colour',
  about: 'what they are',
  why: 'why they exist',
  bonus_name: 'bonus name',
  lane_later: 'how the lane changes',
  lore: 'lore reminder',
  later_from: 'second bonus',
  later_bonus_name: 'second bonus',
  later_bonus: 'second bonus',
  group: 'when it joins',
  place: 'city',
};

export function fieldsChanged(was: Item | null, now: Item | null): string[] {
  const all = new Set([...Object.keys(was ?? {}), ...Object.keys(now ?? {})]);
  return [...all].filter((k) => JSON.stringify(was?.[k]) !== JSON.stringify(now?.[k]));
}
export function describe(atlas: Atlas, c: ListedChange): string {
  const { list } = splitKey(c.key),
    l = layoutList(list);
  const what = l ? (PART_WORDS[l.part] ?? 'layout').toLowerCase() : (LIST_WORDS[list] ?? list);
  const name = nameOf(atlas, c.key, c.now ?? c.was),
    where = l && l.part !== 'head' ? ` in ${nameOfLayout(atlas, l.place)}` : '';
  if (list === 'bandits') {
    const years = (c.now as SetLevel | null)?.years;
    return `Bandits in ${groundName(atlas, splitKey(c.key).id)}: ${years ? setInWords(years) : 'as worked out again'}`;
  }
  if (list === 'elevation') return `Heights: ${heightsInWords(atlas, fieldsChanged(c.was, c.now), c.now)}`;
  if (list === 'holds')
    return `${name}: ${stepsChanged(c.was, c.now) || (c.was?.proposed && !c.now?.proposed ? 'approved' : 'a note')}`;
  if (c.do === 'add') {
    if (l?.part === 'head') return `Started the layout of ${nameOfLayout(atlas, l.place)}`;
    if (list === 'places')
      return `Placed ${name}${c.now?.in ? ` in ${nameOf(atlas, `places/${c.now.in}`)}` : ''} (${c.now?.kind})`;
    if (list === 'unplaced') return `Added ${name} to the names waiting for a spot`;
    return list === 'notes' ? name : `Added ${what} ${name}${where}`;
  }
  if (c.do === 'remove')
    return list === 'unplaced' ? `Took ${name} off the names waiting for a spot` : `Removed ${what} ${name}${where}`;
  let fields = fieldsChanged(c.was, c.now);
  const did: string[] = [];
  if ((list === 'factions' || list === 'backers') && fields.includes('ruling'))
    did.push((RULINGS[String(c.now?.ruling)] ?? '').toLowerCase());
  if (list === 'events' && fields.length) did.push(fields.some((f) => f !== 'basis') ? 'changed' : 'approved');
  if (list === 'bases' && c.now?.basis === 'ruled' && fields.length === 1 && fields[0] === 'basis')
    did.push('approved');
  fields = fields.filter((f) => f !== 'ruling' && !(list === 'events' || (list === 'bases' && f === 'basis')));
  if (fields.includes('name') && c.was?.name) did.push(`renamed (was ${c.was.name})`);
  else if (fields.includes('name')) did.push('named');
  if (list === 'backers') {
    const what = new Set(fields.filter((f) => f !== 'name').map((f) => FIELDS[f] ?? f));
    if (what.size) did.push(`changed ${[...what].join(', ')}`);
    fields = [];
  }
  if (fields.some((f) => SPOT.includes(f))) did.push('moved');
  if (fields.some((f) => SHAPE.includes(f))) did.push('reshaped');
  for (const f of fields)
    if (f !== 'name' && !SPOT.includes(f) && !SHAPE.includes(f))
      did.push(`${FIELDS[f] ?? f} ${short(c.was?.[f])} → ${short(c.now?.[f])}`);
  return `${name}${where}: ${did.join(', ') || 'a note'}`;
}
const short = (v: unknown) =>
  v === undefined || v === null || v === '' ? 'none' : typeof v === 'object' ? 'a list' : String(v);

/** What a zone or a city was set to, in words: "High from 900, worked out from 950". */
const setInWords = (years: [number, number][]) =>
  years.map(([y, l]) => `${['worked out', 'Low', 'Watch out', 'High'][l]} from ${y}`).join(', ');

/** Which heights were changed: how many spots of the grid, and the towns by name. */
function heightsInWords(atlas: Atlas, fields: string[], now: Item | null): string {
  const spots = fields.filter(spotOf).length,
    towns = fields
      .filter((f) => !spotOf(f))
      .map((f) => `${nameOf(atlas, `places/${f}`)} ${now?.[f] === undefined ? 'as worked out again' : `${now[f]} m`}`);
  return (
    [...(spots ? [`${spots} ${spots === 1 ? 'spot' : 'spots'} of the grid`] : []), ...towns].join(', ') || 'a note'
  );
}
/** What the official map has changed too. Nobody reads a list of a hundred spots, so those are counted. */
const clashWords = (key: Key, clash: string[]): string[] => {
  const spots = clash.filter((f) => splitKey(key).list === 'elevation' && spotOf(f));
  return spots.length ? [`${spots.length} spots of the grid`, ...clash.filter((f) => !spots.includes(f))] : clash;
};

export interface ChangeRow {
  key: Key;
  keys: Key[];
  words: string;
  note: string;
  clash: string[];
}
/** The changes a person made, one row for each thing: its other views fold into it. */
export function changeRows(atlas: Atlas): ChangeRow[] {
  const changes = atlas.changes(),
    inside = new Set<Key>(),
    folded = new Map<Key, Key[]>(),
    have = new Map(changes.map((c) => [c.key, c]));
  for (const c of changes) {
    if (splitKey(c.key).list !== 'places') continue;
    const mine = partners(atlas, c.key).filter((k) => have.has(k) && !have.get(k)!.note);
    folded.set(c.key, mine);
    for (const k of mine) inside.add(k);
  }
  return changes
    .filter((c) => !inside.has(c.key))
    .map((c) => {
      const keys = [c.key, ...(folded.get(c.key) ?? [])];
      return {
        key: c.key,
        keys,
        words: describe(atlas, c),
        note: c.note,
        clash: keys.flatMap((k) => clashWords(k, have.get(k)!.clash)),
      };
    });
}
