// What the Mail page and its script need, worked out once at the build from the two official files tools/data.ts copies.
import fs from 'node:fs';
import { post, wrongDays, type MailRules, type MailWorld } from '../atlas/winga';

/** `at` is the town whose embassy keeps its letters: itself when it has one. */
export interface MailTown {
  id: string;
  name: string;
  x: number;
  y: number;
  at: string;
}
/** `circles` and `days` are between the towns with an embassy, in the order of `embassies`. */
export interface MailTable {
  embassies: string[];
  towns: MailTown[];
  circles: number[][];
  days: number[][];
  /** The way on the map: ways[i][j - i - 1] goes from embassies[i] to embassies[j]. The way back is the same. */
  ways: [x: number, y: number][][][];
  sameTownAnswer: number;
}

const read = <T>(file: string): T => JSON.parse(fs.readFileSync(`public/data/${file}`, 'utf8')) as T;
const world = read<MailWorld & { size: [number, number] }>('world-map.json'),
  rules = read<Partial<MailRules>>('travel.json');
export const SIZE = world.size;
/** The rule, or undefined while the official map's copy is older than its last change (mail only between embassies). */
export const rule = rules.winga_mail?.nearest_examples && rules.winga_mail;

export function table(): MailTable {
  if (!rule) return { embassies: [], towns: [], circles: [], days: [], ways: [], sameTownAnswer: 1 };
  const mail = post(world, rules as MailRules),
    wrong = wrongDays(mail, rule);
  if (wrong.length)
    throw new Error(`src/atlas/winga.ts no longer agrees with HusbandOutWorld's winga_mail:\n${wrong.join('\n')}`);
  const towns = world.places
    .filter((p) => mail.towns.includes(p.id))
    .map((p) => ({ id: p.id, name: p.name, x: p.x, y: p.y, at: mail.nearest(p.id)! }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const each = (count: typeof mail.days) => mail.embassies.map((a) => mail.embassies.map((b) => count(a, b)!));
  const at = new Map(world.circles.map((c): [number, [number, number]] => [c.id, [c.x, c.y]]));
  return {
    embassies: mail.embassies,
    towns,
    circles: each(mail.circles),
    days: each(mail.days),
    ways: mail.embassies.map((a, i) => mail.embassies.slice(i + 1).map((b) => mail.way(a, b).map((id) => at.get(id)!))),
    sameTownAnswer: rule.same_town_answer_days,
  };
}
