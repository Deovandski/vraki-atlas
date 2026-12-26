// Fact sheets: what is true about a place that changes, such as Bahyum Castle, for any game in any engine. The format is
// in facts/README.md. No screen code here; `npm test` covers it.
import factsShape from '../../facts/facts.schema.json' with { type: 'json' };
import madeShape from '../../facts/made.schema.json' with { type: 'json' };

/** Whose word it is: in the lore (with its source), Deovandski's ruling, or a proposal that waits for him. */
export type Basis = 'written' | 'ruled' | 'proposed';
export interface Fact {
  id: string;
  says: string;
  basis: Basis;
  source: string;
  layer: 'public' | 'bts';
}
export interface Change {
  id: string;
  what: string;
  every: number;
  unit: string;
  because: string;
}
export interface State {
  id: string;
  level: number;
  name: string;
  means: string;
}
export interface Group {
  id: string;
  name: string;
}
export interface Room {
  id: string;
  name: string;
  group: string;
  basis: Basis;
  source: string;
}
export interface Being {
  id: string;
  name: string;
  hostile: number;
  basis: Basis;
  source: string;
}
/** A spot that never moves. `at` is its point on the world map, as the editor names it (`places/forway`, `unnamed/unnamed-16`),
 *  or "". `way_in` is 1 when people come in there. */
export interface Fixed {
  id: string;
  name: string;
  room: string;
  at: string;
  way_in: number;
  basis: Basis;
  source: string;
}
/** What the place does outside itself: a zone of the map, by its id, and how strongly (1 is the weakest). */
export interface Effect {
  id: string;
  says: string;
  zone: string;
  level: number;
  because: string;
  basis: Basis;
  source: string;
}
export interface Limit {
  id: string;
  says: string;
  test: string;
  about: string;
  number: number;
  within: number;
  strength: 'always' | 'usually';
  because: string;
  basis: Basis;
  source: string;
}
export interface Free {
  id: string;
  says: string;
}
export interface Facts {
  format: number;
  revision: number;
  place: string;
  name: string;
  status: string;
  step: string;
  facts: Fact[];
  changes: Change[];
  states: State[];
  groups: Group[];
  rooms: Room[];
  beings: Being[];
  fixed: Fixed[];
  effects: Effect[];
  limits: Limit[];
  free: Free[];
}
/** What a game made: the place as it was on some days. No positions, so any shape fits. */
export interface MadeRoom {
  id: string;
  kind: string;
  group: string;
  floor: number;
  fixed: string;
}
export interface Way {
  a: string;
  b: string;
  steps: number;
}
export interface Living {
  room: string;
  being: string;
  count: number;
  own: number;
}
export interface Day {
  day: number;
  state: string;
  starts: string[];
  rooms: MadeRoom[];
  ways: Way[];
  lives: Living[];
}
export interface Made {
  format: number;
  place: string;
  revision: number;
  game: string;
  reasons: { limit: string; says: string }[];
  days: Day[];
}

export const FORMAT = 1;
/** The lists of a fact sheet, in the order they are kept. */
export const LISTS = [
  'facts',
  'changes',
  'states',
  'groups',
  'rooms',
  'beings',
  'fixed',
  'effects',
  'limits',
  'free',
] as const;
export type List = (typeof LISTS)[number];
export type Row = { id: string } & Record<string, string | number>;

interface Shape {
  type?: string;
  enum?: (string | number)[];
  minimum?: number;
  pattern?: string;
  items?: Shape;
  required?: string[];
  properties?: Record<string, Shape>;
}
/** Does a value have the shape a schema file gives? It knows only what our two schemas use. Returns what is wrong. */
export function misfits(value: unknown, shape: Shape, at = 'the file'): string[] {
  if (shape.enum && !shape.enum.includes(value as string))
    return [`${at} is ${JSON.stringify(value)}, not one of ${shape.enum.join(', ')}`];
  if (shape.type === 'array')
    return Array.isArray(value)
      ? value.flatMap((v, i) => misfits(v, shape.items!, `${at}, ${(v as Row | null)?.id ?? `line ${i + 1}`}`))
      : [`${at} is not a list`];
  if (shape.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [`${at} is not a set of fields`];
    const v = value as Record<string, unknown>,
      known = shape.properties!;
    return [
      ...shape.required!.filter((k) => !(k in v)).map((k) => `${at} has no "${k}"`),
      ...Object.keys(v)
        .filter((k) => !Object.hasOwn(known, k))
        .map((k) => `${at} has an unknown "${k}"`),
      ...Object.keys(v)
        .filter((k) => Object.hasOwn(known, k))
        .flatMap((k) => misfits(v[k], known[k], `${at}, ${k}`)),
    ];
  }
  if (shape.type === 'integer')
    return Number.isSafeInteger(value) && (value as number) >= (shape.minimum ?? -Infinity)
      ? []
      : [`${at} is not a whole number${shape.minimum === undefined ? '' : ` from ${shape.minimum} up`}`];
  if (typeof value !== 'string') return [`${at} is not text`];
  return shape.pattern && !new RegExp(shape.pattern).test(value)
    ? [`${at} is "${value}": an id is small letters, numbers and dashes`]
    : [];
}
export const madeMisfits = (v: unknown): string[] => misfits(v, madeShape as Shape);

