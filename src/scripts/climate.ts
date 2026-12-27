// The Climate/Weather page. The usual years come worked out from climate.json; one year, other 50 years and the spells are worked out
// here, from the same rules. It saves nothing and sends nothing.
import rules from '../../weather/weather.json';
import {
  KINDS,
  SPAN,
  SPEEDS,
  WEEKS,
  WET,
  clear,
  dayAt,
  regionYear,
  trend,
  wholeYear,
  type Day,
  type Spot,
  type Usual,
} from '../atlas/climate';
import { loading } from '../components/reusable/loading.ts';
import { MONTHS, YEAR, dateWords } from '../atlas/clock';
import type { Asked } from '../atlas/odds';
import { makeWeather, type Kind, type WeatherData } from '../atlas/weather';
import type { ClimateTable } from '../lib/climate';
import { band, chart, el, line, svg, type Told } from './climate-charts';
import { eight, longest, rose, side, sideWords, windKey, winds } from './climate-wind';

const data = rules as unknown as WeatherData,
  W = makeWeather(data);
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const town = $<HTMLSelectElement>('cl-town'),
  region = $<HTMLSelectElement>('cl-region'),
  year = $<HTMLInputElement>('cl-year'),
  last = $<HTMLInputElement>('cl-last');
const NAMES: Record<Kind, string> = {
  clear: 'Clear',
  cloudy: 'Cloudy',
  fog: 'Fog',
  rain: 'Rain',
  storm: 'Storm',
  snow: 'Snow',
};
/** What a weather is called at a place: where the fog never lifts, the rain comes with it. */
const named = (p: { foggy: boolean }, k: Kind): string =>
  p.foggy ? (k === 'fog' ? 'Only fog' : `${NAMES[k]} and fog`) : NAMES[k];
const months = MONTHS.map((m, i) => {
  const from = MONTHS.slice(0, i).reduce((n, q) => n + q.days, 0);
  return { ...m, from, to: from + m.days };
});
const spotOf = (p: { id?: string; zone: string; x: number; y: number }): Spot => ({
  x: p.x,
  y: p.y,
  climate: data.places[p.id ?? ''] || W.zoneClimate[p.zone] ? W.place(p.id ?? '', p.zone) : W.climate('coast'),
});
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The places named on the map of the winds: enough to find the way, few enough to read. */
const MARKED = ['sanbi', 'tolerideme', 'gandew', 'freeish', 'forway', 'fuhrair', 'endlessfog'];
let fahrenheit = false;
/** Degrees as they are shown, and a difference between two of them. */
const deg = (c: number): number => (fahrenheit ? c * 1.8 + 32 : c),
  gap = (c: number): number => (fahrenheit ? c * 1.8 : c);
const unit = (): string => (fahrenheit ? 'ºF' : 'ºC');
const plain = (n: number, digits = 0): string => {
  const s = Math.abs(n).toFixed(digits);
  return (n < 0 && Number(s) ? '−' : '') + s;
};
const warm = (c: number, digits = 0): string => `${plain(deg(c), digits)} ${unit()}`;
/** A speed as it is shown. The colours of a wind rose part at 10, 20 and 30 miles an hour, which are round numbers only there. */
const fast = (kmh: number): number => Math.round(fahrenheit ? kmh / 1.609 : kmh),
  mph = (): string => (fahrenheit ? 'mph' : 'km/h'),
  blows = (kmh: number): string => `${fast(kmh)} ${mph()}`;
const share = (n: number): string => `${Math.round(n * 100)}%`;
const wetDays = (u: Usual): number => WET.reduce((n, k) => n + u.kinds[KINDS.indexOf(k)], 0);
const yearOf = (box: HTMLInputElement, least: number): number | null => {
  const n = Math.round(Number(box.value));
  return box.value !== '' && n >= least && n <= 9999 ? n : null;
};
/** A table in a box that scrolls sideways on a phone, under words that don't. */
const headed = (host: string, caption: string, heads: string[], rows: HTMLElement[]): void => {
  const head = (h: string) => {
    const e = el('th', '', h);
    e.setAttribute('scope', 'col');
    return e;
  };
  const table = el('table', '', el('thead', '', el('tr', '', ...heads.map(head))), el('tbody', '', ...rows));
  table.setAttribute('aria-label', caption);
  $(host).replaceChildren(el('p', 'cl-caption', caption), el('div', 'adv-table', table));
};
const row = (name: string | Node, chosen: boolean, ...cells: (string | Node)[]): HTMLElement => {
  const th = el('th', '', name);
  th.setAttribute('scope', 'row');
  return el('tr', chosen ? 'chosen' : '', th, ...cells.map((c) => el('td', '', c)));
};
const pick = (name: string, go: () => void): HTMLElement => {
  const b = el('button', 'cl-name', name);
  b.setAttribute('type', 'button');
  b.addEventListener('click', go);
  return b;
};
const top = (id: string): void => $(id).scrollIntoView({ block: 'start' });

