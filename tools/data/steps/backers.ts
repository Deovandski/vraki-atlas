// The game's own design comes from The-Lenders-of-Vraki, its one source of truth:
//   backers.json      data/backers.json, unchanged (none until that repository has it)
import fs from 'node:fs';
import path from 'node:path';
import { OUT, asked, get, newest } from '../shared.ts';

const GAME_REPO = 'Deovandski/The-Lenders-of-Vraki';
const game = asked('game');

/** The backers, read again at every build. When GitHub can't be reached, the last copy stays. */
async function read(): Promise<unknown[]> {
  const kept = path.join(OUT, 'backers.json'),
    file = 'data/backers.json';
  let text: string | null = null;
  if (game) text = fs.existsSync(path.join(game, file)) ? fs.readFileSync(path.join(game, file), 'utf8') : null;
  else
    try {
      const commit = newest(GAME_REPO);
      const res = await get(`https://raw.githubusercontent.com/${GAME_REPO}/${commit}/${file}`);
      if (res.ok) text = await res.text();
      else if (res.status !== 404) throw new Error(`${file}: ${res.status} ${res.statusText}`);
    } catch (error) {
      if (!fs.existsSync(kept)) throw error;
      console.warn("::warning::The game's repository can't be reached: keeping the last copy of its backers.");
      text = fs.readFileSync(kept, 'utf8');
    }
  fs.mkdirSync(OUT, { recursive: true });
  if (text === null) {
    fs.rmSync(kept, { force: true });
    console.warn(`::warning::${GAME_REPO} has no ${file} yet, so the Backers panel is empty.`);
    return [];
  }
  fs.writeFileSync(kept, text);
  return (JSON.parse(text) as { backers: unknown[] }).backers;
}

let reading: Promise<unknown[]> | undefined;
/** The backers, read once a build: drafts.json has them too. */
export default function backers(): Promise<unknown[]> {
  return (reading ??= read());
}
