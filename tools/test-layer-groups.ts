// The groups of the layers (src/atlas/layer-groups.ts): every layer has a place, and switching a group, a colour or a
// ready-made set does what it says. Run with `npm test`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COLOURS,
  GROUPS,
  NEAR,
  SETS,
  SHORT,
  UNDER,
  hiddenBy,
  isOn,
  layersOf,
  switchColour,
  switchGroup,
} from '../src/atlas/layer-groups.ts';
import { BY_YEAR, LAYERS, hiddenLayers } from '../src/atlas/layers.ts';

const ids = new Set(LAYERS.map((l) => l.id));

test('every layer stands in one group, and no group is empty', () => {
  const shown = GROUPS.flatMap((g) => layersOf(g.id).map((l) => l.id));
  assert.deepEqual(shown.sort(), [...ids].sort());
  for (const { id } of GROUPS) assert.ok(layersOf(id).length, id);
});

test('what is said about a layer is about one that exists', () => {
  for (const id of [...Object.keys(NEAR), ...Object.keys(SHORT), ...Object.entries(UNDER).flat()])
    assert.ok(ids.has(id), id);
  for (const { id, layers } of SETS) for (const layer of layers) assert.ok(ids.has(layer), `${id}: ${layer}`);
  for (const id of BY_YEAR) assert.ok(COLOURS.includes(id), id);
  for (const [id, over] of Object.entries(UNDER)) {
    const group = (it: string) => LAYERS.find((l) => l.id === it)!.group;
    assert.equal(group(id), group(over), id);
  }
});

test('no set turns on two colours, or a layer that the Atlas doesn’t offer', () => {
  for (const { id, layers } of SETS) {
    assert.ok(layers.filter((l) => COLOURS.includes(l)).length <= 1, id);
    for (const layer of layers) assert.ok(!LAYERS.find((l) => l.id === layer)!.elsewhere, `${id}: ${layer}`);
  }
});

test('a new browser has the usual set, and a set is on once it was chosen', () => {
  assert.ok(isOn(SETS[0], { hidden: hiddenLayers(), detail: 'pixel' }));
  for (const set of SETS) {
    const now = { hidden: hiddenBy(set), detail: set.detail as string };
    assert.deepEqual(
      SETS.filter((s) => isOn(s, now)).map((s) => s.id),
      [set.id],
    );
  }
  // Another kind of picture than Pixel (AI) is still a set with pictures.
  assert.ok(isOn(SETS[0], { hidden: hiddenLayers(), detail: 'pixel-illustrators' }));
});

test('a group that was switched off comes back as it was', () => {
  const all = ['roads', 'numbers', 'small-roads', 'measures'],
    hidden = new Set(['numbers', 'measures']);
  const was = switchGroup(all, hidden, undefined);
  assert.deepEqual([...hidden].sort(), [...all].sort());
  assert.equal(switchGroup(all, hidden, was), undefined);
  assert.deepEqual([...hidden].sort(), ['measures', 'numbers']);
});

test('a group that was never on gets what a new browser has, or everything', () => {
  const places = ['cities', 'districts'],
    ways = ['roads', 'small-roads'],
    hidden = new Set([...places, ...ways]);
  switchGroup(places, hidden, undefined);
  switchGroup(ways, hidden, undefined);
  assert.deepEqual([...hidden], ['districts']);
});

test('one colour at a time, unless more were asked for', () => {
  const hidden = new Set(COLOURS);
  switchColour('zones', true, hidden, false);
  switchColour('water', true, hidden, false);
  assert.deepEqual(
    COLOURS.filter((id) => !hidden.has(id)),
    ['water'],
  );
  switchColour('zones', true, hidden, true);
  assert.ok(!hidden.has('zones') && !hidden.has('water'));
  switchColour('water', false, hidden, false);
  assert.ok(!hidden.has('zones') && hidden.has('water'));
});
