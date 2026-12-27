// The Danger panel (its layer is draw-danger.ts): how dangerous the ground is in the slider's year, and how likely each encounter is on
// every road circle. main.ts loads this file, and public/data/danger.json with it, when they are first opened. The rules are
// in src/danger/.
import { AUTHOR } from '../../atlas/credits.ts';
import { END, NOW, START, bookOf, groundName } from '../../atlas/factions.ts';
import { keyOf, type Item, type Key } from '../../atlas/model.ts';
import {
  banditsAt,
  banditsOn,
  factionsOn,
  setBandits,
  stepsOf,
  whoBrings,
  type SetLevel,
  type Type,
} from '../../danger/danger.ts';
import type { RoadEvent } from '../../danger/encounters.ts';
import type { Spot } from '../../danger/ground.ts';
import type { App } from './app.ts';
import { BAND, LEVEL, NONE, SUMS, allOdds, data, heat, isType, levelOf, levelsOf, share, type } from './draw-danger.ts';
import { esc } from './draw.ts';
import { field, option } from './panels.ts';

const tag = (basis: string, source: string) =>
  basis === 'proposed'
    ? `<em class="tag tag--proposed">Proposed</em>`
    : `<em class="tag${basis === 'ruled' ? ' tag--ruled' : ''}" title="${esc(source)}">${basis === 'ruled' ? 'Ruled' : 'Written'}</em>`;
const percent = (p: number): string => {
  const n = p * 100;
  return n === 0 ? '0%' : n < 0.1 ? 'under 0.1%' : `${n < 9.95 ? Number(n.toFixed(1)) : Math.round(n)}%`;
};
const circleOf = (ground: string | null): Spot | undefined =>
  ground?.startsWith('circles/') ? data.ground.spots[ground.slice(8)] : undefined;

// ---------------------------------------------------------------- the panel

const button = (what: string, value: string, words: string, id = '') =>
  `<button type="button" class="small" data-do="${what}" value="${esc(value)}"${id && ` id="${id}"`}>${words}</button>`;
const swatch = (colour: string) => `<i class="swatch" style="background:${colour}"></i>`;

export function dangerPanel(app: App, el: HTMLElement): void {
  if (app.view !== 'world') {
    el.innerHTML =
      '<section><h2>Danger</h2><p>The danger and the encounters are on the world map.</p><button type="button" data-do="world">Back to the world map</button></section>';
    return;
  }
  const { danger: d } = app,
    { encounters: e } = data,
    events = (kind: string) =>
      e.events
        .filter((x) => x.kind === kind)
        .map((x) => option(x.id, x.name, d.show))
        .join('');
  el.innerHTML =
    `<section><h2>Danger and encounters</h2>
      ${field(
        'Show on the map',
        `<select name="d-show" id="f-d-show"><optgroup label="How dangerous it is">${data.danger.types.map((t) => option(t.id, t.id === 'hash' ? 'Hash bands' : t.name, d.show)).join('')}</optgroup>
        <optgroup label="How likely on each road circle">${Object.entries(SUMS)
          .map(([id, words]) => option(id, words, d.show))
          .join(
            '',
          )}</optgroup>${e.kinds.map((k) => `<optgroup label="${esc(k.name)}">${events(k.id)}</optgroup>`).join('')}</select>`,
        true,
      )}
      ${isType(d.show) ? '' : field('Season', `<select name="d-season" id="f-d-season">${e.seasons.map((s) => option(s.id, s.name, d.season)).join('')}</select>`, true)}
      ${legend(app)}</section>` +
    (d.ground
      ? chosen(app, d.ground)
      : `<section><p>Press a road circle to see what happens there, or a zone or a city to see its levels${d.show === 'bandits' ? ' and change its bandit level' : ''}.</p></section>`) +
    `<section class="quiet"><p>The games take these rules from the Atlas: <a href="https://github.com/Deovandski/vraki-atlas/tree/main/danger">danger/ in its repository</a>. The levels of ${NOW} are the official map’s.</p></section>`;
}

