// What keeps two open pull requests off each other's lines (CLAUDE.md, "Merge-friendly PRs"), and what a browser
// remembers about the layers. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { BY_YEAR, LAYERS, TABS, hiddenLayers, savedLayers } from '../src/atlas/layers.ts';

const read = (file: string): string => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const sorted = (all: string[]): string[] => [...all].sort((a, b) => (a < b ? -1 : Number(a > b)));

test('the layers and the tabs are written A to Z, and shown in their own order', () => {
  const [layers, tabs] = read('src/atlas/layers.ts')
    .split('export const TABS')
    .map((part) => [...part.matchAll(/^ {2}\{ id: '([^']+)'/gm)].map((m) => m[1]));
  assert.equal(layers.length, LAYERS.length);
  assert.equal(tabs.length, TABS.length);
  assert.deepEqual(layers, sorted(layers));
  assert.deepEqual(tabs, sorted(tabs));
  for (const all of [LAYERS, TABS]) assert.equal(new Set(all.map((l) => l.order)).size, all.length); // no two in one place
  assert.equal(TABS[0].id, 'layers');
  for (const id of BY_YEAR)
    assert.ok(
      TABS.some((t) => t.id === id),
      id,
    );
});

test('the tables of README.md and AI-DISCLOSURE.md are A to Z by their first column', () => {
  for (const file of ['README.md', 'AI-DISCLOSURE.md']) {
    const tables = read(file).match(/(?:^\|.*\n)+/gm) ?? [];
    assert.ok(tables.length, file);
    for (const table of tables) {
      const names = table
        .trim()
        .split('\n')
        .slice(2)
        .map((row) => row.split('|')[1].replace(/\]\([^)]*\)/g, ''))
        .map((name) =>
          name
            .toLowerCase()
            .replace(/[^a-z0-9 ]/g, '')
            .trim(),
        );
      assert.deepEqual(names, sorted(names), file);
    }
  }
});

test('no rules file is left out: one with "paths:" at the top is skipped in some sessions', () => {
  for (const file of fs.readdirSync(new URL('../.claude/rules/', import.meta.url)))
    assert.match(read(`.claude/rules/${file}`), /^# /, file);
});

const HIDDEN_AT_FIRST = [
  'banners',
  'creatures',
  'danger',
  'districts',
  'economy',
  'elevation',
  'factions',
  'lands',
  'mail-ways',
  'measures',
  'models',
  'numbers',
  'roads',
  'shops',
  'small-roads',
  'trip-planner',
  'water',
  'zones',
];

/** The layers that only other websites have are never on here. */
const here = (off: Set<string>): string[] =>
  [...off].filter((id) => !LAYERS.find((l) => l.id === id)?.elsewhere).sort();

/** The layers that came after the old way to save them: a browser that kept that knows nothing about them. */
const LATER = ['elevation', 'mail-ways', 'models', 'numbers', 'shops', 'trip-planner'];

test('a browser finds its layers as it left them, also from before they were saved by name', () => {
  assert.deepEqual([...hiddenLayers()].sort(), HIDDEN_AT_FIRST);
  for (const off of [['zones'], ['cities', 'danger', 'weather'], []])
    assert.deepEqual(here(hiddenLayers(savedLayers(new Set(off)))), off);
  // Until 2026-12-26: the ones that were off, and a word each for the factions and the danger.
  assert.deepEqual(here(hiddenLayers({ hidden: ['cities', 'danger'], factions: true, danger: false })), [
    'cities',
    'danger',
    ...LATER,
  ]);
  assert.deepEqual(here(hiddenLayers({ hidden: ['zones'] })), ['danger', 'factions', 'zones', ...LATER].sort());
  // A layer that came later is as its own line says.
  assert.ok(!hiddenLayers({ layers: { zones: true } }).has('zones'));
  assert.ok(hiddenLayers({ layers: { zones: true } }).has('danger'));
  assert.ok(!hiddenLayers({ layers: { zones: true } }).has('weather'));
});
