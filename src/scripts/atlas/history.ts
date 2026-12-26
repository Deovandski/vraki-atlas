// The Factions panel. main.ts loads this file and its layer (draw-factions.ts) when the factions are first opened. What a change does is in src/atlas/factions.ts.
import * as fac from '../../atlas/factions.ts';
import { keyOf, splitKey, type Item, type Key, type Point } from '../../atlas/model.ts';
import type { App } from './app.ts';
import { esc } from './draw.ts';
import type { MapView } from './map.ts';
import { field, option, text } from './panels.ts';
import { AUTHOR } from '../../atlas/credits.ts';

const TAGS: Record<fac.Basis, string> = { written: 'In the lore', ruled: 'Approved', proposed: 'Proposed' };
const tag = (basis: fac.Basis) => `<em class="tag tag--${basis}">${TAGS[basis]}</em>`;
const swatch = (f: fac.Faction) => `<i class="swatch" style="background:${esc(f.color)}"></i>`;
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

export { factions, flags } from './draw-factions.ts';

// ---------------------------------------------------------------- the panel

export function historyPanel(app: App, el: HTMLElement): void {
  const { atlas, history: h } = app,
    book = fac.bookOf(atlas),
    all = [...book.factions.values()].sort(byName);
  if (h.faction && !book.factions.has(h.faction)) h.faction = null;
  if (app.view !== 'world') {
    el.innerHTML =
      '<section><h2>Factions</h2><p>The factions are on the world map.</p><button type="button" data-do="world">Back to the world map</button></section>';
    return;
  }
  const zones = atlas
    .all('zones')
    .map(([, z]) => ({ id: String(z.id), name: String(z.name) }))
    .sort(byName);
  const cities = atlas
    .all('places')
    .filter(([, p]) => p.kind === 'city')
    .map(([, p]) => ({ id: `place:${p.id}`, name: String(p.name) }))
    .sort(byName);
  const group = (words: string, rows: { id: string; name: string }[]) =>
    `<optgroup label="${words}">${rows.map((r) => option(r.id, r.name, h.ground)).join('')}</optgroup>`;
  const faction = h.faction ? book.factions.get(h.faction)! : null;
  el.innerHTML =
    `<section><div class="fields">
      ${field('Faction', `<select name="faction" id="h-faction">${option('', 'All of them', h.faction)}${all.map((f) => option(f.id, f.name + (f.new ? ' (new)' : ''), h.faction)).join('')}</select>`)}
      ${field(
        'Show',
        `<select name="show" id="h-show">${Object.entries(fac.SHOWS)
          .map(([k, w]) => option(k, w, h.show))
          .join('')}</select>`,
      )}
      ${field('Zone or city', `<select name="ground" id="h-ground">${option('', 'Press one on the map', h.ground)}${group('Zones', zones)}${group('Cities', cities)}</select>`, true)}</div>
      <p class="quiet"><i class="line line--sure"></i>In the lore, or approved by ${AUTHOR} <i class="line"></i>Proposed</p></section>` +
    (h.ground ? groundPart(app, book, all) : '') +
    (faction ? factionPart(app, book, faction) : yearPart(app, book, all));
}

