// The map and the table of who moved where, on the People page. It only draws: people.ts counts the years and answers
// the presses. The places lie where the official map has them (HusbandOutWorld's world-map.json).
import type { Move, Tables } from '../people/file.ts';

export interface Spot {
  x: number;
  y: number;
  kind?: string;
}
const NS = 'http://www.w3.org/2000/svg',
  EDGE = 110,
  MIN = 12;
const svg = (tag: string, set: Record<string, string | number>, ...inside: (string | Node)[]) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(set)) e.setAttribute(k, String(v));
  e.append(...inside);
  return e;
};
const el = (tag: string, name = '', ...inside: (string | Node)[]) => {
  const e = document.createElement(tag);
  if (name) e.className = name;
  e.append(...inside);
  return e;
};

/** `only` is the place that was chosen, or -1. `press` is called with a place's number. */
export function movesPanel(
  t: Tables,
  moves: Move[],
  spots: Record<string, Spot>,
  only: number,
  span: number,
  year: number,
  press: (place: number) => void,
): Node[] {
  const n = t.places.length,
    names = [...t.places.map((p) => p.name), ...t.elsewhere];
  // Villages that share one point on the map stand in a ring around it.
  const ring = (i: number): Spot | undefined => {
    const p = t.places[i],
      s = spots[p.in ?? p.id];
    if (!p.in || !s) return s;
    const all = t.places.filter((q) => q.in === p.in),
      turn = (2 * Math.PI * all.indexOf(p)) / all.length - Math.PI / 2,
      far = all.length > 4 ? 62 : 34;
    return { x: s.x + far * Math.cos(turn), y: s.y + far * Math.sin(turn), kind: 'village' };
  };
  const here = t.places.map((_, i) => ring(i)),
    known = here.filter((s) => s !== undefined),
    xs = known.map((s) => s.x),
    ys = known.map((s) => s.y);
  const box = {
    x: Math.min(...xs) - 3 * EDGE,
    y: Math.min(...ys) - 2 * EDGE,
    right: Math.max(...xs) + 2 * EDGE,
    bottom: Math.max(...ys) + EDGE,
  };
  // Another region is drawn at its city, or at the edge of the map on that side.
  const inside = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
  const all = [
    ...here,
    ...t.elsewhere.map((e) => {
      const s = spots[e.replace(/ Region$/, '').toLowerCase()];
      return s && { x: inside(s.x, box.x + EDGE, box.right - EDGE), y: inside(s.y, box.y + EDGE, box.bottom - EDGE) };
    }),
  ];
  const came = names.map(() => 0),
    left = names.map(() => 0),
    roads = new Map<string, number>();
  for (const m of moves) {
    came[m.to]++;
    left[m.from]++;
    const k = `${Math.min(m.from, m.to)} ${Math.max(m.from, m.to)}`;
    roads.set(k, (roads.get(k) ?? 0) + 1);
  }
  const most = Math.max(1, ...roads.values()),
    lines: Node[] = [];
  for (const [k, count] of [...roads].sort((a, b) => a[1] - b[1])) {
    const [a, b] = k.split(' ').map(Number),
      p = all[a],
      q = all[b];
    if (!p || !q) continue;
    // Bent a little, so two roads that cover each other can still be told apart.
    const bend = { x: (p.x + q.x) / 2 + (q.y - p.y) * 0.12, y: (p.y + q.y) / 2 - (q.x - p.x) * 0.12 };
    lines.push(
      svg(
        'path',
        {
          d: `M${p.x} ${p.y}Q${bend.x} ${bend.y} ${q.x} ${q.y}`,
          'stroke-width': 3 + 22 * Math.sqrt(count / most),
          class: only >= 0 && a !== only && b !== only ? 'faint' : '',
        },
        svg('title', {}, `${names[a]} and ${names[b]}: ${count}`),
      ),
    );
  }
  // A name stands above its dot, or below it where another name is in the way, and never past the edge of the map.
  const size = matchMedia('(max-width: 760px)').matches ? 64 : 44; // as in people.css: change both
  const written: { x: number; y: number; w: number }[] = [];
  const label = (s: { x: number; y: number }, name: string, up = 32): SVGElement => {
    const w = name.length * size * 0.56,
      x = inside(s.x - w / 2, box.x + 30, box.right - 30 - w),
      free = (y: number) => !written.some((o) => Math.abs(o.y - y) < size && x < o.x + o.w && o.x < x + w),
      y = free(s.y - up) || !free(s.y + up + size * 0.7) ? s.y - up : s.y + up + size * 0.7;
    written.push({ x, y, w });
    return svg('text', { x: x + w / 2, y, 'text-anchor': 'middle' }, name);
  };
  const dots = all.flatMap((s, i) => {
    if (!s) return [];
    // Only the towns get their name written: the villages lie too close together.
    const town = i >= n || here[i]?.kind === 'city',
      g = svg(
        'g',
        { class: `spot${i >= n ? ' far' : ''}${i === only ? ' chosen' : ''}` },
        svg('title', {}, names[i]),
        svg('circle', { cx: s.x, cy: s.y, r: town ? 20 : MIN }),
      );
    if (town || i === only) g.append(label(s, names[i]));
    if (i < n) g.addEventListener('click', () => press(i));
    return [g];
  });
  // Their town's name is written once, above the ring.
  for (const town of new Set(t.places.flatMap((p) => (p.in ? [p.in] : []))))
    if (spots[town])
      dots.push(svg('g', { class: 'spot' }, label(spots[town], town.charAt(0).toUpperCase() + town.slice(1), 90)));
  const map = svg(
    'svg',
    {
      viewBox: `${box.x} ${box.y} ${box.right - box.x} ${box.bottom - box.y}`,
      class: 'people-map',
      'aria-hidden': 'true',
    },
    svg('g', { class: 'roads' }, ...lines),
    ...dots,
  );
  const line = (i: number) => {
    let name: Node = document.createTextNode(names[i]);
    if (i < n) {
      const b = el('button', 'people-link', names[i]) as HTMLButtonElement;
      b.type = 'button';
      b.setAttribute('aria-pressed', String(i === only));
      b.onclick = () => press(i);
      name = b;
    }
    const more = came[i] - left[i];
    return el(
      'tr',
      i === only ? 'chosen' : '',
      el('th', '', name),
      el('td', '', String(came[i])),
      el('td', '', String(left[i])),
      el('td', '', `${more > 0 ? '+' : more < 0 ? '−' : ''}${Math.abs(more)}`),
    );
  };
  const rows = names
    .map((_, i) => i)
    .filter((i) => came[i] + left[i] > 0 || i === only)
    .sort((a, b) => came[b] + left[b] - came[a] - left[a] || a - b);
  const table = el(
    'table',
    'people-moves',
    el('thead', '', el('tr', '', ...['Place', 'Came', 'Left', 'Difference'].map((h) => el('th', '', h)))),
    el('tbody', '', ...rows.map(line)),
  );
  const out: Node[] = [
    el('h2', '', only >= 0 ? `Moves to and from ${names[only]}` : 'Who moved where'),
    el(
      'p',
      'people-what',
      `From ${year - span + 1} to ${year} A.G. A thicker line means more people. Press a place to see only its moves.`,
    ),
    map,
  ];
  return moves.length ? [...out, table] : [...out, el('p', 'people-what', 'Nobody moved in these years.')];
}
