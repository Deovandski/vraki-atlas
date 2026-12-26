// The last list of the Add panel: what can't be entered from the map yet. Loaded by main.ts after the map.
import { nameOf } from '../../atlas/actions.ts';
import type { Key } from '../../atlas/model.ts';
import { answer, missing, waiting, type Shut } from '../../atlas/shut.ts';
import type { App } from './app.ts';
import { esc } from './draw.ts';
import { add } from './panels.ts';

/** How many of the main list have no answer yet. */
export const count = (app: App): number => waiting(missing(app.atlas, app.second).main);
export const NOTHING = 'Nothing to go into here.';
/** What can't be entered from the map (Deovandski, 2026-12-26: "If something is missing, or unlinked, add it under the
 *  "Add" tab to be resolved"): the answer goes in the saved file, as the note for Claude on that place. */
export function shutPlaces(app: App): string {
  const { main, cities } = missing(app.atlas, app.second),
    left = waiting(main);
  const row = ({ keys, name, why, said, layout }: Shut): string => {
    const id = keys[0].replace(/[^a-z0-9]+/gi, '-'),
      all = esc(keys.join(' '));
    return `<li class="nameless${app.selected && keys.includes(app.selected) ? ' is-shown' : ''}"><label for="inside-${id}"><b>${esc(name)}</b>${why ? `<span>${esc(why)}</span>` : ''}</label><div class="row"><input name="inside" id="inside-${id}" data-keys="${all}" value="${esc(said)}" placeholder="What is inside?" autocomplete="off"><button type="button" class="small" id="shut-${id}" data-do="show-shut" value="${all}" aria-label="Show ${esc(name)}">${keys.length > 1 ? 'Show next' : 'Show'}</button></div>${
      said
        ? ''
        : `<div class="row">${layout ? `<button type="button" class="small" data-do="start" value="${esc(layout)}">Start a layout</button>` : ''}<button type="button" class="small" data-do="nothing" value="${all}" aria-label="${esc(name)}: nothing to go into">Nothing to go into</button></div>`
    }</li>`;
  };
  return `<section><h2>Places that can’t be entered yet <span class="count">${left || ''}</span></h2>
      <p class="quiet">${left ? 'Nothing opens when these are pressed. Say what is inside, start a layout, or say that there is nothing to go into. An answer goes in the saved file, and the ones that have it are at the end.' : 'Everything else on the map opens.'}</p><ul class="list">${main.map(row).join('')}</ul>
      <h3>Buildings in the cities</h3><p class="quiet">Inns, shops and other landmarks with no inside. Press a city to see them.</p>
      <ul class="list">${cities
        .map(({ id, name, all }) => {
          const open = add.city === id;
          return `<li><button type="button" id="city-${esc(id)}" data-do="shut-in" value="${esc(id)}" aria-expanded="${open}"><b>${esc(name)}</b><span>${waiting(all)} of ${all.length} with no answer yet</span></button></li>${open ? all.map(row).join('') : ''}`;
        })
        .join('')}</ul></section>`;
}
/** What is inside was typed there, or that nothing is. */
export function sayInside(app: App, keys: Key[], words: string): void {
  const name = nameOf(app.atlas, keys[0]);
  answer(app.atlas, keys, words);
  app.say(words.trim() ? `Noted for ${name}. It goes in the saved file.` : `The note on ${name} is gone.`);
}
