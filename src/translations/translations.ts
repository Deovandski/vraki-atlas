// The rules for translating every project of #HusbandOutWorld, and how each name is spelled in each language
// (translations/README.md). No screen code and no files here: tools/translations.ts reads them.

/** ruled: Deovandski said it. written: the projects' own rules said it already. practice: the translations already do
 *  it, and nobody has ruled on it. proposed: it waits for Deovandski. */
export const BASES = ['ruled', 'written', 'practice', 'proposed'] as const;
export type Basis = (typeof BASES)[number];

export interface Rule {
  id: string;
  group: string;
  title: string;
  rule: string;
  basis: Basis;
  source: string;
  /** Only for these projects. */
  for?: string[];
}
export interface Language {
  code: string;
  name: string;
  english: string;
  variant: string;
  /** How a coined name is written: by sound in the language's own script, or as in English. */
  names: 'sound' | 'latin';
  dir?: 'rtl';
}
export interface Project {
  id: string;
  name: string;
  repo: string;
  /** The lists of words that it needs besides names, landmarks and terms: keys of `projects` in a glossary. */
  words: string[];
  keep_as_is: string[];
}
export interface Rules {
  format: number;
  _about: string[];
  groups: { id: string; name: string }[];
  rules: Rule[];
  languages: Language[];
  keep_as_is: string[];
  words: { id: string; about: string }[];
  projects: Project[];
}
export interface Question {
  id: string;
  /** Deovandski when only his word decides it, translators when it is about one language. */
  who: 'Deovandski' | 'translators';
  languages: string[];
  /** While it is open, this name may have two spellings in those languages. */
  name?: string;
  /** The entries that the question is about, when a program has to leave them as they are until then. */
  names?: string[];
  says: string;
  link?: string;
}
export type Words = Record<string, string>;
export interface Glossary {
  format: number;
  language: string;
  rule: string;
  register: Words;
  formats: Words;
  notes: Words;
  keep_as_is: string[];
  names: Words;
  landmarks: Words;
  terms: Words;
  projects: Record<string, Words>;
  /** What to know about an entry, by "<list>/<entry>". */
  about: Words;
}
export interface Everything {
  rules: Rules;
  questions: Question[];
  /** Entries that no page of the Atlas shows. */
  behind: string[];
  glossaries: Record<string, Glossary>;
}

export const FORMAT = 1;
/** The lists that every project reads, in the order in which a name is looked up. */
export const LISTS = ['names', 'landmarks', 'terms'] as const;

/** An entry without what is in brackets at its end: "balls (currency)" is about "balls". */
export const core = (name: string): string => name.replace(/\s*\([^()]*\)$/, '');
/** Two entries about the same thing have the same one, whatever their capitals and with or without "The". */
export const sameName = (name: string): string => core(name).toLowerCase().replace(/^the /, '').replace(/’/g, "'");

/** A to Z, without a look at capitals and signs. The same everywhere, so that a file never changes its order. */
const letters = (s: string): string => s.toLowerCase().replace(/[^0-9a-z ]/g, '');
export function byName(a: string, b: string): number {
  const x = letters(a),
    y = letters(b);
  return x < y ? -1 : x > y ? 1 : a < b ? -1 : a > b ? 1 : 0;
}
const sorted = (words: Words): Words => Object.fromEntries(Object.entries(words).sort(([a], [b]) => byName(a, b)));

/** Every list of a glossary by its key in `about`: names, landmarks, terms, campaign… */
export const listsOf = (g: Glossary): [string, Words][] => [
  ...LISTS.map((l): [string, Words] => [l, g[l]]),
  ...Object.entries(g.projects),
];

/** The glossary in its one shape: the keys in their order, and every list from A to Z. */
export const tidy = (g: Glossary): Glossary => ({
  format: g.format,
  language: g.language,
  rule: g.rule,
  register: sorted(g.register),
  formats: sorted(g.formats),
  notes: sorted(g.notes),
  keep_as_is: [...g.keep_as_is].sort(byName),
  names: sorted(g.names),
  landmarks: sorted(g.landmarks),
  terms: sorted(g.terms),
  projects: Object.fromEntries(
    Object.entries(g.projects)
      .sort(([a], [b]) => byName(a, b))
      .map(([id, words]) => [id, sorted(words)]),
  ),
  about: sorted(g.about),
});

/** New spellings from a batch, for `npm run translations -- --add`. */
export interface Batch {
  /** names, landmarks, terms, or a list of words of one project. */
  list: string;
  /** Only in Behind The Scenes or in a volume that isn't published. */
  behind?: boolean;
  languages: Record<string, Words>;
}
/** Puts a batch into the glossaries, and says what it couldn't: an entry never changes its spelling this way. */
export function add(all: Everything, batch: Batch): string[] {
  const wrong: string[] = [];
  if (!(LISTS as readonly string[]).includes(batch.list) && !all.rules.words.some((w) => w.id === batch.list))
    return [`There is no list called "${batch.list}".`];
  for (const [code, words] of Object.entries(batch.languages)) {
    const g = all.glossaries[code] as Glossary | undefined;
    if (!g) {
      wrong.push(`There is no language "${code}".`);
      continue;
    }
    const list = (LISTS as readonly string[]).includes(batch.list)
      ? g[batch.list as (typeof LISTS)[number]]
      : (g.projects[batch.list] ??= {});
    for (const [name, spelling] of Object.entries(words)) {
      const there = listsOf(g).find(([, w]) => name in w);
      if (there && there[1][name] !== spelling)
        wrong.push(
          `${code}: ${name} is ${there[1][name]} already, under ${there[0]}. It wasn't changed to ${spelling}.`,
        );
      else if (!there) list[name] = spelling;
      if (batch.behind && !there && !all.behind.includes(name)) all.behind.push(name);
    }
  }
  return wrong;
}

const escaped = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** What a page may show of a glossary: nothing that is Behind The Scenes, in an entry or in a note. */
export function shown(g: Glossary, behind: string[]): { glossary: Glossary; hidden: number } {
  const secret = new Set(behind),
    // A note that only uses an ordinary word of the list gives nothing away: two words or more, or one coined name.
    words = behind.filter((n) => /^\p{Lu}/u.test(n) || n.includes(' ')).map((n) => escaped(core(n))),
    tells = words.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${words.join('|')})(?![\\p{L}\\p{N}])`, 'u') : /(?!)/,
    open = (w: Words): Words =>
      Object.fromEntries(
        Object.entries(w).filter(
          ([a, b]) => !secret.has(a) && !secret.has(a.slice(a.indexOf('/') + 1)) && !tells.test(a) && !tells.test(b),
        ),
      ),
    list = (w: Words): Words => Object.fromEntries(Object.entries(w).filter(([a]) => !secret.has(a)));
  const glossary: Glossary = {
    ...g,
    register: open(g.register),
    formats: open(g.formats),
    notes: open(g.notes),
    names: list(g.names),
    landmarks: list(g.landmarks),
    terms: list(g.terms),
    projects: Object.fromEntries(Object.entries(g.projects).map(([id, w]) => [id, list(w)])),
    about: open(g.about),
  };
  const count = (x: Glossary): number => listsOf(x).reduce((n, [, w]) => n + Object.keys(w).length, 0);
  return { glossary, hidden: count(g) - count(glossary) };
}
