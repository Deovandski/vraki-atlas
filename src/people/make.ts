// Makes the people of a region from the rules in people/: births, deaths, couples, trades, homes, guilds and names, year
// by year. The same rules and the same seed always give the same people. It only uses whole numbers, so every computer
// agrees. Run it with `npm run people`. Once Deovandski approves a region its file is frozen and this no longer runs on it.
import type { Person, Race, Step, Tables, People } from './file.ts';
import { RACES } from './file.ts';

export interface RaceRule {
  name: string;
  grown: number | null;
  children: number | null;
  life: [number, number];
  sorefaries: number;
  wozefaries?: number;
}
export interface Trade {
  trade: string;
  tier: number;
  of1000: number;
  only?: string;
  from?: number;
  races?: Race[];
}
export interface Character {
  vice: number;
  secret: number;
  traits: { pair: [string, string]; what: string; fits: [string[], string[]] }[];
  vices: { vice: string; where: string }[];
  secrets: { secret: string; other: boolean }[];
}
export interface Place {
  id: string;
  name: string;
  badge: string;
  people: number;
  races: Partial<Record<Race, number>>;
  like: string;
  trades?: Record<string, number>;
  has?: string[];
  visitors?: [number, number];
  why: string;
  /** A village or a quarter of a town that has one point on the map: that town's id. */
  in?: string;
  /** Whose names people get here, when it isn't the region's own list. */
  names?: Record<string, number>;
  /** Who comes to live here takes a new name. */
  newNames?: boolean;
  /** Out of 100 widowed people, how many look for a partner again (40 when it isn't said). */
  again?: number;
  /** How many of the usual guilds families start here, out of 100. */
  families?: number;
  vices?: Record<string, number>;
  leans?: string[];
  /** Where a baby goes that may not live here (Gandew's Goodbye Cliff). */
  throws?: string;
}
export interface Region {
  id: string;
  name: string;
  alive: number;
  names: string;
  habits: { renamed: number; grandparent: number; badge: number };
  vices: Record<string, number>;
  kinds: Record<string, Record<string, number>>;
  places: Place[];
  tradeGuilds: { place: string; guilds: string[]; trades: string[]; of100: number }[];
  familyGuilds: { first: string[]; second: string[]; never: string[] };
}
export interface NameList {
  share: Record<string, number>;
  first?: [string, string, string][];
  ending?: [string, string, string][];
  never?: string[];
  [list: string]: unknown;
}
export interface Moves {
  within: Record<string, number>;
  between: Record<string, Record<string, number>>;
}
/** `spots` is where the official map has each place. */
export interface Rules {
  moves: Moves;
  spots: Record<string, { x: number; y: number }>;
  races: Record<Race, RaceRule>;
  trades: Trade[];
  character: Character;
  region: Region;
  names: Record<string, NameList>;
  elsewhere: { id: string; name: string; races?: Race[] }[];
  known: string[];
}

export const FROM = 680,
  TO = 1390;
/** The program starts this long before 680, so the people of 680 have families too. */
const EARLIER = 460;
const VOWELS = 'aeiou';

