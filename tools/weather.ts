// `npm run weather`, after a change to weather/weather.json or to the heights (`npm run elevation`). It writes weather/ground.json, how the mountains shape the wind
// (src/atlas/ground.ts), and weather/examples.json, worked examples for checking the weather in another language. They are the answers of src/atlas/weather.ts, on days, places and climates that a small
// whole-number generator picks, so the same rules always write the same file.
import fs from 'node:fs';
import { groundOf, makeGround } from '../src/atlas/ground.ts';
import { Heights, type ElevationFile } from '../src/atlas/relief.ts';
import { makeWeather, type WeatherData } from '../src/atlas/weather.ts';

const file = (name: string): URL => new URL(`../weather/${name}`, import.meta.url);
const data = JSON.parse(fs.readFileSync(file('weather.json'), 'utf8')) as WeatherData;
const heights = JSON.parse(
  fs.readFileSync(new URL('../elevation/made/elevation.json', import.meta.url), 'utf8'),
) as ElevationFile;
const ground = makeGround(data.land, groundOf(new Heights(heights))),
  rows = (v: number[][]): string => v.map((r) => `    [${r.join(',')}]`).join(',\n');
fs.writeFileSync(
  file('ground.json'),
  `{\n  "_about": [
    "How the mountains shape the wind, worked out from the heights of the map (elevation/made/elevation.json) and 'land' in weather.json by src/atlas/ground.ts (npm run weather). Never edit it by hand.",
    "'step' is how far apart the spots are on the map. Each row is one line of the map, from the top, and starts at its left edge.",
    "'height' is the ground in tenths of a km. 'bend' has four numbers for each spot, in hundredths of the wind: what an east wind gains to the east and to the south, then what a south wind gains to the east and to the south."
  ],\n  "step": ${ground.step},\n  "height": [\n${rows(ground.height)}\n  ],\n  "bend": [\n${rows(ground.bend)}\n  ]\n}\n`,
);
const W = makeWeather(data, ground),
  climates = Object.keys(data.climates);
let state = 1;
const pick = (n: number): number => {
  state = Math.imul(state, 48271) >>> 0;
  return Math.floor(state / 65536) % n;
};
const lines: string[] = [];
for (let i = 0; i < 400; i++) {
  const day = pick(1100) * 365 + pick(365) + (i % 10 ? 365 * 700 : -365 * 1200),
    hunk = pick(16),
    x = pick(4000),
    y = pick(2000),
    climate = climates[i % climates.length];
  const w = W.at(day, hunk, x, y, W.climate(climate)),
    wind = W.wind(day, hunk, x, y);
  lines.push(
    JSON.stringify([
      day,
      hunk,
      x,
      y,
      climate,
      w.kind,
      +w.temp.toFixed(6),
      +w.humidity.toFixed(6),
      +w.wet.toFixed(6),
      w.fog,
      +wind.east.toFixed(6),
      +wind.south.toFixed(6),
    ]),
  );
}
fs.writeFileSync(
  file('examples.json'),
  `{\n  "_about": "Worked examples: [day, half timehunk, x, y, climate, weather, degrees, humidity, wetness, whether there is fog, wind to the east and to the south in km/h]. A new version of the steps has to give the same weather on every line, and the numbers to the last digit shown here.",\n  "examples": [\n    ${lines.join(',\n    ')}\n  ]\n}\n`,
);
console.log(`weather/examples.json: ${lines.length} examples`);
