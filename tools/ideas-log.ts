// The white paper's ideas log: one small file per topic or issue in docs/white-paper/ideas/ (see its README.md).
//
//   node tools/ideas-log.ts           print the whole log, in date order (Markdown)
//   node tools/ideas-log.ts --check   exit 1 if a file is malformed or a link in the white paper goes nowhere (CI)
//
// Copied from The Lenders of Vraki (tools/ideas-log.ts), which ported it from Sinoi the Fisherman: a fix goes to all
// three. It also checks that every chapter starts the way husbandoutworld.com reads it. One file per topic keeps open
// pull requests off each other's lines.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PAPER = path.join(ROOT, 'docs', 'white-paper');
const FOLDER = path.join(PAPER, 'ideas');
const HEADER = '| Date | Idea | From | Status | Why | Where |';
const RULE = '| --- | --- | --- | --- | --- | --- |';
const STATUSES = ['Decided', 'Proposed', 'Open', 'Replaced', 'Cut'];
const NAME = /^\d{4}-\d{2}-\d{2}-[a-z0-9][a-z0-9-]*\.md$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A table row's cells; `\|` inside a cell isn't a separator. */
const cells = (row: string) =>
  row
    .trim()
    .split(/(?<!\\)\|/)
    .slice(1, -1)
    .map((c) => c.trim());
const read = (file: string) => fs.readFileSync(file, 'utf8');
const files = () =>
  fs
    .readdirSync(FOLDER)
    .filter((f) => f.endsWith('.md') && f !== 'README.md')
    .sort();
/** Every table line except the header and the rule, so a row with a broken date is still checked. */
const rowsOf = (text: string) => text.split('\n').filter((l) => l.startsWith('|') && l !== HEADER && l !== RULE);

function check(): string[] {
  const problems: string[] = [];
  for (const name of files()) {
    const text = read(path.join(FOLDER, name));
    if (!NAME.test(name)) problems.push(`ideas/${name}: name it YYYY-MM-DD-<slug>.md (lower case)`);
    if (!text.includes(`${HEADER}\n${RULE}`)) problems.push(`ideas/${name}: missing the table header: ${HEADER}`);
    const rows = rowsOf(text);
    if (!rows.length) problems.push(`ideas/${name}: no rows`);
    for (const row of rows) {
      const c = cells(row);
      if (c.length !== 6) problems.push(`ideas/${name}: a row has ${c.length} cells, not 6: ${row.slice(0, 60)}…`);
      else if (!DATE.test(c[0])) problems.push(`ideas/${name}: bad date "${c[0]}"`);
      else if (!STATUSES.includes(c[3]))
        problems.push(`ideas/${name}: status "${c[3]}" isn't one of ${STATUSES.join(', ')}`);
    }
  }
  // Every chapter: "# 01. Title", its status in italics, then what it's about. And a line in the README's table.
  const readme = read(path.join(PAPER, 'README.md'));
  for (const name of fs.readdirSync(PAPER).filter((f) => f.endsWith('.md') && f !== 'README.md')) {
    const number = /^(\d\d)-/.exec(name)?.[1];
    const start = number ? `# ${number}\\. [^\n]+` : '# [^\n]+';
    if (!new RegExp(`^${start}\n\n\\*Status: [^\n]+\\*\n\n[A-Z]`).test(read(path.join(PAPER, name))))
      problems.push(`${name}: start with the title, a line "*Status: …*", and a paragraph that says what it's about`);
    if (!readme.includes(`](${name})`)) problems.push(`${name}: not in the table of README.md`);
  }
  // Links between the paper's own files.
  for (const rel of fs.readdirSync(PAPER, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.md'))) {
    const file = path.join(PAPER, rel);
    const text = read(file).replace(/```[\s\S]*?```/g, '');
    for (const [, link] of text.matchAll(/\]\(<?([^)\s>]+)/g)) {
      if (/^(https?:|#)/.test(link)) continue;
      if (!fs.existsSync(path.resolve(path.dirname(file), link.split('#')[0])))
        problems.push(`${rel}: broken link ${link}`);
    }
    // husbandoutworld.com copies the chapters with the pictures in img/, and it has the city views already. Any other
    // picture stops that copy (tools/white_papers.py there), and then no chapter reaches the website.
    for (const [, link] of text.matchAll(/!\[[^\]]*\]\(<?([^)\s>]+)/g))
      if (!/^img\/[a-z0-9-]+\.(png|jpg|webp)$/.test(link) && !link.startsWith('../../views/'))
        problems.push(`${rel}: the picture ${link} has to be in img/, or be one of the city views`);
  }
  return problems;
}

function fullLog(): string {
  const rows = files().flatMap((name) => rowsOf(read(path.join(FOLDER, name))));
  // The files' links go up a folder; from docs/white-paper/ they don't. The sort is stable, so a day keeps its order.
  const fixed = rows.map((r) => r.replaceAll('](../', ']('));
  return [HEADER, RULE, ...fixed.sort((a, b) => cells(a)[0].localeCompare(cells(b)[0]))].join('\n');
}

if (process.argv.includes('--check')) {
  const problems = check();
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log(`White paper OK: ${files().length} files in ideas/, and no broken links.`);
} else {
  console.log(fullLog());
}
