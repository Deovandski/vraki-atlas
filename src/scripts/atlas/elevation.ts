// The layer "Heights and depths": the relief of the world map in the colours of a school atlas, with the contour lines of a
// topographic map, how high a spot is, a cut through the land, and the brushes that change it. It is a canvas over
// everything that moves and under the names (map.ts). How it looks is src/atlas/relief.ts, and what a brush does is
// src/atlas/brush.ts. It loads when the layer is first shown.
import type { Drag } from '../../components/reusable/pan-zoom.ts';
import { AUTHOR } from '../../atlas/credits.ts';
import { Stroke, type Brush, type Tool } from '../../atlas/brush.ts';
import { spotOf } from '../../atlas/elevation.ts';
import type { Item, Point } from '../../atlas/model.ts';
import { Scenery } from '../../atlas/pixel/scenery.ts';
import {
  contour,
  fields,
  Heights,
  LAND,
  LINES,
  paint,
  ticks,
  WATER,
  waterOn,
  type ElevationFile,
} from '../../atlas/relief.ts';
import type { App } from './app.ts';
import { esc } from './draw.ts';
import { chips, does, quiet, range } from './layer-groups.ts';
import type { MapView } from './map.ts';

export const HEIGHTS = 'elevation/heights';
const KM = 1.5; // one unit of the map
type Box = [number, number, number, number];

/** A painted part of the map: where its corner is, and how many dots there are to a unit. */
interface Sheet {
  canvas: HTMLCanvasElement;
  pen: CanvasRenderingContext2D;
  at: Point;
  scale: number;
}
const TOOLS: Record<Tool, { title: string; words: string }> = {
  raise: { title: 'Raise', words: 'Raise: press or drag on the map.' },
  lower: { title: 'Lower', words: 'Lower: press or drag on the map.' },
  level: { title: 'Set to', words: 'Set to a height: press or drag on the map.' },
  smooth: { title: 'Smooth', words: 'Smooth: drag over what is too rough.' },
  back: { title: 'Back to the default', words: 'Back to the default: drag over what was changed.' },
};
const metresOf = (v: number): string => `${Math.round(v).toLocaleString('en-US')} m`;

export class Elevation {
  readonly h: Heights;
  private app: App;
  private map: MapView;
  private letterAt: (x: number, y: number) => string;
  private canvas = document.createElement('canvas');
  private pen = this.canvas.getContext('2d')!;
  /** The whole map, and up close the part of it that is on the screen. */
  private whole: Sheet;
  private near: Sheet | null = null;
  private lines: { metres: number; kind: (typeof LINES)[number]['kind']; path: Path2D }[] = [];
  private cliffs = new Path2D();
  private usual = new Map<number, number>();
  /** The item that the heights on the screen come from. */
  private shown: Item | undefined;
  private tool: Tool | '' = '';
  private brush = { km: 60, metres: 100, level: 500 };
  private strong = 100;
  private show = { lines: true, numbers: true };
  private cut: Point[] = [];
  private pointer: Point | null = null;
  private frame = 0;
  private later = 0;

  constructor(app: App, map: MapView, file: ElevationFile, scenery: { rows: string[] }) {
    this.app = app;
    this.map = map;
    this.h = new Heights(file);
    const ground = new Scenery(scenery);
    this.letterAt = (x, y) => ground.at([x, y]);
    for (const { x, y, usual } of file.changed) this.usual.set((y / file.step) * this.h.wide + x / file.step, usual);
    this.usualOf = this.usualOf.bind(this);
    for (const { rings } of file.cliffs)
      for (const ring of rings) {
        ring.forEach(([x, y], i) => (i ? this.cliffs.lineTo(x, y) : this.cliffs.moveTo(x, y)));
        this.cliffs.closePath();
      }
    this.whole = sheet([0, 0], 2000, 1000, 0.5);
    this.canvas.className = 'atlas__heights';
    this.canvas.setAttribute('aria-hidden', 'true');
    map.svg.before(this.canvas);
    this.official = Int16Array.from(this.h.ground);
    this.follow();
    this.trace();
    this.paintAll(0);
  }

