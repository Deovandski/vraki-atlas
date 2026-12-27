// The weather of the places on the map, for whatever draws it (sky.ts and light-weather.ts), and the line beside the
// date that says it. Which weather it is comes from the date alone (src/atlas/weather.ts).
import rules from '../../../weather/weather.json';
import { covers } from '../../atlas/actions.ts';
import { keyOf, type Point } from '../../atlas/model.ts';
import { weatherWords } from '../../atlas/sky.ts';
import { makeWeather, type Climate, type Weather, type WeatherData } from '../../atlas/weather.ts';
import type { App } from './app.ts';

export const DATA = rules as unknown as WeatherData,
  W = makeWeather(DATA);
type Host = Pick<App, 'atlas' | 'view' | 'selected'>;
export interface Here {
  weather: Weather;
  /** Its fog never lifts. */
  always: boolean;
}

export const zoneAt = (app: Pick<App, 'atlas'>, at: Point): string =>
  String(app.atlas.all('zones').find(([, z]) => covers(z.shapes as Point[][], at))?.[1].id ?? '');
/** The climate of any spot of the map, found once for each. */
export function climates(app: Pick<App, 'atlas'>): (at: Point) => Climate {
  const known = new Map<string, Climate>();
  return (at) => {
    const id = String(at),
      here = known.get(id) ?? W.climate(W.zoneClimate[zoneAt(app, at)] ?? 'coast');
    known.set(id, here);
    return here;
  };
}
/** The weather of a place of the map at a moment, or nothing for one that isn't on it. */
export function weatherAt(app: Host, id: string, day: number): Here | null {
  const p = app.atlas.get(keyOf('places', id)),
    x = Number(p?.x),
    y = Number(p?.y);
  if (!p || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const zone = zoneAt(app, [x, y]),
    climate: Climate = DATA.places[id] || W.zoneClimate[zone] ? W.place(id, zone) : W.climate('coast'),
    whole = Math.floor(day);
  return { weather: W.at(whole, Math.floor((day - whole) * 16), x, y, climate), always: !!climate.always_fog };
}

/** The weather of the town that is open, or of the place that is chosen, beside the date. */
export class WeatherLine {
  private words = document.createElement('output');
  constructor(box: HTMLElement) {
    this.words.className = 'clock__weather';
    this.words.hidden = true;
    box.append(this.words);
  }
  say(app: Host, day: number): void {
    const { view, selected } = app,
      id = view === 'world' ? (selected?.startsWith('places/') ? selected.slice(7) : '') : view,
      here = id ? weatherAt(app, id, day) : null,
      says = here ? weatherWords(here.weather) : '';
    if (this.words.textContent !== says) this.words.textContent = says;
    this.words.hidden = !says;
  }
  hide(): void {
    this.words.hidden = true;
  }
}
