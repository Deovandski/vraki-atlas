// The Mail page: how many days a letter takes, on a map and in a table. It saves nothing and sends nothing.
import { bandOf } from '../lib/mail-bands';
import type { MailTable } from '../lib/mail';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, name = '', ...inside: (string | Node)[]) => { const e = document.createElement(tag); if (name) e.className = name; e.append(...inside); return e; };
const svg = (tag: string, set: Record<string, string | number>, ...inside: (string | Node)[]) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, String(v)); e.append(...inside); return e; };
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const from = $<HTMLSelectElement>('mail-from'), to = $<HTMLSelectElement>('mail-to');

async function start(): Promise<void> {
  const res = await fetch($('mail').dataset.table!);
  if (!res.ok) throw new Error(String(res.status));
  const t = (await res.json()) as MailTable, at = (id: string) => t.towns.findIndex((x) => x.id === id);
  const back = (days: number) => 2 * days || t.sameTownAnswer;

  function show(): void {
    const a = at(from.value), b = at(to.value), A = t.towns[a], B = t.towns[b], days = t.days[a][b];
    $('mail-answer').replaceChildren(...(a === b
      ? [el('b', '', 'The same day'), ` No Winga has to fly inside ${A.name}. An answer comes after ${many(back(0), 'day')}.`]
      : [el('b', '', many(days, 'day')), ` from ${A.name} to ${B.name}, ${many(t.circles[a][b], 'road circle')} away. An answer is back after ${many(back(days), 'day')}.`]));

    // Villages first, so that a town with an embassy lies over them.
    const spots = t.towns.map((x, i) => ({ x, i })).sort((p, q) => Number(p.x.embassy) - Number(q.x.embassy)).map(({ x, i }) => {
      const g = svg('g', { class: `spot band-${bandOf(t.days[a][i])}${i === b ? ' chosen' : ''}${x.embassy ? ' embassy' : ''}`, 'data-to': x.id },
        svg('title', {}, i === a ? x.name : `${x.name}: ${many(t.days[a][i], 'day')}`), svg('circle', { cx: x.x, cy: x.y, r: x.embassy ? 58 : 24 }));
      if (x.embassy && i !== a) g.append(svg('text', { x: x.x, y: x.y, dy: '.35em', 'text-anchor': 'middle' }, String(t.days[a][i])));
      return g;
    });
    $('mail-map').replaceChildren(...(a === b ? [] : [svg('path', { class: 'flight', d: `M${A.x} ${A.y}L${B.x} ${B.y}` })]), ...spots);

    const rows = t.towns.map((x, i) => ({ x, i })).filter(({ x, i }) => i !== a && (x.embassy || i === b)).sort((p, q) => t.days[a][p.i] - t.days[a][q.i] || p.x.name.localeCompare(q.x.name, 'en'));
    const head = (h: string) => { const e = el('th', '', h); e.setAttribute('scope', 'col'); return e; };
    $('mail-table').replaceChildren(el('table', '', el('caption', '', `From ${A.name} to every town with an embassy`), el('thead', '', el('tr', '', ...['To', 'Road circles', 'Days', 'Answer after'].map(head))),
      el('tbody', '', ...rows.map(({ x, i }) => { const name = el('th', '', x.name); name.setAttribute('scope', 'row'); return el('tr', i === b ? 'chosen' : '', name, ...[t.circles[a][i], t.days[a][i], back(t.days[a][i])].map((n) => el('td', '', String(n)))); }))));
  }
  from.addEventListener('change', show);
  to.addEventListener('change', show);
  $('mail-swap').addEventListener('click', () => { [from.value, to.value] = [to.value, from.value]; show(); });
  $('mail-map').addEventListener('click', (e) => { const spot = (e.target as Element).closest<SVGElement>('[data-to]'); if (spot) { to.value = spot.dataset.to!; show(); } });
  show();
}
if (from) start().catch(() => { $('mail-answer').textContent = 'The days didn’t load. Try the page again.'; });
