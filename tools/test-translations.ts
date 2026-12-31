// The translation rules and the glossaries (translations/): nothing is wrong with them, a mistake is noticed, and the
// website shows nothing that is only Behind The Scenes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { problems } from '../src/translations/check.ts';
import { add, byName, core, sameName, shown, tidy, type Everything } from '../src/translations/translations.ts';
import { translations } from './translations.ts';

const all = translations();
const broken = (change: (all: Everything) => void): string[] => {
  const copy = structuredClone(all);
  change(copy);
  return problems(copy);
};
const says = (wrong: string[], words: string): void =>
  assert.ok(
    wrong.some((w) => w.includes(words)),
    `Nothing said "${words}": ${wrong.join(' ') || 'all was well'}`,
  );

test('nothing is wrong with the rules and the glossaries', () => assert.deepEqual(problems(all), []));

test('a mistake in the rules is noticed', () => {
  says(
    broken((x) => void (x.rules.rules[1].id = x.rules.rules[0].id)),
    'is there twice',
  );
  says(
    broken((x) => void (x.rules.rules[0].group = 'nowhere')),
    "which isn't there",
  );
  says(
    broken((x) => void (x.rules.rules[0].source = '')),
    'but has no source',
  );
  says(
    broken((x) => void (x.rules.projects[0].words = ['nothing'])),
    "which aren't there",
  );
  says(
    broken((x) => void delete x.glossaries.ja),
    'ja has no glossary',
  );
});

test('a mistake in a glossary is noticed', () => {
  says(
    broken((x) => void (x.glossaries.ja.landmarks.Sanbi = '別の名前')),
    'Sanbi is',
  );
  says(
    broken((x) => void (x.glossaries.ja.names.Zzz = 'Zzz')),
    'is in Latin letters',
  );
  says(
    broken((x) => void (x.glossaries.ja.names.Zzz = 'ズズ (a remark)')),
    'has a remark inside its spelling',
  );
  says(
    broken((x) => void (x.glossaries.ja.about['names/Nobody at all'] = 'A note.')),
    "which isn't there",
  );
  says(
    broken((x) => void (x.glossaries.ja.names.Aaa = 'アアア')),
    "isn't in its place",
  );
});

test('entries that say one name in two ways are noticed', () => {
  says(
    broken((x) => void (x.glossaries.zh.terms['Sigil Rings'] = '西吉尔环')),
    'Sigil Rings is',
  );
  says(
    broken((x) => void (x.glossaries.ar.projects.campaign['Nari Worm'] = 'دودة ناري')),
    'Nari Worm is',
  );
  says(
    broken((x) => void delete x.glossaries.zh.about['campaign/Three Smart Ladies']),
    'Three Smart Ladies is',
  );
  says(
    broken((x) => void (x.glossaries.pt.landmarks['Prosperity Treaty’s Heroes - Part I'] = 'Tratado’s Heroes')),
    'only half translated',
  );
});

test('an open question lets a name have two spellings, and only then', () => {
  assert.ok(all.questions.some((q) => q.id === 'storm-create-ar'));
  says(
    broken((x) => void (x.questions = x.questions.filter((q) => q.id !== 'storm-create-ar'))),
    'Storm Create is',
  );
});

test('a batch adds what is new and changes nothing that is there', () => {
  const copy = structuredClone(all),
    wrong = add(copy, {
      list: 'names',
      behind: true,
      languages: { ja: { 'New Name': 'ニューネーム', Sanbi: 'ちがう' }, xx: { a: 'b' } },
    });
  assert.equal(copy.glossaries.ja.names['New Name'], 'ニューネーム');
  assert.equal(copy.glossaries.ja.names.Sanbi, all.glossaries.ja.names.Sanbi);
  assert.ok(copy.behind.includes('New Name') && !copy.behind.includes('Sanbi'));
  assert.equal(wrong.length, 2);
  copy.glossaries.ja = tidy(copy.glossaries.ja);
  copy.behind.sort(byName);
  assert.deepEqual(problems(copy), []);
});

test('the website shows nothing that is Behind The Scenes', () => {
  const secret = all.behind.filter((n) => core(n).includes(' '));
  assert.ok(secret.length > 50);
  for (const [code, g] of Object.entries(all.glossaries)) {
    const { glossary, hidden } = shown(g, all.behind),
      text = JSON.stringify(glossary);
    assert.ok(hidden > 0, code);
    for (const name of secret) assert.ok(!text.includes(JSON.stringify(name)), `${code} shows ${name}`);
    assert.ok(!('Vol 4 chapters' in glossary.formats), code);
  }
});

test('brackets and "The" don\'t make another name', () => {
  assert.equal(core('balls (currency)'), 'balls');
  assert.equal(sameName('The Soul Wood'), sameName('soul wood'));
});
