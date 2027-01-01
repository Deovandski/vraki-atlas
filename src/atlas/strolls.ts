// Who moves about in a town: people in its streets, traders who come in by a road or by boat and leave again, and the
// Wingas of its embassy. They go by the ground of the city view (`walk` in views/README.md), so they keep to the streets
// and off the roofs. This is only to make a town look alive: who is in it belongs to each game. No screen code.
import rules from '../../life/life.json' with { type: 'json' };
import type { Layout, Point } from './model.ts';
import type { ViewData } from './pixel/view.ts';
import { dice } from './pixel/canvas.ts';
import { PACE } from './pace.ts';

/** What strollers need of a city view, in its own pixels (640 x 400). */
export interface Ground {
  walk: string[];
  exits: { kind: string; at: Point }[];
  embassy?: Point;
  /** Where light comes from at night. */
  lamps?: Point[];
  /** Streets that are busier than the rest, as lines, and how many times as many people are on them. */
  busier?: { lines: Point[][]; times: number };
}
/** The day in a town: the moment, when the sun comes up and goes down there (in days past midnight), and how dark it is, 0 to 1. */
export interface Hour {
  day: number;
  sun: [number, number];
  dark: number;
}
export function groundOf(
  view: Pick<ViewData, 'id' | 'frame' | 'walk' | 'exits' | 'doors' | 'lamps'>,
  layout?: Layout,
): Ground {
  const busy = rules.town.busier.find((b) => b.place === view.id),
    { from, scale } = view.frame,
    lines = ((layout?.ways ?? []) as { id: string; points: Point[] }[])
      .filter((w) => busy?.ways.includes(w.id))
      .map((w) => w.points.map(([x, y]): Point => [(x - from[0]) * scale, (y - from[1]) * scale]));
  const door = view.doors?.find((d) => d.to === 'embassy' || d.to === 'forway-palace');
  return {
    walk: view.walk,
    exits: view.exits.map(({ kind, at }) => ({ kind, at })),
    ...(door && { embassy: door.at }),
    lamps: view.lamps,
    ...(busy && lines.length && { busier: { lines, times: busy.times } }),
  };
}

export type Look = 'people' | 'wagon' | 'boat' | 'winga' | 'guard';
/** Somebody at a moment. `high` is how far above the ground, `who` which of the people it is. */
export interface Stroller {
  look: Look;
  who: number;
  at: Point;
  left: boolean;
  moves: boolean;
  high: number;
  there: number;
}

const CELL = 4,
  W = 160,
  H = 100;
/** What a step costs on each kind of ground, on foot and by boat. Nothing else can be crossed. */
const FOOT: Record<string, number> = { s: 1, p: 1, f: 2.5, o: 4 },
  KEEL: Record<string, number> = { w: 1 };
const middle = (c: number): Point => [(c % W) * CELL + CELL / 2, Math.floor(c / W) * CELL + CELL / 2];

/** One who walks from spot to spot. A way out of town is taken by a trader who will not be back. */
interface Walker {
  look: Look;
  who: number;
  pace: number;
  off: Point;
  roll: () => number;
  path: Point[];
  far: number[];
  start: number;
  end: number;
  cell: number;
  stage: number;
  stop: Point;
  left: boolean;
  /** The streets they keep to, when that isn't all of them. */
  only?: number[];
}

