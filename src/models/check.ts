// What is wrong with the models, in plain words. A reader may count on everything that is checked here.
import { bounds, ears, light, mesh } from './mesh.ts';
import {
  BASIS,
  FORMAT,
  MATERIALS,
  type CreatureFact,
  type Creatures,
  type HouseFact,
  type Style,
  type StyleFact,
  type Houses,
  type Kind,
  type Part,
  type Place,
  type Shape,
  type Solid,
  type Thing,
  type V2,
} from './model.ts';
import { roomProblems, type Rooms } from './rooms.ts';

/** A thing larger than this is a mistake in the units, and one with more triangles is too much for a phone. */
export const LARGEST = 300;
export const MOST = 20_000;
/** The most triangles of a light model, and how many sides a ball has in it. */
export const LIGHT = 1000;
export const LIGHT_BALL = 8;
/** How high up a thing has to be for somebody to walk under it, in metres. */
export const HEAD = 2;
const CORNERS = 65_535;

/** What the rest of the Atlas knows, for the files that point at it. */
export interface Atlas {
  /** The spots of every town and second view, by the view's id. */
  points: Map<string, Set<string>>;
  /** The rooms of every second view, with their outlines, and how many metres one unit of it is. */
  rooms: Map<string, Map<string, V2[]>>;
  metres: Map<string, number>;
  /** The second views that are seen from the front or cut open: a floor plan can't be laid in those. */
  upright: Set<string>;
  /** What else there is to know about the rooms of a view that is seen from above. */
  inner?: Map<string, Pick<Rooms, 'joins' | 'doors' | 'guards'>>;
}
export const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const twice = (ids: string[]): string[] => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
const FIELDS: Record<Part['form'], string[]> = {
  ball: ['size'],
  box: ['size'],
  sheet: ['plane', 'outline', 'thick'],
  tube: ['path', 'curve', 'closed', 'sides'],
  turned: ['profile', 'sides'],
};
export const strange = (item: object, known: string[]): string[] =>
  Object.keys(item)
    .filter((k) => !known.includes(k))
    .map((k) => `has "${k}", which nobody reads`);
export const numbers = (v: unknown, n: number): boolean =>
  Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x));

function partProblems(p: Part): string[] {
  const own = FIELDS[p.form];
  if (!own) return [`has no form called "${p.form}"`];
  const out = strange(p, ['id', 'form', 'paint', 'at', 'turn', 'near', 'basis', 'source', ...own]);
  if (p.near !== undefined && p.near !== true) out.push('has "near": true, or not at all');
  if (p.at && !numbers(p.at, 3)) out.push('needs three numbers in "at"');
  if ((p.form === 'box' || p.form === 'ball') && (!numbers(p.size, 3) || p.size.some((v) => v <= 0)))
    out.push('needs a "size" of three numbers over 0');
  if ('sides' in p && !(Number.isInteger(p.sides) && p.sides! >= 3 && p.sides! <= 64))
    out.push('needs between 3 and 64 "sides"');
  if (p.form === 'turned' && !(p.profile?.length > 1 && p.profile.every((q) => numbers(q, 2) && q[0] >= 0)))
    out.push('needs a "profile" of at least two [away, up], and nothing is less than 0 away');
  if (p.form === 'sheet') {
    if (!(p.thick > 0)) out.push('needs a thickness ("thick")');
    if (!['front', 'side', 'flat'].includes(p.plane)) out.push('needs a "plane": front, side or flat');
    if (!(p.outline?.length > 2 && p.outline.every((q) => numbers(q, 2))))
      out.push('needs an "outline" of three corners');
    else if (!ears(p.outline) && !ears([...p.outline].reverse())) out.push('has an outline that crosses itself');
  }
  if (p.form === 'tube') {
    if (!(p.path?.length > 1 && p.path.every((q) => numbers(q, 5) && q[3] > 0 && q[4] > 0)))
      out.push('needs a "path" of at least two [x, y, z, wide, high]');
    else if (p.path.some((q, i) => i && q.slice(0, 3).join() === p.path[i - 1].slice(0, 3).join()))
      out.push('has the same point twice in a row');
    if ('curve' in p && !(Number.isInteger(p.curve) && p.curve! >= 1 && p.curve! <= 16))
      out.push('needs a "curve" between 1 and 16');
  }
  return out;
}

