// The Backers panel: who can stand behind the player in The Lenders of Vraki, to read through and change. main.ts loads
// this file when the panel is first opened. What a change does is in src/atlas/backers.ts.
import * as bk from '../../atlas/backers.ts';
import { RULINGS, bookOf } from '../../atlas/factions.ts';
import { keyOf } from '../../atlas/model.ts';
import type { App } from './app.ts';
import { esc } from './draw.ts';
import { field, option, text } from './panels.ts';
import { AUTHOR } from '../../atlas/credits.ts';

const tag = (words: string, kind = '') => `<em class="tag${kind && ` tag--${kind}`}">${esc(words)}</em>`;
const lane = (b: bk.Backer) =>
  tag(`${bk.LANES[b.lane] ?? b.lane}${b.lane_later ? `, ${b.lane_later}` : ''}`, `lane-${esc(b.lane)}`);
const ruling = (b: bk.Backer) => (b.ruling === 'approved' ? '' : tag(RULINGS[b.ruling] ?? b.ruling, 'proposed'));
const area = (name: string, value: unknown, rows: number) =>
  `<textarea name="${name}" id="f-${name}" rows="${rows}">${esc(value)}</textarea>`;
const options = (all: Record<string, string>, chosen: string) =>
  Object.entries(all)
    .map(([k, w]) => option(k, w, chosen))
    .join('');
const perk = (name: string | undefined, words: string | undefined) =>
  `${name ? `<b>${esc(name)}:</b> ` : ''}${esc(words)}`;

export function backersPanel(app: App, el: HTMLElement): void {
  const all = bk.backersOf(app.atlas),
    open = all.find((b) => b.id === app.game.backer);
  if (!open) app.game.backer = null;
  if (!all.length)
    el.innerHTML =
      '<section><h2>Backers</h2><p>The game’s backers are not in its repository yet. They show up here once they are.</p></section>';
  else el.innerHTML = open ? one(app, open, bk.inLane(all, app.game.lane)) : list(app, all);
}

function list(app: App, all: bk.Backer[]): string {
  const shown = bk.inLane(all, app.game.lane);
  return (
    `<section><h2>Backers <span class="count">${shown.length}</span></h2>
      <p>Who can stand behind the player in <b>The Lenders of Vraki</b>. This is game design. Nothing here changes the lore. “You” in a bonus or a catch is the player.</p>
      ${field('Show', `<select name="b-show" id="f-b-show">${option('', 'Every lane', app.game.lane)}${options(bk.LANES, app.game.lane)}</select>`)}</section>` +
    Object.entries(bk.GROUPS)
      .map(([group, words]) => {
        const mine = shown.filter((b) => b.group === group);
        return mine.length
          ? `<section><h2>${words} <span class="count">${mine.length}</span></h2><ul class="list backers">${mine.map(row).join('')}</ul></section>`
          : '';
      })
      .join('') +
    '<section><h2>Add a backer</h2><form data-form="backer"><div class="row"><input name="new-backer" id="new-backer" aria-label="Name of the new backer" placeholder="Name" autocomplete="off"><button type="submit" class="main">Add</button></div></form></section>'
  );
}
const row = (
  b: bk.Backer,
) => `<li><button type="button" data-do="backer" value="${esc(b.id)}" id="backer-${esc(b.id)}" class="${b.ruling === 'rejected' ? 'is-away' : ''}">
  <span class="name"><b>${esc(b.name)}</b>${lane(b)}${ruling(b)}</span>${b.years ? `<span>${esc(b.years)}</span>` : ''}
  <span class="perk perk--bonus">${perk(b.bonus_name, b.bonus) || 'No bonus'}</span>${b.later_bonus ? `<span class="perk perk--bonus">${perk(b.later_bonus_name, b.later_bonus)}</span>` : ''}
  <span class="perk perk--catch"><b>Catch:</b> ${esc(b.catch) || 'none'}</span></button></li>`;

