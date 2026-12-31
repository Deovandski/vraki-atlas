// The races of Vraki and the guards of its towns: what models/folk.json holds, what can be wrong with it, and
// models/made/folk.json, which says for every place who lives there and which guards are on duty. No files in here:
// tools/models.ts reads and writes them.
import type { FaceRules } from '../people/face.ts';
import { at, living, RACES, type People } from '../people/file.ts';
import { ID, numbers, strange, twice } from './check.ts';
import { bounds, mesh } from './mesh.ts';
import { BASIS, FORMAT, type Basis, type Shape, type V3 } from './model.ts';

/** One thing that is true about a race or about the guards of a place. */
export interface FolkFact {
  id: string;
  about: string;
  is: number | string | boolean | (number | string)[];
  say: string;
  basis: Basis;
  source: string;
}
export interface FolkRace {
  id: string;
  name: string;
  /** Whether one meets them in a town. */
  lives: boolean;
  models: { who: 'female' | 'male'; model: string }[];
  /** Only for a race that people/ doesn't have: how many in 100 of those who live in a place. */
  homes?: { place: string; of_100: number; basis: Basis; source: string }[];
  facts: FolkFact[];
}
export interface FolkGuard {
  id: string;
  name: string;
  model: string;
  race: string;
  /** The places they guard, by id, or every town with an embassy. */
  places: { in?: string[]; embassies?: true; basis: Basis; source: string }[];
  /** Where they stand: "gates", "embassy", or a spot of a layout. */
  stands: { at: string; basis: Basis; source: string }[];
  facts: FolkFact[];
}
export interface Body {
  model: string;
  /** The paints of the model that a game may give another colour, by what they are. */
  paints: Partial<Record<(typeof PAINTS)[number], string[]>>;
  /** Where it bends: the parts whose id starts with `parts`, around the spot `at`. */
  joints: { parts: string; at: V3 }[];
  /** Where a hat, hair or a beard goes, and what is held: the zero of that model comes here. `wide` is how much wider it
   *  has to be. The first moves with the head, the second with the lower arm of the east side. */
  holds?: { head: { at: V3; wide: number }; hand: { at: V3 } };
}
export interface Folk {
  format: number;
  _about: string[];
  races: FolkRace[];
  guards: FolkGuard[];
  bodies: Body[];
}
/** What of a layout is needed here. */
export interface Town {
  id: string;
  places: { id: string; at: [number, number] }[];
  gates?: { id: string; kind: string; at: [number, number] }[];
}
/** Where patrols can go: the zones of an economic region and of an encounter of danger/, and the regions of a place. */
export interface Ground {
  regions: Map<string, string[]>;
  encounters: Map<string, string[]>;
  of: Map<string, string[]>;
}
/** The spot of the embassy in each town that has one. */
export type Embassies = Map<string, string>;

const PAINTS = ['skin', 'hair', 'eyes', 'clothes', 'trim'] as const;
/** What a fact can be about, and what its `is` has to be. */
const range = (v: unknown, most: number): boolean =>
    numbers(v, 2) && (v as number[])[0] > 0 && (v as number[])[0] <= (v as number[])[1] && (v as number[])[1] <= most,
  words = (v: unknown): boolean => Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string' && x);
const OF_RACE: Record<string, (v: unknown) => boolean> = {
  tall: (v) => range(v, 5),
  where: (v) => typeof v === 'string' && !!v,
};
const OF_GUARD: Record<string, (v: unknown) => boolean> = {
  walks: (v) => v === 'alone' || v === 'group',
  many: (v) => range(v, 50) && (v as number[]).every(Number.isInteger),
  carries: words,
  quiet: (v) => typeof v === 'boolean',
  /** Where they patrol: an economic region of the map, or where an encounter of danger/encounters.json happens. */
  region: (v) => typeof v === 'string' && ID.test(v),
  encounter: (v) => typeof v === 'string' && !!v,
  /** How many patrol together, and that one road circle in so many has a patrol. */
  patrol: (v) => range(v, 50) && (v as number[]).every(Number.isInteger),
  every: (v) => Number.isInteger(v) && (v as number) > 0,
  /** A creature of models/creatures.json. */
  rides: (v) => typeof v === 'string' && ID.test(v),
};
/** A joint further than this from its own parts is a mistake, in metres. */
const NEAR = 0.12;

