// What a person can do to the map, as sets of items for Atlas.commit(). No page in here, so it can be tested.
import { groundName } from './factions.ts';
import {
  Atlas,
  keyOf,
  layoutList,
  moveSpot,
  pictureToWorld,
  slug,
  splitKey,
  type Frame,
  type Item,
  type Key,
  type Layout,
  type Point,
} from './model.ts';

export type Edits = Record<Key, Item | null>;
export type View = 'world' | (string & {}); // "world", or the id of the place whose layout is open

export const PLACE_KINDS = {
  city: 'City',
  village: 'Village',
  poi: 'Point of interest',
  landmark: 'Landmark',
  water: 'Water',
} as const;
/** Layout parts a person can add, and the words for one of them. */
export const PART_WORDS: Record<string, string> = {
  ground: 'Ground',
  districts: 'District',
  ways: 'Way',
  walls: 'Wall',
  buildings: 'Building',
  places: 'Place',
  exits: 'Way out',
  gates: 'Gate',
};
export const PART_KINDS: Record<string, string[]> = {
  ground: ['water', 'river', 'island', 'green', 'courtyard', 'hill'],
  districts: ['district', 'field', 'village', 'bandit-camp', 'business'],
  walls: ['wall', 'ring'],
  ways: [
    'street',
    'main-street',
    'main-road',
    'ring-road',
    'lane',
    'trail',
    'canal',
    'stairs',
    'elevator',
    'bridge',
    'tunnel',
    'quay',
  ],
  buildings: ['house', 'shop', 'inn', 'castle', 'embassy', 'factory', 'lighthouse', 'sting-nest'],
  places: [
    'landmark',
    'inn',
    'gate',
    'market',
    'restaurant',
    'workshop',
    'dock',
    'pier',
    'camp',
    'home',
    'lender',
    'embassy',
    'tailor',
    'scientist',
    'trader',
    'food-stall',
    'lighthouse',
    // The types of shop (shops/shops.json) that have no line above. tools/test-shops.ts compares the two.
    'fishmonger',
    'blacksmith',
    'stable',
    'nari-gel-shop',
    'fishing-store',
    'camping-store',
    'goods-store',
    'steen-seller',
    'toy-store',
    'butcher',
    'baker',
    'cheesemaker',
    'brewer',
    'tanner',
    'paper-and-ink',
    'herb-dryer',
    'wood-and-stone',
  ],
  exits: ['road', 'lane', 'trail', 'boat'],
  gates: ['road', 'dock'],
};
export const CLOSED: readonly string[] = ['ground', 'districts', 'buildings'];
const SOURCE = 'Placed by Deovandski in Vraki Atlas';

const round = (p: Point, space?: Frame['space']): Point =>
  space === 'world' || space === 'local'
    ? [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]
    : [Math.round(p[0]), Math.round(p[1])];
const whole = (p: Point): Point => [Math.round(p[0]), Math.round(p[1])];

/** A village that just got its name keeps the layout drawn under its marker's id. */
export function layoutOf(atlas: Atlas, place: string): string {
  const marker = atlas.get(keyOf('places', place))?.marker;
  return typeof marker === 'string' ? marker : place;
}
export function nameOfLayout(atlas: Atlas, id: string): string {
  const named = atlas.get(keyOf('places', id)) ?? atlas.all('places').find(([, p]) => p.marker === id)?.[1];
  return String(
    named?.name ?? atlas.get(keyOf(`layout:${id}/head`, id))?.name ?? `Unnamed village ${id.replace('unnamed-', '')}`,
  );
}
export function nameOf(atlas: Atlas, key: Key, item?: Item | null): string {
  const it = item ?? atlas.get(key) ?? atlas.base.get(key);
  const { list, id } = splitKey(key),
    l = layoutList(list);
  if (!it) return id;
  if (list === 'circles') return `Road circle ${id}`;
  if (list === 'unnamed') return `Unnamed village ${id.replace('unnamed-', '')}`;
  if (list === 'notes') return `Note: ${String(it.text || 'empty').slice(0, 40)}`;
  if (list === 'factions') return String(it.name);
  if (list === 'holds' || list === 'bases' || list === 'events') {
    const faction = nameOf(atlas, keyOf('factions', String(it.faction)));
    if (list === 'events') return `${faction}, ${it.year ?? 'no date'}`;
    return `${faction} in ${list === 'holds' ? groundName(atlas, String(it.ground)) : nameOf(atlas, keyOf('places', String(it.place)))}`;
  }
  if (l?.part === 'head') return `Layout of ${nameOfLayout(atlas, l.place)}`;
  if (typeof it.ref === 'string') {
    const place = atlas.get(keyOf('places', it.ref));
    if (place) return String(place.name);
  }
  if (l?.part === 'exits' && !it.name && Array.isArray(it.leads) && it.leads.length)
    return `To ${it.leads.map((p) => nameOf(atlas, keyOf('places', String(p)))).join(' and ')}`;
  return String(it.name || String(it.kind ?? '').replaceAll('-', ' ') || id);
}