/** Who holds the pressed zone or city, and how strongly. */
function groundPart(app: App, book: fac.Book, all: fac.Faction[]): string {
  const { atlas, history: h } = app,
    ground = h.ground!,
    here = fac.holders(book, ground, h.year, h.show, h.faction).map((x) => x.faction.id);
  if (h.faction && !here.includes(h.faction)) here.push(h.faction);
  const rows = here
    .map((id) => {
      const f = book.factions.get(id)!,
        hold = book.byGround.get(ground)?.find((x) => x.faction === id),
        now = hold ? fac.levelNumber(fac.levelAt(hold.years, h.year)) : 0;
      return `<li class="hold"><button type="button" data-do="follow" value="${esc(id)}" id="who-${esc(id)}">${swatch(f)}<b>${esc(f.name)}</b>${hold && now ? tag(fac.basisAt(f, hold, h.year)) : ''}</button>
      <select name="level" id="level-${esc(id)}" data-faction="${esc(id)}" aria-label="${esc(f.name)} here in ${h.year}">${fac.LEVELS.map((w, i) => option(String(i), w, now)).join('')}</select></li>`;
    })
    .join('');
  const past = (book.byGround.get(ground) ?? []).filter(
    (x) => !here.includes(x.faction) && book.factions.get(x.faction)!.ruling !== 'rejected',
  );
  const others = all.filter((f) => !here.includes(f.id) && f.ruling !== 'rejected');
  const hold = h.faction ? book.byGround.get(ground)?.find((x) => x.faction === h.faction) : undefined;
  return `<section><h2>${esc(fac.groundName(atlas, ground))} in ${h.year}</h2>${rows ? `<ul class="list">${rows}</ul>` : '<p>No faction is here this year.</p>'}
    ${hold ? steps(book.factions.get(h.faction!)!, hold) : ''}
    ${h.faction ? '' : field('Put another faction here', `<select name="join" id="h-join">${option('', 'Choose one', '')}${others.map((f) => option(f.id, f.name, '')).join('')}</select>`)}
    ${!h.faction && past.length ? `<p class="quiet">In other years: ${past.map((x) => `${esc(book.factions.get(x.faction)!.name)} (${span(x)})`).join(', ')}.</p>` : ''}</section>`;
}
const span = (hold: fac.Hold) => {
  const on = hold.years.filter(([, l]) => l > 0);
  return on.length ? `${hold.years[0][0]} to ${hold.years.at(-1)![0]}` : 'never';
};

/** The years one hold is set in, to type over. */
function steps(f: fac.Faction, hold: fac.Hold): string {
  const key = keyOf('holds', hold.id);
  return `<h3>Set in these years</h3><p class="quiet">In between, it moves in a straight line.</p><ul class="list steps">${hold.years
    .map(
      ([y, l]) => `<li>
    <input name="step-year" id="step-${y}" data-key="${esc(key)}" data-year="${y}" value="${y}" inputmode="numeric" autocomplete="off" aria-label="Year">
    <select name="step-level" id="step-level-${y}" data-key="${esc(key)}" data-year="${y}" aria-label="Strength in ${y}">${fac.LEVELS.map((w, i) => option(String(i), w, fac.levelNumber(l))).join('')}</select>
    ${tag(fac.basisAt(f, hold, y))}<button type="button" class="small" data-do="drop-step" value="${esc(`${y} ${key}`)}" aria-label="Take out ${y}">×</button></li>`,
    )
    .join('')}</ul>`;
}

