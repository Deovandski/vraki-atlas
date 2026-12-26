// What the Mail page and its script need, worked out once at the build from the official files tools/data.ts copies.
import fs from 'node:fs';
import {
  post,
  wrongDays,
  type MailRules,
  type MailWorld,
  type Post,
  type RestStop,
  type Stretch,
} from '../atlas/winga';

/** `at` is the town whose embassy keeps its letters: itself when it has one. */
export interface MailTown {
  id: string;
  name: string;
  x: number;
  y: number;
  at: string;
}
/** `circles` and `days` are between the towns Winga mail flies to, in the order of `embassies`: those with an embassy, and the outposts. */
export interface MailTable {
  embassies: string[];
  towns: MailTown[];
  circles: number[][];
  days: number[][];
  /** The way on the map, from door to door: ways[i][j - i - 1] goes from embassies[i] to embassies[j]. The way back is the same. */
  ways: [x: number, y: number][][][];
  sameTownAnswer: number;
}

const read = <T>(file: string): T => JSON.parse(fs.readFileSync(`public/data/${file}`, 'utf8')) as T;
const world = read<MailWorld & { size: [number, number] }>('world-map.json'),
  rules = read<Partial<MailRules>>('travel.json'),
  paths = fs.existsSync('public/data/paths.json') ? read<{ paths: Stretch[] }>('paths.json').paths : [];
export const SIZE = world.size;
/** The rule, or undefined while the official map's copy is older than its last change (one list of paths for travellers and Wingas). */
export const rule = paths.length && rules.winga_mail?.outposts ? rules.winga_mail : undefined;
let made: Post | undefined;
function mailOf(right: MailRules): Post {
  if (made) return made;
  made = post(world, right, paths);
  const wrong = wrongDays(made, right.winga_mail);
  if (wrong.length)
    throw new Error(`src/atlas/winga.ts no longer agrees with HusbandOutWorld's winga_mail:\n${wrong.join('\n')}`);
  return made;
}

export function table(): MailTable {
  if (!rule) return { embassies: [], towns: [], circles: [], days: [], ways: [], sameTownAnswer: 1 };
  const mail = mailOf(rules as MailRules),
    name = new Map(world.places.map((p) => [p.id, p.name]));
  const towns = world.places
    .filter((p) => mail.towns.includes(p.id))
    .map((p) => {
      const camp = rule.outposts[p.id],
        [x, y] = camp ? mail.line(p.id, 'forway')[0] : [p.x, p.y];
      return { id: p.id, name: camp ? `${name.get(camp)}, ${p.name}` : p.name, x, y, at: mail.nearest(p.id)! };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const each = (count: typeof mail.days) => mail.posts.map((a) => mail.posts.map((b) => count(a, b)!));
  return {
    embassies: mail.posts,
    towns,
    circles: each(mail.circles),
    days: each(mail.days),
    ways: mail.posts.map((a, i) => mail.posts.slice(i + 1).map((b) => mail.line(a, b))),
    sameTownAnswer: rule.same_town_answer_days,
  };
}

/** A place on the map of the ways: where Wingas land, or where they rest. */
export interface WingaStop {
  id: string;
  name: string;
  kind: RestStop['kind'] | 'embassy' | 'outpost' | 'own-line';
  x: number;
  y: number;
  proposed: boolean;
  /** What it is, when its kind doesn't say enough. */
  is?: string;
}
export const STOP_KINDS: Record<WingaStop['kind'], string> = {
  embassy: 'embassy',
  outpost: 'outpost of Forway',
  'own-line': 'a way of its own',
  village: 'rest stop, village',
  inn: 'rest stop, inn',
  lighthouse: 'rest stop',
  tower: 'rest stop',
  landmark: 'rest stop',
  'winga-rest': 'rest stop, only for Wingas',
};
/** Every way of the Wingas as two lines to draw (by a road or the coast, and straight through the air), and every stop. */
export function network(): { roads: string; air: string; stops: WingaStop[] } {
  if (!rule) return { roads: '', air: '', stops: [] };
  const mail = mailOf(rules as MailRules),
    named = new Map(world.places.map((p) => [p.id, p])),
    call = (id: string) => named.get(id)?.name ?? `Unnamed village ${id.replace('unnamed-', '')}`;
  const draw = (air: boolean) =>
    mail
      .net()
      .filter((p) => p.air === air)
      .map(({ from, to }) => `M${from.join(' ')}L${to.join(' ')}`)
      .join('');
  const rests = rule.rest_stops.map((s): WingaStop => {
    const [x, y] = mail.spot(s),
      where = { name: '', kind: s.kind, x, y, proposed: s.status === 'proposed', id: s.id };
    if (s.kind === 'winga-rest') where.name = `Winga Rest by road circle ${s.by[0]}`;
    else if (s.kind === 'lighthouse') where.name = `Lighthouse of ${s.of ? call(s.of) : 'the coast'}`;
    else where.name = s.name ?? call(s.id);
    return where;
  });
  const lands = mail.posts.map((id): WingaStop => {
    const camp = rule.outposts[id],
      p = named.get(camp ?? id)!;
    return { id: p.id, name: p.name, kind: camp ? 'outpost' : 'embassy', x: p.x, y: p.y, proposed: false };
  });
  // Where a way of its own starts, unless letters fly there anyway.
  const owns = mail.own
    .filter((l) => !mail.posts.includes(l.from))
    .map((l): WingaStop => {
      const p = named.get(l.from)!,
        is = `${l.carries} flies from here to ${call(l.to)}, ${l.days} days`;
      return { id: p.id, name: p.name, kind: 'own-line', x: p.x, y: p.y, proposed: false, is };
    });
  return { roads: draw(false), air: draw(true), stops: [...rests, ...owns, ...lands] };
}
