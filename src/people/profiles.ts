// What the World Lore says about its people, for the games that show a profile. The words are HusbandOutWorld's: this
// reads its page of the characters, in every language it has, and changes nothing (tools/profiles.ts).
import type { parseHTML } from 'linkedom';

export const PROFILE_FORMAT = 1;
export const KINDS = ['public', 'story', 'fact', 'size'] as const;
export interface Line {
  /** `public-1`, `story-2`, or the name of a fact, such as `race` or `speech`. The same in every language. */
  id: string;
  kind: (typeof KINDS)[number];
  /** What a fact is about, in words: "Race". */
  name?: string;
  text: string;
  /** It gives away something of the story, so a game shows it only when somebody asks for it. */
  spoiler?: true;
}
export interface Profile {
  /** The entry on husbandoutworld.com: /lore/characters/#<id>. */
  id: string;
  name: string;
  lines: Line[];
}
/** What a page in another language has: the name, and the lines that are translated. */
export interface Told {
  name: string;
  /** What each fact is about. */
  names: Record<string, string>;
  lines: Record<string, string>;
}

type Doc = ReturnType<typeof parseHTML>['document'];
/** Whom somebody is drawn to is nobody's business in a street. The rest of what is left out is said in crude words. */
const PRIVATE = ['attracted-to', 'drawn-to', 'fascinated-by', 'sexuality'];
const CRUDE =
  /\b(sex\w*|suck(ed|s|ing)? off|suck\w*|fuck\w*|orgy|orgies|poontang|pussy|cock|dick|penis|horny|bondage|dominatrix|sadis\w+|masochis\w+|prostitut\w*|whor\w*|brothel\w*|slut\w*|naked|nude|boob\w*|breasts?|tits|sausages?|erotic\w*|kink\w*|fetish\w*|masturbat\w*|porn\w*|twink|threesome\w*|seduc\w+|slept with|balls deep|cum|virgin\w*|grop\w*|make love|making love|in bed|lust\w*|moan\w*|tiny girls)\b/i;
const crude = (text: string): boolean => CRUDE.test(text);
/** A volume, an arc or a chapter: the line is about what happens in the books. Or it's what somebody keeps to themselves. */
const PLOT =
  /\b(Vols?|Volumes?|Arcs?|Books?|Chapters?)\.? ?\d|future books|spoiler|secret|no ?(one|body) knows|hid(es|den)\b|born male|original appearance/i;

const slug = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const words = (e: { textContent: string | null }): string => (e.textContent ?? '').replace(/\s+/g, ' ').trim();
const bare = (s: string): string => s.replace(/[\s:：]+$/, '');

/** Every line of an entry of the page, in its order. In English they are named; the other languages go by the order. */
function linesOf(entry: Element): { kind: Line['kind']; name?: string; text: string; own: boolean }[] {
  const out: { kind: Line['kind']; name?: string; text: string; own: boolean }[] = [],
    // What isn't translated yet is marked as English.
    own = (e: Element): boolean => !!e.closest('[lang="en"]') || !!e.querySelector('[lang="en"]');
  for (const p of entry.querySelectorAll('.layer.public > p:not(.src)'))
    out.push({ kind: 'public', text: words(p), own: own(p) });
  const notes = [...entry.children].find((e) => e.classList.contains('bts') && e.querySelector('.abridged-note'));
  for (const e of notes?.children ?? []) {
    if (e.tagName === 'P' && !/bts-label|abridged-note|src/.test(e.className))
      out.push({ kind: 'story', text: words(e), own: own(e) });
    if (e.tagName === 'UL' || e.tagName === 'OL')
      for (const li of e.children) {
        const about = li.firstElementChild?.tagName === 'STRONG' ? li.firstElementChild : null,
          name = about ? bare(words(about)) : undefined;
        if (name && words(li).startsWith(words(about!)))
          out.push({ kind: 'fact', name, text: words(li).slice(words(about!).length).trim(), own: own(li) });
        else out.push({ kind: 'story', text: words(li), own: own(li) });
      }
    if (e.tagName === 'TABLE') {
      const heads = [...e.querySelectorAll('th')].map(words);
      for (const tr of e.querySelectorAll('tbody tr'))
        out.push({
          kind: 'size',
          name: words(tr.children[0]!),
          text: [...tr.children]
            .slice(1)
            .map((td, i) => [heads[i + 1], words(td)])
            .filter(([, v]) => v && v !== '?')
            .map(([k, v]) => `${k}: ${v}`)
            .join('; '),
          own: false,
        });
    }
  }
  return out;
}
const entries = (doc: Doc): Element[] =>
  [...doc.querySelectorAll('section.entry[id]')].filter(
    (e) => e.querySelector('.abridged-note') && e.querySelector('.kin'),
  ) as Element[];

