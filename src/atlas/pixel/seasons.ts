// What a season does to a city view. The layout, the streets, the houses and every spot stay where they are: only colours
// change, a tree turns, loses its leaves and grows them back, and snow lies on whatever has a top (Canvas.stand).
// The summer picture is the official one, and nothing here touches it. The looks follow Deovandski's rulings for the world map
// (.claude/rules/seasons.md), so that a town fits the land around it.
import { type Canvas, type Dye, type Time, hex } from './canvas.ts';
import type { Ground } from './scenery.ts';
import type { Tree } from './sprites.ts';

const mix = (a: string, b: string, k: number): string => [16, 8, 0].map((n) => Math.round(((hex(a) >> n) & 255) * (1 - k) + ((hex(b) >> n) & 255) * k).toString(16).padStart(2, '0')).join('');
type Four = readonly [spring: string, fall: string, winter: string, snow: string];
/** A dye that pulls every colour towards one other colour in each season, this far, or leaves it alone. */
const towards = (...to: ([string, number] | null)[]): Dye => (c) => [c, ...to.map((t) => (t ? mix(c, ...t) : c))];
/** A dye with the colours it knows, and another one for the rest. */
const known = (rows: Record<string, Four>, rest: Dye): Dye => (c) => (rows[c] ? [c, ...rows[c]] : rest(c));
/** What no season changes. */
export const same: Dye = (c) => [c, c, c, c, c];

