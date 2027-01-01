// Writes a saved file's changes into the JSON files they belong to, touching only the lines that change. Every list in
// those files has one item per line, which keeps a pull request readable. No disk in here: files come in and go out as text.
import { levelInNovels, type SetLevel } from '../danger/danger.ts';
import { spotOf } from './elevation.ts';
import { loreChanged, type Hold } from './factions.ts';
import { HISTORY, PARTS, layoutList, mergeChange, type Change, type ChangeFile, type Item } from './model.ts';

/** Reads a file as text (undefined when there is none) and takes what it should say now (null deletes it). */
export interface Files {
  read(file: string): string | undefined;
  write(file: string, text: string | null): void;
}
export interface Applied {
  done: string[];
  asks: string[];
  notes: string[];
}

export const WORLD = 'atlas:world/world-map.json',
  ZONES = 'atlas:world/zones.json',
  UNPLACED = 'atlas:drafts/unplaced.json',
  FACTIONS = 'atlas:drafts/factions.json',
  BACKERS = 'game:data/backers.json',
  DANGER = 'atlas:danger/danger.json',
  HEIGHTS = 'atlas:elevation/changes.json';
export const layoutFile = (id: string) => `atlas:drafts/layouts/${id}.json`;

/** JSON the way these files write it: a space after each comma and colon, and everything on one line. */
export function oneLine(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(oneLine).join(', ')}]`;
  if (v && typeof v === 'object')
    return `{${Object.entries(v)
      .filter(([, x]) => x !== undefined)
      .map(([k, x]) => `${JSON.stringify(k)}: ${oneLine(x)}`)
      .join(', ')}}`;
  return JSON.stringify(v);
}

/** Put `next` (or nothing, for null) where item `id` is in a list, or at the list's end. `list` null is a file that is
 *  only a list. Throws when the file isn't laid out one item per line, instead of rewriting it. */
export function setLine(text: string, list: string | null, id: string | number, next: Item | null): string {
  const lines = text.split('\n');
  const open = list === null ? 0 : lines.findIndex((l) => new RegExp(`^ *"${list}": \\[`).test(l));
  if (open < 0) throw new Error(`There is no list called ${list}.`);
  const pad = list === null ? '' : /^ */.exec(lines[open])![0],
    tail = /\[\](,?)$/.exec(lines[open]);
  if (tail) {
    // an empty list, written [] on one line
    if (!next) return text;
    lines.splice(open, 1, lines[open].replace(/\[\],?$/, '['), `${pad} ${oneLine(next)}`, `${pad}]${tail[1]}`);
    return lines.join('\n');
  }
  let close = open + 1;
  while (close < lines.length && !new RegExp(`^${pad}\\],?$`).test(lines[close])) close++;
  if (close === lines.length) throw new Error(`The list ${list ?? ''} has no end.`);
  const items = lines.slice(open + 1, close).map((l) => l.replace(/,\s*$/, ''));
  const at = items.findIndex((l) => (JSON.parse(l) as Item).id === id),
    indent = /^\s*/.exec(items[0] ?? `${pad} `)![0];
  if (at >= 0) {
    if (next) items[at] = indent + oneLine(next);
    else items.splice(at, 1);
  } else if (next) items.push(indent + oneLine(next));
  if (!items.length)
    lines.splice(open, close - open + 1, `${lines[open].replace(/\[$/, '[]')}${lines[close].trim().slice(1)}`);
  else lines.splice(open + 1, close - open - 1, ...items.map((l, i) => l + (i < items.length - 1 ? ',' : '')));
  return lines.join('\n');
}

/** The changed heights, one on each line: the spots of the grid from north to south, then the towns. */
export function heightLines({ id, ...all }: Item): string {
  const row = (f: string): [number, number, string] => {
    const spot = spotOf(f);
    return spot ? [spot[1], spot[0], ''] : [Infinity, 0, f];
  };
  const fields = Object.keys(all)
    .filter((f) => all[f] !== undefined)
    .map((f) => ({ f, at: row(f) }))
    .sort(({ at: a }, { at: b }) => (a[0] === b[0] ? a[1] - b[1] || (a[2] < b[2] ? -1 : 1) : a[0] - b[0]))
    .map(({ f }) => ` ${JSON.stringify(f)}: ${JSON.stringify(all[f])}`);
  return `{\n${[` "id": ${JSON.stringify(id)}`, ...fields].join(',\n')}\n}\n`;
}

function newLayout(head: Item): string {
  const { people, notes, ...first } = head;
  const lines = Object.entries(first).map(([k, v]) => ` ${JSON.stringify(k)}: ${oneLine(v)}`);
  for (const part of PARTS) lines.push(` ${JSON.stringify(part)}: []`);
  lines.push(` "people": ${oneLine(people ?? [])}`, ` "notes": ${oneLine(notes ?? [])}`);
  return `{\n${lines.join(',\n')}\n}\n`;
}
const listOf = (text: string, list: string | null): Item[] => {
  const all: unknown = JSON.parse(text);
  return (list === null ? all : (all as Record<string, unknown>)[list]) as Item[];
};

export function applyFile(file: ChangeFile, files: Files): Applied {
  const out: Applied = { done: [], asks: [], notes: [] };
  const text = new Map<string, string | null>();
  const read = (f: string) => (text.has(f) ? (text.get(f) ?? undefined) : files.read(f));
  const heads = file.changes.filter((c) => layoutList(c.in)?.part === 'head');
  const waters = new Set<string>(); // waiting names put on the map as a water, which stay on the list until it has its area
  for (const c of file.changes)
    if (c.in === 'places' && c.now?.kind === 'water') waters.add(String(c.now.waiting ?? ''));
  const markers = new Map<string, string>(); // "unnamed-16" -> the village it became

  for (const c of heads) {
    const f = layoutFile(String(c.id)),
      now = read(f);
    if (c.do === 'add') {
      if (now) out.asks.push(`${c.id} has a layout already; its new parts go into that one.`);
      else text.set(f, newLayout(c.now as Item));
    } else if (c.do === 'remove')
      out.asks.push(`The layout of ${c.id} was removed. Delete ${f} by hand if that is right.`);
    else out.asks.push(`The layout of ${c.id}: change ${Object.keys(c.now ?? {}).join(', ')} by hand.`);
  }
  for (const c of file.changes) {
    const l = layoutList(c.in),
      what = `${c.in}/${c.id}`;
    if (c.note) out.notes.push(`${what}: ${c.note}`);
    if (c.in === 'notes') {
      out.notes.push(`Note at ${oneLine(c.now?.at)} on ${c.now?.view}: ${c.now?.text}`);
      continue;
    }
    if (l?.part === 'head') {
      if (c.do === 'add') out.done.push(`add ${what}`);
      continue;
    }
    if (c.in === 'elevation') {
      const before = read(HEIGHTS),
        official = before === undefined ? null : (JSON.parse(before) as Item),
        { now, clash } = mergeChange(official, c),
        fields = new Set([...Object.keys(c.now ?? {}), ...(c.drop ?? [])]);
      if (!official || !now || !fields.size) continue;
      if (clash.length)
        out.asks.push(
          `The heights: ${clash.length} of them changed in the file since. The edited values were written; check them with Deovandski.`,
        );
      text.set(HEIGHTS, heightLines(now));
      out.done.push(`change ${what}: ${fields.size} heights`);
      out.asks.push(
        'The heights changed: look at the map with `npm run elevation -- --look <file>.png`, and when Deovandski said why, put it in the white paper.',
      );
      continue;
    }
    const [f, list] = l
      ? [layoutFile(l.place), l.part]
      : c.in === 'zones'
        ? [ZONES, 'zones']
        : c.in === 'unplaced'
          ? [UNPLACED, null]
          : (HISTORY as readonly string[]).includes(c.in)
            ? [FACTIONS, c.in]
            : c.in === 'backers'
              ? [BACKERS, c.in]
              : c.in === 'bandits'
                ? [DANGER, 'set']
                : [WORLD, c.in];
    if (c.in === 'places' && c.now?.kind === 'water') {
      out.asks.push(
        `${c.now.name ?? c.id} is a water, put at x ${c.now.x ?? '?'}, y ${c.now.y ?? '?'}. A water is an area, not a place: give it its zone, then take it off drafts/unplaced.json.`,
      );
      continue;
    }
    if (c.in === 'unplaced' && c.do === 'remove' && waters.has(String(c.id))) continue;
    const before = read(f);
    if (before === undefined) {
      out.asks.push(
        `${what}: there is no file ${f}.${f === BACKERS ? ' Give the clone of The-Lenders-of-Vraki with --game.' : ''}`,
      );
      continue;
    }
    const official = listOf(before, list).find((i) => i.id === c.id) ?? null;
    if (c.do === 'change' && !Object.keys(c.now ?? {}).length && !c.drop?.length) continue; // only a note
    const { now, clash } = mergeChange(official, c);
    if (clash.length)
      out.asks.push(
        `${what}: ${clash.join(', ')} changed in the file since. The edited value was written; check it with Deovandski.`,
      );
    let next = now;
    if (next && c.in === 'places') {
      const { waiting: _waiting, marker, ...kept } = next;
      if (typeof marker === 'string') markers.set(marker, String(next.id));
      next = kept as Item;
    }
    if (c.do === 'remove' && !official) continue;
    text.set(f, setLine(before, list, c.id, next));
    out.done.push(`${c.do} ${what}`);
    ask(c, out);
    askHistory(c, official, now, out);
    askBacker(c, official, now, out);
    const novels = c.in === 'bandits' ? levelInNovels((now as SetLevel | null)?.years ?? []) : 0;
    if (novels)
      out.asks.push(
        `Bandits in ${c.id} are set to level ${novels} in 1039 too. When the official map says otherwise, change it in world/ (zones.json, or "danger" › "places" in world-map.json) with its Q&A line in HusbandOutWorld.`,
      );
  }
  if (text.has(BACKERS))
    out.asks.push(
      'The backers changed: run `node tools/backers.ts` in The-Lenders-of-Vraki, which writes its chapter 04 again, and open a pull request there.',
    );
  // A marker that got its name takes its layout along.
  for (const [marker, id] of markers) {
    const f = layoutFile(marker),
      now = read(f);
    if (!now) continue;
    const name = file.changes.find((c) => c.in === 'places' && c.id === id)?.now?.name;
    text.set(f, null);
    text.set(
      layoutFile(id),
      now
        .replace(/^ "id": .*$/m, ` "id": ${JSON.stringify(id)},`)
        .replace(/^ "name": .*$/m, ` "name": ${JSON.stringify(name)},`)
        .replace(/^ "kind": .*$/m, ' "kind": "village",'),
    );
    out.done.push(`rename the layout ${marker} to ${id}`);
  }
  for (const [f, t] of text) {
    if (t !== null) JSON.parse(t); // never write a broken file
    if (t !== files.read(f)) files.write(f, t);
  }
  return out;
}

/** What the rest of the map file needs after a change that one line can't hold. */
function ask(c: Change, out: Applied): void {
  const now = c.now ?? {};
  if (c.in === 'circles' && c.do === 'add')
    out.asks.push(
      `Road circle ${c.id} is new: it needs its road ("routes"), its levels in "danger" › "circles", and maybe a zone.`,
    );
  if (c.in === 'circles' && c.do === 'remove')
    out.asks.push(
      `Road circle ${c.id} is gone: take it out of "routes", "lanes", "zones" and "danger", and the road counts are Deovandski's to confirm.`,
    );
  if (c.in === 'places' && c.do === 'add' && now.kind === 'city')
    out.asks.push(`${now.name} is a new city: it needs its area and levels in "danger" › "places".`);
  if (c.in === 'places' && c.do === 'remove')
    out.asks.push(`${c.id} is gone: look for it in "routes", "lanes", "danger" and the World Lore.`);
  if (c.in === 'places' && c.do === 'change' && 'name' in now)
    out.asks.push(`${c.id} is now called ${now.name}: change it in the World Lore too.`);
  if (c.in === 'zones' && 'shapes' in now)
    out.asks.push(`Zone ${c.id}: work out its circles, towns, neighbours and shares again.`);
  if (c.in === 'zones' && 'name' in now)
    out.asks.push(`Zone ${c.id} is now called ${now.name}: change it in the World Lore too. Its id stays.`);
  if (c.in === 'zones' && ['kind', 'hash', 'nature', 'bandits'].some((k) => k in now))
    out.asks.push(`Zone ${c.id} has a new kind or level: check its road circles that keep a value of their own.`);
}