/** Where a spot of a layout is on the world map: the same numbers, the fit from the city picture, or the place itself. */
export function toWorld(atlas: Atlas, view: View, p: Point): Point {
  if (view === 'world') return whole(p);
  const frame = atlas.frame(view);
  if (frame?.space === 'world') return whole(p);
  if (frame?.space === 'picture') {
    const pairs = atlas
      .all('places')
      .filter(([, i]) => i.in === view && typeof i.cx === 'number')
      .map(([, i]) => ({ from: [i.cx, i.cy] as Point, to: [i.x, i.y] as Point }));
    const fit = pictureToWorld(pairs);
    if (fit) return fit(p);
  }
  const spot = frame?.at ?? placeSpot(atlas, view);
  return spot ? whole(spot) : [0, 0];
}
export function placeSpot(atlas: Atlas, id: string): Point | null {
  const it =
    atlas.get(keyOf('places', id)) ??
    atlas.get(keyOf('unnamed', id)) ??
    atlas.all('places').find(([, p]) => p.marker === id)?.[1];
  return it ? [it.x as number, it.y as number] : null;
}

export interface NewPlace {
  name: string;
  kind: string;
  in?: string;
  n?: string;
  from?: Key;
}
/** Put a name on the map. `waiting` and `marker` on a new place say where it came from; tools/apply.ts takes them off. A landmark of a city with a layout goes in both, as one place. `from` is the line of the
 *  waiting list it came from, which leaves it. */
export function addPlace(atlas: Atlas, view: View, what: NewPlace, at: Point): { edits: Edits; key: Key } {
  const inside = view !== 'world' ? placeIdOf(atlas, view) : what.kind === 'landmark' ? what.in : undefined;
  const kind = inside ? 'landmark' : what.kind;
  const base = slug(what.name);
  const id = atlas.freeId('places', inside ? `${inside}-${base}` : base);
  const [x, y] = toWorld(atlas, view, at);
  const item: Item = {
    id,
    name: what.name,
    kind,
    ...(what.n ? { n: what.n } : {}),
    x,
    y,
    ...(inside ? { in: inside } : {}),
    ...(what.from ? { waiting: splitKey(what.from).id } : {}),
  };
  const edits: Edits = { [keyOf('places', id)]: item };
  let key = keyOf('places', id);
  const layout = view !== 'world' ? view : inside ? layoutOf(atlas, inside) : '';
  const frame = layout ? atlas.frame(layout) : undefined;
  if (frame && (view !== 'world' || frame.space === 'world')) {
    if (frame.space === 'picture') {
      [item.cx, item.cy] = whole(at);
    }
    const list = `layout:${layout}/places`,
      pid = atlas.freeId(list, id);
    edits[keyOf(list, pid)] = {
      id: pid,
      ref: id,
      kind: 'landmark',
      name: null,
      at: round(at, frame.space),
      from: null,
      to: null,
      basis: 'stated',
      source: SOURCE,
    };
    if (view !== 'world') key = keyOf(list, pid);
  }
  if (what.from) edits[what.from] = null;
  return { edits, key };
}
/** The place a layout belongs to (a marker's layout belongs to the village named from it). */
export function placeIdOf(atlas: Atlas, layout: string): string {
  return String(atlas.all('places').find(([, p]) => p.marker === layout)?.[1].id ?? layout);
}