/** One faction: what it is, Deovandski's ruling, where it is, what happened to it and its bases. */
function factionPart(app: App, book: fac.Book, f: fac.Faction): string {
  const { atlas, history: h } = app,
    key = keyOf('factions', f.id),
    mine = !atlas.base.has(key),
    waiting = fac.stillProposed(atlas, f.id).length;
  const holds = book.holds
    .filter((x) => x.faction === f.id)
    .map((x) => ({ x, name: fac.groundName(atlas, x.ground) }))
    .sort(byName);
  const events = book.events.filter((e) => e.faction === f.id).sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999)),
    bases = book.bases.filter((b) => b.faction === f.id);
  return `<section><p class="what">${f.new ? 'New faction' : 'Faction'}</p><h2>${swatch(f)}${esc(f.name)}</h2>${chart(app, book, f)}
      <div class="fields">${field('Name', text('f-name', f.name), true)}
      ${field(
        `${AUTHOR}’s ruling`,
        `<select name="f-ruling" id="f-ruling">${Object.entries(fac.RULINGS)
          .map(([k, w]) => option(k, w, f.ruling))
          .join('')}</select>`,
      )}${field('Colour', `<input type="color" name="f-color" id="f-color" value="${esc(f.color)}">`)}
      ${field('What they are', `<textarea name="f-about" id="f-about" rows="2">${esc(f.about)}</textarea>`, true)}
      ${f.why !== undefined || mine ? field('Why they exist', `<textarea name="f-why" id="f-why" rows="3">${esc(f.why)}</textarea>`, true) : ''}
      ${field('Note for Claude about this faction', `<textarea name="f-note" id="f-note" rows="2">${esc(atlas.noteOf(key))}</textarea>`, true)}</div>
      ${f.ruling === 'approved' && waiting ? `<p class="quiet">Some of it is still proposed (${waiting}).</p><button type="button" data-do="approve" value="${esc(f.id)}">Approve what is still proposed</button>` : ''}
      ${mine ? '<button type="button" class="danger" data-do="drop-faction" value="">Remove this faction</button>' : ''}</section>
    <section><h2>Where <span class="count">${holds.length}</span></h2><p class="quiet">Press a zone or a city on the map to set how strong they are there in ${h.year}.</p>
      <ul class="list">${holds.map(({ x, name }) => `<li><button type="button" data-do="ground" value="${esc(x.ground)}"><b>${esc(name)}</b><span>${span(x)}, at most ${fac.LEVELS[fac.levelNumber(Math.max(...x.years.map(([, l]) => l)))].toLowerCase()}</span></button></li>`).join('')}</ul></section>
    <section><h2>What happened</h2><ul class="list events">${events.map((e) => eventRow(app, e)).join('')}</ul><button type="button" data-do="add-event" value="">Add something in ${h.year}</button></section>
    ${backing(app, f)}<section><h2>Bases</h2>${bases.map((b) => `<div class="base"><b>${esc(atlas.get(keyOf('places', b.place))?.name ?? b.place)}</b>${tag(b.basis)}<div class="row">${field('First year', baseYear(b, 'from'))}${field('Last year', baseYear(b, 'to'))}<button type="button" class="small" data-do="drop-base" value="${esc(b.id)}" aria-label="Remove this base">×</button></div></div>`).join('')}
      <button type="button" data-do="add-base" value="">Add a base</button></section>`;
}
/** What the faction does in the game, when it backs the player there. */
function backing(app: App, f: fac.Faction): string {
  const mine = app.atlas.all('backers').filter(([, b]) => b.faction === f.id);
  return mine.length
    ? `<section><h2>In the game</h2><ul class="list">${mine.map(([key, b]) => `<li><button type="button" data-do="go" value="${esc(key)}"><b>${esc(b.name)}</b><span>${esc(b.bonus_name || b.bonus || 'Its bonus and its catch')}</span></button></li>`).join('')}</ul></section>`
    : '';
}
const baseYear = (b: fac.Base, end: 'from' | 'to') =>
  `<input name="base-${end}" id="${end}-${esc(b.id)}" data-base="${esc(b.id)}" value="${b[end] ?? ''}" inputmode="numeric" autocomplete="off">`;
function eventRow(app: App, e: fac.FactionEvent): string {
  const id = esc(e.id);
  if (app.history.event !== e.id)
    return `<li><button type="button" data-do="event" value="${id}" id="event-${id}"><b>${e.year ?? 'No date'} ${tag(e.basis)}</b><span>${esc(e.text || 'Nothing written yet')}</span></button></li>`;
  return `<li class="is-open">${field('Year (empty when unknown)', `<input name="event-year" id="event-year" data-event="${id}" value="${e.year ?? ''}" inputmode="numeric" autocomplete="off">`)}
    ${field('What happened', `<textarea name="event-text" id="event-text" data-event="${id}" rows="4">${esc(e.text)}</textarea>`)}
    <p class="quiet">${tag(e.basis)} ${esc(e.source ?? '')}</p>
    <div class="actions">${e.basis === 'proposed' ? `<button type="button" class="main" data-do="approve-event" value="${id}">Approve</button>` : ''}<button type="button" data-do="event" value="">Close</button><button type="button" class="danger" data-do="drop-event" value="${id}">Remove</button></div></li>`;
}

