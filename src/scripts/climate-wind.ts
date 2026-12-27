// The wind on the Climate page: a wind rose (how often it blows from each side, and how hard) and the map of the usual winds, drawn the
// way maps of the jet stream are, with coloured bands of speed and white lines that follow the air. The numbers are src/atlas/climate.ts's.
import { ROSE, fromWhere, type WindMap, type Winds } from '../atlas/climate';
import { el, svg, type Told } from './climate-charts';

const SIDES = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
  WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const eighth = (degrees: number): number => Math.round(degrees / 45) % 8;
/** Where a wind comes from: "SE", and "the south-east". */
export const side = (w: { east: number; south: number }): string => SIDES[eighth(fromWhere(w.east, w.south))];
export const sideWords = (w: { east: number; south: number }): string =>
  `the ${WORDS[eighth(fromWhere(w.east, w.south))]}`;
const all = (v: number[]): number => v.reduce((a, b) => a + b, 0);

/** Out of 100 hours, how many the wind blows from each of the eight sides. */
export const eight = (w: Winds): { words: string; share: number }[] =>
  WORDS.map((words, i) => ({
    words,
    share: [-1, 0, 1].reduce((n, k) => n + all(w.rose[(i * 3 + k + ROSE) % ROSE]), 0) / 10,
  }));
/** The longest bar of some roses, so that they can share one scale. */
export const longest = (w: Winds[]): number => Math.max(...w.flatMap((q) => q.rose.map(all)));

export const tipAt = (tip: HTMLElement, box: HTMLElement, x: number, y: number, title: string, lines: Told[]): void => {
  tip.replaceChildren(
    el('p', '', title),
    ...lines.map(([mark, value, what]) => el('p', '', el('i', mark), el('b', '', value), ` ${what}`)),
  );
  tip.hidden = false;
  const w = tip.offsetWidth,
    h = tip.offsetHeight;
  tip.style.left = `${Math.max(0, Math.min(box.clientWidth - w, x > box.clientWidth / 2 ? x - w - 14 : x + 14))}px`;
  tip.style.top = `${Math.max(0, Math.min(box.clientHeight - h, y - h / 2))}px`;
};

/** `bands` are the words of the four speeds, `most` is the length of the longest bar there is room for. */
export function rose(host: HTMLElement, w: Winds, title: string, says: string, bands: string[], most: number): void {
  const R = 100,
    ring = most > 200 ? 100 : most > 80 ? 50 : 20,
    long = (n: number) => (n / most) * (R - 4);
  const at = (r: number, turn: number) => `${(r * Math.sin(turn)).toFixed(2)} ${(-r * Math.cos(turn)).toFixed(2)}`;
  const half = Math.PI / ROSE - 0.012,
    wedge = (from: number, to: number, turn: number) =>
      `M${at(from, turn - half)}L${at(to, turn - half)}A${to} ${to} 0 0 1 ${at(to, turn + half)}L${at(from, turn + half)}A${from} ${from} 0 0 0 ${at(from, turn - half)}Z`;
  const picture = svg('svg', { viewBox: '-122 -122 244 244', role: 'img', 'aria-label': `${title}. ${says}` });
  for (let i = 0; i < 4; i++)
    picture.append(
      svg('line', {
        class: 'grid',
        x1: -R * Math.sin((i * Math.PI) / 4),
        y1: R * Math.cos((i * Math.PI) / 4),
        x2: R * Math.sin((i * Math.PI) / 4),
        y2: -R * Math.cos((i * Math.PI) / 4),
      }),
    );
  for (let n = ring; long(n) < R; n += ring) picture.append(svg('circle', { class: 'grid', r: long(n) }));
  picture.append(svg('circle', { class: 'wr-edge', r: R }));
  const bars = w.rose.map((v, d) => {
    const turn = (d / ROSE) * 2 * Math.PI,
      g = svg('g');
    let from = 0;
    v.forEach((n, b) => {
      if (n > 0) g.append(svg('path', { class: `w-${b}`, d: wedge(long(from), long(from + n), turn) }));
      from += n;
    });
    return g;
  });
  picture.append(
    ...bars,
    ...SIDES.map((name, i) => {
      const [x, y] = at(R + 12, (i * Math.PI) / 4).split(' ');
      return svg('text', { x, y, dy: '.35em', 'text-anchor': 'middle' }, name);
    }),
  );
  for (let n = ring; long(n) < R - 8; n += ring)
    picture.append(svg('text', { class: 'wr-ring', x: 3, y: -long(n) - 2 }, `${n / 10}%`));
  const tip = el('div', 'cl-tip'),
    box = el('div', 'wr-box');
  tip.hidden = true;
  tip.setAttribute('role', 'status');
  box.append(picture, tip);
  let now = -1;
  const show = (d: number) => {
    now = d;
    bars.forEach((g, i) => g.classList.toggle('is-off', d >= 0 && i !== d));
    if (d < 0) {
      tip.hidden = true;
      return;
    }
    const turn = (d / ROSE) * 2 * Math.PI,
      per = (n: number) => (n >= 10 ? (n / 10).toFixed(0) : n > 0 && n < 1 ? 'under 0.1' : (n / 10).toFixed(1));
    tipAt(
      tip,
      box,
      (box.clientWidth / 2) * (1 + 0.5 * Math.sin(turn)),
      (box.clientHeight / 2) * (1 - 0.5 * Math.cos(turn)),
      `From ${Math.round((d * 360) / ROSE)}º, near ${SIDES[eighth((d * 360) / ROSE)]}: ${per(all(w.rose[d]))}%`,
      bands.map((words, b): Told => [`w-${b}`, `${per(w.rose[d][b])}%`, words]).reverse(),
    );
  };
  box.tabIndex = 0;
  box.onpointermove = box.onpointerdown = (e) => {
    const r = picture.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2;
    show(Math.hypot(x, y) > r.width / 2 ? -1 : Math.round((fromWhere(-x, -y) / 360) * ROSE) % ROSE);
  };
  box.onpointerleave = box.onblur = () => show(-1);
  box.onkeydown = (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by) {
      e.preventDefault();
      show(((now < 0 ? (by > 0 ? -1 : 0) : now) + by + ROSE) % ROSE);
    } else if (e.key === 'Escape') show(-1);
  };
  host.replaceChildren(el('h3', '', title), box, el('p', '', says));
}

