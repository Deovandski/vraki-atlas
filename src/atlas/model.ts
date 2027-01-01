// The Atlas's data, with no page in it: what is on the map, what was changed, undo, and the file that carries the
// changes. The editor (src/scripts/atlas/), tools/apply.ts and tools/test-atlas.ts all use this one copy.
//
// Everything on the map is an item with a key, "<list>/<id>":
//   places/forway             a place of world/world-map.json (city, village, poi or landmark)
//   unnamed/unnamed-16        a village marker with no name yet
//   circles/112               a road circle
//   zones/lukewarm-lake       a zone of world/zones.json
//   unplaced/<id>             a name nobody has given a spot yet
//   notes/<id>                a note pinned to the map, for Claude to read; never goes into the lore
//   layout:sanbi/ways/<id>    a part of a city's or village's layout (PARTS below)
//   factions/red-winga        a faction; holds/, events/ and bases/ are its history (factions.ts)
//   bandits/plains-west       a bandit level Deovandski set by hand, through the years (src/danger/danger.ts)
//   elevation/heights         every height Deovandski changed on the map, as one item (brush.ts, elevation.ts)
//   backers/red-winga         who backs the player in The Lenders of Vraki (backers.ts); game design, never lore
//   layout:sanbi/head/sanbi   that layout's own facts: name, kind, frame, people
// The official item is never touched. An edit sits on top of it, so taking an edit back always works.

export type Point = [number, number];
export type Item = Record<string, unknown> & { id: string | number };
export type Key = string;

export const PARTS = ['ground', 'districts', 'ways', 'walls', 'buildings', 'places', 'exits', 'gates'] as const;
export type Part = (typeof PARTS)[number];
/** Parts whose items are one spot ("at") instead of a line or an area ("points"). */
export const SPOTS: readonly string[] = ['places', 'exits', 'gates'];
/** The lists of drafts/factions.json that can change. */
export const HISTORY = ['factions', 'holds', 'events', 'bases'] as const;
export const BASES = ['drawn', 'stated', 'proposed'] as const;

export interface Layout {
  format: number;
  id: string;
  name: string | null;
  kind: string;
  frame: Frame;
  [k: string]: unknown;
}
export interface Frame {
  /** world: pixels of the 4000 x 2000 map. picture: pixels of a city picture. local: metres from the centre. */
  space: 'world' | 'picture' | 'local';
  bounds?: [number, number, number, number];
  at?: Point;
  picture?: { path: string; size?: Point };
  view?: string;
  metres_per_unit?: number;
  [k: string]: unknown;
}

export interface Sources {
  world: { places: Item[]; unnamed: Item[]; circles: Item[] };
  zones?: { zones: Item[] };
  layouts?: Layout[];
  unplaced?: Item[];
  factions?: { factions: Item[]; holds: Item[]; events: Item[]; bases: Item[] };
  /** Bandit levels set by hand, from danger/danger.json. */
  bandits?: Item[];
  backers?: Item[];
  /** The heights Deovandski changed, from elevation/changes.json. */
  elevation?: Item;
}

/** One change in the file the editor saves. `was` and `now` hold only the fields that differ. */
export interface Change {
  in: string;
  id: string | number;
  do: 'add' | 'change' | 'remove';
  was?: Record<string, unknown>;
  now?: Record<string, unknown>;
  /** Fields the item no longer has. */
  drop?: string[];
  note?: string;
}
export interface ChangeFile {
  format: 'vraki-atlas';
  version: 1;
  about: string;
  made: string;
  /** The HusbandOutWorld commit the changes were made on. */
  base: string;
  changes: Change[];
}
export interface ListedChange {
  key: Key;
  do: Change['do'];
  was: Item | null;
  now: Item | null;
  note: string;
  clash: string[];
}

interface Edit {
  now: Item | null;
  note?: string;
  clash?: string[];
}
interface Step {
  label: string;
  at: number;
  before: Map<Key, Edit | undefined>;
  after: Map<Key, Edit | undefined>;
}

