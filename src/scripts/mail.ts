// The Mail page: how many days a letter takes, on a map and in a table. It saves nothing and sends nothing.
import { loading } from '../components/reusable/loading.ts';
import { MONTHS, dateOf, dateWords, dayOf, dayOnEarth } from '../atlas/clock';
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
  to = $<HTMLSelectElement>('mail-to'),
  date = $<HTMLInputElement>('mail-date'),
  month = $<HTMLSelectElement>('mail-month'),
  year = $<HTMLInputElement>('mail-year');
type StormDays = typeof import('./mail-storms').stormDays;

async function start(): Promise<void> {
  const res = await fetch($('mail').dataset.table!);
  if (!res.ok) throw new Error(String(res.status));
  const t = (await res.json()) as MailTable,
    town = (id: string) => t.towns.find((x) => x.id === id)!;
  const back = (days: number) => 2 * days || t.sameTownAnswer;
  let stormDays: StormDays | null = null;
  /** The day the letter leaves, or null when that isn't a day of the calendar. */
  const leaves = (): number | null => {
    const [d, y] = [Number(date.value), Number(year.value)],
      m = Number(month.value);
    const right = Number.isInteger(d) && d >= 1 && d <= MONTHS[m].days && Number.isInteger(y) && y >= 1 && y <= 9999;
    return right ? dayOf(y, m, d) : null;
  };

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
    // The storms of the days it is on its way, and then those that the answer meets.
    const day = leaves(),
      late = day === null || !stormDays ? 0 : stormDays(t, a, b, day),
      lands = days + late,
      home = day === null || !stormDays ? 0 : stormDays(t, b, a, day + lands);
    if (day === null)
      waits.push(
        `${MONTHS[Number(month.value)].name} has ${MONTHS[Number(month.value)].days} days, and the year is a number from 1 to 9999. Without a date, this is how long it takes with no storm.`,
      );
    else if (a !== b && stormDays)
      waits.push(
        late
          ? `Storms or snow on the way cost it ${many(late, 'day')}. Without them it takes ${many(days, 'day')}. It lands on ${dateWords(day + lands)}`
          : `No storm holds it up. It lands on ${dateWords(day + lands)}`,
      );
    $('mail-answer').replaceChildren(
      ...(a === b
        ? [
            el('b', '', 'The same day'),
            ` No Winga has to fly inside ${fromAt.name}. An answer comes after ${many(back(0), 'day')}.`,
          ]
        : [
            el('b', '', many(lands, 'day')),
            ` from ${fromAt.name} to ${toAt.name}, ${many(t.circles[a][b], 'road circle')} on the way. An answer is back after ${many(lands + days + home, 'day')}.`,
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
        el('caption', '', `From ${fromAt.name} to every other place with Winga mail, without storms`),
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
  for (const field of [date, month, year]) field.addEventListener('change', show);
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
  loading(
    'the storms',
    import('./mail-storms').then((storms) => {
      stormDays = storms.stormDays;
      show();
    }),
  ).catch((error: unknown) => {
    console.error(error);
    $('mail-answer').append(
      el('span', 'mail-waits', 'The weather didn’t load, so no storm is counted. Try the page again.'),
    );
  });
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
if (from) {
  // Today's date, in the year the map opens in.
  const today = dateOf(dayOnEarth(new Date()));
  date.value = String(today.date);
  month.value = String(today.month);
  loading('the mail', start()).catch(() => {
    $('mail-answer').textContent = 'The days didn’t load. Try the page again.';
  });
}