// ---- the map
export const LEVELS = [12, 16, 20, 24, 28, 32];
const COLOURS = ['#0d5c63', '#1f8a93', '#46b8a8', '#8fd07a', '#f2e05a', '#f29b38', '#d93a26'];
const WIDE = 4000,
  HIGH = 2000;
type Field = { speed: number[]; east: number[]; south: number[] };

/** The grid's value anywhere, eased between its points (a cubic B-spline, so that the bands have no corners). */
function reader(map: WindMap): (v: number[], x: number, y: number) => number {
  const { step, across, down } = map;
  const weights = (f: number): number[] => {
    const g = 1 - f;
    return [(g * g * g) / 6, (3 * f * f * f - 6 * f * f + 4) / 6, (3 * g * g * g - 6 * g * g + 4) / 6, (f * f * f) / 6];
  };
  return (v, x, y) => {
    const i = Math.floor(x / step),
      j = Math.floor(y / step),
      a = weights(x / step - i),
      b = weights(y / step - j);
    let sum = 0;
    for (let q = 0; q < 4; q++)
      for (let p = 0; p < 4; p++)
        sum +=
          a[p] *
          b[q] *
          v[Math.max(0, Math.min(down - 1, j + q - 1)) * across + Math.max(0, Math.min(across - 1, i + p - 1))];
    return sum;
  };
}

/** Lines that follow the wind and keep apart from each other. */
function streams(way: (x: number, y: number) => [number, number], apart: number): [number, number][][] {
  const cell = apart / 2,
    cols = Math.ceil(WIDE / cell),
    taken = new Map<number, [number, number][]>();
  const key = (x: number, y: number) => Math.floor(y / cell) * (cols + 2) + Math.floor(x / cell);
  const near = (x: number, y: number, gap: number): boolean => {
    for (let q = -2; q <= 2; q++)
      for (let p = -2; p <= 2; p++)
        for (const [a, b] of taken.get(key(x + p * cell, y + q * cell)) ?? [])
          if (Math.hypot(a - x, b - y) < gap) return true;
    return false;
  };
  const walk = (x: number, y: number, by: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let n = 0; n < 500; n++) {
      const [e, s] = way(x, y),
        size = Math.hypot(e, s) || 1;
      x += (e / size) * by;
      y += (s / size) * by;
      if (x < 0 || y < 0 || x > WIDE || y > HIGH || near(x, y, apart * 0.55)) break;
      out.push([x, y]);
    }
    return out;
  };
  const lines: [number, number][][] = [];
  for (let y = apart / 2; y < HIGH; y += apart / 2)
    for (let x = WIDE - apart / 2; x > 0; x -= apart / 2) {
      if (near(x, y, apart)) continue;
      const one = [...walk(x, y, -20).reverse(), [x, y] as [number, number], ...walk(x, y, 20)];
      if (one.length < 14) continue;
      for (const p of one) {
        const k = key(p[0], p[1]);
        if (!taken.has(k)) taken.set(k, []);
        taken.get(k)!.push(p);
      }
      lines.push(one);
    }
  return lines;
}

