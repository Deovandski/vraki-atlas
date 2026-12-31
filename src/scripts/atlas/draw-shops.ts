// The shops and markets on the world map, as SVG. From far away a town has one sign with how many shops it has, and up
// close every shop of a city has its own, the same as over its door in the town's picture. A village keeps the one sign.
// Which shop is where is in src/atlas/shops.ts. It loads when the layer is first shown.
import times from '../../../shops/hours.json' with { type: 'json' };
import list from '../../../shops/shops.json' with { type: 'json' };
import { nameOfLayout } from '../../atlas/actions.ts';
import type { Point } from '../../atlas/model.ts';
import { shopTowns, type ShopTown } from '../../atlas/shops.ts';
import { openWords, type Hours } from '../../shops/hours.ts';
import type { ShopType, Shops } from '../../shops/shops.ts';
import type { App } from './app.ts';
import { esc } from './draw.ts';

export const SHOPS = list as unknown as Shops;
const HOURS = times as unknown as Hours;
const typeOf = (id: string | undefined): ShopType | undefined => SHOPS.types.find((t) => t.id === id);

/** The five by five picture of a type's board, or a stall with stripes for a market. */
const board = (bg: string, ink: Record<string, string>, sign: string[]): string =>
  `<rect class="shop__board" x="-8" y="-8" width="16" height="16" rx="2" fill="#${bg}"/>` +
  Object.entries(ink)
    .map(
      ([letter, colour]) =>
        `<path fill="#${colour}" stroke="none" d="${sign.flatMap((row, y) => [...row].map((l, x) => (l === letter ? `M${x * 2.4 - 6} ${y * 2.4 - 6}h2.4v2.4h-2.4Z` : ''))).join('')}"/>`,
    )
    .join('');
const STALL = board('fff3cf', { r: 'c22a1f', b: '6b4a2c' }, ['rrrrr', 'r.r.r', 'b...b', 'bbbbb', 'b...b']);
const signOf = ({ front }: ShopType): string => (front ? board(front.board, front.ink, front.sign) : STALL);

const at = ([x, y]: Point): string => `transform="translate(${x} ${y})"`;
/** A sign that goes into the town when it is pressed, as every door on the map does. A town's own is `up`, over its dot. */
const pin = (town: ShopTown, spot: Point, cls: string, sign: string, words: string, title: string, up = 0): string =>
  `<g class="pin shop ${cls}" data-door="${esc(town.id)}" ${at(spot)}><g class="fix"><g transform="translate(0 ${-up})"><circle class="hit" r="13"/>${sign}<text x="11" y="4">${esc(words)}</text></g></g><title>${esc(title)}: press to go in</title></g>`;

const townsOf = (app: App): ShopTown[] => shopTowns(app.atlas, SHOPS, app.details.pixel ?? {}, app.region.shop);

export function shops(app: App): string {
  const chosen = typeOf(app.region.shop);
  return townsOf(app)
    .map((town) => {
      const name = nameOfLayout(app.atlas, town.id),
        types = [...new Set(town.shops.flatMap((s) => s.types))],
        single = town.shops.filter((s) => s.at),
        all = types.map((t) => t.name).join(', ');
      const far = pin(
        town,
        town.at,
        `shop--town${single.length ? ' shop--far' : ''}`,
        signOf(chosen ?? types[0]),
        chosen ? '' : String(types.length),
        `${name}: ${all}`,
        18,
      );
      return (
        far +
        single
          .map((s) =>
            pin(
              town,
              s.at!,
              'shop--one',
              signOf(chosen ?? s.types[0]),
              s.name ?? (chosen ?? s.types[0]).name,
              `${s.types.map((t) => t.name).join(', ')} in ${name}`,
            ),
          )
          .join('')
      );
    })
    .join('');
}

/** What the panel offers under the layer: one type or all of them, and what it says about that. */
export function choices(app: App): string {
  const option = (id: string, words: string) =>
    `<option value="${id}"${(app.region.shop ?? '') === id ? ' selected' : ''}>${esc(words)}</option>`;
  return (
    option('', 'Every type') +
    [...SHOPS.types]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((t) => option(t.id, t.name))
      .join('')
  );
}
export function about(app: App): string {
  const type = typeOf(app.region.shop),
    n = townsOf(app).length,
    towns = `${n} ${n === 1 ? 'town' : 'towns'}`;
  return type
    ? `${esc(type.sells)} In ${towns}. ${esc(openWords(HOURS, type.id))}${type.basis === 'proposed' ? ' This type is a proposal.' : ''}`
    : `In ${towns}. The number is how many types a town has. Come closer to a city to see each shop. Where they stand is a proposal.`;
}
