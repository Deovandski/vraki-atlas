// The official map and the travel rules in world/ (npm test): the real files fit together, and a mistake is found.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { worldProblems } from '../src/world/check.ts';
import { stretches } from '../src/world/paths.ts';
import type { WorldFiles } from '../src/world/types.ts';
import { WORLD, problems, worldFiles } from './world.ts';

/** What the checks say after `change` was made to the real files. */
function after(change: (files: WorldFiles) => void): string {
  const files = structuredClone(worldFiles());
  change(files);
  return worldProblems(files, stretches(files.world, files.travel, files.zones.zones)).join('\n');
}

test('the files in world/ fit together, and paths.json is up to date', () => {
  assert.deepEqual(problems(), []);
});

test('who may go along a path follows from the roads and the travel rules', () => {
  const { world, travel, zones } = worldFiles(),
    paths = stretches(world, travel, zones.zones);
  const last = world.routes.find((r) => r.from === 'cruro' || r.to === 'cruro')!,
    end = paths.find((p) => p.roads.includes([last.from, last.to].join('~')))!;
  assert.ok(end.who.includes('private') && !end.who.includes('shared'), 'no Shared Boat goes to Cruro');
  assert.ok(paths.filter((p) => p.on === 'air').every((p) => String(p.who) === 'winga'));
  assert.deepEqual(
    paths.filter((p) => travel.ashore.includes(p.id)).map((p) => p.on),
    travel.ashore.map(() => 'land'),
  );
});

test('a border moved in one zone only is found', () => {
  const said = after(({ zones }) => {
    zones.zones[0].shapes[0][0] = [1234, 567];
  });
  assert.match(said, /neighbours must share every point/);
});

test('names that nothing has are found', () => {
  assert.match(
    after(({ habitats }) => habitats.areas.find((a) => a.zones)!.zones!.push('nowhere')),
    /there is no zone "nowhere"/,
  );
  assert.match(
    after(({ travel }) => travel.private_only.places.push('nowhere')),
    /private_only names nowhere/,
  );
  assert.match(
    after(({ travel }) => travel.fares.main_roads.push(['sanbi', 'gandew'])),
    /a road from sanbi to gandew/,
  );
  assert.match(
    after(({ world }) => void (world.small_roads[0].to = 'nowhere')),
    /The small road to .* from nowhere/,
  );
});

test('a flight to a place that nobody drew, and a road by a circle that is gone, are named', () => {
  assert.throws(
    () => after(({ world }) => void (world.circles = world.circles.filter((c) => c.id !== 49))),
    /goes by 49, which isn't on the map/,
  );
  assert.throws(() => after(({ travel }) => travel.winga_mail.flights.push(['sanbi', 'nowhere'])), /flight .* nowhere/);
});

test('the stops of a ferry are places on the map', () => {
  assert.match(
    after(({ travel }) => travel.crossings.find((c) => c.runs)!.runs!.stops[0].push('nowhere')),
    /Deltacross ferry names nowhere/,
  );
});

test('the rules of Winga mail are held against the map', () => {
  assert.match(
    after(({ travel }) => void travel.winga_mail.open_ocean.pop()),
    /"open_ocean" of winga_mail should be/,
  );
  assert.match(
    after(
      ({ travel }) =>
        void (travel.winga_mail.rest_stops = travel.winga_mail.rest_stops.filter((r) => r.kind !== 'tower')),
    ),
    /without a rest stop/,
  );
});

test('the calendar and the catches are held against the rest', () => {
  assert.match(
    after(({ calendar }) => void calendar.months[1].days--),
    /no whole number of weeks/,
  );
  assert.match(
    after(({ creatures }) => void (creatures.creatures[0].name = 'Aaa')),
    /Aaa: habitats.json has no creature of that name/,
  );
  assert.match(
    after(({ creatures }) => void creatures.creatures[0].cm.reverse()),
    /55 to 25 is not a range/,
  );
  assert.match(
    after(({ creatures }) => void (creatures.creatures[0].seasons = { autumn: 2 })),
    /"autumn" 2 is not a season/,
  );
});

test('the months that the seasons carry for the games are the calendar’s', () => {
  const { months } = JSON.parse(fs.readFileSync(path.join(WORLD, '..', 'seasons', 'seasons.json'), 'utf8'));
  assert.deepEqual(
    months,
    worldFiles().calendar.months.map((m) => [m.name, m.days]),
  );
});