function factProblems(facts: FolkFact[], known: Record<string, (v: unknown) => boolean>): string[] {
  const bad = twice(facts.map((f) => f.about)).map((a) => `says two things of its "${a}"`);
  for (const f of facts) {
    const say = (y: string): void => void bad.push(`${f.id}: ${y}`);
    strange(f, ['id', 'about', 'is', 'say', 'basis', 'source']).forEach(say);
    if (!ID.test(f.id)) say('needs an id of small letters, numbers and hyphens');
    if (!(f.about in known)) say(`is about "${f.about}", which nobody reads`);
    else if (!known[f.about](f.is)) say(`has something in "is" that doesn't fit "${f.about}"`);
    if (!f.say) say('needs the fact in words');
    if (!told(f)) say('needs a basis and a source');
  }
  return bad;
}
const told = (x: { basis: Basis; source: string }): boolean => !!x.source && BASIS.includes(x.basis);

/** `shapes` has every model by its id. `places` has every place somebody can live in, `towns` every layout. */
export function folkProblems(
  f: Folk,
  shapes: Map<string, Shape>,
  places: Set<string>,
  towns: Map<string, Town>,
  embassies: Embassies,
  ground: Ground,
  /** The models that people wear in models/people.json. */
  worn: ReadonlySet<string> = new Set(),
): string[] {
  const out = f.format === FORMAT ? [] : [`its format is ${f.format}, not ${FORMAT}`],
    used = new Set<string>(worn);
  for (const id of twice([...f.races, ...f.guards].map((x) => x.id))) out.push(`has "${id}" twice`);
  for (const id of twice(f.bodies.map((x) => x.model))) out.push(`has the body of "${id}" twice`);
  const model = (id: string, bad: string[]): void => {
    used.add(id);
    if (!shapes.has(id)) bad.push(`there is no model called "${id}"`);
    if (!f.bodies.some((b) => b.model === id)) bad.push(`"${id}" has no line in "bodies"`);
  };
  for (const r of f.races) {
    const bad = strange(r, ['id', 'name', 'lives', 'models', 'homes', 'facts']),
      tall = r.facts.find((x) => x.about === 'tall')?.is as [number, number] | undefined;
    if (!ID.test(r.id) || !r.name) bad.push('needs an id of small letters, and a name');
    if (!tall) bad.push('needs a fact about how "tall" they are');
    if (r.models.length && r.models.map((m) => m.who).join() !== 'female,male')
      bad.push('needs a model of a female and of a male, in this order');
    for (const m of r.models) {
      model(m.model, bad);
      const s = shapes.get(m.model),
        high = s && bounds(s.parts.map((p) => mesh(p)))[1][1];
      if (tall && high && (high < tall[0] - 0.05 || high > tall[1] + 0.1))
        bad.push(`"${m.model}" is ${high.toFixed(2)} metres tall, and they are ${tall.join(' to ')}`);
    }
    for (const h of r.homes ?? []) {
      if (!places.has(h.place)) bad.push(`there is no place called "${h.place}"`);
      if (!(h.of_100 > 0 && h.of_100 <= 100)) bad.push(`${h.place}: "of_100" goes from 0 to 100`);
      if (!told(h)) bad.push(`${h.place}: needs a basis and a source`);
    }
    if ((RACES as readonly string[]).includes(r.id) && r.homes) bad.push('its homes are counted in people/, not here');
    if (!r.lives && r.homes) bad.push('has homes, and nobody meets one');
    out.push(...[...bad, ...factProblems(r.facts, OF_RACE)].map((b) => `${r.id}: ${b}`));
  }
  for (const g of f.guards) {
    const bad = strange(g, ['id', 'name', 'model', 'race', 'places', 'stands', 'facts']),
      is = (about: string): unknown => g.facts.find((x) => x.about === about)?.is;
    if (!ID.test(g.id) || !g.name) bad.push('needs an id of small letters, and a name');
    if (!f.races.some((r) => r.id === g.race)) bad.push(`there is no race called "${g.race}"`);
    model(g.model, bad);
    const at = g.places.flatMap((p) => p.in ?? []);
    for (const id of twice(at)) bad.push(`guards "${id}" twice`);
    for (const id of at) if (!places.has(id)) bad.push(`there is no place called "${id}"`);
    for (const p of g.places) if (!p.in === !p.embassies || !told(p)) bad.push('needs places, a basis and a source');
    for (const s of g.stands) {
      if (!told(s)) bad.push(`${s.at}: needs a basis and a source`);
      if (s.at !== 'gates' && s.at !== 'embassy' && !at.some((id) => towns.get(id)?.places.some((p) => p.id === s.at)))
        bad.push(`no place they guard has the spot "${s.at}"`);
    }
    if (is('walks') === undefined) bad.push('needs a fact about how one "walks"');
    if ((is('walks') === 'group') !== (is('many') !== undefined))
      bad.push('says how "many" only when they go in a group');
    const [region, encounter] = [is('region'), is('encounter')] as (string | undefined)[];
    if (region && !ground.regions.has(region)) bad.push(`there is no economic region called "${region}"`);
    if (encounter && !ground.encounters.has(encounter)) bad.push(`danger/ has no encounter called "${encounter}"`);
    if (region && encounter) bad.push('patrols either a "region" or where an "encounter" is');
    for (const about of ['patrol', 'every'])
      if ((is(about) === undefined) !== (!region && !encounter)) bad.push(`a patrol needs a place and "${about}"`);
    out.push(...[...bad, ...factProblems(g.facts, OF_GUARD)].map((b) => `${g.id}: ${b}`));
  }
  for (const [town, spot] of embassies)
    if (!towns.get(town)?.places.some((p) => p.id === spot)) out.push(`the embassy of "${town}" isn't in its layout`);
  for (const b of f.bodies) {
    const bad = strange(b, ['model', 'paints', 'joints', 'holds']),
      s = shapes.get(b.model);
    if (!used.has(b.model)) bad.push('no race and no guard looks like it');
    for (const [k, list] of Object.entries(b.paints)) {
      if (!(PAINTS as readonly string[]).includes(k)) bad.push(`has paints for "${k}", which nobody reads`);
      for (const p of list) if (s && !s.paints.some((x) => x.id === p)) bad.push(`its model has no paint "${p}"`);
    }
    if (b.holds && !(numbers(b.holds.head?.at, 3) && b.holds.head.wide > 0 && numbers(b.holds.hand?.at, 3)))
      bad.push('"holds" needs a spot for the head, how wide, and a spot for the hand');
    for (const id of twice(b.joints.map((j) => j.parts))) bad.push(`bends "${id}" twice`);
    for (const j of b.joints) {
      const parts = s?.parts.filter((p) => p.id.startsWith(j.parts)) ?? [];
      if (!numbers(j.at, 3)) bad.push(`${j.parts}: needs three numbers in "at"`);
      else if (!parts.length) bad.push(`no part of it starts with "${j.parts}"`);
      else {
        const [lo, hi] = bounds(parts.map((p) => mesh(p)));
        if (j.at.some((v, k) => v < lo[k] - NEAR || v > hi[k] + NEAR))
          bad.push(`${j.parts}: "at" is far from its parts`);
      }
    }
    out.push(...bad.map((x) => `${b.model}: ${x}`));
  }
  return out;
}