const ABOUT =
  'Changes made in Vraki Atlas, to be made official. Apply with `node tools/apply.ts <this file>` in the vraki-atlas repository.';

export const keyOf = (list: string, id: string | number): Key => `${list}/${id}`;
export function splitKey(key: Key): { list: string; id: string } {
  const cut = key.lastIndexOf('/');
  return { list: key.slice(0, cut), id: key.slice(cut + 1) };
}
/** "layout:sanbi/ways" -> { place: "sanbi", part: "ways" }; any other list -> null. */
export function layoutList(list: string): { place: string; part: string } | null {
  const m = /^layout:([^/]+)\/(\w+)$/.exec(list);
  return m ? { place: m[1], part: m[2] } : null;
}

export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const x = a as Record<string, unknown>,
    y = b as Record<string, unknown>;
  const kx = Object.keys(x),
    ky = Object.keys(y);
  return kx.length === ky.length && kx.every((k) => k in y && same(x[k], y[k]));
}

/** A name as an id: "Fish Gut Triage" -> "fish-gut-triage". */
export function slug(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'item'
  );
}

export function baseItems(src: Sources): Map<Key, Item> {
  const out = new Map<Key, Item>();
  const put = (list: string, items: Item[] | undefined) => {
    for (const it of items ?? []) {
      const key = keyOf(list, it.id);
      if (out.has(key)) throw new Error(`Two items are called ${key}`);
      out.set(key, it);
    }
  };
  put('places', src.world.places);
  put('unnamed', src.world.unnamed);
  put('circles', src.world.circles);
  put('zones', src.zones?.zones);
  put('unplaced', src.unplaced);
  for (const list of HISTORY) put(list, src.factions?.[list]);
  put('bandits', src.bandits);
  put('backers', src.backers);
  put('elevation', src.elevation && [src.elevation]);
  for (const layout of src.layouts ?? []) {
    const head: Item = { id: layout.id };
    for (const [k, v] of Object.entries(layout)) if (!(PARTS as readonly string[]).includes(k)) head[k] = v;
    out.set(keyOf(`layout:${layout.id}/head`, layout.id), head);
    for (const part of PARTS) put(`layout:${layout.id}/${part}`, layout[part] as Item[] | undefined);
  }
  return out;
}

function fieldsThatDiffer(
  a: Item,
  b: Item,
): { was: Record<string, unknown>; now: Record<string, unknown>; drop: string[] } {
  const was: Record<string, unknown> = {},
    now: Record<string, unknown> = {},
    drop: string[] = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k in a && k in b && same(a[k], b[k])) continue;
    if (k in a) was[k] = a[k];
    if (k in b) now[k] = b[k];
    else drop.push(k);
  }
  return { was, now, drop };
}

export class Atlas {
  readonly base: Map<Key, Item>;
  readonly commitId: string;
  private edits = new Map<Key, Edit>();
  private done: Step[] = [];
  private undone: Step[] = [];
  /** Goes up with every change, so what is worked out from the items can be kept until then. */
  revision = 0;
  /** Called after every change, undo, redo and load. */
  onchange: () => void = () => {};

  constructor(sources: Sources, commitId = '') {
    this.base = baseItems(sources);
    this.commitId = commitId;
  }

  get(key: Key): Item | undefined {
    const edit = this.edits.get(key);
    return edit ? (edit.now ?? undefined) : this.base.get(key);
  }
  has(key: Key): boolean {
    return this.get(key) !== undefined;
  }

