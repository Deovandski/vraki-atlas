// The panels beside the map: Layers, Add, Selected and Changes (Factions is in history.ts, Backers in backers.ts). Each is drawn from the items every time something
// changes; what is pressed or typed comes back through one listener per panel.
import * as act from '../../atlas/actions.ts';
import { AUTHOR, drawnBy } from '../../atlas/credits.ts';
import { waysIn } from '../../atlas/enter.ts';
import type { Gate } from '../../atlas/gates.ts';
import { LAYERS } from '../../atlas/layers.ts';
import { BASES, keyOf, layoutList, splitKey, type Item, type Key, type Point } from '../../atlas/model.ts';
import { guildRides, noSharedBoat, privateOnly, tiesUpAt, tripCost } from '../../atlas/travel.ts';
import { changeRows } from '../../atlas/words.ts';
import type { Side } from '../../atlas/pixel/sides.ts';
import { MISSING, counted } from '../../atlas/towns.ts';
import type { App } from './app.ts';
import { esc } from './draw.ts';
import type { Hands } from './hands.ts';

export const option = (value: string, words: string, chosen: unknown) =>
  `<option value="${esc(value)}"${String(chosen ?? '') === value ? ' selected' : ''}>${esc(words)}</option>`;
export const field = (words: string, input: string, wide = false) =>
  `<label class="field${wide ? ' field--wide' : ''}"><span>${words}</span>${input}</label>`;
export const text = (name: string, value: unknown, more = '') =>
  `<input name="${name}" id="f-${name}" value="${esc(value)}" autocomplete="off" ${more}>`;
export const number = (name: string, value: unknown, more = '') => text(name, value, `inputmode="decimal" ${more}`);

export function cities(app: App): [string, string][] {
  return app.atlas
    .all('places')
    .filter(([, p]) => p.kind === 'city')
    .map(([, p]): [string, string] => [String(p.id), String(p.name)])
    .sort((a, b) => a[1].localeCompare(b[1]));
}

// ---------------------------------------------------------------- Layers

/** Every zone's name in one list, to rename them in a row. The pieces of a split region come first: their names are
 *  working names ("Sanbi Forests, west"). */
function zoneNames(app: App): string {
  const all = app.atlas.all('zones'),
    regions = new Map<unknown, number>();
  for (const [, z] of all) regions.set(z.region, (regions.get(z.region) ?? 0) + 1);
  const row = ([key, z]: [Key, Item]) =>
    `<li><input name="zone-name" id="zone-${esc(z.id)}" data-key="${esc(key)}" value="${esc(z.name)}" autocomplete="off" aria-label="Name of ${esc(z.name)}"><button type="button" class="small" id="show-${esc(z.id)}" data-do="go" value="${esc(key)}" aria-label="Show ${esc(z.name)}">Show</button></li>`;
  const split = all.filter(([, z]) => (regions.get(z.region) ?? 0) > 1),
    rest = all.filter((z) => !split.includes(z));
  const list = (words: string, rows: [Key, Item][]) =>
    rows.length ? `<h3>${words}</h3><ul class="list">${rows.map(row).join('')}</ul>` : '';
  return `<section><h2>Zone names</h2><p class="quiet">Type over a name to change it.</p>${list(`Working names <span class="count">${split.length}</span>`, split)}${list('The other zones', rest)}</section>`;
}

/** The second views, in words: what one shows, the button on the world map that opens it, and its name among the sides. */
const SIDE_WORDS = {
  outside: { what: 'from outside', open: 'See it from outside', pick: 'From outside' },
  inside: { what: 'from inside', open: 'See the inside', pick: 'From inside' },
  lighthouse: {
    what: 'its lighthouse, up close',
    open: 'See its lighthouse up close',
    pick: 'Its lighthouse, up close',
  },
  embassy: { what: 'the inside of its embassy', open: 'See the inside of its embassy', pick: 'Inside its embassy' },
  palace: { what: 'the inside of its palace', open: 'See the inside of its palace', pick: 'Inside its palace' },
  castle: { what: 'the inside of its castle', open: 'See the inside of its castle', pick: 'Inside its castle' },
  grounds: { what: 'the grounds of its castle', open: 'Go through the castle gate', pick: 'The castle: its grounds' },
} as const;
/** An embassy that one town has for itself is Forway's: the lowest floors of the palace. */
export function wordsOf(s: Side): { what: string; open: string; pick: string } {
  if (s.side === 'floor' && s.seen === 'cut') return SIDE_WORDS.castle;
  if (s.side === 'floor' || s.side === 'tower') {
    const name = s.name ?? s.id;
    return { what: `its castle, ${name}`, open: `See its castle: ${name}`, pick: `The castle: ${name}` };
  }
  return SIDE_WORDS[s.side === 'embassy' && s.of ? 'palace' : s.side];
}
/** A place's second views, and the buildings it shares with other towns: those it has a door to. */
const sidesOf = (app: App, view: string) =>
  app.second.sides.filter((s) =>
    s.shared ? app.second.doors.some((d) => d.view === view && d.to === s.id) : s.of === view,
  );
