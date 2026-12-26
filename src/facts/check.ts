// The one check: is what a game made still the place? It reads the fact sheet and the game's file, never the game's code,
// so it is the same for every engine. Used by tools/facts.ts, the Facts page and `npm test`.
import { FORMAT, madeMisfits, type Day, type Facts, type Limit, type Living, type Made } from './model.ts';

export interface Finding {
  limit: string;
  says: string;
  where: string[];
}
export interface Result {
  /** Wrong shape, or for another place: nothing else was checked. */
  unreadable: string[];
  /** An "always" limit that doesn't hold. */
  broken: Finding[];
  /** A "usually" limit that doesn't hold, and the file doesn't say why. */
  unexplained: Finding[];
  /** A "usually" limit that doesn't hold, with the game's reason. */
  explained: (Finding & { reason: string })[];
  /** Too little in the file to tell. */
  untested: Finding[];
}
/** How many days of each state the check wants before it compares averages. */
export const ENOUGH = 20;
type Say = string[] | { untested: string };

const sum = (d: Day, of: (l: Living) => boolean) => d.lives.filter(of).reduce((n, l) => n + l.count, 0);
const each = (m: Made, ok: (d: Day) => boolean): string[] => m.days.filter((d) => !ok(d)).map((d) => `day ${d.day}`);
const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
function neighbours(d: Day): Map<string, [string, number][]> {
  const near = new Map<string, [string, number][]>(d.rooms.map((r) => [r.id, []]));
  for (const w of d.ways) {
    near.get(w.a)?.push([w.b, w.steps]);
    near.get(w.b)?.push([w.a, w.steps]);
  }
  return near;
}
/** The shortest way from any start to each room, in steps. */
export function distances(d: Day, starts = d.starts): Map<string, number> {
  const near = neighbours(d),
    far = new Map<string, number>(),
    open = new Map(starts.filter((s) => near.has(s)).map((s) => [s, 0]));
  while (open.size) {
    const [id, n] = [...open].reduce((a, b) => (b[1] < a[1] ? b : a));
    open.delete(id);
    far.set(id, n);
    for (const [to, steps] of near.get(id)!)
      if (near.has(to) && !far.has(to) && n + steps < (open.get(to) ?? Infinity)) open.set(to, n + steps);
  }
  return far;
}
/** The same rooms joined the same way, whatever order they are listed in. Who is inside doesn't count. */
const plan = (d: Day) =>
  JSON.stringify([
    d.rooms.map((r) => `${r.id} ${r.kind} ${r.floor}`).sort(),
    d.ways.map((w) => [w.a, w.b].sort().join(' ')).sort(),
  ]);

