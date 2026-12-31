// The people one meets on a walk: models/people.json, its checks, and models/made/roster.json. `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Folk } from '../src/models/folk.ts';
import type { Shape } from '../src/models/model.ts';
import { fatOf, rosterProblems, type Around, type MadeRoster, type Named, type Roster } from '../src/models/roster.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  read = <T>(...at: string[]): T => JSON.parse(fs.readFileSync(path.join(ROOT, ...at), 'utf8')) as T;
const people = read<Roster>('models', 'people.json'),
  folk = read<Folk>('models', 'folk.json'),
  made = read<Omit<MadeRoster, 'named'> & { named: (Named & { size?: [number, number] })[] }>(
    'models',
    'made',
    'roster.json',
  ),
  index = read<{ models: { id: string; box: number[][] }[] }>('models', 'made', 'index.json').models,
  profiles = read<{ people: { id: string }[] }>('people', 'profiles', 'en.json').people.map((p) => p.id),
  faces = read<{ folks: object }>('people', 'faces.json'),
  high = new Map(index.map((m) => [m.id, m.box[1][1]])),
  body = new Map(folk.bodies.map((b) => [b.model, b])),
  everybody = made.places.flatMap((p) => p.people.map((x) => ({ ...x, place: p.id, folk: p.folk })));

const around = (): Around => ({
  shapes: new Map(
    fs
      .readdirSync(path.join(ROOT, 'models', 'shapes'))
      .map((f) => [path.basename(f, '.json'), read<Shape>('models', 'shapes', f)]),
  ),
  folk,
  places: new Set([...made.places.map((p) => p.id), ...people.named.flatMap((n) => n.where.map((w) => w.place))]),
  rooms: new Map([
    ['sanbi-castle-1', new Set(['atrium', 'kitchen'])],
    ['sanbi-castle-2', new Set(['dining-room', 'king-maids-office', 'monarchy-office'])],
    ['sanbi-castle-south', new Set(['main'])],
    ['sanbi-castle-southwest', new Set(['main'])],
  ]),
  points: new Map(
    people.named
      .flatMap((n) => n.where.map((w) => w.view ?? w.place))
      .map((view) => [
        view,
        new Set(
          people.named.flatMap((n) => n.where.filter((w) => (w.view ?? w.place) === view).map((w) => w.point ?? '')),
        ),
      ]),
  ),
  profiles,
  folks: Object.keys(faces.folks),
  trades: new Set(['Maid']),
});

test('the checks of people.json say what is wrong', () => {
  const say = (change: (r: Roster) => void): string => {
      const r = structuredClone(people);
      change(r);
      return rosterProblems(r, around()).join('\n');
    },
    one = (r: Roster, id: string): Named => r.named.find((n) => n.id.startsWith(id))!;
  assert.equal(
    say(() => {}),
    '',
  );
  assert.match(
    say((r) => r.named.pop()),
    /"named" has nobody for "/,
  );
  assert.match(
    say((r) => (one(r, 'eiri').where[1].room = 'attic')),
    /eiri-sanbi-royal: "sanbi-castle-2" has no room "attic"/,
  );
  assert.match(
    say((r) => (one(r, 'zico').colours = { clothes: 'ff0000' })),
    /its model has no paint for "clothes"/,
  );
  assert.match(
    say((r) => (one(r, 'sora').wears = [{ model: 'hat-straw' }])),
    /has nowhere to wear anything/,
  );
  assert.match(
    say((r) => delete one(r, 'nuru').note),
    /has no model, so it needs a note/,
  );
  assert.match(
    say((r) => (r.outfits = r.outfits.filter((o) => o.id !== 'gandew'))),
    /the females of "gandew" need an outfit/,
  );
  assert.match(
    say((r) => (r.fat = r.fat.filter((f) => f.folk || f.place || f.race))),
    /needs a line for everywhere else/,
  );
});

test('everybody of the lore with a profile is there, and as tall as their size makes the model', () => {
  assert.deepEqual(made.named.map((n) => n.id).sort(), [...profiles].sort());
  for (const n of made.named) {
    if (!n.model) continue;
    assert.ok(Math.abs(high.get(n.model)! * n.size![1] - n.tall!) < 0.01, n.id);
  }
});

test('what somebody has on has a place on their body', () => {
  const on = new Map(people.wears.map((w) => [w.model, w.on]));
  for (const x of [...everybody, ...made.named])
    for (const w of x.wears ?? []) {
      const { holds } = body.get(x.model!)!;
      assert.ok(holds, `${x.name} has a ${w.model}`);
      if (on.get(w.model) === 'hand') assert.ok(holds.hand.at[0] > 0, 'the east hand');
    }
});

test('nobody has an apron over a uniform', () => {
  const uniforms = new Set(people.outfits.filter((o) => o.trade).flatMap((o) => [o.model, o.fat]));
  assert.ok(uniforms.has('human-maid-woman'));
  for (const x of [...everybody, ...made.named])
    if (uniforms.has(x.model!)) assert.ok(!x.wears?.some((w) => w.model.startsWith('apron')), x.name);
});

test('a town shows some of its grown people, and nothing that is a secret', () => {
  assert.ok(made.places.length > 50);
  for (const p of made.places) assert.ok(p.people.length > 0 && p.people.length <= 30, p.id);
  for (const x of everybody) {
    assert.ok(1039 - x.born >= 18, x.name);
    assert.notEqual(x.race, 'sorefaries', x.name);
    assert.doesNotMatch(x.trade ?? '', /guard|courtesan/i, x.name);
    assert.ok(!('vice' in x) && !('secret' in x), x.name);
  }
  // Nobody is twice in the same town.
  for (const p of made.places)
    assert.equal(new Set(p.people.map((x) => `${x.region} ${x.who}`)).size, p.people.length, p.id);
});

test('there are many fat people in Tolerideme, and fewer elsewhere', () => {
  const share = (folk: string): number => {
    const all = everybody.filter((x) => x.folk === folk && x.race === 'human');
    return (100 * all.filter((x) => x.build === 'fat').length) / all.length;
  };
  assert.ok(share('tolerideme') > 33, String(share('tolerideme')));
  assert.ok(share('sanbi') < 20, String(share('sanbi')));
  assert.equal(fatOf(people, 'tolerideme', 'tolerideme'), 45);
  assert.equal(fatOf(people, 'waterfall', 'tolerideme'), 25, 'a town comes before its folk');
  assert.equal(fatOf(people, 'sanbi', 'sanbi'), 12);
  // A fat human has a body of their own, and nobody else is dressed in it.
  for (const x of everybody.filter((x) => x.race === 'human'))
    assert.equal(/-fat$/.test(x.model), x.build === 'fat', x.name);
});
