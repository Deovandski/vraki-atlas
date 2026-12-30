// What moves on the world map: Flingas, Wingas with mail, and traders. The rules and their numbers are life/life.json.
// Nothing here is remembered or random: where everybody is comes from the day alone (clock.ts), so the same day shows
// the same thing in every game, and a day can be opened again. No screen code: src/scripts/atlas/life.ts draws it.
import rules from '../../life/life.json' with { type: 'json' };
import type { Boats } from './boats.ts';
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
  /** It sleeps under a roof, so there is no campfire. */
  roof?: boolean;
  /** It stands still. For the night: a trader at a road circle. Or a Winga is at a stop, where another one
   *  takes its letters. */
  rests: boolean;
  /** 0 to 1: how high it flies. A Winga that rests is on the ground. */
  up: number;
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
  mail: Pick<Mail, 'posts' | 'days' | 'line' | 'own' | 'rests'> & Partial<Pick<Mail, 'resting' | 'spot'>>;
  /** The way a boat takes between two neighbours of a road, where the straight one goes ashore (world/paths.json). */
  boats?: Boats;
  /** Is the stretch between a town and a road circle on land, by world/paths.json? A dock can have a road along its quay. */
  onLand?: (town: string, circle: number) => boolean;
  /** The days that storms take from a letter: for each, how many days it has flown by then (winga.ts). Without it: none. */
  held?: (from: string, to: string, day: number) => number[];
  /** When the sun comes up and goes down at a spot on a day, in days past midnight (sun.ts). Without it: at six and at six. */
  sun?: (day: number, at: Point) => [number, number] | null;
  /** Cities a Flinga may fly around. */
  cities: string[];
  /** The roads with the most travellers (world/travel.json, main_roads). */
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
interface Trip extends Times {
  day: number;
  /** When it was sent. In a storm it leaves later. */
  sent: number;
  left: number;
  load: number;
}
/** When it is how far along its way. Between two moments it goes on evenly, and when they are equally far it rests. */
interface Times {
  when: number[];
  far: number[];
}
const progress = (t: Times, now: number): { far: number; rests: boolean; up: number; stops: number; waits: number } => {
  const { when, far } = t;
  let i = 1,
    stops = 0;
  while (i < when.length - 1 && when[i] <= now) {
    if (far[i] === far[i - 1]) stops++;
    i++;
  }
  const rests = far[i] === far[i - 1],
    part = Math.min(1, Math.max(0, (now - when[i - 1]) / (when[i] - when[i - 1] || 1)));
  // It comes down to where it rests, and goes up again.
  let up = 1;
  if (rests) up = 0;
  else {
    if (i > 1) up = Math.min(up, (now - when[i - 1]) / LANDS);
    if (i < when.length - 1) up = Math.min(up, (when[i] - now) / LANDS);
  }
  return {
    far: far[i - 1] + (far[i] - far[i - 1]) * part,
    rests,
    up: smooth(up),
    stops,
    waits: rests ? when[i] - when[i - 1] : 0,
  };
};
/** How long a Winga takes to come down, in days. */
const LANDS = 0.03;
const nth = (n: number): string =>
  `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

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
  /** The corners of the line that are road circles: a trader sleeps at each. */
  camps: number[];
  /** Those of them that are on the water. */
  afloat: number[];
  /** Where it sleeps under a roof, by the corner: a Sunpathing Tower or an inn, by its id. */
  roofs: Map<number, string>;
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
  /** The corners of the line where a fresh Winga takes the letters. */
  rests: number[];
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
  while (i < far.length - 1 && far[i] <= at) i++;
  const [a, b] = [line[i - 1], line[i]],
    t = (at - far[i - 1]) / (far[i] - far[i - 1] || 1);
  return { i, spot: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] };
};

export class Life {
  private ways: Way[] = [];
  private posts: Post[] = [];
  private today: { whole: number; traders: (Trip & { way: Way })[]; wingas: (Trip & { way: Post })[] } | null = null;
  private times = new Map<string, Times>();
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
      // The way there, corner by corner, and for each corner whether a boat brings it there.
      const line: Point[] = [],
        by: boolean[] = [],
        add = (to: Point, boat: boolean) => {
          const last = line[line.length - 1];
          if (last && last[0] === to[0] && last[1] === to[1]) return;
          line.push(to);
          by.push(boat);
        };
      // From a town to a circle, the way is that circle's, or its gate's; between two circles it is by boat when either is
      // on the water. A boat has a way of its own where the straight one goes ashore.
      const end = (town: string, dot: Point, n: number): { corners: Point[]; by: boolean[] } => {
        const gate = places.wayIn?.(town, ids[n]),
          boat = (gate ? !gate.land : wet[n]) && !places.onLand?.(town, ids[n]),
          own = places.boats?.(town, ids[n]),
          road = gate?.points.slice().reverse() ?? [dot];
        if (!own) return { corners: [...road, at[n]], by: [...road.map(() => boat), boat] };
        const to = own.line.map((_, i) => boat && !own.dry.includes(i));
        // The line starts after the gate. A village has none, and its line starts where its boats land.
        if (!gate) return { corners: own.line, by: to };
        const start = boat ? road.slice(0, 1) : road;
        return { corners: [...start, ...own.line], by: [...start.map(() => boat), ...to] };
      };
      const last = ids.length - 1,
        first = end(road.from, a, 0),
        home = end(road.to, b, last),
        camps: number[] = [],
        roofs = new Map<number, string>(),
        // At a Sunpathing Tower or an inn a trader goes right in for the night. A boat stays on the water.
        lodges = places.mail.resting?.(ids, ['tower', 'inn']);
      first.corners.slice(0, -1).forEach((p, i) => add(p, first.by[i]));
      ids.forEach((id, n) => {
        const own = n ? places.boats?.(ids[n - 1], id) : null,
          lodge = wet[n] ? undefined : lodges?.get(n);
        if (own) own.line.slice(1, -1).forEach((p, i) => add(p, !own.dry.includes(i + 1)));
        const here = !n ? first.corners[first.corners.length - 1] : (own?.line.at(-1) ?? at[n]),
          boat = !n ? first.by[first.by.length - 1] : (wet[n] || wet[n - 1]) && !own?.dry.includes(own.line.length - 1);
        add(lodge ? places.mail.spot!(lodge) : here, boat);
        camps.push(line.length - 1);
        if (lodge) roofs.set(line.length - 1, lodge.id);
      });
      // The last piece is the first one of the way back, so what brings a trader to a corner there takes it away here.
      home.corners
        .slice(0, -1)
        .reverse()
        .forEach((p, i, all) => add(p, home.by[all.length - i]));
      const whole = line.length - 1,
        pieces = by.slice(1),
        afloat = camps.filter((i, n) => wet[n] && (pieces[i - 1] || pieces[i])),
        turn = (i: number) => whole - i;
      const way = (from: string, to: string, w: Pick<Way, 'line' | 'boat' | 'camps' | 'afloat' | 'roofs'>) => {
        if (trader.never_to.includes(to) || trader.never_to.includes(from)) return;
        this.ways.push({
          id: `trader ${n} ${from} ${to}`,
          from,
          to,
          days: ids.length,
          chance,
          ...w,
          far: along(w.line),
          goods: places
            .goods(from)
            .filter((g) => !trader.leaves_out.includes(g.id))
            .map((g) => g.name),
        });
      };
      way(road.from, road.to, { line, boat: pieces, camps, afloat, roofs });
      way(road.to, road.from, {
        line: line.slice().reverse(),
        boat: pieces.slice().reverse(),
        camps: camps.map(turn).reverse(),
        afloat: afloat.map(turn),
        roofs: new Map([...roofs].map(([i, id]) => [turn(i), id])),
      });
    }
    const stops = new Set(places.mail.rests.map(String)),
      restsOn = (line: Point[]) =>
        line.flatMap((p, i) => (i && i < line.length - 1 && stops.has(String(p)) ? [i] : []));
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
          rests: restsOn(line),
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
        rests: restsOn(line),
        carries,
      });
    }
  }

  /** The trips that are going on at some time of a day. */
  private trips(whole: number): NonNullable<Life['today']> {
    if (this.today?.whole === whole) return this.today;
    const keep = new Map<string, Times>();
    const on = <W extends { id: string; days: number; chance: number }>(
      ways: W[],
      /** How many times its days a trip can take. */
      most: number,
      times: (way: W, day: number, roll: number) => Times,
    ): (Trip & { way: W })[] =>
      ways.flatMap((way) => {
        const out = [];
        for (let d = whole - way.days * most - 1; d <= whole; d++) {
          const id = `${way.id} ${d}`,
            roll = dice(id);
          if (roll() >= way.chance) continue;
          const hour = roll(),
            // The nights of a trip that is still going on are worked out already.
            t = this.times.get(id) ?? times(way, d, hour);
          keep.set(id, t);
          out.push({ way, day: d, sent: d + (t.when[0] % 1), left: t.when[0], load: roll(), ...t });
        }
        return out;
      });
    this.today = {
      whole,
      traders: on(this.ways, 1, (w, d, roll) => this.traderTimes(w, d, roll)),
      wingas: on(this.posts, this.places.held ? 2 : 1, (p, d, roll) => this.wingaTimes(p, d, roll)),
    };
    this.times = keep;
    return this.today;
  }
  private light(day: number, at: Point): [number, number] {
    return this.places.sun?.(day, at) ?? [0.25, 0.75];
  }
  /** A trader leaves in the morning, reaches the next road circle as the sun goes down there, and goes on when it is up
   *  again. After the last night comes the rest of the road, at the same pace. */
  private traderTimes({ line, far, camps }: Way, day: number, roll: number): Times {
    const { leaves } = rules.trader,
      when = [day + this.light(day, line[0])[0] + leaves[0] + roll * (leaves[1] - leaves[0])],
      out = [0];
    camps.forEach((i, n) => {
      when.push(day + n + this.light(day + n, line[i])[1], day + n + 1 + this.light(day + n + 1, line[i])[0]);
      out.push(far[i], far[i]);
    });
    const whole = far[far.length - 1],
      last = out[out.length - 1];
    let walked = 0;
    for (let i = 1; i < when.length; i += 2) walked += when[i] - when[i - 1];
    const dusk = this.light(day + camps.length, line[line.length - 1])[1] + day + camps.length;
    when.push(Math.min(when[when.length - 1] + ((whole - last) * walked) / (last || 1), dusk));
    out.push(whole);
    return { when, far: out };
  }
  /** Letters leave at Sunnulow and land as many days later at the same hour. They go on day and night at one pace,
   *  because at every stop on the way a fresh Winga takes them over. A storm costs them a day, at the last stop before it
   *  or at home. */
  private wingaTimes({ from, to, far, rests, days }: Post, day: number, roll: number): Times {
    const { leaves, swap } = rules.winga,
      sent = day + leaves[0] + roll * (leaves[1] - leaves[0]),
      whole = far[far.length - 1],
      pace = whole / (days - rests.length * swap),
      waitsAt = (this.places.held?.(from, to, day) ?? []).map((flown) =>
        rests.findLastIndex((i) => far[i] <= (whole * flown) / days),
      ),
      waits = (n: number) => waitsAt.filter((at) => at === n).length;
    let late = waits(-1);
    const when = [sent + late],
      out = [0];
    rests.forEach((i, n) => {
      const lands = sent + late + far[i] / pace + n * swap;
      late += waits(n);
      when.push(lands, lands + swap + waits(n));
      out.push(far[i], far[i]);
    });
    return { when: [...when, sent + late + days], far: [...out, whole] };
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
      if (now < trip.left || now >= trip.when[trip.when.length - 1]) continue;
      const { far, rests, stops: nights } = progress(trip, now),
        { i, spot } = spotOn(w.line, w.far, far),
        boat = rests ? w.afloat.includes(i - 1) : w.boat[i - 1],
        load = w.goods[Math.floor(trip.load * w.goods.length)],
        roof = rests ? w.roofs.get(i - 1) : undefined,
        how = roof
          ? `, at ${name(roof)} for the night`
          : rests
            ? boat
              ? ', asleep in a bunk'
              : ', at a campfire for the night'
            : boat
              ? ', by boat'
              : '';
      yield {
        id: `${w.id} ${trip.day}`,
        kind: 'trader',
        at: spot,
        to: step(w.line[i - 1], w.line[i]),
        boat,
        rests,
        roof: !!roof,
        up: 1,
        there: 1,
        says: () =>
          `A trader ${load ? `carrying ${load} ` : ''}from ${name(w.from)} to ${name(w.to)}${how}: ${nights < w.days ? `${day(nights + 1)} of ${w.days}` : 'the last stretch'}.`,
      };
    }
  }

  private *wingas(now: number): Generator<Mover> {
    const { name } = this.places;
    for (const { way: p, ...trip } of this.trips(Math.floor(now)).wingas) {
      const lands = trip.when[trip.when.length - 1];
      if (now < trip.left || now >= lands) continue;
      const { aside, turns } = rules.winga,
        whole = p.far[p.far.length - 1],
        { far: gone, rests, up, stops, waits } = progress(trip, now),
        rested = trip.far.slice(1, -1);
      // It turns wide, over the middle of the piece of road around it, and keeps a little to the right of the road, so
      // those who meet pass each other. Where it rests it comes right to the spot.
      const spot = (far: number): Point => {
        const wide = Math.min(turns, far, whole - far, ...rested.map((r) => Math.abs(r - far)));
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
        at: spot(gone),
        to: step(spot(gone), spot(Math.min(whole, gone + 2))),
        boat: false,
        rests,
        up,
        there: smooth(Math.min(now - trip.left, lands - now) * 12),
        says: () =>
          `A Winga with ${p.carries ?? 'mail'} from ${name(p.from)} to ${name(p.to)}${waits >= 1 ? ', waiting for a storm to pass' : rests ? ', at a stop where a fresh one takes over' : stops ? `, the ${nth(stops + 1)} to carry it` : ''}: ${day(Math.floor(now - trip.sent) + 1)} of ${Math.round(lands - trip.sent)}.`,
      };
      // The one that brought the letters stays behind to rest.
      for (let n = 1; n < trip.when.length - 1; n += 2) {
        const since = now - trip.when[n + 1];
        if (since < 0 || since >= rules.winga.stays) continue;
        const at = spot(trip.far[n]);
        yield {
          id: `winga ${p.from} ${p.to} ${trip.day} rests ${n}`,
          kind: 'winga',
          at,
          to: step(spot(trip.far[n] - 2), at),
          boat: false,
          rests: true,
          up: 0,
          there: smooth((rules.winga.stays - since) * 12),
          says: () => `A Winga at rest. Another one took its letters, and flew on to ${name(p.to)}.`,
        };
      }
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
        rests: false,
        up: 1,
        there,
        says: () =>
          stays
            ? `A Flinga, flying over ${this.places.name(stays)} for days.`
            : 'A Flinga. Nobody knows where it is going.',
      };
    }
  }
}
