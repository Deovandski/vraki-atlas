// What moves on the map and in the towns, without a screen. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import rules from '../life/life.json' with { type: 'json' };
import { MONTHS, YEAR, dateOf, dateWords, dayOf, dayOnEarth } from '../src/atlas/clock.ts';
import { Life, type Kind, type Places } from '../src/atlas/life.ts';
import { creatures } from '../src/atlas/pixel/creatures.ts';
import { dice } from '../src/atlas/pixel/canvas.ts';
import { Town, groundOf, type Ground } from '../src/atlas/strolls.ts';
import { post, type MailRules, type MailWorld } from '../src/atlas/winga.ts';

// A small world: two embassies joined by a road that ends on the water, and Hifuna at the end of another.
const spots: Record<string, [number, number]> = { forway: [100, 100], sanbi: [600, 100], hifuna: [100, 600] };
const circles = [
  [1, 200, 'white'],
  [2, 300, 'white'],
  [3, 400, 'deep blue'],
  [4, 500, 'deep blue'],
  [5, 250, 'white'],
].map(([id, at, look]) => (id === 5 ? { id, x: 100, y: at, look } : { id, x: at, y: 100, look }));
const roads = [
  { from: 'forway', to: 'sanbi', ids: [1, 2, 3, 4] },
  { from: 'forway', to: 'hifuna', ids: [5] },
];
const mail = post(
  {
    circles,
    unnamed: [],
    lanes: [],
    places: [
      ...Object.entries(spots).map(([id, [x, y]]) => ({ id, name: id, kind: 'city', x, y })),
      { id: 'sanbi-embassy', name: '', kind: 'landmark', x: 600, y: 100, in: 'sanbi' },
    ],
  } as unknown as MailWorld,
  { winga_mail: { circles_per_day: 2, min_days: 1, outposts: {}, rest_stops: [] } } as unknown as MailRules,
  roads.flatMap(({ from, to, ids }) => {
    const way = [from, ...ids, to];
    return way.slice(1).map((b, i) => ({ id: '', a: way[i], b, on: 'land', roads: [''], who: ['winga'] }));
  }),
);
const places: Places = {
  spot: (id) => spots[id] ?? null,
  name: (id) => id,
  circles,
  mail,
  cities: ['forway', 'sanbi'],
  main: [['sanbi', 'forway']],
  size: [1000, 1000],
  roads,
  goods: () => [
    { id: 'winga', name: 'Winga' },
    { id: 'fost', name: 'Fost Stone' },
  ],
};
const all = new Set<Kind>(['flinga', 'winga', 'trader']),
  life = new Life(places),
  summer = dayOf(1015, 1, 20);
const over = <T>(from: number, days: number, see: (now: number) => T[]): T[] =>
  Array.from({ length: days * 4 }, (_, i) => see(from + i / 4)).flat();