  // ---- the heights
  private official: Int16Array;
  /** What a spot is without anybody's change. */
  private usualOf(i: number): number {
    return this.usual.get(i) ?? this.official[i];
  }
  /** Takes over what was changed since the last time: a stroke, undo, a file that was opened. */
  private follow(): Box | null {
    const now = this.app.atlas.get(HEIGHTS);
    if (now === this.shown) return null;
    const { h } = this,
      { step } = h.file,
      next = new Map<number, number>();
    for (const [i, v] of this.usual) next.set(i, v);
    for (const [field, v] of Object.entries(now ?? {})) {
      const spot = spotOf(field);
      if (spot) next.set((spot[1] / step) * h.wide + spot[0] / step, Number(v));
    }
    // and those that were changed on the screen, and aren't any more
    for (const field of Object.keys(this.shown ?? {})) {
      const spot = spotOf(field),
        i = spot ? (spot[1] / step) * h.wide + spot[0] / step : -1;
      if (spot && !next.has(i)) next.set(i, this.official[i]);
    }
    this.shown = now;
    let box: Box | null = null;
    for (const [i, v] of next) {
      if (h.ground[i] === v || h.ground[i] === undefined) continue;
      h.ground[i] = v;
      const [x, y] = [(i % h.wide) * step, Math.floor(i / h.wide) * step];
      box = join(box, [x - step, y - step, x + step, y + step]);
    }
    return box;
  }
  /** How high the water stands on a spot, or null where it is dry. */
  private wet = (x: number, y: number): number | null => waterOn(this.h, this.letterAt(x, y), x, y);
  /** How high or deep a spot is, in words. */
  words([x, y]: Point): string {
    if (x < 0 || y < 0 || x > 4000 || y > 2000) return '';
    const high = this.h.at(x, y),
      level = this.wet(x, y);
    if (level === null) return `${metresOf(high)} above the sea`;
    const deep = `${metresOf(Math.max(1, level - high))} deep`;
    return level > 0 ? `water at ${metresOf(level)}, ${deep}` : `sea, ${deep}`;
  }
  /** The height of a town: its own, or that of the ground at its pin. */
  townHeight(id: string): { own: number | null; ground: number } | null {
    const p = this.app.atlas.get(`places/${id}`);
    if (!p || !['city', 'village', 'poi'].includes(String(p.kind))) return null;
    const own = this.app.atlas.get(HEIGHTS)?.[id];
    return {
      own: own === undefined ? null : Number(own),
      ground: this.h.file.places.find((o) => o.id === id)?.height ?? Math.round(this.h.at(Number(p.x), Number(p.y))),
    };
  }
  setTown(id: string, metres: number | null): void {
    const item = { ...this.app.atlas.get(HEIGHTS)! };
    if (metres === null) delete item[id];
    else item[id] = metres;
    this.app.atlas.commit(`The height of ${String(this.app.atlas.get(`places/${id}`)?.name ?? id)}`, {
      [HEIGHTS]: item,
    });
  }
  /** What was changed, as a box of the map to go to. */
  changedBox(): Box | null {
    const now = this.app.atlas.get(HEIGHTS) ?? {},
      was = this.app.atlas.base.get(HEIGHTS) ?? {};
    let box: Box | null = null;
    for (const field of new Set([...Object.keys(now), ...Object.keys(was)])) {
      if (field === 'id' || (now as Item)[field] === (was as Item)[field]) continue;
      const p = this.app.atlas.get(`places/${field}`),
        spot = spotOf(field) ?? (p ? ([Number(p.x), Number(p.y)] as Point) : null);
      if (spot) box = join(box, [spot[0] - 60, spot[1] - 60, spot[0] + 60, spot[1] + 60]);
    }
    return box;
  }

