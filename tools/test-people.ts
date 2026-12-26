// The people of Vraki without a screen: the file keeps everything, the rules give the same people twice, and the limits
// are really checked. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import {
  alive,
  at,
  badge,
  isGrown,
  living,
  movesOf,
  pack,
  unpack,
  RACES,
  type People,
  childrenOf,
} from '../src/people/file.ts';
import { change, type Changes } from '../src/people/change.ts';
import { join, make, namesOf } from '../src/people/make.ts';
import { problems } from '../src/people/check.ts';
import { made, rulesFor } from './people.ts';

const rules = rulesFor('sanbi'),
  sanbi = made('sanbi');
/** A tenth of the region, so making it takes a second. */
const small = {
  ...rules,
  spots: Object.fromEntries(rules.region.places.map((p, i) => [p.id, { x: i * 60, y: 0 }])),
  region: {
    ...rules.region,
    alive: 1000,
    places: rules.region.places.map((p) => ({ ...p, people: p.visitors ? 0 : Math.round(p.people / 10) })),
  },
};
small.region.alive = small.region.places.reduce((n, p) => n + p.people, 0);

test('the same rules give the same people, and another seed others', () => {
  const a = pack(make(small)),
    b = pack(make(small));
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, pack(make(small, 7)));
});
test('the file keeps everything', () => {
  const again = unpack(pack(sanbi));
  assert.deepEqual(again.tables, sanbi.tables);
  for (const i of [0, 1, 777, 50000, sanbi.all.length - 1]) assert.deepEqual(again.all[i], sanbi.all[i]);
  assert.throws(() => unpack(new Uint8Array(20)), /not a file of people/);
});
test('a new trait, vice or secret changes nobody’s birth, family or trade', () => {
  const more = {
    ...small,
    character: { ...small.character, vices: [...small.character.vices, { vice: 'naps', where: '' }] },
  };
  const strip = (p: People) => p.all.map(({ traits: _t, vice: _v, secret: _s, other: _o, ...rest }) => rest);
  assert.deepEqual(strip(make(more)), strip(make(small)));
});
test('ten thousand people live in the region in any year', () => {
  for (const y of [680, 1015, 1200, 1390]) assert.ok(Math.abs(living(sanbi, y).length - 10000) < 30);
});
test('the limits hold, and breaking one is noticed', () => {
  assert.deepEqual(problems(sanbi, rules), []);
  const breaks: [RegExp, (p: People) => void][] = [
    [
      /worked as a child/,
      ({ all }) => {
        const p = all.find((x) => x.trades.length)!;
        p.trades[0] = [p.born + 9, p.trades[0][1]];
      },
    ],
    [
      /Sorefaries with a trade/,
      ({ all }) => {
        all.find((x) => x.race === RACES.indexOf('sorefaries'))!.vice = 1;
      },
    ],
    [
      /courtesan who may not/,
      ({ all, tables }) => {
        const p = all.find((x) => x.trades.length)!;
        p.trades[0] = [p.born + 19, tables.trades.findIndex((t) => /courtesan/i.test(t.name))];
      },
    ],
    [
      /mother who can’t be/,
      ({ all }) => {
        const i = all.findIndex((x) => x.mother >= 0);
        all[i].mother = i + 1;
      },
    ],
    [
      /known character’s name/,
      ({ all, tables }) => {
        tables.names[all[500].names[0][1]] = 'Sinoi';
      },
    ],
    [
      /too many or too few/,
      ({ all }) => {
        for (let i = 60000; i < 69000; i++) all[i].died = all[i].born + 1;
      },
    ],
  ];
  const packed = pack(sanbi);
  for (const [what, spoil] of breaks) {
    const p = unpack(packed);
    spoil(p);
    assert.ok(
      problems(p, rules).some((w) => what.test(w)),
      String(what),
    );
  }
});
test('names are built like Itanema, and never one that is in the lore', () => {
  assert.equal(join('Ita', 'nema'), 'Itanema');
  const { meanings } = namesOf(rules.names.sanbi);
  assert.equal(meanings.Coaranema, 'stinking sun');
  assert.ok(!sanbi.tables.names.includes('Itanema'));
});
test('a badge says name, place and guild, and a child has no vice yet', () => {
  const i = living(sanbi, 1015).find((k) => {
      const p = sanbi.all[k];
      return p.vice >= 0 && at(p.guilds, 1015) >= 0;
    })!,
    p = sanbi.all[i],
    t = sanbi.tables;
  assert.equal(
    badge(sanbi, p, 1015),
    `${t.names[at(p.names, 1015)]} ${t.places[at(p.homes, 1015)].badge} ${t.guilds[at(p.guilds, 1015)]}`,
  );
  assert.equal(isGrown(p, p.born + 5), false);
  assert.equal(alive(p, p.died), false);
});
test('everybody who moved is where the moves say', () => {
  const moves = movesOf(sanbi),
    n = sanbi.tables.places.length,
    was = living(sanbi, 1010).length,
    now = living(sanbi, 1015).length;
  for (const m of moves) {
    const { homes } = sanbi.all[m.who];
    assert.equal(at(homes, m.year), m.to);
    assert.equal(at(homes, m.year - 1), m.from);
  }
  // Ten thousand in five years: births, deaths and the people who came or left explain every change.
  const years = (y: number) => y > 1010 && y <= 1015,
    home = (p: (typeof sanbi.all)[number], y: number) => {
      const h = at(p.homes, y);
      return h >= 0 && h < n;
    };
  const born = sanbi.all.filter((p) => years(p.born) && home(p, p.born)).length,
    died = sanbi.all.filter((p) => years(p.died) && home(p, p.died - 1)).length;
  const crossed = moves.filter((m) => years(m.year) && alive(sanbi.all[m.who], m.year)),
    came = crossed.filter((m) => m.from >= n && m.to < n).length,
    left = crossed.filter((m) => m.from < n && m.to >= n).length;
  assert.equal(now - was, born - died + came - left);
});
test('people move as often as people/moves.json says', () => {
  const n = sanbi.tables.places.length,
    { from, to, elsewhere } = sanbi.tables,
    moves = movesOf(sanbi).filter((m) => m.year >= from),
    near = (what: string, count: number, rate: number) =>
      assert.ok(
        Math.abs(count / (to - from + 1) - rate) < Math.max(0.3, rate / 10),
        `${what}: ${count / (to - from + 1)} a year, not ${rate}`,
      );
  near('within', moves.filter((m) => m.from < n && m.to < n).length, rules.moves.within.sanbi);
  rules.elsewhere.forEach((e, k) => {
    assert.equal(elsewhere[k], e.name);
    near(`from ${e.id}`, moves.filter((m) => m.from === n + k).length, rules.moves.between[e.id].sanbi);
    near(`to ${e.id}`, moves.filter((m) => m.to === n + k).length, rules.moves.between.sanbi[e.id]);
  });
});
test('every region keeps the limits, and its own rules from the lore', () => {
  const list = (id: string) => ({ people: made(id), rules: rulesFor(id) }),
    home = (p: People, i: number, y: number) => p.tables.places[at(p.all[i].homes, y)];
  for (const id of ['freeish', 'tolerideme', 'gandew']) {
    const { people, rules: r } = list(id);
    assert.deepEqual(problems(people, r), [], id);
    assert.ok(Math.abs(living(people, 1015).length - 10000) < 30, id);
  }
  // Tolerideme: every name has an even number of letters.
  const names = rulesFor('sanbi').names.tolerideme,
    all = [...(names.written_men as string[]), ...(names.written_women as string[])];
  assert.ok(all.every((n) => n.length % 2 === 0));
  assert.ok(all.filter((n) => n.length === 4 || n.length === 6).length > all.length * 0.8);
  // Gandew: only Darfaries live in the city, and its other babies grow up in Flatland.
  const { people: gandew } = list('gandew'),
    DARF = RACES.indexOf('darfaries');
  for (const y of [680, 1015, 1390])
    for (const i of living(gandew, y)) if (home(gandew, i, y).in === 'gandew') assert.equal(gandew.all[i].race, DARF);
  const thrown = gandew.all.filter((p) => p.mother >= 0 && at(gandew.all[p.mother].homes, p.born) !== p.homes[0][1]);
  assert.ok(
    thrown.length > 100 &&
      thrown.every((p) => p.race !== DARF && gandew.tables.places[p.homes[0][1]].id === 'flatland'),
  );
  // Ganyrami: whoever comes takes a new name. By chance, a very few draw the one they had.
  const { people: freeish } = list('freeish'),
    ganyrami = freeish.tables.places.findIndex((p) => p.id === 'ganyrami');
  const came = movesOf(freeish).filter((m) => {
    const p = freeish.all[m.who];
    return m.to === ganyrami && isGrown(p, m.year) && !p.partners.some(([y]) => y === m.year);
  });
  assert.ok(came.filter((m) => freeish.all[m.who].names.some(([y]) => y === m.year)).length > came.length * 0.99);
});
test('known people have a home that is on a list, and parents who are known', () => {
  const { people } = JSON.parse(fs.readFileSync('people/known.json', 'utf8')) as {
    people: { id: string; homes: [number, string][]; mother?: string; father?: string; partner?: string }[];
  };
  const ids = new Set(people.map((p) => p.id)),
    places = new Set(
      ['sanbi', 'freeish', 'tolerideme', 'gandew'].flatMap((id) => rulesFor(id).region.places.map((p) => p.id)),
    );
  for (const p of people) {
    for (const [, h] of p.homes) assert.ok(!h || places.has(h), `${p.id}: ${h}`);
    for (const q of [p.mother, p.father, p.partner]) assert.ok(!q || ids.has(q), `${p.id}: ${q}`);
  }
});
test('Gandew moves least and Freeish leaves most, and no region empties', () => {
  const { within, between } = rules.moves,
    ids = Object.keys(within),
    out = (r: string) => Object.values(between[r]).reduce((a, b) => a + b, 0),
    come = (r: string) => ids.reduce((a, o) => a + (between[o][r] ?? 0), 0);
  for (const r of ids) {
    if (r !== 'gandew') assert.ok(within[r] > 4 * within.gandew && out(r) >= 3 * out('gandew'));
    if (r !== 'freeish') assert.ok(out(r) < out('freeish') && within[r] < within.freeish);
    assert.ok(Math.abs(out(r) - come(r)) <= 4);
  }
});

