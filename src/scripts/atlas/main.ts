// Starts the editor on the home page: loads the map, puts back what this browser remembers, and joins the map, the
// panels and the buttons together. Loaded by src/pages/index.astro.
import * as act from '../../atlas/actions.ts';
import { Atlas, checkFile, keyOf, layoutList, splitKey, type Item, type Key, type Layout } from '../../atlas/model.ts';
import { changeRows } from '../../atlas/words.ts';
import type { App, Official, World } from './app.ts';
import { esc } from './draw.ts';
import { MapView } from './map.ts';
import * as panels from './panels.ts';

const $ = <T extends Element = HTMLElement>(q: string): T => document.querySelector<T>(q)!;
const root = $('#atlas'), svg = $<SVGSVGElement>('#map'), said = $('#said'), where = $('#where');
const WORK = 'vraki-atlas-work', LOOK = 'vraki-atlas-look'; // local storage; both are in PRIVACY.md
const base = document.documentElement.dataset.base ?? '';

start().catch((error: unknown) => {
  console.error(error);
  said.textContent = `The map could not be loaded: ${error instanceof Error ? error.message : String(error)}. Reload the page to try again.`;
  root.classList.add('has-failed');
});

async function start(): Promise<void> {
  const get = async <T>(file: string): Promise<T> => {
    const res = await fetch(`${base}/data/${file}`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    return res.json() as Promise<T>;
  };
  const [official, world, drafts] = await Promise.all([get<Official>('index.json'), get<World>('world-map.json'),
    get<{ zones: { zones: Item[] }; layouts: Layout[]; unplaced: Item[] }>('drafts.json')]);
  const atlas = new Atlas({ world, zones: drafts.zones, layouts: drafts.layouts, unplaced: drafts.unplaced }, official.commit);

  let panel = 'layers';
  // Redrawing the panel replaces its fields and buttons, so it waits until the key or the press that changed something
  // is over: Tab has moved to the next field, and a button pressed right after typing still gets its press.
  let due = false, pressing = false;
  const flush = (): void => { if (due && !pressing) { due = false; draw(); } };
  const app: App = {
    atlas, world, official, base, view: 'world', selected: null, corner: null, armed: null,
    hidden: new Set(['zones', 'roads']), background: 'plain', zoneBy: 'kind', year: null,
    select(key, how = {}) {
      if (key !== app.selected) app.corner = null;
      app.selected = key;
      if (key && how.panel !== false) openPanel('selected', !narrow());
      app.redraw();
      if (key && how.go) map.goTo(key);
    },
    open(view) {
      if (view !== 'world' && !atlas.frame(view)) view = 'world';
      app.view = view;
      app.selected = null; app.corner = null; app.armed = null; app.year = null;
      const hash = view === 'world' ? '' : `#${view}`;
      if (location.hash !== hash) history.pushState(null, '', location.pathname + location.search + hash);
      if (panel === 'selected') panel = 'layers';
      app.redraw();
      app.say(view === 'world' ? 'The world map.' : `The layout of ${act.nameOfLayout(atlas, view)}.`);
    },
    arm(armed) { app.armed = armed; app.corner = null; if (armed && narrow()) root.classList.remove('is-open'); app.redraw(); if (armed) svg.focus({ preventScroll: true }); },
    say(words) { said.textContent = words; },
    redraw() { due = true; if (!pressing) setTimeout(flush); },
  };

  // ---- what this browser remembers
  try {
    const look = JSON.parse(localStorage.getItem(LOOK) ?? '{}') as { hidden?: string[]; background?: App['background']; zoneBy?: string };
    if (Array.isArray(look.hidden)) app.hidden = new Set(look.hidden);
    if (look.background) app.background = look.background;
    if (look.zoneBy) app.zoneBy = look.zoneBy;
  } catch { /* nothing saved, or a private window */ }
  let trouble = '';
  try {
    const kept = localStorage.getItem(WORK);
    if (kept) { const file: unknown = JSON.parse(kept); checkFile(file); atlas.load(file); atlas.forgetSteps(); }
  } catch (error) { trouble = `Your saved work could not be opened (${error instanceof Error ? error.message : 'damaged'}). It is still in this browser until you change something.`; }

  const map = new MapView(svg, app);
  let saving = 0;
  const keep = (): void => {
    clearTimeout(saving); saving = 0;
    try {
      const file = atlas.toFile();
      if (file.changes.length) localStorage.setItem(WORK, JSON.stringify(file)); else localStorage.removeItem(WORK);
    } catch { app.say('This browser can’t keep your work. Save the JSON file before you close the page.'); }
  };
  atlas.onchange = () => {
    // What was selected may be gone, or a layout may have been taken back.
    if (app.selected && !atlas.has(app.selected)) { app.selected = null; app.corner = null; }
    if (app.view !== 'world' && !atlas.frame(app.view)) app.open('world');
    clearTimeout(saving);
    saving = window.setTimeout(keep, 250);
    app.redraw();
  };
  addEventListener('pagehide', () => { if (saving) keep(); });
  // Another tab changed the map: show its work, so the two never overwrite each other.
  addEventListener('storage', (e) => {
    if (e.key !== WORK) return;
    try {
      const file: unknown = e.newValue ? JSON.parse(e.newValue) : { format: 'vraki-atlas', version: 1, changes: [] };
      checkFile(file);
      atlas.replaceWith(file);
      clearTimeout(saving); saving = 0;
      app.say('Another tab changed the map, and this one now shows the same.');
    } catch { /* not ours */ }
  });

  // ---- panels
  const narrow = (): boolean => matchMedia('(max-width: 860px)').matches;
  const views: Record<string, (app: App, el: HTMLElement) => void> = { layers: panels.layersPanel, add: panels.addPanel, selected: panels.selectedPanel, changes: panels.changesPanel };
  function openPanel(id: string, open = true): void {
    panel = id;
    if (open) root.classList.add('is-open');
    draw();
  }
  function draw(): void {
    map.draw();
    const el = $('#panel'), active = document.activeElement as HTMLInputElement | null, held = active && el.contains(active) ? active.id : '', scroll = el.scrollTop, same = el.dataset.panel === panel;
    views[panel](app, el);
    el.dataset.panel = panel;
    el.scrollTop = same ? scroll : 0;
    if (held && same) document.getElementById(held)?.focus({ preventScroll: true });
    for (const tab of root.querySelectorAll<HTMLButtonElement>('[role="tab"]')) {
      tab.setAttribute('aria-selected', String(tab.dataset.panel === panel));
      tab.tabIndex = tab.dataset.panel === panel ? 0 : -1;
    }
    $('#panel').setAttribute('aria-labelledby', `tab-${panel}`);
    $('#n-changes').textContent = String(changeRows(atlas).length || '');
    $('#n-waiting').textContent = String(atlas.all('unplaced').length || '');
    const undo = $<HTMLButtonElement>('[data-do="undo"]'), redo = $<HTMLButtonElement>('[data-do="redo"]');
    undo.disabled = !atlas.canUndo; redo.disabled = !atlas.canRedo;
    undo.title = atlas.canUndo ? `Undo: ${atlas.canUndo}` : 'Nothing to undo'; redo.title = atlas.canRedo ? `Redo: ${atlas.canRedo}` : 'Nothing to redo';
    drawViews();
    const banner = $('#banner');
    banner.hidden = !app.armed;
    if (app.armed) {
      $('#banner-words').textContent = app.armed.words;
      $('[data-do="finish"]').hidden = app.armed.kind !== 'shape';
    }
  }
  /** The list of maps: the world, then every place with a layout. */
  function drawViews(): void {
    const select = $<HTMLSelectElement>('#view');
    const rows = atlas.layouts().map((id) => ({ id, name: act.nameOfLayout(atlas, id), kind: String(atlas.get(keyOf(`layout:${id}/head`, id))?.kind) }));
    const group = (title: string, kinds: string[]) => {
      const mine = rows.filter((r) => kinds.includes(r.kind)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
      return mine.length ? `<optgroup label="${title}">${mine.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join('')}</optgroup>` : '';
    };
    const markup = `<option value="world">World map</option>${group('Cities', ['city'])}${group('Villages', ['village', 'poi'])}${group('Unnamed villages', ['unnamed'])}`;
    if (select.dataset.markup !== markup) { select.innerHTML = markup; select.dataset.markup = markup; }
    select.value = app.view;
  }

  // ---- everything that is pressed
  const actions: Record<string, (value: string) => void> = {
    undo: () => atlas.undo(), redo: () => atlas.redo(),
    in: () => map.zoomBy(1.6), out: () => map.zoomBy(1 / 1.6), fit: () => map.fit(),
    toggle: () => { root.classList.toggle('is-open'); $('[data-do="toggle"]').setAttribute('aria-expanded', String(root.classList.contains('is-open'))); },
    cancel: () => app.arm(null),
    finish: () => { if (app.armed?.kind === 'shape') app.armed.finish(app.armed.points); },
    world: () => app.open('world'),
    open: (id) => app.open(id),
    start: (id) => { atlas.commit(`Start the layout of ${id}`, act.startLayout(atlas, id)); app.open(id); openPanel('add'); },
    year: () => { app.year = null; app.redraw(); },
    place: (key) => panels.placeWaiting(app, key),
    'world-spot': (key) => { app.open('world'); app.select(key, { go: true }); },
    corner: () => { map.removeCorner(); },
    back: () => { if (app.selected) atlas.takeBack([app.selected]); },
    remove: () => remove(),
    go: (key) => go(key),
    'undo-one': (keys) => { atlas.takeBack(keys.split(' ')); app.say('Taken back. Undo brings it back again.'); },
    save: () => save(),
    copy: () => { navigator.clipboard.writeText(JSON.stringify(atlas.toFile(), null, 1)).then(() => app.say('Copied. Paste it in the project chat.'), () => app.say('The browser refused to copy. Save the file instead.')); },
    load: () => $<HTMLInputElement>('#file').click(),
    clear: () => $<HTMLDialogElement>('#clear').showModal(),
  };
  root.addEventListener('click', (e) => {
    const el = (e.target as Element).closest<HTMLButtonElement>('[data-do]');
    if (el) { actions[el.dataset.do!]?.(el.value); return; }
    const tab = (e.target as Element).closest<HTMLElement>('[role="tab"]');
    if (!tab) return;
    const again = tab.dataset.panel === panel && root.classList.contains('is-open') && narrow();
    if (again) root.classList.remove('is-open'); else openPanel(tab.dataset.panel!);
  });
  $('[role="tablist"]').addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const tabs = [...root.querySelectorAll<HTMLElement>('[role="tab"]')], next = tabs.at((tabs.findIndex((t) => t.dataset.panel === panel) + step) % tabs.length)!;
    e.preventDefault();
    openPanel(next.dataset.panel!);
    next.focus();
  });

  function remove(): void {
    const key = app.selected;
    if (!key) return;
    const why = act.keeps(atlas, key);
    if (why) { app.say(why); return; }
    const name = act.nameOf(atlas, key);
    atlas.commit(`Remove ${name}`, act.remove(atlas, key));
    app.say(`${name} removed. Undo brings it back.`);
  }
  /** Go to where a change was made. */
  function go(key: Key): void {
    const l = layoutList(splitKey(key).list), item = atlas.get(key) ?? atlas.base.get(key);
    const view = l ? l.place : key.startsWith('notes/') ? String(item?.view ?? 'world') : 'world';
    if (app.view !== view) app.open(view);
    if (key.startsWith('zones/')) app.hidden.delete('zones');
    if (key.startsWith('circles/')) app.hidden.delete('roads');
    if (atlas.has(key) && !key.startsWith('unplaced/') && l?.part !== 'head') app.select(key, { go: true });
    else app.redraw();
  }
  function save(): void {
    const file = atlas.toFile(), day = new Date(), two = (n: number) => String(n).padStart(2, '0');
    const name = `vraki-atlas-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}-${two(day.getHours())}${two(day.getMinutes())}.json`;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 1) + '\n'], { type: 'application/json' }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    app.say(`Saved ${name}. Drop it in the project chat to make it official. Your changes stay here too.`);
  }
  $<HTMLInputElement>('#file').addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement, file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const read: unknown = JSON.parse(await file.text());
      checkFile(read);
      atlas.load(read, `Open ${file.name}`);
      openPanel('changes');
      app.say(`Opened ${file.name}: ${read.changes.length} change${read.changes.length === 1 ? '' : 's'} on top of yours. Undo takes them off again.`);
    } catch (error) { app.say(error instanceof SyntaxError ? 'That is not a JSON file.' : (error as Error).message); }
  });
  $<HTMLDialogElement>('#clear').addEventListener('close', (e) => {
    const dialog = e.target as HTMLDialogElement;
    if (dialog.returnValue === 'yes') { atlas.takeBack(atlas.changes().map((c) => c.key)); app.say('Back to the official map. Undo brings your changes back until you close the page.'); }
    dialog.returnValue = '';
  });

  // ---- everything that is typed or ticked
  const el = $('#panel');
  el.addEventListener('pointerdown', () => { pressing = true; });
  for (const over of ['pointerup', 'pointercancel']) addEventListener(over, () => setTimeout(() => { pressing = false; flush(); }), { capture: true });
  el.addEventListener('submit', (e) => { e.preventDefault(); panels.startAdding(app); });
  el.addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement;
    if (panel === 'add' && input.name in panels.add && input.tagName === 'INPUT') {
      panels.add[input.name as 'name'] = input.value;
      if (input.name === 'find') { const at = input.selectionStart; draw(); $<HTMLInputElement>('#f-find').setSelectionRange(at, at); }
    }
  });
  el.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement, { name, value } = input;
    if (panel === 'add') {
      if (name in panels.add) panels.add[name as 'name'] = value;
      if (name === 'type') { panels.add.kind = ''; app.redraw(); }
      return;
    }
    if (panel === 'selected') return panels.editField(app, map, name, input);
    if (name === 'zone-name') return panels.renameZone(app, input);
    if (name === 'layer') { if (input.checked) app.hidden.delete(value); else app.hidden.add(value); }
    else if (name === 'background') app.background = value as App['background'];
    else if (name === 'zoneBy') app.zoneBy = value;
    else if (name === 'year') { const y = parseInt(value, 10); app.year = Number.isFinite(y) ? y : null; }
    try { localStorage.setItem(LOOK, JSON.stringify({ hidden: [...app.hidden], background: app.background, zoneBy: app.zoneBy })); } catch { /* only a convenience */ }
    app.redraw();
  });
  $<HTMLSelectElement>('#view').addEventListener('change', (e) => app.open((e.target as HTMLSelectElement).value));
  addEventListener('popstate', () => app.open(decodeURIComponent(location.hash.slice(1)) || 'world'));

  // ---- find a place
  const find = $<HTMLInputElement>('#find'), found = $('#found');
  const search = (): void => {
    const q = find.value.trim().toLowerCase();
    const hits = !q ? [] : [...atlas.all('places'), ...atlas.all('zones'), ...atlas.all('unplaced')].map(([key, it]) => ({ key, name: String(it.name), it, at: String(it.name).toLowerCase().indexOf(q) }))
      .filter((h) => h.at >= 0).sort((a, b) => a.at - b.at || a.name.localeCompare(b.name)).slice(0, 12);
    const circle = /^\d+$/.test(q) && atlas.has(`circles/${q}`) ? [{ key: `circles/${q}`, name: `Road circle ${q}`, it: atlas.get(`circles/${q}`)! }] : [];
    const kind = (h: { key: Key; it: Item }) => (h.key.startsWith('zones/') ? 'Zone' : h.key.startsWith('unplaced/') ? 'Waiting for a spot' : h.key.startsWith('circles/') ? 'Road circle' : `${act.PLACE_KINDS[h.it.kind as 'city'] ?? 'Place'}${h.it.in ? ` in ${act.nameOf(atlas, `places/${h.it.in}`)}` : ''}`);
    found.innerHTML = [...circle, ...hits].map((h) => `<li><button type="button" value="${esc(h.key)}"><b>${esc(h.name)}</b><span>${esc(kind(h))}</span></button></li>`).join('') || (q ? '<li class="quiet">Nothing by that name.</li>' : '');
    found.hidden = !q;
  };
  find.addEventListener('input', search);
  find.addEventListener('focus', search);
  find.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') found.querySelector('button')?.click();
    if (e.key === 'ArrowDown') { e.preventDefault(); found.querySelector('button')?.focus(); }
  });
  found.addEventListener('click', (e) => {
    const key = (e.target as Element).closest('button')?.value;
    if (!key) return;
    found.hidden = true; find.value = '';
    if (key.startsWith('unplaced/')) { openPanel('add'); panels.placeWaiting(app, key); } else go(key);
  });
  document.addEventListener('pointerdown', (e) => { if (!(e.target as Element).closest('.find')) found.hidden = true; });

  // ---- keys
  svg.addEventListener('keydown', (e) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], step = e.shiftKey ? 10 : 1;
    if (by && !e.ctrlKey && !e.metaKey && map.nudge(by[0] * step, by[1] * step)) e.preventDefault();
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      if (app.armed?.kind === 'shape') { app.armed.points.pop(); app.redraw(); } else if (!map.removeCorner()) remove();
    } else if (e.key === 'Enter' && app.armed?.kind === 'shape') actions.finish('');
  }, { capture: true });
  addEventListener('keydown', (e) => {
    const typing = (e.target as Element).closest?.('input, textarea, select, dialog');
    if (e.key === 'Escape' && !(e.target as Element).closest?.('dialog')) {
      if (!found.hidden) { found.hidden = true; return; }
      if (app.armed) app.arm(null); else if (!typing) app.select(null);
    }
    if (typing || !(e.ctrlKey || e.metaKey)) return;
    const key = e.key.toLowerCase();
    if (key === 'z') { e.preventDefault(); if (e.shiftKey) atlas.redo(); else atlas.undo(); }
    if (key === 'y') { e.preventDefault(); atlas.redo(); }
  });

  map.onhover = (at) => {
    if (!at) { where.textContent = ''; return; }
    const units = app.view !== 'world' && atlas.frame(app.view)?.space === 'local' ? ' m' : '';
    where.textContent = `x ${Math.round(at[0])}${units}, y ${Math.round(at[1])}${units}`;
  };
  if (narrow()) root.classList.remove('is-open');
  root.classList.add('is-ready');
  const asked = decodeURIComponent(location.hash.slice(1));
  if (asked && atlas.frame(asked)) app.open(asked); else draw();
  app.say(trouble || (atlas.changes().length ? 'Your changes from last time are here.' : 'Press something to select it. Drag it to move it.'));
}
