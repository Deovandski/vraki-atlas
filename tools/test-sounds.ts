// The sound library, the facts under it, and what each place sounds like. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { factProblems, libraryProblems, playable } from '../src/sounds/check.ts';
import { heardText } from '../src/sounds/heard.ts';
import { facts, heard, layouts, library, measured, problems, seconds, SOUNDS } from './sounds.ts';
import { worldFiles } from './world.ts';

const told = facts(),
  all = heard(),
  town = (id: string) => all.towns.find((t) => t.id === id)!,
  zone = (id: string) => all.zones.find((z) => z.id === id)!;

/** Each word has to be in one of the lines. */
const says = (wrong: string[], words: string[]): void => {
  for (const word of words)
    assert.ok(
      wrong.some((w) => w.includes(word)),
      `${word} is not in:\n${wrong.join('\n')}`,
    );
};

test('nothing is wrong, and heard.json is up to date', () => {
  assert.deepEqual(problems(), []);
  assert.equal(fs.readFileSync(path.join(SOUNDS, 'made', 'heard.json'), 'utf8'), heardText(all));
});

test('a mistake in the library is noticed', () => {
  const list = library(),
    { files } = measured();
  Object.assign(list.sounds[0], {
    licence: 'mine',
    source: 'nowhere',
    kind: 'noise',
    author: '',
    plays: ['voices/a/b'],
  });
  list.sounds[1].sha256 = '0';
  list.sounds[2].seconds += 1;
  list.sounds[3].file = 'files/gone.ogg';
  [list.sounds[5], list.sounds[6]] = [list.sounds[6], list.sounds[5]];
  const lost = list.sounds.pop()!;
  says(libraryProblems(list, files, playable(told)), [
    'the licence "mine"',
    'comes from "nowhere"',
    'the kind "noise"',
    'has no author',
    'voices/a/b',
    'other bytes',
    'seconds long',
    "files/gone.ogg isn't there",
    'A to Z',
    `${lost.file} isn't in sounds.json`,
  ]);
});

test('a sound from elsewhere has to be free for everything', () => {
  const list = library(),
    { files } = measured(),
    wrong = () => libraryProblems(list, files, playable(told));
  list.sources.push({ id: 'elsewhere', name: 'Elsewhere', link: 'https://example.org' });
  list.sounds[0].source = 'elsewhere';
  list.sounds[0].licence = 'cc-by-nc-sa-4.0';
  says(wrong(), ["isn't free for everything"]);
  for (const licence of ['cc0-1.0', 'cc-by-4.0']) {
    list.sounds[0].licence = licence;
    assert.deepEqual(wrong(), []);
  }
});

test('a mistake in the facts is noticed', () => {
  const spoilt = structuredClone(told),
    [first, second] = spoilt.voices.voices;
  first.calls[0].hours = ['noon'];
  first.calls[0].basis = 'written';
  delete first.calls[0].source;
  second.calls[0].metres = 0;
  second.calls[0].guessed = ['colour'];
  spoilt.voices.others[0].main = ['atlantis'];
  spoilt.voices.untold = spoilt.voices.untold.filter((n) => n !== 'Monica Swarm');
  spoilt.voices.voices = spoilt.voices.voices.filter((v) => v.name !== 'Winga');
  spoilt.ground.roads.material = 'gold';
  spoilt.ground.roads_main.material = 'silver';
  spoilt.ground.towns[0].ids.push('nowhere');
  delete spoilt.ground.ways.dock;
  delete spoilt.ground.lands.forest;
  delete spoilt.water.regions.S1;
  spoilt.water.spots[0].kind = 'soup';
  says(factProblems(spoilt, worldFiles(), layouts()), [
    '"noon"',
    'has no source',
    '0 metres',
    '"colour"',
    '"atlantis"',
    'Monica Swarm is in none',
    'Winga is in none',
    '"gold"',
    '"silver"',
    '"nowhere"',
    'kind "dock"',
    'the ground is in',
    'water S1',
    '"soup"',
  ]);
});

test('an Ogg and a WAV file say how long they are, and anything else is refused', () => {
  const bite = fs.readFileSync(path.join(SOUNDS, 'files', 'sinoi', 'bite.ogg'));
  assert.equal(seconds(bite), 0.25);
  const surf = fs.readFileSync(path.join(SOUNDS, 'files', 'sinoi', 'surf.wav'));
  assert.equal(seconds(surf), 0.9);
  assert.throws(() => seconds(Buffer.from('MThd')), /neither an Ogg/);
  assert.throws(() => seconds(surf.subarray(0, 36)), /without a sound/);
});

test('each place hears who lives there', () => {
  // The Winga is a bird of the woods, and sleeps at night unless somebody startles it.
  assert.ok(zone('sanbi-forests-west').dawn.includes('winga/shriek'));
  assert.ok(!zone('sanbi-forests-west').night.includes('winga/shriek'));
  assert.ok(zone('sanbi-forests-west').night.includes('winga/flock'));
  // The tame ones are at the embassies, and some of those fly at night.
  assert.ok(all.zones.every((z) => !z.day.includes('winga/twee')));
  assert.ok(town('gandew').day.includes('winga/twee'));
  assert.ok(!town('cruro').day.includes('winga/twee'));
  assert.ok(town('gandew').night.includes('winga/wings-night'));
  // The Sucker Lady is out at night, in the towns too, and the Sand Worms are never heard.
  assert.ok(town('freeish').night.includes('sucker-lady/moan'));
  assert.ok(all.zones.every((z) => ![...z.dawn, ...z.day, ...z.dusk].includes('sucker-lady/moan')));
  assert.ok(told.voices.silent.some((s) => s.name === 'Sand Worms'));
  // The bem-te-vi's call is the Benti's, and no Winga has it.
  const bemTeVi = [...told.voices.voices, ...told.voices.others].flatMap((v) =>
    v.calls.filter((c) => c.like?.latin === 'Pitangus sulphuratus').map((c) => `${v.name}/${c.id}`),
  );
  assert.deepEqual(bemTeVi, ['Benti/call']);
  assert.ok(zone('sanbi-forests-west').dawn.includes('benti/call'));
  // White Roundies are at home in the far south, and come to the coasts in winter.
  assert.equal(zone('whiteland-sea').seasons['white-roundies/rumble'], undefined);
  assert.deepEqual(zone('freeish-forests-south').seasons['white-roundies/rumble'], ['winter']);
  // What lives out in the wild stays out of the cities.
  assert.ok(![...town('sanbi').dusk, ...town('sanbi').night].some((c) => c.startsWith('bagarisa')));
});

test('each place has its ground and its water', () => {
  for (const { id, ground } of [...all.zones, ...all.towns])
    assert.ok(
      told.ground.materials.some((m) => m.id === ground),
      `${id}: ${ground}`,
    );
  assert.deepEqual(town('sanbi').water, ['dock', 'fountain', 'waves']);
  assert.ok(town('tolerideme').water.includes('canal'));
  assert.deepEqual(town('gandew').water, []);
  assert.equal(town('sanbi').ground, 'cobblestone');
  assert.ok(all.paths.every((p) => p.ground.length));
  // The roads between the kingdoms and Forway are paved, and the others are what they go through.
  const road = (id: string) => all.paths.find((p) => p.id === id)!.ground;
  assert.deepEqual(road('forway~112'), ['cobblestone']);
  assert.deepEqual(road('flatland~59'), ['cobblestone']);
  assert.deepEqual(road('gandew~24'), ['sand']);
  assert.deepEqual(road('bahyum~27'), ['dirt']);
});