/** The view a place opens with: from outside where it has one (Deovandski, 2026-12-24: "Initially, one from the outside in"), or its layout's. */
export const firstSide = (app: App): string | null =>
  sidesOf(app, app.view).find((s) => s.side === 'outside')?.id ?? null;
/** The sides of the open place, where it has more than one: only in pixel art. */
function sides(app: App): string {
  const mine =
      app.view === 'world' || !app.pixel
        ? []
        : sidesOf(app, app.view).sort((a, b) => Number(a.shared ?? 0) - Number(b.shared ?? 0)),
    other = mine.find((s) => s.side === 'inside' || s.side === 'outside')?.side;
  if (!mine.length) return '';
  const rows = [
    [
      '',
      other === 'inside'
        ? 'From outside'
        : other === 'outside'
          ? 'From inside'
          : mine.some((s) => s.side === 'embassy')
            ? 'The town'
            : 'The village',
    ],
    ...mine.map((s) => [s.id, wordsOf(s).pick]),
  ];
  if (other === 'outside') [rows[0], rows[1]] = [rows[1], rows[0]]; // from the outside in; the embassy, if any, comes last
  return `<section><h2>Which side</h2>${rows.map(([id, title]) => `<label class="check"><input type="radio" name="side" value="${esc(id)}"${(app.side ?? '') === id ? ' checked' : ''}><span>${title}</span></label>`).join('')}</section>`;
}

/** The two rows of cards that choose the pictures (index.astro). They are kept, and put back each time the panel is drawn. */
const pickers = document.querySelector<HTMLElement>('#pickers')!,
  reels = [...pickers.querySelectorAll<HTMLElement>('[data-reel]')];
const picks = { background: pickers.dataset.background!.split(' '), detail: pickers.dataset.detail!.split(' ') };
const zooming = pickers.querySelector<HTMLElement>('[data-pill-switch]')!;
/** Tells which picture was chosen once its card has come to rest, so the page isn't drawn again while it moves, and which way the switch went. */
export function onPick(told: (which: 'background' | 'detail' | 'zooming', id: string) => void): void {
  zooming.addEventListener('switch:change', (e) => {
    const { id, source } = (e as CustomEvent<{ id: string; source: string }>).detail;
    if (source === 'user') told('zooming', id.replace('zooming-', ''));
  });
  const waits: Record<string, number> = {};
  reels.forEach((reel, i) =>
    reel.addEventListener('reel:change', (e) => {
      const which = i ? 'detail' : 'background',
        { index, source } = (e as CustomEvent<{ index: number; source: string }>).detail;
      clearTimeout(waits[which]);
      if (source === 'user') waits[which] = window.setTimeout(() => told(which, picks[which][index]), 300);
    }),
  );
}
/** The warning of a Detailed View that some places have no picture for, or nothing. */
export function missing(app: App): string {
  const { have, of } = counted(app.atlas, app.details, app.detail),
    names = have.map((id) => act.nameOfLayout(app.atlas, id));
  const kind = app.kinds.find((k) => k.id === app.detail),
    under = app.kinds.find((k) => k.id === kind?.over);
  if (kind && under && app.view !== 'world')
    return app.whole[kind.id]?.[app.side ?? app.view] ? '' : `This picture isn’t made yet, so ${under.name} is shown.`;
  if (app.detail === 'none' || have.length === of) return '';
  return `${MISSING}. ${names.length > 3 ? `${names.length} of ${of} places have one.` : names.length ? `Only ${new Intl.ListFormat('en').format(names)} ${names.length > 1 ? 'have' : 'has'} one.` : `None of the ${of} places has one yet.`}${under ? ` ${names.length ? 'The others' : 'They'} show ${under.name}.` : ''}`;
}
function showPickers(app: App, onMap: boolean): void {
  // Under a layout the world map only shows when nothing else covers it.
  const covered = app.view !== 'world' && (!onMap || !!app.details[app.detail]?.[app.view]),
    line = pickers.querySelector<HTMLElement>('#missing')!,
    words = missing(app);
  pickers.querySelector<HTMLElement>('.picker')!.hidden = covered;
  for (const [i, id] of [app.background, app.detail].entries())
    reels[i].dispatchEvent(
      new CustomEvent('reel:select', {
        detail: { index: Math.max(0, picks[i ? 'detail' : 'background'].indexOf(id)) },
      }),
    );
  if (line.textContent !== words) line.textContent = words;
  zooming.hidden = app.view !== 'world';
  zooming.dispatchEvent(new CustomEvent('switch:select', { bubbles: true, detail: { id: `zooming-${app.zooming}` } }));
  document.querySelector('#pickers-here')!.append(pickers);
  pickers.hidden = false;
}

