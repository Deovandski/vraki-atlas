// The people of a region as one small file, and what a year looks like in it. No page in here: the website, the tests
// and the program that makes the people all read it. A game's own reader follows people/README.md.
//
// The file is gzipped. Inside: "VPPL", the length of a JSON header, the header, then columns of numbers, little-endian.
// The header names the columns and holds every list of words (names, guilds, trades...), so the file needs nothing else.

/** [year, what it became]: a step holds until the next one. */
export type Step = [number, number];
export type Race = 'human' | 'darfaries' | 'wozefaries' | 'sorefaries';
export const RACES: readonly Race[] = ['human', 'darfaries', 'wozefaries', 'sorefaries'];
/** Somebody made by the program. A person is their number in the list; -1 is nobody, or not known. */
export interface Person {
  female: boolean;
  race: number;
  born: number;
  died: number;
  mother: number;
  father: number;
  /** Names, guilds, homes, trades and partners through the years. A home past the region's places is another region. */
  names: Step[];
  guilds: Step[];
  homes: Step[];
  trades: Step[];
  partners: Step[];
  traits: [number, number];
  vice: number;
  secret: number;
  other: number;
  grown: number;
}
export interface Tables {
  region: string;
  name: string;
  from: number;
  to: number;
  first: number;
  grown: (number | null)[];
  places: { id: string; name: string; badge: string; in?: string }[];
  elsewhere: string[];
  names: string[];
  meanings: Record<string, string>;
  guilds: string[];
  trades: { name: string; tier: number }[];
  traits: string[];
  vices: string[];
  secrets: { name: string; other: boolean }[];
}
export interface People {
  tables: Tables;
  all: Person[];
}
type Width = 'u8' | 'u16' | 'i32';
interface Column {
  name: string;
  width: Width;
  count: number;
}
const SIZE: Record<Width, number> = { u8: 1, u16: 2, i32: 4 };
const STEPS = ['names', 'guilds', 'homes', 'trades', 'partners'] as const;

/** The value a list of steps has in a year, or -1 before the first. */
export function at(steps: Step[], year: number): number {
  let v = -1;
  for (const [y, x] of steps) {
    if (y > year) break;
    v = x;
  }
  return v;
}
export const alive = (p: Person, year: number): boolean => p.born <= year && year < p.died;
/** Old enough to work, marry, and have a vice or a secret. Never true for Sorefaries. */
export const isGrown = (p: Person, year: number): boolean => p.grown > 0 && year >= p.born + p.grown;
/** Everybody who lives in the region in a year: that is the snapshot. */
export function living(people: People, year: number): number[] {
  const out: number[] = [],
    places = people.tables.places.length;
  people.all.forEach((p, i) => {
    if (alive(p, year)) {
      const h = at(p.homes, year);
      if (h >= 0 && h < places) out.push(i);
    }
  });
  return out;
}

export interface Move {
  who: number;
  year: number;
  from: number;
  to: number;
}
/** Every time somebody changed home, the oldest first. A number past the region's places is another region. */
export function movesOf({ all }: People): Move[] {
  const out: Move[] = [];
  all.forEach(({ homes }, who) => {
    for (let k = 1; k < homes.length; k++) out.push({ who, year: homes[k][0], from: homes[k - 1][1], to: homes[k][1] });
  });
  return out.sort((a, b) => a.year - b.year || a.who - b.who);
}

export function pack({ tables, all }: People): Uint8Array {
  const columns: Column[] = [],
    parts: Uint8Array[] = [],
    first = tables.first;
  const put = (name: string, width: Width, values: number[]) => {
    const b = new DataView(new ArrayBuffer(values.length * SIZE[width]));
    values.forEach((x, i) => {
      if (width === 'u8') b.setUint8(i, x);
      else if (width === 'u16') b.setUint16(i * 2, x, true);
      else b.setInt32(i * 4, x, true);
    });
    columns.push({ name, width, count: values.length });
    parts.push(new Uint8Array(b.buffer));
  };
  const back = (i: number, q: number) => (q < 0 ? 0 : i - q); // relatives sit close by in the list, so the distance is a small number
  put(
    'born',
    'u16',
    all.map((p) => p.born - first),
  );
  put(
    'years',
    'u16',
    all.map((p) => p.died - p.born),
  );
  put(
    'kind',
    'u8',
    all.map((p) => Number(p.female) + p.race * 2),
  );
  put(
    'mother',
    'i32',
    all.map((p, i) => back(i, p.mother)),
  );
  put(
    'father',
    'i32',
    all.map((p, i) => back(i, p.father)),
  );
  put(
    'trait1',
    'u8',
    all.map((p) => p.traits[0]),
  );
  put(
    'trait2',
    'u8',
    all.map((p) => p.traits[1]),
  );
  put(
    'vice',
    'u8',
    all.map((p) => p.vice + 1),
  );
  put(
    'secret',
    'u8',
    all.map((p) => p.secret + 1),
  );
  put(
    'other',
    'i32',
    all.map((p, i) => back(i, p.other)),
  );
  for (const s of STEPS) {
    const flat = all.flatMap((p, i) => p[s].map(([y, v]) => [y - first, s === 'partners' ? back(i, v) : v + 1]));
    put(
      `${s}.count`,
      'u8',
      all.map((p) => p[s].length),
    );
    put(
      `${s}.year`,
      'u16',
      flat.map((f) => f[0]),
    );
    put(
      `${s}.value`,
      s === 'partners' ? 'i32' : 'u16',
      flat.map((f) => f[1]),
    );
  }
  const head = new TextEncoder().encode(JSON.stringify({ version: 1, people: all.length, columns, ...tables })),
    out = new Uint8Array(8 + head.length + parts.reduce((n, b) => n + b.length, 0));
  out.set([86, 80, 80, 76]);
  new DataView(out.buffer).setUint32(4, head.length, true);
  out.set(head, 8);
  let o = 8 + head.length;
  for (const b of parts) {
    out.set(b, o);
    o += b.length;
  }
  return out;
}

