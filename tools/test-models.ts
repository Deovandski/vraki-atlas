// 3D models: the shapes become closed, simple files with the right size and the right way round, and what is wrong is said.
// Run with `npm test`. The made-up rooms and things here are not lore.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PIECES } from '../src/atlas/pixel/castle.ts';
import { measured, type Second } from '../src/atlas/pixel/inside.ts';
import {
  creatureProblems,
  foot,
  houseProblems,
  LIGHT,
  LIGHT_BALL,
  placeProblems,
  shapeProblems,
  solidProblems,
  type Atlas,
} from '../src/models/check.ts';
import { folkProblems, made, type Folk } from '../src/models/folk.ts';
import { glb, readGlb } from '../src/models/glb.ts';
import { bounds, light, mesh, smoother, type Mesh } from '../src/models/mesh.ts';
import {
  joined,
  type Creatures,
  type HouseFact,
  type Style,
  type StyleFact,
  type Houses,
  type Part,
  type Place,
  type Shape,
  type Solid,
  type Thing,
} from '../src/models/model.ts';
import type { Roster } from '../src/models/roster.ts';
import { atlas, models, peopled } from './models.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = <T>(file: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')) as T;
const any = { paint: 'grey', basis: 'proposed', source: 'test' } as const;
const FORMS: Part[] = [
  { ...any, id: 'box', form: 'box', size: [2, 1, 4] },
  { ...any, id: 'ball', form: 'ball', size: [2, 1, 4] },
  {
    ...any,
    id: 'turned',
    form: 'turned',
    profile: [
      [0, 0],
      [2, 0],
      [1, 3],
      [0, 3],
    ],
  },
  {
    ...any,
    id: 'front',
    form: 'sheet',
    plane: 'front',
    thick: 0.5,
    outline: [
      [0, 0],
      [3, 0],
      [3, 1],
      [1, 1],
      [1, 2],
      [0, 2],
    ],
  },
  {
    ...any,
    id: 'side',
    form: 'sheet',
    plane: 'side',
    thick: 0.5,
    outline: [
      [0, 2],
      [2, 0],
      [0, 0],
    ],
  },
  {
    ...any,
    id: 'flat',
    form: 'sheet',
    plane: 'flat',
    thick: 0.5,
    outline: [
      [0, 0],
      [2, 0],
      [0, 2],
    ],
  },
  {
    ...any,
    id: 'tube',
    form: 'tube',
    curve: 4,
    path: [
      [0, 0, 0, 1, 0.5],
      [0, 2, 1, 1, 0.5],
      [1, 3, 3, 0.4, 0.4],
    ],
  },
  {
    ...any,
    id: 'ring',
    form: 'tube',
    curve: 3,
    closed: true,
    path: [
      [1, 0, 0, 0.2, 0.2],
      [0, 0, 1, 0.2, 0.2],
      [-1, 0, 0, 0.2, 0.2],
      [0, 0, -1, 0.2, 0.2],
    ],
  },
];
/** One box round all of it. */
const around = (parts: Part[]): Shape['solid'] => {
  const [lo, hi] = bounds(parts.map((p) => mesh(p)));
  return [{ form: 'box', at: [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2], size: [hi[0] - lo[0], hi[1], hi[2] - lo[2]] }];
};
const shape = (parts: Part[] = FORMS): Shape => ({
  format: 1,
  id: 'test-thing',
  name: 'A thing for the test',
  status: 'draft',
  what: 'Nothing of the lore.',
  sizes: { basis: 'proposed', source: 'made up' },
  sources: { test: 'made up' },
  paints: [{ id: 'grey', colour: '808080', material: 'stone' }],
  solid: parts.length ? around(parts) : [],
  parts,
});
/** What is inside a mesh. It is over 0 only when the triangles look outwards. */
const volume = ({ at, tri }: Mesh): number => {
  let v = 0;
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at.slice(tri[i + k] * 3, tri[i + k] * 3 + 3));
    v += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return v / 6;
};