/** The two ways to show the weather. */
const weathers = ({ weather }: App): string =>
  option('full', 'Clouds, rain and snow', weather) + option('light', 'Light: a sign over each city', weather);

/** `choices` lists what a layer can show, for those that show one thing at a time (draw-regions.ts). */
export function layersPanel(app: App, el: HTMLElement, choices?: (app: App, id: string) => string): void {
  const world = app.view === 'world',
    head = world ? undefined : app.atlas.get(keyOf(`layout:${app.view}/head`, app.view));
  const onMap = world || app.atlas.frame(app.view)?.space === 'world';
  const which = (id: string, title: string): string => {
    const all = app.hidden.has(id) ? '' : id === 'weather' ? weathers(app) : choices?.(app, id);
    return all ? `<select name="show-${id}" id="f-show-${id}" aria-label="${title}">${all}</select>` : '';
  };
  const people = (head?.people as { year: number | null; count: number }[] | undefined) ?? [];
  el.innerHTML =
    (head
      ? `<section><h2>${esc(act.nameOfLayout(app.atlas, app.view))}</h2>
      <p>${head.status === 'official' ? 'This layout is official.' : 'This layout is a draft: nothing in it is official yet.'}${
        people.length
          ? ` People: ${people
              .map((p) => `${Number(p.count).toLocaleString()}${p.year ? ` in ${p.year}` : ''}`)
              .map(esc)
              .join(', ')}.`
          : ''
      }</p>
      ${((head.notes as string[] | undefined) ?? []).map((n) => `<p class="quiet">${esc(n)}</p>`).join('')}
      <div class="field field--wide"><label for="f-year">Show it in the year (A.G.)</label><div class="row"><input id="f-year" name="year" inputmode="numeric" value="${app.year ?? ''}" placeholder="Every year"><button type="button" data-do="year" value="">Every year</button></div></div>
      <button type="button" data-do="world">Back to the world map</button></section>`
      : '') +
    `<div id="pickers-here"></div>${sides(app)}${world || !app.pixel ? '' : `<p class="quiet">${app.side ? 'This picture is only to look at. To move something, choose the other side.' : 'To see the streets and walls as lines, choose None.'}</p>`}` +
    (app.side
      ? ''
      : `<section><h2>Show</h2>${LAYERS.filter(
          ({ id, view, elsewhere }) => !elsewhere && (world || view === 'both') && (onMap || id !== 'roads'),
        )
          .map(({ id, title }) => {
            const n = id === 'zones' ? app.atlas.all('zones').length : 0;
            return id === 'zones' && !n
              ? ''
              : `<label class="check"><input type="checkbox" name="layer" value="${id}"${app.hidden.has(id) ? '' : ' checked'}><span>${title}</span></label>${which(id, title)}`;
          })
          .join('')}
      ${
        world && !app.hidden.has('zones')
          ? field(
              'Colour the zones by',
              `<select name="zoneBy" id="f-zoneBy">${option('kind', 'Kind of land or water', app.zoneBy)}${option('hash', 'Hash band', app.zoneBy)}${option('nature', 'Nature danger', app.zoneBy)}${option('bandits', 'Bandit danger', app.zoneBy)}</select>`,
              true,
            )
          : ''
      }</section>`) +
    (world && !app.hidden.has('zones') ? zoneNames(app) : '') +
    `<section class="quiet"><p>Official map: <a href="https://github.com/${app.official.repo}/tree/${app.official.commit}/world">Vraki Atlas ${app.official.commit.slice(0, 7)}</a>.</p></section>`;
  showPickers(app, onMap);
}

// ---------------------------------------------------------------- Add