function one(app: App, b: bk.Backer, all: bk.Backer[]): string {
  const { atlas } = app,
    key = keyOf('backers', b.id),
    at = all.findIndex((x) => x.id === b.id),
    near = (by: number) => all[(at + by + all.length) % all.length].id;
  const named = (items: [string, { id: string | number; name?: unknown }][]) =>
    items.map(([, x]) => ({ id: String(x.id), name: String(x.name) })).sort((x, y) => x.name.localeCompare(y.name));
  const factions = named(atlas.all('factions')),
    cities = named(atlas.all('places').filter(([, p]) => p.kind === 'city'));
  const second = b.later_from !== undefined || b.later_bonus_name !== undefined || b.later_bonus !== undefined;
  return `<section><div class="actions"><button type="button" data-do="backer" value="">All backers</button><button type="button" data-do="backer" value="${esc(near(-1))}" id="backer-before">Previous</button><button type="button" data-do="backer" value="${esc(near(1))}" id="backer-next">Next</button></div>
      <p class="what">Backer in The Lenders of Vraki</p><h2>${esc(b.name)}${lane(b)}</h2>
      <div class="fields">${field('Name', text('b-name', b.name), true)}
      ${field(`${AUTHOR}’s ruling`, `<select name="b-ruling" id="f-b-ruling">${options(RULINGS, b.ruling)}</select>`)}
      ${field('Joins', `<select name="b-group" id="f-b-group">${options(bk.GROUPS, b.group)}</select>`)}
      ${field('Lane', `<select name="b-lane" id="f-b-lane">${options(bk.LANES, b.lane)}</select>`)}
      ${field('How the lane changes', text('b-lane_later', b.lane_later, 'placeholder="then shark"'))}</div></section>
    <section><h2>Bonus</h2><div class="fields">${field('Its name', text('b-bonus_name', b.bonus_name), true)}${field('What it does', area('b-bonus', b.bonus, 3), true)}</div>
      ${
        second
          ? `<h3>Second bonus</h3><p class="quiet">It takes over from the first one in that year.</p><div class="fields">${field('From the year', text('b-later_from', b.later_from, 'inputmode="numeric"'))}${field('Its name', text('b-later_bonus_name', b.later_bonus_name))}${field('What it does', area('b-later_bonus', b.later_bonus, 3), true)}</div>
      <button type="button" class="danger" data-do="drop-second" value="">Remove the second bonus</button>`
          : '<button type="button" data-do="add-second" value="">Add a second bonus for later</button>'
      }</section>
    <section><h2>Catch</h2>${field('What can go wrong', area('b-catch', b.catch, 3), true)}</section>
    <section><h2>Who they are</h2><div class="fields">
      ${field('Reminder of the lore', area('b-lore', b.lore, 4), true)}
      ${field('Years, in words', text('b-years', b.years), true)}
      ${field('Faction', `<select name="b-faction" id="f-b-faction">${option('', 'Not a faction', b.faction)}${factions.map((f) => option(f.id, f.name, b.faction)).join('')}</select>`)}
      ${field('City', `<select name="b-place" id="f-b-place">${option('', 'None', b.place)}${cities.map((c) => option(c.id, c.name, b.place)).join('')}</select>`)}</div>
      ${b.faction && atlas.has(keyOf('factions', b.faction)) ? `<p class="quiet">On the map: ${bk.yearsOnMap(bookOf(atlas), b.faction) || 'nowhere yet'}.</p>` : ''}
      <p class="quiet">Changing this text doesn’t change the lore. The faction’s own years and story are in the Factions panel.</p>
      ${b.faction || b.place ? '<button type="button" data-do="backer-map" value="">Show them on the map</button>' : ''}</section>
    <section><h2>Notes</h2><div class="fields">${field('Note for the game', area('b-note', b.note, 2), true)}
      ${field('Note for Claude about this backer', area('b-claude', atlas.noteOf(key), 2), true)}</div>
      ${atlas.base.has(key) ? '' : '<button type="button" class="danger" data-do="drop-backer" value="">Remove this backer</button>'}</section>`;
}

/** A field of the panel was changed. */
export function editBacker(app: App, input: HTMLInputElement): void {
  const { atlas, game } = app,
    what = input.name.slice(2),
    value = input.value.trim(),
    wrong = (words: string) => {
      app.say(words);
      app.redraw();
    };
  if (what === 'show') {
    game.lane = value;
    return app.redraw();
  }
  const id = game.backer,
    b = id && atlas.get(keyOf('backers', id));
  if (!b || !input.name.startsWith('b-')) return;
  if (what === 'claude') return atlas.note(keyOf('backers', id), value);
  if (what === 'name' && !value) return wrong('It needs a name.');
  if (what === 'later_from' && value && !/^\d{3,4}$/.test(value)) return wrong('That is a year, such as 905.');
  atlas.commit(
    `Edit the backer ${b.name}`,
    bk.edit(atlas, id, { [what]: what === 'later_from' && value ? Number(value) : value }),
  );
}

/** The buttons of the panel, by their data-do. `show` opens a faction or a place on the map. */
export function backerActions(app: App, show: (key: string) => void): Record<string, (value: string) => void> {
  const { atlas, game } = app,
    now = () => atlas.get(keyOf('backers', game.backer ?? '')) as bk.Backer;
  return {
    backer: (id) => {
      const from = game.backer;
      game.backer = id || null;
      app.redraw();
      setTimeout(() => {
        // the list again where it was left, or the top of the next backer
        if (!id && from) {
          const el = document.getElementById(`backer-${from}`);
          el?.focus({ preventScroll: true });
          el?.scrollIntoView({ block: 'center' });
        } else document.querySelector('#panel')!.scrollTop = 0;
      }, 20);
    },
    'add-second': () => {
      atlas.commit(`Second bonus of ${now().name}`, { [keyOf('backers', now().id)]: { ...now(), later_bonus: '' } });
      setTimeout(() => document.getElementById('f-b-later_from')?.focus(), 30);
    },
    'drop-second': () => {
      atlas.commit(
        `Remove the second bonus of ${now().name}`,
        bk.edit(atlas, now().id, { later_from: '', later_bonus_name: '', later_bonus: '' }),
      );
      app.say('Removed. Undo brings it back.');
    },
    'drop-backer': () => {
      const { id, name } = now();
      game.backer = null;
      atlas.commit(`Remove ${name}`, { [keyOf('backers', id)]: null });
      app.say(`${name} removed. Undo brings it back.`);
    },
    'backer-map': () => {
      const b = now();
      show(b.faction ? keyOf('factions', b.faction) : keyOf('places', b.place!));
    },
  };
}
export function startBacker(app: App, input: HTMLInputElement): void {
  const name = input.value.trim();
  if (!name) return app.say('Give it a name first.');
  const made = bk.add(app.atlas, name);
  app.game.backer = made.id;
  app.game.lane = '';
  app.atlas.commit(`Add ${name}`, made.edits);
  app.say(`${name} added. Write its bonus and its catch.`);
}