  // ---- painting
  /** Paints the whole map, a strip at a time, so that the page keeps answering. */
  private paintAll(y: number): void {
    const high = 40;
    this.put(this.whole, [0, y, 4000, y + high / this.whole.scale]);
    this.look();
    const next = y + high / this.whole.scale;
    if (next < 2000) setTimeout(() => this.paintAll(next));
  }
  /** Paints a part of a sheet, given in units of the map, and a little more: a slope reaches over its spot. */
  private put(on: Sheet, [x0, y0, x1, y1]: Box): void {
    const { scale, at, canvas } = on,
      more = this.h.file.step / 2 + 1,
      left = Math.max(0, Math.floor((x0 - more - at[0]) * scale)),
      top = Math.max(0, Math.floor((y0 - more - at[1]) * scale)),
      wide = Math.min(canvas.width, Math.ceil((x1 + more - at[0]) * scale)) - left,
      high = Math.min(canvas.height, Math.ceil((y1 + more - at[1]) * scale)) - top;
    if (wide <= 0 || high <= 0) return;
    const dots = paint(this.h, scale, this.wet, [
      Math.round(at[0] * scale) + left,
      Math.round(at[1] * scale) + top,
      wide,
      high,
    ]);
    on.pen.putImageData(new ImageData(dots, wide, high), left, top);
  }
  /** The contour lines, from the heights as they are now. */
  private trace(): void {
    const { land, sea } = fields(this.h);
    this.lines = LINES.map(({ metres, kind }) => {
      const path = new Path2D();
      for (const run of contour(this.h, metres, kind === 'deep' ? sea : land)) {
        if (run.length <= 4) continue;
        run.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
        if (kind === 'deep') continue;
        for (const [a, b] of ticks(run)) {
          path.moveTo(a[0], a[1]);
          path.lineTo(b[0], b[1]);
        }
      }
      return { metres, kind, path };
    });
  }
  private get on(): boolean {
    return this.app.view === 'world' && !this.app.hidden.has('elevation');
  }
  /** With everything else of the map: after a press, a change, another layer. */
  draw(): void {
    const { app } = this;
    this.canvas.hidden = !this.on;
    if (this.tool && (!this.on || app.armed?.kind !== 'brush')) {
      this.tool = '';
      if (app.armed?.kind === 'brush') app.arm(null);
    }
    if (!this.on) return;
    const box = this.follow();
    if (box) {
      this.put(this.whole, box);
      if (this.near) this.put(this.near, box);
      this.trace();
    }
    this.look();
  }
  /** The map moved: again on the next frame, and sharper once it stands still. */
  look(): void {
    if (!this.on) return;
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
    clearTimeout(this.later);
    this.later = window.setTimeout(() => this.sharpen(), 180);
  }
  private sharpen(): void {
    const { x0, y0, x1, y1, k } = this.map.seen();
    if (!this.on || k <= 0.9) {
      this.near = null;
      return;
    }
    const scale = Math.min(6, k / 2),
      at: Point = [Math.max(0, Math.floor(x0 * scale) / scale), Math.max(0, Math.floor(y0 * scale) / scale)],
      wide = Math.ceil((Math.min(4000, x1) - at[0]) * scale),
      high = Math.ceil((Math.min(2000, y1) - at[1]) * scale);
    if (wide <= 0 || high <= 0) return;
    const { near } = this;
    if (near && near.scale === scale && near.at.join() === at.join() && near.canvas.width === wide) return;
    const next = sheet(at, wide, high, scale);
    this.put(next, [at[0], at[1], at[0] + wide / scale, at[1] + high / scale]);
    this.near = next;
    this.render();
  }
  private render(): void {
    const { canvas, pen, map, show } = this,
      { x0, y0, x1, y1, k } = map.seen(),
      { width, height } = map.svg.getBoundingClientRect(),
      dots = Math.min(2, devicePixelRatio || 1);
    if (!width || !height) return;
    if (canvas.width !== Math.round(width * dots) || canvas.height !== Math.round(height * dots)) {
      canvas.width = Math.round(width * dots);
      canvas.height = Math.round(height * dots);
    }
    canvas.style.opacity = String(this.strong / 100);
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.setTransform(k * dots, 0, 0, k * dots, -x0 * k * dots, -y0 * k * dots);
    pen.imageSmoothingEnabled = true;
    for (const s of [this.whole, this.near])
      if (s) pen.drawImage(s.canvas, s.at[0], s.at[1], s.canvas.width / s.scale, s.canvas.height / s.scale);
    if (show.lines) this.drawLines(k);
    pen.strokeStyle = '#4a2a10';
    pen.lineWidth = Math.min(3, 1.4 + k) / k;
    pen.setLineDash([]);
    pen.globalAlpha = 1;
    pen.stroke(this.cliffs);
    if (show.numbers && k * this.h.file.step >= 42) this.drawNumbers([x0, y0, x1, y1], k);
    if (this.cut.length > 1) {
      pen.strokeStyle = '#d3122f';
      pen.lineWidth = 2.5 / k;
      pen.beginPath();
      this.cut.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
      pen.stroke();
    }
    if (this.tool && this.pointer) {
      pen.beginPath();
      pen.arc(this.pointer[0], this.pointer[1], this.brush.km / KM, 0, 7);
      for (const [colour, wide] of [
        ['#fff', 4],
        ['#1a1a1a', 1.6],
      ] as const) {
        pen.strokeStyle = colour;
        pen.lineWidth = wide / k;
        pen.stroke();
      }
    }
  }
  /** Fewer lines from far away, or the mountains would be all brown. */
  private drawLines(k: number): void {
    const { pen } = this;
    for (const { metres, kind, path } of this.lines) {
      if (kind === 'half' && k < 0.9) continue;
      if (kind === 'line' && k < 0.45) continue;
      if (kind === 'line' && k < 1 && metres > 2000) continue;
      const [colour, wide, strong] = {
        index: ['#6d3b14', 1.5, 0.85],
        line: ['#7d4a1e', 0.8, 0.6],
        half: ['#7d4a1e', 0.8, 0.6],
        deep: ['#173a7a', 0.9, 0.5],
      }[kind] as [string, number, number];
      pen.strokeStyle = colour;
      pen.globalAlpha = strong;
      pen.lineWidth = wide / k;
      pen.setLineDash(kind === 'half' ? [6 / k, 5 / k] : []);
      pen.stroke(path);
    }
  }
  /** What the grid really holds: the height on each of its spots. */
  private drawNumbers([x0, y0, x1, y1]: Box, k: number): void {
    const { pen, h } = this,
      { step } = h.file,
      size = Math.min(13, 9 + k / 4) / k;
    pen.font = `600 ${size}px system-ui, sans-serif`;
    pen.textAlign = 'center';
    pen.textBaseline = 'bottom';
    pen.lineJoin = 'round';
    for (let j = Math.max(0, Math.ceil(y0 / step)); j * step <= Math.min(2000, y1); j++)
      for (let i = Math.max(0, Math.ceil(x0 / step)); i * step <= Math.min(4000, x1); i++) {
        const v = h.ground[j * h.wide + i],
          [x, y] = [i * step, j * step];
        pen.fillStyle = v < 0 ? '#0d2a63' : '#3b1f08';
        pen.strokeStyle = 'rgba(255,255,255,.75)';
        pen.lineWidth = 3 / k;
        pen.beginPath();
        pen.arc(x, y, 1.6 / k, 0, 7);
        pen.fill();
        pen.strokeText(String(v), x, y - 2 / k);
        pen.fillText(String(v), x, y - 2 / k);
      }
  }