test('a date is a day and back, and the seasons are the months', () => {
  for (const day of [0, 84, 85, 364, 365, dayOf(1039, 3, 80)]) {
    const d = dateOf(day);
    assert.equal(dayOf(d.year, d.month, d.date), day);
  }
  assert.equal(YEAR, 365);
  assert.equal(dateWords(dayOf(1039, 3, 81)), 'Adrian 81st, 1039 A.G.');
  assert.equal(dateWords(dayOf(1039, 0, 12)), 'Asa 12th, 1039 A.G.');
  assert.equal(dateWords(dayOf(1039, 1, 103)), 'Paulin 103rd, 1039 A.G.');
  assert.equal(MONTHS[dateOf(dayOf(700, 3, 1)).month].season, 'Winter');
});
test('2019 is 1093 A.G., and February 29 is the 28th', () => {
  assert.equal(dayOnEarth(new Date('2019-01-01T00:00:00Z')), dayOf(1093, 0, 1));
  assert.equal(
    Math.floor(dayOnEarth(new Date('2024-02-29T12:00:00Z'))),
    Math.floor(dayOnEarth(new Date('2024-02-28T12:00:00Z'))),
  );
  assert.equal(dateOf(dayOnEarth(new Date('2024-12-31T12:00:00Z'))).of, 364);
});
test('the dice give the numbers that a game checks its own with', () => {
  const roll = dice('winga sanbi forway 379314');
  assert.deepEqual(
    [roll(), roll(), roll()].map((n) => n.toFixed(6)),
    ['0.791475', '0.788726', '0.823523'],
  );
});
test('a day shows the same whoever asks, and in whatever order', () => {
  const now = summer + 0.6,
    plain = (l: Life) => l.at(now, all).map(({ says, ...m }) => ({ ...m, says: says() })),
    first = plain(life),
    other = new Life(places);
  other.at(now + 400, all);
  other.at(now - 3, all);
  assert.ok(first.length > rules.flinga.count);
  assert.deepEqual(plain(other), first);
});
test('nobody jumps: between two moments they move a little', () => {
  const was = new Map<string, [number, number]>();
  for (let i = 0; i < 40 * 48; i++)
    for (const m of life.at(summer + i / 48, all)) {
      const last = was.get(m.id);
      was.set(m.id, m.at);
      assert.ok(
        (m.at.every(Number.isFinite) && Math.abs(Math.hypot(...m.to) - 1) < 0.01) || Math.hypot(...m.to) === 0,
        m.id,
      );
      if (last)
        assert.ok(Math.hypot(m.at[0] - last[0], m.at[1] - last[1]) < 14, `${m.id} went from ${last} to ${m.at}`);
    }
});
test('Flingas are gone in the winter, but not in 1039 A.G.', () => {
  const sky = (day: number) => life.at(day, new Set<Kind>(['flinga'])).length;
  assert.equal(sky(summer), rules.flinga.count);
  assert.equal(sky(dayOf(1015, 3, 40)), 0);
  assert.equal(sky(dayOf(1039, 3, 40)), rules.flinga.count);
  assert.equal(life.at(dayOf(1040, 0, 1), new Set<Kind>(['flinga']))[0].there, 1);
});
test('a Winga is on the way for as long as a letter takes, and only between embassies', () => {
  assert.equal(mail.days('forway', 'sanbi'), 2);
  const seen = over(summer, 60, (now) => life.at(now, new Set<Kind>(['winga'])));
  assert.ok(seen.length > 10);
  assert.ok(
    seen.every((m) => /^A Winga with mail from (forway to sanbi|sanbi to forway): day [12] of 2\.$/.test(m.says())),
  );
});
test('a Winga follows the road circles, leaves at Sunnulow, and meets others without touching', () => {
  const seen = over(summer, 60, (now) => life.at(now, new Set<Kind>(['winga'])));
  // The road runs along y = 100: everybody keeps to the right of it, so the two ways are apart.
  for (const m of seen) {
    assert.ok(Math.abs(m.at[1] - 100) <= rules.winga.aside + 0.01, `${m.id} is at ${m.at}`);
    if (m.there === 1) assert.equal(Math.sign(m.at[1] - 100), Math.sign(m.to[0]), m.id);
  }
  const [early, late] = rules.winga.leaves;
  assert.deepEqual([early * 16, late * 16], [10, 11]); // half timehunk 10 is Sunnulow (src/atlas/weather.ts counts them so)
});
test('traders keep to their roads, take a boat on the water, and never go to Hifuna or sell a Winga', () => {
  const seen = over(summer, 60, (now) => life.at(now, new Set<Kind>(['trader'])));
  assert.ok(seen.length > 20);
  for (const m of seen) {
    assert.equal(m.at[1], 100);
    assert.ok(m.at[0] >= 100 && m.at[0] <= 600);
    if (m.at[0] !== 300 || m.rests) assert.equal(m.boat, m.at[0] > 300); // there they board as they set off
    assert.match(m.says(), /^A trader carrying Fost Stone from (forway|sanbi) to (forway|sanbi)/);
  }
});
test('a trader is at a road circle every night, and a boat has a bunk for its people', () => {
  let nights = 0;
  for (let d = 0; d < 60; d++)
    for (const m of life.at(summer + d, new Set<Kind>(['trader']))) {
      nights++;
      assert.ok(m.rests && [200, 300, 400, 500].includes(m.at[0]), `${m.id} is at ${m.at} at midnight`);
      assert.match(
        m.says(),
        m.at[0] > 300 ? /asleep in a bunk: day \d of 4/ : /at a campfire for the night: day \d of 4/,
      );
    }
  assert.ok(nights > 10);
  for (const m of over(summer + 0.5, 20, (now) => life.at(Math.floor(now) + 0.5, new Set<Kind>(['trader']))))
    assert.ok(!m.rests, `${m.id} rests at noon`);
});
test('letters fly on day and night, and a fresh Winga takes them at a stop', () => {
  // The same road, longer to fly, with a stop near the middle.
  const slow = new Life({ ...places, mail: { ...mail, days: () => 3, rests: [[400, 100]] } }),
    was = new Map<string, number>();
  let dark = 0,
    swaps = 0,
    tired = 0;
  for (let i = 0; i < 40 * 96; i++) {
    const now = summer + i / 96;
    for (const m of slow.at(now, new Set<Kind>(['winga']))) {
      if (m.rests) {
        assert.deepEqual([m.at, m.up], [[400, 100], 0]);
        if (/^A Winga at rest\. Another one took its letters, and flew on to (sanbi|forway)\.$/.test(m.says())) tired++;
        else {
          swaps++;
          assert.match(m.says(), /at a stop where a fresh one takes over: day [123] of 3\.$/);
        }
        continue;
      }
      assert.match(m.says(), /^A Winga with mail from \w+ to \w+(, the 2nd to carry it)?: day [123] of 3\.$/);
      const last = was.get(m.id);
      was.set(m.id, m.at[0]);
      if (last === undefined || (now % 1 > 0.2 && now % 1 < 0.8)) continue;
      dark++;
      assert.notEqual(m.at[0], last, `${m.id} stands still at ${now % 1}`);
    }
  }
  assert.ok(dark > 100 && swaps > 5 && tired > swaps, `${dark} ${swaps} ${tired}`);
});
test('every rule says what it is based on, and a written or ruled one says where', () => {
  const all = [rules.flinga, rules.winga, rules.trader, rules.town].flatMap(
    (k) => k.rules as { id: string; says: string; basis: string; source?: string }[],
  );
  assert.equal(new Set(all.map((r) => r.id)).size, all.length);
  for (const r of all) {
    assert.ok(['written', 'ruled', 'proposed'].includes(r.basis), r.id);
    assert.equal(!!r.source, r.basis !== 'proposed', r.id);
  }
});
test('every sheet has something in each frame, and the frames differ', () => {
  for (const { id, w, h, frames, px } of creatures()) {
    assert.equal(px.length, w * frames * h, id);
    const own = Array.from({ length: frames }, (_, f) =>
      Array.from({ length: h }, (_, y) => px.slice((y * frames + f) * w, (y * frames + f + 1) * w).join()).join(),
    );
    for (const f of own) assert.match(f, /[1-9]/, id);
    assert.ok(new Set(own).size > 1, id);
  }
});