/** The tests a limit can name. A new one is a new line here, a row in facts/README.md, and a broken example. */
export const TESTS: Record<string, (m: Made, l: Limit, f: Facts) => Say> = {
  'known-rooms': (m, _l, f) =>
    each(m, (d) =>
      d.rooms.every((r) => {
        const k = f.rooms.find((x) => x.id === r.kind);
        return k ? k.group === r.group : f.groups.some((g) => g.id === r.group);
      }),
    ),
  'known-beings': (m, _l, f) =>
    each(m, (d) => d.lives.every((l) => l.own === 1 || f.beings.some((b) => b.id === l.being))),
  'all-reached': (m) => each(m, (d) => distances(d).size === d.rooms.length),
  changes: (m, l, f) => {
    const every = f.changes.find((c) => c.id === l.about)!.every,
      days = new Map(m.days.map((d) => [d.day, d]));
    const pairs = m.days.flatMap((d) => (days.has(d.day + every) ? [[d, days.get(d.day + every)!]] : []));
    return pairs.length
      ? pairs.filter(([a, b]) => plan(a) === plan(b)).map(([, b]) => `day ${b.day}`)
      : { untested: `it needs two days, ${every} apart` };
  },
  'rises-with-state': (m, _l, f) => {
    const hostile = (l: Living) => l.own === 1 || f.beings.find((b) => b.id === l.being)?.hostile === 1;
    const by = f.states.map((s) => m.days.filter((d) => d.state === s.id).map((d) => sum(d, hostile)));
    if (by.some((n) => n.length < ENOUGH)) return { untested: `it needs ${ENOUGH} days of each state` };
    return f.states
      .slice(1)
      .flatMap((s, i) =>
        mean(by[i + 1]) > mean(by[i])
          ? []
          : [`${s.name} (${mean(by[i + 1]).toFixed(1)}) is not above ${f.states[i].name} (${mean(by[i]).toFixed(1)})`],
      );
  },
  'at-most-beings': (m, l) => each(m, (d) => sum(d, (x) => x.being === l.about) <= l.number),
  'at-most-rooms': (m, l) => each(m, (d) => d.rooms.filter((r) => r.kind === l.about).length <= l.number),
  'at-least-group': (m, l) => each(m, (d) => d.rooms.filter((r) => r.group === l.about).length >= l.number),
  // On each floor, the rooms of a group are joined, straight or through rooms of the group "about" and ways in and out.
  'groups-joined': (m, l) =>
    each(m, (d) => {
      const near = neighbours(d),
        by = new Map(d.rooms.map((r) => [r.id, r])),
        between = [l.about, 'way'],
        done = new Set<string>();
      return d.rooms.every((r) => {
        const key = `${r.floor} ${r.group}`;
        if (between.includes(r.group) || done.has(key)) return true;
        done.add(key);
        const got = new Set([r.id]),
          line = [r.id];
        while (line.length)
          for (const [to] of near.get(line.pop()!)!) {
            const n = by.get(to);
            if (n && !got.has(to) && n.floor === r.floor && (n.group === r.group || between.includes(n.group))) {
              got.add(to);
              line.push(to);
            }
          }
        return d.rooms.every((x) => x.floor !== r.floor || x.group !== r.group || got.has(x.id));
      });
    }),
  // Every fixed spot is there, once, as its own kind of room, and people come in by exactly the ones that are ways in.
  'has-fixed': (m, _l, f) =>
    each(m, (d) =>
      f.fixed.every((x) => {
        const here = d.rooms.filter((r) => r.fixed === x.id);
        return here.length === 1 && here[0].kind === x.room && d.starts.includes(here[0].id) === (x.way_in === 1);
      }),
    ),
  // From each way in, the shortest way to a fixed spot is "number" steps on average, give or take "within". A way in that
  // doesn't lead there that day is left out, as long as another one does.
  'average-way': (m, l) => {
    if (m.days.length < ENOUGH) return { untested: `it needs ${ENOUGH} days` };
    const n = m.days.flatMap((d) => {
        const spot = d.rooms.find((r) => r.fixed === l.about)?.id ?? '',
          from = d.starts.map((s) => distances(d, [s]).get(spot)).filter((x) => x !== undefined);
        return from.length ? from : [NaN];
      }),
      at = mean(n);
    return Math.abs(at - l.number) <= l.within
      ? []
      : [Number.isNaN(at) ? 'some days it can’t be reached' : `it is ${at.toFixed(1)}`];
  },
};

export function check(f: Facts, value: unknown): Result {
  const out: Result = { unreadable: madeMisfits(value), broken: [], unexplained: [], explained: [], untested: [] };
  if (out.unreadable.length) return out;
  const m = value as Made;
  if (m.format !== FORMAT) out.unreadable.push(`it has format ${m.format}, and this check reads format ${FORMAT}`);
  if (m.place !== f.place) out.unreadable.push(`it is for "${m.place}", not "${f.place}"`);
  if (!m.days.length) out.unreadable.push('it has no days');
  for (const d of m.days) {
    if (f.states.length ? !f.states.some((s) => s.id === d.state) : d.state)
      out.unreadable.push(`day ${d.day} has the state "${d.state}", which ${f.name} doesn't have`);
    const ids = new Set(d.rooms.map((r) => r.id));
    if (ids.size !== d.rooms.length) out.unreadable.push(`day ${d.day} uses a room id twice`);
    if (
      !d.starts.length ||
      [...d.starts, ...d.ways.flatMap((w) => [w.a, w.b]), ...d.lives.map((l) => l.room)].some((id) => !ids.has(id))
    )
      out.unreadable.push(`day ${d.day} has no way in, or names a room it doesn't have`);
  }
  if (out.unreadable.length) return out;
  for (const l of f.limits) {
    const say = TESTS[l.test](m, l, f),
      at = (where: string[]): Finding => ({ limit: l.id, says: l.says, where }),
      reason = m.reasons.find((r) => r.limit === l.id && r.says.trim());
    if (!Array.isArray(say)) out.untested.push(at([say.untested]));
    else if (!say.length) continue;
    else if (l.strength === 'always') out.broken.push(at(say));
    else if (reason) out.explained.push({ ...at(say), reason: reason.says });
    else out.unexplained.push(at(say));
  }
  return out;
}