  // ---- the brushes
  /** Where the pointer is, for the ring of the brush. */
  hover(at: Point | null): void {
    this.pointer = at;
    if (this.tool) this.look();
  }
  private now(): Brush {
    const { km, metres, level } = this.brush,
      tool = this.tool as Tool;
    return { tool, reach: km / KM, metres: tool === 'level' ? level : metres };
  }
  take(tool: string): void {
    const { app } = this;
    if (!tool || tool === this.tool) {
      this.tool = '';
      app.arm(null);
      return;
    }
    this.tool = tool as Tool;
    app.arm({
      kind: 'brush',
      words: TOOLS[this.tool].words,
      put: (at) => this.grab(at).end(at),
      grab: (from) => this.grab(from),
    });
  }
  private grab(from: Point): Drag {
    const { app, h } = this,
      stroke = new Stroke(h, this.now(), from, this.usualOf),
      name = TOOLS[this.tool as Tool].title;
    let box: Box | null = null;
    const go = (to: Point): void => {
      const part = stroke.to(to);
      this.pointer = to;
      if (part) {
        box = join(box, part);
        this.put(this.whole, part);
        if (this.near) this.put(this.near, part);
      }
      this.look();
    };
    // The start of a drag is where it was pressed, and a press without a drag ends in `tap`, which cancels this one first.
    let begun = false;
    return {
      move: (to) => {
        if (!begun) go(from);
        begun = true;
        go(to);
      },
      end: (to) => {
        if (!begun) go(from);
        go(to);
        const item = stroke.done(app.atlas.get(HEIGHTS)!);
        this.shown = item;
        this.trace();
        app.atlas.commit(`${name} the ground at x ${Math.round(from[0])}, y ${Math.round(from[1])}`, {
          [HEIGHTS]: item,
        });
        // When nothing came of it the atlas keeps the item it had.
        this.shown = app.atlas.get(HEIGHTS);
        app.say(`x ${Math.round(from[0])}, y ${Math.round(from[1])} is now ${this.words(from)}.`);
      },
      cancel: () => {
        if (!begun) return;
        stroke.undo();
        if (box) {
          this.put(this.whole, box);
          if (this.near) this.put(this.near, box);
        }
        this.look();
      },
    };
  }