export class Town {
  private cells: string;
  private streets: number[] = [];
  private walkers: Walker[] = [];
  private gates: { cell: number; boat: boolean }[] = [];
  private ground: Ground;
  private roll: () => number;
  constructor(id: string, ground: Ground, people: number) {
    this.ground = ground;
    this.roll = dice(`town ${id}`);
    this.cells = ground.walk
      .map((row) => row.replace(/(\d+)(\D)/g, (_, n: string, c: string) => c.repeat(Number(n))))
      .join('');
    for (let i = 0; i < this.cells.length; i++) if (this.cells[i] === 's') this.streets.push(i);
    if (!this.streets.length)
      for (let i = 0; i < this.cells.length; i++)
        if (this.cells[i] === 'f' || this.cells[i] === 'p') this.streets.push(i);
    if (!this.streets.length) return;
    const [least, most] = rules.town.walkers,
      count = Math.round(Math.min(most, Math.max(least, people / rules.town.a_walker_per)));
    for (let i = 0; i < count; i++)
      this.walkers.push(this.somebody('people', dice(`${id} ${i}`), this.street(this.roll)));
    // On a busier street there are more, who stay on it.
    const main = this.busier(),
      more = ground.busier ? ground.busier.times - 1 : 0;
    for (let i = Math.round((count * more * main.length) / this.streets.length); i > 0; i--) {
      const roll = dice(`${id} busier ${i}`);
      this.walkers.push({ ...this.somebody('people', roll, this.street(roll, main)), only: main });
    }
    for (const { kind, at } of ground.exits) {
      const boat = kind === 'boat',
        cell = this.near(at, boat ? KEEL : FOOT);
      if (cell !== null) this.gates.push({ cell, boat });
    }
    // A trader on every other way in, and never more than four. Where the main roads are busier, on every one.
    this.gates.slice(0, 8).forEach((gate, i) => {
      if (i % 2 === 0 || more > 0)
        this.walkers.push(this.somebody(gate.boat ? 'boat' : 'wagon', dice(`${id} trader ${i}`), gate.cell));
    });
  }
  private somebody(look: Look, roll: () => number, cell: number): Walker {
    const people = look === 'people',
      at = middle(cell);
    return {
      look,
      who: Math.floor(roll() * 6),
      pace: rules.town.speed * (people ? 0.7 + roll() * 0.6 : 1.15),
      off: people ? [roll() * 3 - 1.5, roll() * 3 - 1.5] : [0, 0],
      roll,
      path: [at],
      far: [0],
      start: 0,
      end: people ? roll() * 6 : roll() * 25,
      cell,
      stage: 0,
      stop: at,
      left: roll() < 0.5,
    };
  }
  private street(roll: () => number, among = this.streets): number {
    return among[Math.floor(roll() * among.length)];
  }
  /** The squares of street that lie on a busier one, or beside it. */
  private busier(): number[] {
    const on = new Set<number>();
    for (const line of this.ground.busier?.lines ?? [])
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]],
          steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / CELL);
        for (let n = 0; n <= steps; n++) {
          const x = Math.floor((a[0] + ((b[0] - a[0]) * n) / steps) / CELL),
            y = Math.floor((a[1] + ((b[1] - a[1]) * n) / steps) / CELL);
          for (let j = -1; j <= 1; j++)
            for (let k = -1; k <= 1; k++)
              if (x + k >= 0 && x + k < W && this.cells[(y + j) * W + x + k] === 's') on.add((y + j) * W + x + k);
        }
      }
    return [...on].sort((a, b) => a - b);
  }
  /** The nearest ground that can be crossed, within a few steps. */
  private near([x, y]: Point, ground: Record<string, number>): number | null {
    let best: number | null = null,
      least = 8 * 8;
    const cx = Math.floor(x / CELL),
      cy = Math.floor(y / CELL);
    for (let j = Math.max(0, cy - 8); j <= Math.min(H - 1, cy + 8); j++)
      for (let i = Math.max(0, cx - 8); i <= Math.min(W - 1, cx + 8); i++) {
        const d = (i - cx) ** 2 + (j - cy) ** 2;
        if (d < least && this.cells[j * W + i] in ground) {
          least = d;
          best = j * W + i;
        }
      }
    return best;
  }
  /** The cheapest way over the ground, or nothing. `to` says where it may end. */
  private way(from: number, to: (cell: number) => boolean, ground: Record<string, number>): number[] | null {
    const cost = new Float32Array(W * H).fill(Infinity),
      came = new Int32Array(W * H).fill(-1),
      rows: number[][] = [[from]],
      done = new Uint8Array(W * H);
    cost[from] = 0;
    for (let r = 0; r < rows.length; r++)
      for (const at of rows[r] ?? []) {
        // sorted by cost, two rows a unit
        if (done[at]) continue;
        done[at] = 1;
        if (to(at)) {
          const out = [at];
          while (came[out[0]] >= 0) out.unshift(came[out[0]]);
          return out;
        }
        const x = at % W,
          y = Math.floor(at / W);
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const nx = x + i,
              ny = y + j,
              n = ny * W + nx,
              step = ground[this.cells[n]];
            if (
              (!i && !j) ||
              nx < 0 ||
              ny < 0 ||
              nx >= W ||
              ny >= H ||
              !step ||
              (i && j && (!ground[this.cells[y * W + nx]] || !ground[this.cells[ny * W + x]]))
            )
              continue;
            const c = cost[at] + step * (i && j ? 1.414 : 1);
            if (c < cost[n]) {
              cost[n] = c;
              came[n] = at;
              (rows[Math.max(r, Math.floor(c * 2))] ??= []).push(n);
            }
          }
      }
    return null;
  }
  /** Where somebody goes next. False when there was no way, and they wait a little. */
  private next(w: Walker, now: number, dark: number): void {
    const people = w.look === 'people',
      boat = w.look === 'boat',
      ground = boat ? KEEL : FOOT;
    let cells: number[] | null,
      wait = people ? 1 + w.roll() * 7 : 8 + w.roll() * 10;
    // No trader sets out in the dark: they stay where they are until the morning.
    if (!people && dark > 0.4) {
      Object.assign(w, { start: now, end: now + 1 + w.roll() * 4, path: [w.stop], far: [0] });
      return;
    }
    if (people) {
      // Somewhere not too far, so nobody crosses the whole town each time.
      let goal = this.street(w.roll, w.only);
      for (let i = 0; i < 12; i++) {
        const c = this.street(w.roll, w.only),
          d = (p: number) => Math.hypot((p % W) - (w.cell % W), Math.floor(p / W) - Math.floor(w.cell / W));
        if ((d(c) < d(goal) && d(c) > 6) || d(goal) < 6) goal = c;
      }
      cells = this.way(w.cell, (c) => c === goal, ground);
    } else if (w.stage === 0) {
      // in: a boat to the nearest pier or the shore, a wagon to a street in the middle
      const goal = boat ? -1 : this.streets.reduce((a, b) => (this.central(b, w.who) < this.central(a, w.who) ? b : a));
      cells = this.way(w.cell, boat ? (c) => this.moored(c) : (c) => c === goal, ground);
      if (cells) w.stage = 1;
    } else {
      // and out again, by any way there is
      const gates = this.gates.filter((g) => g.boat === boat),
        gate = gates[Math.floor(w.roll() * gates.length)].cell;
      cells = this.way(w.cell, (c) => c === gate, ground);
      w.stage = 0;
      wait = 6 + w.roll() * 20; // the next one takes a while
    }
    if (!cells || cells.length < 2) {
      w.start = now;
      w.end = now + 3 + w.roll() * 5;
      w.path = [w.stop];
      w.far = [0];
      return;
    }
    const path = cells.map((c, i): Point => {
        const [x, y] = middle(c);
        return i ? [x + w.off[0], y + w.off[1]] : w.stop;
      }),
      far = [0];
    for (let i = 1; i < path.length; i++)
      far.push(far[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    Object.assign(w, {
      path,
      far,
      start: now,
      end: now + far[far.length - 1] / w.pace + wait,
      cell: cells[cells.length - 1],
      stop: path[path.length - 1],
    });
  }
  private central(c: number, who: number): number {
    return Math.abs((c % W) - W / 2 - (who - 2.5) * 8) + Math.abs(Math.floor(c / W) - H / 2);
  }
  /** Water with a pier or the town beside it. */
  private moored(c: number): boolean {
    return [c - 1, c + 1, c - W, c + W].some((n) => 'ps'.includes(this.cells[n] ?? 'x'));
  }

  /** Everybody at `now`, in the seconds of beat() (pace.ts), which is a day in PACE of them at the usual speed. The way to go
   *  is looked up for one of them at a time, whoever has waited longest, so no frame waits long. */
  at(now: number, hour: Hour = { day: now / PACE, sun: [0.25, 0.75], dark: 0 }): Stroller[] {
    const out: Stroller[] = [],
      idle = this.walkers.reduce<Walker | null>((a, w) => (now >= w.end && w.end < (a?.end ?? Infinity) ? w : a), null);
    if (idle) this.next(idle, now, hour.dark);
    // As it gets dark they go home one after the other, and only a few stay out.
    const people = this.walkers.filter((w) => w.look === 'people').length,
      awake = people * (1 - rules.town.home_at_night * hour.dark);
    for (const [n, w] of this.walkers.entries()) {
      const gone = (now - w.start) * w.pace,
        whole = w.far[w.far.length - 1],
        moves = gone < whole;
      let i = 1;
      while (i < w.far.length - 1 && w.far[i] < gone) i++;
      const a = w.path[Math.min(i, w.path.length) - 1],
        b = w.path[i] ?? a,
        t = moves ? (gone - w.far[i - 1]) / (w.far[i] - w.far[i - 1] || 1) : 1;
      if (Math.abs(b[0] - a[0]) > 0.5) w.left = b[0] < a[0];
      // A trader who has left town is out of sight until the next one comes.
      const left = Math.min(1, gone / 14),
        stays =
          w.look === 'people'
            ? Math.min(1, Math.max(0, awake - n))
            : w.stage === 1
              ? left
              : Math.min(1, Math.max(0, (whole - gone) / 14));
      if (stays > 0)
        out.push({
          look: w.look,
          who: w.who,
          at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
          left: w.left,
          moves,
          high: 0,
          there: w.far.length > 1 || w.look === 'people' ? stays : w.stage,
        });
    }
    return out.sort((a, b) => a.at[1] - b.at[1]).concat(this.wingas(now, hour));
  }
  /** The Wingas of the embassy: they leave and land at Sunnulow. Now and then one lands with letters for elsewhere, by day
   *  or by night, and a fresh one flies on with them. */
  private wingas(now: number, { day }: Hour): Stroller[] {
    const home = this.ground.embassy,
      { winga_takes: takes, wingas } = rules.town,
      [early, late] = rules.winga.leaves,
      out: Stroller[] = [];
    if (!home) return out;
    for (const d of [Math.floor(day) - 1, Math.floor(day)]) {
      const roll = dice(`mail ${d}`),
        flights: { start: number; comes: boolean }[] = [];
      for (const comes of [true, false])
        for (let n = Math.floor(wingas[0] + roll() * (wingas[1] - wingas[0] + 1)); n > 0; n--)
          flights.push({ start: d + early + roll() * (late - early) - (comes ? takes : 0), comes });
      if (roll() < 0.5) {
        const start = d + roll();
        flights.push({ start, comes: true }, { start: start + takes + rules.winga.swap, comes: false });
      }
      for (const { start, comes } of flights) {
        const t = (day - start) / takes,
          angle = roll() * 2 * Math.PI;
        if (t < 0 || t > 1) continue;
        const u = comes ? 1 - t : t,
          far = 420 * u * u,
          away = Math.cos(angle) < 0;
        out.push({
          look: 'winga',
          who: 0,
          at: [home[0] + Math.cos(angle) * far, home[1] + Math.sin(angle) * far * 0.7],
          left: comes ? !away : away,
          moves: true,
          high: 60 * Math.min(1, u * 2.2),
          there: Math.min(1, (1 - u) * 4, u * 14),
        });
      }
    }
    const turn = now * 0.45;
    out.push({
      look: 'guard',
      who: 0,
      at: [home[0] + Math.cos(turn) * 46, home[1] + Math.sin(turn) * 24],
      left: Math.sin(turn) > 0,
      moves: true,
      high: 48,
      there: 1,
    });
    return out;
  }
}
