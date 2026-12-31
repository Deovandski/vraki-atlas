// What is wrong with the translation rules and the glossaries, in words. tools/translations.ts gives it the files.
import {
  BASES,
  byName,
  FORMAT,
  LISTS,
  listsOf,
  sameName,
  type Everything,
  type Glossary,
  type Language,
} from './translations.ts';

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const twice = (ids: string[]): string[] => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];

function ruleProblems({ rules: r, questions, glossaries }: Everything): string[] {
  const wrong: string[] = [],
    has = (all: { id: string }[], id: string): boolean => all.some((x) => x.id === id),
    codes = r.languages.map((l) => l.code);
  if (r.format !== FORMAT) wrong.push(`rules.json has format ${r.format}, and this reads format ${FORMAT}.`);
  for (const [what, ids] of [
    ['rule', r.rules.map((x) => x.id)],
    ['group', r.groups.map((x) => x.id)],
    ['language', codes],
    ['list of words', r.words.map((x) => x.id)],
    ['project', r.projects.map((x) => x.id)],
    ['question', questions.map((x) => x.id)],
  ] as const) {
    for (const id of twice([...ids])) wrong.push(`The ${what} "${id}" is there twice.`);
    for (const id of ids) if (!ID.test(id)) wrong.push(`The ${what} "${id}" has an id with something odd in it.`);
  }
  for (const x of r.rules) {
    if (!has(r.groups, x.group)) wrong.push(`The rule ${x.id} is in the group "${x.group}", which isn't there.`);
    if (!(BASES as readonly string[]).includes(x.basis)) wrong.push(`The rule ${x.id} has the basis "${x.basis}".`);
    if (!x.title || !x.rule) wrong.push(`The rule ${x.id} says nothing.`);
    if (!x.source && x.basis !== 'proposed') wrong.push(`The rule ${x.id} is ${x.basis}, but has no source.`);
    for (const p of x.for ?? [])
      if (!has(r.projects, p)) wrong.push(`The rule ${x.id} is for "${p}", which isn't a project.`);
  }
  for (const p of r.projects)
    for (const w of p.words) if (!has(r.words, w)) wrong.push(`${p.name} reads the words "${w}", which aren't there.`);
  for (const q of questions) {
    for (const n of q.names ?? [])
      if (!q.languages.some((l) => glossaries[l] && LISTS.some((list) => n in glossaries[l][list])))
        wrong.push(`The question ${q.id} names ${n}, which no glossary of its languages has.`);
    if (!q.says) wrong.push(`The question ${q.id} asks nothing.`);
    if (!['Deovandski', 'translators'].includes(q.who)) wrong.push(`The question ${q.id} is for "${q.who}".`);
    for (const l of q.languages)
      if (!codes.includes(l)) wrong.push(`The question ${q.id} is about "${l}", which isn't a language.`);
  }
  for (const c of codes)
    if (!(c in glossaries)) wrong.push(`${c} has no glossary: translations/glossary/${c}.json isn't there.`);
  for (const c of Object.keys(glossaries))
    if (!codes.includes(c)) wrong.push(`glossary/${c}.json is of no language in rules.json.`);
  return wrong;
}

/** Letters of A to Z in a language that has its own script. Roman numerals and what stays as it is are fine. */
function latin(spelling: string, keep: string[]): boolean {
  let rest = spelling;
  for (const k of keep) rest = rest.replaceAll(k, '');
  return /[A-Za-z]{2,}/.test(rest.replace(/\b[IVX]+\b/g, ''));
}

function glossaryProblems(all: Everything, language: Language, g: Glossary): string[] {
  const code = language.code,
    wrong: string[] = [],
    say = (what: string): void => void wrong.push(`${code}: ${what}`),
    asked = new Set(all.questions.filter((q) => q.name && q.languages.includes(code)).map((q) => sameName(q.name!))),
    keep = [...all.rules.keep_as_is, ...g.keep_as_is, 'PPs'];
  if (g.format !== FORMAT) say(`has format ${g.format}, and this reads format ${FORMAT}.`);
  if (g.language !== code) say(`says that it is "${g.language}".`);
  if (!g.rule) say('has no rule for its names.');

  for (const [where, words] of [
    ...listsOf(g),
    ['register', g.register],
    ['formats', g.formats],
    ['notes', g.notes],
    ['about', g.about],
  ] as [string, Record<string, string>][]) {
    const keys = Object.keys(words);
    keys.forEach((k, i) => {
      if (i && byName(keys[i - 1], k) >= 0)
        say(`${where} › ${k} isn't in its place from A to Z. Run npm run translations.`);
      if (typeof words[k] !== 'string' || !words[k].trim()) say(`${where} › ${k} has no words.`);
    });
  }
  for (const id of Object.keys(g.projects))
    if (!all.rules.words.some((w) => w.id === id)) say(`has words for "${id}", which rules.json doesn't list.`);
  const lists = Object.fromEntries(listsOf(g));
  for (const key of Object.keys(g.about)) {
    const at = key.indexOf('/');
    if (!lists[key.slice(0, at)]?.[key.slice(at + 1)]) say(`has a note about "${key}", which isn't there.`);
  }

  // One thing has one spelling. Brackets at the end of an entry tell two things with the same name apart.
  const spelled = new Map<string, [string, string]>();
  for (const [where, words] of listsOf(g))
    for (const [name, spelling] of Object.entries(words)) {
      if (/^unchanged/i.test(spelling)) say(`${where} › ${name} has a remark in place of a spelling.`);
      if (language.names === 'sound' && /\([^)]*[a-z]{3,}[^)]*\)/.test(spelling))
        say(`${where} › ${name} has a remark inside its spelling. It goes under "about".`);
      if (language.names === 'sound' && where === 'names' && latin(spelling, keep))
        say(`names › ${name} is in Latin letters: ${spelling}.`);
      if (/\([^()]*\)$/.test(name) || asked.has(sameName(name)) || where === 'dnd5e') continue;
      const id = name.toLowerCase().replace(/’/g, "'"),
        other = spelled.get(id);
      if (other && other[1].toLowerCase() !== spelling.toLowerCase())
        say(`${name} is ${other[1]} under ${other[0]}, and ${spelling} under ${where}.`);
      else spelled.set(id, [where, spelling]);
    }
  return wrong;
}

export function problems(all: Everything): string[] {
  const wrong = ruleProblems(all);
  for (const l of all.rules.languages)
    if (l.code in all.glossaries) wrong.push(...glossaryProblems(all, l, all.glossaries[l.code]));
  const known = new Set(
    Object.values(all.glossaries).flatMap((g) => [
      ...listsOf(g).flatMap(([, w]) => Object.keys(w)),
      ...Object.keys(g.formats),
    ]),
  );
  all.behind.forEach((name, i) => {
    if (i && byName(all.behind[i - 1], name) >= 0)
      wrong.push(`behind-the-scenes.json: ${name} isn't in its place from A to Z.`);
    if (!known.has(name)) wrong.push(`behind-the-scenes.json: ${name} is in no glossary.`);
  });
  return wrong;
}