  // ---- the panel
  under(): string {
    const { tool, brush, show } = this,
      number = (name: string, words: string, value: number): string =>
        `<label class="field"><span>${words}</span><input name="${name}" id="f-${name}" value="${value}" inputmode="numeric" autocomplete="off"></label>`;
    return [
      legend(),
      chips(
        'heights-show',
        [
          ['lines', 'Contour lines'],
          ['numbers', 'Numbers up close'],
        ],
        new Set(Object.keys(show).filter((k) => show[k as 'lines'])),
        'checkbox',
      ),
      range('heights-strong', 'How much of it covers the map', 100, this.strong, `${this.strong}%`),
      '<h3>Change the heights</h3>',
      `<span class="chips">${(Object.keys(TOOLS) as Tool[]).map((id) => `<button type="button" class="chip" data-do="heights-tool" value="${id}" id="do-heights-${id}" aria-pressed="${tool === id}">${TOOLS[id].title}</button>`).join('')}</span>`,
      range('heights-km', 'Width of the brush', 400, brush.km, this.wideWords()),
      tool === 'level'
        ? number('heights-level', 'Set to, in metres (below 0 for the sea floor)', brush.level)
        : tool === 'raise' || tool === 'lower' || !tool
          ? number('heights-metres', 'Metres for each stroke', brush.metres)
          : '',
      quiet(
        'A brush stays on what it began on: land, a lake, the sea, or one side of the cliff. Two fingers or the wheel still move the map, and Undo takes a stroke back.',
      ),
      '<h3>Cut through the land</h3>',
      does('heights-cut', [['', this.cut.length ? 'Draw another line' : 'Draw a line']]),
      this.cut.length ? profile(this.h, this.wet, this.cut) + does('heights-uncut', [['', 'Take the line away']]) : '',
      quiet(
        `One height every 15 km. They are proposals worked out from the map and the World Lore, and whatever ${esc(AUTHOR)} changes here wins. <a href="${this.app.base}/tech-specs/elevation/">How it works</a>`,
      ),
    ].join('');
  }
  private wideWords(): string {
    return `${Math.round(this.brush.km * 2)} km`;
  }
  /** A slider of this layer was moved. */
  slide({ name, value }: HTMLInputElement): void {
    if (name === 'heights-strong') {
      this.strong = Number(value);
      document.querySelector('#o-heights-strong')!.textContent = `${value}%`;
    } else if (name === 'heights-km') {
      this.brush.km = Math.max(8, Number(value));
      document.querySelector('#o-heights-km')!.textContent = this.wideWords();
      this.pointer = this.map.middle();
    }
    this.look();
  }
  /** Something else of this layer was ticked or typed. False when it was something of another layer. */
  choose({ name, value, checked }: HTMLInputElement): boolean {
    if (!name.startsWith('heights-')) return false;
    const no = Number(value.replace(/[, ]/g, '').replace('−', '-'));
    if (name === 'heights-show') this.show[value as 'lines'] = checked;
    else if (name === 'heights-metres') {
      if (no > 0 && no <= 9000) this.brush.metres = Math.round(no);
      else this.app.say('That is a number of metres, from 1 to 9,000.');
    } else if (name === 'heights-level') {
      if (Number.isFinite(no) && value.trim() !== '' && Math.abs(no) <= 12000) this.brush.level = Math.round(no);
      else this.app.say('That is a number of metres, from -12,000 to 12,000.');
    }
    return true;
  }
  actions(): Record<string, (value: string) => void> {
    const { app } = this;
    return {
      'heights-tool': (tool) => this.take(tool),
      'heights-cut': () =>
        app.arm({
          kind: 'shape',
          closed: false,
          words: 'Press where the cut begins, and where it ends. Then Finish.',
          points: [],
          finish: (points) => {
            if (points.length > 1) this.cut = points.slice();
            app.arm(null);
            document.querySelector('#atlas')?.classList.add('is-open');
          },
        }),
      'heights-uncut': () => {
        this.cut = [];
        app.redraw();
      },
    };
  }
}

