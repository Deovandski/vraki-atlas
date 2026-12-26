// The graphs of the Climate page, drawn as SVG at the width they have, so that words stay readable on a phone. Each one redraws when its
// width changes, and says what is under the pointer, or under the arrow keys. The words and the numbers come from src/scripts/climate.ts.
const NS = 'http://www.w3.org/2000/svg';
export const svg = (
  tag: string,
  set: Record<string, string | number> = {},
  ...inside: (string | Node)[]
): SVGElement => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(set)) e.setAttribute(k, String(v));
  e.append(...inside);
  return e;
};
export const el = (tag: string, name = '', ...inside: (string | Node)[]): HTMLElement => {
  const e = document.createElement(tag);
  if (name) e.className = name;
  e.append(...inside);
  return e;
};

/** One line of what a spot says: its colour class, the value, and what it is. */
export type Told = [mark: string, value: string, what: string];
export interface Key {
  mark: string;
  words: string;
  line?: boolean;
}
export interface Plot {
  x: (i: number) => number;
  y: (v: number) => number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export interface Chart {
  /** What the graph shows, for somebody who can't see it. */
  label: string;
  /** How many steps there are along it. A step's middle is x(i + 0.5). */
  steps: number;
  /** The values it runs between, before rounding out to a round number. */
  low: number;
  high: number;
  /** The names of the values on the left. */
  unit: (v: number) => string;
  /** Words under it, each from one step to another. */
  below: { from: number; to: number; words: string }[];
  keys: Key[];
  height?: number;
  /** Room kept under the graph, for a strip. */
  strip?: number;
  draw: (p: Plot) => Node[];
  told: (step: number) => { title: string; lines: Told[] };
  press?: (step: number) => void;
}

const nice = (low: number, high: number, about: number): number[] => {
  const rough = (high - low) / about,
    ten = 10 ** Math.floor(Math.log10(rough)),
    step = [1, 2, 5, 10].map((n) => n * ten).find((n) => n >= rough)!,
    out: number[] = [];
  for (let v = Math.floor(low / step + 1e-9) * step; v < high + step * 0.999; v += step)
    out.push(Math.round(v * 1e6) / 1e6);
  return out;
};
export const line = (p: Plot, v: number[]): string =>
  v.map((q, i) => `${i ? 'L' : 'M'}${p.x(i + 0.5).toFixed(1)} ${p.y(q).toFixed(1)}`).join('');
/** Between two rows of values, out to both edges of the graph. */
export const band = (p: Plot, low: number[], high: number[]): string => {
  const n = low.length,
    side = (v: number[]) =>
      [[0, v[0]], ...v.map((q, i) => [i + 0.5, q]), [n, v[n - 1]]].map(
        ([i, q]) => `${p.x(i).toFixed(1)} ${p.y(q).toFixed(1)}`,
      );
  return `M${side(high).join('L')}L${side(low).reverse().join('L')}Z`;
};

const shown = new WeakMap<HTMLElement, () => void>();
const resized = new ResizeObserver((seen) => {
  for (const s of seen) shown.get(s.target as HTMLElement)?.();
});

export function chart(host: HTMLElement, c: Chart): void {
  const old = host.querySelector<HTMLElement>('.cl-plot'),
    plot = old ?? el('div', 'cl-plot');
  const tip = el('div', 'cl-tip'),
    key = el(
      'ul',
      'cl-key',
      ...c.keys.map((k) => el('li', '', el('i', `${k.line ? 'as-line ' : ''}${k.mark}`), k.words)),
    );
  tip.hidden = true;
  tip.setAttribute('role', 'status');
  if (!old) {
    host.replaceChildren(key, plot);
    resized.observe(plot);
  } else host.querySelector('.cl-key')!.replaceWith(key);
  let wide = 0,
    at = -1,
    spot: Plot,
    cross: SVGElement;
  const point = (i: number): void => {
    at = i;
    if (i < 0) {
      tip.hidden = true;
      cross.setAttribute('visibility', 'hidden');
      return;
    }
    const { title, lines } = c.told(i),
      x = spot.x(i + 0.5);
    cross.setAttribute('visibility', 'visible');
    cross.setAttribute('transform', `translate(${x.toFixed(1)} 0)`);
    tip.replaceChildren(
      el('p', '', title),
      ...lines.map(([mark, value, what]) => el('p', '', el('i', mark), el('b', '', value), ` ${what}`)),
    );
    tip.hidden = false;
    const w = tip.offsetWidth;
    tip.style.left = `${Math.max(0, Math.min(wide - w, x + (x > wide / 2 ? -w - 12 : 12)))}px`;
  };
  const draw = (): void => {
    if (!plot.clientWidth || plot.clientWidth === wide) return;
    wide = plot.clientWidth;
    const high = c.height ?? 280,
      strip = c.strip ?? 0,
      ticks = nice(c.low, c.high, high / 55),
      first = ticks[0],
      last = ticks.at(-1)!;
    const names = ticks.map(c.unit),
      left = Math.max(...names.map((n) => n.length)) * 8 + 10,
      right = wide - 4,
      top = 10,
      bottom = high - 26 - strip;
    spot = {
      left,
      right,
      top,
      bottom,
      x: (i) => left + ((right - left) * i) / c.steps,
      y: (v) => bottom - ((bottom - top) * (v - first)) / (last - first),
    };
    cross = svg('line', { class: 'cross', x1: 0, x2: 0, y1: top, y2: high - 24, visibility: 'hidden' });
    const picture = svg(
      'svg',
      { width: wide, height: high, role: 'img', 'aria-label': c.label },
      ...ticks.map((v, i) =>
        svg(
          'g',
          {},
          svg('line', { class: 'grid', x1: left, x2: right, y1: spot.y(v), y2: spot.y(v) }),
          svg('text', { x: left - 8, y: spot.y(v), dy: '.35em', 'text-anchor': 'end' }, names[i]),
        ),
      ),
      ...c.draw(spot),
      ...c.below.map((b) =>
        svg('text', { x: (spot.x(b.from) + spot.x(b.to)) / 2, y: high - 6, 'text-anchor': 'middle' }, b.words),
      ),
      cross,
    );
    plot.replaceChildren(picture, tip);
    if (at >= 0) point(at);
  };
  const stepOf = (e: PointerEvent | MouseEvent): number => {
    const x = e.clientX - plot.getBoundingClientRect().left;
    return Math.max(0, Math.min(c.steps - 1, Math.floor(((x - spot.left) / (spot.right - spot.left)) * c.steps)));
  };
  plot.tabIndex = 0;
  plot.classList.toggle('can-press', !!c.press);
  plot.onpointermove = plot.onpointerdown = (e) => point(stepOf(e));
  plot.onpointerleave = () => point(-1);
  plot.onblur = () => point(-1);
  plot.onclick = (e) => c.press?.(stepOf(e));
  plot.onkeydown = (e) => {
    const by = { ArrowLeft: -1, ArrowRight: 1, PageUp: -10, PageDown: 10 }[e.key];
    if (by) {
      e.preventDefault();
      point(at < 0 ? (by > 0 ? 0 : c.steps - 1) : Math.max(0, Math.min(c.steps - 1, at + by)));
    } else if (e.key === 'Escape') point(-1);
    else if (e.key === 'Enter' && at >= 0) c.press?.(at);
  };
  shown.set(plot, draw);
  draw();
}