/** `byHand` is for a model with a file made by hand, which may leave its parts out. */
export function shapeProblems(s: Shape, byHand = false): string[] {
  const out: string[] = strange(s, [
    'format',
    'id',
    'name',
    'status',
    'what',
    'sizes',
    'sources',
    'paints',
    'solid',
    'parts',
  ]);
  if (!Array.isArray(s.solid)) out.push('needs to say what one bumps into ("solid"), or [] for nothing');
  else
    s.solid.forEach((b, i) => {
      const say = (x: string): void => void out.push(`solid ${i + 1}: ${x}`);
      strange(b, ['form', 'at', 'size', 'up', 'turn']).forEach(say);
      if (b.up !== undefined && !(b.up > 0)) say('its "up" is over 0, or left out');
      if (!['box', 'round'].includes(b.form)) say('is a box or round');
      if (!numbers(b.at, 2)) say('needs two numbers in "at"');
      if (!numbers(b.size, 3) || b.size.some((v) => v <= 0)) say('needs a "size" of three numbers over 0');
    });
  if (s.format !== FORMAT) out.push(`has format ${s.format}, and this is ${FORMAT}`);
  if (!ID.test(s.id)) out.push('needs an id of small letters, numbers and hyphens');
  if (!s.name || !s.what) out.push('needs a "name" and a "what"');
  if (!['draft', 'official'].includes(s.status)) out.push('is a draft or official');
  if (!BASIS.includes(s.sizes?.basis) || !s.sizes?.source) out.push('needs "sizes" with a basis and a source');
  if (!Object.keys(s.sources).length) out.push('needs a source');
  for (const id of twice([...s.paints, ...s.parts].map((x) => x.id))) out.push(`has "${id}" twice`);
  for (const p of s.paints) {
    if (!/^[0-9a-f]{6}$/.test(p.colour)) out.push(`${p.id}: "${p.colour}" is no colour, write rrggbb`);
    out.push(...strange(p, ['id', 'colour', 'material', 'glows']).map((x) => `${p.id}: ${x}`));
    if (p.glows !== undefined && p.glows !== true) out.push(`${p.id}: has "glows": true, or not at all`);
    if (!MATERIALS.includes(p.material)) out.push(`${p.id}: no material is called "${p.material}"`);
    if (!s.parts.some((q) => q.paint === p.id) && !byHand) out.push(`${p.id}: no part has this paint`);
  }
  if (!s.parts.length && !byHand) out.push('has no parts, and no file in models/by-hand/');
  for (const p of s.parts) {
    if (!ID.test(p.id)) out.push(`${p.id}: needs an id of small letters, numbers and hyphens`);
    if (!s.paints.some((q) => q.id === p.paint)) out.push(`${p.id}: no paint is called "${p.paint}"`);
    if (!BASIS.includes(p.basis)) out.push(`${p.id}: no basis is called "${p.basis}"`);
    if (!s.sources[p.source]) out.push(`${p.id}: no source is called "${p.source}"`);
    out.push(...partProblems(p).map((x) => `${p.id}: ${x}`));
  }
  if (out.length || !s.parts.length) return out;
  const all = s.parts.map((p) => mesh(p)),
    few = light(s);
  if (!few.length) out.push('has nothing left for the light model: not every part can be "near"');
  all.forEach((m, i) => m.at.length / 3 > CORNERS && out.push(`${s.parts[i].id}: has more than ${CORNERS} corners`));
  return [
    ...out,
    ...sizeProblems(
      bounds(all),
      all.reduce((n, m) => n + m.tri.length / 3, 0),
    ),
    ...lightProblems(few.reduce((n, p) => n + mesh(p, LIGHT_BALL).tri.length / 3, 0)),
    ...solidProblems(s.solid, all),
  ];
}
/** Whether a spot on the ground is on something one bumps into, `more` metres round it counted in. */
const on = ({ form, at, size, turn = 0 }: Solid, x: number, z: number, more: number): boolean => {
  const a = (turn * Math.PI) / 180,
    [dx, dz] = [x - at[0], z - at[1]],
    u = Math.abs(dx * Math.cos(a) + dz * Math.sin(a)) / (size[0] / 2 + more),
    v = Math.abs(dz * Math.cos(a) - dx * Math.sin(a)) / (size[2] / 2 + more);
  return form === 'box' ? u <= 1 && v <= 1 : Math.hypot(u, v) <= 1;
};
/** Nobody may walk through what they see at the height of their body, or bump into nothing. */
export function solidProblems(solid: Solid[], meshes: { at: number[]; tri: number[] }[]): string[] {
  const out: string[] = [],
    [lo, hi] = bounds(meshes);
  // Spots all over each triangle, about 25 cm apart, because a tall wall has corners only at its foot and its top.
  for (const { at, tri } of meshes)
    for (let i = 0; i < tri.length && !out.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => at.slice(tri[i + k] * 3, tri[i + k] * 3 + 3)),
        far = Math.max(
          ...[a, b, c].flatMap((p, k, all) => all.slice(k + 1).map((q) => Math.hypot(...p.map((v, n) => v - q[n])))),
        ),
        n = Math.min(200, Math.ceil(far / 0.25));
      for (let u = 0; u <= n && !out.length; u++)
        for (let w = 0; w <= n - u; w++) {
          const [x, y, z] = a.map((v, k) => v + ((b[k] - v) * u + (c[k] - v) * w) / n);
          if (
            y > 0.3 &&
            y < HEAD &&
            !solid.some((s) => y >= (s.up ?? 0) - 0.05 && y <= (s.up ?? 0) + s.size[1] + 0.05 && on(s, x, z, 0.05))
          ) {
            const spot = [x, y, z].map((v) => Math.round(v * 100) / 100 || 0).join(', ');
            out.push(`one could walk through what is at [${spot}]: add it to "solid"`);
            break;
          }
        }
    }
  // As far as it reaches from its middle: a turned box a bit less than its corners, which is near enough to find a mistake.
  solid.forEach(({ at, size, up = 0, turn }, i) => {
    const [w, d] = turn ? [Math.min(size[0], size[2]), Math.min(size[0], size[2])] : [size[0], size[2]];
    if (
      at[0] - w / 2 < lo[0] - 0.1 ||
      at[0] + w / 2 > hi[0] + 0.1 ||
      at[1] - d / 2 < lo[2] - 0.1 ||
      at[1] + d / 2 > hi[2] + 0.1 ||
      up + size[1] > hi[1] + 0.1
    )
      out.push(`solid ${i + 1}: is larger than the model`);
  });
  return out;
}
export const lightProblems = (triangles: number): string[] =>
  triangles > LIGHT
    ? [`its light model has ${triangles} triangles, and ${LIGHT} is the most: mark what is small "near"`]
    : [];
