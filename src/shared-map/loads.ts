// How the shared map and the trip planner load what they need: each file once for a page, however many maps are on it.

const loads = new Map<string, Promise<unknown>>();
/** A file, once for each address. One that failed is tried again the next time. */
export function once<T>(address: string, load: () => Promise<T>): Promise<T> {
  const known = loads.get(address);
  if (known) return known as Promise<T>;
  const coming = load();
  loads.set(address, coming);
  coming.catch(() => loads.delete(address));
  return coming;
}
/** A file of the page's own. The map does without one that can't be read. */
export async function own<T>(address: string | undefined): Promise<T | undefined> {
  if (!address) return undefined;
  try {
    return await once(address, async () => {
      const res = await fetch(address, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${address}: ${res.status}`);
      return (await res.json()) as T;
    });
  } catch (error) {
    console.error(error);
    return undefined;
  }
}
/** Where data/ is: the folder beside the one of the script, unless the page says so. */
export const baseOf = (base: string | undefined, script: string): string =>
  (base ?? new URL('..', script).href).replace(/\/$/, '');

/** Styles for a shadow root, read once for every one on the page. */
const sheets = new Map<string, CSSStyleSheet>();
export const styled = (...texts: string[]): CSSStyleSheet[] =>
  texts.map((text) => {
    let sheet = sheets.get(text);
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheet.replaceSync(text);
      sheets.set(text, sheet);
    }
    return sheet;
  });
export const esc = (v: unknown): string => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