export interface Town {
  name: string;
  x: number;
  y: number;
}
/** Draws one season's winds over the picture in `host` (it holds the map's picture, a canvas and an svg). `speed` puts a speed in words. */
export function winds(
  host: HTMLElement,
  map: WindMap,
  field: Field,
  says: string,
  towns: Town[],
  speed: (kmh: number) => string,
): void {
  const canvas = host.querySelector('canvas')!,
    over = host.querySelector('svg')!,
    tip = host.querySelector<HTMLElement>('.cl-tip')!,
    read = reader(map);
  const ctx = canvas.getContext('2d')!,
    picture = ctx.createImageData(canvas.width, canvas.height),
    rgb = COLOURS.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const scale = WIDE / canvas.width;
  for (let j = 0, o = 0; j < canvas.height; j++)
    for (let i = 0; i < canvas.width; i++, o += 4) {
      const v = read(field.speed, (i + 0.5) * scale, (j + 0.5) * scale),
        [r, g, b] = rgb[LEVELS.filter((n) => v >= n).length];
      picture.data[o] = r;
      picture.data[o + 1] = g;
      picture.data[o + 2] = b;
      picture.data[o + 3] = 255;
    }
  ctx.putImageData(picture, 0, 0);
  const way = (x: number, y: number): [number, number] => [read(field.east, x, y), read(field.south, x, y)];
  // Fewer lines and bigger words where the map is small.
  const small = host.clientWidth < 640,
    size = small ? 2.1 : 1;
  const lines = svg('g', { class: 'wm-lines' }),
    heads = svg('g', { class: 'wm-heads' });
  for (const l of streams(way, small ? 240 : 150)) {
    lines.append(svg('path', { d: l.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(0)} ${y.toFixed(0)}`).join('') }));
    for (let i = Math.min(12, l.length >> 1); i < l.length - 2; i += small ? 34 : 24) {
      const [a, b] = l[i - 1],
        [c, d] = l[i + 1];
      heads.append(
        svg('path', {
          d: 'M22 0L-14 -13L-6 0L-14 13Z',
          transform: `translate(${l[i][0].toFixed(0)} ${l[i][1].toFixed(0)}) rotate(${((Math.atan2(d - b, c - a) * 180) / Math.PI).toFixed(0)}) scale(${size})`,
        }),
      );
    }
  }
  over.replaceChildren(
    lines,
    heads,
    ...towns.map((t) =>
      svg(
        'g',
        { class: 'wm-town', transform: `translate(${t.x} ${t.y}) scale(${size})` },
        svg('circle', { r: 11 }),
        svg('text', { x: t.x > 3500 ? -20 : 20, dy: '.35em', 'text-anchor': t.x > 3500 ? 'end' : 'start' }, t.name),
      ),
    ),
  );
  host.setAttribute('aria-label', says);
  let spot: [number, number] | null = null;
  const show = (at: [number, number] | null) => {
    spot = at;
    if (!at) {
      tip.hidden = true;
      return;
    }
    const [e, s] = way(...at),
      by = host.clientWidth / WIDE;
    tipAt(tip, host, at[0] * by, at[1] * by, speed(read(field.speed, ...at)), [
      ['', `from ${sideWords({ east: e, south: s })}`, 'on average'],
    ]);
  };
  host.onpointermove = host.onpointerdown = (e) => {
    const r = host.getBoundingClientRect();
    show([
      Math.max(0, Math.min(WIDE, ((e.clientX - r.left) / r.width) * WIDE)),
      Math.max(0, Math.min(HIGH, ((e.clientY - r.top) / r.height) * HIGH)),
    ]);
  };
  host.onpointerleave = host.onblur = () => show(null);
  host.onkeydown = (e) => {
    const by = { ArrowLeft: [-100, 0], ArrowRight: [100, 0], ArrowUp: [0, -100], ArrowDown: [0, 100] }[e.key];
    if (by) {
      e.preventDefault();
      const [x, y] = spot ?? [WIDE / 2, HIGH / 2];
      show([Math.max(0, Math.min(WIDE, x + by[0])), Math.max(0, Math.min(HIGH, y + by[1]))]);
    } else if (e.key === 'Escape') show(null);
  };
}
/** The key under the map: each colour, and the speeds where one ends and the next begins. */
export const windKey = (host: HTMLElement, value: (kmh: number) => string, unit: string): void =>
  host.replaceChildren(
    el('p', '', `Average speed, ${unit}`),
    el(
      'ol',
      '',
      ...COLOURS.map((c, i) => {
        const swatch = el('i');
        swatch.style.background = `color-mix(in srgb, ${c} 72%, #b4b8b8)`; // as it looks over the grey map
        return el(
          'li',
          '',
          swatch,
          i === 0
            ? `under ${value(LEVELS[0])}`
            : i === LEVELS.length
              ? `${value(LEVELS[i - 1])} or more`
              : `${value(LEVELS[i - 1])} to ${value(LEVELS[i])}`,
        );
      }),
    ),
  );