async function start(): Promise<void> {
  const res = await fetch($('climate').dataset.table!);
  if (!res.ok) throw new Error(String(res.status));
  const t = (await res.json()) as ClimateTable,
    windy = makeWeather(data, t.ground),
    span = `${t.last - t.span + 1} to ${t.last} A.G.`;
  const below = months.map((m) => ({ from: m.from / 5, to: m.to / 5, words: m.name }));
  const walls = (p: { x: (i: number) => number; top: number }, foot: number, per: number) =>
    months
      .slice(1)
      .map((m) => svg('line', { class: 'wall', x1: p.x(m.from / per), x2: p.x(m.from / per), y1: p.top, y2: foot }));

  // ---- Weather: one kingdom or city through the year
  function weather(): void {
    const p = t.towns.find((x) => x.id === town.value)!,
      { weeks, year: all } = p,
      summer = p.months[1],
      winter = p.months[3];
    const wettest = p.months.reduce(
        (best, m, i) => (wetDays(m) / MONTHS[i].days > wetDays(p.months[best]) / MONTHS[best].days ? i : best),
        0,
      ),
      of = (k: Kind) => all.kinds[KINDS.indexOf(k)];
    const means = p.years.map((y) => y.mean),
      wets = p.years.map((y) => y.wet),
      when = (v: number[], n: number) => `${t.last - t.span + 1 + v.indexOf(n)}`;
    $('cl-about').replaceChildren(
      el('b', '', p.name),
      ` has the climate “${p.climate}”. A usual year averages ${warm(all.mean, 1)}, with rain, a storm or snow on ${Math.round(wetDays(all))} days. ` +
        `The warmest year was ${when(means, Math.max(...means))} (${warm(Math.max(...means), 1)}) and the coldest ${when(means, Math.min(...means))} (${warm(Math.min(...means), 1)}). The wettest was ${when(wets, Math.max(...wets))} (${many(Math.max(...wets), 'day')}) and the driest ${when(wets, Math.min(...wets))} (${many(Math.min(...wets), 'day')}).${p.foggy ? ' The fog never lifts, so the rain falls through it. It also rains every day in the Sonnu, the afternoon, and these graphs count noon.' : ''}`,
    );
    const card = (title: string, number: string, words: string) =>
      el('div', 'cl-card', el('h3', '', title), el('p', 'adv-number', number), el('p', '', words));
    const wind = wholeYear(p.winds);
    $('cl-cards').replaceChildren(
      card(
        'Summer (Paulin)',
        `${plain(deg(summer.low))} to ${warm(summer.high)}`,
        `from a usual night to a usual afternoon. The warmest was ${warm(summer.warmest)}.`,
      ),
      card(
        'Winter (Adrian)',
        `${plain(deg(winter.low))} to ${warm(winter.high)}`,
        `from a usual night to a usual afternoon. The coldest was ${warm(winter.coldest)}.`,
      ),
      card(
        'Rain and snow',
        many(Math.round(wetDays(all)), 'day'),
        `a year: rain on ${Math.round(of('rain'))}, storms on ${Math.round(of('storm'))}, snow on ${Math.round(of('snow'))}. The wettest season is ${MONTHS[wettest].season.toLowerCase()}.`,
      ),
      p.foggy
        ? card('Sky', 'Always fog', `with rain or a storm at noon on ${share(wetDays(all) / YEAR)} of the days.`)
        : card(
            'Sky',
            share(of('clear') / YEAR),
            `of the days are clear, ${share(of('cloudy') / YEAR)} are cloudy and ${share(of('fog') / YEAR)} foggy.`,
          ),
      card(
        'Wind',
        blows(wind.speed),
        `on average, usually from ${sideWords(wind)}. The strongest counted was ${blows(wind.strongest)}.`,
      ),
    );

    const v = (k: 'low' | 'mean' | 'high' | 'coldest' | 'warmest') => weeks.map((w) => deg(w[k]));
    const week = (i: number) => {
      const m = months.findLast((q) => i * 5 >= q.from)!;
      return `${m.name} ${i * 5 - m.from + 1} to ${i * 5 - m.from + 5}`;
    };
    chart($('cl-temp'), {
      label: `Temperature in ${p.name} through the year. The usual low and high are ${warm(summer.low)} and ${warm(summer.high)} in Paulin, and ${warm(winter.low)} and ${warm(winter.high)} in Adrian. The table under Month by month has every month.`,
      steps: WEEKS,
      low: Math.min(...v('coldest')),
      high: Math.max(...v('warmest')),
      unit: (n) => `${plain(n)}º`,
      below,
      height: 320,
      keys: [
        { mark: 'c-mean', words: 'Average', line: true },
        { mark: 'c-usual', words: 'Usual low to usual high' },
        { mark: 'c-most', words: 'Coldest to warmest of the 50 years' },
      ],
      draw: (s) => [
        svg('path', { class: 'c-most', d: band(s, v('coldest'), v('warmest')) }),
        svg('path', { class: 'c-usual', d: band(s, v('low'), v('high')) }),
        ...walls(s, s.bottom, 5),
        svg('path', { class: 'c-mean line', d: line(s, v('mean')) }),
      ],
      told: (i) => ({
        title: week(i),
        lines: [
          ['c-most', warm(weeks[i].warmest), 'warmest'],
          ['c-usual', warm(weeks[i].high), 'usual high'],
          ['c-mean', warm(weeks[i].mean), 'average'],
          ['c-usual', warm(weeks[i].low), 'usual low'],
          ['c-most', warm(weeks[i].coldest), 'coldest'],
        ],
      }),
    });
    const kinds = KINDS.filter((k) => of(k) > 0),
      upTo = [weeks.map(() => 0)];
    for (const k of kinds) upTo.push(weeks.map((w, i) => upTo.at(-1)![i] + w.kinds[KINDS.indexOf(k)] * 20));
    chart($('cl-sky'), {
      label: `The weather in ${p.name} through the year: ${kinds.map((k) => `${NAMES[k].toLowerCase()} on ${share(of(k) / YEAR)}`).join(', ')} of the days.`,
      steps: WEEKS,
      low: 0,
      high: 100,
      unit: (n) => `${n}%`,
      below,
      keys: kinds.map((k) => ({ mark: `k-${k}`, words: named(p, k) })),
      draw: (s) => [
        ...kinds.map((k, i) => svg('path', { class: `k-${k} stacked`, d: band(s, upTo[i], upTo[i + 1]) })),
        ...walls(s, s.bottom, 5),
      ],
      told: (i) => ({
        title: week(i),
        lines: [...kinds]
          .reverse()
          .map((k): Told => [
            `k-${k}`,
            `${Math.round(weeks[i].kinds[KINDS.indexOf(k)] * 20)}%`,
            named(p, k).toLowerCase(),
          ]),
      }),
    });
    const days = (n: number) => (n > 0 && n < 0.5 ? 'under 1' : String(Math.round(n)));
    headed(
      'cl-months',
      `${p.name} in ${unit()}, a usual year from ${span} The weather and the frost are in days.`,
      [
        'Month',
        'Usual low',
        'Average',
        'Usual high',
        'Coldest',
        'Warmest',
        'Clear',
        'Cloudy',
        p.foggy ? 'Only fog' : 'Fog',
        'Rain',
        'Storm',
        'Snow',
        'Frost',
        'Humidity',
        'Wind',
      ],
      [
        ...p.months.map((m, i) => ({
          name: `${MONTHS[i].name} (${MONTHS[i].season.toLowerCase()})`,
          m,
          w: p.winds[i],
        })),
        { name: 'The year', m: all, w: wind },
      ].map(({ name, m, w }) =>
        row(
          name,
          false,
          ...[m.low, m.mean, m.high, m.coldest, m.warmest].map((c) => `${plain(deg(c))}º`),
          ...m.kinds.map(days),
          days(m.frost),
          `${m.humidity}%`,
          `${blows(w.speed)} ${side(w)}`,
        ),
      ),
    );
    theWind(p);
    oneYear();
    every();
  }

  function theWind(p: ClimateTable['towns'][number]): void {
    const year = wholeYear(p.winds),
      most = longest([...p.winds, year]),
      [a, b, c] = SPEEDS.map(fast);
    const bands = [`up to ${a} ${mph()}`, `${a} to ${b} ${mph()}`, `${b} to ${c} ${mph()}`, `over ${c} ${mph()}`];
    const says = (w: typeof year) => `${blows(w.speed)} on average, usually from ${sideWords(w)}`;
    const speeds = p.winds.map((w) => w.speed),
      windy = speeds.indexOf(Math.max(...speeds)),
      still = speeds.indexOf(Math.min(...speeds));
    $('cl-wind-says').textContent =
      `The wind in ${p.name} averages ${blows(year.speed)} and usually comes from ${sideWords(year)}. It blows hardest in ${MONTHS[windy].name} (${blows(speeds[windy])}) and least in ${MONTHS[still].name} (${blows(speeds[still])}).`;
    $('cl-wind-key').replaceChildren(...bands.map((words, i) => el('li', '', el('i', `w-${i}`), words)));
    rose($('cl-rose-year'), year, 'The whole year', says(year), bands, most);
    p.winds.forEach((w, i) =>
      rose($(`cl-rose-${i}`), w, `${MONTHS[i].season} (${MONTHS[i].name})`, says(w), bands, most),
    );
    const seasons = [...p.winds, year].map(eight);
    headed(
      'cl-winds',
      `How often the wind of ${p.name} comes from each side, ${span}`,
      ['From', ...MONTHS.map((m) => m.season), 'The year'],
      [
        ...seasons[0].map(({ words }, i) => row(words, false, ...seasons.map((s) => `${Math.round(s[i].share)}%`))),
        row('Average speed', false, ...[...p.winds, year].map((w) => blows(w.speed))),
        row('Strongest counted', false, ...[...p.winds, year].map((w) => blows(w.strongest))),
      ],
    );
  }

  function oneYear(): void {
    const p = t.towns.find((x) => x.id === town.value)!,
      y = yearOf(year, 0),
      says = $('cl-one-says');
    if (y === null) {
      says.textContent = 'Type a year from 0 to 9999.';
      return;
    }
    const spot = spotOf(p),
      days: Day[] = Array.from({ length: YEAR }, (_, i) => dayAt(W, spot, y * YEAR + i));
    const count = (k: Kind) => days.reduce((n, d) => n + +(d.kind === k), 0),
      wet = WET.reduce((n, k) => n + count(k), 0),
      mean = days.reduce((n, d) => n + d.low + d.high, 0) / 2 / YEAR,
      off = mean - p.year.mean,
      more = wet - Math.round(wetDays(p.year));
    const than = (n: number, words: [string, string], size: string) =>
      n > 0 ? `${size} ${words[0]} than usual` : `${size} ${words[1]} than usual`;
    says.textContent = `${y} A.G. in ${p.name} averages ${warm(mean, 1)}, ${Math.abs(gap(off)) < 0.05 ? 'the same as usual' : than(off, ['warmer', 'cooler'], `${plain(Math.abs(gap(off)), 1)} ${unit()}`)}. It rains on ${many(count('rain'), 'day')}, storms on ${count('storm')} and snows on ${count('snow')}: ${wet} wet days in all, ${more === 0 ? 'as many as usual' : than(more, ['more', 'fewer'], String(Math.abs(more)))}.`;
    const low = days.map((d) => deg(d.low)),
      high = days.map((d) => deg(d.high)),
      usual = (k: 'low' | 'high') => days.map((_, i) => deg(p.weeks[Math.floor(i / 5)][k])),
      here = KINDS.filter((k) => count(k)),
      windAt = (day: number): Told => {
        const w = windy.wind(day, 8, p.x, p.y);
        return ['w-2', blows(w.speed), `wind at noon, from ${sideWords(w)}`];
      };
    chart($('cl-one'), {
      label: says.textContent,
      steps: YEAR,
      low: Math.min(...low, ...usual('low')),
      high: Math.max(...high, ...usual('high')),
      unit: (n) => `${plain(n)}º`,
      height: 330,
      strip: 26,
      below: months.map((m) => ({ from: m.from, to: m.to, words: m.name })),
      keys: [
        { mark: 'c-year', words: `Low to high in ${y}` },
        { mark: 'c-most', words: 'Usual low to usual high' },
        ...here.map((k) => ({ mark: `k-${k}`, words: named(p, k) })),
      ],
      draw: (s) => {
        const bars = here.map((k) =>
          svg('path', {
            class: `k-${k}`,
            d: days
              .map((d, i) =>
                d.kind === k
                  ? `M${s.x(i).toFixed(2)} ${s.bottom + 6}H${s.x(i + 1).toFixed(2)}V${s.bottom + 24}H${s.x(i).toFixed(2)}Z`
                  : '',
              )
              .join(''),
          }),
        );
        return [
          svg('path', { class: 'c-most', d: band(s, usual('low'), usual('high')) }),
          svg('path', { class: 'c-year', d: band(s, low, high) }),
          ...walls(s, s.bottom + 24, 1),
          ...bars,
        ];
      },
      told: (i) => ({
        title: dateWords(y * YEAR + i),
        lines: [
          [`k-${days[i].kind}`, named(p, days[i].kind), ''],
          ['c-year', warm(days[i].high), 'high'],
          ['c-year', warm(days[i].low), 'low'],
          ['c-most', `${plain(usual('low')[i])} to ${plain(usual('high')[i])} ${unit()}`, 'usual'],
          windAt(y * YEAR + i),
        ],
      }),
    });
  }

  function every(): void {
    const least = Math.min(...t.towns.map((p) => p.year.coldest)),
      most = Math.max(...t.towns.map((p) => p.year.warmest)),
      at = (c: number) => ((c - least) / (most - least)) * 100;
    const bar = (p: ClimateTable['towns'][number]) => {
      const a = p.months[3].low,
        b = p.months[1].high,
        box = svg('svg', {
          class: 'cl-range',
          role: 'img',
          'aria-label': `Usually ${warm(a)} to ${warm(b)}, at most ${warm(p.year.coldest)} to ${warm(p.year.warmest)}`,
        });
      const part = (name: string, from: number, to: number, high: number) =>
        svg('rect', {
          class: name,
          x: `${at(from)}%`,
          width: `${at(to) - at(from)}%`,
          y: 10 - high / 2,
          height: high,
          rx: Math.min(4, high / 2),
        });
      box.append(
        svg('line', { class: 'zero', x1: `${at(0)}%`, x2: `${at(0)}%`, y1: 0, y2: 20 }),
        part('c-most', p.year.coldest, p.year.warmest, 4),
        part('c-usual', a, b, 10),
        svg('circle', { class: 'c-mean', cx: `${at(p.year.mean)}%`, cy: 10, r: 4 }),
      );
      return box;
    };
    const windOf = (p: ClimateTable['towns'][number]) => {
      const w = wholeYear(p.winds);
      return `${blows(w.speed)} ${side(w)}`;
    };
    const rows = [...t.towns]
      .sort((a, b) => b.year.mean - a.year.mean)
      .map((p) =>
        row(
          pick(p.name, () => {
            town.value = p.id;
            weather();
            top('weather');
          }),
          p.id === town.value,
          bar(p),
          warm(p.months[3].low),
          warm(p.year.mean),
          warm(p.months[1].high),
          String(Math.round(wetDays(p.year))),
          String(Math.round(p.year.kinds[KINDS.indexOf('snow')])),
          windOf(p),
        ),
      );
    headed(
      'cl-towns',
      `The warmest first, ${span} The dot is the year’s average, and the line across is where water freezes.`,
      ['Place', 'Range', 'Winter night', 'Average', 'Summer afternoon', 'Days of rain or snow', 'Days of snow', 'Wind'],
      rows,
    );
  }

  // ---- Climate: the usual winds over the whole map
  let season = 'year';
  function windsMap(): void {
    const host = $('cl-winds-map');
    if (!host.clientWidth) return; // the other half of the page is open
    const { seasons } = t.wind,
      m = Number(season);
    const year = (k: 'speed' | 'east' | 'south') =>
      seasons[0][k].map((_, i) => seasons.reduce((n, s, q) => n + (s[k][i] * MONTHS[q].days) / YEAR, 0));
    const field = season === 'year' ? { speed: year('speed'), east: year('east'), south: year('south') } : seasons[m];
    const speeds = t.towns.map((p) => ({ p, w: season === 'year' ? wholeYear(p.winds) : p.winds[m] }));
    speeds.sort((a, b) => b.w.speed - a.w.speed);
    const most = speeds[0],
      least = speeds.at(-1)!,
      when = season === 'year' ? 'Over the year' : `In ${MONTHS[m].name}, ${MONTHS[m].season.toLowerCase()}`;
    const says = `${when}, ${most.p.name} is the windiest kingdom or city, with ${blows(most.w.speed)} from ${sideWords(most.w)}, and ${least.p.name} the calmest, with ${blows(least.w.speed)} from ${sideWords(least.w)}.`;
    $('cl-winds-say').textContent = says;
    winds(
      host,
      t.wind,
      field,
      `Map of the usual winds. ${says} The table of every kingdom and city, under Weather, has the rest.`,
      t.towns.filter((p) => MARKED.includes(p.id)),
      blows,
    );
    windKey($('cl-winds-key'), (n) => String(fast(n)), mph());
  }
  let wide = 0;
  new ResizeObserver(() => {
    const now = $('cl-winds-map').clientWidth;
    if (now && now !== wide) windsMap();
    wide = now;
  }).observe($('cl-winds-map'));

  // ---- Climate: one region over 50 years
  const known = new Map<string, { mean: number; wet: number }[]>();
  for (const r of t.regions) known.set(`${r.id} ${t.last}`, r.years);
  let asked = 0;
  async function yearsOf(id: string, to: number): Promise<{ mean: number; wet: number }[] | null> {
    const key = `${id} ${to}`,
      had = known.get(key),
      mine = ++asked;
    if (had) return had;
    const spots = t.regions.find((r) => r.id === id)!.spots.map(spotOf),
      out: { mean: number; wet: number }[] = [];
    $('trend').classList.add('is-busy');
    for (let y = to - SPAN + 1, since = performance.now(); y <= to; y++) {
      out.push(regionYear(W, spots, y));
      if (performance.now() - since > 12) {
        await new Promise((go) => setTimeout(go));
        if (mine !== asked) return null;
        since = performance.now();
      }
    }
    known.set(key, out);
    return out;
  }
  async function climate(): Promise<void> {
    const r = t.regions.find((x) => x.id === region.value)!,
      to = yearOf(last, SPAN),
      says = $('cl-trend-says');
    if (to === null) {
      says.textContent = `Type a year from ${SPAN} to 9999.`;
      return;
    }
    const years = await yearsOf(r.id, to);
    if (!years) return;
    $('trend').classList.remove('is-busy');
    const first = to - SPAN + 1,
      temps = trend(years.map((y) => y.mean)),
      wets = trend(years.map((y) => y.wet)),
      up = (n: number, a: string, b: string) => (n > 0 ? a : b);
    says.replaceChildren(
      el('b', '', r.name),
      clear(temps)
        ? ` became ${plain(Math.abs(gap(temps.change)), 1)} ${unit()} ${up(temps.change, 'warmer', 'cooler')} from ${first} to ${to} A.G.`
        : ` shows no clear change in temperature from ${first} to ${to} A.G.: it moves less than the ups and downs from year to year.`,
      ' ',
      clear(wets)
        ? `It rains or snows on ${many(Math.round(Math.abs(wets.change)), 'day')} a year ${up(wets.change, 'more', 'fewer')}, by chance: nothing in the rules changes how often it rains over the years.`
        : 'How often it rains or snows shows no clear change.',
    );
    const decades = Array.from({ length: SPAN }, (_, i) => first + i)
      .filter((y) => y % 10 === 0 && y - first >= 2 && to - y >= 2)
      .map((y) => ({ from: y - first, to: y - first + 1, words: String(y) }));
    const lines = (
      host: string,
      what: string,
      v: number[],
      line_: { from: number; to: number },
      tick: (n: number) => string,
      value: (n: number) => string,
      mark: string,
    ) => {
      const straight = (i: number) => line_.from + ((line_.to - line_.from) * i) / (SPAN - 1);
      chart($(host), {
        label: `${what} in ${r.name} from ${first} to ${to} A.G. The trend goes from ${value(line_.from)} to ${value(line_.to)}.`,
        steps: SPAN,
        low: Math.min(...v),
        high: Math.max(...v),
        unit: tick,
        below: decades,
        height: 250,
        keys: [
          { mark, words: 'Each year', line: true },
          { mark: 'c-trend', words: 'Trend', line: true },
        ],
        draw: (s) => [
          svg('path', { class: `${mark} line`, d: line(s, v) }),
          svg('path', {
            class: 'c-trend line',
            d: line(
              s,
              v.map((_, i) => straight(i)),
            ),
          }),
        ],
        told: (i) => ({
          title: `${first + i} A.G.`,
          lines: [
            [mark, value(v[i]), 'that year'],
            ['c-trend', value(straight(i)), 'on the trend'],
          ],
        }),
      });
    };
    lines(
      'cl-trend-temp',
      'The average temperature of each year',
      years.map((y) => deg(y.mean)),
      { from: deg(temps.from), to: deg(temps.to) },
      (n) => `${plain(n, 1)}º`,
      (n) => `${plain(n, 1)} ${unit()}`,
      'c-mean',
    );
    lines(
      'cl-trend-wet',
      'The days of rain or snow of each year',
      years.map((y) => y.wet),
      wets,
      (n) => plain(n),
      (n) => many(Math.round(n), 'day'),
      'k-rain',
    );

    // The spells alone, across the ages the Atlas knows. They are in the rules, so nothing has to be counted.
    const from = Math.min(t.ages[0], first),
      end = Math.max(t.ages[1], to),
      by = Math.max(1, Math.round((end - from) / 355)),
      steps = Math.floor((end - from) / by) + 1;
    const off = Array.from({ length: steps }, (_, i) =>
      gap(r.spots.reduce((n, s) => n + W.spell((from + i * by + 0.5) * YEAR, s.x, s.y), 0) / r.spots.length),
    );
    const reach = Math.max(gap(1), ...off.map(Math.abs)),
      hundreds = Array.from(
        { length: Math.floor(end / 100) - Math.ceil(from / 100) + 1 },
        (_, i) => (Math.ceil(from / 100) + i) * 100,
      ),
      skip = Math.ceil(hundreds.length / 9);
    chart($('cl-spells'), {
      label: `Warm and cool spells in ${r.name} from ${from} to ${end} A.G., between ${plain(Math.min(...off), 1)} and ${plain(Math.max(...off), 1)} ${unit()} off the average.`,
      steps,
      low: -reach,
      high: reach,
      unit: (n) => `${n > 0 ? '+' : ''}${plain(n, 1)}º`,
      height: 230,
      below: hundreds
        .filter((_, i) => i % skip === 0)
        .map((y) => ({ from: (y - from) / by, to: (y - from) / by + 1, words: String(y) }))
        .filter((b) => b.from > steps * 0.02 && b.to < steps * 0.98),
      keys: [
        { mark: 'c-warm', words: 'Warmer than the average' },
        { mark: 'c-cool', words: 'Cooler' },
      ],
      draw: (s) => [
        svg('rect', {
          class: 'c-span',
          x: s.x((first - from) / by),
          width: s.x((to + 1 - from) / by) - s.x((first - from) / by),
          y: s.top,
          height: s.bottom - s.top,
        }),
        svg('path', {
          class: 'c-warm',
          d: band(
            s,
            off.map(() => 0),
            off.map((n) => Math.max(0, n)),
          ),
        }),
        svg('path', {
          class: 'c-cool',
          d: band(
            s,
            off.map((n) => Math.min(0, n)),
            off.map(() => 0),
          ),
        }),
        svg('line', { class: 'wall', x1: s.left, x2: s.right, y1: s.y(0), y2: s.y(0) }),
      ],
      told: (i) => ({
        title: `${from + i * by} A.G.`,
        lines: [
          [
            off[i] < 0 ? 'c-cool' : 'c-warm',
            `${plain(Math.abs(off[i]), 1)} ${unit()}`,
            off[i] < 0 ? 'cooler' : 'warmer',
          ],
        ],
      }),
      press: (i) => {
        last.value = String(Math.max(SPAN, from + i * by));
        void climate();
      },
    });
    everyRegion();
  }
  function everyRegion(): void {
    const spark = (v: number[]) => {
      const a = Math.min(...v),
        b = Math.max(...v),
        box = svg('svg', { class: 'cl-spark', viewBox: '0 0 120 28', 'aria-hidden': 'true' });
      box.append(
        svg('path', {
          class: 'c-mean line',
          d: v
            .map(
              (q, i) =>
                `${i ? 'L' : 'M'}${(2 + (i * 116) / (v.length - 1)).toFixed(1)} ${(25 - (22 * (q - a)) / (b - a)).toFixed(1)}`,
            )
            .join(''),
        }),
      );
      return box;
    };
    const signed = (n: number, digits: number) =>
      Number(Math.abs(n).toFixed(digits)) === 0 ? plain(0, digits) : `${n > 0 ? '+' : ''}${plain(n, digits)}`;
    const rows = t.regions
      .map((r) => ({ r, temp: trend(r.years.map((y) => y.mean)), wet: trend(r.years.map((y) => y.wet)) }))
      .sort((a, b) => b.temp.change - a.temp.change)
      .map(({ r, temp, wet }) =>
        row(
          pick(r.name, () => {
            region.value = r.id;
            last.value = String(t.last);
            void climate();
            top('trend');
          }),
          r.id === region.value,
          spark(r.years.map((y) => y.mean)),
          warm((temp.from + temp.to) / 2, 1),
          clear(temp) ? `${signed(gap(temp.change), 1)} ${unit()}` : 'no clear change',
          String(Math.round((wet.from + wet.to) / 2)),
          clear(wet) ? signed(wet.change, 0) : 'no clear change',
        ),
      );
    headed(
      'cl-regions',
      'From the one that warmed the most to the one that cooled the most.',
      ['Region', 'Temperature', 'Average', 'Change in 50 years', 'Days of rain or snow', 'Change in 50 years'],
      rows,
    );
  }

  town.addEventListener('change', weather);
  year.addEventListener('change', oneYear);
  /** The Odds tab, once somebody opened it. */
  let odds: Promise<import('./climate-odds').Odds | null> | null = null;
  const turn = (by: number) => {
    year.value = String(Math.max(0, Math.min(9999, (yearOf(year, 0) ?? t.last) + by)));
    oneYear();
  };
  $('cl-before').addEventListener('click', () => turn(-1));
  $('cl-after').addEventListener('click', () => turn(1));
  region.addEventListener('change', () => void climate());
  last.addEventListener('change', () => void climate());
  document.addEventListener('switch:change', (e) => {
    const { id, hash, source } = (e as CustomEvent<{ id: string; hash?: string; source: string }>).detail;
    if (hash && source === 'user') history.replaceState(null, '', hash);
    if (id === 'tab-odds' && !odds)
      odds = loading('the odds', import('./climate-odds')).then(
        ({ Odds }) => new Odds(W, data, t, warm),
        (err) => {
          console.error(err);
          odds = null;
          $('od-says').textContent = 'The odds didn’t load. Try the page again.';
          return null;
        },
      );
    if (id.startsWith('odds-')) void odds?.then((o) => o?.ask(id.slice(5) as Asked));
    if (id === 'unit-c' || id === 'unit-f') {
      fahrenheit = id === 'unit-f';
      void odds?.then((o) => o?.draw());
      weather();
      windsMap();
      void climate();
    }
    if (id.startsWith('wind-')) {
      season = id.slice(5);
      windsMap();
    }
  });
  weather();
  void climate();
  if (location.hash === '#climate' || location.hash === '#odds')
    document.dispatchEvent(new CustomEvent('switch:select', { detail: { hash: location.hash } }));
}
if (town)
  loading('the climate', start()).catch((e) => {
    console.error(e);
    const p = $('cl-problem');
    p.hidden = false;
    p.textContent = 'The graphs didn’t load. Try the page again.';
  });
