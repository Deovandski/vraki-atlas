// How dangerous the ground of Vraki is in a year. Nature and Hash stay as they are, and bandits follow the factions
// (Deovandski, 2026-12-26). danger/README.md says it in words. No page in here, so it can be tested.
import { bookOf, FAINT, levelAt, NOW, type Step } from '../atlas/factions.ts';
import { keyOf, type Atlas, type Item } from '../atlas/model.ts';
import type { Said } from '../people/adventurers.ts';
import type { Ground, Spot } from './ground.ts';

export type Type = 'bandits' | 'nature' | 'hash';
export interface DangerType {
  id: Type;
  name: string;
  levels: string[];
  changes: boolean;
  since: number;
  says: string;
  basis: string;
  source: string;
}
/** A level set by hand: from each year on, until the next step. 0 goes back to the level that is worked out. */
export interface SetLevel extends Item {
  id: string;
  years: Step[];
  basis: string;
  source: string;
}
export interface DangerFile {
  format: number;
  status: string;
  types: DangerType[];
  brings: (Said & { level: number })[];
  set: SetLevel[];
}

const clamp = (n: number) => Math.max(1, Math.min(3, n));

/** How strong a faction is on a ground in a year. One that Deovandski turned down is nowhere. */
export function strength(atlas: Atlas, faction: string, ground: string, y: number): number {
  const book = bookOf(atlas),
    hold = book.byGround.get(ground)?.find((h) => h.faction === faction);
  return hold && book.factions.get(faction)!.ruling !== 'rejected' ? levelAt(hold.years, y) : 0;
}

/** What the factions on a ground bring to it in a year: 1 when none of them brings danger. One that the official map doesn't have
 *  on a zone in 1039 doesn't count there. */
function brought(atlas: Atlas, file: DangerFile, { differ }: Ground, ground: string, y: number): number {
  const counts = (f: string) =>
    (ground.startsWith('place:') || !differ.includes(`${f}@${ground}`)) && strength(atlas, f, ground, y) >= FAINT;
  return Math.max(1, ...file.brings.filter((b) => counts(b.id)).map((b) => b.level));
}

/** The bandit level of a zone, or of a city ("place:<id>"), in a year. In 1039 it is the official map's. */
export function banditsAt(atlas: Atlas, file: DangerFile, ground: Ground, id: string, y: number): number {
  const set = (atlas.get(keyOf('bandits', id)) as SetLevel | undefined)?.years.findLast(([from]) => from <= y)?.[1];
  if (set) return set;
  const now = id.startsWith('place:')
    ? ground.towns[id.slice(6)]?.bandits
    : Number(atlas.get(keyOf('zones', id))?.bandits);
  return clamp((now || 1) + brought(atlas, file, ground, id, y) - brought(atlas, file, ground, id, NOW));
}
/** The bandit level of a road circle in a year: it goes up and down with its zone. */
export function banditsOn(atlas: Atlas, file: DangerFile, ground: Ground, spot: Spot, y: number): number {
  const zone = banditsAt(atlas, file, ground, spot.zone, y),
    official = Number(atlas.base.get(keyOf('zones', spot.zone))?.bandits ?? 1);
  return clamp(spot.bandits + zone - official);
}

/** Who is on a road circle in a year, and whether they only reach into it. */
export function factionsOn(atlas: Atlas, ground: Ground, spot: Spot, y: number): Map<string, { reaches: boolean }> {
  const book = bookOf(atlas),
    out = new Map<string, { reaches: boolean }>(),
    grounds = [spot.zone, ...spot.towns.map((t) => `place:${t}`)];
  for (const [id, faction] of book.factions) {
    if (faction.ruling === 'rejected') continue;
    const at = (year: number) =>
      Math.max(
        0,
        ...grounds.filter((g) => !ground.differ.includes(`${id}@${g}`)).map((g) => strength(atlas, id, g, year)),
      );
    const now = at(y),
      official = spot.on[id];
    if (official === undefined) {
      if (now >= FAINT && y !== NOW) out.set(id, { reaches: now < 1 });
      continue;
    }
    // Where only the official map has them, they are there while they still have half of what they hold in 1039.
    const there = y === NOW || (at(NOW) >= FAINT ? now >= FAINT : total(atlas, id, y) >= total(atlas, id, NOW) / 2);
    if (there) out.set(id, { reaches: !official || (y !== NOW && at(NOW) >= 1 && now < 1) });
  }
  return out;
}
const totals = new WeakMap<object, Map<string, number>>();
function total(atlas: Atlas, faction: string, y: number): number {
  const book = bookOf(atlas),
    kept = totals.get(book) ?? new Map<string, number>(),
    key = `${faction}@${y}`;
  totals.set(book, kept);
  if (!kept.has(key))
    kept.set(
      key,
      book.holds.reduce((sum, h) => (h.faction === faction ? sum + levelAt(h.years, y) : sum), 0),
    );
  return kept.get(key)!;
}