export interface Lived {
  /** How many people the place has in people/, and how many of them are its city guards. */
  people: number;
  guards: number;
  in?: string;
  region: string;
  races: Record<string, number>;
}
/** Who lives where in a year, as people/ has it. A village that is part of a kingdom's layout counts there too. */
export function lived(all: People[], year: number): Map<string, Lived> {
  const out = new Map<string, Lived>();
  for (const p of all) {
    const t = p.tables,
      guard = t.trades.map((x) => /^City guard/.test(x.name));
    for (const i of living(p, year)) {
      const who = p.all[i],
        home = t.places[at(who.homes, year)],
        race = RACES[who.race];
      for (const [id, within] of [[home.id, home.in], ...(home.in ? [[home.in]] : [])] as [string, string?][]) {
        let l = out.get(id);
        if (!l) out.set(id, (l = { people: 0, guards: 0, ...(within && { in: within }), region: t.region, races: {} }));
        l.people++;
        l.races[race] = (l.races[race] ?? 0) + 1;
        if (guard[at(who.trades, year)]) l.guards++;
      }
    }
  }
  return out;
}

export interface Made {
  format: number;
  year: number;
  races: object[];
  folks: object[];
  guards: object[];
  places: {
    id: string;
    in?: string;
    people?: number;
    races: Record<string, number>;
    folk?: string;
    city_guards?: number;
    guards: { id: string; basis: Basis; posts: { at: string; kind: string; xy: [number, number]; basis: Basis }[] }[];
    /** Whose patrols come by now and then. */
    patrols?: string[];
  }[];
}
const colours = (list: [string, number][], table: Record<string, string>): [string, number][] =>
  list.map(([id, n]) => [table[id], n]);