test('every form is closed: each edge is used once in each direction', () => {
  for (const part of FORMS) {
    const { at, tri } = mesh(part),
      spot = (i: number): string => at.slice(i * 3, i * 3 + 3).join(),
      edges = new Map<string, number>();
    for (let i = 0; i < tri.length; i += 3)
      for (const [a, b] of [
        [0, 1],
        [1, 2],
        [2, 0],
      ]) {
        const [p, q] = [spot(tri[i + a]), spot(tri[i + b])];
        edges.set(`${p}>${q}`, (edges.get(`${p}>${q}`) ?? 0) + 1);
      }
    for (const [edge, n] of edges) {
      const [p, q] = edge.split('>');
      assert.equal(edges.get(`${q}>${p}`), n, `${part.id} has a hole at ${edge}`);
    }
  }
});
test('every form looks outwards, and its corners do too', () => {
  for (const part of FORMS) {
    const m = mesh(part);
    assert.ok(volume(m) > 0, `${part.id} is inside out`);
    for (let i = 0; i < m.tri.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => m.at.slice(m.tri[i + k] * 3, m.tri[i + k] * 3 + 3)),
        u = b.map((v, k) => v - a[k]),
        w = c.map((v, k) => v - a[k]),
        n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const k of [0, 1, 2])
        assert.ok(
          n.reduce((s, v, j) => s + v * m.look[m.tri[i + k] * 3 + j], 0) > -1e-6,
          `${part.id}: a corner looks inwards`,
        );
    }
  }
  assert.equal(volume(mesh(FORMS[0])), 8);
  assert.equal(Math.round(volume(mesh(FORMS[3])) * 1000) / 1000, 2);
});
test('a turn goes clockwise, seen from above: what looks south looks west after a quarter', () => {
  const arrow: Part = { ...any, id: 'arrow', form: 'box', size: [0.2, 0.2, 2], at: [5, 1, 0] },
    [lo, hi] = bounds([mesh({ ...arrow, turn: 90 })]);
  assert.deepEqual(
    [lo, hi],
    [
      [4, 1, -0.1],
      [6, 1.2, 0.1],
    ],
  );
  // A sheet that points at z, south, points at -x, west.
  const nose = bounds([
    mesh({
      ...any,
      id: 'nose',
      form: 'sheet',
      plane: 'side',
      thick: 0.1,
      turn: 90,
      outline: [
        [0, 0],
        [3, 0],
        [0, 1],
      ],
    }),
  ]);
  assert.deepEqual([nose[0][0], nose[1][0]], [-3, 0]);
});
test('a file has what the shape has, the same bytes each time, and reads back', () => {
  const file = glb(shape()),
    back = readGlb(file);
  assert.ok(file.equals(glb(shape())));
  assert.deepEqual(
    back.parts.map((p) => p.name),
    FORMS.map((p) => p.id),
  );
  assert.equal(back.parts[0].colour, '808080');
  assert.equal(
    back.triangles,
    FORMS.reduce((n, p) => n + mesh(p).tri.length / 3, 0),
  );
  const [lo, hi] = bounds(FORMS.map((p) => mesh(p)));
  back.box.forEach((b, i) => b.forEach((v, k) => assert.ok(Math.abs(v - [lo, hi][i][k]) < 1e-5)));
  assert.equal(file.length % 4, 0);
});
test('a file made by hand is read with its turns and sizes, and one nobody can use is refused', () => {
  const file = glb(shape([FORMS[0]])),
    end = 20 + file.readUInt32LE(12),
    again = (change: (g: Record<string, any>) => void): Buffer => {
      const g = JSON.parse(file.toString('utf8', 20, end)) as Record<string, any>;
      change(g);
      const text = JSON.stringify(g),
        json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4)),
        head = Buffer.from(file.subarray(0, 20));
      head.writeUInt32LE(json.length, 12);
      head.writeUInt32LE(20 + json.length + file.length - end, 8);
      return Buffer.concat([head, json, file.subarray(end)]);
    };
  // Twice as large, a quarter turn against the clock round y, and 10 metres east.
  const { box } = readGlb(
    again((g) =>
      Object.assign(g.nodes[0], {
        scale: [2, 2, 2],
        rotation: [0, Math.SQRT1_2, 0, Math.SQRT1_2],
        translation: [10, 0, 0],
      }),
    ),
  );
  assert.deepEqual(
    box.map((b) => b.map((v) => Math.round(v * 1000) / 1000 || 0)),
    [
      [6, 0, -2],
      [14, 2, 2],
    ],
  );
  assert.throws(() => readGlb(Buffer.from('a model')), /not a binary glTF/);
  assert.throws(() => readGlb(file.subarray(0, 400)), /cut short/);
  assert.throws(() => readGlb(again((g) => (g.buffers[0].uri = 'more.bin'))), /another file/);
  assert.throws(() => readGlb(again((g) => (g.extensionsRequired = ['KHR_draco_mesh_compression']))), /needs KHR/);
});
test('a shape with a mistake is refused, in plain words', () => {
  assert.deepEqual(shapeProblems(shape()), []);
  const bad = (change: (s: Shape) => void): string => {
    const s = structuredClone(shape());
    change(s);
    return shapeProblems(s).join('; ');
  };
  assert.match(
    bad((s) => (s.parts[1].id = 'box')),
    /"box" twice/,
  );
  assert.match(
    bad((s) => (s.parts[0].paint = 'red')),
    /no paint is called "red"/,
  );
  assert.match(
    bad((s) => (s.parts[0].source = 'dream')),
    /no source is called "dream"/,
  );
  assert.match(
    bad((s) => Object.assign(s.parts[0], { siz: 1 })),
    /"siz", which nobody reads/,
  );
  assert.match(
    bad((s) => Object.assign(s.parts[0], { size: [2000, 1, 1] })),
    /larger than 300 metres/,
  );
  assert.match(
    bad((s) =>
      Object.assign(s.parts[3], {
        outline: [
          [0, 0],
          [1, 1],
          [1, 0],
          [0, 1],
        ],
      }),
    ),
    /crosses itself/,
  );
  assert.match(
    bad((s) => (s.parts = [])),
    /has no parts/,
  );
  assert.deepEqual(shapeProblems({ ...shape([]) }, true), []);
});

