// The profiles of the World Lore's people (people/profiles/), and how a page of husbandoutworld.com is read. `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { profileProblems, type Profile, type Told } from '../src/people/profiles.ts';

const DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'people', 'profiles'),
  read = <T>(lang: string): T => JSON.parse(fs.readFileSync(path.join(DIR, `${lang}.json`), 'utf8')) as T,
  { people } = read<{ people: Profile[] }>('en'),
  others = fs
    .readdirSync(DIR)
    .map((f) => path.basename(f, '.json'))
    .filter((l) => l !== 'en'),
  told = Object.fromEntries(
    others.map((l) => [
      l,
      Object.fromEntries(read<{ people: (Told & { id: string })[] }>(l).people.map(({ id, ...t }) => [id, t])),
    ]),
  );

test('there are 15 languages, and every line in them belongs to somebody', () => {
  assert.equal(others.length, 14);
  assert.deepEqual(profileProblems(people, told), []);
});

test('whom somebody is drawn to is in no language', () => {
  const PRIVATE = /attract|drawn-to|fascinated|sexuality/;
  for (const p of people) for (const l of p.lines) assert.doesNotMatch(l.id, PRIVATE, p.id);
  for (const l of others)
    for (const [id, t] of Object.entries(told[l]))
      for (const k of [...Object.keys(t.lines), ...Object.keys(t.names)]) assert.doesNotMatch(k, PRIVATE, `${l} ${id}`);
});

test('the public description is never a spoiler, and what happened to somebody can be', () => {
  const lines = people.flatMap((p) => p.lines);
  assert.ok(lines.filter((l) => l.kind === 'public').every((l) => !l.spoiler));
  assert.ok(lines.some((l) => l.kind === 'story' && l.spoiler));
});
