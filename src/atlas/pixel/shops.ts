// The shops of a town (shops/shops.json): one small shopfront, with an awning in the colours of the trade and a board
// beside it that says what is sold there. The same trade looks the same in every town, so a player knows it at once. The
// colours and the boards are in the list too, for a game that builds its own.
import list from '../../../shops/shops.json' with { type: 'json' };
import type { Shops, ShopType } from '../../shops/shops.ts';
import type { Draw } from './sprites.ts';
import { hall } from './sprites.ts';

type Front = NonNullable<ShopType['front']>;
const K = '3f2832'; // the outline of everything
export const FRONTS: Record<string, Front> = Object.fromEntries((list as unknown as Shops).types.flatMap((t) => (t.front ? [[t.id, t.front]] : [])));

/** Its size, for whoever has to find it a spot (tools/shops.ts). */
export const SHOP = { tall: 18, wide: 22 };
export const shopfront = ({ awning, board, ink, sign, chimney }: Front): Draw => (c, x, y, o) => {
  const l = x - 10, r = x + 2;
  hall(c, x - 4, y, { ...o, w: 13, floors: 1, sign: undefined, flag: undefined });
  if (chimney) { c.box(r - 3, y - 16, r - 1, y - 11, '5a6988'); c.row(r - 3, r - 1, y - 16, K); for (const [i, j] of [[0, 18], [1, 19], [1, 21], [2, 22]]) c.dot(r - 2 + i, y - j, 'c0cbdc'); }
  for (let i = l - 1; i <= r + 1; i++) { const colour = awning[((i - l + 1) >> 1) % 2]; c.col(i, y - 6, y - 5, colour); if (((i - l + 1) >> 1) % 2) c.dot(i, y - 4, colour); }
  // The board hangs from a post beside the door.
  c.col(x + 5, y - 11, y, K); c.box(x + 5, y - 11, x + 11, y - 5, K); c.box(x + 6, y - 10, x + 10, y - 6, board);
  sign.forEach((row, j) => [...row].forEach((k, i) => { if (k !== '.') c.dot(x + 6 + i, y - 10 + j, ink[k]); }));
};
