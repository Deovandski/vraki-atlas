// The glossary on the Translations page: one language at a time, a search, and one name in every language. It saves
// nothing and sends nothing; a file is asked for when it is first needed.
import { loading } from '../components/reusable/loading.ts';
import { sameName, type Glossary, type Words } from '../translations/translations.ts';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, props: Record<string, string> = {}, ...inside: (string | Node)[]): HTMLElement => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) e.setAttribute(k, v);
  e.append(...inside);
  return e;
};
const root = $('tr'),
  pick = $<HTMLSelectElement>('tr-language'),
  find = $<HTMLInputElement>('tr-search'),
  said = $('tr-said'),
  lists = $('tr-lists'),
  codes = root.dataset.codes!.split(' '),
  files = new Map<string, Promise<Glossary>>();
const TITLES: Record<string, string> = {
  names: 'Names',
  landmarks: 'Names made of plain words',
  terms: 'Words of the world',
};
const english = (code: string): string => pick.querySelector<HTMLElement>(`[value="${code}"]`)!.dataset.english!;
const title = (id: string): string =>
  TITLES[id] ?? $<HTMLTemplateElement>('tr-words').content.querySelector(`[data-list="${id}"]`)?.textContent ?? id;

function open(code: string): Promise<Glossary> {
  let file = files.get(code);
  if (!file) {
    file = loading(
      `the ${english(code)} glossary`,
      fetch(`${root.dataset.files}${code}.json`).then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json() as Promise<{ glossary: Glossary }>;
      }),
    ).then((f) => f.glossary);
    file.catch(() => files.delete(code));
    files.set(code, file);
  }
  return file;
}
const everyList = (g: Glossary): [string, Words][] => [
  ['names', g.names],
  ['landmarks', g.landmarks],
  ['terms', g.terms],
  ...Object.entries(g.projects),
];
const inLanguage = (code: string, words: string): HTMLElement =>
  el('span', { lang: code, dir: 'auto', translate: 'no' }, words);

/** The same name in every language, under its row. */
async function everywhere(name: string, row: HTMLElement, button: HTMLElement): Promise<void> {
  const there = row.nextElementSibling;
  if (there?.classList.contains('tr-all')) {
    there.remove();
    button.setAttribute('aria-expanded', 'false');
    return;
  }
  button.setAttribute('aria-expanded', 'true');
  const cell = el('td', { colspan: '2' }, 'Looking it up…'),
    more = el('tr', { class: 'tr-all' }, cell);
  row.after(more);
  try {
    const all = await Promise.all(codes.map(open));
    const items = all.map((g, i) => {
      const spelled = everyList(g).flatMap(([, w]) =>
        Object.entries(w).filter(([a]) => sameName(a) === sameName(name)),
      );
      return el(
        'li',
        {},
        el('b', {}, english(codes[i])),
        ' ',
        spelled.length
          ? inLanguage(codes[i], [...new Set(spelled.map(([, b]) => b))].join(' · '))
          : el('i', {}, 'as in English, or not written down yet'),
      );
    });
    cell.replaceChildren(el('ul', {}, ...items));
  } catch {
    cell.textContent = 'The other languages didn’t load. Press the name twice to try again.';
  }
}

function table(code: string, g: Glossary, id: string, words: [string, string][]): HTMLElement {
  const body = el('tbody');
  for (const [name, spelling] of words) {
    const button = el('button', { type: 'button', 'aria-expanded': 'false', title: 'In every language' }, name),
      note = g.about[`${id}/${name}`],
      row = el(
        'tr',
        {},
        el('th', { scope: 'row' }, button),
        el('td', {}, inLanguage(code, spelling), ...(note ? [el('small', {}, note)] : [])),
      );
    button.addEventListener('click', () => void everywhere(name, row, button));
    body.append(row);
  }
  return el(
    'table',
    {},
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'English'), el('th', { scope: 'col' }, english(code)))),
    body,
  );
}
/** A part that folds. What is in it is written when it is first opened. */
function fold(name: string, unfolded: boolean, inside: () => Node[]): HTMLElement {
  const part = el('details', {}, el('summary', {}, name)) as HTMLDetailsElement;
  let written = false;
  const write = (): void => {
    if (!written && part.open) {
      written = true;
      part.append(...inside());
    }
  };
  part.open = unfolded;
  part.addEventListener('toggle', write);
  write();
  return part;
}
function ownRules(g: Glossary): Node[] {
  const lines = (what: string, words: Words): Node[] => {
    const all = Object.entries(words);
    return all.length
      ? [
          el('h4', {}, what),
          el('dl', {}, ...all.map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', { dir: 'auto' }, b)))),
        ]
      : [];
  };
  return [
    el('p', { dir: 'auto' }, g.rule),
    ...lines('How it speaks', g.register),
    ...lines('How things are written', g.formats),
    ...lines('Single words', g.notes),
    ...(g.keep_as_is.length
      ? [el('h4', {}, 'In Latin letters here'), el('p', { translate: 'no' }, g.keep_as_is.join(', '))]
      : []),
  ];
}

let turn = 0;
async function show(): Promise<void> {
  const mine = ++turn,
    code = pick.value,
    words = find.value.trim().toLowerCase();
  let g: Glossary;
  try {
    g = await open(code);
  } catch {
    if (mine === turn) said.textContent = 'The glossary didn’t load. Pick the language again to try once more.';
    return;
  }
  if (mine !== turn) return;
  const found = everyList(g)
      .map(([id, w]): [string, [string, string][]] => [
        id,
        Object.entries(w).filter(
          ([a, b]) => !words || a.toLowerCase().includes(words) || b.toLowerCase().includes(words),
        ),
      ])
      .filter(([, w]) => w.length),
    count = found.reduce((n, [, w]) => n + w.length, 0);
  said.textContent = `${count.toLocaleString('en')} ${count === 1 ? 'entry' : 'entries'}${words ? ' found' : ''} in ${english(code)}. Press a name to see it in every language.`;
  lists.replaceChildren(
    ...(words ? [] : [fold(`The rules of ${english(code)}`, true, () => ownRules(g))]),
    ...found.map(([id, w]) => fold(`${title(id)} (${w.length})`, !!words, () => [table(code, g, id, w)])),
  );
}

const asked = new URLSearchParams(location.search).get('language');
if (asked && codes.includes(asked)) pick.value = asked;
root.hidden = false;
pick.addEventListener('change', () => {
  const to = new URL(location.href);
  to.searchParams.set('language', pick.value);
  history.replaceState(null, '', to);
  void show();
});
let wait = 0;
find.addEventListener('input', () => {
  clearTimeout(wait);
  wait = window.setTimeout(() => void show(), 150);
});
// The first glossary is asked for when the reader gets near it.
const near = new IntersectionObserver(
  (seen) => {
    if (!seen.some((s) => s.isIntersecting)) return;
    near.disconnect();
    if (!turn) void show();
  },
  { rootMargin: '600px' },
);
near.observe(root);