/** models/made/folk.json: the same facts, worked out for each place, so that a game runs nothing. */
export function made(
  f: Folk,
  homes: Map<string, Lived>,
  towns: Map<string, Town>,
  embassies: Embassies,
  ground: Ground,
  faces: FaceRules,
  year: number,
): Made {
  const is = (x: { facts: FolkFact[] }): Record<string, unknown> => ({
      ...Object.fromEntries(x.facts.map((y) => [y.about, y.is])),
      proposed: x.facts.filter((y) => y.basis === 'proposed').map((y) => y.about),
    }),
    others = f.races.flatMap((r) => (r.homes ?? []).map((h) => ({ race: r.id, ...h }))),
    ids = [...new Set([...homes.keys(), ...others.map((h) => h.place)])].sort();
  const posts = (g: FolkGuard, id: string): Made['places'][number]['guards'][number]['posts'] => {
    const town = towns.get(id);
    return g.stands.flatMap((s) => {
      if (s.at === 'gates')
        return g.places.some((p) => p.in?.includes(id))
          ? (town?.gates ?? []).map((x) => ({ at: x.id, kind: x.kind, xy: x.at, basis: s.basis }))
          : [];
      const spot = s.at === 'embassy' ? embassies.get(id) : s.at,
        found = town?.places.find((p) => p.id === spot);
      return found
        ? [{ at: found.id, kind: s.at === 'embassy' ? 'embassy' : 'castle', xy: found.at, basis: s.basis }]
        : [];
    });
  };
  // Where a guard patrols is said with the zones themselves, so that a game needs no other list.
  const guard = (g: FolkGuard): object => {
    const { region, encounter, patrol, every, proposed, ...rest } = is(g),
      zones = region ? ground.regions.get(String(region)) : ground.encounters.get(String(encounter)),
      names: Record<string, string> = { patrol: 'patrol.many', every: 'patrol.every', region: 'patrol.zones' };
    return {
      ...rest,
      ...(zones && { patrol: { ...(region ? { region } : {}), many: patrol, every, zones } }),
      proposed: (proposed as string[]).map((p) => names[p] ?? p),
    };
  };
  return {
    format: FORMAT,
    year,
    races: f.races
      .filter((r) => r.lives)
      .map((r) => {
        // A Sorefaries takes after its parents, and those are mostly Wozefaries.
        const look = faces.races[r.id === 'sorefaries' ? 'wozefaries' : r.id];
        return {
          id: r.id,
          name: r.name,
          ...is(r),
          models: Object.fromEntries(r.models.map((m) => [m.who, m.model])),
          ...(look && {
            hair: { female: colours(look.hair.f, faces.hair), male: colours(look.hair.m, faces.hair) },
            eyes: colours(look.eyes, faces.eyes),
          }),
        };
      }),
    folks: Object.entries(faces.folks).map(([id, k]) => ({
      id,
      skins: faces.skins.map((c, i) => [c, k.skins[i]]).filter(([, n]) => n),
      clothes: k.colours,
    })),
    guards: f.guards.map((g) => ({ id: g.id, name: g.name, model: g.model, race: g.race, ...guard(g) })),
    places: ids.map((id) => {
      const l = homes.get(id),
        more = others.filter((h) => h.place === id),
        left = 100 - more.reduce((n, h) => n + h.of_100, 0),
        fine = (n: number): number => Math.round(n * 10) / 10,
        // A kingdom's patrols go where somebody lives in its region, but not to the seat of others, such as Forway.
        seat = f.guards.some((g) => g.id === id || g.id === l?.in),
        patrols = f.guards
          .filter(
            (g) => l && !seat && g.facts.some((x) => x.about === 'region' && ground.of.get(id)?.includes(String(x.is))),
          )
          .map((g) => g.id),
        folk = l && (faces.homes[id] ?? (l.in && faces.homes[l.in]) ?? l.region);
      return {
        id,
        ...(l?.in && { in: l.in }),
        ...(l && { people: l.people }),
        races: Object.fromEntries([
          ...RACES.filter((r) => l?.races[r]).map((r): [string, number] => [r, fine((l!.races[r] * left) / l!.people)]),
          ...more.map((h): [string, number] => [h.race, h.of_100]),
        ]),
        ...(folk && { folk }),
        ...(l && { city_guards: l.guards }),
        guards: f.guards.flatMap((g) => {
          // Whoever guards a kingdom guards the villages that are part of its layout.
          const by =
            g.places.find((p) => p.in?.includes(id) || (l?.in && p.in?.includes(l.in))) ??
            g.places.find((p) => p.embassies && embassies.has(id));
          return by ? [{ id: g.id, basis: by.basis, posts: posts(g, id) }] : [];
        }),
        ...(patrols.length && { patrols }),
      };
    }),
  };
}
