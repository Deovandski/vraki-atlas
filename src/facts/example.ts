// An example of a place, made only from its fact sheet: it shows Deovandski what his limits allow, and gives the games
// something to try the check on. It is not the castle of any game: each game makes its own.
import { dice } from '../atlas/pixel/canvas.ts';
import { caverns, deepest } from './caverns.ts';
import { FORMAT, type Day, type Facts, type Made, type MadeRoom } from './model.ts';

export const COLS = 6,
  ROWS = 4;
/** Where a room is drawn: on which drawing, in which cell. `half` is one that takes half a cell. */
export interface Spot {
  room: string;
  floor: number;
  x: number;
  y: number;
  half?: boolean;
}
export interface Example {
  day: Day;
  spots: Spot[];
}

/** One day of the place. The same day and state always give the same rooms. */
export function example(f: Facts, day: number, state: string, floors = 3, size = 15): Example {
  if (deepest(f)) return caverns(f, day, state, size);
  const next = dice(`${f.place} ${day} ${state}`),
    below = (n: number) => Math.floor(next() * n),
    pick = <T>(a: T[]): T => a[below(a.length)];
  const level = f.states.find((s) => s.id === state)?.level ?? 1;
  const most = (test: string, about: string) =>
    Math.min(Infinity, ...f.limits.filter((l) => l.test === test && l.about === about).map((l) => l.number));
  const loose = f.limits.find((l) => l.test === 'groups-joined')?.about ?? 'ruins';
  const kinds = (g: string) => f.rooms.filter((r) => r.group === g),
    wings = f.groups.filter((g) => g.id !== loose && g.id !== 'way' && kinds(g.id).length);
  const out: Day = { day, state, starts: [], rooms: [], ways: [], lives: [] },
    spots: Spot[] = [],
    used = new Map<string, number>();
  const near = (c: number) => {
    const x = c % COLS,
      out: number[] = [];
    if (x) out.push(c - 1);
    if (x < COLS - 1) out.push(c + 1);
    if (c >= COLS) out.push(c - COLS);
    if (c < COLS * (ROWS - 1)) out.push(c + COLS);
    return out;
  };
  const some = <T>(a: T[], n: number): T[] => {
    const left = [...a],
      got: T[] = [];
    while (left.length && got.length < n) got.push(...left.splice(below(left.length), 1));
    return got;
  };
  let door = COLS * (ROWS - 1) + 2,
    last = '';
  for (let floor = 1; floor <= floors; floor++) {
    // The floor grows from the way in, one room at a time, each joined to the room it grew from. A wing grows only from
    // its own rooms, so it stays in one piece.
    const at = new Map<number, string>([[door, 'way']]),
      id = (c: number) => `${floor}-${c}`,
      today = some(
        wings.map((g) => g.id),
        2 + below(2),
      ),
      started = new Set<string>();
    while (at.size < Math.min(size, COLS * ROWS)) {
      const from = pick([...at.keys()]),
        free = near(from).filter((c) => !at.has(c));
      if (!free.length) continue;
      const mine = at.get(from)!,
        fresh = today.filter((g) => !started.has(g)),
        c = pick(free);
      // Beside the way in it's always the loose group (Bahyum's ruins); after that a room carries on its wing, or starts one.
      const group =
        at.size === 1
          ? loose
          : started.has(mine) && below(4)
            ? mine
            : fresh.length
              ? pick(fresh)
              : started.has(mine)
                ? mine
                : loose;
      started.add(group);
      at.set(c, group);
      out.ways.push({ a: id(from), b: id(c), steps: 1 });
    }
    const cells = [...at.keys()],
      ends = cells.filter((c) => c !== door && out.ways.filter((w) => w.a === id(c) || w.b === id(c)).length === 1);
    const down = floor < floors ? pick(ends) : -1;
    if (down >= 0) at.set(down, 'way');
    // A few more doors, so there is more than one way round.
    for (const c of cells)
      for (const n of near(c))
        if (
          n > c &&
          at.has(n) &&
          c !== down &&
          n !== down &&
          !below(4) &&
          !out.ways.some((w) => (w.a === id(c) && w.b === id(n)) || (w.a === id(n) && w.b === id(c)))
        )
          out.ways.push({ a: id(c), b: id(n), steps: 1 });
    for (const c of cells) {
      const group = at.get(c)!,
        first = floor === 1 && c === door;
      // A kind of room with a limit is a rare find.
      const allowed = kinds(group).filter((k) => {
        const n = most('at-most-rooms', k.id);
        return n === Infinity || ((used.get(k.id) ?? 0) < n && !below(4));
      });
      const kind =
        group === 'way'
          ? kinds('way')[first ? 0 : kinds('way').length - 1]
          : pick(allowed.length ? allowed : kinds(group));
      used.set(kind.id, (used.get(kind.id) ?? 0) + 1);
      const room: MadeRoom = { id: id(c), kind: kind.id, group, floor, fixed: '' };
      out.rooms.push(room);
      spots.push({ room: room.id, floor, x: c % COLS, y: Math.floor(c / COLS) });
    }
    if (last) out.ways.push({ a: last, b: id(door), steps: 1 });
    else out.starts.push(id(door));
    if (down >= 0) {
      last = id(down);
      door = down;
    }
  }
  // The ways in that never move are on the first floor, the other fixed spots on the last, each in a room of its own kind.
  f.fixed.forEach((x) => {
    const group = f.rooms.find((k) => k.id === x.room)!.group;
    if (x.way_in) {
      const r =
        out.rooms.find((q) => out.starts.includes(q.id) && !q.fixed) ??
        out.rooms.find((q) => q.floor === 1 && q.group !== 'way' && !q.fixed);
      if (r) {
        Object.assign(r, { kind: x.room, group, fixed: x.id });
        if (!out.starts.includes(r.id)) out.starts.push(r.id);
      }
      return;
    }
    const deep = out.rooms.filter((q) => q.floor === floors && q.group !== 'way' && !q.fixed),
      r = deep.findLast((q) => q.group === group) ?? deep.findLast((q) => q.group === loose) ?? deep.at(-1)!;
    Object.assign(r, { kind: x.room, group, fixed: x.id });
  });
  // Who is there: none by the way in, and more as the state gets worse. A being with a limit stays under it.
  const beings = f.beings.filter((b) => b.hostile),
    rare = beings.filter((b) => most('at-most-beings', b.id) < Infinity),
    many = beings.filter((b) => !rare.includes(b));
  for (const r of out.rooms.slice(1))
    if (many.length && r.group !== 'way') {
      const count = below(2 + level);
      if (count) out.lives.push({ room: r.id, being: pick(many).id, count, own: 0 });
    }
  for (const b of rare)
    for (let n = 0; n < most('at-most-beings', b.id); n++)
      if (below(10) < level) out.lives.push({ room: pick(out.rooms.slice(5)).id, being: b.id, count: 1, own: 0 });
  for (const b of f.beings.filter((x) => !x.hostile))
    if (!below(level + 1))
      out.lives.push({ room: pick(out.rooms.slice(1)).id, being: b.id, count: 1 + below(3), own: 0 });
  return { day: out, spots };
}

/** Many days of the example, `each` of every state in turn, as the file a game would hand to the check. */
export function examples(f: Facts, each: number, floors?: number, size?: number): Made {
  const states = f.states.length ? f.states.map((s) => s.id) : [''];
  const days = states.flatMap((s, i) =>
    Array.from({ length: each }, (_, n) => example(f, 1 + i * each + n, s, floors, size).day),
  );
  return { format: FORMAT, place: f.place, revision: f.revision, game: 'Vraki Atlas, the example', reasons: [], days };
}