  /** Every item of a list, the official order first and new ones last. */
  all(list: string): [Key, Item][] {
    const out: [Key, Item][] = [];
    const mine = (key: Key) => splitKey(key).list === list;
    for (const [key, item] of this.base) {
      if (!mine(key)) continue;
      const edit = this.edits.get(key);
      const now = edit ? edit.now : item;
      if (now) out.push([key, now]);
    }
    for (const [key, edit] of this.edits) if (edit.now && !this.base.has(key) && mine(key)) out.push([key, edit.now]);
    return out;
  }
  /** Ids of every place that has a layout. */
  layouts(): string[] {
    const ids = new Set<string>();
    for (const key of [...this.base.keys(), ...this.edits.keys()]) {
      const l = layoutList(splitKey(key).list);
      if (l?.part === 'head' && this.has(key)) ids.add(l.place);
    }
    return [...ids];
  }
  frame(place: string): Frame | undefined {
    return this.get(keyOf(`layout:${place}/head`, place))?.frame as Frame | undefined;
  }

  /** An id nothing in the list uses, removed official ones included (their id is not free while they can come back). */
  freeId(list: string, wanted: string): string {
    let id = wanted,
      n = 2;
    while (this.base.has(keyOf(list, id)) || this.has(keyOf(list, id))) id = `${wanted}-${n++}`;
    return id;
  }

  /** Make changes as one step that undo takes back together. Quick repeats with the same label (nudging, typing)
   *  join the step before them. */
  commit(label: string, items: Record<Key, Item | null>): void {
    const step: Step = { label, at: Date.now(), before: new Map(), after: new Map() };
    for (const [key, now] of Object.entries(items)) {
      const before = this.edits.get(key);
      if (same(this.get(key) ?? null, now)) continue;
      step.before.set(key, before);
      step.after.set(key, this.tidy(key, { ...before, now }));
    }
    this.push(step);
  }
  note(key: Key, note: string): void {
    const before = this.edits.get(key);
    if ((before?.note ?? '') === note) return;
    const next = this.tidy(key, { now: this.get(key) ?? null, ...before, note: note || undefined });
    this.push({
      label: `Note on ${key}`,
      at: Date.now(),
      before: new Map([[key, before]]),
      after: new Map([[key, next]]),
    });
  }
  noteOf(key: Key): string {
    return this.edits.get(key)?.note ?? '';
  }

  /** An edit that ends up the same as the official item, with nothing noted on it, is no edit. */
  private tidy(key: Key, edit: Edit): Edit | undefined {
    const official = this.base.get(key) ?? null;
    return same(official, edit.now) && !edit.note ? undefined : edit;
  }
  private push(step: Step): void {
    if (!step.after.size) return;
    const last = this.done.at(-1);
    const joins =
      last &&
      last.label === step.label &&
      step.at - last.at < 900 &&
      [...step.after.keys()].every((k) => last.after.has(k));
    if (joins) {
      for (const [k, v] of step.after) last.after.set(k, v);
      last.at = step.at;
    } else this.done.push(step);
    if (this.done.length > 300) this.done.shift();
    this.undone = [];
    this.put(step.after);
  }
  private put(edits: Map<Key, Edit | undefined>): void {
    for (const [key, edit] of edits)
      if (edit) this.edits.set(key, edit);
      else this.edits.delete(key);
    this.revision++;
    this.onchange();
  }
  get canUndo(): string {
    return this.done.at(-1)?.label ?? '';
  }
  get canRedo(): string {
    return this.undone.at(-1)?.label ?? '';
  }
  undo(): void {
    const step = this.done.pop();
    if (step) {
      this.undone.push(step);
      this.put(step.before);
    }
  }
  redo(): void {
    const step = this.undone.pop();
    if (step) {
      step.at = 0;
      this.done.push(step);
      this.put(step.after);
    }
  }
  /** Back to the official item. */
  takeBack(keys: Key[]): void {
    const before = new Map(keys.map((k) => [k, this.edits.get(k)] as const).filter(([, e]) => e));
    this.push({
      label: 'Take back',
      at: 0,
      before: new Map(before),
      after: new Map([...before.keys()].map((k) => [k, undefined])),
    });
  }

