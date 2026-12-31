// The people one meets on a walk: what models/people.json holds, what can be wrong with it, and models/made/roster.json,
// which gives everybody of the lore and some of the people of people/ a body, clothes, colours and a place. No files in
// here: tools/models.ts reads and writes them.
import { Faces, roll, type FaceRules } from '../people/face.ts';
import { at, badge, isGrown, living, RACES, type People } from '../people/file.ts';
import { ID, numbers, strange, twice } from './check.ts';
import type { Body, Folk } from './folk.ts';
import { BASIS, FORMAT, type Basis, type Shape } from './model.ts';

type Sex = 'female' | 'male';
export type Build = 'slim' | 'usual' | 'fat';
interface Told {
  basis: Basis;
  source: string;
}
/** What a human wears: by where they grew up, or by their trade. `fat` is the same clothes on a larger body. */
export interface Outfit extends Told {
  id: string;
  who: Sex;
  folk?: string;
  trade?: string;
  model: string;
  fat?: string;
}
/** A hat, hair, a beard, an apron or a tool. `for` has the words of people/faces.json that it is shown for. */
export interface Wear extends Told {
  model: string;
  on: 'head' | 'body' | 'hand';
  for: string[];
}
export interface Fat extends Told {
  folk?: string;
  place?: string;
  race?: string;
  /** How many of 100 humans are fat. For a race: how many times that. */
  of_100?: number;
  times?: number;
}
export interface Spot extends Told {
  place: string;
  view?: string;
  room?: string;
  point?: string;
  /** The part of the day they are there, as the clock has it: 0.5 is noon. */
  hours?: [number, number];
  /** The first or the last day, as [year, month, day]. */
  from?: [number, number, number];
  until?: [number, number, number];
}
export interface Named {
  /** Their entry on husbandoutworld.com and in people/profiles/. */
  id: string;
  name: string;
  sex?: Sex;
  race: string;
  model: string | null;
  tall?: number;
  build?: Build;
  child?: true;
  colours?: Partial<Record<Paint, string>>;
  bald?: true;
  wears?: { model: string; paints?: Record<string, string> }[];
  where: Spot[];
  /** What the lore doesn't say. */
  guess: string[];
  note?: string;
}
export interface Roster {
  format: number;
  _about: string[];
  outfits: Outfit[];
  wears: Wear[];
  fat: Fat[];
  named: Named[];
}
type Paint = 'skin' | 'hair' | 'eyes' | 'clothes' | 'trim';
const PAINTS: readonly string[] = ['skin', 'hair', 'eyes', 'clothes', 'trim'];
const COLOUR = /^[0-9a-f]{6}$/;
const LOOKS = ['sex', 'model', 'tall', 'build', 'colours', 'clothes', 'wears', 'where'];
/** The parts of a body that a hair model takes the place of. */
export const OWN_HAIR = ['head-hair', 'head-fringe', 'head-lock'];
const told = (x: Told): boolean => !!x.source && BASIS.includes(x.basis);