const WORLD_TYPES: [string, string][] = [
  ['village', 'Village'],
  ['city', 'City'],
  ['landmark', 'Landmark in a city'],
  ['poi', 'Point of interest'],
  ['unnamed', 'Village with no name yet'],
  ['circle', 'Road circle'],
  ['note', 'Note for Claude'],
];
const LAYOUT_TYPES: [string, string][] = [
  ['place', 'Place'],
  ['ways', 'Street, canal or stairs'],
  ['districts', 'District'],
  ['buildings', 'Building'],
  ['walls', 'Wall'],
  ['ground', 'Water, field or other ground'],
  ['exits', 'Way out'],
  ['note', 'Note for Claude'],
];
export const add = { type: '', name: '', kind: '', in: '', look: 'orange', find: '', city: '' };

export function addPanel(app: App, el: HTMLElement, shutPlaces: (app: App) => string = () => ''): void {
  const types = app.view === 'world' ? WORLD_TYPES : LAYOUT_TYPES;
  if (!types.some(([id]) => id === add.type)) {
    add.type = types[0][0];
    add.kind = '';
  }
  const type = add.type,
    shape = type in act.PART_KINDS && !['places', 'exits'].includes(type);
  const kinds = new Set(act.PART_KINDS[type] ?? []);
  if (shape) for (const [, it] of app.atlas.all(`layout:${app.view}/${type}`)) kinds.add(String(it.kind));
  const waiting = app.atlas.all('unplaced'),
    looking = add.find.trim().toLowerCase();
  const here = app.view === 'world' ? null : act.placeIdOf(app.atlas, app.view);
  const cityName = (id: unknown) => (id ? act.nameOf(app.atlas, keyOf('places', String(id))) : '');
  const rows = waiting.filter(
    ([, w]) =>
      (!here || !w.in || w.in === here) && (!looking || `${w.name} ${cityName(w.in)}`.toLowerCase().includes(looking)),
  );
  el.innerHTML = `<section><h2>Something new</h2><form data-form="add">
      ${field('What', `<select name="type" id="f-type">${types.map(([id, words]) => option(id, words, type)).join('')}</select>`, true)}
      ${['unnamed', 'circle', 'note'].includes(type) ? '' : field(shape ? 'Name (if it has one)' : 'Name', text('name', add.name), true)}
      ${shape ? field('Kind', text('kind', add.kind || act.PART_KINDS[type][0], 'list="kinds"') + `<datalist id="kinds">${[...kinds].map((k) => `<option value="${esc(k)}">`).join('')}</datalist>`, true) : ''}
      ${
        type === 'landmark'
          ? field(
              'City',
              `<select name="in" id="f-in">${cities(app)
                .map(([id, name]) => option(id, name, add.in))
                .join('')}</select>`,
              true,
            )
          : ''
      }
      ${
        type === 'circle'
          ? field(
              'Road colour',
              `<select name="look" id="f-look">${Object.keys(app.world.looks)
                .map((l) => option(l, l, add.look))
                .join('')}</select>`,
              true,
            )
          : ''
      }
      <button class="main" type="submit">${shape ? 'Draw it on the map' : 'Put it on the map'}</button></form></section>
    <section><h2>Names waiting for a spot <span class="count">${waiting.length}</span></h2>
      ${waiting.length > 8 ? `<input type="search" name="find" id="f-find" value="${esc(add.find)}" placeholder="Find a name" aria-label="Find a waiting name">` : ''}
      <ul class="list">${rows.map(([key, w]) => `<li><button type="button" data-do="place" value="${esc(key)}"><b>${esc(w.name)}</b><span>${esc([cityName(w.in), w.why].filter(Boolean).join(': '))}</span></button></li>`).join('')}</ul>
      ${rows.length ? '' : `<p class="quiet">${waiting.length ? 'No waiting name fits here.' : 'Every name has a spot.'}</p>`}</section>
    ${unnamedPlaces(app)}${shutPlaces(app)}`;
}
/** The other way round (Deovandski, 2026-12-26: "a new section there that says places that are currently unnamed"): every village with a spot and no name, to name them in a row. */
function unnamedPlaces(app: App): string {
  const all = act.unnamedVillages(app.atlas);
  const rows = all.map(({ key, zone, near }) => {
    const { id } = splitKey(key),
      name = act.nameOf(app.atlas, key);
    return `<li class="nameless${app.selected === key ? ' is-shown' : ''}"><label for="name-${esc(id)}"><b>${esc(name)}</b><span>${esc([zone, near && `near ${near}`].filter(Boolean).join(', '))}</span></label><div class="row"><input name="marker-name" id="name-${esc(id)}" data-key="${esc(key)}" placeholder="Give it a name" autocomplete="off"><button type="button" class="small" id="show-${esc(id)}" data-do="show-marker" value="${esc(key)}" aria-label="Show ${esc(name)}">Show</button></div></li>`;
  });
  return `<section><h2>Places that are currently unnamed <span class="count">${all.length}</span></h2>
      <p class="quiet">${all.length ? 'These villages are on the map as a ? with no name. Type a name to give it one, or press Show to see where it is.' : 'Every village has a name.'}</p><ul class="list">${rows.join('')}</ul></section>`;
}
/** A name was typed in that list. */
export function nameUnnamed(app: App, input: HTMLInputElement): void {
  const key = input.dataset.key!,
    name = input.value.trim(),
    was = act.nameOf(app.atlas, key);
  if (!name || !app.atlas.has(key)) return;
  app.atlas.commit(`Name ${name}`, act.nameMarker(app.atlas, key, name).edits);
  app.say(`${was} is now ${name}. Undo takes the name off again.`);
}

