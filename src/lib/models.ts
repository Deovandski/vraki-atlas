// What the Models page says about each 3D model (src/pages/models.astro): its sizes, how sure they are, and where it is
// used. All of it is read from models/ at the build, so a new model shows up by itself.
import fs from 'node:fs';
import path from 'node:path';
import { nameOfLayout } from '../atlas/actions.ts';
import { inView, townsOf } from '../atlas/model-places.ts';
import { Atlas } from '../atlas/model.ts';
import type { Second } from '../atlas/pixel/inside.ts';
import {
  BASIS,
  joined,
  type Basis,
  type Creature,
  type Creatures,
  type Shape,
  type Solid,
  type V3,
} from '../models/model.ts';
import type { Folk } from '../models/folk.ts';
import type { Roster } from '../models/roster.ts';
import type { Use } from '../models/where.ts';

const read = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;
interface Made {
  id: string;
  name: string;
  status: 'draft' | 'official';
  file: string;
  made: 'code' | 'hand';
  box: [V3, V3];
  triangles: number;
  light?: { file: string; triangles: number };
  solid: Solid[];
}
/** One line of "Where it is": some places with the same words, each with its own way to the map. */
export interface Spot {
  words: string;
  towns: { id: string; name: string }[];
}
/** The groups of the page's list, in its order. */
export const GROUPS = {
  town: 'In the towns',
  creature: 'Creatures',
  human: 'Humans',
  race: 'Other races',
  guard: 'Guards',
  wear: 'Hats, hair and tools',
} as const;
export type Group = keyof typeof GROUPS;
export interface Model extends Made {
  what: string;
  /** Wide, high and deep, in metres. */
  size: V3;
  /** How large its files are, in KB. */
  kb: { full: number; light?: number };
  sizes?: Shape['sizes'];
  sources: string[];
  /** How many of its parts are drawn in a picture, stated, or proposed. */
  sure: Record<Basis, number>;
  /** What it is made of, and the colours of each. */
  colours: { material: string; all: string[] }[];
  /** Another model that goes on this one, or that this one goes on: the seat of a creature's rider. */
  partner?: { id: string; words: string };
  creature?: Creature;
  spots: Spot[];
  /** What people wear or carry: in how many places somebody does. */
  worn: number;
  group: Group;
}

/** The words of a shape, with what it takes over from another one. */
function shapeOf(id: string): Shape | undefined {
  const file = path.join('models', 'shapes', `${id}.json`);
  if (!fs.existsSync(file)) return undefined;
  const own = read<Shape>(file);
  return own.like ? joined(own, read<Shape>(path.join('models', 'shapes', `${own.like.model}.json`))) : own;
}