export function unpack(file: Uint8Array): People {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (file[0] !== 86 || file[1] !== 80 || file[2] !== 80 || file[3] !== 76)
    throw new Error('This is not a file of people.');
  const length = view.getUint32(4, true),
    { version, people, columns, ...tables } = JSON.parse(
      new TextDecoder().decode(file.subarray(8, 8 + length)),
    ) as Tables & { version: number; people: number; columns: Column[] };
  if (version !== 1) throw new Error(`This file of people is version ${version}, and this reader knows version 1.`);
  const col = new Map<string, number[]>();
  let o = 8 + length;
  for (const { name, width, count } of columns) {
    const v = new Array<number>(count);
    for (let i = 0; i < count; i++, o += SIZE[width])
      v[i] = width === 'u8' ? view.getUint8(o) : width === 'u16' ? view.getUint16(o, true) : view.getInt32(o, true);
    col.set(name, v);
  }
  const c = (name: string) => {
    const v = col.get(name);
    if (!v) throw new Error(`The file of people has no "${name}".`);
    return v;
  };
  const first = tables.first,
    back = (i: number, v: number) => (v === 0 ? -1 : i - v),
    next = Object.fromEntries(STEPS.map((s) => [s, 0]));
  const born = c('born'),
    years = c('years'),
    kind = c('kind'),
    mother = c('mother'),
    father = c('father'),
    t1 = c('trait1'),
    t2 = c('trait2'),
    vice = c('vice'),
    secret = c('secret'),
    other = c('other');
  const steps = Object.fromEntries(STEPS.map((s) => [s, [c(`${s}.count`), c(`${s}.year`), c(`${s}.value`)]]));
  const read = (s: (typeof STEPS)[number], i: number): Step[] => {
    const [n, y, v] = steps[s],
      out: Step[] = [];
    for (let k = 0; k < n[i]; k++, next[s]++)
      out.push([y[next[s]] + first, s === 'partners' ? back(i, v[next[s]]) : v[next[s]] - 1]);
    return out;
  };
  const all: Person[] = new Array<Person>(people);
  for (let i = 0; i < people; i++) {
    const race = kind[i] >> 1;
    all[i] = {
      female: (kind[i] & 1) === 1,
      race,
      born: born[i] + first,
      died: born[i] + first + years[i],
      mother: back(i, mother[i]),
      father: back(i, father[i]),
      names: read('names', i),
      guilds: read('guilds', i),
      homes: read('homes', i),
      trades: read('trades', i),
      partners: read('partners', i),
      traits: [t1[i], t2[i]],
      vice: vice[i] - 1,
      secret: secret[i] - 1,
      other: back(i, other[i]),
      grown: tables.grown[race] ?? 0,
    };
  }
  return { tables, all };
}
/** Children of everybody, worked out once from the mothers and fathers. */
export function childrenOf(all: Person[]): number[][] {
  const out: number[][] = all.map(() => []);
  all.forEach((p, i) => {
    if (p.mother >= 0) out[p.mother].push(i);
    if (p.father >= 0) out[p.father].push(i);
  });
  return out;
}
/** NAME PLACE GUILD, as on a badge (Lore). The place is where somebody was born, or their home when that is another region's. */
export function badge({ tables: t }: People, p: Person, year: number): string {
  const y = Math.max(year, p.born),
    home = at(p.homes, y),
    place = t.places[home]?.badge,
    guild = t.guilds[at(p.guilds, y)];
  return [t.names[at(p.names, y)], place, guild].filter(Boolean).join(' ');
}
