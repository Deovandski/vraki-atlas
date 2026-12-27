// The storms that hold up a letter on the Mail page. Loaded after the page, because it brings the weather's rules with it.
import rules from '../../weather/weather.json';
import { makeWeather, type WeatherData } from '../atlas/weather';
import { heldUp, storms } from '../atlas/winga';
import type { MailTable } from '../lib/mail';

const W = makeWeather(rules as unknown as WeatherData);

/** How many days storms take from a letter from the embassy `a` to the embassy `b` (by their number) that leaves on a day. */
export function stormDays(t: MailTable, a: number, b: number, day: number): number {
  if (a === b) return 0;
  const [first, last] = [Math.min(a, b), Math.max(a, b)],
    way = t.over[first][last - first - 1].map((n) => t.spots[n]),
    climates = new Map(way.map(([x, y, climate]) => [`${x},${y}`, W.climate(climate)]));
  if (a > b) way.reverse();
  return heldUp(
    way.map(([x, y]) => [x, y]),
    t.storms,
    day,
    storms(t.storms, W, (at) => climates.get(String(at))!),
  ).length;
}
