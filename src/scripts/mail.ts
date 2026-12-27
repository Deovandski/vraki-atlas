// The Mail page: how many days a letter takes, on a map and in a table. It saves nothing and sends nothing.
import { loading } from '../components/reusable/loading.ts';
import { bandOf } from '../lib/mail-bands';
import type { MailTable, MailTown } from '../lib/mail';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, name = '', ...inside: (string | Node)[]) => {
  const e = document.createElement(tag);
  if (name) e.className = name;
  e.append(...inside);
  return e;
};
const svg = (tag: string, set: Record<string, string | number>, ...inside: (string | Node)[]) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(set)) e.setAttribute(k, String(v));
  e.append(...inside);
  return e;
};
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const from = $<HTMLSelectElement>('mail-from'),
  to = $<HTMLSelectElement>('mail-to');

async function start(): Promise<void> {
  const res = await fetch($('mail').dataset.table!);
  if (!res.ok) throw new Error(String(res.status));
  const t = (await res.json()) as MailTable,
    town = (id: string) => t.towns.find((x) => x.id === id)!;
  const back = (days: number) => 2 * days || t.sameTownAnswer;

  function show(): void {
    // The letter flies from the embassy of A to the embassy of B: their own, or the nearest one.
    const A = town(from.value),
      B = town(to.value),
      fromAt = town(A.at),
      toAt = town(B.at);
    const a = t.embassies.indexOf(A.at),
      b = t.embassies.indexOf(B.at),
      days = t.days[a][b],
      daysTo = (x: { at: string }) => t.days[a][t.embassies.indexOf(x.at)];
    const waits = [
      ...(A.at === A.id ? [] : [`${A.name} has no embassy, so the letter is handed in at ${fromAt.name}.`]),
      ...(B.at === B.id
        ? []
        : [`${B.name} has no embassy, so the letter waits at ${toAt.name} until somebody picks it up.`]),
    ];
    $('mail-answer').replaceChildren(
      ...(a === b
        ? [
            el('b', '', 'The same day'),
            ` No Winga has to fly inside ${fromAt.name}. An answer comes after ${many(back(0), 'day')}.`,
          ]
        : [
            el('b', '', many(days, 'day')),
            ` from ${fromAt.name} to ${toAt.name}, ${many(t.circles[a][b], 'road circle')} on the way. An answer is back after ${many(back(days), 'day')}.`,
          ]),
      ...waits.map((w) => el('span', 'mail-waits', w)),
    );

    // Places without an embassy first, so that a town with one lies over them.
    const spots = [...t.towns]
      .sort((p, q) => Number(p.at === p.id) - Number(q.at === q.id))
      .map((x) => {
        const embassy = x.at === x.id,
          n = daysTo(x);
        const g = svg(
          'g',
          { class: `spot band-${bandOf(n)}${x === B ? ' chosen' : ''}${embassy ? ' embassy' : ''}`, 'data-to': x.id },
          svg(
            'title',
            {},
            embassy
              ? x.at === A.at
                ? x.name
                : `${x.name}: ${many(n, 'day')}`
              : `${x.name}: its mail is at ${town(x.at).name}`,
          ),
          svg('circle', { cx: x.x, cy: x.y, r: embassy ? 58 : 24 }),
        );
        if (embassy && x.at !== A.at)
          g.append(svg('text', { x: x.x, y: x.y, dy: '.35em', 'text-anchor': 'middle' }, String(n)));
        return g;
      });
    const line = (name: string, way: [x: number, y: number][]) =>
      svg('path', { class: name, d: `M${way.map((s) => s.join(' ')).join('L')}` });
    const between = (p: MailTown, q: MailTown): [number, number][] => [
      [p.x, p.y],
      [q.x, q.y],
    ];
    const [first, last] = [Math.min(a, b), Math.max(a, b)],
      way = a === b ? [] : [...t.ways[first][last - first - 1]];
    if (a > b) way.reverse();
    $('mail-map').replaceChildren(
      ...(A === fromAt ? [] : [line('flight on-foot', between(A, fromAt))]),
      ...(a === b ? [] : [line('flight', way)]),
      ...(B === toAt ? [] : [line('flight on-foot', between(toAt, B))]),
      ...spots,
    );

    const rows = t.embassies
      .map((id, i) => ({ x: town(id), i }))
      .filter(({ i }) => i !== a)
      .sort((p, q) => t.days[a][p.i] - t.days[a][q.i] || p.x.name.localeCompare(q.x.name, 'en'));
    const head = (h: string) => {
      const e = el('th', '', h);
      e.setAttribute('scope', 'col');
      return e;
    };
    $('mail-table').replaceChildren(
      el(
        'table',
        '',
        el('caption', '', `From ${fromAt.name} to every other place with Winga mail`),
        el('thead', '', el('tr', '', ...['To', 'Road circles', 'Days', 'Answer after'].map(head))),
        el(
          'tbody',
          '',
          ...rows.map(({ x, i }) => {
            const name = el('th', '', x.name);
            name.setAttribute('scope', 'row');
            return el(
              'tr',
              i === b ? 'chosen' : '',
              name,
              ...[t.circles[a][i], t.days[a][i], back(t.days[a][i])].map((n) => el('td', '', String(n))),
            );
          }),
        ),
      ),
    );
  }
  from.addEventListener('change', show);
  to.addEventListener('change', show);
  $('mail-swap').addEventListener('click', () => {
    [from.value, to.value] = [to.value, from.value];
    show();
  });
  $('mail-map').addEventListener('click', (e) => {
    const spot = (e.target as Element).closest<SVGElement>('[data-to]');
    if (spot) {
      to.value = spot.dataset.to!;
      show();
    }
  });
  show();
}
// The map of the ways comes to life once it is on the screen: its script and its data are only for those who look.
const wings = document.getElementById('wings');
if (wings)
  new IntersectionObserver(
    (seen, watch) => {
      if (!seen.some((s) => s.isIntersecting)) return;
      watch.disconnect();
      loading(
        'the Wingas',
        import('./mail-wings').then(({ fly }) => fly(wings)),
      ).catch((error: unknown) => {
        console.error(error);
        $('wings-says').textContent = 'The Wingas and the weather didn’t load. Try the page again.';
      });
    },
    { rootMargin: '200px' },
  ).observe(wings);
if (from)
  loading('the mail', start()).catch(() => {
    $('mail-answer').textContent = 'The days didn’t load. Try the page again.';
  });
