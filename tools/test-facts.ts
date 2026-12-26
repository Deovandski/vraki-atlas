// The fact sheets without a screen: their shape, the check every engine shares, and what a saved file changes. Run with
// `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { broken } from '../src/facts/broken.ts';
import { ENOUGH, TESTS, check } from '../src/facts/check.ts';
import { example, examples } from '../src/facts/example.ts';
import { edits, lostOnMap, newId, print, problems, rule, type Facts, type Made } from '../src/facts/model.ts';
import { outOfDate, places, sheet } from './facts.ts';

const known = Object.keys(TESTS),
  bahyum = sheet('bahyum'),
  nari = sheet('nari-caverns');
const failed = (m: Made, f = bahyum) => {
  const r = check(f, m);
  return [...r.unreadable, ...[...r.broken, ...r.unexplained].map((x) => x.limit)];
};

/** A made-up place with everything Bahyum doesn't use: spots that stay, a long way in, several ways in and no states.
 *  Nothing here is lore. */
const tunnels: Facts = {
  ...bahyum,
  place: 'test-tunnels',
  name: 'Test tunnels',
  step: 'hour',
  states: [],
  changes: [{ id: 'tunnels', what: 'The tunnels', every: 7, unit: 'day', because: 'alive' }],
  fixed: [
    {
      id: 'north-mouth',
      name: 'North mouth',
      room: 'way-in',
      at: 'unnamed/north',
      way_in: 1,
      basis: 'proposed',
      source: '',
    },
    {
      id: 'south-mouth',
      name: 'South mouth',
      room: 'way-in',
      at: 'unnamed/south',
      way_in: 1,
      basis: 'proposed',
      source: '',
    },
    { id: 'core', name: 'The core', room: 'collapsed-hall', at: '', way_in: 0, basis: 'proposed', source: '' },
  ],
  effects: [
    {
      id: 'shaking',
      says: 'The ground shakes.',
      zone: 'next-door',
      level: 2,
      because: 'alive',
      basis: 'proposed',
      source: '',
    },
  ],
  limits: [
    {
      id: 'core-stays',
      says: 'The core is always there.',
      test: 'has-fixed',
      about: '',
      number: 0,
      within: 0,
      strength: 'always',
      because: 'alive',
      basis: 'proposed',
      source: '',
    },
    {
      id: 'core-is-far',
      says: 'The core is 30 hours in, on average.',
      test: 'average-way',
      about: 'core',
      number: 30,
      within: 4,
      strength: 'always',
      because: 'alive',
      basis: 'proposed',
      source: '',
    },
    {
      id: 'tunnels-shift',
      says: 'A week changes the tunnels.',
      test: 'changes',
      about: 'tunnels',
      number: 0,
      within: 0,
      strength: 'always',
      because: 'alive',
      basis: 'proposed',
      source: '',
    },
  ],
};
function dug(): Made {
  const days = Array.from({ length: ENOUGH }, (_, n) => ({
    day: n + 1,
    state: '',
    starts: ['north', 'south'],
    lives: [],
    rooms: [
      ['north', 'way-in', 'way'],
      ['south', 'way-in', 'way'],
      [`bend-${n}`, 'passage', 'way'],
      ['core', 'collapsed-hall', 'ruins'],
    ].map(([id, kind, group]) => ({
      id,
      kind,
      group,
      floor: -1,
      fixed: id === 'core' ? 'core' : id === 'north' || id === 'south' ? `${id}-mouth` : '',
    })),
    ways: [
      { a: 'north', b: `bend-${n}`, steps: 8 + (n % 5) },
      { a: 'south', b: `bend-${n}`, steps: 30 },
      { a: `bend-${n}`, b: 'core', steps: 10 },
    ],
  }));
  return { format: 1, place: 'test-tunnels', revision: 1, game: 'a test', reasons: [], days };
}

test('every fact sheet is sound, and its examples are up to date', () => {
  assert.ok(places().includes('bahyum'));
  assert.deepEqual(outOfDate(), []);
});

test('an example keeps every limit, at any size', () => {
  for (const [floors, size] of [
    [1, 8],
    [2, 10],
    [3, 15],
    [5, 24],
  ]) {
    const r = check(bahyum, examples(bahyum, 60, floors, size));
    assert.deepEqual(
      r,
      { unreadable: [], broken: [], unexplained: [], explained: [], untested: [] },
      `${floors} floors of ${size}`,
    );
  }
});