/** Start placing or drawing what the Add form says. */
export function startAdding(app: App): void {
  const { atlas, view } = app,
    name = add.name.trim(),
    type = add.type;
  const put = (label: string, made: { edits: act.Edits; key: Key }) => {
    app.arm(null);
    atlas.commit(label, made.edits);
    add.name = '';
    app.select(made.key, { panel: true });
  };
  const spot = (words: string, make: (at: Point) => { edits: act.Edits; key: Key }) =>
    app.arm({ kind: 'spot', words: `Press the map where ${words} goes.`, put: (at) => put(`Add ${words}`, make(at)) });
  if (type === 'note') return spot('the note', (at) => act.addNote(atlas, view, at));
  if (type === 'circle') return spot('the circle', (at) => act.addCircle(atlas, at, add.look));
  if (type === 'unnamed') return spot('the village', (at) => act.addMarker(atlas, at));
  const shape = type in act.PART_KINDS && !['places', 'exits'].includes(type);
  if (!name && !shape) return app.say('Give it a name first.');
  if (type === 'exits') return spot(name, (at) => act.addExit(atlas, view, name, at));
  if (!shape)
    return spot(name, (at) =>
      act.addPlace(
        atlas,
        view,
        { name, kind: type === 'place' ? 'landmark' : type, in: add.in || cities(app)[0]?.[0] },
        at,
      ),
    );
  const kind = add.kind.trim() || act.PART_KINDS[type][0],
    closed = act.CLOSED.includes(type),
    least = closed ? 3 : 2;
  app.arm({
    kind: 'shape',
    closed,
    points: [],
    words: `Press the map at each corner of the ${kind}, then press Finish.`,
    finish: (points) => {
      if (points.length < least) app.say(`It needs at least ${least} corners.`);
      else put(`Add ${name || kind}`, act.addShape(atlas, view, type, kind, name, points));
    },
  });
}
export function placeWaiting(app: App, key: Key): void {
  const w = app.atlas.get(key)!,
    kind = w.in
      ? 'landmark'
      : w.kind && String(w.kind) in act.PLACE_KINDS && w.kind !== 'landmark'
        ? String(w.kind)
        : 'village';
  const layout = w.in ? act.layoutOf(app.atlas, String(w.in)) : '';
  app.arm({
    kind: 'spot',
    words: `Press the map where ${w.name} goes${w.in ? `, in ${act.nameOf(app.atlas, keyOf('places', String(w.in)))}` : ''}.`,
    put: (at) => {
      const made = act.addPlace(
        app.atlas,
        app.view,
        { name: String(w.name), kind, in: w.in ? String(w.in) : undefined, from: key },
        at,
      );
      app.arm(null);
      app.atlas.commit(`Place ${w.name}`, made.edits);
      app.select(made.key);
    },
  });
  // Bring its city into view, so the spot is a press away.
  if (w.in && app.view === 'world') app.select(keyOf('places', String(w.in)), { go: true, panel: false });
  if (layout && app.view !== 'world' && app.view !== layout) app.open('world');
}

// ---------------------------------------------------------------- Selected