/** What the colours mean, and whose word it is. */
function legend(app: App): string {
  const { show } = app.danger;
  if (isType(show)) {
    const t = type(show);
    return `<p>${t.levels.map((l, i) => `<span class="key">${swatch((show === 'hash' ? BAND : LEVEL)[i])}${show === 'hash' ? `${i + 1} ` : ''}${esc(l)}</span>`).join('')}</p>
      <p class="quiet">${esc(t.says)}${tag(t.basis, t.source)}${t.changes ? ` How each faction changes it is worked out from its history, and that part is proposed.` : ` The year slider doesn’t change it.`}</p>`;
  }
  const all = [...allOdds(app).values()].map((o) => share(o, show)),
    some = all.filter((p) => p > 0),
    most = Math.max(...all),
    event = data.encounters.events.find((x) => x.id === show);
  const chance = data.encounters.chances.find((c) => c.id === show);
  return `<p>${some.length ? `<span class="key">${swatch(heat(1, 1000))}less likely</span><span class="key">${swatch(heat(1, 1))}${percent(most)}, the most</span>` : ''}${some.length < all.length ? `<span class="key">${swatch(NONE)}never</span>` : ''}</p>
    ${event ? `<p class="quiet">${where(app, event)}${tag(event.basis, event.source)}</p>${event.source ? `<p class="quiet">${esc(event.source)}</p>` : ''}` : ''}
    ${chance ? `<p class="quiet">${esc(chance.says)}${tag(chance.basis, chance.source)}</p>` : ''}
    ${some.length ? '' : `<p>It can’t happen anywhere in ${app.history.year} A.G.</p>`}<p class="quiet">Each number is the percent chance on a circle, which is a day on the road.</p>`;
}
const tables = (app: App, ids: string[]) =>
  ids.map((id) => (app.world.zones ?? []).find((z) => z.id === id)?.table ?? id).join(', ');
function where(app: App, e: RoadEvent): string {
  const place = (id: string) => esc(app.atlas.get(keyOf('places', id))?.name ?? id),
    out: string[] = [];
  if (e.faction) out.push(`On the ground of ${esc(bookOf(app.atlas).factions.get(e.faction)?.name ?? e.faction)}`);
  if (e.lore) out.push(`Where the World Lore has ${esc(e.lore.join(' or '))}`);
  if (e.lands) out.push(`In ${esc(e.lands.map((l) => data.ground.lands[l] ?? l).join(', '))}`);
  if (e.near) out.push(`Near ${e.near.map(place).join(', ')}`);
  if (e.road) out.push(`Only between ${e.road.map(place).join(' and ')}`);
  if (e.tables) out.push(`On these encounter tables: ${esc(tables(app, e.tables))}`);
  if (e.bands) out.push(`Only in Hash bands ${e.bands.join(' and ')}`);
  return `${out.join('. ')}.`;
}

