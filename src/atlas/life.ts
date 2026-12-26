// What moves on the world map: Flingas, Wingas with mail, and traders. The rules and their numbers are life/life.json.
// Nothing here is remembered or random: where everybody is comes from the day alone (clock.ts), so the same day shows
// the same thing in every game, and a day can be opened again. No screen code: src/scripts/atlas/life.ts draws it.
import rules from '../../life/life.json' with { type: 'json' };
import { MONTHS, YEAR, dateOf } from './clock.ts';
import type { WayIn } from './gates.ts';
import type { Item, Point } from './model.ts';
import { dice } from './pixel/canvas.ts';
import type { Post as Mail } from './winga.ts';

export type Kind = 'flinga' | 'winga' | 'trader';
export interface Mover {
  id: string;
  kind: Kind;
  at: Point;
  /** Which way it goes, as a step of length 1. */
  to: Point;
  /** A trader on the water is in a boat. */
  boat: boolean;
  /** 0 to 1: a Flinga comes into view and leaves it, and mail starts and ends at a door. */
  there: number;
  /** One line about it. */
  says: () => string;
}
interface Road {
  from: string;
  to: string;
  ids: number[];
}
export interface Places {
  /** Where a place is on the world map, or nothing when it isn't on it. */
  spot: (id: string) => Point | null;
  /** The way into a town from a road circle, by its gate (gates.ts), or nothing when the road ends at its dot. */
  wayIn?: (town: string, circle: number) => WayIn | null;
  name: (id: string) => string;
  circles: Item[];
  roads: Road[];
  /** The towns that Winga mail flies to, and the days and the way of a letter between two of them (winga.ts). */
  mail: Pick<Mail, 'posts' | 'days' | 'line' | 'own'>;
  /** Cities a Flinga may fly around. */
  cities: string[];
  /** The roads with the most travellers (content/travel.json, main_roads). */
  main: [string, string][];
  /** What a town is known for (trade/trade.json, by region). */
  goods: (town: string) => { id: string; name: string }[];
  size: Point;
}

/** Circles of these colours are crossed by boat (HusbandOutWorld's World Lore Q&A › World Map). */
const WATER = new Set(['deep blue', 'teal', 'deep green']);
const day = (n: number): string => `day ${n.toLocaleString('en')}`;
const smooth = (t: number): number => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
const step = (a: Point, b: Point): Point => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};
/** A trip: the day it left, the moment, and a roll of its own for what it carries. */
interface Trip {
  day: number;
  left: number;
  load: number;
}

/** One way along a road: its corners, how far along each is, and whether a boat is needed from there on. */
interface Way {
  id: string;
  from: string;
  to: string;
  days: number;
  chance: number;
  line: Point[];
  far: number[];
  boat: boolean[];
  goods: string[];
}
interface Post {
  id: string;
  from: string;
  to: string;
  days: number;
  chance: number;
  line: Point[];
  far: number[];
  carries?: string;
}
/** How far along a line each of its corners is. */
const along = (line: Point[]): number[] => {
  const far = [0];
  for (let i = 1; i < line.length; i++)
    far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return far;
};
/** The piece of a line that is `at` along it, by the number of the corner it ends in, and the spot. */
const spotOn = (line: Point[], far: number[], at: number): { i: number; spot: Point } => {
  let i = 1;
  while (i < far.length - 1 && far[i] < at) i++;
  const [a, b] = [line[i - 1], line[i]],
    t = (at - far[i - 1]) / (far[i] - far[i - 1] || 1);
  return { i, spot: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] };
};