/** Two Tupi words as one name: Ita (stone) and nema (stinking) make Itanema. */
export function join(first: string, ending: string): string | null {
  const a = first.at(-1)!,
    b = ending[0];
  const n =
      a === b || (VOWELS.includes(a) && VOWELS.includes(b) && a !== 'e') ? first.slice(0, -1) + ending : first + ending,
    low = n.toLowerCase();
  return n.length > 12 || /(.{2,3})\1/.test(low) || /[aeiou]{3}/.test(low) ? null : n;
}
/** Every name of a list, for men and for women, with what share of people gets each kind; and what a built name means. */
export function namesOf(list: NameList): {
  men: [number, string[]][];
  women: [number, string[]][];
  meanings: Record<string, string>;
} {
  const men: [number, string[]][] = [],
    women: [number, string[]][] = [],
    meanings: Record<string, string> = {},
    never = new Set((list.never ?? []).map((n) => n.toLowerCase()));
  for (const [kind, share] of Object.entries(list.share)) {
    if (kind !== 'built') {
      men.push([share, list[`${kind}_men`] as string[]]);
      women.push([share, list[`${kind}_women`] as string[]]);
      continue;
    }
    const m: string[] = [],
      f: string[] = [];
    for (const [a, what, many] of list.first ?? [])
      for (const [b, how, who] of list.ending ?? []) {
        const n = join(a, b);
        if (!n || never.has(n.toLowerCase()) || meanings[n]) continue;
        meanings[n] = how.replace('{}', what).replace('{s}', many);
        if (who !== 'f') m.push(n);
        if (who !== 'm') f.push(n);
      }
    men.push([share, m]);
    women.push([share, f]);
  }
  return { men, women, meanings };
}

function dice(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  return { roll: (n: number) => next() % n, in100: (p: number) => next() % 1000 < p * 10 };
}
type Dice = ReturnType<typeof dice>;
function pick<T>(d: Dice, from: [number, T][]): T {
  let k = d.roll(from.reduce((n, [w]) => n + w, 0));
  for (const [w, x] of from) {
    if (k < w) return x;
    k -= w;
  }
  return from[from.length - 1][1];
}
const words = (text: string) => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};

interface Body extends Person {
  home: number;
  job: number;
}

