// What every part of tools/data.ts shares: where things are, what was asked for, and how to read a file or fetch one.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
/** Everything the editor opens. */
export const OUT = path.join(ROOT, 'public', 'data');
export const DRAFTS = path.join(ROOT, 'drafts');

/** The word after `--name`, or what the environment says. */
export const asked = (name: string): string | undefined => {
  const at = process.argv.indexOf(`--${name}`);
  return at >= 0 ? process.argv[at + 1] : process.env[name.toUpperCase()];
};
export const json = (file: string): unknown =>
  fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : undefined;
/** The newest commit of a repository's main. */
export const newest = (repo: string): string =>
  execFileSync('git', ['ls-remote', `https://github.com/${repo}`, 'refs/heads/main'], { encoding: 'utf8' }).split(
    /\s/,
  )[0];

/** public/data/index.json: which commit the official map is, which one of HusbandOutWorld its pictures are, and where
 *  each of them went. */
export interface Index {
  repo: string;
  commit: string;
  lore: { repo: string; commit: string };
  pictures: Record<string, { file: string; size: [number, number] }>;
  sketch: { size: [number, number]; tile: number };
}
/** The longest wait before `get()` gives up, in seconds. */
const LONGEST = 64;
/** Fetches from GitHub, and tries again when it's busy (429 or 5xx) or drops the connection: 2, 4, 8, 16, 32
 *  and 64 seconds apart, because it has been busy for longer than half a minute (2026-12-27). */
export async function get(url: string, wait = 2): Promise<Response> {
  let why: unknown;
  try {
    const res = await fetch(url);
    if (wait > LONGEST || (res.status !== 429 && res.status < 500)) return res;
    why = `${res.status} ${res.statusText}`;
  } catch (error) {
    if (wait > LONGEST) throw error;
    why = error;
  }
  console.warn(`GitHub didn't answer (${why}). Trying again in ${wait} seconds.`);
  await new Promise((done) => setTimeout(done, wait * 1000));
  return get(url, wait * 2);
}