/** The profiles of the English page, and how many lines of each were left out. */
export function profilesOf(doc: Doc): { all: Profile[]; left: Record<string, string[]>; order: Map<string, string[]> } {
  const all: Profile[] = [],
    left: Record<string, string[]> = {},
    order = new Map<string, string[]>();
  for (const e of entries(doc)) {
    const had = new Map<string, number>(),
      ids: string[] = [],
      lines: Line[] = [];
    for (const l of linesOf(e)) {
      const base = l.kind === 'fact' ? slug(l.name!) : l.kind,
        n = (had.get(base) ?? 0) + 1,
        id = l.kind === 'fact' && n === 1 ? base : `${base}-${n}`;
      had.set(base, n);
      ids.push(id);
      if (!l.text) continue;
      if (PRIVATE.includes(base) || (l.kind !== 'public' && crude(l.text))) {
        (left[e.id] ??= []).push(id);
        continue;
      }
      const spoiler = l.kind === 'story' || (l.kind !== 'public' && PLOT.test(`${l.name} ${l.text}`));
      lines.push({
        id,
        kind: l.kind,
        ...(l.kind === 'fact' && { name: l.name }),
        text: l.text,
        ...(spoiler && { spoiler: true as const }),
      });
    }
    order.set(e.id, ids);
    if (lines.length) all.push({ id: e.id, name: words(e.querySelector('h3')!), lines });
  }
  return { all, left, order };
}
/** The same lines in another language. A page with other lines than the English one is an older one, and is refused. */
export function toldIn(doc: Doc, english: Profile[], order: Map<string, string[]>): Record<string, Told> {
  const out: Record<string, Told> = {},
    here = new Map(entries(doc).map((e) => [e.id, e]));
  for (const p of english) {
    const e = here.get(p.id),
      lines = e ? linesOf(e) : [],
      ids = order.get(p.id)!;
    if (!e || lines.length !== ids.length) throw new Error(`${p.id}: the page has other lines than the English one`);
    const mine = new Map(ids.map((id, i) => [id, lines[i]]));
    out[p.id] = {
      name: words(e.querySelector('h3')!),
      names: Object.fromEntries(p.lines.filter((l) => l.name).map((l) => [l.id, mine.get(l.id)!.name ?? l.name!])),
      lines: Object.fromEntries(p.lines.filter((l) => !mine.get(l.id)!.own).map((l) => [l.id, mine.get(l.id)!.text])),
    };
  }
  return out;
}
/** What is wrong with the files, without the page they come from. */
export function profileProblems(english: Profile[], told: Record<string, Record<string, Told>>): string[] {
  const out: string[] = [];
  for (const p of english) {
    const ids = p.lines.map((l) => l.id);
    if (new Set(ids).size !== ids.length) out.push(`${p.id}: has a line twice`);
    for (const l of p.lines) {
      if (l.kind !== 'public' && crude(l.text)) out.push(`${p.id}: "${l.id}" isn't for a profile`);
      if (l.kind === 'story' && !l.spoiler) out.push(`${p.id}: "${l.id}" gives the story away`);
      if (PRIVATE.some((x) => l.id.startsWith(x))) out.push(`${p.id}: "${l.id}" isn't for a profile`);
    }
    for (const [lang, all] of Object.entries(told))
      for (const id of Object.keys(all[p.id]?.lines ?? {}))
        if (!ids.includes(id)) out.push(`${lang}: ${p.id} has "${id}", which the English one doesn't`);
  }
  return out;
}
