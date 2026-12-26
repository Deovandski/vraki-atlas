// The example of a place that is a tangle of tunnels, such as the Nari Caverns: ways in on top, caverns under them, and
// one spot far below. Made only from the fact sheet, like example.ts, which picks it for a sheet with a long way in it.
import { dice } from '../atlas/pixel/canvas.ts';
import type { Day, Facts, MadeRoom } from './model.ts';
import type { Example, Spot } from './example.ts';

export const WIDE = 8;
/** The limit that says how far the deepest spot is. A sheet that has one is drawn as caverns. */
export const deepest = (f: Facts) => f.limits.find((l) => l.test === 'average-way');

/** One day of the caverns. They stay where they are, and the tunnels between them are dug again each day. */
export function caverns(f: Facts, day: number, state: string, size = 15): Example {
  const next = dice(`${f.place} ${day} ${state}`),
    below = (n: number) => Math.floor(next() * n),
    pick = <T>(a: T[]): T => a[below(a.length)];
  // The straight way down is a little shorter than the limit's number, because most ways also go sideways.
  const far = deepest(f)!,
    long = Math.max(2, far.number - 1),
    deep = Math.min(8, long);
  const most = (test: string, about: string) =>
    Math.min(Infinity, ...f.limits.filter((l) => l.test === test && l.about === about).map((l) => l.number));
  const group = (kind: string) => f.rooms.find((r) => r.id === kind)!.group;
  const kinds = f.rooms.filter(
    (r) => r.group !== 'way' && !f.fixed.some((x) => x.room === r.id) && most('at-most-rooms', r.id) === Infinity,
  );
  const out: Day = { day, state, starts: [], rooms: [], ways: [], lives: [] },
    spots: Spot[] = [],
    at = new Map<string, number>();
  const put = (id: string, kind: string, level: number, x: number, fixed = '', half = false) => {
    const room: MadeRoom = { id, kind, group: group(kind), floor: -level, fixed };
    out.rooms.push(room);
    spots.push({ room: id, floor: 1, x, y: level, ...(half ? { half } : {}) });
    at.set(id, x);
  };
  // How long a tunnel down to each level is: the levels together are as long as the straight way down.
  const steps = (level: number) => Math.round((long * level) / deep) - Math.round((long * (level - 1)) / deep);
  const dug = new Set<string>(),
    joined = new Map<string, string>(),
    root = (id: string): string => {
      const up = joined.get(id) ?? id;
      return up === id ? id : root(up);
    };
  const dig = (a: string, b: string, n: number) => {
    const key = [a, b].sort().join(' ');
    if (dug.has(key)) return;
    dug.add(key);
    joined.set(root(a), root(b));
    out.ways.push({ a, b, steps: n });
  };
  const near = (x: number, row: string[]) =>
    row.map((id) => [Math.abs(at.get(id)! - x) + next() * 1.2, id] as const).sort((a, b) => a[0] - b[0])[0][1];

  // Fewer caverns the deeper it goes. A small example has fewer on each level.
  const levels: string[][] = [];
  for (let level = 1; level < deep; level++) {
    const n = Math.max(2, Math.round((size < 12 ? 4 : 7) * (1 - (level - 1) / (deep + 2))));
    levels.push(
      Array.from({ length: n }, (_, i) => {
        const id = `cavern-${level}-${i + 1}`;
        put(id, (kinds.length ? pick(kinds) : f.rooms.at(-1)!).id, level, (WIDE - n) / 2 + i);
        return id;
      }),
    );
  }
  const ins = f.fixed.filter((x) => x.way_in),
    spot = f.fixed.find((x) => x.id === far.about)!;
  ins.forEach((x, i) => {
    put(x.id, x.room, 0, ((i + 0.5) * WIDE) / ins.length - 0.5, x.id, ins.length > WIDE);
    out.starts.push(x.id);
  });
  if (!ins.length) {
    put('way-in', f.rooms.find((r) => r.group === 'way')!.id, 0, WIDE / 2 - 0.5);
    out.starts.push('way-in');
  }
  put(spot.id, spot.room, deep, WIDE / 2 - 0.5, spot.id);
  for (const x of f.fixed)
    if (!x.way_in && x !== spot) {
      const id = pick(levels.flat().filter((c) => !out.rooms.find((r) => r.id === c)!.fixed));
      Object.assign(
        out.rooms.find((r) => r.id === id)!,
        { kind: x.room, group: group(x.room), fixed: x.id },
      );
    }

  // Down first, like the branches of a tree, then sideways, then whatever is still cut off.
  for (const id of out.starts) dig(id, near(at.get(id)!, levels[0] ?? [spot.id]), steps(1));
  levels.slice(1).forEach((row, i) => {
    for (const id of row) dig(near(at.get(id)!, levels[i]), id, steps(i + 2));
  });
  const last = levels.at(-1) ?? [];
  for (let n = Math.ceil(last.length / 3); n > 0; n--) dig(pick(last), spot.id, steps(deep));
  for (const row of levels) for (let i = 1; i < row.length; i++) if (below(10) < 7) dig(row[i - 1], row[i], 1);
  for (const row of [...levels].reverse())
    for (let i = 1; i < row.length; i++) if (root(row[i - 1]) !== root(row[i])) dig(row[i - 1], row[i], 1);

  // One that is never more than one lives in the deepest spot; the others are anywhere under the ways in.
  for (const b of f.beings) {
    if (most('at-most-beings', b.id) === 1) out.lives.push({ room: spot.id, being: b.id, count: 1, own: 0 });
    else if (levels.length)
      for (let n = 1 + below(3); n > 0; n--) {
        const room = pick(levels.flat());
        if (!out.lives.some((l) => l.room === room)) out.lives.push({ room, being: b.id, count: 1 + below(3), own: 0 });
      }
  }
  return { day: out, spots };
}
