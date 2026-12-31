// Where the 3D models are used, the reader that a browser shows them with, and the camera of the viewer. `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { boxOf, inView, modelTowns, townsOf } from '../src/atlas/model-places.ts';
import { Atlas, type Point } from '../src/atlas/model.ts';
import type { Second } from '../src/atlas/pixel/inside.ts';
import type { Detail } from '../src/atlas/towns.ts';
import { LOOKS, camera } from '../src/components/reusable/model-viewer.ts';
import { looks, readGlb } from '../src/components/reusable/read-glb.ts';
import type { Houses, Place } from '../src/models/model.ts';
import { uses, type Lit, type Living, type Walking } from '../src/models/where.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))),
  read = <T>(...at: string[]): T => JSON.parse(fs.readFileSync(path.join(ROOT, ...at), 'utf8')) as T,
  names = (...at: string[]): string[] => fs.readdirSync(path.join(ROOT, ...at)).filter((f) => f.endsWith('.json'));
const layouts = names('drafts', 'layouts').map((f) => read<{ id: string }>('drafts', 'layouts', f)),
  second = read<Second>('drafts', 'sides.json'),
  houses = read<Houses>('models', 'houses.json'),
  lit = read<Lit>('models', 'made', 'street-lamps.json'),
  folk = read<Living>('models', 'made', 'folk.json'),
  walking = read<Walking>('models', 'made', 'roster.json'),
  places = names('models', 'places').map((f) => read<Place>('models', 'places', f)),
  made = read<{ models: { id: string; file: string; triangles: number }[] }>('models', 'made', 'index.json').models,
  towns = layouts.map((l) => l.id),
  all = uses(places, lit, houses, folk, towns, walking);
const fresh = (): Atlas => new Atlas({ world: read('world', 'world-map.json'), layouts, unplaced: [] } as never);
const { frame, size } = read<{ frame: { from: Point; scale: number }; size: Point }>('views', 'sanbi.json'),
  views = { sanbi: { file: '', from: frame.from, scale: frame.scale, size } as Detail };

test('every use names a model that there is, and a view that there is', () => {
  const ids = new Set(made.map((m) => m.id)),
    known = new Set([...towns, ...second.sides.map((s) => s.id)]);
  assert.ok(all.length > 0);
  for (const u of all) {
    assert.ok(ids.has(u.model), u.model);
    assert.ok(known.has(u.view), u.view);
  }
});

test('what is told of a town comes before its kingdom, and that before what is true everywhere', () => {
  const fact = (is: string, about: object) => ({
      id: is,
      about: 'lamp',
      is,
      say: '',
      basis: 'stated',
      source: '',
      ...about,
    }),
    told = {
      format: 1,
      kingdoms: [{ id: 'k', places: ['a', 'b'], basis: 'stated', source: '' }],
      facts: [fact('everywhere', {}), fact('kingdom', { kingdom: 'k' }), fact('town', { place: 'a' })],
    } as unknown as Houses,
    by = Object.fromEntries(
      uses([], { roads: [] }, told, { races: [], guards: [], places: [] }, ['a', 'b', 'c']).map((u) => [
        u.view,
        u.model,
      ]),
    );
  assert.deepEqual(by, { a: 'town', b: 'kingdom', c: 'everywhere' });
});

test('every lamp of a road is on the map, inside its town', () => {
  const [sanbi] = modelTowns(fresh(), second, all, views, 'street-lamp'),
    lamps = sanbi.rows.flatMap((r) => r.at),
    [x0, y0, x1, y1] = fresh().frame('sanbi')!.bounds!;
  assert.equal(
    lamps.length,
    lit.roads.reduce((n, r) => n + r.at.length, 0),
  );
  assert.ok(lamps.every(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1));
  const box = boxOf(sanbi)!;
  assert.ok(box[0] < box[2] && box[1] < box[3]);
});

test('a model at a spot follows that spot, and goes with it', () => {
  const atlas = fresh(),
    key = 'layout:sanbi/places/sanbi-sanbi-fountain',
    spot = (): Point | undefined => inView(atlas, second, all, 'sanbi', 'sanbi-fountain').marks[0]?.at;
  assert.deepEqual(spot(), atlas.get(key)!.at);
  atlas.commit('Move it', { [key]: { ...atlas.get(key)!, at: [2450, 990] } } as never);
  assert.deepEqual(spot(), [2450, 990]);
});

