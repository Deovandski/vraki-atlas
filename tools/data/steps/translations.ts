// The glossaries for the Translations page, one file for each language, without what is only Behind The Scenes. Other
// projects read translations/ itself (translations/README.md).
//   translations/<code>.json   { glossary, hidden: how many entries are left out }
import fs from 'node:fs';
import path from 'node:path';
import { shown } from '../../../src/translations/translations.ts';
import { translations } from '../../translations.ts';
import { OUT } from '../shared.ts';

export default function glossaries(): void {
  const out = path.join(OUT, 'translations'),
    { glossaries, behind } = translations();
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const [code, g] of Object.entries(glossaries))
    fs.writeFileSync(path.join(out, `${code}.json`), JSON.stringify(shown(g, behind)));
  console.log(`public/data/translations/: ${Object.keys(glossaries).length} languages.`);
}
