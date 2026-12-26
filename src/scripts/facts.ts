// The Facts page on the screen: the lists of a fact sheet to edit, the example they allow, and the check of a game's file.
// What it does is in src/facts/. Everything from a file is written as text, never as HTML.
import { ENOUGH, TESTS, check, distances, type Result } from '../facts/check';
import { WIDE, deepest } from '../facts/caverns';
import { COLS, example, examples } from '../facts/example';
import { edits, newId, problems, type Facts, type List, type Row } from '../facts/model';
import { FACTS_KEY } from '../lib/kept';

const KNOWN = Object.keys(TESTS);
/** Every fact sheet there is, by its place. Bahyum Castle was the first, so it is the one shown when none is asked for. */
const SHEETS = new Map(
  Object.values(
    import.meta.glob<Facts>(['../../facts/*.json', '!../../facts/*.schema.json'], { eager: true, import: 'default' }),
  ).map((f) => [f.place, f]),
);
const FIRST = 'bahyum',
  key = (place: string) => (place === FIRST ? FACTS_KEY : `${FACTS_KEY}-${place}`);
const asked = () => {
  const place = decodeURIComponent(location.hash.slice(1));
  return SHEETS.has(place) ? place : FIRST;
};
let was = SHEETS.get(asked())!;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.textContent = text;
  return e;
};
const drawn = (tag: string, at: Record<string, string | number>, text = ''): SVGElement => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(at)) e.setAttribute(k, String(v));
  e.textContent = text;
  return e;
};

/** The work saved in this browser, unless the official sheet has moved on since: then it starts from the official one. */
function start(): Facts {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(key(was.place)) ?? 'null');
    if (
      kept &&
      !problems(kept, KNOWN).length &&
      (kept as Facts).place === was.place &&
      (kept as Facts).revision === was.revision
    )
      return kept as Facts;
  } catch {
    /* storage is off, or holds something else */
  }
  return structuredClone(was);
}
let now = start(),
  state = now.states[0]?.id ?? '',
  day = 1;

const COLOURS = ['#7d8a90', '#2f8fd0', '#c98a16', '#c9285a', '#8a5bd6', '#5f9a3a', '#1f9c94', '#b0603a'];
const colour = (group: string) =>
  COLOURS[
    Math.max(
      0,
      now.groups.findIndex((g) => g.id === group),
    ) % COLOURS.length
  ];

interface Field {
  key: string;
  label: string;
  kind: 'text' | 'long' | 'number' | 'group' | 'strength' | 'hostile';
  after?: (r: Row) => string;
}
interface Section {
  list: List;
  title: string;
  about: string;
  fields: Field[];
  add?: () => Record<string, string | number>;
}
/** What a line is called when something has to name it. */
const called = (r: Row) => String(r.name ?? r.says ?? r.what);
const says: Field = { key: 'says', label: 'What it says', kind: 'long' },
  named: Field = { key: 'name', label: 'Name', kind: 'text' };
const SECTIONS: Section[] = [
  {
    list: 'facts',
    title: 'What is true',
    about:
      'Each fact says whose word it is. A proposal waits for Deovandski, who can approve it, change it or remove it.',
    fields: [says],
    add: () => ({ says: '', basis: 'proposed', source: '', layer: 'public' }),
  },
  {
    list: 'rooms',
    title: 'Kinds of rooms',
    about: 'A game may add its own, inside one of these groups.',
    fields: [named, { key: 'group', label: 'Group', kind: 'group' }],
    add: () => ({ name: '', group: now.groups.find((g) => g.id !== 'way')!.id, basis: 'proposed', source: '' }),
  },
  { list: 'fixed', title: 'Spots that never move', about: 'Every version has each of these, once.', fields: [named] },
  {
    list: 'changes',
    title: 'What changes, and how often',
    about: 'After this long, it is never the same as before.',
    fields: [
      { key: 'what', label: 'What changes', kind: 'text' },
      { key: 'every', label: 'How often', kind: 'number', after: (r) => `${r.unit}${r.every === 1 ? '' : 's'}` },
    ],
  },
  {
    list: 'beings',
    title: 'Who is inside',
    about: 'A game may add its own, marked as its own.',
    fields: [named, { key: 'hostile', label: 'Enemy or not', kind: 'hostile' }],
    add: () => ({ name: '', hostile: 1, basis: 'proposed', source: '' }),
  },
  {
    list: 'limits',
    title: 'The limits',
    about: '“Always” means a version that breaks it isn’t this place. “Usually” means a game may differ, and says why.',
    fields: [
      says,
      { key: 'number', label: 'How many', kind: 'number' },
      { key: 'strength', label: 'How strict', kind: 'strength' },
    ],
  },
  {
    list: 'effects',
    title: 'What it does outside',
    about: 'Each line is a zone of the map. 1 is the weakest.',
    fields: [says, { key: 'level', label: 'How strong', kind: 'number' }],
  },
  {
    list: 'free',
    title: 'What each game decides',
    about: 'Nothing here is ever checked.',
    fields: [says],
    add: () => ({ says: '' }),
  },
];
/** Which limits have a number that means something. */
const COUNTS = ['at-most-beings', 'at-most-rooms', 'at-least-group', 'average-way'];
const rows = (list: List, f = now) => f[list] as unknown as Row[];
const WORD: Record<string, string> = { written: 'In the lore', ruled: 'Deovandski’s ruling', proposed: 'A proposal' };