const views = ['sanbi', 'forway', 'bahyum', 'gandew'].map((id): [string, Ground] => [
  id,
  groundOf(JSON.parse(fs.readFileSync(new URL(`../views/${id}.json`, import.meta.url), 'utf8'))),
]);
test('people keep to the ground of their town, and boats to the water', () => {
  for (const [id, ground] of views) {
    const town = new Town(id, ground, 20000),
      cells = ground.walk.map((row) => row.replace(/(\d+)(\D)/g, (_, n: string, c: string) => c.repeat(Number(n))));
    let walked = 0;
    for (let s = 0; s < 60; s += 0.1)
      for (const w of town.at(s)) {
        if (w.high) continue;
        const under = cells[Math.floor(w.at[1] / 4)]?.[Math.floor(w.at[0] / 4)];
        if (w.moves) walked++;
        // Corners are cut by a pixel or two, so only what is far off counts.
        if (w.look === 'boat')
          assert.ok(under === 'w' || w.there < 1 || 'ps'.includes(under), `${id}: a boat on ${under}`);
        else if (under === 'x' || under === 'w') {
          const near = [-3, 0, 3].flatMap((i) =>
            [-3, 0, 3].map((j) => cells[Math.floor((w.at[1] + j) / 4)]?.[Math.floor((w.at[0] + i) / 4)]),
          );
          assert.ok(
            near.some((c) => 'sfop'.includes(c ?? 'x')),
            `${id}: somebody on ${under} at ${w.at}`,
          );
        }
      }
    assert.ok(walked > 1000, `${id}: ${walked}`);
  }
});
test('Wingas come and go only where there is an embassy', () => {
  const [, sanbi] = views[0],
    sunnulow = { day: summer + 0.6, sun: [0.25, 0.75] as [number, number], dark: 0 },
    flying = (g: Ground) => new Town('x', g, 100).at(30, sunnulow).filter((w) => w.high).length;
  assert.ok(sanbi.embassy && flying(sanbi) > 1);
  assert.equal(flying({ ...sanbi, embassy: undefined }), 0);
});

