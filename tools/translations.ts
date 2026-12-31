// The translation rules and the glossaries of every project of #HusbandOutWorld (translations/README.md).
//
//   npm run translations                      puts every list from A to Z, and says what is wrong
//   npm run translations -- --check           writes nothing, and fails when anything is wrong
//   npm run translations -- --add <file>      adds the new spellings of a batch
//   npm run translations -- --of "Soul Wood"  says how a name is spelled in every language
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { problems } from '../src/translations/check.ts';
import {
  add,
  byName,
  listsOf,
  sameName,
  tidy,
  type Batch,
  type Everything,
  type Glossary,
  type Question,
  type Rules,
} from '../src/translations/translations.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const TRANSLATIONS = path.join(ROOT, 'translations');
const at = (file: string): string => path.join(TRANSLATIONS, file);
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;
interface Behind {
  _about: string[];
  names: string[];
}

export function translations(): Everything {
  return {
    rules: read<Rules>(at('rules.json')),
    questions: read<{ questions: Question[] }>(at('questions.json')).questions,
    behind: read<Behind>(at('behind-the-scenes.json')).names,
    glossaries: Object.fromEntries(
      fs
        .readdirSync(at('glossary'))
        .filter((f) => f.endsWith('.json'))
        .sort()
        .map((f) => [f.slice(0, -5), read<Glossary>(at(`glossary/${f}`))]),
    ),
  };
}
function write(all: Everything): void {
  const put = (file: string, data: unknown): void => fs.writeFileSync(at(file), JSON.stringify(data, null, 1) + '\n');
  for (const [code, g] of Object.entries(all.glossaries)) put(`glossary/${code}.json`, tidy(g));
  put('behind-the-scenes.json', { ...read<Behind>(at('behind-the-scenes.json')), names: [...all.behind].sort(byName) });
}

function main(): void {
  const [what, value] = process.argv.slice(2);
  if (what && !['--check', '--add', '--of'].includes(what))
    throw new Error(`There is no ${what}. See the top of tools/translations.ts.`);
  if (['--add', '--of'].includes(what) && !value) throw new Error(`${what} needs something after it.`);
  let all = translations();
  if (what === '--of') {
    for (const l of all.rules.languages)
      for (const [list, words] of listsOf(all.glossaries[l.code]))
        for (const [name, spelling] of Object.entries(words))
          if (sameName(name) === sameName(value)) console.log(`${l.code}  ${spelling}  (${list} › ${name})`);
    return;
  }
  const wrong = what === '--add' ? add(all, read<Batch>(path.resolve(value))) : [];
  if (what !== '--check') {
    write(all);
    all = translations();
  }
  wrong.push(...problems(all));
  for (const w of wrong) console.error(w);
  const spellings = Object.values(all.glossaries).reduce(
    (n, g) => n + listsOf(g).reduce((m, [, w]) => m + Object.keys(w).length, 0),
    0,
  );
  console.log(
    `${all.rules.rules.length} rules, ${all.rules.languages.length} languages, ${spellings} spellings, ${all.questions.length} open questions.`,
  );
  if (wrong.length) {
    console.error(`${wrong.length} to put right.`);
    process.exitCode = 1;
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