function field(s: Section, r: Row, f: Field): HTMLElement {
  const choose = (options: [string, string][]) => {
    const e = make('select');
    for (const [v, t] of options) e.append(new Option(t, v));
    return e;
  };
  const e =
    f.kind === 'long'
      ? make('textarea', 'wide')
      : f.kind === 'group'
        ? choose(now.groups.map((g) => [g.id, g.name]))
        : f.kind === 'strength'
          ? choose([
              ['always', 'Always'],
              ['usually', 'Usually'],
            ])
          : f.kind === 'hostile'
            ? choose([
                ['1', 'Enemy'],
                ['0', 'Not an enemy'],
              ])
            : make('input', f.kind === 'text' ? 'wide' : '');
  if (e instanceof HTMLInputElement) {
    e.type = f.kind;
    if (f.kind === 'number') {
      e.min = '0';
      e.step = '1';
    }
  }
  if (e instanceof HTMLTextAreaElement) e.rows = 2;
  e.value = String(r[f.key]);
  e.setAttribute('aria-label', `${f.label}: ${called(r) || 'new'}`);
  e.dataset.row = `${s.list}/${r.id}/${f.key}`;
  e.addEventListener('input', () => {
    if (f.kind === 'number' && !/^\d+$/.test(e.value)) return;
    r[f.key] = f.kind === 'number' || f.kind === 'hostile' ? Number(e.value) : e.value;
    changed();
  });
  return e;
}
function row(s: Section, r: Row): HTMLLIElement {
  const li = make('li');
  for (const f of s.fields)
    if (f.key !== 'number' || COUNTS.includes(String(r.test))) {
      li.append(field(s, r, f));
      if (f.after) li.append(make('span', 'facts-word', f.after(r)));
    }
  if (r.basis) {
    const b = make('span', `facts-word${r.basis === 'proposed' ? ' waits' : ''}`, WORD[r.basis]);
    if (r.source) b.title = String(r.source);
    li.append(b);
  }
  // Approving takes a proposal as it is: the day is filled in when the file is made official.
  if (r.basis === 'proposed' && rows(s.list, was).some((x) => x.id === r.id)) {
    const ok = make('button', 'facts-btn', 'Approve');
    ok.type = 'button';
    ok.setAttribute('aria-label', `Approve: ${called(r)}`);
    ok.addEventListener('click', () => {
      r.basis = 'ruled';
      r.source = 'Deovandski';
      const next = row(s, r);
      li.replaceWith(next);
      next.querySelector<HTMLElement>('input, textarea')?.focus();
      changed();
    });
    li.append(ok);
  }
  if (s.add) {
    const x = make('button', 'facts-btn facts-gone', '×');
    x.type = 'button';
    x.setAttribute('aria-label', `Remove: ${called(r) || 'the new line'}`);
    x.addEventListener('click', () => {
      const all = rows(s.list);
      all.splice(all.indexOf(r), 1);
      lists();
      changed();
    });
    li.append(x);
  }
  return li;
}
function lists(): void {
  const spoilers = $('facts-lists').querySelector('details')?.open ?? false;
  $('facts-lists').replaceChildren(
    ...SECTIONS.filter((s) => s.add || rows(s.list).length).map((s) => {
      const box = make('section'),
        h = make('h2', '', s.title),
        ul = make('ul', 'facts-rows');
      h.id = `facts-${s.list}`;
      box.setAttribute('aria-labelledby', h.id);
      ul.append(
        ...rows(s.list)
          .filter((r) => r.layer !== 'bts')
          .map((r) => row(s, r)),
      );
      box.append(h, make('p', 'lede', s.about), ul);
      const hidden = rows(s.list).filter((r) => r.layer === 'bts');
      if (hidden.length) {
        const d = make('details'),
          more = make('ul', 'facts-rows');
        d.open = spoilers;
        more.append(...hidden.map((r) => row(s, r)));
        d.append(make('summary', '', 'Behind the scenes, with spoilers'), more);
        box.append(d);
      }
      if (s.add) {
        const b = make('button', 'facts-btn', 'Add a line');
        b.type = 'button';
        b.addEventListener('click', () => {
          // The id is made from the words when the file is saved; until then it only has to be its own.
          const r = {
            id: newId(
              `new-${s.list}`,
              [...rows(s.list), ...rows(s.list, was)].map((x) => x.id),
            ),
            ...s.add!(),
          } as Row;
          rows(s.list).push(r);
          lists();
          changed();
          $('facts-lists').querySelector<HTMLElement>(`[data-row^="${s.list}/${r.id}/"]`)?.focus();
        });
        box.append(b);
      }
      return box;
    }),
  );
}