export class Life {
  private ways: Way[] = [];
  private posts: Post[] = [];
  private today: { whole: number; traders: (Trip & { way: Way })[]; wingas: (Trip & { way: Post })[] } | null = null;
  private places: Places;
  constructor(places: Places) {
    this.places = places;
    const circle = new Map(places.circles.map((c) => [Number(c.id), c])),
      { trader, winga } = rules;
    const main = (a: string, b: string) => places.main.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
    for (const [n, road] of places.roads.entries()) {
      const ids = road.ids.filter((id) => circle.has(id));
      const a = places.spot(road.from),
        b = places.spot(road.to);
      if (!a || !b || !ids.length) continue; // it leaves the map
      const at = ids.map((id): Point => [Number(circle.get(id)!.x), Number(circle.get(id)!.y)]),
        wet = ids.map((id) => WATER.has(String(circle.get(id)!.look)));
      const ends = [road.from, road.to],
        chance = ends.includes('cruro') ? trader.cruro : main(road.from, road.to) ? trader.main : trader.other;
      const way = (from: string, to: string, line: Point[], boat: boolean[]) => {
        if (trader.never_to.includes(to) || trader.never_to.includes(from)) return;
        this.ways.push({
          id: `trader ${n} ${from} ${to}`,
          from,
          to,
          days: ids.length,
          chance,
          line,
          far: along(line),
          boat,
          goods: places
            .goods(from)
            .filter((g) => !trader.leaves_out.includes(g.id))
            .map((g) => g.name),
        });
      };
      // From a town to a circle, the way is that circle's, or its gate's; between two circles it is by boat when either is
      // on the water.
      const end = (town: string, dot: Point, n: number): { line: Point[]; by: boolean[] } => {
        const gate = places.wayIn?.(town, ids[n]),
          line = gate?.points ?? [dot];
        return { line, by: line.map(() => (gate ? !gate.land : wet[n])) };
      };
      const first = end(road.from, a, 0),
        last = end(road.to, b, ids.length - 1);
      const line = [...first.line.slice().reverse(), ...at, ...last.line],
        by = [...first.by, ...wet.slice(1).map((w, i) => w || wet[i]), ...last.by];
      way(road.from, road.to, line, by);
      way(road.to, road.from, line.slice().reverse(), by.slice().reverse());
    }
    for (const from of places.mail.posts)
      for (const to of places.mail.posts) {
        const days = places.mail.days(from, to),
          line = places.mail.line(from, to);
        if (from === to || !days || line.length < 2) continue;
        this.posts.push({
          id: `winga ${from} ${to}`,
          from,
          to,
          days,
          chance: from === 'forway' || to === 'forway' ? winga.to_forway : winga.between,
          line,
          far: along(line),
        });
      }
    // A way with letters of its own: the castle's mood, from Bahyum's village to Tolerideme.
    for (const { from, to, days, carries } of places.mail.own) {
      const line = places.mail.line(from, to);
      this.posts.push({
        id: `winga ${from} ${to}`,
        from,
        to,
        days,
        chance: winga.own_line,
        line,
        far: along(line),
        carries,
      });
    }
  }

  /** The trips that are going on at some time of a day. */
  private trips(whole: number): NonNullable<Life['today']> {
    if (this.today?.whole === whole) return this.today;
    const on = <W extends { id: string; days: number; chance: number }>(
      ways: W[],
      [early, late]: number[],
    ): (Trip & { way: W })[] =>
      ways.flatMap((way) => {
        const out = [];
        for (let d = whole - way.days - 1; d <= whole; d++) {
          const roll = dice(`${way.id} ${d}`);
          if (roll() < way.chance) out.push({ way, day: d, left: d + early + roll() * (late - early), load: roll() });
        }
        return out;
      });
    return (this.today = {
      whole,
      traders: on(this.ways, rules.trader.leaves),
      wingas: on(this.posts, rules.winga.leaves),
    });
  }

  /** Everybody who is on the way at this moment. */
  at(now: number, kinds: Set<Kind>): Mover[] {
    return [
      ...(kinds.has('trader') ? this.traders(now) : []),
      ...(kinds.has('winga') ? this.wingas(now) : []),
      ...(kinds.has('flinga') ? this.flingas(now) : []),
    ];
  }

  private *traders(now: number): Generator<Mover> {
    const { name } = this.places;
    for (const { way: w, ...trip } of this.trips(Math.floor(now)).traders) {
      const gone = (now - trip.left) / w.days;
      if (gone < 0 || gone >= 1) continue;
      const { i, spot } = spotOn(w.line, w.far, gone * w.far[w.far.length - 1]),
        load = w.goods[Math.floor(trip.load * w.goods.length)];
      yield {
        id: `${w.id} ${trip.day}`,
        kind: 'trader',
        at: spot,
        to: step(w.line[i - 1], w.line[i]),
        boat: w.boat[i - 1],
        there: 1,
        says: () =>
          `A trader ${load ? `carrying ${load} ` : ''}from ${name(w.from)} to ${name(w.to)}${w.boat[i - 1] ? ', by boat' : ''}: ${day(Math.floor(now - trip.left) + 1)} of ${w.days}.`,
      };
    }
  }