test('a village has one sign, and the lamps of its houses have no spot', () => {
  const towns = modelTowns(fresh(), second, all, views, 'fost-lamp'),
    village = towns.find((t) => t.id === 'dead-fish')!;
  assert.deepEqual(village.models, ['fost-lamp']);
  assert.deepEqual([village.marks, village.rows, village.houses], [[], [], ['fost-lamp']]);
  assert.equal(boxOf(village), null);
  assert.equal(modelTowns(fresh(), second, all, views, 'big-winga').length, 0);
});

test('a guard with a post stands there, and whoever goes about has no spot', () => {
  const sanbi = inView(fresh(), second, all, 'sanbi', 'guard-sanbi'),
    posts = folk.places.find((p) => p.id === 'sanbi')!.guards.find((g) => g.id === 'sanbi')!.posts;
  assert.deepEqual(sanbi.marks.map((m) => String(m.at)).sort(), posts.map((p) => String(p.xy)).sort());
  assert.ok(sanbi.marks.every((m) => m.where));
  const village = inView(fresh(), second, all, 'dead-fish', 'guard-sanbi');
  assert.deepEqual([village.marks, village.folk], [[], ['guard-sanbi']]); // a patrol, now and then
  // Everybody who has a model is somewhere.
  for (const m of [...folk.races.flatMap((r) => Object.values(r.models)), ...folk.guards.map((g) => g.model)])
    assert.ok(
      all.some((u) => u.model === m),
      m,
    );
});

test('a second view belongs to its town, and a building that many towns have to all of them', () => {
  assert.deepEqual(townsOf(second, 'sanbi'), ['sanbi']);
  assert.deepEqual(townsOf(second, 'sanbi-castle-1'), ['sanbi']);
  assert.ok(townsOf(second, 'embassy').length > 5);
  for (const { id } of second.sides) assert.ok(Array.isArray(townsOf(second, id)), id);
});

test('the reader finds every triangle, where each corner looks, and how sure a part is', () => {
  for (const { id, file, triangles } of made) {
    const { parts, triangles: n } = readGlb(fs.readFileSync(path.join(ROOT, 'models', 'made', file)));
    assert.equal(n, triangles, id);
    for (const p of parts) {
      assert.equal(p.look.length, p.at.length, `${id}: ${p.name}`);
      assert.ok(['drawn', 'stated', 'proposed'].includes(String(p.extras?.basis)), `${id}: ${p.name}`);
    }
  }
  // A triangle flat on the ground, against the clock seen from above, looks up.
  const up = looks([0, 0, 0, 0, 0, 1, 1, 0, 0], [0, 1, 2]);
  assert.ok(up[1] > 0 && up[0] === 0 && up[2] === 0);
});

test('from the front, east is on the right and up is up, and all of it fits', () => {
  const seen = (look: keyof typeof LOOKS, [x, y, z]: number[], wide = 4 / 3): number[] => {
    const { matrix: m } = camera(LOOKS[look], [0, 1, 0], 1, wide),
      [a, b, , w] = [0, 1, 2, 3].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
    return [a / w, b / w];
  };
  assert.ok(seen('front', [1, 1, 0])[0] > 0.2);
  assert.ok(seen('back', [1, 1, 0])[0] < -0.2);
  assert.ok(seen('front', [0, 2, 0])[1] > 0.2);
  assert.ok(seen('above', [0, 1, 1])[1] < -0.2, 'south is at the foot, as on a map');
  for (const look of Object.keys(LOOKS))
    for (const wide of [0.6, 4 / 3, 16 / 9])
      for (const corner of [
        [0.7, 2, 0.7],
        [-0.7, 0, 0.7],
        [-0.7, 2, -0.7],
      ])
        // prettier-ignore
        assert.ok(seen(look, corner, wide).every((v) => Math.abs(v) < 1), `${look} ${wide} ${corner.join()}`);
});
