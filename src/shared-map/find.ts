// Finding something on the map by its name: the box on the map uses it, and so does the trip planner. No page in here, so
// it can be tested.
export interface Found {
  /** What the map opens: 'places/forway', 'water/F1', 'creatures/ambiru', … */
  key: string;
  name: string;
  /** What it is, in the words of the page. */
  what: string;
}
/** Without accents and capitals, so that "cafe" finds "Café". Marks of other scripts stay: there they are letters. */
export const plain = (words: string): string =>
  words
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

/** The best first: the whole name, how it starts, how a word in it starts, and anywhere in it. */
export function find(all: readonly Found[], words: string, most = 8): Found[] {
  const want = plain(words);
  if (!want) return [];
  const rank = (name: string): number => {
    const has = plain(name),
      at = has.indexOf(want);
    return at < 0 ? 9 : has === want ? 0 : !at ? 1 : /[\s'’(-]/.test(has[at - 1]) ? 2 : 3;
  };
  return all
    .map((it, n) => ({ it, n, by: rank(it.name) }))
    .filter(({ by }) => by < 9)
    .sort((a, b) => a.by - b.by || a.it.name.length - b.it.name.length || a.n - b.n)
    .slice(0, most)
    .map(({ it }) => it);
}