function draw(): void {
  $('facts-states').replaceChildren(
    ...now.states.map((s) => {
      const b = make('button', 'facts-btn', s.name);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(s.id === state));
      b.title = s.means;
      b.addEventListener('click', () => {
        state = s.id;
        draw();
        $('facts-states').querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
      });
      return b;
    }),
  );
  $('facts-key').replaceChildren(
    ...now.groups.map((g) => {
      const li = make('li', '', g.name);
      li.style.setProperty('--g', colour(g.id));
      return li;
    }),
  );
  const { day: d, spots } = example(now, day, state),
    W = 88,
    H = 62,
    enemies = d.lives.filter((l) => now.beings.find((b) => b.id === l.being)?.hostile);
  const core = deepest(now),
    one = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (core) {
    const far = d.starts.map((s) => distances(d, [s]).get(core.about) ?? 0),
      caves = d.rooms.length - d.starts.length;
    $('facts-count').textContent =
      `Day ${day}: ${one(d.starts.length, 'way')} in, ${one(caves, 'cavern')} and ${one(d.ways.length, 'tunnel')}. ${now.fixed.find((x) => x.id === core.about)!.name}: ${one(Math.min(...far), now.step)} from the nearest way in, ${one(Math.max(...far), now.step)} from the farthest.`;
  } else
    $('facts-count').textContent =
      `Day ${day}: ${one(d.rooms.length, 'room')} and ${enemies.reduce((n, l) => n + l.count, 0)} enemies.`;
  $('facts-floors').replaceChildren(
    ...[...new Set(spots.map((s) => s.floor))].map((floor) => {
      const mine = spots.filter((s) => s.floor === floor),
        ys = mine.map((s) => s.y),
        top = Math.min(...ys),
        cols = core ? WIDE : COLS,
        title = core ? 'Seen from the side: the ways in on top, the deepest at the bottom' : `Floor ${floor}`,
        fig = make('figure', 'facts-floor'),
        svg = drawn('svg', {
          viewBox: `0 ${top * H} ${cols * W} ${(Math.max(...ys) - top + 1) * H}`,
          role: 'img',
          'aria-label': core
            ? title
            : `${title}: ${d.rooms
                .filter((r) => r.floor === floor)
                .map((r) => now.rooms.find((k) => k.id === r.kind)?.name ?? r.kind)
                .join(', ')}`,
        });
      const here = new Map(mine.map((s) => [s.room, s])),
        mid = (id: string) => {
          const s = here.get(id)!;
          return [s.x * W + W / 2, s.y * H + H / 2];
        };
      for (const w of d.ways)
        if (here.has(w.a) && here.has(w.b)) {
          const [x1, y1] = mid(w.a),
            [x2, y2] = mid(w.b);
          svg.append(drawn('line', { x1, y1, x2, y2 }));
        }
      for (const r of d.rooms.filter((q) => here.has(q.id))) {
        const [x, y] = mid(r.id),
          g = drawn('g', { style: `--g: ${colour(r.group)}` }),
          half = here.get(r.id)!.half,
          fixed = now.fixed.find((x) => x.id === r.fixed)?.name,
          wide = half ? W / 2 - 4 : W - 10,
          // Half a cell has room for one word: the number of a cave mouth, or the city.
          name = fixed
            ? half
              ? fixed.split(' ').at(-1)!
              : fixed
            : (now.rooms.find((k) => k.id === r.kind)?.name ?? r.kind),
          words = name.split(' '),
          cut = Math.ceil(words.length / 2);
        const lives = d.lives.filter((l) => l.room === r.id),
          few = lives.filter((l) => now.limits.some((q) => q.test === 'at-most-beings' && q.about === l.being)),
          many = lives.filter((l) => !few.includes(l)).reduce((n, l) => n + l.count, 0);
        const lines = words.length > 1 ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [name],
          under = few.length || many ? 1 : 0,
          top = y + 4 - ((lines.length + under - 1) * 13) / 2;
        g.append(
          drawn('rect', { x: x - wide / 2, y: y - H / 2 + 5, width: wide, height: H - 10, rx: 6 }),
          ...lines.map((t, i) => drawn('text', { x, y: top + i * 13, class: t.length > 11 ? 'long' : '' }, t)),
        );
        if (few.length)
          g.append(
            drawn(
              'text',
              { x, y: top + lines.length * 13, class: 'who rare' },
              `${now.beings
                .find((b) => b.id === few[0].being)!
                .name.split(' ')
                .at(-1)}${many ? ` +${many}` : ''}`,
            ),
          );
        else if (many) g.append(drawn('text', { x, y: top + lines.length * 13, class: 'who' }, `${many} inside`));
        svg.append(g);
      }
      fig.append(make('figcaption', '', title), svg);
      return fig;
    }),
  );
}