test('some people lay flat and some live on the street, and nobody takes a child there', () => {
  const rules = JSON.parse(fs.readFileSync('people/changes.json', 'utf8')) as Changes;
  for (const id of ['sanbi', 'freeish', 'tolerideme', 'gandew']) {
    const now = made(id),
      all = now.all,
      find = (name: string) => now.tables.trades.findIndex((t) => t.name === name),
      street = find(rules.flat.street),
      laying = find(rules.flat.laying),
      kids = childrenOf(all);
    assert.ok(
      now.tables.vices.includes(rules.flat.vice) &&
        now.tables.trades[street].tier === 0 &&
        now.tables.trades[laying].tier === 0,
    );
    all.forEach((p, i) =>
      p.trades.forEach(([y, j]) => {
        if (j === street)
          assert.ok(
            y - p.born >= 21 && !kids[i].some((k) => all[k].born < y && alive(all[k], y) && !isGrown(all[k], y)),
            `${id}: ${i} took a child to the street`,
          );
      }),
    );
    for (const y of [680, 1015, 1390]) {
      const grown = living(now, y).filter((i) => isGrown(all[i], y)),
        n = (j: number) => (100 * grown.filter((i) => at(all[i].trades, y) === j).length) / grown.length;
      assert.ok(n(laying) > 2 && n(laying) < 6 && n(street) > 1 && n(street) < 3, `${id} in ${y}`);
    }
    assert.throws(() => change(now, rulesFor(id).region, rules), /already/); // only once
  }
});

test('the two Carbeylands hunt and farm, and their people are strong-willed', () => {
  const rules = JSON.parse(fs.readFileSync('people/changes.json', 'utf8')) as Changes,
    now = made('freeish'),
    places = rulesFor('freeish').region.places;
  for (const { places: ids, traits } of rules.villages)
    for (const id of ids) {
      const h = places.findIndex((p) => p.id === id),
        own = traits.map((w) => now.tables.traits.indexOf(w)),
        job = (w: string) => now.tables.trades.findIndex((t) => t.name === w);
      const from = now.all.filter((p) => at(p.homes, Math.min(p.born + p.grown, p.died - 1)) === h);
      assert.ok(from.filter((p) => p.traits.some((x) => own.includes(x))).length > 0.8 * from.length, id);
      assert.ok(
        from.every((p) => p.traits[0] >> 1 !== p.traits[1] >> 1),
        `${id}: a trait and its opposite`,
      );
      const n = (w: string) => from.filter((p) => p.trades.some(([, j]) => j === job(w))).length;
      assert.ok(n('Hunter') > 0.5 * n('Farmer') && n('Farmer') > 0.5 * n('Hunter'), id);
    }
});