/** The same for a drawn model and for one made by hand. */
export function sizeProblems([lo, hi]: [number[], number[]], triangles: number): string[] {
  const out: string[] = [];
  if (triangles > MOST) out.push(`has ${triangles} triangles, and ${MOST} is the most`);
  if (hi.some((v, i) => v - lo[i] > LARGEST)) out.push(`is larger than ${LARGEST} metres: is it in metres?`);
  if (hi.every((v, i) => v - lo[i] < 0.02)) out.push('is smaller than 2 centimetres: is it in metres?');
  return out;
}

const inside = ([x, y]: V2, area: V2[]): boolean =>
  area.reduce((is, [ax, ay], i) => {
    const [bx, by] = area[(i + 1) % area.length];
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !is : is;
  }, false);
/** The four corners of the ground a thing stands on, in the units of its view, a little inside its edge. */
export function foot({ at, size, faces }: Pick<Thing, 'at' | 'size' | 'faces'>, metres: number): V2[] {
  const a = ((faces - 180) * Math.PI) / 180,
    [w, d] = [size![0] / 2 - 0.05, size![2] / 2 - 0.05].map((v) => Math.max(0, v) / metres);
  return (
    [
      [-w, -d],
      [w, -d],
      [w, d],
      [-w, d],
    ] as V2[]
  ).map(([x, y]) => [at![0] + x * Math.cos(a) - y * Math.sin(a), at![1] + x * Math.sin(a) + y * Math.cos(a)]);
}
export function placeProblems(p: Place, models: string[], kinds: Kind[], atlas: Atlas): string[] {
  const out: string[] = strange(p, ['format', 'view', 'told', 'things', 'surfaces', 'openings', 'posts', 'holes']),
    points = atlas.points.get(p.view),
    rooms = atlas.rooms.get(p.view),
    metres = atlas.metres.get(p.view);
  if (p.format !== FORMAT) out.push(`has format ${p.format}, and this is ${FORMAT}`);
  if (!points) return [...out, `no town or second view is called "${p.view}"`];
  for (const id of twice(p.things.map((t) => t.id))) out.push(`has "${id}" twice`);
  for (const id of twice(p.things.flatMap((t) => t.point ?? []))) out.push(`has two things at the spot "${id}"`);
  for (const r of p.told) if (!rooms?.has(r)) out.push(`says that the room "${r}" is told, and there is none`);
  for (const t of p.things) {
    const say = (x: string): void => void out.push(`${t.id}: ${x}`);
    if (!ID.test(t.id)) say('needs an id of small letters, numbers and hyphens');
    strange(t, [
      'id',
      'kind',
      'model',
      'point',
      'room',
      'at',
      'up',
      'size',
      'faces',
      'colour',
      'basis',
      'source',
    ]).forEach(say);
    if (!kinds.some((k) => k.id === t.kind)) say(`no kind is called "${t.kind}": add it to models/kinds.json`);
    if (t.model && !models.includes(t.model)) say(`there is no model called "${t.model}"`);
    if (!t.model && !t.size) say('needs a "model", or a "size" in metres');
    if (t.size && (!numbers(t.size, 3) || t.size.some((v) => v <= 0))) say('needs a "size" of three numbers over 0');
    if (!(t.faces >= 0 && t.faces < 360)) say('needs "faces", from 0 (north) to 359');
    if (t.colour !== undefined && !/^[0-9a-f]{6}$/.test(t.colour))
      say('needs its "colour" as six digits, such as 8f2436');
    if (t.up !== undefined && !Number.isFinite(t.up)) say('needs a number in "up"');
    if (!BASIS.includes(t.basis) || !t.source) say('needs a basis and a source');
    if (t.point && !points.has(t.point)) say(`${p.view} has no spot called "${t.point}"`);
    if (!!t.point === !!t.at) say('needs either a "point" or an "at"');
    if (t.at && !numbers(t.at, 2)) say('needs two numbers in "at"');
    else if (t.room) {
      const area = rooms?.get(t.room);
      if (!area) say(`${p.view} has no room called "${t.room}"`);
      else if (atlas.upright.has(p.view)) say(`${p.view} isn't seen from above, so nothing can be laid out in it`);
      else if (!metres) say(`${p.view} needs its "metres_per_unit" in drafts/sides.json before anything stands in it`);
      else if (!t.at) say('needs an "at" in its room');
      // The box around stairs that wind along a round wall reaches out of the room, and the stairs don't.
      else if (
        !(t.size && kinds.find((k) => k.id === t.kind)?.walk !== 'up' ? foot(t, metres) : [t.at]).every((q) =>
          inside(q, area),
        )
      )
        say(`stands outside of ${t.room}`);
    } else if (rooms?.size) say('needs a "room"');
  }
  if (p.surfaces || p.openings || p.posts || p.holes) {
    const inner = atlas.inner?.get(p.view);
    if (!inner || !metres || !rooms) out.push('has rooms to tell of, and its view has none with a scale');
    else out.push(...roomProblems(p, models, { ...inner, areas: rooms, others: atlas.rooms, metres }));
  }
  return out;
}

