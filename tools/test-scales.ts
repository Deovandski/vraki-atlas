// How large every town is (npm test): each layout has a scale in metres, and says where it comes from. Vraki-Wanderer can't
// open a place without one.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Layout } from '../src/atlas/model.ts';

const DIR = path.join(path.dirname(path.dirname(fileURLToPath(import.meta.url))), 'drafts/layouts');

test('every layout says how large it is, and why', () => {
  const missing: string[] = [];
  for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.json'))) {
    const { frame } = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8')) as Layout & {
      frame: { metres_per_unit?: number | null; scale_basis?: string | null };
    };
    if (!((frame.metres_per_unit ?? 0) > 0) || !frame.scale_basis) missing.push(file);
  }
  assert.deepEqual(
    missing,
    [],
    'a layout needs frame.metres_per_unit and frame.scale_basis (drafts/layouts/README.md)',
  );
});