const join = (a: Box | null, b: Box): Box =>
  a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b;
function sheet(at: Point, wide: number, high: number, scale: number): Sheet {
  const canvas = document.createElement('canvas');
  canvas.width = wide;
  canvas.height = high;
  return { canvas, pen: canvas.getContext('2d')!, at, scale };
}

/** What the colours mean: the sea from its deepest, and the land up to the highest top, each step as wide as the next. */
function legend(): string {
  const all = [...WATER.map(([m, ...c]) => [-m, c] as const).reverse(), ...LAND.map(([m, ...c]) => [m, c] as const)],
    at = (i: number): string => `${((i / (all.length - 1)) * 100).toFixed(1)}%`,
    bar = all.map(([, c], i) => `rgb(${c.join()}) ${at(i)}`).join(','),
    shown = [-5500, 0, 700, 2500, 9000];
  return `<div class="heights-key" role="img" aria-label="Colours: dark blue is the deep sea, green is low land, brown is high land, and white is above 7,000 metres."><i style="background:linear-gradient(90deg,${bar})"></i>${shown
    .map(
      (m) =>
        `<span style="left:${at(m === 0 ? WATER.length - 0.5 : all.findIndex(([v]) => v === m))}">${m.toLocaleString('en-US')}</span>`,
    )
    .join('')}</div>`;
}

/** The ground along a line, as a chart: how high, how deep, and how long the way is. */
function profile(h: Heights, wet: (x: number, y: number) => number | null, line: Point[]): string {
  const legs = line.slice(1).map((b, i) => Math.sqrt((b[0] - line[i][0]) ** 2 + (b[1] - line[i][1]) ** 2)),
    all = legs.reduce((a, b) => a + b, 0),
    N = 240,
    ground: number[] = [],
    water: (number | null)[] = [];
  for (let n = 0; n <= N; n++) {
    let d = (all * n) / N,
      i = 0;
    while (i < legs.length - 1 && d > legs[i]) d -= legs[i++];
    const f = legs[i] ? Math.min(1, d / legs[i]) : 0,
      [a, b] = [line[i], line[i + 1]],
      within = (v: number, most: number) => Math.max(0, Math.min(most - 0.01, v)),
      x = within(a[0] + (b[0] - a[0]) * f, 4000),
      y = within(a[1] + (b[1] - a[1]) * f, 2000);
    ground.push(h.at(x, y));
    water.push(wet(x, y));
  }
  const top = Math.max(...ground, ...water.map((w) => w ?? -Infinity)),
    low = Math.min(...ground),
    tall = Math.max(40, top - low),
    X = (n: number): string => ((n / N) * 300).toFixed(1),
    Y = (m: number): string => (112 - ((m - low) / tall) * 100).toFixed(1),
    path = ground.map((m, n) => `${X(n)} ${Y(m)}`).join('L');
  let pools = '';
  for (let n = 0; n <= N; n++) {
    const w = water[n];
    if (w === null) continue;
    let e = n;
    while (e < N && water[e + 1] === w) e++;
    if (e > n)
      pools += `<path class="water" d="M${X(n)} ${Y(w)}H${X(e)}L${ground
        .slice(n, e + 1)
        .map((m, j) => `${X(n + j)} ${Y(Math.min(m, w))}`)
        .reverse()
        .join('L')}Z"/>`;
    n = e;
  }
  return `<figure class="heights-cut"><svg viewBox="0 0 300 120" preserveAspectRatio="none" role="img" aria-label="The ground along the line, from ${metresOf(low)} to ${metresOf(top)}">${pools}<path class="land" d="M0 120L${path}L300 120Z"/></svg><figcaption>${Math.round(all * KM).toLocaleString('en-US')} km long. Highest ${metresOf(top)}, lowest ${metresOf(low)}. Heights are drawn much steeper than they are.</figcaption></figure>`;
}
