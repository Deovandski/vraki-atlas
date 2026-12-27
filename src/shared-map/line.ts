// What the line under the shared map says about something that was pressed or opened, and where it leads. The words and
// the links are the page's own (options.ts).
import { bookOf } from '../atlas/factions.ts';
import { groundOf, livesIn, type Creature, type Regions } from '../atlas/regions.ts';
import type { App } from '../scripts/atlas/app.ts';
import { kindKey, type Names } from './names.ts';
import type { Action, Pressed, To } from './options.ts';
import type { speak, Word } from './words.ts';

export interface Saying {
  app: App;
  t: ReturnType<typeof speak>;
  names: Names;
  /** Once a layer that needs them was on. */
  regions?: Regions;
  /** How dangerous it is there, once that layer was on. */
  level?: (it: Pressed) => string | null;
  linkOf: (it: Pressed) => To | null | undefined;
  links: Record<string, To>;
  actions?: (it: Pressed) => Action[];
  open: (key: string) => void;
}
const button = (words: string, run: () => void): HTMLButtonElement => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = words;
  b.addEventListener('click', run);
  return b;
};
/** Names with commas between them, each one a press. */
const pressable = (all: { key: string; name: string }[], open: (key: string) => void): (Node | string)[] =>
  all.flatMap(({ key, name }, i) => {
    const b = button(name, () => open(key));
    b.className = 'to';
    return i ? [', ', b] : [b];
  });

export function lineOf(it: Pressed, { app, t, names, regions, level, linkOf, links, actions, open }: Saying): Node {
  const out = document.createDocumentFragment(),
    { hidden, atlas } = app,
    say = (words: string): void => out.append(`${words}. `),
    creatures = (head: Word, all: Creature[]): void => {
      if (all.length)
        out.append(
          `${t(head)}: `,
          ...pressable(
            all.map((c) => ({ key: `creatures/${c.id}`, name: c.name })),
            open,
          ),
          '. ',
        );
    };
  const kind = it.kind && t(`kind-${it.kind}` as Word);
  if (kind) say(it.kind === 'circle' ? `${kind} ${it.name}` : it.name ? `${it.name}, ${kind.toLowerCase()}` : kind);
  else if (it.zone) say(t('zone', { zone: it.zone.name }));
  if (it.routes.length)
    say(
      t('routes', {
        routes: it.routes
          .map((ends) => ends.map((id) => String(atlas.get(`places/${id}`)?.name ?? id)).join(' – '))
          .join(', '),
      }),
    );
  if (!hidden.has('factions') && it.zone) {
    const of = (once: boolean) => it.factions.filter((f) => !!f.once === once).map((f) => f.name);
    say(of(false).length ? t('held', { factions: of(false).join(', ') }) : t('nobody'));
    if (of(true).length) say(t('once', { factions: of(true).join(', ') }));
  }
  const danger = !hidden.has('danger') && it.zone && level?.(it);
  if (danger) say(danger);

  // A creature says where it lives, and a region what lives in it.
  const creature = it.list === 'creatures' && regions?.creatures.find((c) => c.id === it.id);
  if (creature && regions) {
    const where = (refs: string[]) =>
      refs
        .map((ref) => groundOf(regions, ref)?.name)
        .filter(Boolean)
        .join(', ');
    const edge = (creature.edge ?? []).map((id) => atlas.get(`places/${id}`)?.name);
    say(creature.category);
    say(t('home', { regions: [where(creature.main), ...edge].filter(Boolean).join(', ') }));
    if (creature.also.length) say(t('also', { regions: where(creature.also) }));
  }
  const here = regions
    ? it.regions.flatMap(({ layer, id }) => {
        const region = layer !== 'creatures' && regions[layer as 'water'].find((r) => r.id === id);
        return region ? [{ layer, region }] : [];
      })
    : [];
  for (const { layer, region } of here) {
    if (it.list !== layer) say(`${region.name}, ${t(`kind-${layer}` as Word).toLowerCase()}`);
    if (layer === 'economy') continue;
    const band = regions!.bands.find((b) => b.n === region.band);
    if (band) say(t('hash-band', { band: names[kindKey(band.name)] ?? band.name }));
    const { main, also } = livesIn(regions!, region);
    creatures('lives', main);
    creatures('lives-also', also);
  }

  // Where it leads: the thing that was pressed, and the regions there.
  const to: { name: string | null; to: To | null | undefined }[] = [
    { name: it.name, to: linkOf(it) },
    ...it.regions
      .filter((r) => r.layer !== it.list)
      .map(({ layer, id, name }) => ({ name, to: links[`${layer}/${id}`] })),
  ].filter((l) => l.to);
  for (const { name, to: where } of to) {
    const a = document.createElement('a'),
      { href, spoilers } = typeof where === 'string' ? { href: where, spoilers: false } : where!;
    a.href = href;
    a.textContent = to.length > 1 && name ? t('more-about', { name }) : t('more');
    out.append(a, spoilers ? ` (${t('spoilers')}) ` : ' ');
  }
  for (const { words, run } of actions?.(it) ?? []) out.append(button(words, run), ' ');
  if (!out.childNodes.length) out.append(t('hint'));
  return out;
}

/** The factions of the map, for the choice under their layer. */
export const factionsOn = (app: App): { id: string; name: string }[] =>
  [...bookOf(app.atlas).factions.values()]
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
