// How high the ground is and how deep the water, all over the world map (elevation/README.md): works out
// elevation/made/elevation.json from the rules in elevation/elevation.json and from what Deovandski changed in the editor
// (elevation/changes.json), which always wins.
//
//   npm run elevation                      write it again, after a change in elevation/, world/zones.json or drafts/scenery.json
//   npm run elevation -- --check           only say whether it's up to date (CI)
//   npm run elevation -- --look x.png      and draw the whole map, to look at it (--scale 0.75, --names)
//   npm run elevation -- --grid            how much a coarser grid would lose
import fs from 'node:fs';
import sharp from 'sharp';
import {
  cliffOf,
  makeElevation,
  spotOf,
  type ElevationRules,
  type HeightChanges,
  type ZoneShape,
} from '../src/atlas/elevation.ts';
import type { Point } from '../src/atlas/model.ts';
import { Scenery } from '../src/atlas/pixel/scenery.ts';
import { contour, fields, Heights, LINES, paint, ticks, waterOn, type ElevationFile } from '../src/atlas/relief.ts';

const at = (f: string) => new URL(`../${f}`, import.meta.url),
  text = (f: string) => fs.readFileSync(at(f), 'utf8'),
  read = (f: string) => JSON.parse(text(f));
const args = process.argv.slice(2),
  after = (flag: string) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined);
const MADE = 'elevation/made/elevation.json';

const rules = read('elevation/elevation.json') as ElevationRules,
  changes = read('elevation/changes.json') as HeightChanges,
  sea = read('elevation/sea-shade.json') as { step: number; rows: string[] },
  zones = read('world/zones.json').zones as ZoneShape[],
  places = read('world/world-map.json').places as { id: string; name: string; kind: string; x: number; y: number }[],
  scenery = new Scenery(read('drafts/scenery.json'));
const letterAt = (x: number, y: number): string => scenery.at([x, y]);

function make(step: number): ElevationFile {
  const made = makeElevation({ ...rules, step }, letterAt, zones, sea),
    file: ElevationFile = {
      format: rules.format,
      step,
      waters: rules.waters.map(({ id, level }) => ({ id, level })),
      cliffs: rules.plateaus.map((p) => ({ id: p.id, name: p.name, rings: cliffOf(p, zones).rings })),
      ground: made.ground,
      water: made.water,
      places: [],
      peaks: rules.peaks.map(({ id, at: spot, height }) => ({ id, at: spot, height })),
      relief: rules.zones.map(({ id, relief, rugged = 0 }) => ({ zone: id, metres: relief, rugged })),
      changed: [],
    };
  for (const [field, v] of Object.entries(changes)) {
    const spot = spotOf(field),
      row = spot && made.ground[spot[1] / step],
      usual = row?.[spot![0] / step];
    if (usual === undefined) continue;
    row![spot![0] / step] = v as number;
    file.changed.push({ x: spot![0], y: spot![1], usual });
  }
  const h = new Heights(file);
  /** The ground by a town: at its pin, or for a town on a small island that the grid misses, on the nearest land. */
  const ground = (x: number, y: number): number | null => {
    const sunk = (X: number, Y: number): boolean => h.file.water[Math.round(Y / step)]?.[Math.round(X / step)] !== '.';
    if (!sunk(x, y)) return Math.round(h.at(x, y));
    if (h.file.water[Math.round(y / step)][Math.round(x / step)] !== 's') return Math.max(1, Math.round(h.at(x, y)));
    if ('wbl'.includes(letterAt(x, y)) && h.at(x, y) < -500) return null; // past the edge of the map
    let best = 31,
      found = 5;
    for (let b = -3; b <= 3; b++)
      for (let a = -3; a <= 3; a++) {
        const [X, Y] = [(Math.round(x / step) + a) * step, (Math.round(y / step) + b) * step],
          d = Math.sqrt((X - x) * (X - x) + (Y - y) * (Y - y));
        if (d < best && !sunk(X, Y)) [best, found] = [d, Math.round(h.at(X, Y))];
      }
    return found;
  };
  for (const p of places) {
    if (!['city', 'village', 'poi'].includes(p.kind)) continue;
    const own = changes[p.id] ?? rules.places.find((o) => o.id === p.id)?.height ?? ground(p.x, p.y);
    if (own !== null) file.places.push({ id: p.id, height: Number(own) });
  }
  file.places.sort((a, b) => (a.id < b.id ? -1 : 1));
  return file;
}

/** One row of the grid and one item per line. */
function lay(file: ElevationFile): string {
  const list = (v: unknown[]) => (!v.length ? '[]' : `[\n${v.map((o) => `  ${JSON.stringify(o)}`).join(',\n')}\n ]`);
  const about =
    'Made by npm run elevation from elevation/elevation.json and elevation/changes.json. Never edit it. elevation/README.md explains it.';
  const h = new Heights(file);
  // to check another program's reading: in the open, by the sea, on the slope of a mountain, in a lake and on both sides of the cliff
  const spots: Point[] = [
    [1763, 817],
    [2404, 1013],
    [1204, 803],
    [399, 171],
    [1664, 348],
    [2260, 120],
    [2294, 530],
    [2278, 530],
    [2362, 595],
    [2362, 607],
    [3351, 1533],
    [3906, 1504],
  ];
  const examples = spots.map(([x, y]) => ({ x, y, metres: Math.round(h.at(x, y) * 10) / 10 }));
  const { format, step, ...lists } = file;
  const parts = Object.entries({ ...lists, examples }).map(([k, v]) => ` ${JSON.stringify(k)}: ${list(v)}`);
  return `{\n "_about": ${JSON.stringify(about)},\n "format": ${format},\n "step": ${step},\n${parts.join(',\n')}\n}\n`;
}