/** The years a level changes, as [year, level] steps. */
export function stepsOf(at: (y: number) => number, from: number, to: number): Step[] {
  const out: Step[] = [];
  for (let y = from; y <= to; y++) {
    const l = at(y);
    if (l !== out.at(-1)?.[1]) out.push([y, l]);
  }
  return out;
}

/** What is wrong with danger/danger.json, in words. */
export function wrongWith(file: DangerFile, factions: string[], grounds: string[]): string[] {
  const out: string[] = [];
  if (file.types.map((t) => t.id).join() !== 'bandits,nature,hash') out.push('the types are bandits, nature and hash');
  for (const b of file.brings) {
    if (!factions.includes(b.id)) out.push(`${b.id}: there is no such faction`);
    if (![2, 3].includes(b.level)) out.push(`${b.id}: brings level 2 or 3`);
  }
  for (const s of file.set) {
    if (!grounds.includes(s.id)) out.push(`${s.id}: there is no such zone or city`);
    if (!s.years.length) out.push(`${s.id}: no years`);
    s.years.forEach(([y, l], i) => {
      if (![0, 1, 2, 3].includes(l)) out.push(`${s.id}: ${y} has no level ${l}`);
      if (i && s.years[i - 1][0] >= y) out.push(`${s.id}: ${y} is out of order`);
    });
  }
  return [
    ...out,
    ...basisOf([...file.types, ...file.brings, ...file.set]),
    ...twice(file.types, file.brings, file.set),
  ];
}
export function basisOf(lines: { id: string; basis?: string; source?: string }[]): string[] {
  return lines.flatMap((s) =>
    !['written', 'ruled', 'proposed'].includes(s.basis ?? '')
      ? [`${s.id}: "${s.basis}" is no basis`]
      : (s.basis === 'proposed') !== (s.source === '')
        ? [`${s.id}: ${s.basis}, ${s.source ? 'with' : 'without'} a source`]
        : [],
  );
}
export function twice(...lists: { id: string }[][]): string[] {
  return lists.flatMap((list) =>
    list.filter((x, i) => list.findIndex((y) => y.id === x.id) !== i).map((x) => `${x.id} is there twice`),
  );
}

// ---------------------------------------------------------------- changes

/** The factions that bring danger to a zone or a city in a year. */
export function whoBrings(atlas: Atlas, file: DangerFile, { differ }: Ground, id: string, y: number): string[] {
  return file.brings
    .filter(
      (b) => strength(atlas, b.id, id, y) >= FAINT && (id.startsWith('place:') || !differ.includes(`${b.id}@${id}`)),
    )
    .map((b) => b.id);
}
/** Set the bandit level of a zone or a city from a year on, or take that step out (`level` null). */
export function setBandits(
  atlas: Atlas,
  id: string,
  year: number,
  level: number | null,
  source: string,
): Record<string, Item | null> {
  const key = keyOf('bandits', id),
    was = atlas.get(key) as SetLevel | undefined;
  const years = (was?.years ?? []).filter(([y]) => y !== year);
  if (level !== null) years.push([year, level]);
  years.sort((a, b) => a[0] - b[0]);
  // Going back to the level that is worked out means nothing while nothing was set before it.
  while (years.length && years[0][1] === 0) years.shift();
  return was || years.length ? { [key]: years.length ? { id, years, basis: 'ruled', source } : null } : {};
}
/** The level that hand-set steps give the year of the novels, or 0. */
export const levelInNovels = (years: Step[]): number => years.findLast(([from]) => from <= NOW)?.[1] ?? 0;
