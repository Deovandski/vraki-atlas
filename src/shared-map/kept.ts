// What a reader's browser keeps of the shared map, when the page asks for it (`remember` in options.ts): which layers are
// on, and what the ones with a choice show. It goes in local storage under the name that the page gives, and nowhere else.
import { LAYER_IDS } from './options.ts';

export interface Kept {
  layers: Record<string, boolean>;
  danger?: string;
  land?: string;
  creature?: string;
  faction?: string | null;
}
/** What was kept, or nothing. Whatever else lies under that name, such as an older map's, doesn't count. */
export function kept(name: string | undefined, store: () => Storage = () => localStorage): Kept | null {
  if (!name) return null;
  try {
    const it = JSON.parse(store().getItem(name) ?? 'null') as { vraki?: Kept } | null;
    return it?.vraki?.layers ? it.vraki : null;
  } catch {
    return null;
  }
}
export function keep(name: string | undefined, it: Kept, store: () => Storage = () => localStorage): void {
  if (!name) return;
  try {
    store().setItem(name, JSON.stringify({ vraki: it }));
  } catch {
    // a browser that keeps nothing shows the map as the page has it, every time
  }
}
/** The layers that are off: as the page has them, and then as the reader left them. */
export function hiddenNow(usual: Set<string>, was: Kept | null): Set<string> {
  const off = new Set(usual);
  if (was) for (const id of LAYER_IDS) if (id in was.layers) off[was.layers[id] ? 'delete' : 'add'](id);
  return off;
}