  changes(): ListedChange[] {
    const out: ListedChange[] = [];
    for (const [key, edit] of this.edits) {
      const was = this.base.get(key) ?? null;
      if (!was && !edit.now) continue; // added, then removed
      out.push({
        key,
        was,
        now: edit.now,
        note: edit.note ?? '',
        clash: edit.clash ?? [],
        do: !was ? 'add' : edit.now ? 'change' : 'remove',
      });
    }
    return out;
  }

  toFile(made = new Date()): ChangeFile {
    const changes = this.changes().map((c): Change => {
      const { list } = splitKey(c.key);
      const id = (c.now ?? c.was)!.id;
      const note = c.note ? { note: c.note } : {};
      if (c.do === 'add') return { in: list, id, do: 'add', now: c.now!, ...note };
      if (c.do === 'remove') return { in: list, id, do: 'remove', was: c.was!, ...note };
      const { was, now, drop } = fieldsThatDiffer(c.was!, c.now!);
      return { in: list, id, do: 'change', was, now, ...(drop.length ? { drop } : {}), ...note };
    });
    return { format: 'vraki-atlas', version: 1, about: ABOUT, made: made.toISOString(), base: this.commitId, changes };
  }

  /** Put a saved file's changes on top of today's map, field by field: whatever became official since simply drops out,
   *  and a field that was changed both here and officially is kept as changed here and listed as a clash. */
  load(file: ChangeFile, label = 'Open a file'): void {
    checkFile(file);
    const after = new Map<Key, Edit | undefined>();
    for (const c of file.changes) {
      const key = keyOf(c.in, c.id);
      const merged = mergeChange(this.base.get(key) ?? null, c);
      const edit = this.tidy(key, {
        now: merged.now,
        note: c.note,
        ...(merged.clash.length ? { clash: merged.clash } : {}),
      });
      if (edit || this.edits.has(key)) after.set(key, edit);
    }
    this.push({ label, at: 0, before: new Map([...after.keys()].map((k) => [k, this.edits.get(k)])), after });
  }
  /** Show exactly what a file says, and nothing else (another tab's work). */
  replaceWith(file: ChangeFile): void {
    this.edits.clear();
    this.revision++;
    this.load(file);
    this.forgetSteps();
    this.onchange();
  }
  /** Forget the undo history (after loading what the browser remembered). */
  forgetSteps(): void {
    this.done = [];
    this.undone = [];
  }
}

export function checkFile(file: unknown): asserts file is ChangeFile {
  const f = file as Partial<ChangeFile> | null;
  if (!f || f.format !== 'vraki-atlas' || !Array.isArray(f.changes))
    throw new Error('This is not a file saved by Vraki Atlas.');
  if (f.version !== 1) throw new Error(`This file is version ${String(f.version)}, and this page reads version 1.`);
  for (const c of f.changes) {
    if (typeof c?.in !== 'string' || c.id === undefined || !['add', 'change', 'remove'].includes(c.do))
      throw new Error('A change in this file is damaged.');
    if (c.do !== 'remove' && (typeof c.now !== 'object' || !c.now))
      throw new Error(`The change to ${c.in}/${c.id} says nothing new.`);
  }
}

/** What an item is after a change, given what it is officially today. */
export function mergeChange(official: Item | null, c: Change): { now: Item | null; clash: string[] } {
  if (c.do === 'remove') return { now: null, clash: [] };
  if (c.do === 'add') {
    const now = c.now as Item;
    return { now, clash: official && !same(official, now) ? Object.keys(fieldsThatDiffer(official, now).now) : [] };
  }
  if (!official)
    return { now: { ...(c.was ?? {}), ...c.now, id: c.id } as Item, clash: ['removed from the official map'] };
  const now: Item = { ...official, ...c.now };
  for (const k of c.drop ?? []) delete now[k];
  const clash = [...Object.keys(c.now ?? {}), ...(c.drop ?? [])].filter((k) => {
    const before = c.was?.[k];
    return !same(official[k], before) && !same(official[k], now[k]);
  });
  return { now, clash };
}

// ---------------------------------------------------------------- geometry

const near = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];