export function selectedPanel(app: App, el: HTMLElement): void {
  const key = app.selected,
    it = key ? app.atlas.get(key) : undefined;
  if (!key || !it) {
    el.innerHTML = `<section><h2>Nothing selected</h2><p>${app.detail === 'none' ? 'Press something on the map to see it here, then drag it to move it.' : 'Press something on the map to see it here. A place with a door goes in when it is pressed: hold it, or use the right button, to select it. Drag what is selected to move it.'} Arrow keys move it by one, with Shift by ten.</p></section>`;
    return;
  }
  const { list, id } = splitKey(key),
    l = layoutList(list),
    atlas = app.atlas,
    changed = atlas.base.has(key) && atlas.changes().some((c) => c.key === key);
  const fields: string[] = [],
    actions: string[] = [],
    spot = act.spotOf(it);
  const linked = typeof it.ref === 'string' ? atlas.get(keyOf('places', it.ref)) : undefined;
  let what = '';
  if (list === 'places') {
    what = act.PLACE_KINDS[it.kind as keyof typeof act.PLACE_KINDS] ?? 'Place';
    fields.push(
      field('Name', text('name', it.name), true),
      field(
        'Kind',
        `<select name="kind" id="f-kind">${Object.entries(act.PLACE_KINDS)
          .map(([k, w]) => option(k, w, it.kind))
          .join('')}</select>`,
      ),
    );
    if (it.kind === 'landmark')
      fields.push(
        field('Number', text('n', it.n)),
        field(
          'City',
          `<select name="in" id="f-in">${option('', 'None', it.in)}${cities(app)
            .map(([c, n]) => option(c, n, it.in))
            .join('')}</select>`,
          true,
        ),
      );
    if (it.kind === 'city')
      fields.push(
        field('People', number('pop', it.pop)),
        `<label class="check"><input type="checkbox" name="ruins"${it.ruins ? ' checked' : ''}><span>Only ruins now</span></label>`,
      );
    if (noSharedBoat(app.travel, id))
      fields.push(
        '<p class="quiet field--wide">No Shared Boat or Shared Wagon goes here, only private ones. To change that, say so in the note.</p>',
      );
    for (const ride of guildRides(app.travel, id)) {
      const stops = [...new Set(ride.roads.flat())].map((p) => act.nameOf(atlas, keyOf('places', p)));
      fields.push(
        `<p class="quiet field--wide">${ride.house === id ? 'The house of the guild that runs' : tiesUpAt(ride, id) ? 'The landing of' : 'A stop of'} the ${esc(ride.name)}, for friends of the guild only. It calls at ${esc(stops.join(', '))}.</p>`,
      );
    }
  } else if (list === 'unnamed') {
    what = 'Village with no name yet';
    fields.push(field('Give it a name', text('naming', ''), true));
  } else if (list === 'circles') {
    what = 'Road circle';
    fields.push(
      field(
        'Road colour',
        `<select name="look" id="f-look">${Object.keys(app.world.looks)
          .map((c) => option(c, c, it.look))
          .join('')}</select>`,
        true,
      ),
    );
    const on = app.world.routes
      .filter((r) => r.ids.includes(Number(id)))
      .map((r) => {
        const c = tripCost(app.travel, r),
          ends = `${act.nameOf(atlas, keyOf('places', r.from))} to ${act.nameOf(atlas, keyOf('places', r.to))}`;
        const costs = c
          ? [c.shared !== undefined && `shared ${c.shared}`, c.alone !== undefined && `private ${c.alone}`]
              .filter(Boolean)
              .join(', ')
          : '';
        return `<li><b>${esc(ends)}</b>, ${r.circles} days${privateOnly(app.travel, r) ? ', private boats only' : ''}${costs && `<br>${costs} Pearls`}</li>`;
      });
    fields.push(
      on.length
        ? `<div class="quiet field--wide"><p>On ${on.length === 1 ? 'this road' : `these ${on.length} roads`}, with what one traveller pays from end to end:</p><ul>${on.join('')}</ul></div>`
        : '<p class="quiet field--wide">On no road yet. Say in the note which road it belongs to.</p>',
    );
  } else if (list === 'zones') {
    what = 'Zone';
    fields.push(
      field('Name', text('name', it.name), true),
      field(
        'Kind',
        `<select name="kind" id="f-kind">${['fresh', 'salt', 'highland', 'swamp', 'open', 'forest'].map((k) => option(k, k, it.kind)).join('')}</select>`,
      ),
      field('Hash band, 1 to 5', number('hash', it.hash)),
      field('Nature, 1 to 3', number('nature', it.nature)),
      field('Bandits, 1 to 3', number('bandits', it.bandits)),
      '<p class="quiet field--wide">Drag a corner to move the border; the zone next to it follows. A small dot between two corners adds one.</p>',
    );
  } else if (list === 'notes') {
    what = 'Note for Claude';
    fields.push(
      field(
        'What should Claude know about this spot?',
        `<textarea name="text" id="f-text" rows="4">${esc(it.text)}</textarea>`,
        true,
      ),
    );
  } else if (l) {
    what = `${act.PART_WORDS[l.part] ?? 'Layout'} in ${act.nameOfLayout(atlas, l.place)}`;
    const kinds = act.PART_KINDS[l.part] ?? [];
    fields.push(
      field('Name', text('name', linked ? linked.name : it.name), true),
      field(
        'Kind',
        text('kind', it.kind, 'list="kinds"') +
          `<datalist id="kinds">${kinds.map((k) => `<option value="${k}">`).join('')}</datalist>`,
      ),
      field(
        'How sure',
        `<select name="basis" id="f-basis">${BASES.map((b) => option(b, { drawn: `Drawn by ${drawnBy(atlas.frame(l.place))}`, stated: 'The lore says so', proposed: 'A proposal' }[b], it.basis)).join('')}</select>`,
      ),
      field('First year', number('from', it.from, 'placeholder="Unknown"')),
      field('Last year', number('to', it.to, 'placeholder="Still there"')),
      field('Source', text('source', it.source), true),
    );
    if (l.part === 'gates') {
      const dock = it.kind === 'dock',
        ends = (it as Gate).joins.map((j) => j.slice(l.place.length + 1));
      fields.push(
        `<p class="quiet field--wide">${
          ends.length
            ? `The ${dock ? 'boats' : 'road'} from road circle ${esc(ends.join(' and '))} ${dock ? 'land' : 'ends'} here.`
            : 'No road with circles ends here.'
        }</p>`,
      );
    }
    // A building with a view of its own inside: an embassy, or Forway's palace.
    const inside =
      l.part === 'places' &&
      app.second.sides.find((s) =>
        app.second.doors.some((d) => d.view === l.place && d.point === it.id && d.to === s.id),
      );
    if (inside)
      actions.push(
        `<button type="button" class="main" data-do="side" value="${esc(`${l.place}/${inside.id}`)}">${wordsOf(inside).open}</button>`,
      );
    if (linked)
      actions.push(
        `<button type="button" data-do="world-spot" value="${esc(keyOf('places', String(it.ref)))}">Show on the world map</button>`,
      );
    if (Array.isArray(it.points))
      fields.push(
        `<label class="check"><input type="checkbox" name="closed"${it.closed ? ' checked' : ''}><span>${['ways', 'walls'].includes(l.part) ? 'The ends meet, like a ring' : 'An area, not a line'}</span></label>`,
      );
  }
  if (spot) fields.push(field('X', number('x', spot[0])), field('Y', number('y', spot[1])));
  if (list === 'places' && it.kind === 'landmark' && waysIn(atlas, app.second).has(key))
    actions.push(`<button type="button" class="main" data-do="go-in" value="${esc(key)}">Go in</button>`);
  if (list === 'unnamed' || (list === 'places' && !['landmark', 'water'].includes(String(it.kind)))) {
    const layout = list === 'places' ? act.layoutOf(atlas, id) : id;
    actions.push(
      atlas.frame(layout)
        ? `<button type="button" class="main" data-do="open" value="${esc(layout)}">Open its layout</button>`
        : `<button type="button" data-do="start" value="${esc(layout)}">Start a layout</button>`,
    );
    // Only the views a town itself opens on: the rest of a castle is through its gate.
    for (const s of sidesOf(app, layout).filter((q) => !q.parent || q.parent === layout))
      actions.push(
        `<button type="button" data-do="side" value="${esc(s.shared ? `${layout}/${s.id}` : s.id)}">${wordsOf(s).open}</button>`,
      );
  }
  const why = act.keeps(atlas, key);
  if (app.corner) actions.push('<button type="button" data-do="corner">Remove this corner</button>');
  if (changed) actions.push('<button type="button" data-do="back">Back to the official one</button>');
  actions.push(
    why ? `<p class="quiet">${esc(why)}</p>` : '<button type="button" class="danger" data-do="remove">Remove</button>',
  );
  el.innerHTML = `<section><p class="what">${esc(what)}</p><h2>${esc(act.nameOf(atlas, key))}</h2><div class="fields">${fields.join('')}</div>
    ${list === 'notes' ? '' : field('Note for Claude about this change', `<textarea name="note" id="f-note" rows="2">${esc(atlas.noteOf(key))}</textarea>`, true)}
    <div class="actions">${actions.join('')}</div></section>`;
}

