// How a place's views join, and who may go where (drafts/sides.json): the doors between them, the floors of one that is cut
// open, and the public ways through a town that is closed to visitors. The facts only: a game decides who goes in.
import type { Layout, Point } from '../model.ts';
import type { Side, SidePoint } from './sides.ts';

/** Who a spot is for. Left out, it's `public`. */
export const ACCESS = ['public', 'badge', 'citizens', 'guests', 'staff', 'danger', 'closed'] as const;
export type Access = (typeof ACCESS)[number];

/** One side of a door. `at` is in the view's own units: a layout's for a main view, the picture's pixels for a second one. */
export interface Door { view: string; id: string; to: string; arrive?: string; basis: string; access?: Access; kind?: string; name?: string | null; at?: Point; point?: string; building?: string; draw?: string }
export interface Floor { view: string; id: string; n: number; name: string | null; y: number; x: Point; basis: string; access?: Access }
export interface Way { view: string; id: string; name: string | null; points: Point[]; width: number; basis: string; access?: Access }
/** A named part of a floor seen from above, by its outline, and a doorway between two of them. */
export interface Room { view: string; id: string; name: string; kind: string; area: Point[]; basis: string; access?: Access }
export interface Join { view: string; rooms: [string, string]; at: Point }
/** What is different about a shared building in one of its towns. */
export interface Town { view: string; town: string; general: string | null; basis: string }
/** A length somebody can walk or climb, in metres. `spans` says where it lies on each view that shows it, which gives those views their
 *  scale; `storey_of` lists the floors it is the height of, from the floor to the next one. */
export interface Measure { id: string; name: string; metres: number; basis: string; source: string; spans?: Record<string, [Point, Point]>; storey_of?: string[] }
/** drafts/sides.json: the second views, what is in them, and how they join the main ones. */
export interface Second { sides: Side[]; points: SidePoint[]; doors: Door[]; floors: Floor[]; rooms: Room[]; joins: Join[]; ways: Way[]; towns: Town[]; measures?: Measure[];
  /** What has nothing to go into, by Deovandski's word (`places/<id>`): the Add panel stops asking about it (enter.ts). */
  nothing?: { key: string; source: string }[] }

/** The same as the views/ files say it. */
export interface ViewDoor { id: string; point?: string; at: Point; to: string; arrive?: string; kind?: string; name?: string | null; tall?: number; access?: Access; basis: string }
export type ViewFloor = Omit<Floor, 'view'>;
export type ViewWay = Omit<Way, 'view'>;
export type ViewRoom = Omit<Room, 'view'>;
export interface Joined { seen?: 'front' | 'cut'; parent?: string; enter?: string; doors?: ViewDoor[]; floors?: ViewFloor[]; ways?: ViewWay[]; rooms?: ViewRoom[]; joins?: [string, string, Point][] }

export const NONE: Second = { sides: [], points: [], doors: [], floors: [], rooms: [], joins: [], ways: [], towns: [] };
export const of = <T extends { view: string }>(list: T[], view: string): T[] => list.filter((v) => v.view === view);

/** How a place's main view is seen, and what is around it: a town inside its mountain opens on the mountain. */
export function around(layout: Layout, second: Second): Joined {
  const out: Joined = {}, outside = second.sides.find((s) => s.of === layout.id && s.side === 'outside');
  if (layout.frame.view === 'front') out.seen = 'front';
  if (outside) { out.parent = outside.id; out.enter = outside.id; }
  return out;
}

/** Only the lists that have something in them, so a view without doors stays as it was. */
export function joined(doors: ViewDoor[], floors: ViewFloor[], ways: ViewWay[]): Joined {
  return { ...(doors.length && { doors }), ...(floors.length && { floors }), ...(ways.length && { ways }) };
}
/** How many metres a unit of a view is, and how high its floor is, where a measure says so. */
export function measured({ measures = [] }: Pick<Second, 'measures'>, view: string): { metres_per_unit?: number; scale_basis?: string; storey?: number; storey_basis?: string } {
  const wide = measures.filter((m) => m.spans?.[view]), high = measures.filter((m) => m.storey_of?.includes(view));
  if (wide.length > 1 || high.length > 1) throw new Error(`drafts/sides.json: ${view} is measured twice (${[...wide, ...high].map((m) => m.id).join(', ')}).`);
  const [a, b] = wide[0]?.spans?.[view] ?? [], long = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
  if (wide.length && !(long > 0)) throw new Error(`drafts/sides.json: ${wide[0].id} has no length on ${view}.`);
  return { ...(wide.length && { metres_per_unit: Number((wide[0].metres / long).toPrecision(6)), scale_basis: wide[0].basis }), ...(high.length && { storey: high[0].metres, storey_basis: high[0].basis }) };
}
export const round = ([x, y]: Point): Point => [Math.round(x), Math.round(y)];
export const access = (a: Access | undefined): { access?: Access } => (a ? { access: a } : {});

/** The floors a point joins: the two ends of a stair, and every floor for the elevators and a stairwell. */
export function floorsOf(p: SidePoint, floors: Floor[]): string[] | undefined {
  if (!floors.length) return undefined;
  if (p.kind === 'elevator' || p.floors === 'all') return [...floors].sort((a, b) => a.n - b.n).map((f) => f.id);
  if (!p.to) return undefined;
  const ends = [p.at, p.to].map(([, y]) => floors.find((f) => f.y === y));
  if (ends.some((f) => !f)) throw new Error(`drafts/sides.json: ${p.id} of ${p.side} doesn't start and end on a floor.`);
  return ends.map((f) => f!.id);
}
