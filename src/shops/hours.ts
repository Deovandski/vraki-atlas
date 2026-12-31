// When the shops, the taverns and the inns are open (shops/hours.json; the format is in shops/README.md). No screen code.
import type { Shops } from './shops.ts';

/** The half timehunks from midnight on, an hour and a half each. */
export const HALVES =
  'Monnolow Monnohigh Monnulow Monnuhigh Sunnalow Sunnahigh Sunnilow Sunnihigh Sunnolow Sunnohigh Sunnulow Sunnuhigh Monnalow Monnahigh Monnilow Monnihigh'.split(
    ' ',
  );
type Basis = 'written' | 'ruled' | 'proposed';
export interface OpenHours {
  id: string;
  name: string;
  /** The line for every type that no other line names. */
  rest?: boolean;
  types: string[];
  /** Places that shops.json has no type for. */
  also: string[];
  /** Half timehunks, by the start of each, and the same as hours of a day of 24. */
  open: string;
  shut: string;
  from: number;
  to: number;
  weekend: boolean;
  basis: Basis;
  source: string;
}
export interface TownHours {
  town: string;
  punctual: boolean;
  weekend: boolean;
  basis: Basis;
  source: string;
}
export interface Hours {
  format: number;
  _about: string[];
  /** The day of world/calendar.json on which most of it is closed. */
  weekend_day: string;
  hours: OpenHours[];
  towns: TownHours[];
}

/** The hours of a type of shop, or of an inn or a tavern. */
export const hoursOf = (all: Hours, type: string): OpenHours =>
  all.hours.find((h) => h.types.includes(type) || h.also.includes(type)) ?? all.hours.find((h) => h.rest)!;

/** Whether it is open in a town, at an hour of a day of the week. */
export function isOpen(all: Hours, type: string, town: string, day: string, hour: number): boolean {
  const h = hoursOf(all, type);
  if (day === all.weekend_day && !h.weekend && !all.towns.find((t) => t.town === town)?.weekend) return false;
  return hour >= h.from && hour < h.to;
}

/** The same in words, for a line beside a shop. */
export function openWords(all: Hours, type: string): string {
  const h = hoursOf(all, type),
    clock = (x: number) => `${Math.floor(x)}:${x % 1 ? '30' : '00'}`;
  if (h.from === 0 && h.to === 24) return 'It never closes.';
  const late = h.to === 24 ? 'midnight' : clock(h.to);
  return `Open from ${h.open} to ${h.shut} (${clock(h.from)} to ${late})${h.weekend ? '' : ', and closed on Forrday outside Tolerideme'}.`;
}

/** What is wrong with the hours, in words. */
export function checkHours(all: Hours, shops: Shops, towns: string[], week: string[]): string[] {
  const wrong: string[] = all.format === 1 ? [] : [`hours.json: format ${all.format} is not one this code knows.`],
    named = all.hours.flatMap((h) => h.types),
    known = shops.types.map((t) => t.id);
  if (all.hours.filter((h) => h.rest).length !== 1) wrong.push('hours.json: one line has the "rest" of the shops.');
  if (!week.includes(all.weekend_day)) wrong.push(`hours.json: the week has no day ${all.weekend_day}.`);
  named.forEach((id, i) => {
    if (!known.includes(id)) wrong.push(`hours.json: there is no type of shop ${id}.`);
    if (named.indexOf(id) !== i) wrong.push(`hours.json: ${id} has two lines.`);
  });
  for (const h of all.hours) {
    const at = HALVES.indexOf(h.open),
      end = HALVES.indexOf(h.shut);
    if (at * 1.5 !== h.from) wrong.push(`hours.json, ${h.id}: ${h.open} doesn't start at ${h.from}.`);
    if ((end * 1.5 || 24) !== h.to) wrong.push(`hours.json, ${h.id}: ${h.shut} doesn't start at ${h.to}.`);
    if (h.from >= h.to) wrong.push(`hours.json, ${h.id}: it closes before it opens.`);
  }
  for (const t of all.towns) if (!towns.includes(t.town)) wrong.push(`hours.json: there is no town ${t.town}.`);
  for (const l of [...all.hours, ...all.towns])
    if (!l.source || !['written', 'ruled', 'proposed'].includes(l.basis))
      wrong.push(`hours.json, ${'id' in l ? l.id : l.town}: whose word is it, and from where?`);
  return wrong;
}