test('the caverns keep every limit, and the way to the core follows its number', () => {
  const none = { unreadable: [], broken: [], unexplained: [], explained: [], untested: [] };
  for (const size of [10, 15]) assert.deepEqual(check(nari, examples(nari, 400, 1, size)), none, `size ${size}`);
  // Any 20 days in a row are enough to tell, not only the first ones.
  const long = examples(nari, 400);
  for (let i = 0; i < 400; i += ENOUGH)
    assert.deepEqual(failed({ ...long, days: long.days.slice(i, i + ENOUGH) }, nari), [], `from day ${i + 1}`);
  for (const number of [5, 6, 12, 20]) {
    const f = structuredClone(nari);
    f.limits.find((l) => l.test === 'average-way')!.number = number;
    assert.deepEqual(failed(examples(f, 60), f), [], `${number} days in`);
  }
  assert.deepEqual(example(nari, 3, ''), example(nari, 3, ''));
});

test('the caverns are drawn without two rooms in one place', () => {
  for (let day = 1; day < 40; day++) {
    const { day: d, spots } = example(nari, day, '');
    assert.equal(new Set(spots.map((s) => `${s.x} ${s.y}`)).size, d.rooms.length);
  }
});

test('the same day and state give the same example', () => {
  assert.deepEqual(example(bahyum, 7, 'moody'), example(bahyum, 7, 'moody'));
  assert.notDeepEqual(example(bahyum, 7, 'moody').day.rooms, example(bahyum, 8, 'moody').day.rooms);
});

test('each limit catches the file that breaks it, and no other limit does', () => {
  for (const f of places().map(sheet))
    for (const l of f.limits) assert.deepEqual(failed(broken(f, l), f), [l.id], f.name);
});

test('a place with fixed spots, long ways and no states is checked too', () => {
  assert.deepEqual(problems(tunnels, known), []);
  assert.deepEqual(failed(dug(), tunnels), []);
  const lost = dug();
  lost.days[3].rooms[3].fixed = '';
  assert.deepEqual(failed(lost, tunnels), ['core-stays', 'core-is-far']);
  const shut = dug();
  shut.days[3].starts = ['north'];
  assert.deepEqual(failed(shut, tunnels), ['core-stays'], 'a fixed way in is open');
  const near = dug();
  for (const d of near.days) d.ways[2].steps = 1;
  assert.deepEqual(failed(near, tunnels), ['core-is-far']);
  const still = dug();
  still.days[7] = { ...still.days[0], day: 8 };
  assert.deepEqual(failed(still, tunnels), ['tunnels-shift']);
  const one = dug();
  one.days = one.days.slice(0, 1);
  assert.deepEqual(
    check(tunnels, one).untested.map((x) => x.limit),
    ['core-is-far', 'tunnels-shift'],
    'one version can’t tell an average or a change',
  );
  assert.deepEqual(
    failed(examples(tunnels, 9, 1, 12), tunnels).filter((l) => l !== 'core-is-far'),
    [],
    'an example puts the fixed spots in',
  );
  assert.deepEqual(failed(examples(tunnels, 60), tunnels), [], 'and its core is as far as the limit says');
});

test('a fact sheet names points and zones of the map', () => {
  assert.deepEqual(lostOnMap(tunnels, new Set(['unnamed/north', 'unnamed/south', 'zones/next-door'])), []);
  assert.equal(lostOnMap(tunnels, new Set(['unnamed/north'])).length, 2);
});

test('a game may add its own rooms and beings', () => {
  const m = examples(bahyum, 1, 1, 10),
    d = m.days[0];
  d.rooms.find((r) => r.group === 'ruins')!.kind = 'mirror-maze';
  d.lives.push({ room: d.rooms[1].id, being: 'ghost', count: 2, own: 1 });
  assert.deepEqual(failed(m), []);
});

test('a "usually" limit gives way to a reason, an "always" limit never does', () => {
  const why = (id: string) => {
    const m = broken(
      bahyum,
      bahyum.limits.find((l) => l.id === id)!,
    );
    m.reasons = [{ limit: id, says: 'The story needs it.' }];
    return check(bahyum, m);
  };
  assert.equal(why('wings-together').explained[0].reason, 'The story needs it.');
  assert.deepEqual(why('wings-together').unexplained, []);
  assert.equal(why('few-flatheads').broken[0].limit, 'few-flatheads');
});