function told(r: Result, good: string): HTMLElement[] {
  const line = (cls: string, text: string) => make('p', cls, text),
    at = (w: string[]) => `${w.slice(0, 3).join(', ')}${w.length > 3 ? ` and ${w.length - 3} more` : ''}`;
  const out = [
    ...r.unreadable.slice(0, 8).map((x) => line('bad', `The check can’t read it: ${x}.`)),
    ...r.broken.map((x) => line('bad', `Broken: ${x.says} (${at(x.where)})`)),
    ...r.unexplained.map((x) => line('bad', `Usually true, and no reason given: ${x.says} (${at(x.where)})`)),
    ...r.explained.map((x) => line('', `Different on purpose: ${x.says} The game says: ${x.reason}`)),
    ...r.untested.map((x) => line('', `Not enough to tell: ${x.says} (${at(x.where)})`)),
  ];
  if (!r.unreadable.length && !r.broken.length && !r.unexplained.length) out.unshift(line('good', good));
  return out;
}

let later = 0;
function changed(): void {
  try {
    const text = JSON.stringify(now);
    if (text === JSON.stringify(was)) localStorage.removeItem(key(was.place));
    else localStorage.setItem(key(was.place), text);
  } catch {
    /* storage is off: the file still saves */
  }
  clearTimeout(later);
  later = window.setTimeout(show, 200);
}
function show(): void {
  const list = edits(was, now),
    wrong = problems(now, KNOWN),
    empty = SECTIONS.some((s) => rows(s.list).some((r) => !called(r).trim()));
  if (empty) wrong.push('a line has no words yet');
  $('facts-changes').replaceChildren(
    ...(list.length
      ? list.map((e) =>
          make(
            'li',
            '',
            `${!e.was ? 'New' : !e.now ? 'Removed' : 'Changed'}: ${called((e.now ?? e.was)!) || 'an empty line'}`,
          ),
        )
      : [make('li', '', 'Nothing has changed.')]),
  );
  $<HTMLButtonElement>('facts-save').disabled = wrong.length > 0;
  if (wrong.length) {
    $('facts-verdict').replaceChildren(make('p', 'bad', `Not ready to save: ${wrong[0]}.`));
    if (!empty) return;
  }
  try {
    draw();
    if (!wrong.length)
      $('facts-verdict').replaceChildren(
        ...told(
          check(now, examples(now, ENOUGH)),
          `${ENOUGH * Math.max(1, now.states.length)} examples were made and checked. All of them keep the limits.`,
        ),
      );
  } catch {
    $('facts-verdict').replaceChildren(make('p', 'bad', 'No example can be made from these lists.'));
  }
}

