// Checks where the world's roads meet the towns' streets, and writes nothing: every road that reaches a city has a gate
// there (`gates` in drafts/layouts/), and every gate names a road and a street that exist. The build stops when one
// doesn't, so a road that is added or moved in HusbandOutWorld gets its gate here before the map shows it.
import path from 'node:path';
import { gateProblems } from '../../../src/atlas/gates.ts';
import { OUT, json } from '../shared.ts';
import { layouts } from './details.ts';

export default function gates(): void {
  const list = json(path.join(OUT, 'paths.json')) as { paths: Parameters<typeof gateProblems>[1] } | undefined;
  if (!list) return; // an older copy of the official map
  const wrong = gateProblems(layouts as unknown as Parameters<typeof gateProblems>[0], list.paths);
  if (wrong.length) throw new Error(`The gates don't fit the roads:\n${wrong.join('\n')}`);
  console.log(`Every road that reaches a city has a gate there.`);
}