const ROOM: Atlas = {
  points: new Map([
    ['house', new Set(['door'])],
    ['town', new Set(['well'])],
  ]),
  rooms: new Map([
    [
      'house',
      new Map([
        [
          'hall',
          [
            [0, 0],
            [100, 0],
            [100, 50],
            [0, 50],
          ],
        ],
      ]),
    ],
    ['town', new Map()],
  ]),
  metres: new Map([['house', 0.1]]),
  upright: new Set(),
};
const table: Thing = {
  id: 'table',
  kind: 'table',
  room: 'hall',
  at: [50, 40],
  size: [4, 0.8, 1],
  faces: 180,
  basis: 'proposed',
  source: 'made up',
};
const kinds = [{ id: 'table', what: 'A table' }];
const house = (t: Partial<Thing>, a = ROOM, view = 'house'): string =>
  placeProblems({ format: 1, view, told: [], things: [{ ...table, ...t }] } as Place, ['well'], kinds, a).join('; ');

test('furniture stands inside its room, in metres, the way it looks', () => {
  assert.equal(house({}), '');
  // 4 metres are 40 units: turned to the east they no longer fit between the middle and the wall.
  assert.match(house({ faces: 90 }), /stands outside of hall/);
  assert.deepEqual(
    foot({ at: [0, 0], size: [2.1, 1, 1.1], faces: 270 }, 1).map((p) => p.map((v) => Math.round(v * 10) / 10 || 0)),
    [
      [0.5, -1],
      [0.5, 1],
      [-0.5, 1],
      [-0.5, -1],
    ],
  );
  assert.match(house({ room: 'attic' }), /no room called "attic"/);
  assert.match(house({ kind: 'spoon' }), /no kind is called "spoon"/);
  assert.match(house({ room: undefined }), /needs a "room"/);
  assert.match(house({}, { ...ROOM, metres: new Map() }), /needs its "metres_per_unit"/);
  assert.match(house({}, { ...ROOM, upright: new Set(['house']) }), /isn't seen from above/);
});
test('a thing at a spot of a town needs a spot that is there', () => {
  const well = { room: undefined, at: undefined, size: undefined, model: 'well', point: 'well' };
  assert.equal(house(well, ROOM, 'town'), '');
  assert.match(house({ ...well, point: 'tower' }, ROOM, 'town'), /no spot called "tower"/);
  assert.match(house({ ...well, model: 'tower' }, ROOM, 'town'), /no model called "tower"/);
  assert.match(house({ ...well, at: [1, 1] }, ROOM, 'town'), /either a "point" or an "at"/);
});

test('models/ is sound, and models/made/ is what it gives', async () => {
  assert.deepEqual(await models({ check: true }), { wrong: [], changed: [] });
});
test('a model made by hand comes before the shape, and one that nobody describes is refused', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'models-')),
    put = (name: string, what: string | Buffer): void => {
      fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      fs.writeFileSync(path.join(dir, name), what);
    };
  try {
    put('kinds.json', JSON.stringify(kinds));
    put('shapes/test-thing.json', JSON.stringify(shape([])));
    assert.match((await models({ dir })).wrong.join(), /no parts, and no file/);
    const hand = glb(shape([FORMS[1]]));
    put('shapes/test-thing.json', JSON.stringify({ ...shape([]), solid: around([FORMS[1]]) }));
    put('by-hand/test-thing.glb', hand);
    assert.deepEqual(await models({ dir }), {
      wrong: [],
      changed: ['test-thing.glb', 'test-thing.light.glb', 'test-thing.png', 'index.json'],
    });
    assert.ok(fs.readFileSync(path.join(dir, 'made/test-thing.glb')).equals(hand));
    assert.match(fs.readFileSync(path.join(dir, 'made/index.json'), 'utf8'), /"made": "hand"/);
    assert.deepEqual(await models({ dir, check: true }), { wrong: [], changed: [] });
    put('by-hand/other.glb', hand);
    assert.match((await models({ dir })).wrong.join(), /no shapes\/other.json/);
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
});
test('the fountain stands at its spot, and is as large as it says', () => {
  const [t] = read<Place>('models/places/sanbi.json').things,
    row = read<{ models: { id: string; box: [number[], number[]] }[] }>('models/made/index.json').models.find(
      (m) => m.id === t.model,
    )!;
  assert.ok(atlas().points.get('sanbi')!.has(t.point!));
  assert.deepEqual([row.box[0][1], row.box[1][0] - row.box[0][0]], [0, 4.64]);
});
test('Sanbi Castle’s house is 40 metres long on every view that shows it', () => {
  const second = read<Second>('drafts/sides.json'),
    house = second.measures!.find((m) => m.id === 'sanbi-castle-house')!;
  assert.equal(house.metres, 40);
  for (const [view, [a, b]] of Object.entries(house.spans!)) {
    const v = read<{ metres_per_unit: number }>(`views/sides/${view}.json`);
    assert.ok(Math.abs((b[0] - a[0]) * v.metres_per_unit - 40) < 0.01, view);
  }
  assert.equal(measured(second, 'sanbi-castle-1').storey, 4);
  assert.deepEqual(measured(second, 'embassy'), {});
  assert.throws(() => measured({ measures: [house, house] }, 'sanbi-castle-1'), /measured twice/);
  const views = second.sides.map((s) => s.id);
  for (const m of second.measures!)
    for (const v of [...Object.keys(m.spans ?? {}), ...(m.storey_of ?? [])])
      assert.ok(views.includes(v), `${m.id}: ${v}`);
});
test('what is said about the houses of a town points at a town and a spot that are there', () => {
  const all = read<Houses>('models/houses.json'),
    towns = atlas(),
    bad = (id: string, change: Partial<HouseFact>): string =>
      houseProblems({ ...all, facts: all.facts.map((f) => (f.id === id ? { ...f, ...change } : f)) }, towns, [
        'fost-lamp',
      ]).join('; ');
  assert.equal(bad('', {}), '');
  assert.match(bad('sanbi-order', { place: 'atlantis' }), /no town called "atlantis"/);
  assert.match(bad('sanbi-order', { is: 'tidy' }), /one of: loose, strict/);
  assert.match(bad('sanbi-gap', { of: undefined }), /go together/);
  assert.match(bad('sanbi-gap', { of: 'sanbi-tower' }), /no spot called "sanbi-tower"/);
  assert.match(bad('sanbi-storeys-near', { is: [3, 1] }), /least and the most/);
  assert.match(bad('sanbi-storeys-far', { where: 'near' }), /two things of sanbi storeys near/);
  assert.match(bad('sanbi-wide', { is: [10, 5] }), /least and the most metres/);
  assert.match(bad('tolerideme-order', { kingdom: 'atlantis' }), /no kingdom called "atlantis"/);
  assert.match(bad('tolerideme-order', { place: 'tolerideme' }), /not both/);
  assert.match(bad('sanbi-walls', { is: ['white'] }), /list of colours/);
  assert.match(bad('sanbi-lamp', { is: 'candle' }), /no model called "candle"/);
  const lost = {
    ...all,
    kingdoms: all.kingdoms.map((k) => (k.id === 'tolerideme' ? { ...k, places: ['atlantis'] } : k)),
  };
  assert.match(
    houseProblems(lost, towns, ['fost-lamp']).join('; '),
    /the kingdom tolerideme: there is no town called "atlantis"/,
  );
});
test('the nine schools of Forway have a style of their own, and its picture draws them in it', () => {
  const all = read<Houses>('models/houses.json'),
    towns = atlas(),
    [style] = all.styles!,
    bad = (change: Partial<Style>): string =>
      houseProblems({ ...all, styles: [{ ...style, ...change }] }, towns, ['fost-lamp']).join('; '),
    fact = (about: string, is: StyleFact['is']): Partial<Style> => ({
      facts: style.facts.map((f) => (f.about === about ? { ...f, is } : f)),
    });
  assert.equal(bad({}), '');
  assert.match(bad({ place: 'atlantis' }), /no town called "atlantis"/);
  assert.match(bad({ spots: ['forway-dance-school'] }), /no spot called "forway-dance-school"/);
  assert.match(bad({ source: '' }), /needs words, a basis and a source/);
  assert.match(bad(fact('style', 'baroque')), /one of: gothic/);
  assert.match(bad(fact('walls', ['black'])), /list of colours/);
  assert.match(bad(fact('storeys', [2, 1])), /least and the most storeys/);
  const { things } = read<{ things: Record<string, { draw: string; floors: number }> }>('drafts/pixel.json'),
    is = (about: string): StyleFact['is'] => style.facts.find((f) => f.about === about)!.is,
    schools = read<{ places: { id: string }[] }>('drafts/layouts/forway.json')
      .places.map((i) => i.id)
      .filter((id) => id.endsWith('-school'));
  assert.deepEqual([...style.spots].sort(), schools.sort());
  for (const id of schools) {
    assert.equal(things[id].draw, 'gothic', id);
    assert.deepEqual([things[id].floors, things[id].floors], is('storeys'), id);
  }
});
test('Tolerideme’s rule holds in the city and in every village of its kingdom, and in no other', () => {
  const { kingdoms, facts } = read<Houses>('models/houses.json'),
    { places } = kingdoms.find((k) => k.id === 'tolerideme')!;
  assert.equal(places.length, 15);
  for (const p of places) assert.ok(p === 'tolerideme' || /^to..me$/.test(p), p);
  const told = (key: 'place' | 'kingdom', id: string, about: string): HouseFact =>
    facts.find((f) => f[key] === id && f.about === about)!;
  for (const about of ['order', 'storey']) assert.ok(told('kingdom', 'tolerideme', about), about);
  // The villages have houses of their own, smaller than the city's in every way (Deovandski, 2026-12-30).
  for (const about of ['storeys', 'wide', 'deep']) {
    const [city, village] = [told('place', 'tolerideme', about), told('kingdom', 'tolerideme-villages', about)];
    assert.ok((village.is as number[])[1] < (city.is as number[])[0], about);
  }
  assert.deepEqual(
    kingdoms.find((k) => k.id === 'tolerideme-villages')!.places,
    places.filter((p) => p !== 'tolerideme'),
  );
});
test('a house is lit in white, by one colour everywhere, and only two towns light their streets with fire', () => {
  const { facts } = read<Houses>('models/houses.json'),
    { lamps } = read<{ lamps: { colour: string; torches: string[] } }>('daylight/daylight.json'),
    everywhere = (about: string): HouseFact => facts.find((f) => f.about === about && !f.place && !f.kingdom)!,
    glass = read<Shape>('models/shapes/fost-lamp.json').paints.find((p) => p.glows)!;
  assert.deepEqual(everywhere('light').is, [lamps.colour.slice(1)]);
  assert.deepEqual(everywhere('street-light').is, everywhere('light').is);
  assert.equal(glass.colour, lamps.colour.slice(1));
  assert.deepEqual(
    facts
      .filter((f) => f.about === 'street-light' && f.place && String(f.is) !== String(everywhere('light').is))
      .map((f) => f.place),
    lamps.torches,
  );
});
test('a glowing paint gives light in the model, and only that one', () => {
  const made = readGlb(glb(read<Shape>('models/shapes/fost-lamp.json')));
  assert.ok(made.parts.some((p) => p.glows));
  for (const p of made.parts) assert.equal(!!p.glows, p.colour === 'f4fbff', p.name);
});
test('every village of Sanbi’s has a lamp on its houses', () => {
  const { places } = read<Houses>('models/houses.json').kingdoms.find((k) => k.id === 'sanbi-villages')!;
  for (const p of places) assert.ok(read<{ lamps: unknown[] }>(`views/${p}.json`).lamps.length > 5, p);
});