const SNOW = 'e8eef5';
/** Grass, lawns, hedges and reeds. */
export const PLANTS: Dye = towards(['9a9a58', 0.3], ['b0923e', 0.55], ['8c8a66', 0.66], [SNOW, 0.86]);
/** Rock keeps its colour all year, as the cliffs of the world map do. Snow stays where it is flat: on what is lit. */
export const STONE: Dye = (c) => { const v = hex(c), lit = ((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.6 + (v & 255) * 0.1; return [c, c, c, c, mix(c, 'eef3f9', lit > 145 ? 0.85 : lit > 108 ? 0.45 : 0.2)]; };
/** A town's ground, with paths trodden through the snow, and its streets and planks, which are swept. */
export const FLOOR: Dye = towards(null, null, ['8c8478', 0.12], [SNOW, 0.66]);
export const STREET: Dye = towards(null, null, ['8c8478', 0.1], ['dfe6ee', 0.36]);
/** The desert has no leaves to lose. It pales in winter, and snow is only a veil. */
export const DUNES: Dye = towards(['efe0b8', 0.12], ['cf9f5c', 0.16], ['d2c6a4', 0.42], ['f3eee4', 0.6]);

const forest: Record<string, Four> = {
  '3e8948': ['5d8745', '7f7c3c', '6c7356', 'd3dde6'], '4c9a45': ['6c9348', 'a87034', '78785a', 'e6edf4'], '357a40': ['55793f', '6f7238', '606850', 'c2cedb'], '63c74d': ['94b858', 'd08c3c', '949070', 'ffffff'],
};
const redwood: Record<string, Four> = {
  '6f9a45': ['7b9148', '8a7440', '7c7a5c', 'd6dfe8'], '7ba84c': ['8a9c4e', '9a6a3c', '888264', 'e6edf4'], '7a1f3d': ['7a3446', '6e1a2c', '6e4a50', 'c4cfdc'], 'd94fc0': ['cc68ac', 'c23c50', '9a7480', 'ffffff'],
};
const grass: Record<string, Four> = {
  '5a9c48': ['74964c', '9c9048', '88876a', 'dbe3eb'], '68aa50': ['84a454', 'ae9e50', '949274', 'eaf0f6'], '4c8c40': ['688a46', '8a8240', '7c7c60', 'c9d4df'], '8fd05a': ['acc468', 'ccb45c', 'aeaa8a', 'ffffff'],
};
const savanna: Record<string, Four> = {
  b0b45c: ['b2b060', 'b89f54', 'a69e74', 'dde3e6'], bdc068: ['beba6a', 'c6ac60', 'b2aa82', 'ebf0f2'], a0a450: ['a4a256', 'a89048', '989068', 'cdd5da'], d6d680: ['d2ce84', 'dac078', 'c6be98', 'ffffff'],
};
const SNOWFIELD: Dye = towards(null, null, null, [SNOW, 0.84]);
/** The ground of every letter of scenery.ts. */
export const LAND: Partial<Record<Ground, Dye>> = {
  f: known(forest, SNOWFIELD), t: known(redwood, SNOWFIELD), g: known(grass, SNOWFIELD), s: known(savanna, SNOWFIELD), d: known({ '8fbf5a': ['9cb860', 'aca050', 'a89c70', 'd8d8c8'], '63a04d': ['78a050', '94883f', '8c845c', 'c4c8b8'] }, DUNES),
  m: SNOWFIELD, k: SNOWFIELD, c: SNOWFIELD, e: SNOWFIELD, h: towards(['a09a66', 0.15], ['a08850', 0.3], ['928a74', 0.45], [SNOW, 0.7]), a: same, i: same,
};
/** Fields: earth with rows coming up in spring, stubble by the end of fall, bare in winter. By the colours of nature.ts and view.ts. */
export const CROPS: Dye = known({
  '63c74d': ['8f7450', 'b0984c', '8a7656', 'e2e9f0'], '3e8948': ['7ea04e', '8f7c3c', '766448', 'b4aa98'], 'e8c84a': ['94784f', 'cdb068', '8f7a58', 'e2e9f0'], 'fee761': ['94784f', 'cdb068', '8f7a58', 'e2e9f0'], 'd99f3e': ['8aa850', 'a68850', '7a684a', 'b8ae9a'],
  'b86f50': ['8a6248', '9c6a48', '80644c', 'dde4ec'], '8f5f45': ['7c9448', '80583e', '6c5440', 'aca090'], '8fd05a': ['907850', 'c0a454', '8c7a58', 'e2e9f0'], '4c9a45': ['86a850', '9a843e', '786849', 'b4aa98'], 'c8b45a': ['927a52', 'b89c58', '8e7c5c', 'e2e9f0'], 'a08a40': ['84a04e', '8c7440', '74664a', 'b4aa98'],
  // Domar Carbey is pink when it's ripe.
  'e58ac0': ['8aa45a', 'd694a8', '927a62', 'e2e9f0'], '9a3f78': ['5f7a40', '96566a', '64503f', 'a8a094'], 'c2609c': ['718c4a', 'b4728a', '776250', 'bcb6ac'], 'ffd6ec': ['c4d890', 'f2ccd0', 'a89478', 'ffffff'], 'f6a8d2': ['a4c070', 'e4acb8', '9c866c', 'f2f6fa'], 'd274ae': ['7c9850', 'c48298', '846e5a', 'ccd2d8'], 'f6dc9a': ['b8cc80', 'ecd49a', 'a8946c', 'f2f6fa'],
}, towards(null, null, null, [SNOW, 0.5]));

const REDTREE: Record<string, Four> = {
  '7a1f3d': ['7a2f46', '5a1420', '5c3a44', '5c3a44'], 'a33c56': ['a34a5e', '8a1c34', '7a5058', '7a5058'], 'e43b84': ['d8588a', 'c83a50', '9a6c74', '9a6c74'], 'b0288a': ['a8407e', '7a1828', '6a4854', '6a4854'], 'd94fc0': ['c868a8', 'a82a3e', '886070', '886070'], 'ff8fe0': ['ee9ccc', 'e05a5c', 'a88490', 'a88490'],
  'e85fd0': ['d878b4', 'c03448', '92687a', '92687a'], 'ffb0f0': ['f0b8d8', 'e8706a', 'b49aa4', 'b49aa4'], '8c1f4a': ['86304e', '641524', '5c3a44', '5c3a44'], 'd13aa0': ['c0548e', 'a02638', '825a68', '825a68'], 'ff8ade': ['ee98ca', 'dc5458', 'a48490', 'a48490'],
};
const LEAVES: Record<string, Four> = { '265c42': ['4a6e40', '8a4a24', '5a5644', '5a5644'], '3e8948': ['668f48', 'c0702c', '6e6850', '6e6850'], '63c74d': ['9cc05c', 'eca040', '8a8468', '8a8468'] };
const HIFUNA: Record<string, Four> = { '7d6410': ['7d6618', '74501a', '665836', '665836'], c8c060: ['c2bc62', 'c09a48', '9a9268', '9a9268'], cc8a1c: ['c88c26', 'b8641c', '8c7448', '8c7448'], e6de8a: ['e0d88a', 'dcb868', 'b8b08a', 'b8b08a'] };
const LAWN = new Set(['58a84c', '6fbf5a', '63c74d', '4c9a45', '3e8948', '5a9c48', '68aa50', '4c8c40', '5a9a45', '64a54d', '4f8c3d', '3f7a35', '4c8a3f', '2f7a45', '265c42']), BLOOMS = new Set(['f6757a', 'fee761', 'f77622', 'ff8ade', 'e2645a', 'e9b0d0', 'f3d25a']);
/** A castle's own ground: its lawn and its flower beds. Its walls stay as they are. */
const LAWNS: Dye = (c) => (LAWN.has(c) ? [...PLANTS(c).slice(0, 4), mix(c, SNOW, 0.94)] : BLOOMS.has(c) ? [c, mix(c, '6a9a45', 0.45), mix(c, 'a8762e', 0.55), '7c7a54', 'dbe5ef'] : same(c));
/** The flowers of the Sweet Stings. */
export const FLOWER: Dye = towards(['7fa850', 0.3], ['a87a3a', 0.5], ['7c7058', 0.75], ['b4b4b0', 0.7]);
/** The drawings of sprites.ts and landmarks.ts that have something green on them. */
export const DRAWINGS: Record<string, Dye> = { 'sanbi-castle': LAWNS, 'tolerideme-castle': LAWNS, 'smart-ladies': LAWNS, farm: CROPS, tree: known(LEAVES, same), moody: known(REDTREE, same), 'cruro-hut': known(REDTREE, same), 'hifuna-tree': known(HIFUNA, same) };
/** The grounds of Sanbi Castle, from close by (castle.ts): lawns, paths, and roofs that hold the snow. */
const PATHS = new Set(['d9bd8b', 'e2c898', 'c9ab78', 'c4a672', 'd2c3a0', 'c4b48f']), ROOFS = new Set(['4a8096', '3f7388', '356377', '6b9db0', '2f5d72', '5b93a8', 'd2ccbc', 'b9b3a4']);
export const GROUNDS: Dye = (c) => (PATHS.has(c) ? STREET(c) : ROOFS.has(c) ? [c, c, c, c, mix(c, 'f2f6fb', 0.82)] : LAWNS(c));

/** A place that never gets cold (Endlessfog, Endlessboil): a little of every season, and no snow. */
export const mild = ([summer, spring, fall, winter]: readonly string[]): readonly string[] => { const w = mix(summer, winter, 0.35); return [summer, mix(summer, spring, 0.5), mix(summer, fall, 0.5), w, w]; };

const TURNED: [string, string, string][] = [['8f3a1e', 'c8582a', 'f0963c'], ['9a5a1c', 'd9862e', 'f6c050'], ['8a6a1e', 'c8a032', 'f0d860'], ['7a2a22', 'a83c2c', 'e0683c']];
const COLD: Time[] = ['winter', 'snow'];
/** How a tree looks over the year: which times, as which tree. Pines keep their needles, and the redtrees their leaves. */
export function turns(c: Canvas, x: number, y: number, kind: Tree): [readonly Time[], Tree][] | null {
  const [dark, mid, light, shape] = kind;
  if (c.layers.length < 2) return null;
  if (shape === 'palm') return [[['summer', 'spring'], kind], [['fall'], [dark, mix(mid, 'a08a40', 0.3), mix(light, 'c0a850', 0.35), shape]], [COLD, [mix(dark, '6a6444', 0.4), mix(mid, '948a58', 0.55), mix(light, 'b0a470', 0.6), shape]]];
  if (shape !== 'round' && shape !== 'bush') return null;
  const n = ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0) % 100, by = (table: Record<string, Four>, i: number): Tree => [table[dark][i], table[mid]?.[i] ?? mid, table[light][i], shape];
  if (REDTREE[dark]) return [[['summer'], kind], [['spring'], by(REDTREE, 0)], [['fall'], by(REDTREE, 1)], [COLD, by(REDTREE, 2)]];
  if (dark === '7d6410') { const all = (k: string, a: number): Tree => [mix(dark, k, a), mix(mid, k, a), mix(light, k, a), shape]; return [[['summer', 'spring'], kind], [['fall'], all('a8641c', 0.4)], [COLD, all('7c745c', 0.6)]]; }
  const orange: Tree = [...TURNED[n % TURNED.length], shape];
  // Where it never gets cold a tree here and there turns, and few lose their leaves.
  if (c.mild) return n < 24 ? [[['summer', 'spring'], kind], [['fall'], orange], [COLD, n < 9 ? [dark, mid, light, 'winter'] : kind]] : null;
  if (shape === 'bush' || c.dry(x, y)) return [[['summer', 'spring'], kind], [['fall'], [mix(dark, '8a5a24', 0.5), mix(mid, 'c08a3c', 0.6), mix(light, 'dcb45c', 0.6), shape]], [COLD, [mix(dark, '6a5a40', 0.6), mix(mid, '94845c', 0.7), mix(light, 'b4a67c', 0.7), shape]]];
  return [[['summer'], kind], [['spring'], [dark, mid, light, 'spring']], [['fall'], n > 90 ? [orange[1], orange[1], orange[2], 'winter'] : orange], [COLD, [dark, mid, light, 'winter']]];
}