export function make(rules: Rules, seed = 1039): People {
  const { region, trades, character } = rules,
    places = region.places,
    n = places.length;
  const race = RACES.map((r) => rules.races[r]),
    SORE = RACES.indexOf('sorefaries'),
    WOZE = RACES.indexOf('wozefaries');
  const d = dice(seed ^ words(region.id)),
    P: Body[] = [],
    START = FROM - EARLIER;

  // Words become numbers once, in the order of the lists.
  const name = { list: [] as string[], at: new Map<string, number>() },
    guild = { list: [] as string[], at: new Map<string, number>() };
  const number = (t: typeof name, w: string) => {
    let i = t.at.get(w);
    if (i === undefined) {
      i = t.list.length;
      t.list.push(w);
      t.at.set(w, i);
    }
    return i;
  };
  const styles = new Map(Object.entries(rules.names).map(([id, list]) => [id, namesOf(list)])),
    known = new Set(rules.known.map((k) => k.toLowerCase()));
  for (const s of styles.values())
    for (const side of [s.men, s.women])
      for (const kind of side) kind[1] = kind[1].filter((x) => !known.has(x.toLowerCase()));
  const lists = places.map((p) => Object.entries(p.names ?? {}).map(([id, w]): [number, string] => [w, id]));
  const styleOf = (home: number) =>
    styles.get(home >= n ? rules.elsewhere[home - n].id : lists[home].length ? pick(d, lists[home]) : region.names) ??
    styles.get(region.names)!;
  /** A few names of each list are common and most are rare, as with real names. */
  const newName = (home: number, female: boolean) => {
    const s = styleOf(home),
      list = pick(d, female ? s.women : s.men),
      k = Math.min(d.roll(list.length), d.roll(list.length * 2));
    return number(name, list[(k * 7919) % list.length]);
  };
  const g = region.familyGuilds,
    taken = new Set([...g.never, ...region.tradeGuilds.flatMap((t) => t.guilds)]);
  const newGuild = (): number => {
    for (;;) {
      const a = g.first[d.roll(g.first.length)],
        b = g.second[d.roll(g.second.length)];
      if (!taken.has(`${a}-${b}`)) return number(guild, `${a}-${b}`);
    }
  };

  // How common each trade is in each place, for each race.
  const weight = places.map((p) =>
    RACES.map((r) =>
      trades.map((t) =>
        t.races && !t.races.includes(r)
          ? 0
          : t.only && !p.has?.includes(t.only)
            ? 0
            : Math.round(t.of1000 * 1000 * (region.kinds[p.like][t.trade] ?? 1) * (p.trades?.[t.trade] ?? 1)),
      ),
    ),
  );
  const tradeFor = (i: number, y: number): number => {
    const p = P[i],
      w = weight[p.home][p.race],
      can = (j: number) => w[j] > 0 && y - p.born >= (trades[j].from ?? 0),
      parents = [p.mother, p.father]
        .filter((q) => q >= 0 && P[q].job >= 0)
        .map((q) => P[q].job)
        .filter(can);
    if (parents.length && d.in100(55) && !trades[parents[0]].from) return parents[d.roll(parents.length)];
    return pick(
      d,
      w.map((x, j): [number, number] => [can(j) ? x : 0, j]),
    );
  };
  const work = (i: number, y: number) => {
    const p = P[i],
      j = tradeFor(i, y);
    if (j === p.job) return;
    p.job = j;
    p.trades.push([y, j]);
    const own = region.tradeGuilds.find(
      (t) => (t.place === places[p.home].id || t.place === places[p.home].in) && t.trades.includes(trades[j].trade),
    );
    if (own && d.in100(own.of100)) p.guilds.push([y, number(guild, own.guilds[d.roll(own.guilds.length)])]);
  };

  const add = (y: number, r: number, home: number, mother = -1, father = -1): number => {
    const rule = race[r],
      female = d.roll(2) === 0,
      [low, high] = rule.life,
      span = high - low,
      grown = rule.grown ?? 0;
    let age = low + Math.floor((d.roll(span) + d.roll(span) + d.roll(span)) / 3) - Math.floor(span / 8);
    if (d.in100(4)) age = 1 + d.roll(grown || 18);
    else if (d.in100(16)) age = (grown || 18) + d.roll(low - (grown || 18));
    const parents = [mother, father].filter((q) => q >= 0),
      i = P.length;
    // Now and then a child gets a grandparent's name, but never one a living brother or sister has.
    const elders = parents.flatMap((q) => [P[q].mother, P[q].father]).filter((q) => q >= 0 && P[q].female === female),
      siblings = new Set((mother >= 0 ? kids[mother] : []).map((q) => P[q].names[0][1]));
    let own =
      elders.length && d.in100(region.habits.grandparent)
        ? P[elders[d.roll(elders.length)]].names[0][1]
        : newName(home, female);
    while (siblings.has(own)) own = newName(home, female);
    const family =
      mother >= 0
        ? (P[parents[parents.length > 1 && d.in100(40) ? 1 : 0]].guilds.at(-1)?.[1] ?? -1)
        : d.in100((region.habits.badge * (places[home]?.families ?? 100)) / 100)
          ? newGuild()
          : -1;
    P.push({
      female,
      race: r,
      born: y,
      died: y + age,
      mother,
      father,
      names: [[y, own]],
      guilds: family >= 0 ? [[y, family]] : [],
      homes: [[y, home]],
      trades: [],
      partners: [],
      traits: [0, 0],
      vice: -1,
      secret: -1,
      other: -1,
      grown,
      home,
      job: -1,
    });
    kids.push([]);
    for (const q of parents) kids[q].push(i);
    return i;
  };
  const kids: number[][] = [];
  const gone = (i: number, y: number) => P[i].died <= y || P[i].home >= n;
  const move = (i: number, y: number, to: number) => {
    const p = P[i];
    if (p.homes.at(-1)![0] === y) p.homes.pop();
    p.homes.push([y, to]);
    p.home = to;
  };
  /** Somebody's family moves with them: their partner, and the children who aren't grown. */
  const household = (i: number, y: number): number[] => {
    const mate = P[i].partners.at(-1)?.[1] ?? -1,
      both = mate >= 0 && !gone(mate, y) ? [i, mate] : [i];
    return [
      ...both,
      ...new Set(
        both
          .flatMap((q) => kids[q])
          .filter((c) => !gone(c, y) && P[c].home === P[i].home && (P[c].race === SORE || y - P[c].born < P[c].grown)),
      ),
    ];
  };
  const near = (i: number, far: number, set = new Set<number>()): Set<number> => {
    if (i >= 0) {
      set.add(i);
      if (far) {
        near(P[i].mother, far - 1, set);
        near(P[i].father, far - 1, set);
      }
    }
    return set;
  };
  const related = (a: number, b: number) => {
    const A = near(a, 2);
    for (const q of near(b, 2)) if (A.has(q)) return true;
    return false;
  };
  const mix = places.map((p) => RACES.map((r) => p.races[r] ?? 0)),
    allowed = (home: number, r: number) => mix[home][r === SORE ? WOZE : r] > 0,
    comes = (k: number, r: number) => rules.elsewhere[k].races?.includes(RACES[r === SORE ? WOZE : r]) ?? true;
  const settled = places.flatMap((p, i) => (p.visitors ? [] : [i])),
    leaving = new Map<number, [number, number]>();

  // Who moves where (people/moves.json). Bigger and nearer places draw more people, and as many go one way as the other.
  // Each kind of move has a budget that grows every year. A family that goes together uses up several years of it, and so
  // does a move that happens by itself (a wedding, an empty house). Villages that share one point on the map have a budget
  // of their own (the last one), so theirs never use up the moves between towns.
  const id = region.id,
    rates = [
      rules.moves.within[id],
      ...rules.elsewhere.map((e) => rules.moves.between[id][e.id]),
      ...rules.elsewhere.map((e) => rules.moves.between[e.id][id]),
      (rules.moves.within[id] * places.reduce((k, p) => k + (p.in ? p.people : 0), 0)) / region.alive,
    ].map((x) => Math.round((x * region.alive) / 10)),
    budget = rates.map(() => 0);
  const OUT = 1,
    IN = 1 + rules.elsewhere.length,
    TOWN = budget.length - 1,
    sameTown = (a: number, b: number) => places[a].in !== undefined && places[a].in === places[b].in,
    between = (a: number, b: number) => (sameTown(a, b) ? TOWN : 0),
    spend = (k: number, people: number) => {
      budget[k] -= people * 1000;
    };
  const pull = (a: number, b: number) => {
    const p = rules.spots[places[a].in ?? places[a].id],
      q = rules.spots[places[b].in ?? places[b].id],
      far = Math.floor(Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2)) + 50;
    return Math.max(1, Math.floor((places[a].people * places[b].people * 100) / (far * Math.floor(Math.sqrt(far)))));
  };
  const roads = settled.map((a) => settled.filter((b) => b !== a).map((b): [number, number] => [pull(a, b), b])),
    roadsOf = (home: number) => roads[settled.indexOf(home)];
  const every = settled.flatMap((a, k) => roads[k].map(([w, b]): [number, [number, number]] => [w, [a, b]])),
    pairs = every.filter(([, [a, b]]) => !sameTown(a, b)),
    nextDoor = every.filter(([, [a, b]]) => sameTown(a, b)),
    crowds = settled.map((a): [number, number] => [places[a].people, a]);
  /** Young people without a partner move most, then young families, and old people hardly ever. */
  const mover = (home: number, y: number, r = -1): number => {
    const from = grownIn[home];
    if (!from.length) return -1;
    for (let t = 0; t < 40; t++) {
      const i = from[d.roll(from.length)],
        p = P[i],
        years = y - p.born - p.grown,
        mate = p.partners.at(-1)?.[1] ?? -1,
        alone = mate < 0 || gone(mate, y);
      if (p.home !== home || p.homes.at(-1)![0] === y || leaving.has(i) || (r >= 0 && (p.race !== r || !alone)))
        continue;
      if (d.roll(10) < (alone ? (years < 15 ? 10 : years < 40 ? 3 : 1) : years < 25 ? 3 : 1)) return i;
    }
    return -1;
  };
  /** Moves somebody and their family, and says how many went. Many move for work, so some take up a new trade. */
  const relocate = (i: number, y: number, to: number): number => {
    const who = household(i, y);
    if (
      to < n &&
      (who.some((q) => !allowed(to, P[q].race)) ||
        lives[to] + who.length > places[to].people + Math.max(2, Math.floor(places[to].people / 25)))
    )
      return 0;
    lives[to] += who.length;
    lives[P[i].home] -= who.length;
    for (const q of who) {
      move(q, y, to);
      if (places[to]?.newNames && P[q].job >= 0) P[q].names.push([y, newName(to, P[q].female)]);
      if (to < n && P[q].job >= 0 && (!weight[to][P[q].race][P[q].job] || d.in100(25))) work(q, y);
    }
    return who.length;
  };
  let grownIn: number[][] = [],
    lives: number[] = [];

  for (const pl of settled)
    for (let k = 0; k < places[pl].people; k++) {
      const r = pick(
        d,
        mix[pl].map((w, x): [number, number] => [w, x]),
      );
      add(START - d.roll(race[r].life[0]), r, pl);
    }
  let here = P.map((_, i) => i);
  for (let y = START; y <= TO; y++) {
    here = here.filter((i) => !gone(i, y));
    const women: number[] = [],
      men = new Map<number, number[]>();
    for (const i of [...here]) {
      const p = P[i],
        age = y - p.born,
        rule = race[p.race];
      if (p.race === SORE || age < p.grown || P[i].home >= n) continue;
      if (p.job < 0) work(i, y);
      else if (d.roll(1000) < 3) work(i, y);
      if (d.roll(100000) < (region.habits.renamed * 1000) / 60) p.names.push([y, newName(p.home, p.female)]); // about 60 grown years each
      const back = leaving.get(i);
      if (back) {
        if (y >= back[0]) {
          move(i, y, back[1]);
          leaving.delete(i);
        }
        continue;
      }
      const mate = p.partners.at(-1)?.[1] ?? -1,
        single = mate < 0 || gone(mate, y);
      if (single && age < rule.children! + 10) {
        if (
          d.roll(1000) < Math.round(2000 / (rule.children! - p.grown)) &&
          (mate < 0 || d.in100(places[p.home].again ?? 40))
        ) {
          if (p.female) women.push(i);
          else {
            const k = p.home * 4 + p.race;
            if (!men.has(k)) men.set(k, []);
            men.get(k)!.push(i);
          }
        }
      }
    }
    const pair = (a: number, b: number) => {
      P[a].partners.push([y, b]);
      P[b].partners.push([y, a]);
      if (P[a].home !== P[b].home) {
        const to = P[a].home;
        for (const q of household(b, y))
          if (allowed(to, P[q].race) && q !== a) {
            spend(between(P[q].home, to), 1);
            move(q, y, to);
          }
      }
      // Most couples keep their own families' guilds. A few without one start their own.
      if (
        !P[a].guilds.length && !P[b].guilds.length
          ? d.in100((10 * (places[P[a].home].families ?? 100)) / 100)
          : d.in100((3 * (places[P[a].home].families ?? 100)) / 100)
      ) {
        const own = newGuild();
        P[a].guilds.push([y, own]);
        P[b].guilds.push([y, own]);
      }
    };
    const fits = (a: number, b: number) => Math.abs(P[a].born - P[b].born) <= race[P[a].race].grown! && !related(a, b);
    while (women.length) {
      const a = women.shift()!;
      if (d.in100(4)) {
        const k = women.findIndex((b) => P[b].home === P[a].home && P[b].race === P[a].race && fits(a, b));
        if (k >= 0) {
          pair(a, women.splice(k, 1)[0]);
          continue;
        }
      }
      for (const home of d.in100(85) ? [P[a].home] : [pick(d, roadsOf(P[a].home)), P[a].home]) {
        const pool = men.get(home * 4 + P[a].race);
        if (!pool?.length) continue;
        const k = d.roll(pool.length),
          b = pool[k];
        if (!fits(a, b)) continue;
        pool.splice(k, 1);
        pair(a, b);
        break;
      }
    }
    for (const pool of men.values())
      for (let k = pool.length - 1; k > 0; k--)
        if (d.in100(3) && P[pool[k]].home === P[pool[k - 1]].home && fits(pool[k], pool[k - 1])) {
          pair(pool[k], pool[k - 1]);
          pool.length = k - 1;
          k--;
        }

    // Then the moves of this year: inside the region, and to the others.
    grownIn = places.map(() => []);
    lives = places.map(() => 0);
    for (const i of here)
      if (!gone(i, y)) {
        lives[P[i].home]++;
        if (P[i].job >= 0) grownIn[P[i].home].push(i);
      }
    rates.forEach((x, k) => {
      budget[k] = Math.max(budget[k] + x, -100000);
    });
    for (const [k, all] of [
      [0, pairs],
      [TOWN, nextDoor],
    ] as const)
      for (let t = 0; all.length && budget[k] >= 1000 && t < 400; t++) {
        const [a, b] = pick(d, all),
          i = mover(a, y);
        if (i >= 0) spend(k, relocate(i, y, b));
      }
    rules.elsewhere.forEach((_, k) => {
      for (let t = 0; budget[OUT + k] >= 1000 && t < 50; t++) {
        const i = mover(pick(d, crowds), y);
        if (i >= 0 && household(i, y).every((q) => comes(k, P[q].race))) spend(OUT + k, relocate(i, y, n + k));
      }
    });
    const arrive = (pl: number, r: number, from: number) => {
      // born in another region, and here from now on
      const i = add(y - race[r].grown! - d.roll(12), r, from);
      P[i].died = Math.max(P[i].died, y + 13);
      P[i].homes = [
        [P[i].born, from],
        [y, pl],
      ];
      P[i].home = pl;
      if (places[pl].newNames) P[i].names.push([y, newName(pl, P[i].female)]);
      work(i, y);
      here.push(i);
    };
    rules.elsewhere.forEach((_, k) => {
      while (budget[IN + k] >= 1000) {
        const pl = pick(d, crowds),
          r = pick(
            d,
            mix[pl].map((w, x): [number, number] => [w > 50 ? w : w * 6, x]),
          );
        if (!comes(k, r)) continue;
        spend(IN + k, 1);
        arrive(pl, r, n + k);
      }
    });

    // Then every place is filled up again with babies, or with somebody from nearby where there is no mother.
    const count = places.map(() => 0),
      of = places.map(() => RACES.map(() => 0)),
      mothers = places.map(() => RACES.map((): number[] => []));
    for (const i of here) {
      const p = P[i];
      if (p.home >= n) continue;
      count[p.home]++;
      of[p.home][p.race === SORE ? WOZE : p.race]++;
      const mate = p.partners.at(-1)?.[1] ?? -1;
      if (
        !p.female ||
        p.race === SORE ||
        mate < 0 ||
        P[mate].female ||
        gone(mate, y) ||
        P[mate].home !== p.home ||
        y - p.born > race[p.race].children!
      )
        continue;
      const mine = kids[i];
      if (mine.length < 7 && (!mine.length || P[mine.at(-1)!].born < y - 1)) mothers[p.home][p.race].push(i);
    }
    places.forEach((place, pl) => {
      for (let need = place.people - count[pl]; need > 0; need--) {
        if (place.visitors) {
          // nobody is born here: somebody grown and single comes for some years
          const who = here.filter((i) => {
            const p = P[i],
              m = p.partners.at(-1)?.[1] ?? -1;
            return (
              p.job >= 0 &&
              p.home < n &&
              p.home !== pl &&
              y - p.born < 60 &&
              y - p.born >= p.grown + 2 &&
              p.race === 0 &&
              (m < 0 || gone(m, y)) &&
              !leaving.has(i) &&
              !kids[i].some((c) => !gone(c, y) && y - P[c].born < 18)
            );
          });
          if (!who.length) break;
          const i = who[d.roll(who.length)],
            from = P[i].home,
            [a, b] = place.visitors;
          move(i, y, pl);
          leaving.set(i, [y + a + d.roll(b - a + 1), from]);
          work(i, y);
          continue;
        }
        // Darfaries and Wozefaries live longer, so without this they would slowly take over every mixed town.
        const short = mix[pl].map((w, r) => (w ? w * place.people - of[pl][r] * 100 : -1e9)),
          most = mix[pl].indexOf(Math.max(...mix[pl]));
        let r = short.indexOf(Math.max(...short));
        if (!mothers[pl][r].length && r !== most && mix[pl][r] < 25 && d.in100(90)) r = most; // a small race isn't pulled from town to town
        const ready = mothers[pl][r];
        of[pl][r]++;
        if (!ready.length) {
          let i = -1;
          for (let t = 0; t < 12 && i < 0; t++) i = mover(pick(d, roadsOf(pl)), y, r);
          const was = i >= 0 ? P[i].home : pl;
          if (i >= 0 && relocate(i, y, pl)) {
            spend(between(was, pl), 1);
            continue;
          }
          let k = d.roll(rules.elsewhere.length);
          while (!comes(k, r)) k = (k + 1) % rules.elsewhere.length;
          spend(IN + k, 1);
          arrive(pl, r, n + k);
          continue;
        }
        const mother = ready.splice(d.roll(ready.length), 1)[0],
          father = P[mother].partners.at(-1)![1],
          sore = d.in100(race[r].sorefaries);
        // Two Darfaries may have a Wozefaries, and rarely a Sorefaries (Lore).
        const child = sore ? SORE : race[r].wozefaries && d.in100(race[r].wozefaries!) ? WOZE : r;
        if (place.throws && !allowed(pl, child)) {
          // somebody else brings this child up, and the place still needs its own
          const to = places.findIndex((p) => p.id === place.throws),
            i = add(y, child, to, mother, father);
          P[i].guilds = [];
          here.push(i);
          count[to]++;
          need++;
          continue;
        }
        here.push(add(y, allowed(pl, child) ? child : r, pl, mother, father));
        if (need > 1 && d.in100(2)) {
          here.push(add(y, r, pl, mother, father));
          of[pl][r]++;
          need--;
        } // twins
      }
    });
  }

  // What somebody is like has dice of its own, so a new trait or vice never changes who is born.
  const T = character.traits.length * 2,
    drawn = trades.map((t) =>
      character.traits.flatMap((x, k) => x.fits.flatMap((f, side) => (f.includes(t.trade) ? [k * 2 + side] : []))),
    );
  const vices = [undefined, ...places].map((pl) =>
    character.vices.map((v, i): [number, number] => [
      Math.round(100 * (region.vices[v.vice] ?? 1) * (pl?.vices?.[v.vice] ?? 1)),
      i,
    ]),
  );
  const leans = places.map((p) => (p.leans ?? []).map((l) => character.traits.flatMap((t) => t.pair).indexOf(l)));
  P.forEach((p, i) => {
    const own = dice(seed ^ Math.imul(i + 1, 0x9e3779b1)),
      parents = [p.mother, p.father].filter((q) => q >= 0),
      town = home(p, p.born + p.grown),
      here = leans[town] ?? [];
    const draw = (): number => {
      const k = own.roll(100),
        job = p.trades.length ? drawn[p.trades[0][1]] : [];
      if (k < 30 && parents.length) return P[parents[own.roll(parents.length)]].traits[own.roll(2)];
      if (k < 60 && job.length) return job[own.roll(job.length)];
      if (k >= 60 && k < 80 && here.length) return here[own.roll(here.length)];
      return own.roll(T);
    };
    const a = draw();
    let b = draw();
    while (b >> 1 === a >> 1) b = own.roll(T);
    p.traits = [a, b];
    if (p.race === SORE || !p.trades.length) return; // children, Sorefaries, and those who died young
    if (own.in100(character.vice)) p.vice = pick(own, vices[town < n ? town + 1 : 0]);
    if (!own.in100(character.secret)) return;
    const s = own.roll(character.secrets.length);
    if (!character.secrets[s].other) {
      p.secret = s;
      return;
    }
    const mates = new Set(p.partners.map(([, q]) => q));
    for (let t = 0; t < 200; t++) {
      // the other person: grown, about as old, from the same town, and no relative
      const q = i - 400 + own.roll(800),
        o = P[q],
        when = Math.max(p.born, o?.born ?? 0) + 25;
      if (
        !o ||
        q === i ||
        mates.has(q) ||
        o.race === SORE ||
        !o.trades.length ||
        !p.grown ||
        Math.abs(o.born - p.born) > 12 ||
        when < o.born + o.grown ||
        when < p.born + p.grown ||
        when >= Math.min(o.died, p.died) ||
        (s === 0 && o.female === p.female) ||
        home(o, when) !== home(p, when) ||
        related(i, q)
      )
        continue;
      p.secret = s;
      p.other = q;
      return;
    }
  });
  function home(p: Person, y: number) {
    let h = -1;
    for (const [a, b] of p.homes) if (a <= y) h = b;
    return h;
  }

  // Keep everybody who lived in 680 or later, and their families four generations back.
  const keep = new Set<number>(),
    mark = (i: number, far: number) => {
      if (i < 0) return;
      keep.add(i);
      if (far) {
        mark(P[i].mother, far - 1);
        mark(P[i].father, far - 1);
      }
    };
  P.forEach((p, i) => {
    if (p.died > FROM) mark(i, 3);
  });
  const order = [...keep].sort((a, b) => P[a].born - P[b].born || a - b),
    now = new Map(order.map((o, i) => [o, i])),
    to = (i: number) => now.get(i) ?? -1;
  const all = order.map((o): Person => {
    const { home: _h, job: _j, ...p } = P[o];
    return {
      ...p,
      names: once(p.names),
      guilds: once(p.guilds),
      homes: once(p.homes),
      trades: once(p.trades),
      partners: p.partners.map(([y, q]): Step => [y, to(q)]).filter(([, q]) => q >= 0),
      mother: to(p.mother),
      father: to(p.father),
      other: to(p.other),
      secret: p.other >= 0 && to(p.other) < 0 ? -1 : p.secret,
    };
  });
  const meanings: Record<string, string> = {};
  for (const s of styles.values()) for (const [k, v] of Object.entries(s.meanings)) if (name.at.has(k)) meanings[k] = v;
  const tables: Tables = {
    region: region.id,
    name: region.name,
    from: FROM,
    to: TO,
    first: all[0].born,
    grown: race.map((r) => r.grown),
    places: places.map(({ id, name: called, badge, in: town }) => ({
      id,
      name: called,
      badge,
      ...(town ? { in: town } : {}),
    })),
    elsewhere: rules.elsewhere.map((e) => e.name),
    names: name.list,
    meanings,
    guilds: guild.list,
    trades: trades.map((t) => ({ name: t.trade, tier: t.tier })),
    traits: character.traits.flatMap((t) => t.pair),
    vices: character.vices.map((v) => v.vice),
    secrets: character.secrets.map((s) => ({ name: s.secret, other: s.other })),
  };
  return { tables, all };
}
/** One step a year at most, and none that changes nothing. */
function once(steps: Step[]): Step[] {
  const out: Step[] = [];
  for (const s of steps) {
    if (out.length && out.at(-1)![0] === s[0]) out.pop();
    if (!out.length || out.at(-1)![1] !== s[1]) out.push(s);
  }
  return out;
}