function chosen(app: App, ground: string): string {
  const spot = circleOf(ground),
    y = app.history.year;
  const levels = (of: (t: Type) => number) =>
    `<ul class="list levels">${data.danger.types
      .map((t) => {
        const n = of(t.id);
        return `<li>${swatch((t.id === 'hash' ? BAND : LEVEL)[n - 1])}<b>${esc(t.name)}</b><span>${t.id === 'hash' ? `band ${n}, ${t.levels[n - 1].toLowerCase()}` : esc(t.levels[n - 1])}</span></li>`;
      })
      .join('')}</ul>`;
  const close = `<div class="actions">${button('danger-close', '', 'Close')}</div>`;
  if (!spot)
    return `<section><h2>${esc(groundName(app.atlas, ground))} in ${y}</h2>${levels((t) => levelOf(app, ground, t))}${byYear(app, ground)}${close}</section>`;
  const { atlas, danger: d } = app,
    o = allOdds(app).get(ground.slice(8))!,
    book = bookOf(atlas),
    name = (id: string) => esc(atlas.get(keyOf('places', id))?.name ?? id);
  const who = [...factionsOn(atlas, data.ground, spot, y)].map(
    ([id, { reaches }]) => `${esc(book.factions.get(id)?.name ?? id)}${reaches ? ' (only reaches in)' : ''}`,
  );
  const row = (id: string, words: string, p: number) =>
    `<li><button type="button" data-do="danger-show" value="${esc(id)}" id="odds-${esc(id)}"${d.show === id ? ' aria-pressed="true"' : ''}><b>${esc(words)}</b></button><span class="odds">${percent(p)}</span></li>`;
  const events = Object.entries(o.events).sort((a, b) => b[1] - a[1]),
    eventName = new Map(data.encounters.events.map((e) => [e.id, e.name])),
    findName = new Map(data.encounters.finds.map((f) => [f.id, f.name]));
  return `<section><h2>Road circle ${esc(ground.slice(8))} in ${y}</h2>
      <p>${spot.roads.length ? `On the road ${spot.roads.map(([a, b]) => `${name(a)} to ${name(b)}`).join(', and ')}. ` : ''}In ${esc(groundName(atlas, spot.zone))}, on the encounter table ${esc(tables(app, [spot.table]))}.</p>
      ${levels((t) => levelsOf(app, spot, y)[t])}
      <p class="quiet">${who.length ? `Who is there: ${who.join(', ')}.` : 'No faction is there.'}</p></section>
    <section><h2>What happens there in ${esc(data.encounters.seasons.find((s) => s.id === d.season)!.name.toLowerCase())}</h2>
      <ul class="list">${Object.entries(SUMS)
        .map(([id, words]) => row(id, words, o[id as keyof typeof SUMS]))
        .join('')}</ul>
      ${o.finds.length ? `<p class="quiet">To find: ${esc(o.finds.map((f) => findName.get(f)).join(', '))}.</p>` : ''}
      <h3>The encounters <span class="count">${events.length}</span></h3><p class="quiet">Press one to see it on every road.</p>
      <ul class="list">${events.map(([id, p]) => row(id, eventName.get(id)!, p)).join('')}</ul>${close}</section>`;
}
/** A zone's or a city's bandit level through the years, and the way to set it by hand. */
function byYear(app: App, id: string): string {
  const {
      atlas,
      history: { year: y },
    } = app,
    book = bookOf(atlas),
    levels = type('bandits').levels,
    set = (atlas.get(keyOf('bandits', id)) as SetLevel | undefined)?.years ?? [];
  const steps = stepsOf((at) => banditsAt(atlas, data.danger, data.ground, id, at), START, END),
    now = steps.findLast(([from]) => from <= y)!,
    mine = set.find(([from]) => from === y);
  const names = (at: number) =>
    whoBrings(atlas, data.danger, data.ground, id, at)
      .map((f) => esc(book.factions.get(f)?.name ?? f))
      .join(', ');
  const why = names(y),
    byHand = set.findLast(([from]) => from <= y)?.[1];
  return `<h3>Bandits through the years</h3>
    <ul class="list">${steps.map((s, i) => `<li><button type="button" data-do="danger-year" value="${s[0]}" id="step-${s[0]}"${s === now ? ' aria-pressed="true"' : ''}><b>${i ? `From ${s[0]}` : `Until ${steps[1]?.[0] ?? END}`}</b></button><span class="odds">${swatch(LEVEL[s[1] - 1])}${levels[s[1] - 1]}</span></li>`).join('')}</ul>
    <p class="quiet">${byHand ? `${AUTHOR} set this level by hand.` : why ? `In ${y}, danger comes with ${why}.` : `In ${y}, no faction brings danger here.`}</p>
    ${field(`Set the level from ${y} on`, `<select name="d-level" id="f-d-level">${option('', mine ? 'Take this year out' : 'Choose a level', '')}${levels.map((l, i) => option(String(i + 1), l, mine?.[1])).join('')}${option('0', 'As worked out again', mine?.[1])}</select>`, true)}
    ${set.length ? `<p class="quiet">Set by hand:</p><ul class="list">${set.map(([from, l]) => `<li><b>${l ? levels[l - 1] : 'As worked out'} from ${from}</b>${button('danger-unset', String(from), 'Remove', `unset-${from}`)}</li>`).join('')}</ul>` : ''}`;
}

// ---------------------------------------------------------------- what is pressed

export function pickSpot(app: App, ground: string | null): void {
  app.danger.ground = ground;
  const spot = circleOf(ground);
  if (spot && !isType(app.danger.show))
    app.say(
      `Road circle ${ground!.slice(8)}: ${percent(share(allOdds(app).get(ground!.slice(8))!, app.danger.show))}.`,
    );
  else if (ground) app.say(spot ? `Road circle ${ground.slice(8)}.` : `${groundName(app.atlas, ground)}.`);
  app.redraw();
}
const today = (): string => {
  const d = new Date(),
    two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};
function setLevel(app: App, year: number, level: number | null): void {
  const id = app.danger.ground;
  if (!id || circleOf(id)) return;
  const edits: Record<Key, Item | null> = setBandits(
    app.atlas,
    id,
    year,
    level,
    `${AUTHOR}, in Vraki Atlas, ${today()}`,
  );
  if (Object.keys(edits).length) app.atlas.commit(`Bandits in ${groundName(app.atlas, id)}`, edits);
  else app.redraw();
}
export function editDanger(app: App, input: HTMLInputElement): void {
  const { name, value } = input;
  if (name === 'd-show') app.danger.show = value;
  else if (name === 'd-season') app.danger.season = value;
  else if (name === 'd-level') return setLevel(app, app.history.year, value === '' ? null : Number(value));
  app.redraw();
}
export function dangerActions(app: App, setYear: (y: number) => void): Record<string, (value: string) => void> {
  return {
    'danger-show': (id) => {
      app.danger.show = id;
      app.redraw();
    },
    'danger-close': () => pickSpot(app, null),
    'danger-year': (y) => setYear(Number(y)),
    'danger-unset': (y) => setLevel(app, Number(y), null),
  };
}
/** Where a circle, a zone or a city is, to bring it into view. */
export const spotKey = (ground: string): Key =>
  ground.startsWith('circles/')
    ? ground
    : ground.startsWith('place:')
      ? keyOf('places', ground.slice(6))
      : keyOf('zones', ground);
