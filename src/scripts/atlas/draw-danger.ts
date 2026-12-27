// The danger and the encounters on the map, as SVG: the ground and the road circles in their colours. The numbers behind
// them are here too, for the panel (danger.ts). The rules are in src/danger/.
import { keyOf } from '../../atlas/model.ts';
import { banditsAt, banditsOn, factionsOn, type DangerFile, type Type } from '../../danger/danger.ts';
import { oddsOn, type Encounters, type Odds } from '../../danger/encounters.ts';
import type { Ground, Spot } from '../../danger/ground.ts';
import type { App } from './app.ts';
import { grounds } from './draw-factions.ts';
import { esc } from './draw.ts';

export interface Data {
  danger: DangerFile;
  encounters: Encounters;
  ground: Ground;
}
/** What was loaded: danger.json here, and the little that the levels need on another website. */
export let data: Data;
export const loadDanger = (loaded: Data): void => {
  data = loaded;
};

export const LEVEL = ['#f2d15c', '#ef8a2b', '#c22a1f'],
  BAND = ['#b5121b', '#e2571c', '#f0a13a', '#f3d58a', '#f7f0d8'],
  NONE = '#5b666b';
export const SUMS = {
  any: 'Anything at all',
  encounter: 'An encounter',
  sign: 'A sign of one',
  legend: 'Word of a legend',
  find: 'A find by the road',
} as const;
export const isType = (show: string): show is Type => data.danger.types.some((t) => t.id === show);
export const type = (id: Type) => data.danger.types.find((t) => t.id === id)!;
const short = (p: number): string => {
  const n = p * 100;
  return n < 9.95 ? n.toFixed(1).replace(/^0\./, '.') : String(Math.round(n));
};

// ---------------------------------------------------------------- the numbers

export const levelsOf = (app: App, s: Spot, y: number): Record<Type, number> => ({
  bandits: banditsOn(app.atlas, data.danger, data.ground, s, y),
  nature: s.nature,
  hash: s.hash,
});
const oddsFor = (app: App, s: Spot, y: number, season: string): Odds =>
  oddsOn(data.encounters, data.ground.lives, season, {
    ...s,
    levels: levelsOf(app, s, y),
    factions: factionsOn(app.atlas, data.ground, s, y),
  });
/** Every circle's odds, kept until the year, the season or the map changes. */
let kept: { for: string; odds: Map<string, Odds> } | undefined;
export function allOdds(app: App): Map<string, Odds> {
  const { atlas, history, danger } = app,
    now = `${atlas.revision}|${history.year}|${danger.season}`;
  if (kept?.for !== now)
    kept = {
      for: now,
      odds: new Map(
        Object.entries(data.ground.spots).map(([id, s]) => [id, oddsFor(app, s, history.year, danger.season)]),
      ),
    };
  return kept.odds;
}
export const share = (o: Odds, show: string): number =>
  show in SUMS ? o[show as keyof typeof SUMS] : (o.events[show] ?? 0);
export const levelOf = (app: App, id: string, t: Type): number => {
  if (t === 'bandits') return banditsAt(app.atlas, data.danger, data.ground, id, app.history.year);
  return id.startsWith('place:') ? data.ground.towns[id.slice(6)]?.[t] : Number(app.atlas.get(keyOf('zones', id))?.[t]);
};

// ---------------------------------------------------------------- the map

/** From yellow to red, by how near a chance is to the highest one on the map. */
export function heat(p: number, most: number): string {
  if (!p || !most) return NONE;
  const stops = [
      [242, 209, 92],
      [239, 138, 43],
      [194, 42, 31],
    ],
    at = Math.min(1, p / most) * 2,
    i = Math.min(1, Math.floor(at));
  return `rgb(${stops[i].map((c, n) => Math.round(c + (stops[i + 1][n] - c) * (at - i))).join(' ')})`;
}
export function perils(app: App): string {
  const {
      atlas,
      world,
      danger: { show, ground: open },
    } = app,
    level = isType(show),
    chosen = (id: string) => (open === id ? ' is-chosen' : '');
  const paint = (n: number) => (show === 'hash' ? BAND : LEVEL)[n - 1] ?? NONE;
  const land = grounds(atlas, world)
    .filter(({ id }) => !id.startsWith('place:') || data.ground.towns[id.slice(6)])
    .map(
      ({ id, shape }) =>
        `${shape} class="ground${level ? ' is-held is-sure' : ''}${chosen(id)}" data-ground="${esc(id)}"${level ? ` fill="${paint(levelOf(app, id, show as Type))}" fill-opacity="${id.startsWith('place:') ? 0.8 : 0.55}"` : ''}/>`,
    );
  const odds = level ? null : allOdds(app),
    most = odds ? Math.max(...[...odds.values()].map((o) => share(o, show))) : 0;
  const dots = atlas
    .all('circles')
    .filter(([, c]) => data.ground.spots[c.id])
    .map(([key, c]) => {
      const s = data.ground.spots[c.id],
        p = odds ? share(odds.get(String(c.id))!, show) : 0;
      const fill = odds ? heat(p, most) : paint(levelsOf(app, s, app.history.year)[show as Type]);
      return `<g class="peril${chosen(key)}${odds ? ' has-odds' : ''}" data-ground="${esc(key)}" transform="translate(${c.x} ${c.y})"><g class="fix"><circle class="hit" r="15"/><circle r="${odds ? 11 : 6}" fill="${fill}"/>${odds && p ? `<text text-anchor="middle" y="3.5">${short(p)}</text>` : ''}</g></g>`;
    });
  return land.join('') + dots.join('');
}
