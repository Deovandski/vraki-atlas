// Where each 3D model is used: at a spot of a town, in a room, along the roads, on the houses, or for the people who live
// there, what they wear, and the guards at their posts. It is all read from models/, so something that is added there
// shows up by itself. No screen code, and nothing here reads a file: the Models page (src/pages/models.astro) and the
// layer on the map (src/atlas/model-places.ts) both work from this one list.
import type { Made } from './folk.ts';
import type { Basis, Houses, Place, V2 } from './model.ts';

/** One use of a model. */
export interface Use {
  model: string;
  /** The town, or the second view (drafts/sides.json), that it belongs to. */
  view: string;
  /** One thing that stands somewhere, a row of them along a road, every house, a guard at a post, or people who go
   *  about: those who live there, and guards whose posts nobody has said. */
  as: 'thing' | 'road' | 'houses' | 'post' | 'folk';
  /** A thing: its id, the spot of the view it stands at, or the room and where in it. */
  id?: string;
  point?: string;
  room?: string;
  /** A post: the castle, the embassy, a road (a gate) or a dock. Of the people: a `patrol`, which comes by now and then,
   *  somebody of the World Lore (`named`), or something that is `worn` or carried. */
  kind?: string;
  /** Where they stand, in the units of the view. Nothing for the houses and the people, and for a thing at a spot, which has its own. */
  at?: V2[];
  basis?: Basis;
  source?: string;
}
/** The kinds of post that are a gate or a landing. They aren't spots of the layout's list of places. */
const GATES = ['road', 'dock'];
/** models/made/street-lamps.json. */
export interface Lit {
  roads: { place: string; way: string; model: string; at: [number, number, number][] }[];
}

/** What is needed of models/made/folk.json. */
export interface Living {
  races: { id: string; models: Record<string, string> }[];
  guards: { id: string; model: string }[];
  places: Pick<Made['places'][number], 'id' | 'races' | 'guards' | 'patrols'>[];
}

/** What is needed of models/made/roster.json: humans dress by where they grew up, so it knows who looks like what. */
export interface Walking {
  named: { model: string | null; wears?: { model: string }[]; where: { place: string }[] }[];
  places: { id: string; people: { race: string; model: string; wears: { model: string }[] }[] }[];
}

/** Every use of every model, those of one model after the other. `towns` are all places with a layout, for what is true
 *  everywhere. */
export function uses(
  places: Place[],
  lit: Lit,
  houses: Houses,
  folk: Living,
  towns: readonly string[],
  walking: Walking = { named: [], places: [] },
): Use[] {
  const out: Use[] = [];
  for (const { view, things, openings = [], posts = [] } of places) {
    for (const { id, model, point, room, at, basis, source } of things)
      if (model) out.push({ model, view, as: 'thing', id, point, room, ...(at && { at: [at] }), basis, source });
    for (const { id, model, rooms, at, basis, source } of openings)
      out.push({ model, view, as: 'thing', id, room: rooms.at(-1), at: [at], basis, source });
    for (const { guard, room, at, basis, source } of posts)
      out.push({
        model: folk.guards.find((g) => g.id === guard)!.model,
        view,
        as: 'post',
        id: guard,
        kind: 'room',
        room,
        at: [at],
        basis,
        source,
      });
  }
  for (const { place, way, model, at } of lit.roads)
    out.push({ model, view: place, as: 'road', id: way, at: at.map(([x, y]) => [x, y]) });
  // What is told of a town comes before its kingdom, and that before what is true everywhere.
  const lamps = houses.facts.filter((f) => f.about === 'lamp'),
    kingdoms = (town: string): string[] => houses.kingdoms.filter((k) => k.places.includes(town)).map((k) => k.id);
  for (const town of towns) {
    const mine = kingdoms(town),
      fact =
        lamps.find((f) => f.place === town) ??
        lamps.find((f) => f.kingdom && mine.includes(f.kingdom)) ??
        lamps.find((f) => !f.place && !f.kingdom);
    if (fact)
      out.push({
        model: String(fact.is),
        view: town,
        as: 'houses',
        id: fact.id,
        basis: fact.basis,
        source: fact.source,
      });
  }
  for (const { id: view, races, guards, patrols = [] } of folk.places) {
    if (!towns.includes(view)) continue;
    for (const race of folk.races)
      if (races[race.id] && race.id !== 'human')
        for (const model of Object.values(race.models)) out.push({ model, view, as: 'folk', id: race.id });
    const model = (id: string): string => folk.guards.find((g) => g.id === id)!.model;
    for (const id of patrols) out.push({ model: model(id), view, as: 'folk', id, kind: 'patrol' });
    for (const { id, basis, posts } of guards) {
      if (!posts.length) out.push({ model: model(id), view, as: 'folk', id, basis });
      for (const { at, kind, xy, basis } of posts)
        out.push({
          model: model(id),
          view,
          as: 'post',
          id,
          kind,
          basis,
          ...(GATES.includes(kind) ? { at: [xy] } : { point: at }),
        });
    }
  }
  // Once for each town, whoever wears it.
  const worn = new Set<string>(),
    walks = (view: string, model: string | null, id: string, kind?: string): void => {
      const key = `${view} ${model} ${kind === 'worn' ? kind : ''}`;
      if (!model || !towns.includes(view) || worn.has(key)) return;
      worn.add(key);
      out.push({ model, view, as: 'folk', id, ...(kind && { kind }) });
    };
  for (const { id, people } of walking.places)
    for (const p of people) {
      if (p.race === 'human') walks(id, p.model, p.race);
      for (const w of p.wears) walks(id, w.model, w.model, 'worn');
    }
  // Somebody of the lore only counts when nobody else there looks like them: the guards and the other races do.
  const dressed = new Set(out.filter((u) => u.as !== 'houses').map((u) => u.model));
  for (const p of walking.named)
    for (const { place } of p.where) {
      if (!dressed.has(p.model ?? '')) walks(place, p.model, 'human', 'named');
      for (const w of p.wears ?? []) walks(place, w.model, w.model, 'worn');
    }
  return out.sort((a, b) => a.model.localeCompare(b.model));
}