/** The words a fact about houses may have. A new one may come at any time, and a reader leaves out what it doesn't know. */
const HOUSES: Record<HouseFact['about'], readonly string[] | 'numbers' | 'colours' | 'model'> = {
  gap: ['none'],
  order: ['loose', 'strict'],
  storeys: 'numbers',
  storey: 'numbers',
  wide: 'numbers',
  deep: 'numbers',
  walls: 'colours',
  roofs: 'colours',
  doors: 'colours',
  windows: 'colours',
  light: 'colours',
  'street-light': 'colours',
  lamp: 'model',
};
/** The same for what the buildings of a style have in common. */
const STYLES: Record<StyleFact['about'], readonly string[] | 'numbers' | 'colours'> = {
  style: ['gothic'],
  edges: ['hard'],
  walls: 'colours',
  corners: 'colours',
  bands: 'colours',
  shape: ['steps'],
  top: ['battlements'],
  storeys: 'numbers',
};
/** What is wrong with `is`, by the words that its `about` may have. */
function wrongValue(
  about: string,
  is: unknown,
  words: readonly string[] | 'numbers' | 'colours' | 'model' | undefined,
  models: string[],
): string[] {
  if (words === undefined) return [`is about "${about}", which nobody reads`];
  if (words === 'model') return models.includes(is as string) ? [] : [`there is no model called "${String(is)}"`];
  if (words === 'colours')
    return Array.isArray(is) && is.length && is.every((c) => /^[0-9a-f]{6}$/.test(String(c)))
      ? []
      : ['needs a list of colours in "is", each written rrggbb'];
  if (words !== 'numbers') return words.includes(is as string) ? [] : [`"is" has to be one of: ${words.join(', ')}`];
  const [lo, hi] = numbers(is, 2) ? (is as [number, number]) : [0, 0];
  if (about === 'storeys')
    return Number.isInteger(lo) && Number.isInteger(hi) && lo >= 1 && hi >= lo
      ? []
      : ['needs the least and the most storeys in "is", whole numbers from 1 up'];
  return lo >= 2 && hi >= lo && hi <= 60 ? [] : ['needs the least and the most metres in "is", from 2 to 60'];
}
/** The named buildings that are built alike (`styles`). */
function styleProblems(styles: Style[], atlas: Atlas): string[] {
  const out = twice([...styles, ...styles.flatMap((s) => s.facts)].map((x) => x.id)).map((id) => `has "${id}" twice`);
  out.push(...twice(styles.flatMap((s) => s.spots)).map((x) => `gives ${x} two styles`));
  for (const s of styles) {
    const bad = strange(s, ['id', 'place', 'spots', 'say', 'basis', 'source', 'facts']),
      spots = atlas.points.get(s.place);
    if (!ID.test(s.id)) bad.push('needs an id of small letters, numbers and dashes');
    if (!spots) bad.push(`there is no town called "${s.place}"`);
    if (!s.spots?.length) bad.push('needs its spots');
    for (const x of s.spots ?? []) if (spots && !spots.has(x)) bad.push(`${s.place} has no spot called "${x}"`);
    for (const x of twice(s.facts.map((f) => f.about))) bad.push(`says two things of ${x}`);
    for (const f of s.facts)
      bad.push(
        ...strange(f, ['id', 'about', 'is', 'say', 'basis', 'source']).map((b) => `${f.id}: ${b}`),
        ...wrongValue(f.about, f.is, STYLES[f.about], []).map((b) => `${f.id}: ${b}`),
      );
    for (const x of [s, ...s.facts])
      if (!x.say || !x.source || !BASIS.includes(x.basis)) bad.push(`${x.id} needs words, a basis and a source`);
    out.push(...bad.map((b) => `the style ${s.id}: ${b}`));
  }
  return out;
}
export function houseProblems(h: Houses, atlas: Atlas, models: string[]): string[] {
  const out = h.format === FORMAT ? [] : [`its format is ${h.format}, not ${FORMAT}`];
  out.push(...twice(h.facts.map((f) => f.id)).map((id) => `has the id "${id}" twice`));
  out.push(
    ...twice(
      h.facts.map((f) =>
        [f.place ?? (f.kingdom ? `the kingdom ${f.kingdom}` : 'everywhere'), f.about, f.where ?? 'all'].join(' '),
      ),
    ).map((x) => `says two things of ${x}`),
    // A village can be in two of the lists, and then only one of them may say how its roofs look.
    ...twice(
      h.facts.flatMap((f) => (h.kingdoms?.find((k) => k.id === f.kingdom)?.places ?? []).map((p) => `${p} ${f.about}`)),
    ).map((x) => `says two things of ${x}, for two kingdoms it is in`),
  );
  out.push(...styleProblems(h.styles ?? [], atlas));
  for (const k of h.kingdoms ?? []) {
    const bad = strange(k, ['id', 'places', 'basis', 'source']);
    if (!k.places?.length) bad.push('needs its places');
    for (const p of k.places ?? []) if (!atlas.points.has(p)) bad.push(`there is no town called "${p}"`);
    for (const p of twice(k.places ?? [])) bad.push(`has "${p}" twice`);
    if (!BASIS.includes(k.basis) || !k.source) bad.push('needs a basis and a source');
    out.push(...bad.map((b) => `the kingdom ${k.id}: ${b}`));
  }
  for (const f of h.facts) {
    const bad = strange(f, ['id', 'place', 'kingdom', 'about', 'is', 'where', 'of', 'say', 'basis', 'source']),
      spots = atlas.points.get(f.place ?? '');
    if (!ID.test(f.id)) bad.push('needs an id of small letters, numbers and dashes');
    bad.push(...wrongValue(f.about, f.is, HOUSES[f.about], models));
    if (f.place && f.kingdom) bad.push('is about a "place" or a "kingdom", not both');
    if (f.kingdom && !h.kingdoms?.some((k) => k.id === f.kingdom))
      bad.push(`there is no kingdom called "${f.kingdom}"`);
    if (f.kingdom && f.of) bad.push('"of" is a spot of one town, so it can\'t be told of a kingdom');
    if (f.place && !spots) bad.push(`there is no town called "${f.place}"`);
    if (!f.where !== !f.of) bad.push('"where" and "of" go together');
    if (f.where && !['near', 'far'].includes(f.where)) bad.push('"where" is near or far');
    if (f.of && spots && !spots.has(f.of)) bad.push(`${f.place} has no spot called "${f.of}"`);
    if (!f.say) bad.push('needs the fact in words ("say")');
    if (!BASIS.includes(f.basis)) bad.push(`has no basis called "${f.basis}"`);
    if (!f.source) bad.push('needs a source');
    out.push(...bad.map((b) => `${f.id}: ${b}`));
  }
  return out;
}

