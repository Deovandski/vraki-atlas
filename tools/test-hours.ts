// The opening hours (shops/hours.json). Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkHours, isOpen, openWords, type Hours } from '../src/shops/hours.ts';
import { layouts, shops } from './shops.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  read = <T>(...at: string[]): T => JSON.parse(fs.readFileSync(path.join(ROOT, ...at), 'utf8')) as T,
  all = read<Hours>('shops', 'hours.json'),
  towns = Object.keys(layouts()),
  week = read<{ week: { id: string }[] }>('world', 'calendar.json').week.map((d) => d.id),
  problems = (change: (h: Hours) => void): string => {
    const h = structuredClone(all);
    change(h);
    return checkHours(h, shops(), towns, week).join(' ');
  };

test('the hours fit the shops, the towns and the calendar, and a mistake is noticed', () => {
  assert.equal(
    problems(() => {}),
    '',
  );
  assert.match(
    problems((h) => void (h.hours[0].from = 7)),
    /Sunnalow doesn't start at 7/,
  );
  assert.match(
    problems((h) => void (h.hours[0].rest = false)),
    /one line has the "rest"/,
  );
  assert.match(
    problems((h) => void h.hours[0].types.push('baker', 'wizard')),
    /no type of shop wizard.*baker has two/,
  );
  assert.match(
    problems((h) => void (h.towns[0].town = 'atlantis')),
    /no town atlantis/,
  );
  assert.match(
    problems((h) => void (h.weekend_day = 'sunday')),
    /no day sunday/,
  );
  assert.match(
    problems((h) => void (h.towns[0].source = '')),
    /whose word/,
  );
});
test('what is open when, as Deovandski ruled', () => {
  const open = (type: string, hour: number, day = 'tollday', town = 'forway') => isOpen(all, type, town, day, hour);
  assert.deepEqual(
    [5.9, 6, 17.9, 18].map((h) => open('blacksmith', h)),
    [false, true, true, false],
  );
  assert.deepEqual(
    [4, 4.5, 18].map((h) => open('baker', h)),
    [false, true, false],
  );
  assert.deepEqual(
    [10, 10.5, 23.9, 0].map((h) => open('tavern', h)),
    [false, true, true, false],
  );
  assert.ok(open('inn', 3) && open('inn', 3, 'forrday') && open('restaurant', 12, 'forrday'));
  assert.ok(!open('market', 12, 'forrday') && !open('baker', 12, 'forrday', 'sanbi'));
  assert.ok(open('market', 12, 'forrday', 'tolerideme'));
  assert.equal(openWords(all, 'restaurant'), 'Open from Sunnihigh to Monnolow (10:30 to midnight).');
  assert.equal(openWords(all, 'inn'), 'It never closes.');
});