/** What a change to the factions means for the lore, with the old words, since the World Lore is in HusbandOutWorld. */
function askHistory(c: Change, was: Item | null, now: Item | null, out: Applied): void {
  if (c.in === 'factions' && now && now.ruling !== was?.ruling) {
    if (now.ruling === 'approved')
      out.asks.push(
        `${now.name} is approved: write its history into HusbandOutWorld's Factions.md and the World Lore Q&A.`,
      );
    if (now.ruling === 'rejected')
      out.asks.push(`${now.name} is turned down. Its line stays in ${FACTIONS}, so nobody proposes it again.`);
    if (now.ruling === 'change')
      out.asks.push(`${now.name} needs changes: see the notes, and ask Deovandski when they don't say which.`);
  }
  if (c.in === 'factions' && was && now && !was.new && now.name !== was.name)
    out.asks.push(`${was.name} is now called ${now.name}: change it in the World Lore too. Its id stays.`);
  if (c.in === 'holds' && was) {
    const lore = loreChanged(was as Hold, now as Hold | null);
    if (lore.length)
      out.asks.push(`This goes against written lore, ${c.id}: ${lore.join('; ')}. Change the lore it came from too.`);
  }
  if (c.in === 'factions' && !was && now)
    out.asks.push(`${now.name} is a new faction: ask Deovandski whether it goes into the lore, unless a note says so.`);
  if (c.in === 'events' && was?.basis === 'written')
    out.asks.push(
      `This was written lore, ${c.id}: "${was.text}" (${was.year ?? 'no date'}, ${was.source ?? 'no source'}). ${now ? `It now says "${now.text}" (${now.year ?? 'no date'}).` : 'It was removed.'} Change the lore it came from too.`,
    );
}

/** The backers are game design: say when a change reaches further than the game. */
function askBacker(c: Change, was: Item | null, now: Item | null, out: Applied): void {
  if (c.in !== 'backers' || !now) return;
  if (was && 'years' in (c.now ?? {}))
    out.asks.push(
      `The backer ${now.name} now has the years "${now.years}" (was "${was.years ?? ''}"). The faction history decides them: ask Deovandski whether drafts/factions.json changes too.`,
    );
  if (was && 'lore' in (c.now ?? {}))
    out.asks.push(
      `The backer ${now.name} has a new reminder of the lore. It changes no lore: when it says something the World Lore doesn't, ask Deovandski.`,
    );
  if (now.ruling === 'change' && was?.ruling !== 'change')
    out.asks.push(`The backer ${now.name} needs changes: see the notes, and ask Deovandski when they don't say which.`);
}
