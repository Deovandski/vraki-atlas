// How dangerous the ground is, and what a traveller meets (danger/README.md), worked out by tools/danger.ts:
//   danger.json       the rules and the ground under every road circle, for the editor
//   danger-years.json every level year by year, for the games
import fs from 'node:fs';
import path from 'node:path';
import { dangerData } from '../../danger.ts';
import { OUT } from '../shared.ts';

export default function danger(): void {
  const { page, years } = dangerData();
  fs.writeFileSync(path.join(OUT, 'danger.json'), JSON.stringify(page));
  fs.writeFileSync(path.join(OUT, 'danger-years.json'), JSON.stringify(years));
}