/** Everything wrong with a fact sheet: its shape, ids used twice, and names that point at nothing. */
export function problems(value: unknown, tests: string[]): string[] {
  const shape = misfits(value, factsShape as Shape);
  if (shape.length) return shape;
  const f = value as Facts,
    out: string[] = [];
  const ids = Object.fromEntries(LISTS.map((l) => [l, new Set<string>()])) as Record<List, Set<string>>;
  for (const l of LISTS)
    for (const r of f[l]) {
      if (ids[l].has(r.id)) out.push(`${l}: the id "${r.id}" is used twice`);
      ids[l].add(r.id);
    }
  const need = (list: List, id: string, who: string) => {
    if (!ids[list].has(id)) out.push(`${who} points at "${id}", which is not in ${list}`);
  };
  for (const l of ['facts', 'rooms', 'beings', 'fixed', 'effects', 'limits'] as const)
    for (const r of f[l])
      if (r.basis === 'written' && !r.source) out.push(`${l}: "${r.id}" says it is written, with no source`);
  for (const r of f.rooms) need('groups', r.group, `the room "${r.id}"`);
  if (!f.rooms.some((r) => r.group === 'way')) out.push('no room is in the group "way", the ways in and through');
  for (const r of f.fixed) need('rooms', r.room, `the fixed spot "${r.id}"`);
  for (const r of f.changes) need('facts', r.because, `the change "${r.id}"`);
  for (const r of f.effects) need('facts', r.because, `the effect "${r.id}"`);
  f.states.forEach((s, i) => {
    if (s.level !== i + 1)
      out.push(`the states are not in order: "${s.id}" is number ${i + 1} and has level ${s.level}`);
  });
  const about: Record<string, List> = {
    'at-most-beings': 'beings',
    'at-most-rooms': 'rooms',
    'at-least-group': 'groups',
    'groups-joined': 'groups',
    'average-way': 'fixed',
    changes: 'changes',
  };
  for (const l of f.limits) {
    need('facts', l.because, `the limit "${l.id}"`);
    if (!tests.includes(l.test))
      out.push(`the limit "${l.id}" uses the test "${l.test}", which the check doesn't know`);
    if (about[l.test]) need(about[l.test], l.about, `the limit "${l.id}"`);
  }
  return out;
}

/** The names a fact sheet uses that the official map doesn't have. `keys` are the map's, as `places/forway` or `zones/bahyum`. */
export const lostOnMap = (f: Facts, keys: Set<string>): string[] => [
  ...f.fixed
    .filter((r) => r.at && !keys.has(r.at))
    .map((r) => `the fixed spot "${r.id}" is at "${r.at}", which is not on the map`),
  ...f.effects
    .filter((r) => !keys.has(`zones/${r.zone}`))
    .map((r) => `the effect "${r.id}" names the zone "${r.zone}", which is not on the map`),
];

/** An id for a new row, from its words. An id never changes afterwards, even when the words do. */
export function newId(words: string, taken: Iterable<string>): string {
  const used = new Set(taken),
    base =
      words
        .normalize('NFD')
        .replace(/[̀-ͯ’']/g, '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(Boolean)
        .slice(0, 4)
        .join('-') || 'new';
  for (let n = 1; ; n++) {
    const id = n === 1 ? base : `${base}-${n}`;
    if (!used.has(id)) return id;
  }
}

export interface Edit {
  list: List | 'sheet';
  id: string;
  was: Row | null;
  now: Row | null;
}
/** What changed between two fact sheets, row by row. */
export function edits(was: Facts, now: Facts): Edit[] {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b),
    out: Edit[] = [];
  for (const l of LISTS) {
    const a = was[l] as unknown as Row[],
      b = now[l] as unknown as Row[];
    for (const r of a) {
      const n = b.find((x) => x.id === r.id) ?? null;
      if (!same(r, n)) out.push({ list: l, id: r.id, was: r, now: n });
    }
    for (const r of b) if (!a.some((x) => x.id === r.id)) out.push({ list: l, id: r.id, was: null, now: r });
  }
  return out;
}

/** Deovandski's saved file made official: the rows he changed or added are his ruling from that day, and the revision
 *  goes up by one. Rows he left alone keep whose word they were. */
export function rule(was: Facts, now: Facts, date: string): Facts {
  const changed = edits(was, now).filter((e) => e.now);
  if (!edits(was, now).length) return was;
  const next = structuredClone(now);
  for (const e of changed) {
    const row = (next[e.list as List] as unknown as Row[]).find((r) => r.id === e.id)!;
    if ('basis' in row) {
      row.basis = 'ruled';
      row.source = `Deovandski, ${date}`;
    }
  }
  return { ...next, format: was.format, place: was.place, revision: was.revision + 1 };
}

/** The file, one row a line, so two changes to it merge. */
export function print(value: object): string {
  const line = (v: unknown): string =>
    Array.isArray(v)
      ? `[${v.map(line).join(', ')}]`
      : v && typeof v === 'object'
        ? `{${Object.entries(v)
            .map(([k, x]) => `${JSON.stringify(k)}: ${line(x)}`)
            .join(', ')}}`
        : JSON.stringify(v);
  return `{\n${Object.entries(value)
    .map(
      ([k, v]) =>
        ` ${JSON.stringify(k)}: ${Array.isArray(v) && v.length ? `[\n${v.map((r) => `  ${line(r)}`).join(',\n')}\n ]` : line(v)}`,
    )
    .join(',\n')}\n}\n`;
}