/** Zones share their borders, and so do the districts of a town: moving, adding or removing a border point does it in
 *  every one that has it.
 *  `edge` adds a point between two neighbours; `to` null removes the point. */
export function reshapeZones(
  zones: [Key, Item][],
  what: { point: Point; to: Point | null } | { edge: [Point, Point]; to: Point },
): Record<Key, Item> | null {
  const out: Record<Key, Item> = {};
  for (const [key, zone] of zones) {
    let touched = false;
    const rings = (zone.shapes ?? [zone.points]) as Point[][];
    const shapes = rings.map((ring) => {
      const next: Point[] = [];
      ring.forEach((p, i) => {
        if ('point' in what) {
          if (!near(p, what.point)) {
            next.push(p);
            return;
          }
          touched = true;
          if (what.to) next.push(what.to);
          return;
        }
        next.push(p);
        const q = ring[(i + 1) % ring.length],
          [a, b] = what.edge;
        if ((near(p, a) && near(q, b)) || (near(p, b) && near(q, a))) {
          touched = true;
          next.push(what.to);
        }
      });
      return next;
    });
    if (!touched) continue;
    if (shapes.some((r) => r.length < 3)) return null; // would leave a zone with no area
    out[key] = zone.shapes ? { ...zone, shapes } : { ...zone, points: shapes[0] };
  }
  return out;
}

/** The straight fit from a city picture's pixels to the world map, from the landmarks placed on both (least squares).
 *  Null with fewer than three. */
export function pictureToWorld(pairs: { from: Point; to: Point }[]): ((p: Point) => Point) | null {
  if (pairs.length < 3) return null;
  const s = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ],
    rx = [0, 0, 0],
    ry = [0, 0, 0];
  for (const { from, to } of pairs) {
    const v = [from[0], from[1], 1];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) s[i][j] += v[i] * v[j];
      rx[i] += v[i] * to[0];
      ry[i] += v[i] * to[1];
    }
  }
  const det = (m: number[][]) =>
    m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
    m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
    m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const d = det(s);
  if (Math.abs(d) < 1e-6) return null;
  const solve = (r: number[]) =>
    [0, 1, 2].map((c) => det(s.map((row, i) => row.map((v, j) => (j === c ? r[i] : v)))) / d);
  const a = solve(rx),
    b = solve(ry);
  return ([x, y]) => [Math.round(a[0] * x + a[1] * y + a[2]), Math.round(b[0] * x + b[1] * y + b[2])];
}

/** Move a spot, and its other view with it. A landmark is one place seen on two maps: a layout measured on the world map
 *  has the same numbers, and a layout drawn on a city picture is the landmark's cx and cy. */
export function moveSpot(atlas: Atlas, key: Key, to: Point): Record<Key, Item> {
  const item = atlas.get(key);
  if (!item) return {};
  const l = layoutList(splitKey(key).list);
  if (!l) {
    const out: Record<Key, Item> = { [key]: { ...item, x: to[0], y: to[1] } };
    const city = item.in as string | undefined;
    if (city && atlas.frame(city)?.space === 'world') {
      for (const [k, p] of atlas.all(`layout:${city}/places`)) if (p.ref === item.id) out[k] = { ...p, at: to };
    }
    return out;
  }
  const out: Record<Key, Item> = { [key]: { ...item, at: to } };
  const ref = typeof item.ref === 'string' ? keyOf('places', item.ref) : '';
  const place = ref && atlas.get(ref);
  const space = atlas.frame(l.place)?.space;
  if (place && space === 'world') out[ref] = { ...place, x: to[0], y: to[1] };
  // A gate and the way out on the same spot are one opening in the wall, so they move together.
  if (l.part === 'gates')
    for (const [k, e] of atlas.all(`layout:${l.place}/exits`)) if (same(e.at, item.at)) out[k] = { ...e, at: to };
  if (place && space === 'picture') out[ref] = { ...place, cx: to[0], cy: to[1] };
  return out;
}
