// What can't be entered from the map yet, for the list in the Add panel (Deovandski, 2026-12-26: "If something is missing,
// or unlinked, add it under the "Add" tab to be resolved"), and the answers to it. Loaded after the map. No screen code.
import { nameOf, nameOfLayout } from './actions.ts';
import { alone, waysIn } from './enter.ts';
import { keyOf, splitKey, type Atlas, type Key } from './model.ts';
import type { Second } from './pixel/inside.ts';

/** Something on the map that can't be entered. `keys` has more than one when several icons are the same thing. */
export interface Shut {
  keys: Key[];
  name: string;
  /** What is missing, in words. */
  why: string;
  /** What was answered about it in this browser: a line of the note for Claude. */
  said: string;
  /** A place that could get a layout of its own. */
  layout?: string;
}
const ANSWER = /^Going in[^:\n]*: (.*)$/m;
export const answerTo = (atlas: Atlas, keys: Key[]): string =>
  keys.map((key) => ANSWER.exec(atlas.noteOf(key))?.[1]).find(Boolean) ?? '';
/** Says what is in there, or that nothing is. It is one line of the note on the place, so the rest of the note stays. */
export function answer(atlas: Atlas, keys: Key[], words: string): void {
  const key = keys.find((k) => ANSWER.test(atlas.noteOf(k))) ?? keys[0],
    said = words.replace(/\s+/g, ' ').trim(),
    rest = atlas.noteOf(key).replace(ANSWER, '').trim(),
    line = said && `Going in${keys.length > 1 ? ` (all ${keys.length} of them)` : ''}: ${said}`;
  atlas.note(key, [rest, line].filter(Boolean).join('\n'));
}

/** A building everybody would expect to walk into. */
const GRAND = /\b(castle|palace|embassy)$/i;
export interface Missing {
  /** Icons with nothing behind them, views no icon leads to, and doors that lost their spot. */
  main: Shut[];
  /** The other landmarks of each city: inns, markets, schools. */
  cities: { id: string; name: string; all: Shut[] }[];
}
const listed = new WeakMap<Atlas, { revision: number; second: Second; list: Missing }>();
export function missing(atlas: Atlas, second: Second): Missing {
  const had = listed.get(atlas);
  if (had?.revision === atlas.revision && had.second === second) return had.list;
  const list = find(atlas, second);
  listed.set(atlas, { revision: atlas.revision, second, list });
  return list;
}
function find(atlas: Atlas, second: Second): Missing {
  const ways = waysIn(atlas, second),
    none = new Set((second.nothing ?? []).map((n) => n.key)),
    main: Shut[] = [],
    empty = new Map<string, Shut>(),
    cities = new Map<string, Shut[]>();
  const shut = (keys: Key[], name: string, why: string, layout?: string): Shut => ({
    keys,
    name,
    why,
    said: answerTo(atlas, keys),
    ...(layout && { layout }),
  });
  for (const [key, p] of [...atlas.all('places'), ...atlas.all('unnamed')]) {
    const { id } = splitKey(key);
    if (ways.has(key) || none.has(key) || p.kind === 'water') continue;
    const name = nameOf(atlas, key);
    if (p.kind !== 'landmark') {
      const same = empty.get(name);
      if (same) same.keys.push(key);
      else empty.set(name, shut([key], name, '', id));
      continue;
    }
    const city = String(p.in ?? '');
    if (GRAND.test(name))
      main.push(shut([key], name, `In ${nameOf(atlas, keyOf('places', city))}. Its inside isn’t drawn yet.`));
    else cities.set(city, [...(cities.get(city) ?? []), shut([key], name, '')]);
  }
  for (const id of atlas.layouts()) {
    // A castle that is only a building of the layout, with no spot of its own.
    for (const [key, b] of atlas.all(`layout:${id}/buildings`))
      if (b.kind === 'castle' && !none.has(key))
        main.push(shut([key], nameOf(atlas, key, b), `In ${nameOfLayout(atlas, id)}. Its inside isn’t drawn yet.`));
    if (![...ways.values()].some((w) => w.view === id && !w.place))
      main.push(
        shut([keyOf(`layout:${id}/head`, id)], nameOfLayout(atlas, id), 'It has a layout, and no icon on the map.'),
      );
  }
  const sides = new Set(second.sides.map((s) => s.id)),
    lone = new Set(alone(second).map((s) => s.id));
  for (const d of second.doors)
    if (d.point && !sides.has(d.view) && atlas.frame(d.view) && !atlas.has(keyOf(`layout:${d.view}/places`, d.point)))
      main.push(
        shut(
          [keyOf(`layout:${d.view}/head`, d.view)],
          `The door “${d.id}” in ${nameOfLayout(atlas, d.view)}`,
          'The spot it stood on is gone from the layout.',
        ),
      );
  for (const s of second.sides)
    if (s.of && s.side !== 'outside' && !lone.has(s.id) && !second.doors.some((d) => d.to === s.id))
      main.push(
        shut(
          [keyOf(`layout:${s.of}/head`, s.of)],
          `${nameOfLayout(atlas, s.of)}: ${s.name ?? s.side}`,
          'It has a picture, and no door leads to it.',
        ),
      );
  for (const it of empty.values()) {
    it.said = answerTo(atlas, it.keys);
    it.why =
      it.keys.length > 1
        ? `${it.keys.length} icons on the map, with nothing behind them.`
        : 'Nothing behind its icon yet.';
    if (it.keys.length > 1) delete it.layout;
    main.push(it);
  }
  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, undefined, { numeric: true });
  return {
    main: main.sort((a, b) => Number(!!a.said) - Number(!!b.said)),
    cities: [...cities]
      .map(([id, all]) => ({ id, name: nameOf(atlas, keyOf('places', id)), all: all.sort(byName) }))
      .sort(byName),
  };
}
/** How many still wait for an answer. */
export const waiting = (all: Shut[]): number => all.filter((s) => !s.said).length;