/** The year, for every faction: what happened, and how each one rises and falls. */
function yearPart(app: App, book: fac.Book, all: fac.Faction[]): string {
  const { history: h } = app,
    since = [...fac.YEARS].reverse().find((a) => a < h.year) ?? 0;
  const world = h.world.filter((w) => w.year > since && w.year <= h.year),
    events = fac.eventsAt(book, h.year, h.show, null);
  const rows = all
    .filter((f) => !(h.show === 'old' && f.new))
    .map((f) => ({ f, now: fac.reach(book, f.id, h.year, h.show) }))
    .sort((a, b) => b.now - a.now || byName(a.f, b.f));
  const on = rows.filter((r) => r.now > 0).length;
  return `<section><h2>In ${h.year}</h2>${world.map((w) => `<p>${esc(w.text)}</p>`).join('')}
      ${events.length ? `<ul class="list events">${events.map((e) => `<li><button type="button" data-do="read" value="${esc(e.id)}"><b>${esc(book.factions.get(e.faction)!.name)}, ${e.year} ${tag(e.basis)}</b><span>${esc(e.text)}</span></button></li>`).join('')}</ul>` : world.length ? '' : '<p class="quiet">Nothing is dated to this year.</p>'}</section>
    <section><h2>Factions <span class="count">${on} on the map</span></h2><p class="quiet">The height is how much ground each one holds, from ${fac.START} to ${fac.END}.</p>
      <ul class="list">${rows.map(({ f, now }) => `<li><button type="button" data-do="follow" value="${esc(f.id)}" id="row-${esc(f.id)}" class="${now ? '' : 'is-away'}"><span class="name">${swatch(f)}<b>${esc(f.name)}</b>${f.ruling === 'approved' ? '' : `<em class="tag tag--ruled">${fac.RULINGS[f.ruling]}</em>`}${f.new ? '<em class="tag tag--proposed">New</em>' : ''}</span>${chart(app, book, f)}</button></li>`).join('')}</ul></section>
    <section><h2>Add a faction</h2><form data-form="faction"><div class="row"><input name="new-faction" id="new-faction" aria-label="Name of the new faction" placeholder="Name" autocomplete="off"><button type="submit" class="main">Add</button></div></form></section>`;
}

/** A faction's ground over the years, with the slider's year and the year of the novels. The curve is kept until something changes. */
const curves = new Map<string, { revision: number; d: string }>();
function chart(app: App, book: fac.Book, f: fac.Faction): string {
  const { history: h } = app,
    id = `${f.id}|${h.show}`,
    x = (y: number) => (((y - fac.START) / (fac.END - fac.START)) * 300).toFixed(1);
  let curve = curves.get(id);
  if (curve?.revision !== app.atlas.revision) {
    const top = Math.max(
      12,
      ...(book.holds.filter((o) => o.faction === f.id).length
        ? fac.YEARS.map((y) => fac.reach(book, f.id, y, 'all'))
        : []),
    );
    curve = {
      revision: app.atlas.revision,
      d: `M0 28${fac.YEARS.map((y) => {
        const r = fac.reach(book, f.id, y, h.show);
        return `L${x(y)} ${r ? (25 - Math.sqrt(r / top) * 23).toFixed(1) : 28}`;
      }).join('')}L300 28Z`,
    };
    curves.set(id, curve);
  }
  return `<svg class="curve" viewBox="0 0 300 28" preserveAspectRatio="none" aria-hidden="true"><path d="${curve.d}" fill="${esc(f.color)}"/><path class="curve__novels" d="M${x(fac.NOW)} 0V28"/><path class="curve__now" d="M${x(h.year)} 0V28"/></svg>`;
}

// ---------------------------------------------------------------- what is typed and pressed

/** Show a ground in the panel. */
export function pickGround(app: App, ground: string | null): void {
  const { atlas, history: h } = app;
  h.ground = ground;
  app.redraw();
  if (!ground) return;
  const on = fac.holders(fac.bookOf(atlas), ground, h.year, h.show);
  app.say(
    `${fac.groundName(atlas, ground)} in ${h.year}: ${on.map((o) => `${o.faction.name} (${fac.LEVELS[fac.levelNumber(o.level)].toLowerCase()})`).join(', ') || 'no faction'}.`,
  );
}