export function addCircle(atlas: Atlas, at: Point, look: string): { edits: Edits; key: Key } {
  const ids = [...atlas.base.keys(), ...atlas.all('circles').map(([k]) => k)]
    .filter((k) => k.startsWith('circles/'))
    .map((k) => Number(splitKey(k).id));
  const id = Math.max(0, ...ids) + 1,
    [x, y] = whole(at),
    key = keyOf('circles', id);
  return { edits: { [key]: { id, x, y, look } }, key };
}
export function addMarker(atlas: Atlas, at: Point): { edits: Edits; key: Key } {
  const ids = [...atlas.base.keys(), ...atlas.all('unnamed').map(([k]) => k)]
    .filter((k) => k.startsWith('unnamed/'))
    .map((k) => Number(k.split('-').at(-1)) || 0);
  const id = `unnamed-${Math.max(0, ...ids) + 1}`,
    [x, y] = whole(at),
    key = keyOf('unnamed', id);
  return { edits: { [key]: { id, x, y } }, key };
}
export function addNote(atlas: Atlas, view: View, at: Point): { edits: Edits; key: Key } {
  const id = atlas.freeId('notes', 'note-1'),
    key = keyOf('notes', id);
  return {
    edits: { [key]: { id, text: '', view, at: round(at, view === 'world' ? undefined : atlas.frame(view)?.space) } },
    key,
  };
}
/** A name that is still waiting for a spot. */
export function addWaiting(atlas: Atlas, name: string, inside?: string): Edits {
  const id = atlas.freeId('unplaced', slug(name));
  return {
    [keyOf('unplaced', id)]: {
      id,
      name,
      in: inside || null,
      kind: inside ? 'landmark' : 'village',
      why: 'Added in Vraki Atlas',
    },
  };
}

/** Is a spot inside a shape? A ring inside another one is a hole. */
export function covers(rings: Point[][], [x, y]: Point): boolean {
  let inside = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i],
        [bx, by] = ring[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
  return inside;
}
/** The villages with no name yet, and how to tell which is which: the zone each is in, and the named place nearest to it. */
export function unnamedVillages(atlas: Atlas): { key: Key; zone: string; near: string }[] {
  const zones = atlas.all('zones'),
    towns = atlas.all('places').filter(([, p]) => ['city', 'village', 'poi'].includes(String(p.kind)) && spotOf(p));
  return atlas
    .all('unnamed')
    .map(([key, it]) => {
      const at = spotOf(it)!,
        far = (p: Item) => Math.hypot((p.x as number) - at[0], (p.y as number) - at[1]);
      const zone = zones.find(([, z]) => covers(z.shapes as Point[][], at))?.[1],
        near = towns.reduce<Item | undefined>((best, [, p]) => (best && far(best) <= far(p) ? best : p), undefined);
      return { key, zone: String(zone?.name ?? ''), near: String(near?.name ?? '') };
    })
    .sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }));
}

/** Give a "?" marker its name: it becomes a village, and keeps its layout. */
export function nameMarker(atlas: Atlas, key: Key, name: string): { edits: Edits; key: Key } {
  const marker = atlas.get(key)!,
    id = atlas.freeId('places', slug(name)),
    next = keyOf('places', id);
  return {
    edits: { [key]: null, [next]: { id, name, kind: 'village', x: marker.x, y: marker.y, marker: marker.id } },
    key: next,
  };
}

export function addShape(
  atlas: Atlas,
  view: View,
  part: string,
  kind: string,
  name: string,
  points: Point[],
): { edits: Edits; key: Key } {
  const list = `layout:${view}/${part}`,
    id = atlas.freeId(list, slug(name || kind)),
    space = atlas.frame(view)?.space;
  const item: Item = {
    id,
    kind,
    name: name || null,
    points: points.map((p) => round(p, space)),
    closed: CLOSED.includes(part),
    from: null,
    to: null,
    basis: 'drawn',
    source: SOURCE,
  };
  const key = keyOf(list, id);
  return { edits: { [key]: item }, key };
}
export function addExit(atlas: Atlas, view: View, name: string, at: Point): { edits: Edits; key: Key } {
  const list = `layout:${view}/exits`,
    id = atlas.freeId(list, slug(name)),
    key = keyOf(list, id);
  return {
    edits: {
      [key]: {
        id,
        ref: null,
        kind: 'road',
        name,
        at: round(at, atlas.frame(view)?.space),
        from: null,
        to: null,
        basis: 'drawn',
        source: SOURCE,
        leads: [],
      },
    },
    key,
  };
}

