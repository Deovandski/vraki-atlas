// 3D models for games that are walked through: what a thing looks like (models/shapes/), and what stands where
// (models/places/). The format is in models/README.md. No screen code, and nothing here reads a file.
import type { Hole, Opening, Post, Surface } from './rooms.ts';

export const FORMAT = 1;
export type V2 = [number, number];
export type V3 = [number, number, number];
/** The same three words as in a layout: in one of Deovandski's pictures, in the lore, or an idea of Claude's. */
export const BASIS = ['drawn', 'stated', 'proposed'] as const;
export type Basis = (typeof BASIS)[number];

/** What something is made of, for a reader that has its own stone or its own water. */
export const MATERIALS = [
  'stone',
  'wood',
  'metal',
  'cloth',
  'glass',
  'leaves',
  'paper',
  'water',
  'fire',
  'feathers',
  'horn',
  'skin',
  'hair',
  'fur',
  'leather',
] as const;
export interface Paint {
  id: string;
  /** `rrggbb`, as the eye sees it (sRGB). */
  colour: string;
  material: (typeof MATERIALS)[number];
  /** It gives light of its own, in its own colour, as the glass of a lamp does. */
  glows?: true;
}

interface Any {
  id: string;
  paint: string;
  /** Where the part's own zero goes, in metres. */
  at?: V3;
  /** Degrees clockwise, seen from above. */
  turn?: number;
  basis: Basis;
  /** An id of the model's `sources`. */
  source: string;
  /** Too fine to see from across a street, so the light model leaves it out. */
  near?: boolean;
}
/** Six flat sides. Its zero is the middle of its foot. */
export interface Box extends Any {
  form: 'box';
  size: V3;
}
/** A round thing, larger or smaller along each axis. Its zero is its middle. */
export interface Ball extends Any {
  form: 'ball';
  size: V3;
}
/** An outline that goes round, as on a potter's wheel: `profile` is [away from the middle, up]. */
export interface Turned extends Any {
  form: 'turned';
  profile: V2[];
  sides?: number;
}
/** A flat outline with a thickness, half of it on each side. */
export interface Sheet extends Any {
  form: 'sheet';
  /** What the two numbers of a corner are: front [x, y], side [z, y] or flat [x, z]. */
  plane: 'front' | 'side' | 'flat';
  outline: V2[];
  thick: number;
}
/** A path with a width and a height at every point: [x, y, z, wide, high]. */
export interface Tube extends Any {
  form: 'tube';
  path: [number, number, number, number, number][];
  /** Into how many pieces the way from one point to the next is bent. 1 is straight. */
  curve?: number;
  closed?: boolean;
  sides?: number;
}
export type Part = Box | Ball | Turned | Sheet | Tube;

/** Something one bumps into: a box or a round thing. */
export interface Solid {
  form: 'box' | 'round';
  /** The middle of its foot: east and south of the model's own zero. */
  at: V2;
  /** Wide, high and deep, in metres. A round one is an oval of that width and depth. */
  size: V3;
  /** Where it starts, in metres over the ground, such as a step one walks under. Left out, on the ground. */
  up?: number;
  /** Degrees clockwise, seen from above. */
  turn?: number;
}

export interface Shape {
  format: number;
  id: string;
  name: string;
  status: 'draft' | 'official';
  what: string;
  /** How sure the sizes are, as a whole. */
  sizes: { basis: Basis; source: string };
  /** It has these parts of another model too, moved by so many metres: those whose id starts with one of the words. Its
   *  paints and sources can be used here. */
  like?: { model: string; only: string[]; move: V3 };
  sources: Record<string, string>;
  paints: Paint[];
  /** What one bumps into. Where there is none of it, one walks past, through or under. */
  solid: Solid[];
  parts: Part[];
}

/** A shape with what it takes from another one written out, and without the paints that no part of it has. */
export function joined(shape: Shape, other: Shape): Shape {
  const { like, ...own } = shape,
    [x, y, z] = like!.move,
    parts = [
      ...own.parts,
      ...other.parts
        .filter((p) => like!.only.some((word) => p.id.startsWith(word)))
        .map((p): Part => ({ ...p, at: [(p.at?.[0] ?? 0) + x, (p.at?.[1] ?? 0) + y, (p.at?.[2] ?? 0) + z] })),
    ],
    paints = [...own.paints, ...other.paints.filter((p) => !own.paints.some((q) => q.id === p.id))];
  return {
    ...own,
    sources: { ...other.sources, ...own.sources },
    paints: paints.filter((p) => own.paints.includes(p) || parts.some((q) => q.paint === p.id)),
    parts,
  };
}

