// What the Tech Specs pages share (src/pages/tech-specs/): the specs in their order, checked, and the numbers over them.
// Numbers are counted at the build, never typed.
import fs from 'node:fs';
import path from 'node:path';
import { getCollection, type CollectionEntry } from 'astro:content';
import { paperUrl } from './sites';

export type Spec = CollectionEntry<'specs'>;

/** The headings of the list, in order. */
export const GROUPS: { id: Spec['data']['group']; title: string }[] = [
  { id: 'map', title: 'The map and its editor' },
  { id: 'towns', title: 'The towns' },
  { id: 'world', title: 'What is true in every game' },
  { id: 'out', title: 'Out to the games, and this website' },
];

const PAPERS = 'docs/white-paper';
/** A chapter of the white paper by its name without the number: its title, and its page on HusbandOutWorld. */
export function paper(name: string): { title: string; href: string } {
  const file = fs.readdirSync(PAPERS).find((f) => f.replace(/^\d+-/, '') === `${name}.md`);
  if (!file) throw new Error(`Tech Specs: no chapter of the white paper is called ${name}.`);
  const title = /^# (?:\d+\. )?(.+)$/m.exec(fs.readFileSync(path.join(PAPERS, file), 'utf8'))![1];
  return { title, href: paperUrl(name) };
}

/** Every spec in order. Stops the build on two with the same place, or on a file that isn't in the repository anymore. */
export async function specsInOrder(): Promise<Spec[]> {
  const all = (await getCollection('specs')).sort((a, b) => a.data.order - b.data.order);
  all.forEach((spec, i) => {
    if (i && all[i - 1].data.order === spec.data.order)
      throw new Error(`Tech Specs: ${all[i - 1].id} and ${spec.id} both have order ${spec.data.order}.`);
    for (const file of spec.data.sheet.code)
      if (!fs.existsSync(file)) throw new Error(`Tech Specs: ${spec.id} names ${file}, which isn't in the repository.`);
    spec.data.papers.forEach(paper);
  });
  return all;
}

const json = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;
const files = (folder: string, end: string): string[] =>
  fs.readdirSync(folder).filter((f) => f.endsWith(end) && f !== `types${end}`);

/** How much there is of everything, counted now. */
export function counted(): { n: number; label: string }[] {
  const world = json<{ circles: unknown[] }>('public/data/world-map.json');
  const zones = json<{ zones: unknown[] }>('public/data/zones.json');
  const roads = json<{ events: unknown[] }>('danger/encounters.json');
  const tests = files('tools', '.ts').filter((f) => f.startsWith('test-'));
  const test = (f: string): number => fs.readFileSync(path.join('tools', f), 'utf8').match(/^test\(/gm)?.length ?? 0;
  return [
    { n: zones.zones.length, label: 'zones under every layer' },
    { n: files('drafts/layouts', '.json').length, label: 'town and village layouts' },
    {
      n: files('views', '.json').length + files('views/sides', '.json').length,
      label: 'city views the games can show',
    },
    { n: world.circles.length, label: 'road circles' },
    { n: roads.events.length, label: 'things that can happen on a road' },
    { n: tests.reduce((n, f) => n + test(f), 0), label: 'tests before every merge' },
  ];
}

/** Text of a spec sheet or a reason as HTML: `code` between backticks, everything else as it is. */
export const inline = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