/** A field of the panel was changed. */
export function editHistory(app: App, input: HTMLInputElement): void {
  const { atlas, history: h } = app,
    { name, dataset } = input,
    value = input.value.trim(),
    fName = (id: string) => String(atlas.get(keyOf('factions', id))?.name);
  const wrong = (words: string) => {
    app.say(words);
    app.redraw();
  };
  if (name === 'faction') {
    h.faction = value || null;
    h.event = null;
    return app.redraw();
  }
  if (name === 'show') {
    h.show = value as fac.Show;
    return app.redraw();
  }
  if (name === 'ground') return pickGround(app, value || null);
  if ((name === 'level' || name === 'join') && h.ground) {
    const id = name === 'join' ? value : dataset.faction!;
    if (id)
      atlas.commit(
        `${fName(id)} in ${fac.groundName(atlas, h.ground)}, ${h.year}`,
        fac.setLevel(atlas, id, h.ground, h.year, name === 'join' ? 1 : Number(value)),
      );
    return;
  }
  const year = value === '' ? null : Number(value),
    bad = year !== null && (!Number.isInteger(year) || year < 1);
  const outside = year === null || bad || year < fac.START || year > fac.END;
  if (name === 'step-year' || name === 'step-level') {
    const old = Number(dataset.year),
      hold = atlas.get(dataset.key!) as fac.Hold | undefined;
    if (!hold) return;
    if (name === 'step-year' && outside) return wrong(`That is a year from ${fac.START} to ${fac.END}.`);
    if (name === 'step-year' && hold.years.some(([y]) => y === year)) return wrong(`${year} is set already.`);
    const to: fac.Step = name === 'step-year' ? [year!, fac.levelAt(hold.years, old)] : [old, Number(value)];
    return atlas.commit(
      `${fName(hold.faction)} in ${fac.groundName(atlas, hold.ground)}, ${to[0]}`,
      fac.setStep(atlas, dataset.key!, old, to),
    );
  }
  if (name === 'event-year' || name === 'event-text') {
    if (name === 'event-year' && bad) return wrong('That is a year, or nothing.');
    return atlas.commit(
      `Edit an event of ${fName(String(atlas.get(keyOf('events', dataset.event!))?.faction))}`,
      fac.editEvent(atlas, dataset.event!, name === 'event-year' ? { year } : { text: value }),
    );
  }
  if (name === 'base-from' || name === 'base-to') {
    if (bad) return wrong('That is a year, or nothing.');
    return atlas.commit(
      'Edit a base',
      fac.editBase(atlas, dataset.base!, name === 'base-from' ? { from: year } : { to: year }),
    );
  }
  const key = h.faction ? keyOf('factions', h.faction) : '',
    f = key ? atlas.get(key) : undefined;
  if (!f || !name.startsWith('f-')) return;
  const what = name.slice(2);
  if (what === 'note') return atlas.note(key, value);
  if (what === 'name' && !value) return wrong('It needs a name.');
  if (what === 'ruling' && value === 'approved')
    return atlas.commit(`Approve ${f.name}`, fac.approve(atlas, h.faction!));
  atlas.commit(`Edit ${what} of ${f.name}`, { [key]: { ...f, [what]: value } });
}