/** A name in the list of zone names was changed. */
export function renameZone(app: App, input: HTMLInputElement): void {
  const key = input.dataset.key!,
    zone = app.atlas.get(key),
    name = input.value.trim();
  if (!zone) return;
  if (!name) {
    app.say('It needs a name.');
    return app.redraw();
  }
  app.atlas.commit(`Name ${name}`, { [key]: { ...zone, name } });
}

/** One field of the selected item was changed. */
export function editField(
  app: App,
  hands: Hands,
  name: string,
  input: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
): void {
  const { atlas } = app,
    key = app.selected,
    it = key ? atlas.get(key) : undefined;
  if (!key || !it) return;
  const value = input.value.trim(),
    checked = input instanceof HTMLInputElement && input.type === 'checkbox' ? input.checked : null;
  if (name === 'note') return atlas.note(key, value);
  if (name === 'naming') {
    if (!value) return;
    const made = act.nameMarker(atlas, key, value);
    atlas.commit(`Name ${value}`, made.edits);
    return app.select(made.key);
  }
  const wrong = (words: string) => {
    app.say(words);
    app.redraw();
  };
  const no = Number(value.replace(/,/g, ''));
  if (name === 'x' || name === 'y') {
    const spot = act.spotOf(it);
    if (!spot || value === '' || !Number.isFinite(no)) return wrong('X and Y are numbers.');
    return hands.moveTo(key, name === 'x' ? [no, spot[1]] : [spot[0], no]);
  }
  let target: Key = key,
    item: Item = { ...it };
  if (name === 'name' && typeof it.ref === 'string' && atlas.has(keyOf('places', it.ref))) {
    target = keyOf('places', it.ref);
    item = { ...atlas.get(target)! };
  }
  const zone = key.startsWith('zones/'),
    limit = { hash: 5, nature: 3, bandits: 3 }[name];
  if (name === 'name' && !value && (target.startsWith('places/') || zone)) return wrong('It needs a name.');
  if (checked !== null) {
    if (name === 'ruins' && !checked) delete item.ruins;
    else item[name] = checked;
  } else if (['pop', 'from', 'to', 'hash', 'nature', 'bandits'].includes(name)) {
    if (value !== '' && (!Number.isInteger(no) || (limit && (no < 1 || no > limit))))
      return wrong(limit ? `That goes from 1 to ${limit}.` : 'That is a whole number.');
    if (value !== '') item[name] = no;
    else if (name === 'pop') delete item.pop;
    else item[name] = null;
  } else if (value === '' && ['n', 'in'].includes(name)) delete item[name];
  else item[name] = value === '' && name === 'name' ? null : value;
  atlas.commit(`Edit ${name} of ${target}`, { [target]: item });
}