test('at night fewer people are out, and no trader sets out', () => {
  const [id, ground] = views[0],
    out = (dark: number) => {
      const town = new Town(id, ground, 40000);
      let people = 0,
        set = 0;
      for (let s = 0; s < 40; s += 0.1)
        for (const w of town.at(s, { day: s / 20, sun: [0.25, 0.75], dark })) {
          if (w.look === 'people') people += w.there;
          if ((w.look === 'wagon' || w.look === 'boat') && w.moves) set++;
        }
      return { people, set };
    };
  const noon = out(0),
    midnight = out(1);
  assert.ok(noon.set > 0 && midnight.set === 0);
  assert.ok(Math.abs(midnight.people / noon.people - (1 - rules.town.home_at_night)) < 0.02);
});
test('the ground of a town says where its lamps are', () => {
  for (const [id, ground] of views)
    for (const [x, y] of ground.lamps!) assert.ok(x >= 0 && y >= 0 && x <= 640 && y <= 400, `${id}: ${x}, ${y}`);
  assert.ok(views[0][1].lamps!.length > 5);
});
test('a storm holds a Winga at the last stop before it, or at home, and its letters land a day later for each', () => {
  const winga = new Set<Kind>(['winga']),
    calm = { ...places, mail: { ...mail, days: () => 3, rests: [[400, 100]] as [number, number][] } },
    says = (held: number[]) => {
      const life = new Life({ ...calm, held: () => held });
      return over(summer, 40, (now) => life.at(now, winga).filter((m) => / with mail from forway /.test(m.says())));
    };
  // On its third day the stop at 400 is behind a letter from Forway.
  const waits = says([2]).filter((m) => / waiting for a storm to pass: day \d of 4\.$/.test(m.says()));
  assert.ok(waits.length > 3);
  assert.ok(waits.every((m) => m.rests && String(m.at) === '400,100'));
  // Before its first stop there is only home: it leaves a day later, on its second day of four.
  const late = says([0]).map((m) => m.says());
  assert.ok(late.length > 5 && late.every((says) => /: day [234] of 4\.$/.test(says)), String(late.slice(0, 5)));
});
test('the main roads of Forway are the streets its gates lead onto, and have more people than the rest of it', () => {
  const layout = JSON.parse(fs.readFileSync(new URL('../drafts/layouts/forway.json', import.meta.url), 'utf8')),
    view = JSON.parse(fs.readFileSync(new URL('../views/forway.json', import.meta.url), 'utf8')),
    [busy] = rules.town.busier;
  assert.deepEqual([...busy.ways].sort(), layout.gates.map((g: { way: string }) => g.way).sort());
  const ground = groundOf(view, layout),
    people = (g: Ground) => new Town('forway', g, 20000).at(1).filter((w) => w.look === 'people');
  assert.equal(ground.busier?.lines.length, 4);
  assert.equal(groundOf(view).busier, undefined);
  const more = people(ground).slice().length - people(groundOf(view)).length;
  assert.ok(more > 3, String(more));
  // Whoever is there because of them stays on them.
  const near = (w: { at: [number, number] }) =>
    Math.min(
      ...ground.busier!.lines.flatMap((line) =>
        line.slice(1).map((b, i) => {
          const a = line[i],
            dx = b[0] - a[0],
            dy = b[1] - a[1],
            t = Math.max(0, Math.min(1, ((w.at[0] - a[0]) * dx + (w.at[1] - a[1]) * dy) / (dx * dx + dy * dy)));
          return Math.hypot(w.at[0] - a[0] - dx * t, w.at[1] - a[1] - dy * t);
        }),
      ),
    );
  const on = (g: Ground) => people(g).filter((w) => near(w) < 14).length;
  assert.ok(on(ground) >= on(groundOf(view)) + more, `${on(ground)} and ${on(groundOf(view))}`);
});