/** Something that stands somewhere: at a point of a town, or in a room. */
export interface Thing {
  id: string;
  /** What it is, one of models/kinds.json. */
  kind: string;
  /** What it looks like, one of models/shapes/. Left out, a reader has its own look for the kind. */
  model?: string;
  point?: string;
  room?: string;
  /** The middle of its foot, in the units of the view. */
  at?: V2;
  /** Metres over the floor. */
  up?: number;
  /** Wide, high and deep, in metres, seen from its front. */
  size?: V3;
  /** Where its front looks: 0 north, 90 east, 180 south, 270 west. */
  faces: number;
  /** Its main colour, `rrggbb`, where a source or a picture tells it. */
  colour?: string;
  basis: Basis;
  source: string;
}
export interface Place {
  format: number;
  /** The town, or the second view (drafts/sides.json), that `at` and `point` belong to. */
  view: string;
  /** The rooms whose furniture is all here, so nothing has to be made up in them. */
  told: string[];
  things: Thing[];
  /** How its rooms look, their windows and doors, the guards in them, and where the floor is open (src/models/rooms.ts). */
  surfaces?: Surface[];
  openings?: Opening[];
  posts?: Post[];
  holes?: Hole[];
}
export interface Kind {
  id: string;
  what: string;
  /** `over`: it lies on the ground, and one walks over it. `up`: one walks up it, on what is `solid` of its model. Left
   *  out, one bumps into it. */
  walk?: 'over' | 'up';
}

/** One thing that is true about the houses of a town or a kingdom (models/houses.json). */
export interface HouseFact {
  id: string;
  /** The town, a layout in drafts/layouts/. */
  place?: string;
  /** Or every place of a kingdom, one of `kingdoms`. What is told of a town comes before it. With neither of the two it is
   *  true everywhere, and comes last. */
  kingdom?: string;
  /** How they stand in their rows, how far apart they are, how many storeys they have, how high one of those is, how
   *  wide and deep a house is, what colour its parts and its light have, and which lamp hangs on it. */
  about:
    | 'order'
    | 'gap'
    | 'storeys'
    | 'storey'
    | 'wide'
    | 'deep'
    | 'walls'
    | 'roofs'
    | 'doors'
    | 'windows'
    | 'light'
    | 'street-light'
    | 'lamp';
  /** order: loose or strict. gap: none. lamp: a model of models/shapes/. The colours: a list of `rrggbb`, and a house has
   *  one of them. The others: the least and the most, in metres apart from `storeys`. */
  is: string | string[] | [number, number];
  /** Only near the spot `of`, or far from it. Left out, it is true of the whole town. */
  where?: 'near' | 'far';
  of?: string;
  /** The fact in words. */
  say: string;
  basis: Basis;
  source: string;
}
/** One thing that the buildings of a style have in common (`styles` in models/houses.json). */
export interface StyleFact {
  id: string;
  /** What it is called, how its edges are, the colours of its walls, corners and bands, how it narrows, how it ends at
   *  the top, and how many storeys it has. */
  about: 'style' | 'edges' | 'walls' | 'corners' | 'bands' | 'shape' | 'top' | 'storeys';
  is: string | string[] | [number, number];
  say: string;
  basis: Basis;
  source: string;
}
/** How the named buildings at some spots of a town are built, all of them alike. */
export interface Style {
  id: string;
  place: string;
  spots: string[];
  say: string;
  basis: Basis;
  source: string;
  facts: StyleFact[];
}
export interface Houses {
  format: number;
  _about: string[];
  /** Which places belong to a kingdom. */
  kingdoms: { id: string; places: string[]; basis: Basis; source: string }[];
  styles?: Style[];
  facts: HouseFact[];
}

/** One thing that is true about a creature (models/creatures.json). */
export interface CreatureFact {
  id: string;
  /** How tall it is to its head and to its crest, how wide with its wings spread, how high the eyes of its rider are,
   *  how fast it flies, also in a hurry, how fast it goes up and down, also in a hurry, how high it goes,
   *  and how tall the male and the female of a swimmer are, from the tips of the tail to the top of the head. */
  about:
    | 'tall'
    | 'crest'
    | 'wings'
    | 'eyes'
    | 'speed'
    | 'fast'
    | 'climb'
    | 'climb-fast'
    | 'highest'
    | 'tall-male'
    | 'tall-female';
  /** Metres, or metres a second. */
  is: number;
  say: string;
  basis: Basis;
  source: string;
}
export interface Creature {
  id: string;
  name: string;
  /** What it looks like, by what it does, and what a rider needs on it, each a model of models/shapes/. */
  models: { does: 'stands' | 'flies'; model: string; rider: string }[];
  /** Where its wings turn in the model that flies: the parts whose id starts with `parts`, around the spot `at`. */
  wings: { parts: string; at: V3 }[];
  facts: CreatureFact[];
  /** What it looks like in words, for one that has no model yet. */
  looks?: { id: string; say: string; basis: Basis; source: string }[];
}
export interface Creatures {
  format: number;
  _about: string[];
  creatures: Creature[];
}