/** The buttons of the panel, by their data-do. */
export function historyActions(
  app: App,
  map: MapView,
  setYear: (y: number) => void,
): Record<string, (value: string) => void> {
  const { atlas, history: h } = app,
    name = () => String(atlas.get(keyOf('factions', h.faction ?? ''))?.name);
  const top = () => {
    document.querySelector('#panel')!.scrollTop = 0;
  };
  return {
    follow: (id) => {
      h.faction = h.faction === id ? null : id;
      h.event = null;
      app.redraw();
      setTimeout(top);
    },
    ground: (id) => {
      pickGround(app, id);
      map.goTo(fac.groundKey(id));
      setTimeout(top);
    },
    event: (id) => {
      h.event = id || null;
      app.redraw();
    },
    read: (id) => {
      const e = atlas.get(keyOf('events', id));
      if (e) {
        h.faction = String(e.faction);
        h.event = id;
        app.redraw();
      }
    },
    approve: (id) => atlas.commit(`Approve ${name()}`, fac.approve(atlas, id)),
    'approve-event': (id) => atlas.commit(`Approve an event of ${name()}`, fac.editEvent(atlas, id, {})),
    'drop-event': (id) => {
      atlas.commit(`Remove an event of ${name()}`, { [keyOf('events', id)]: null });
      app.say('Removed. Undo brings it back.');
    },
    'drop-base': (id) => {
      atlas.commit(`Remove a base of ${name()}`, { [keyOf('bases', id)]: null });
      app.say('Removed. Undo brings it back.');
    },
    'drop-step': (value) => {
      const cut = value.indexOf(' ');
      atlas.commit(
        `Take a year out of ${name()}`,
        fac.setStep(atlas, value.slice(cut + 1), Number(value.slice(0, cut)), null),
      );
    },
    'drop-faction': () => {
      const n = name();
      atlas.commit(`Remove ${n}`, fac.removeFaction(atlas, h.faction!));
      app.say(`${n} removed. Undo brings it back.`);
    },
    'add-event': () => {
      const made = fac.addEvent(atlas, h.faction!, h.year);
      h.event = made.id;
      atlas.commit(`Add an event to ${name()}`, made.edits);
      setTimeout(() => document.getElementById('event-text')?.focus(), 30);
    },
    'add-base': () =>
      app.arm({
        kind: 'spot',
        words: `Press the place that is ${name()}’s base.`,
        put: (at) => {
          const place = nearest(app, at, map.reach());
          if (!place)
            return app.say('There is no place there. Press one, or put a new one on the map first, in the Add panel.');
          app.arm(null);
          atlas.commit(
            `Base of ${name()} at ${place.name}`,
            atlas.has(keyOf('bases', `${h.faction}@${place.id}`))
              ? {}
              : fac.addBase(h.faction!, String(place.id), h.year, null),
          );
          setYear(h.year);
        },
      }),
  };
}
function nearest(app: App, at: Point, within: number): Item | null {
  let best: Item | null = null,
    far = within;
  for (const [, p] of app.atlas.all('places')) {
    const d = Math.hypot((p.x as number) - at[0], (p.y as number) - at[1]);
    if (d < far) {
      far = d;
      best = p;
    }
  }
  return best;
}
const COLOURS = ['#d9468f', '#5b8c2a', '#3d6fd1', '#c98a1b', '#7a4fc4', '#12939a', '#b5482f', '#7d8b99'];
export function startFaction(app: App, input: HTMLInputElement): void {
  const name = input.value.trim();
  if (!name) return app.say('Give it a name first.');
  const made = fac.addFaction(app.atlas, name, COLOURS[app.atlas.all('factions').length % COLOURS.length]);
  app.history.faction = made.id;
  app.atlas.commit(`Add ${name}`, made.edits);
  app.say(`${name} added. Press a zone or a city to say where they are.`);
}
/** Open the panel on something in the list of changes. */
export function showHistory(app: App, key: Key, setYear: (y: number) => void): void {
  const { atlas, history: h } = app,
    { list, id } = splitKey(key),
    now = atlas.get(key),
    was = atlas.base.get(key),
    it = now ?? was;
  h.faction = list === 'factions' ? id : it ? String(it.faction) : null;
  h.event = list === 'events' && now ? id : null;
  h.ground = list === 'holds' && it ? String(it.ground) : null;
  const steps = (o: Item | undefined) => (o as fac.Hold | undefined)?.years?.map((s) => s.join()) ?? [],
    old = steps(was);
  const year =
    list === 'holds'
      ? Number((steps(now).find((s) => !old.includes(s)) ?? old.find((s) => !steps(now).includes(s)))?.split(',')[0])
      : Number(it?.year ?? it?.from);
  if (year >= fac.START && year <= fac.END) setYear(year);
  else app.redraw();
}