/** What the check needs of the rest of the Atlas. */
export interface Around {
  shapes: Map<string, Shape>;
  folk: Folk;
  places: Set<string>;
  rooms: Map<string, Set<string>>;
  points: Map<string, Set<string>>;
  profiles: string[];
  folks: string[];
  trades: Set<string>;
}
export function rosterProblems(r: Roster, a: Around): string[] {
  const out = r.format === FORMAT ? [] : [`its format is ${r.format}, not ${FORMAT}`],
    bodies = new Map(a.folk.bodies.map((b) => [b.model, b])),
    wear = new Map(r.wears.map((w) => [w.model, w]));
  const lines = (what: string, list: Told[], check: (x: never, bad: string[]) => void): void =>
    list.forEach((x, i) => {
      const bad = told(x) ? [] : ['needs a basis and a source'];
      check(x as never, bad);
      out.push(...bad.map((b) => `${what} ${i + 1}: ${b}`));
    });
  const body = (id: string, bad: string[]): void => {
    if (!bodies.has(id)) bad.push(`"${id}" has no line in "bodies" of folk.json`);
  };
  for (const id of twice(r.outfits.map((o) => `${o.id} ${o.who}`))) out.push(`has the outfit "${id}" twice`);
  for (const id of twice(r.wears.map((w) => w.model))) out.push(`has "${id}" twice in "wears"`);
  for (const id of twice(r.named.map((n) => n.id))) out.push(`has "${id}" twice in "named"`);
  lines('outfits', r.outfits, (o: Outfit, bad) => {
    bad.push(...strange(o, ['id', 'who', 'folk', 'trade', 'model', 'fat', 'basis', 'source']));
    if (!ID.test(o.id) || !['female', 'male'].includes(o.who)) bad.push('needs an id, and "female" or "male"');
    if (o.folk && !a.folks.includes(o.folk)) bad.push(`people/faces.json has no folk "${o.folk}"`);
    if (o.trade && !a.trades.has(o.trade)) bad.push(`nobody has the trade "${o.trade}"`);
    body(o.model, bad);
    if (o.fat) body(o.fat, bad);
  });
  for (const f of a.folks)
    for (const who of ['female', 'male'])
      if (!r.outfits.some((o) => !o.trade && o.folk === f && o.who === who && o.fat))
        out.push(`the ${who}s of "${f}" need an outfit for a usual and a fat body`);
  lines('wears', r.wears, (w: Wear, bad) => {
    bad.push(...strange(w, ['model', 'on', 'for', 'basis', 'source']));
    if (!a.shapes.has(w.model)) bad.push(`there is no model called "${w.model}"`);
    if (!['head', 'body', 'hand'].includes(w.on)) bad.push('is on the "head", the "body" or in the "hand"');
  });
  lines('fat', r.fat, (f: Fat, bad) => {
    bad.push(...strange(f, ['folk', 'place', 'race', 'of_100', 'times', 'basis', 'source']));
    if (f.folk && !a.folks.includes(f.folk)) bad.push(`people/faces.json has no folk "${f.folk}"`);
    if (f.place && !a.places.has(f.place)) bad.push(`there is no place called "${f.place}"`);
    if (f.race && !(RACES as readonly string[]).includes(f.race)) bad.push(`there is no race called "${f.race}"`);
    const n = f.race ? f.times : f.of_100;
    if (typeof n !== 'number' || n < 0 || n > (f.race ? 1 : 100)) bad.push('needs "of_100", or "times" for a race');
  });
  if (!r.fat.some((f) => !f.folk && !f.place && !f.race)) out.push('fat: needs a line for everywhere else');
  for (const id of a.profiles) if (!r.named.some((n) => n.id === id)) out.push(`"named" has nobody for "${id}"`);
  for (const n of r.named) {
    const bad = strange(n, 'id name sex race model tall build child colours bald wears where guess note'.split(' '));
    if (!a.profiles.includes(n.id)) bad.push('has no profile in people/profiles/');
    if (!n.name) bad.push('needs a name');
    for (const g of n.guess) if (!LOOKS.includes(g)) bad.push(`guesses "${g}", which nobody reads`);
    if (n.model === null) {
      if (!n.note) bad.push('has no model, so it needs a note that says why');
    } else {
      body(n.model, bad);
      if (!(n.tall && n.tall > 0.4 && n.tall < 4)) bad.push('needs to be between 0.4 and 4 metres "tall"');
      if (!n.sex || !n.build) bad.push('needs a "sex" and a "build"');
      if (/-fat$/.test(n.model) && n.build !== 'fat') bad.push('has a fat body and isn’t fat');
    }
    for (const [k, c] of Object.entries(n.colours ?? {}))
      if (!PAINTS.includes(k) || !COLOUR.test(c)) bad.push(`has a colour "${k}" that nobody can read`);
      else if (n.model && !bodies.get(n.model)?.paints[k as Paint]) bad.push(`its model has no paint for "${k}"`);
    for (const w of n.wears ?? []) {
      const s = a.shapes.get(w.model);
      if (!wear.has(w.model)) bad.push(`wears "${w.model}", which isn't in "wears"`);
      if (n.model && !bodies.get(n.model)?.holds) bad.push(`"${n.model}" has nowhere to wear anything`);
      for (const [p, c] of Object.entries(w.paints ?? {}))
        if (!COLOUR.test(c) || !s?.paints.some((x) => x.id === p)) bad.push(`"${w.model}" has no paint "${p}"`);
    }
    for (const w of n.where) {
      bad.push(...strange(w, 'place view room point hours from until basis source'.split(' ')));
      if (!told(w)) bad.push(`${w.place}: needs a basis and a source`);
      if (!a.places.has(w.place)) bad.push(`there is no place called "${w.place}"`);
      if (w.room && !a.rooms.get(w.view ?? '')?.has(w.room)) bad.push(`"${w.view}" has no room "${w.room}"`);
      if (w.point && !a.points.get(w.view ?? w.place)?.has(w.point))
        bad.push(`"${w.view ?? w.place}" has no spot "${w.point}"`);
      if (w.hours && !(numbers(w.hours, 2) && w.hours.every((h) => h >= 0 && h <= 1)))
        bad.push(`${w.place}: "hours" are two parts of a day, from 0 to 1`);
      for (const d of [w.from, w.until])
        if (d && !numbers(d, 3)) bad.push(`${w.place}: a day is a year, month and day`);
    }
    out.push(...bad.map((b) => `${n.id}: ${b}`));
  }
  return out;
}