/** The file to hand over. A new line gets its id from its words here, once, and keeps it from then on. */
function save(): void {
  for (const s of SECTIONS)
    for (const r of rows(s.list))
      if (/^new-/.test(r.id) && !rows(s.list, was).some((x) => x.id === r.id))
        r.id = newId(
          called(r),
          [...rows(s.list), ...rows(s.list, was)].filter((x) => x !== r).map((x) => x.id),
        );
  lists();
  changed();
  const link = make('a'),
    name = `vraki-atlas-facts-${now.place}-${new Date().toISOString().slice(0, 10)}.json`;
  link.href = URL.createObjectURL(new Blob([JSON.stringify(now, null, 1) + '\n'], { type: 'application/json' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  $('facts-said').textContent = `Saved ${name}.`;
}
async function opened(input: HTMLInputElement): Promise<unknown> {
  const file = input.files?.[0];
  input.value = '';
  if (!file) return undefined;
  try {
    return JSON.parse(await file.text());
  } catch {
    return null;
  }
}

/** Shows a place: its official facts, or the work saved in this browser. */
function visit(place: string): void {
  was = SHEETS.get(place)!;
  now = start();
  state = now.states[0]?.id ?? '';
  day = 1;
  $('facts-name').textContent = now.name;
  $('facts-said').textContent = '';
  $('facts-result').replaceChildren();
  for (const a of $('facts-places').querySelectorAll('a'))
    if (a.hash.slice(1) === place) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  clearTimeout(later);
  lists();
  show();
}
/** A file for another place: go there first, so it is read against its own facts. */
const go = (v: unknown) => {
  const place = (v as Facts | null)?.place;
  if (typeof place === 'string' && place !== was.place && SHEETS.has(place)) {
    history.replaceState(null, '', `#${place}`);
    visit(place);
  }
};
$('facts-places').replaceChildren(
  ...[...SHEETS.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((f) => {
      const a = make('a', 'facts-btn', f.name);
      a.href = `#${f.place}`;
      return a;
    }),
);
addEventListener('hashchange', () => {
  if (asked() !== was.place) visit(asked());
});

$('facts-next').addEventListener('click', () => {
  day++;
  draw();
});
$('facts-save').addEventListener('click', save);
$('facts-over').addEventListener('click', () => {
  if (edits(was, now).length && !confirm('Remove every change made on this page?')) return;
  now = structuredClone(was);
  lists();
  changed();
  $('facts-said').textContent = '';
});
$<HTMLInputElement>('facts-open').addEventListener('change', async (e) => {
  const v = await opened(e.target as HTMLInputElement);
  if (v === undefined) return;
  go(v);
  const wrong = problems(v, KNOWN);
  if (wrong.length || (v as Facts).place !== was.place) {
    $('facts-said').textContent = `That file can’t be opened: ${wrong[0] ?? 'it is for another place'}.`;
    return;
  }
  const old = (v as Facts).revision !== was.revision;
  now = { ...(v as Facts), revision: was.revision };
  lists();
  changed();
  $('facts-said').textContent = old
    ? 'Opened. It was saved from an older version of these facts, so look through the changes above.'
    : 'Opened.';
});
$<HTMLInputElement>('facts-check').addEventListener('change', async (e) => {
  const v = await opened(e.target as HTMLInputElement);
  go(v);
  if (v !== undefined) $('facts-result').replaceChildren(...told(check(now, v), `It keeps the limits of ${now.name}.`));
});
visit(asked());