  private *wingas(now: number): Generator<Mover> {
    const { name } = this.places;
    for (const { way: p, ...trip } of this.trips(Math.floor(now)).wingas) {
      const t = (now - trip.left) / p.days;
      if (t < 0 || t >= 1) continue;
      const { aside, turns } = rules.winga,
        whole = p.far[p.far.length - 1];
      // It turns wide, over the middle of the piece of road around it, and keeps a little to the right of the road, so
      // those who meet pass each other.
      const spot = (u: number): Point => {
        const far = u * whole,
          wide = Math.min(turns, far, whole - far);
        if (wide <= 0) return spotOn(p.line, p.far, far).spot;
        const [back, here, on] = [far - wide, far, far + wide].map((f) => spotOn(p.line, p.far, f).spot),
          off = (aside * Math.min(1, wide / turns)) / (2 * wide);
        return [
          (back[0] + 2 * here[0] + on[0]) / 4 - (on[1] - back[1]) * off,
          (back[1] + 2 * here[1] + on[1]) / 4 + (on[0] - back[0]) * off,
        ];
      };
      yield {
        id: `winga ${p.from} ${p.to} ${trip.day}`,
        kind: 'winga',
        at: spot(t),
        to: step(spot(t), spot(Math.min(1, t + 0.01))),
        boat: false,
        there: smooth(Math.min(t, 1 - t) * p.days * 12),
        says: () =>
          `A Winga with ${p.carries ?? 'mail'} from ${name(p.from)} to ${name(p.to)}: ${day(Math.floor(now - trip.left) + 1)} of ${p.days}.`,
      };
    }
  }

  // ---- Flingas: each has a list of spots without an end, one for every `leg` days, and flies through them in one line.
  private spotOf(n: number, i: number): { at: Point; stays: string | null } {
    const roll = dice(`flinga ${n} ${i}`),
      { cities, spot, size } = this.places,
      what = roll(),
      city = cities[Math.floor(roll() * cities.length)],
      home = spot('hifuna');
    if (what < rules.flinga.stays && city && spot(city)) return { at: spot(city)!, stays: city };
    if (what > 1 - rules.flinga.from_hifuna && home) return { at: home, stays: null };
    return { at: [size[0] * (0.04 + 0.92 * roll()), size[1] * (0.05 + 0.9 * roll())], stays: null };
  }
  private flight(n: number, now: number): { at: Point; stays: string | null } {
    const { leg, stay_days, circle } = rules.flinga,
      t = now / leg + n / rules.flinga.count,
      i = Math.floor(t),
      here = this.spotOf(n, i);
    const wait = here.stays ? stay_days / leg : 0,
      along = t - i,
      u = along < wait ? 0 : (along - wait) / (1 - wait);
    const [a, b, c, d] = [this.spotOf(n, i - 1).at, here.at, this.spotOf(n, i + 1).at, this.spotOf(n, i + 2).at];
    // A curve through the spots that never swings past them. Slow at the ends of a leg that starts or ends with a stay.
    const next = this.spotOf(n, i + 1).stays,
      v = here.stays && next ? smooth(u) : here.stays ? u * u * (2 - u) : next ? u + u * u - u * u * u : u;
    const bend = (k: 0 | 1): number => {
      const m1 = here.stays ? 0 : (c[k] - a[k]) / 2,
        m2 = next ? 0 : (d[k] - b[k]) / 2,
        v2 = v * v,
        v3 = v2 * v;
      return (2 * v3 - 3 * v2 + 1) * b[k] + (v3 - 2 * v2 + v) * m1 + (3 * v2 - 2 * v3) * c[k] + (v3 - v2) * m2;
    };
    // Around the city: wider as it arrives, and gone again once it has left.
    const round = here.stays ? (along < wait ? 1 : 1 - smooth(u * 3)) : 0,
      comes = next ? smooth((u - 0.67) * 3) : 0,
      r = circle * Math.max(round, comes),
      turn = (now * 2 * Math.PI) / 0.9 + n;
    return {
      at: [bend(0) + Math.cos(turn) * r, bend(1) + Math.sin(turn) * r * 0.6],
      stays: round === 1 ? here.stays : null,
    };
  }
  /** Gone in the winter, but not in every year. */
  private inSky(now: number): number {
    const { year, of } = dateOf(now),
      { fades, winters } = rules.flinga,
      winter = YEAR - MONTHS[3].days,
      t = of + (now % 1);
    if (winters.includes(year)) return t < fades && !winters.includes(year - 1) ? smooth(t / fades) : 1;
    return t >= winter
      ? 1 - smooth((t - winter) / fades)
      : t < fades && !winters.includes(year - 1)
        ? smooth(t / fades)
        : 1;
  }
  private *flingas(now: number): Generator<Mover> {
    const there = this.inSky(now);
    if (there <= 0) return;
    for (let n = 0; n < rules.flinga.count; n++) {
      const { at, stays } = this.flight(n, now),
        then = this.flight(n, now + 0.01).at;
      yield {
        id: `flinga ${n}`,
        kind: 'flinga',
        at,
        to: step(at, then),
        boat: false,
        there,
        says: () =>
          stays
            ? `A Flinga, flying over ${this.places.name(stays)} for days.`
            : 'A Flinga. Nobody knows where it is going.',
      };
    }
  }
}
