// The limits every region's people keep, whoever made them. The list is in people/README.md.
import { RACES, alive, at, isGrown, living, type People, type Person } from './file.ts';
import type { Rules } from './make.ts';

export function problems(people: People, rules: Rules): string[] {
  const { tables: t, all } = people,
    found = new Map<string, number>(),
    first = new Map<string, number>(),
    say = (what: string, i: number) => {
      found.set(what, (found.get(what) ?? 0) + 1);
      if (!first.has(what)) first.set(what, i);
    };
  const SORE = RACES.indexOf('sorefaries'),
    mix = rules.region.places.map((p) => RACES.map((r) => (p.races[r === 'sorefaries' ? 'wozefaries' : r] ?? 0) > 0));
  const known = new Set(rules.known.map((k) => k.toLowerCase())),
    up = (i: number, far: number, s: Set<number>) => {
      if (i >= 0) {
        s.add(i);
        if (far) {
          up(all[i].mother, far - 1, s);
          up(all[i].father, far - 1, s);
        }
      }
      return s;
    };
  const grownAt = (p: Person, y: number) => isGrown(p, y) && y - p.born >= 18;
  all.forEach((p, i) => {
    if (p.died <= p.born) say('died before being born', i);
    if (i && all[i - 1].born > p.born) say('out of order', i);
    if (p.mother >= 0) {
      const m = all[p.mother];
      if (p.mother >= i || !m.female) say('has a mother who can’t be', i);
      if (!grownAt(m, p.born)) say('has a mother who wasn’t grown', i);
      if (!alive(m, p.born)) say('was born after the mother died', i);
    }
    if (p.father >= 0) {
      const f = all[p.father];
      if (p.father >= i || f.female || !grownAt(f, p.born)) say('has a father who can’t be', i);
    }
    if (p.trades.some(([y]) => !grownAt(p, y))) say('worked as a child', i);
    if (p.trades.some(([y, j]) => /courtesan/i.test(t.trades[j].name) && (y - p.born < 21 || p.race !== 0)))
      say('is a courtesan who may not be', i);
    if (p.race === SORE && (p.trades.length || p.partners.length || p.vice >= 0 || p.secret >= 0))
      say('is a Sorefaries with a trade, partner, vice or secret', i);
    if ((p.vice >= 0 || p.secret >= 0) && (!p.grown || !isGrown(p, p.died - 1)))
      say('died as a child, with a vice or a secret', i);
    if (p.other >= 0) {
      const o = all[p.other];
      if (o.race === SORE || !o.trades.length || Math.abs(o.born - p.born) > 12)
        say('has a secret with somebody who can’t be', i);
    }
    for (const [y, q] of p.partners) {
      const o = all[q];
      if (!grownAt(p, y) || !grownAt(o, y) || !alive(o, y)) say('has a partner who can’t be', i);
      if (!o.partners.some(([z, r]) => z === y && r === i)) say('has a partner who doesn’t know', i);
      const mine = up(i, 2, new Set());
      for (const r of up(q, 2, new Set()))
        if (mine.has(r)) {
          say('married a cousin or closer', i);
          break;
        }
    }
    for (const [y, h] of p.homes) {
      if (y < p.born || y >= p.died) say('moved before birth or after death', i);
      if (h < mix.length && !mix[h][p.race]) say('lives where their race may not', i);
    }
    if (p.names.some(([, k]) => known.has(t.names[k].toLowerCase()))) say('has a known character’s name', i);
    if (p.traits[0] >> 1 === p.traits[1] >> 1) say('has two sides of one trait', i);
  });
  for (let y = t.from; y <= t.to; y += 5) {
    const count = t.places.map(() => 0);
    for (const i of living(people, y)) count[at(all[i].homes, y)]++;
    rules.region.places.forEach((p, k) => {
      if (Math.abs(count[k] - p.people) > Math.max(3, p.people * 0.08))
        say(`${p.name} has too many or too few people (${count[k]} in ${y}, not ${p.people})`, -1);
    });
  }
  const names = new Set<string>();
  for (const p of rules.region.places) {
    if (names.has(p.id)) say(`${p.id} is there twice`, -1);
    names.add(p.id);
  }
  if (rules.region.places.reduce((n, p) => n + p.people, 0) !== rules.region.alive)
    say('the places don’t add up to the region', -1);
  for (const l of [
    ...Object.values(rules.region.kinds),
    ...rules.region.places.map((p) => p.trades ?? {}),
    ...rules.region.tradeGuilds.map((g) => Object.fromEntries(g.trades.map((x) => [x, 1]))),
    ...rules.character.traits.map((x) => Object.fromEntries(x.fits.flat().map((f) => [f, 1]))),
  ])
    for (const k of Object.keys(l)) if (!rules.trades.some((x) => x.trade === k)) say(`there is no trade "${k}"`, -1);
  return [...found].map(([what, n]) => `${what}: ${n} (first: ${first.get(what)})`);
}

export function summary(people: People, year = 1015): string {
  const { tables: t, all } = people,
    now = living(people, year),
    share = (n: number) => `${Math.round((100 * n) / now.length)}%`,
    has = (f: (p: Person, i: number) => boolean) => now.filter((i) => f(all[i], i)).length;
  const back = (i: number, far: number): boolean =>
      i >= 0 && (!far || back(all[i].mother, far - 1) || back(all[i].father, far - 1)),
    count = <T>(list: T[]) => {
      const m = new Map<T, number>();
      for (const x of list) m.set(x, (m.get(x) ?? 0) + 1);
      return [...m].sort((a, b) => b[1] - a[1]);
    };
  const guilds = count(now.map((i) => at(all[i].guilds, year)).filter((g) => g >= 0)),
    names = count(now.map((i) => at(all[i].names, year))),
    grown = now.filter((i) => isGrown(all[i], year));
  return [
    `${t.name}: ${all.length} people in all, ${now.length} alive in ${year}`,
    `  great-grandparent known: ${share(has((_, i) => back(i, 3)))}, came from another region: ${share(has((p) => p.homes[0][1] >= t.places.length))}, moved: ${share(has((p) => p.homes.length > 1))}, children: ${share(has((p) => !isGrown(p, year)))}, in a guild: ${share(has((p) => at(p.guilds, year) >= 0))}`,
    `  names in use: ${names.length} (most: ${names
      .slice(0, 5)
      .map(([k, c]) => `${t.names[k]} ${c}`)
      .join(', ')}), guilds in use: ${guilds.length} (most: ${guilds
      .slice(0, 4)
      .map(([k, c]) => `${t.guilds[k]} ${c}`)
      .join(', ')})`,
    `  races: ${RACES.map((r, k) => `${r} ${has((p) => p.race === k)}`).join(', ')}; vice ${Math.round((100 * grown.filter((i) => all[i].vice >= 0).length) / grown.length)}% and secret ${Math.round((100 * grown.filter((i) => all[i].secret >= 0).length) / grown.length)}% of the grown; partner alive ${Math.round(
      (100 *
        grown.filter((i) => {
          const q = at(all[i].partners, year);
          return q >= 0 && alive(all[q], year);
        }).length) /
        grown.length,
    )}%`,
    `  most common trades: ${count(grown.map((i) => at(all[i].trades, year)))
      .slice(0, 8)
      .map(([k, c]) => `${t.trades[k]?.name} ${c}`)
      .join(', ')}`,
  ].join('\n');
}
