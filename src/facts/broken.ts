// Files that break one limit each, on purpose, so a game (and `npm test`) can see that the check catches it.
import { ENOUGH } from './check.ts';
import { examples } from './example.ts';
import type { Facts, Limit, Made, MadeRoom } from './model.ts';

/** The rooms of the second day that aren't a fixed spot, so breaking one breaks nothing else. */
const plain = (m: Made): MadeRoom[] => m.days[1].rooms.filter((r) => !r.fixed);

/** Breaks one limit of a file that kept them all. A new test in check.ts needs a line here: `npm test` asks for it. */
const BREAK: Record<string, (m: Made, l: Limit, f: Facts) => void> = {
  'known-rooms': (m) => {
    Object.assign(plain(m).at(-1)!, { kind: 'swimming-pool', group: 'garden' });
  },
  'known-beings': (m) => {
    m.days[1].lives.push({ room: m.days[1].rooms[1].id, being: 'dragon', count: 1, own: 0 });
  },
  'all-reached': (m) => {
    m.days[1].rooms.push({ ...plain(m)[1], id: 'cut-off', floor: 99 });
  },
  changes: (m) => {
    const [a, b] = m.days;
    Object.assign(b, { starts: a.starts, rooms: a.rooms, ways: a.ways, lives: a.lives });
  },
  'rises-with-state': (m, _l, f) => {
    const ruin = f.rooms.find((r) => r.id === 'collapsed-hall') ?? f.rooms.at(-1)!,
      start = f.rooms[0],
      hostile = f.beings.find((b) => b.hostile)!.id;
    m.days = f.states.flatMap((s, i) =>
      Array.from({ length: ENOUGH }, (_, n) => {
        const day = 1 + i * ENOUGH + n,
          room = (id: string, k: typeof ruin): MadeRoom => ({ id, kind: k.id, group: k.group, floor: 1, fixed: '' });
        return {
          day,
          state: s.id,
          starts: ['in'],
          rooms: [room('in', start), room(`hall-${day}`, ruin)],
          ways: [{ a: 'in', b: `hall-${day}`, steps: 1 }],
          lives: [{ room: `hall-${day}`, being: hostile, count: 3, own: 0 }],
        };
      }),
    );
  },
  'at-most-beings': (m, l) => {
    m.days[1].lives = [{ room: m.days[1].rooms[1].id, being: l.about, count: l.number + 1, own: 0 }];
  },
  'at-most-rooms': (m, l, f) => {
    const group = f.rooms.find((r) => r.id === l.about)!.group,
      d = m.days[1];
    plain(m)
      .filter((r) => r.group === group)
      .slice(0, l.number + 1)
      .forEach((r) => {
        r.kind = l.about;
      });
    let n = d.rooms.filter((r) => r.kind === l.about).length;
    while (n++ <= l.number) {
      const id = `extra-${n}`;
      d.rooms.push({ id, kind: l.about, group, floor: d.rooms[0].floor, fixed: '' });
      d.ways.push({ a: d.starts[0], b: id, steps: 1 });
    }
  },
  // One long corridor of one other group, so the wings still hold.
  'at-least-group': (m, l, f) => {
    const other = f.rooms.find((r) => r.group !== l.about && r.group !== 'way')!;
    for (const r of m.days[1].rooms) if (r.group !== 'way') Object.assign(r, { kind: other.id, group: other.group });
  },
  // Two rooms of one group, with a room of another group between them.
  'groups-joined': (m, l, f) => {
    const [a, b] = f.groups
        .filter((g) => g.id !== 'way' && g.id !== l.about)
        .map((g) => f.rooms.find((r) => r.group === g.id)!),
      d = m.days[1],
      floor = 99;
    let from = d.starts[0];
    [a, b, a].forEach((k, i) => {
      const id = `far-${i + 1}`;
      d.rooms.push({ id, kind: k.id, group: k.group, floor, fixed: '' });
      d.ways.push({ a: from, b: id, steps: 1 });
      from = id;
    });
  },
  'has-fixed': (m) => {
    for (const r of m.days[1].rooms) r.fixed = '';
  },
  'average-way': (m, l) => {
    for (const d of m.days) for (const w of d.ways) w.steps += l.number + l.within + 1;
  },
};

export function broken(f: Facts, l: Limit): Made {
  // Two days are the fewest that show a change. A place with states has one day of each.
  const m = examples(f, l.test === 'average-way' ? ENOUGH : f.states.length > 1 ? 1 : 2, 1, 10);
  BREAK[l.test](m, l, f);
  return { ...m, game: `Vraki Atlas, broken on purpose: ${l.id}` };
}