/** What a fact about a creature may be about, and the most it can be. A reader leaves out what it doesn't know. */
const CREATURES: Record<CreatureFact['about'], number> = {
  tall: 30,
  crest: 30,
  wings: 60,
  eyes: 30,
  speed: 100,
  fast: 100,
  climb: 100,
  'climb-fast': 100,
  highest: 10_000,
  'tall-male': 100,
  'tall-female': 100,
};
/** `shapes` has every model by its id, with what it takes from another one written out. */
export function creatureProblems(c: Creatures, shapes: Map<string, Shape>): string[] {
  const out = c.format === FORMAT ? [] : [`its format is ${c.format}, not ${FORMAT}`];
  for (const id of twice(c.creatures.map((x) => x.id))) out.push(`has "${id}" twice`);
  for (const x of c.creatures) {
    const bad = strange(x, ['id', 'name', 'models', 'wings', 'facts', 'looks']),
      size = (does: string, more = (_: Part): boolean => true): [number, number] | null => {
        const s = shapes.get(x.models.find((m) => m.does === does)?.model ?? ''),
          parts = s?.parts.filter(more);
        if (!parts?.length) return null;
        const [lo, hi] = bounds(parts.map((p) => mesh(p)));
        return [hi[0] - lo[0], hi[1]];
      },
      is = (about: string): number | undefined => x.facts.find((f) => f.about === about)?.is,
      same = (about: CreatureFact['about'], drawn: number | undefined): void => {
        const told = is(about);
        if (told !== undefined && drawn !== undefined && Math.abs(told - drawn) > 0.05)
          bad.push(`its "${about}" is ${told} metres, and its model has ${Math.round(drawn * 100) / 100}`);
      };
    if (!ID.test(x.id) || !x.name) bad.push('needs an id of small letters, and a name');
    for (const m of x.models)
      for (const id of [m.model, m.rider]) if (!shapes.has(id)) bad.push(`there is no model called "${id}"`);
    for (const w of x.wings) {
      const s = shapes.get(x.models.find((m) => m.does === 'flies')?.model ?? '');
      if (!s?.parts.some((p) => p.id.startsWith(w.parts))) bad.push(`no part of what flies starts with "${w.parts}"`);
      if (!numbers(w.at, 3)) bad.push('needs three numbers in "at", where a wing turns');
    }
    for (const about of twice(x.facts.map((f) => f.about))) bad.push(`says two things of its "${about}"`);
    for (const id of twice(x.facts.map((f) => f.id))) bad.push(`has the fact "${id}" twice`);
    for (const f of x.facts) {
      const say = (y: string): void => void bad.push(`${f.id}: ${y}`);
      strange(f, ['id', 'about', 'is', 'say', 'basis', 'source']).forEach(say);
      if (!ID.test(f.id)) say('needs an id of small letters, numbers and hyphens');
      if (!(f.about in CREATURES)) say(`is about "${f.about}", which nobody reads`);
      else if (!(f.is > 0 && f.is <= CREATURES[f.about])) say(`needs a number up to ${CREATURES[f.about]} in "is"`);
      if (!f.say || !f.source || !BASIS.includes(f.basis)) say('needs the fact in words, a basis and a source');
    }
    if (!x.models.length && !x.looks?.length) bad.push('has neither a model nor a word about what it looks like');
    for (const id of twice((x.looks ?? []).map((l) => l.id))) bad.push(`has the look "${id}" twice`);
    for (const l of x.looks ?? []) {
      bad.push(...strange(l, ['id', 'say', 'basis', 'source']).map((y) => `${l.id}: ${y}`));
      if (!ID.test(l.id) || !l.say || !l.source || !BASIS.includes(l.basis))
        bad.push(`${l.id}: needs an id, the look in words, a basis and a source`);
    }
    // The numbers and the models say the same, or one of them is old.
    same('crest', size('stands')?.[1]);
    same('tall', size('stands', (p) => !p.id.includes('crest'))?.[1]);
    same('wings', size('flies', (p) => x.wings.some((w) => p.id.startsWith(w.parts)))?.[0]);
    out.push(...bad.map((b) => `${x.id}: ${b}`));
  }
  return out;
}
