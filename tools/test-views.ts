// The city views without a screen: what a layout becomes, and what a game counts on. Run with `npm test`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { Layout, Point } from '../src/atlas/model.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';
import { CELL, GROUND, SIZE, pixelView, type Looks, type ViewData } from '../src/atlas/pixel/view.ts';
import { png } from './png.ts';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const looks = JSON.parse(fs.readFileSync(path.join(ROOT, 'drafts/pixel.json'), 'utf8')) as Looks;
const scenery = new Scenery(JSON.parse(fs.readFileSync(path.join(ROOT, 'drafts/scenery.json'), 'utf8')) as { rows: string[] });
const layout = (id: string) => JSON.parse(fs.readFileSync(path.join(ROOT, 'drafts/layouts', `${id}.json`), 'utf8')) as Layout;
const made = fs.readdirSync(path.join(ROOT, 'views')).filter((f) => f.endsWith('.json') && f !== 'types.json').map((f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'views', f), 'utf8')) as ViewData & { pictures: Record<string, { file: string }> });
const open = (rows: string[]) => rows.map((r) => r.replace(/(\d+)(\w)/g, (_, n: string, l: string) => l.repeat(Number(n))));

test('the same layout always gives the same picture and data', () => {
  const a = pixelView(layout('sandwich'), looks, scenery), b = pixelView(layout('sandwich'), looks, scenery);
  assert.deepEqual(a.data, b.data);
  assert.deepEqual(a.picture.px, b.picture.px);
});

test('a moved spot moves in the view, and stays the same spot', () => {
  const l = layout('sandwich'), before = pixelView(l, looks, scenery).data;
  const spot = (l.places as { id: string; kind: string; at: Point }[]).find((p) => p.kind === 'camp')!;
  spot.at = [spot.at[0] + 40, spot.at[1]];
  const after = pixelView(l, looks, scenery).data, at = (v: ViewData) => v.points.find((p) => p.id === spot.id)!.at;
  assert.ok(at(after)[0] - at(before)[0] > 20, 'it went to the right');
});

test('a layout with nothing in it still gives a view', () => {
  const { data } = pixelView({ format: 1, id: 'new', name: null, kind: 'village', status: 'draft', frame: { space: 'local', bounds: [-230, -230, 230, 230] }, ground: [], ways: [], walls: [], districts: [], buildings: [], places: [], exits: [] }, looks);
  assert.equal(data.points.length, 0);
});

test('every named place has a view with a pixel picture', () => {
  const ids = fs.readdirSync(path.join(ROOT, 'drafts/layouts')).filter((f) => f.endsWith('.json') && !f.startsWith('unnamed-')).map((f) => f.slice(0, -5)).sort();
  assert.deepEqual(made.map((v) => v.id).sort(), ids);
  for (const v of made) assert.ok(fs.existsSync(path.join(ROOT, 'views', v.pictures.pixel.file)), v.id);
});

test('every spot is on the picture and can be pressed by itself', () => {
  for (const v of made) for (const [i, p] of v.points.entries()) {
    assert.ok(p.at[0] >= 20 && p.at[0] <= SIZE[0] - 20 && p.at[1] >= 40 && p.at[1] <= SIZE[1] - 10, `${v.id} ${p.id} is at ${p.at}`);
    for (const q of v.points.slice(0, i)) assert.ok(Math.abs(p.at[0] - q.at[0]) >= 22 || Math.abs(p.at[1] - q.at[1]) >= 20, `${v.id}: ${p.id} is on ${q.id}`);
  }
});

test('nothing stands in the water', () => {
  for (const v of made) {
    const rows = open(v.walk);
    for (const p of v.points) assert.notEqual(rows[Math.floor((p.at[1] - 1) / CELL)][Math.floor(p.at[0] / CELL)], 'w', `${v.id}: ${p.id} is in the water at ${p.at}`);
  }
});

test('a boat leaves over water, and nobody walks into the sea', () => {
  for (const v of made) for (const e of v.exits) {
    const rows = open(v.walk), cells = [0, 1, 2, 3, 4].flatMap((n) => [-n, n]).map((n) => rows[Math.min(99, Math.max(0, Math.floor(e.at[1] / CELL) + n))]).join('');
    if (e.kind === 'boat') assert.ok(cells.includes('w'), `${v.id}: ${e.id}`);
  }
});

test('the ground covers the whole picture, in letters the games know', () => {
  for (const v of made) {
    const rows = open(v.walk);
    assert.equal(rows.length, SIZE[1] / CELL);
    for (const r of rows) { assert.equal(r.length, SIZE[0] / CELL, v.id); assert.ok([...r].every((c) => c in GROUND), v.id); }
  }
});

test('things in drafts/pixel.json are in a layout', () => {
  const spots = new Set(made.flatMap((v) => v.points.map((p) => p.id)));
  for (const id of Object.keys(looks.things)) assert.ok(id.includes('/') || spots.has(id), id);
  for (const id of Object.keys(looks.places)) assert.ok(made.some((v) => v.id === id), id);
});

test('a picture is written with a palette', () => {
  const file = png(new Uint32Array([0xff0000, 0x00ff00, 0x0000ff, 0xff0000]), 2, 2);
  assert.equal(file.subarray(1, 4).toString(), 'PNG');
  assert.equal(file[25], 3);
});

test("every spot is inside its layout's frame, so the editor shows it when the layout opens", () => {
  for (const { id } of made) {
    const l = layout(id), box = l.frame.bounds;
    if (!box) continue;
    for (const p of l.places as { id: string; at: Point }[]) assert.ok(p.at[0] >= box[0] && p.at[0] <= box[2] && p.at[1] >= box[1] && p.at[1] <= box[3], `${id}: ${p.id}`);
  }
});
