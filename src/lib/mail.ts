// What the Mail page and its script need, worked out once at the build from the two official files tools/data.ts copies.
import fs from 'node:fs';
import { post, wrongDays, type MailRules, type MailWorld } from '../atlas/winga';

export interface MailTown { id: string; name: string; x: number; y: number; embassy: boolean }
export interface MailTable { towns: MailTown[]; circles: number[][]; days: number[][]; sameTownAnswer: number }

const read = <T>(file: string): T => JSON.parse(fs.readFileSync(`public/data/${file}`, 'utf8')) as T;
const world = read<MailWorld & { size: [number, number] }>('world-map.json'), rules = read<Partial<MailRules>>('travel.json');
export const SIZE = world.size;
/** The rule, or undefined while the official map's copy is older than it. */
export const rule = rules.winga_mail;

export function table(): MailTable {
  if (!rule) return { towns: [], circles: [], days: [], sameTownAnswer: 1 };
  const mail = post(world, rules as MailRules), wrong = wrongDays(mail, rule);
  if (wrong.length) throw new Error(`src/atlas/winga.ts no longer agrees with HusbandOutWorld's winga_mail:\n${wrong.join('\n')}`);
  const towns = world.places.filter((p) => mail.towns.includes(p.id)).map((p) => ({ id: p.id, name: p.name, x: p.x, y: p.y, embassy: mail.embassies.includes(p.id) })).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const each = (count: typeof mail.days) => towns.map((a) => towns.map((b) => count(a.id, b.id) ?? -1));
  return { towns, circles: each(mail.circles), days: each(mail.days), sameTownAnswer: rule.same_town_answer_days };
}
