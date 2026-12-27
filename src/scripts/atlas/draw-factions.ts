// The factions on the map in one year, as SVG: every zone and city filled with who holds it.
import { holders, bookOf, type Holder } from '../../atlas/factions.ts';
import { keyOf, type Atlas, type Point } from '../../atlas/model.ts';
import type { App, World } from './app.ts';
import { esc, ringsPath } from './draw.ts';

/** How far a city's ground reaches: the round area it has for the danger levels. */
export const cityRadius = (world: World, id: string): number => world.danger?.places?.[id]?.r ?? 80;

/** Every ground, zones first and cities on top, with its shape. A village is one where a faction's ground is only that. */
export function grounds(atlas: Atlas, world: World): { id: string; shape: string }[] {
  return [
    ...atlas
      .all('zones')
      .map(([, z]) => ({ id: String(z.id), shape: `<path d="${ringsPath(z.shapes as Point[][])}"` })),
    ...atlas
      .all('places')
      .filter(([, p]) => p.kind === 'city' || world.danger?.places?.[String(p.id)])
      .map(([, p]) => ({
        id: `place:${p.id}`,
        shape: `<circle cx="${p.x}" cy="${p.y}" r="${cityRadius(world, String(p.id))}"`,
      })),
  ];
}
/** Shared ground gets a stripe for each faction, as wide as it is strong. */
function stripes(id: string, on: Holder[]): string {
  const size = on.length * 34,
    sum = on.reduce((s, h) => s + h.level, 0);
  let x = 0;
  const bars = on.map((h) => {
    const w = (h.level / sum) * size,
      bar = `<rect x="${x}" width="${w + 0.5}" height="${size}" fill="${esc(h.faction.color)}"/>`;
    x += w;
    return bar;
  });
  return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${size}" height="${size}" patternTransform="rotate(45)">${bars.join('')}</pattern>`;
}
export function factions(app: App): string {
  const { atlas, world, history: h } = app,
    book = bookOf(atlas);
  let defs = '';
  const out = grounds(atlas, world).map(({ id, shape }, n) => {
    const all = holders(book, id, h.year, h.show, h.faction),
      on = all.filter((o) => !o.hold.once),
      sure = on.some((o) => o.basis !== 'proposed'),
      chosen = h.ground === id ? ' is-chosen' : '';
    if (on.length > 1) defs += stripes(`shared-${n}`, on);
    const held = on.length
      ? ` class="ground is-held${sure ? ' is-sure' : ''}${chosen}" fill="${on.length > 1 ? `url(#shared-${n})` : esc(on[0].faction.color)}" fill-opacity="${(0.34 + 0.17 * on[0].level).toFixed(2)}"`
      : ` class="ground${chosen}"`;
    // What a faction held once is hatched in its colour, over whoever is there now.
    const once = all
      .filter((o) => o.hold.once)
      .map((o, i) => {
        defs += `<pattern id="once-${n}-${i}" patternUnits="userSpaceOnUse" width="22" height="22" patternTransform="rotate(-45)"><rect width="7" height="22" fill="${esc(o.faction.color)}"/></pattern>`;
        return `${shape} class="ground ground--once" fill="url(#once-${n}-${i})"/>`;
      });
    return `${shape}${held} data-ground="${esc(id)}"/>${once.join('')}`;
  });
  return `<defs>${defs}</defs>${out.join('')}`;
}
/** A flag on every place that is a faction's base in the year. */
export function flags(app: App): string {
  const { atlas, history: h } = app,
    book = bookOf(atlas);
  return book.bases
    .map((b) => {
      const place = atlas.get(keyOf('places', b.place)),
        f = book.factions.get(b.faction)!;
      if (
        !place ||
        (h.faction && h.faction !== f.id) ||
        f.ruling === 'rejected' ||
        (h.show === 'old' && f.new) ||
        (h.show === 'settled' && b.basis === 'proposed')
      )
        return '';
      if ((b.from ?? -Infinity) > h.year || (b.to ?? Infinity) < h.year) return '';
      return `<g transform="translate(${place.x} ${place.y})"><g class="fix"><path class="flag" d="M0 0V-30L20-23 0-15" fill="${esc(f.color)}"/><title>${esc(`${place.name}, ${f.name}`)}</title></g></g>`;
    })
    .join('');
}