// ---------------------------------------------------------------- Changes

export function changesPanel(app: App, el: HTMLElement): void {
  const rows = changeRows(app.atlas);
  el.innerHTML = `<section><h2>Changes <span class="count">${rows.length}</span></h2>
    <p>${rows.length ? `They are kept in this browser. They become official once ${AUTHOR} saves the file and Claude has checked it.` : `Nothing has changed yet. The official map only changes when ${AUTHOR} hands over a saved file.`}</p>
    <div class="actions"><button type="button" class="main" data-do="save"${rows.length ? '' : ' disabled'}>Save the JSON file</button><button type="button" data-do="copy"${rows.length ? '' : ' disabled'}>Copy it</button>
      <button type="button" data-do="load">Open a saved file</button><button type="button" class="danger" data-do="clear"${rows.length ? '' : ' disabled'}>Start over</button></div>
    <ul class="list">${rows
      .map(
        (
          r,
        ) => `<li><button type="button" data-do="go" value="${esc(r.key)}"><b>${esc(r.words)}</b>${r.note && !r.key.startsWith('notes/') ? `<span>Note: ${esc(r.note)}</span>` : ''}${r.clash.length ? `<span class="clash">The official map changed here too (${esc(r.clash.join(', '))}). The change made here is kept.</span>` : ''}</button>
      <button type="button" class="small" data-do="undo-one" value="${esc(r.keys.join(' '))}" aria-label="Take back: ${esc(r.words)}">Take back</button></li>`,
      )
      .join('')}</ul></section>`;
}