test('a file that can’t be read says so instead of passing', () => {
  const m = examples(bahyum, 1, 1, 10),
    bad = (change: (m: Made) => void) => {
      const c = structuredClone(m);
      change(c);
      return check(bahyum, c).unreadable.length;
    };
  assert.equal(
    bad(() => {}),
    0,
  );
  assert.ok(
    bad((c) => {
      c.place = 'forway';
    }),
  );
  assert.ok(
    bad((c) => {
      c.days = [];
    }),
  );
  assert.ok(
    bad((c) => {
      c.days[0].state = 'sleepy';
    }),
  );
  assert.ok(
    bad((c) => {
      c.days[0].rooms[1].id = c.days[0].rooms[0].id;
    }),
  );
  assert.ok(
    bad((c) => {
      c.days[0].starts = [];
    }),
  );
  assert.ok(
    bad((c) => {
      c.days[0].lives.push({ room: 'nowhere', being: 'bandit', count: 1, own: 0 });
    }),
  );
  assert.ok(
    bad((c) => {
      c.days[0].rooms[0].floor = 1.5;
    }),
  );
  assert.ok(check(bahyum, null).unreadable.length);
});

test('a fact sheet with a mistake in it is refused', () => {
  const bad = (change: (f: Facts) => void) => {
    const f = structuredClone(bahyum);
    change(f);
    return problems(f, known).length;
  };
  assert.equal(
    bad(() => {}),
    0,
  );
  assert.ok(
    bad((f) => {
      f.rooms[2].id = f.rooms[1].id;
    }),
  );
  assert.ok(
    bad((f) => {
      f.rooms[2].group = 'attic';
    }),
  );
  assert.ok(
    bad((f) => {
      f.facts[0].source = '';
    }),
    'written needs a source',
  );
  assert.ok(
    bad((f) => {
      f.limits[0].because = 'nothing';
    }),
  );
  assert.ok(
    bad((f) => {
      f.limits[5].about = 'flat-head';
    }),
  );
  assert.ok(
    bad((f) => {
      f.limits[5].number = 2.5;
    }),
  );
  assert.ok(
    bad((f) => {
      f.states.reverse();
    }),
  );
  assert.ok(
    bad((f) => {
      (f.facts[0] as unknown as Record<string, unknown>).colour = 1;
    }),
  );
});

test('a saved file becomes Deovandski’s ruling, only where he changed it', () => {
  const now = structuredClone(bahyum);
  now.rooms.find((r) => r.id === 'ballroom')!.name = 'Grand ballroom';
  now.rooms.push({
    id: newId(
      'Library',
      now.rooms.map((r) => r.id),
    ),
    name: 'Library',
    group: 'science',
    basis: 'proposed',
    source: '',
  });
  now.free = now.free.slice(1);
  assert.deepEqual(
    edits(bahyum, now).map((e) => [e.list, e.id]),
    [
      ['rooms', 'ballroom'],
      ['rooms', 'library'],
      ['free', 'shape'],
    ],
  );
  const next = rule(bahyum, now, '2027-01-02');
  assert.equal(next.revision, bahyum.revision + 1);
  assert.deepEqual(
    next.rooms.filter((r) => r.source === 'Deovandski, 2027-01-02').map((r) => [r.id, r.basis]),
    [
      ['ballroom', 'ruled'],
      ['library', 'ruled'],
    ],
  );
  assert.equal(next.rooms.find((r) => r.id === 'specimen-tanks')!.basis, 'proposed');
  assert.deepEqual(problems(JSON.parse(print(next)), known), []);
  assert.equal(rule(bahyum, structuredClone(bahyum), '2027-01-02'), bahyum, 'nothing changed, nothing ruled');
  assert.ok(
    examples(next, 60).days.some((d) => d.rooms.some((r) => r.kind === 'library')),
    'a new room shows up by itself',
  );
});

test('ids come from the words, and are never used twice', () => {
  assert.equal(newId('Researchers’ Camp', []), 'researchers-camp');
  assert.equal(newId('Library', ['library', 'library-2']), 'library-3');
  assert.equal(newId('…', []), 'new');
});