/** An empty layout for a place that has none, measured on the world map. */
export function startLayout(atlas: Atlas, id: string): Edits {
  const at = placeSpot(atlas, id) ?? [0, 0];
  const place = atlas.get(keyOf('places', id));
  const r = place?.kind === 'city' ? 90 : 20;
  const head: Layout = {
    format: 1,
    id,
    name: (place?.name as string) ?? null,
    kind: String(place?.kind ?? 'unnamed'),
    status: 'draft',
    frame: { space: 'world', view: 'top', bounds: [at[0] - r, at[1] - r, at[0] + r, at[1] + r] },
    people: [],
    notes: [],
  };
  return { [keyOf(`layout:${id}/head`, id)]: head as Item };
}

export function moveBy(atlas: Atlas, key: Key, dx: number, dy: number): Edits {
  const item = atlas.get(key);
  if (!item) return {};
  const space = layoutSpace(atlas, key, item);
  if (Array.isArray(item.points))
    return { [key]: { ...item, points: (item.points as Point[]).map((p) => round([p[0] + dx, p[1] + dy], space)) } };
  const [x, y] = spotOf(item)!;
  return moveTo(atlas, key, [x + dx, y + dy]);
}
export function moveTo(atlas: Atlas, key: Key, to: Point): Edits {
  const item = atlas.get(key);
  if (!item) return {};
  const at = round(to, layoutSpace(atlas, key, item));
  if (splitKey(key).list === 'notes') return { [key]: { ...item, at } };
  const edits = moveSpot(atlas, key, at);
  for (const [k, it] of Object.entries(edits))
    if (k.startsWith('places/')) edits[k] = { ...it, x: Math.round(it.x as number), y: Math.round(it.y as number) };
  return edits;
}
function layoutSpace(atlas: Atlas, key: Key, item: Item): Frame['space'] | undefined {
  const l = layoutList(splitKey(key).list),
    view = l?.place ?? (item.view as string | undefined);
  return view ? atlas.frame(view)?.space : undefined;
}
export function spotOf(item: Item): Point | null {
  if (Array.isArray(item.at)) return item.at as Point;
  return typeof item.x === 'number' && typeof item.y === 'number' ? [item.x, item.y] : null;
}

/** Why an item can't be removed, or "". */
export function keeps(atlas: Atlas, key: Key): string {
  const { list, id } = splitKey(key);
  if (list === 'zones') return 'Zones cover the whole map with no gaps, so one can be reshaped but not removed.';
  if (list === 'places') {
    const inside = atlas.all('places').filter(([, p]) => p.in === id).length;
    if (inside)
      return `${inside} landmark${inside > 1 ? 's are' : ' is'} in this place. Move or remove ${inside > 1 ? 'them' : 'it'} first.`;
  }
  return '';
}
/** Take something off the map, with its other view. A name that came from the waiting list goes back there. */
export function remove(atlas: Atlas, key: Key): Edits {
  const edits: Edits = { [key]: null };
  for (const k of partners(atlas, key)) {
    const { list, id } = splitKey(k);
    if (list === 'unplaced') {
      const place = atlas.get(key)?.name ? atlas.get(key)! : atlas.get(keyOf('places', String(atlas.get(key)?.ref)));
      edits[k] = atlas.base.get(k) ?? {
        id,
        name: place?.name,
        in: place?.in ?? null,
        kind: place?.kind,
        why: 'Added in Vraki Atlas',
      };
    } else edits[k] = list === 'unnamed' ? (atlas.base.get(k) ?? null) : null;
  }
  return edits;
}

/** The other changes that belong to the same thing: a landmark's spot in the layout, the line of the waiting list or the
 *  "?" marker it came from. They are listed, removed and taken back together. */
export function partners(atlas: Atlas, key: Key): Key[] {
  const { list, id } = splitKey(key),
    l = layoutList(list),
    item = atlas.get(key) ?? atlas.base.get(key);
  if (!item) return [];
  if (l?.part === 'places' && typeof item.ref === 'string') {
    const place = keyOf('places', item.ref);
    // A place that is official already only loses its spot in the layout.
    return atlas.base.has(place) ? [] : [place, ...partners(atlas, place).filter((k) => k !== key)];
  }
  if (list !== 'places') return [];
  const out: Key[] = [];
  for (const layout of atlas.layouts())
    for (const [k, p] of atlas.all(`layout:${layout}/places`)) if (p.ref === id) out.push(k);
  if (atlas.base.has(key)) return out;
  if (typeof item.marker === 'string') out.push(keyOf('unnamed', item.marker));
  if (typeof item.waiting === 'string') out.push(keyOf('unplaced', item.waiting));
  return out;
}
