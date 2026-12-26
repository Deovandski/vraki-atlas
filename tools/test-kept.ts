// Settings › Master reset removes what starts with PREFIX, so everything the site keeps has to.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import * as kept from '../src/lib/kept.ts';
import { STORAGE_KEY, WELCOME_KEY } from '../src/lib/site.ts';

const root = new URL('../', import.meta.url);

test('everything kept in the browser starts with the prefix that Master reset removes, and is in PRIVACY.md', () => {
  const policy = fs.readFileSync(new URL('PRIVACY.md', root), 'utf8');
  for (const key of [kept.WORK_KEY, kept.LOOK_KEY, kept.FACTS_KEY, STORAGE_KEY, WELCOME_KEY]) {
    assert.ok(key.startsWith(kept.PREFIX), key);
    assert.ok(policy.includes(`\`${key}\``), `${key} is in PRIVACY.md`);
  }
});

test('nothing is kept in a way that Master reset does not know', () => {
  const src = new URL('src/', root);
  for (const file of fs.readdirSync(src, { recursive: true, encoding: 'utf8' })) {
    if (!/\.(ts|astro)$/.test(file)) continue;
    const text = fs.readFileSync(new URL(file.replaceAll('\\', '/'), src), 'utf8');
    assert.doesNotMatch(text, /indexedDB|document\.cookie\s*=/, file);
  }
});