export function modelsOf(): Model[] {
  const { models } = read<{ models: Made[] }>('models/made/index.json'),
    { uses } = read<{ uses: Use[] }>('public/data/models/where.json'),
    { creatures } = read<Creatures>('models/creatures.json'),
    folk = read<Folk>('models/folk.json'),
    { wears } = read<Roster>('models/people.json'),
    second = read<Second>('drafts/sides.json'),
    layouts = fs
      .readdirSync('drafts/layouts')
      .filter((f) => f.endsWith('.json'))
      .map((f) => read<unknown>(path.join('drafts', 'layouts', f))),
    atlas = new Atlas({ world: read('world/world-map.json'), layouts, unplaced: [] } as never),
    town = (id: string): { id: string; name: string } => ({ id, name: nameOfLayout(atlas, id) }),
    kb = (file: string): number => Math.max(1, Math.round(fs.statSync(path.join('models', 'made', file)).size / 1024));

  const spotsOf = (id: string): Spot[] => {
    const all = uses.filter((u) => u.model === id),
      // A guard in a room is told as the things in it are.
      mine = all.filter((u) => (u.as !== 'post' || u.kind === 'room') && u.kind !== 'worn'),
      out: Spot[] = [];
    for (const view of [...new Set(mine.map((u) => u.view))]) {
      const towns = townsOf(second, view).map(town),
        { marks, rows } = inView(atlas, second, mine, view, id),
        lamps = rows.reduce((n, r) => n + r.at.length, 0);
      for (const where of new Set(marks.map((m) => m.where))) {
        const n = marks.filter((m) => m.where === where).length;
        out.push({ words: n > 1 ? `${where}, ${n} of them` : where, towns });
      }
      if (lamps) out.push({ words: `${lamps.toLocaleString('en')} along ${rows.length} roads`, towns });
    }
    const homes = mine.filter((u) => u.as === 'houses').map((u) => town(u.view));
    if (homes.length) out.push({ words: 'On the houses', towns: homes.sort((a, b) => a.name.localeCompare(b.name)) });
    const people = mine.filter((u) => u.as === 'folk');
    for (const patrol of [false, true]) {
      const towns = people.filter((u) => (u.kind === 'patrol') === patrol).map((u) => town(u.view));
      if (towns.length)
        out.push({
          words: patrol ? 'On patrol, now and then in the streets' : 'Among the people',
          towns: towns.sort((a, b) => a.name.localeCompare(b.name)),
        });
    }
    // The towns whose guards have the same posts share a line.
    const posts = new Map<string, Spot>();
    for (const view of new Set(all.filter((u) => u.as === 'post' && u.kind !== 'room').map((u) => u.view))) {
      const n = (...kinds: string[]): number =>
          all.filter((u) => u.view === view && kinds.includes(u.kind ?? '')).length,
        many = (n: number, one: string): string => (n ? `${n} ${one}${n > 1 ? 's' : ''}` : ''),
        at = [
          n('castle') && 'the castle',
          n('embassy') && 'the embassy',
          many(n('road'), 'gate'),
          many(n('dock'), 'landing'),
        ].filter(Boolean),
        words = `At ${at.join(', ').replace(/, ([^,]*)$/, ' and $1')}`;
      posts.set(words, { words, towns: [...(posts.get(words)?.towns ?? []), town(view)] });
    }
    return [...posts.values(), ...out];
  };

  const groupOf = (id: string): Group =>
    creatures.some((c) => c.models.some((x) => x.model === id || x.rider === id))
      ? 'creature'
      : wears.some((w) => w.model === id)
        ? 'wear'
        : folk.guards.some((g) => g.model === id)
          ? 'guard'
          : folk.bodies.some((b) => b.model === id)
            ? id.startsWith('human-')
              ? 'human'
              : 'race'
            : 'town';

  return models.map((m): Model => {
    const shape = shapeOf(m.id),
      parts = shape?.parts ?? [],
      its = creatures.flatMap((c) => c.models.map((x) => ({ ...x, creature: c }))),
      ridden = its.find((x) => x.model === m.id),
      rider = its.find((x) => x.rider === m.id);
    return {
      ...m,
      what: shape?.what ?? '',
      size: m.box[1].map((v, i) => v - m.box[0][i]) as V3,
      kb: { full: kb(m.file), ...(m.light && { light: kb(m.light.file) }) },
      sizes: shape?.sizes,
      sources: Object.values(shape?.sources ?? {}),
      sure: Object.fromEntries(BASIS.map((b) => [b, parts.filter((p) => p.basis === b).length])) as Record<
        Basis,
        number
      >,
      colours: [...new Set((shape?.paints ?? []).map((p) => p.material))].map((material) => ({
        material,
        all: shape!.paints.filter((p) => p.material === material).map((p) => p.colour),
      })),
      partner: ridden
        ? { id: ridden.rider, words: 'What a rider needs on it' }
        : rider && { id: rider.model, words: `The ${rider.creature.name} it goes on` },
      creature: ridden?.creature,
      spots: spotsOf(m.id),
      worn: uses.filter((u) => u.model === m.id && u.kind === 'worn').length,
      group: groupOf(m.id),
    };
  });
}