async function draw(file: ElevationFile, to: string, S: number, names: boolean): Promise<void> {
  const h = new Heights(file),
    [W, H] = [4000 * S, 2000 * S],
    px = paint(h, S, (x, y) => waterOn(h, letterAt(x, y), x, y)),
    { land, sea: water } = fields(h);
  const style = {
    index: 'stroke="#6d3b14" stroke-width="1.7" opacity=".85"',
    line: 'stroke="#7d4a1e" stroke-width=".8" opacity=".6"',
    half: 'stroke="#7d4a1e" stroke-width=".8" stroke-dasharray="6 5" opacity=".6"',
    deep: 'stroke="#173a7a" stroke-width=".9" opacity=".55"',
  };
  let svg = '',
    words = '';
  for (const l of LINES) {
    const runs = contour(h, l.metres, l.kind === 'deep' ? water : land).filter((r) => r.length > 4);
    const d = runs.map((r) => 'M' + r.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L'));
    if (l.kind !== 'deep')
      d.push(
        ...runs.flatMap((r) =>
          ticks(r).map(([a, b]) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`),
        ),
      );
    svg += `<path d="${d.join('')}" ${style[l.kind]}/>`;
  }
  for (const c of file.cliffs)
    for (const r of c.rings)
      svg += `<path d="M${r.map((p) => p.join(' ')).join('L')}Z" stroke="#4a2a10" stroke-width="3.5"/>`;
  if (names)
    for (const p of places.filter((q) => q.kind === 'city')) {
      const m = file.places.find((o) => o.id === p.id)!.height;
      words += `<circle cx="${p.x}" cy="${p.y}" r="7" fill="#fff" stroke="#222" stroke-width="3"/><text x="${p.x + 13}" y="${p.y + 9}" font-family="sans-serif" font-size="30" font-weight="700" fill="#1a1a1a" stroke="#fff" stroke-width="6" paint-order="stroke">${p.name} ${m.toLocaleString('en-US')}</text>`;
    }
  const over = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 4000 2000"><g fill="none" stroke-linejoin="round">${svg}</g>${words}</svg>`,
  );
  await sharp(Buffer.from(px.buffer), { raw: { width: W, height: H, channels: 4 } })
    .composite([{ input: over }])
    .png()
    .toFile(to);
}

/** How far a coarser grid is off, next to the sums as fine as they are done. */
function measure(): void {
  const fine = new Heights(make(5));
  for (const step of [10, 20, 50]) {
    const h = new Heights(make(step)),
      off: number[] = [];
    let steep = 0,
      spots = 0,
      wrong = 0,
      top = 0;
    for (let y = 0; y <= 2000; y += 5)
      for (let x = 0; x <= 4000; x += 5) {
        const was = fine.at(x, y),
          here = fine.file.water[y / 5][x / 5],
          there = h.file.water[Math.round(y / step)]?.[Math.round(x / step)];
        spots++;
        if ((here === 's') !== (there === 's')) wrong++;
        if (here === 's') continue;
        off.push(Math.abs(was - h.at(x, y)));
        if (off.at(-1)! > 100) steep++;
        top = Math.max(top, h.at(x, y));
      }
    off.sort((a, b) => a - b);
    const mean = off.reduce((a, b) => a + b, 0) / off.length;
    console.log(
      `${step * 1.5} km: ${h.wide} x ${h.high} = ${h.wide * h.high} spots, off by ${mean.toFixed(1)} m on average, ${off[Math.floor(off.length * 0.95)].toFixed(0)} m at worst on 95% of the land, more than 100 m on ${((steep / off.length) * 100).toFixed(1)}%, land or sea wrong on ${((wrong / spots) * 100).toFixed(1)}%, highest ${Math.round(top).toLocaleString('en-US')} m, ${Math.round(lay(h.file).length / 1024)} KB`,
    );
  }
}

if (args.includes('--grid')) measure();
else {
  const file = make(rules.step),
    now = lay(file);
  if (args.includes('--check')) {
    if (!fs.existsSync(at(MADE)) || text(MADE) !== now) {
      console.error(`${MADE} isn't what its rules say. Run npm run elevation and commit it.`);
      process.exit(1);
    }
    console.log(`${MADE} is up to date.`);
  } else {
    fs.mkdirSync(at('elevation/made/'), { recursive: true });
    fs.writeFileSync(at(MADE), now);
    console.log(`${MADE}: ${Math.round(now.length / 1024)} KB`);
  }
  const look = after('--look');
  if (look) await draw(file, look, Number(after('--scale') ?? 1), args.includes('--names'));
}