/** How wide a body is that has no model of its own for it. */
const WIDE: Record<Build, number> = { slim: 0.92, usual: 1, fat: 1.2 };
/** How a build of the face goes with being fat. The shares of people/faces.json come out at one. */
const ROUND: Record<string, number> = { thin: 0.3, plain: 0.93, round: 2.25, broad: 1.03 };
const fine = (n: number): number => Math.round(n * 1000) / 1000;
const mix = (a: string, b: string, t: number): string =>
  [0, 2, 4]
    .map((k) => Math.round(parseInt(a.slice(k, k + 2), 16) * (1 - t) + parseInt(b.slice(k, k + 2), 16) * t))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');

export interface Seen {
  /** How much wider and higher than its model. */
  size: [number, number];
  model: string;
  build: Build;
  tall: number;
  colours: Partial<Record<Paint, string>>;
  bald?: true;
  wears: { model: string; paints?: Record<string, string> }[];
}
export interface Walker extends Seen {
  region: string;
  who: number;
  name: string;
  female: boolean;
  race: string;
  born: number;
  trade?: string;
  traits: string[];
}
export interface MadeRoster {
  outfits: object[];
  wears: object[];
  named: object[];
  places: { id: string; folk?: string; fat: number; people: Walker[] }[];
}
/** The share of a place's humans who are fat, of 100: its own line, or its folk's, or the one for everywhere. */
export const fatOf = (r: Roster, place: string, folk?: string): number =>
  (
    r.fat.find((f) => f.place === place) ??
    r.fat.find((f) => folk && f.folk === folk) ??
    r.fat.find((f) => !f.place && !f.folk && !f.race)!
  ).of_100!;