test('the light model is small, as large as the full one, and leaves out what is only seen up close', () => {
  const fountain = read<Shape>('models/shapes/sanbi-fountain.json'),
    parts = light(fountain),
    few = parts.map((p) => mesh(p, LIGHT_BALL)),
    [a, b] = [bounds(few), bounds(fountain.parts.map((p) => mesh(p)))];
  assert.ok(few.reduce((n, m) => n + m.tri.length / 3, 0) <= LIGHT);
  assert.ok(parts.every((p) => !p.near) && parts.length < fountain.parts.length);
  a.forEach((corner, i) => corner.forEach((v, k) => assert.ok(Math.abs(v - b[i][k]) < 0.1, `${i} ${k}`)));
});
test('one bumps into the pillars of an arch and walks under it', () => {
  const box = (id: string, at: [number, number, number], size: [number, number, number]): Part => ({
      ...any,
      id,
      form: 'box',
      at,
      size,
    }),
    arch = [box('west', [-2, 0, 0], [1, 3, 1]), box('east', [2, 0, 0], [1, 3, 1]), box('top', [0, 3, 0], [5, 1, 1])],
    meshes = arch.map((p) => mesh(p)),
    west: Solid = { form: 'box', at: [-2, 0], size: [1, 3, 1] },
    east: Solid = { ...west, at: [2, 0] },
    say = (...solid: Solid[]): string => solidProblems(solid, meshes).join('; ');
  assert.equal(say(west, east), '');
  assert.match(say(west), /walk through what is at \[1\./);
  assert.match(say(), /walk through what is at/);
  assert.match(say({ ...west, at: [0, 0], size: [9, 3, 1] }), /larger than the model/);
});

test('the castle’s picture has a drawing for everything that stands in its rooms', () => {
  const floors = fs.readdirSync(path.join(ROOT, 'models/places')).filter((f) => f.startsWith('sanbi-castle-'));
  assert.equal(floors.length, 14);
  for (const floor of floors)
    for (const t of read<Place>(`models/places/${floor}`).things) {
      assert.ok(PIECES[t.kind], `${floor}, ${t.id}: a ${t.kind}`);
      assert.ok(t.size && t.room, t.id);
    }
});
test('a colour on a thing is six digits', () => {
  assert.equal(house({ colour: '8f2436' }), '');
  assert.match(house({ colour: 'red' }), /needs its "colour" as six digits/);
});

test('a shape borrows the parts it names from another one, and only those', () => {
  const flying = read<Shape>('models/shapes/big-winga-flying.json'),
    standing = read<Shape>('models/shapes/big-winga.json'),
    whole = joined(flying, standing),
    head = standing.parts.filter((p) => p.id.startsWith('head-'));
  assert.ok(head.length > 0);
  assert.equal(whole.parts.length, flying.parts.length + head.length);
  assert.ok(!('like' in whole));
  assert.deepEqual(shapeProblems(whole), []);
  const moved = whole.parts.find((p) => p.id === head[0].id)!;
  assert.deepEqual(
    moved.at,
    [0, 1, 2].map((k) => (head[0].at?.[k] ?? 0) + flying.like!.move[k]),
  );
});
test('the numbers of a creature fit its models', () => {
  const list = read<Creatures>('models/creatures.json'),
    creatures = list.creatures.filter((c) => c.id === 'big-winga'),
    shapes = new Map(
      ['big-winga', 'big-winga-flying', 'big-winga-seat', 'big-winga-seat-flying'].map((id) => [
        id,
        read<Shape>(`models/shapes/${id}.json`),
      ]),
    ),
    say = (more: Partial<Creatures['creatures'][number]>): string =>
      creatureProblems({ ...list, creatures: [{ ...creatures[0], ...more }] }, shapes).join('; '),
    told = (about: string, is: number): Creatures['creatures'][number]['facts'] =>
      creatures[0].facts.map((f) => (f.about === about ? { ...f, is } : f));
  shapes.set('big-winga-flying', joined(shapes.get('big-winga-flying')!, shapes.get('big-winga')!));
  assert.equal(say({}), '');
  assert.match(say({ facts: told('wings', 9) }), /its "wings" is 9 metres, and its model has 7\.5/);
  assert.match(say({ facts: told('tall', 2) }), /its "tall" is 2 metres/);
  assert.match(say({ models: [{ ...creatures[0].models[0], model: 'dragon' }] }), /no model called "dragon"/);
});
test('a creature without a model says in words what it looks like', () => {
  const list = read<Creatures>('models/creatures.json'),
    benti = list.creatures.find((c) => c.id === 'benti')!,
    say = (looks: typeof benti.looks): string =>
      creatureProblems({ ...list, creatures: [{ ...benti, looks }] }, new Map()).join('; ');
  assert.equal(say(benti.looks), '');
  assert.match(say([]), /neither a model nor a word/);
  assert.match(say([{ ...benti.looks![0], source: '' }]), /size: needs an id, the look in words/);
  assert.match(say([benti.looks![0], benti.looks![0]]), /the look "size" twice/);
});
test('a White Roundie is as large as in its picture, and has no model yet', () => {
  const list = read<Creatures>('models/creatures.json'),
    roundie = list.creatures.find((c) => c.id === 'white-roundies')!,
    say = (is: number): string =>
      creatureProblems({ ...list, creatures: [{ ...roundie, facts: [{ ...roundie.facts[0], is }] }] }, new Map()).join(
        '; ',
      );
  assert.deepEqual(
    roundie.facts.map((f) => [f.about, f.is]),
    [
      ['tall-male', 4.6],
      ['tall-female', 4.1],
    ],
  );
  assert.equal(say(4.6), '');
  assert.notEqual(say(460), '');
});
test('the races and the guards fit their models, the people and the layouts', () => {
  const f = read<Folk>('models/folk.json'),
    { year, homes, towns, embassies, ground, faces } = peopled(),
    places = new Set([...towns.keys(), ...homes.keys()]),
    shape = (id: string) => read<Shape>(`models/shapes/${id}.json`),
    // The Wozefaries in the maid's uniform has the head and the hands of another model.
    shapes = new Map(
      f.bodies.map((b) => {
        const s = shape(b.model);
        return [b.model, s.like ? joined(s, shape(s.like.model)) : s];
      }),
    ),
    people = read<Roster>('models/people.json'),
    // Most humans are dressed by models/people.json, not by a race.
    worn = new Set([
      ...people.outfits.flatMap((o) => (o.fat ? [o.model, o.fat] : [o.model])),
      ...people.named.flatMap((n) => (n.model ? [n.model] : [])),
    ]),
    say = (change: (f: Folk) => void): string => {
      const other = structuredClone(f);
      change(other);
      return folkProblems(other, shapes, places, towns, embassies, ground, worn).join('; ');
    },
    race = (x: Folk, id: string) => x.races.find((r) => r.id === id)!,
    guard = (x: Folk, id: string) => x.guards.find((g) => g.id === id)!;
  assert.equal(
    say(() => {}),
    '',
  );
  assert.match(
    say((x) => (race(x, 'wozefaries').facts[0].is = [1.8, 2])),
    /"wozefaries-female" is 1\.\d+ metres tall, and they are 1\.8 to 2/,
  );
  assert.match(
    say((x) => (race(x, 'cruros').homes![0].place = 'atlantis')),
    /cruros: there is no place called "atlantis"/,
  );
  assert.match(
    say((x) => (race(x, 'human').homes = race(x, 'cruros').homes)),
    /counted in people/,
  );
  assert.match(
    say((x) => (guard(x, 'sanbi').model = 'knight')),
    /no model called "knight"/,
  );
  assert.match(
    say((x) => (guard(x, 'sanbi').stands[0].at = 'sanbi-tower')),
    /no place they guard has the spot "sanbi-tower"/,
  );
  assert.match(
    say((x) => (guard(x, 'gandew').facts[0].is = 'group')),
    /gandew: says how "many" only when/,
  );
  assert.match(
    say((x) => (x.bodies[0].joints[0].parts = 'wing')),
    /no part of it starts with "wing"/,
  );
  assert.match(
    say((x) => (x.bodies[0].joints[0].at = [0, 9, 0])),
    /"at" is far from its parts/,
  );
  // Each kind of guard has the uniform that the faces of the people wear.
  for (const g of f.guards) assert.ok(faces.jobs[`guard-${g.id}`], `people/faces.json has no guard-${g.id}`);
  const out = made(f, homes, towns, embassies, ground, faces, year),
    at = (id: string) => out.places.find((p) => p.id === id)!;
  for (const p of out.places) {
    const sum = Object.values(p.races).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - 100) < 0.5, `${p.id}: its races add up to ${sum}`);
    assert.ok(!p.folk || out.folks.some((x) => (x as { id: string }).id === p.folk), `${p.id}: ${p.folk}`);
  }
  assert.deepEqual(
    at('sanbi').guards.map((g) => g.id),
    ['forway', 'sanbi'],
  );
  assert.deepEqual(
    at('flatland').guards.map((g) => g.id),
    ['forway'],
  );
  assert.deepEqual(at('cruro').races, { cruros: 100 });
  // A city without guards of its own has Forway's, and a kingdom's patrols come by in its region, but not in Forway.
  assert.ok(at('flatland').guards[0].posts.some((x) => x.kind === 'road'));
  assert.deepEqual([at('flatland').patrols, at('dead-fish').patrols, at('forway').patrols], [['gandew'], ['sanbi'], undefined]); // prettier-ignore
  assert.deepEqual(at('dead-fish').guards, []);
  const zones = new Set([...ground.regions.values()].flat());
  for (const g of out.guards as { id: string; patrol?: { zones: string[] } }[])
    assert.ok(g.patrol?.zones.length && g.patrol.zones.every((z) => zones.has(z) || g.id === 'forway'), g.id);
  assert.match(
    say((x) => (guard(x, 'sanbi').facts.find((y) => y.about === 'region')!.is = 'atlantis')),
    /sanbi: there is no economic region called "atlantis"/,
  );
  // Every town with an embassy has Forway's guards at its door.
  for (const [town, spot] of embassies)
    assert.ok(
      at(town).guards.some((g) => g.id === 'forway' && g.posts.some((x) => x.at === spot)),
      town,
    );
});
test('an edge with small teeth becomes straight, and a corner stays', () => {
  const teeth: [number, number][] = [
    [0, 0],
    [4, 0],
    [4, 2],
    [3, 2.1],
    [2, 1.9],
    [1, 2.1],
    [0, 2],
  ];
  assert.deepEqual(smoother(teeth, 0.3), [
    [0, 0],
    [4, 0],
    [4, 2],
    [0, 2],
  ]);
});
test('a house that a layout draws is as large as the rule of its kingdom says', () => {
  const { kingdoms, facts } = read<Houses>('models/houses.json'),
    is = (about: string): [number, number] =>
      facts.find((f) => f.kingdom === 'tolerideme-villages' && f.about === about)!.is as [number, number],
    [wide, deep] = [is('wide'), is('deep')],
    fits = (n: number, [least, most]: [number, number]): boolean => n > least - 0.02 && n < most + 0.02,
    { places } = kingdoms.find((k) => k.id === 'tolerideme-villages')!;
  assert.equal(places.length, 14);
  for (const place of places) {
    const { buildings } = read<{ buildings: { id: string; kind: string; points: [number, number][] }[] }>(
        `drafts/layouts/${place}.json`,
      ),
      sizes = buildings
        .filter((b) => b.kind === 'house')
        .map(({ id, points: [a, b, c] }) => {
          const size = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
          assert.ok(fits(size[0], wide) && fits(size[1], deep), `${place}/${id}: ${size.join(' x ')}`);
          return size;
        });
    // They are all alike within one village.
    for (const k of [0, 1])
      assert.ok(Math.max(...sizes.map((s) => s[k])) - Math.min(...sizes.map((s) => s[k])) < 0.03, place);
  }
});