/** `high` is how tall each model is, in metres, and `paints` has the paints of each. */
export function madeRoster(
  r: Roster,
  folk: Folk,
  high: Map<string, number>,
  paints: Map<string, string[]>,
  all: People[],
  rules: FaceRules,
  year: number,
): MadeRoster {
  const body = new Map<string, Body>(folk.bodies.map((b) => [b.model, b])),
    size = (model: string, tall: number, build: Build, own: boolean): [number, number] => {
      const k = tall / high.get(model)!;
      return [fine(k * (own ? 1 : WIDE[build])), fine(k)];
    },
    // Only the colours that the model has a paint for.
    only = (model: string, c: Partial<Record<Paint, string>>): Seen['colours'] =>
      Object.fromEntries(Object.entries(c).filter(([k]) => body.get(model)?.paints[k as Paint])),
    range = (race: string): [number, number] =>
      folk.races.find((x) => x.id === race)!.facts.find((f) => f.about === 'tall')!.is as [number, number],
    worn = (kind: string, word: string | undefined): string | undefined =>
      r.wears.find((w) => w.model.startsWith(`${kind}-`) && !!word && w.for.includes(word))?.model;
  const places = new Map<string, MadeRoster['places'][number]>();
  for (const people of all) {
    const t = people.tables,
      faces = new Faces(people, rules),
      by = new Map<string, number[]>();
    for (const i of living(people, year)) {
      // Somebody of a town that lies in the layout of another, such as High-Gandew, is met in both.
      const home = t.places[at(people.all[i].homes, year)];
      for (const id of [home.id, ...(home.in ? [home.in] : [])]) {
        if (!by.has(id)) by.set(id, []);
        by.get(id)!.push(i);
      }
    }
    for (const [id, ids] of by) {
      const here = rules.homes[id] ?? t.region,
        fat = fatOf(r, id, here),
        // Guards are at their posts, and a child is never shown by name.
        some = ids
          .filter((i) => isGrown(people.all[i], year) && year - people.all[i].born >= 18)
          .filter((i) => !/guard|courtesan/i.test(t.trades[at(people.all[i].trades, year)]?.name ?? ''))
          .sort((a, b) => roll(t.region, a, 'walks') - roll(t.region, b, 'walks') || a - b)
          .slice(0, Math.min(30, Math.max(8, Math.round(ids.length / 20))));
      const walker = (i: number): Walker => {
        const p = people.all[i],
          race = RACES[p.race],
          sex: Sex = p.female ? 'female' : 'male',
          trade = t.trades[at(p.trades, year)]?.name,
          look = faces.look(i, year)!,
          shape = look.head.split('-')[0],
          dice = (about: string): number => roll(t.region, i, about),
          times = race === 'human' ? 1 : (r.fat.find((f) => f.race === race)?.times ?? 0),
          build: Build =
            dice('fat') < (fat / 100) * times * (ROUND[shape] ?? 1) ? 'fat' : shape === 'thin' ? 'slim' : 'usual',
          [lo, hi] = range(race),
          half = (dice('tall') + dice('tall-too')) / 2,
          tall = fine(
            race === 'human'
              ? p.female
                ? lo + half * (hi - lo) * 0.7
                : lo + (0.25 + half * 0.75) * (hi - lo)
              : lo + half * (hi - lo),
          ),
          own = Object.keys(rules.folks).find((k) => rules.folks[k] === faces.folk(i)),
          outfit =
            race === 'human'
              ? (r.outfits.find((o) => o.trade && o.trade === trade && o.who === sex && (!o.folk || o.folk === here)) ??
                r.outfits.find((o) => !o.trade && o.folk === own && o.who === sex)!)
              : undefined,
          model =
            (outfit && (build === 'fat' ? outfit.fat : undefined)) ??
            outfit?.model ??
            folk.races.find((x) => x.id === race)!.models.find((m) => m.who === sex)!.model,
          hair = mix(look.hair, rules.grey, look.grey),
          wears: Walker['wears'] = [],
          wear = (model: string | undefined, c: Record<string, string | undefined> = {}): void => {
            if (!model) return;
            const mine = Object.entries(c).filter(([k, v]) => v && paints.get(model)?.includes(k)) as [
              string,
              string,
            ][];
            wears.push({ model, ...(mine.length && { paints: Object.fromEntries(mine) }) });
          },
          bald = look.style === 'bald' || look.style === 'shaved';
        if (body.get(model)?.holds) {
          if (!bald) wear(worn('hair', look.style), { hair });
          wear(worn('hat', look.hat), { hat: look.hat_colour, band: look.band });
          wear(worn('beard', look.beard), { hair });
          // A uniform is whole, so nothing goes over it.
          if (!outfit?.trade) wear(worn('apron', `${look.work}-${sex}${build === 'fat' ? '-fat' : ''}`));
          wear(worn('tool', look.tool));
        }
        return {
          region: t.region,
          who: i,
          name: badge(people, p, year),
          female: p.female,
          race,
          born: p.born,
          ...(trade && { trade }),
          traits: p.traits.filter((x) => x >= 0 && t.traits[x]).map((x) => t.traits[x]),
          model,
          build,
          tall,
          size: size(model, tall, build, /-fat$/.test(model)),
          colours: only(model, {
            skin: look.skin,
            hair,
            eyes: look.eye,
            // A uniform keeps its own colours.
            ...(!outfit?.trade && { clothes: look.main, trim: look.trim }),
          }),
          ...(bald && { bald: true as const }),
          wears,
        };
      };
      places.set(id, { id, folk: here, fat, people: some.map(walker) });
    }
  }
  return {
    outfits: r.outfits.map(({ basis, source: _, ...o }) => ({ ...o, basis })),
    wears: r.wears.map(({ model, on }) => ({ model, on, ...(model.startsWith('hair-') && { hides: OWN_HAIR }) })),
    named: r.named.map((n) =>
      n.model
        ? {
            ...n,
            // A child has a larger head for its height, so it is a little wider than a grown one made smaller.
            size: size(n.model, n.tall!, n.build!, /-fat$/.test(n.model)).map((v, k) =>
              n.child && !k ? fine(v * 1.12) : v,
            ),
          }
        : n,
    ),
    places: [...places.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
  };
}
