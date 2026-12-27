// The Odds tab of the Climate/Weather page (Deovandski, 2026-12-27: "lets me see the odds like status chips and % on the weather map for
// the given day"): a map with the weather that comes on a day, and on each kingdom and city a chip with how likely that was. The sums are
// src/atlas/odds.ts's, from the weather's own rules. It is loaded when the tab is opened.
import { KINDS, WET, dayAt, type Maker, type Spot } from '../atlas/climate';
import { MONTHS, dateOf, dateWords, dayOf, dayOnEarth } from '../atlas/clock';
import { NOON, came, chance, climateAt, oddsOf, percent, type Asked, type Odds as Chances } from '../atlas/odds';
import type { Kind, Weather, WeatherData } from '../atlas/weather';
import type { ClimateTable } from '../lib/climate';
import { el, type Told } from './climate-charts';
import { tipAt } from './climate-wind';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const WIDE = 4000,
  HIGH = 2000;
const NAMES: Record<Kind, string> = {
  clear: 'Clear',
  cloudy: 'Cloudy',
  fog: 'Fog',
  rain: 'Rain',
  storm: 'Storm',
  snow: 'Snow',
};
/** The order of a place's chips: what falls comes first. */
const ORDER: Kind[] = ['rain', 'storm', 'snow', 'fog', 'cloudy', 'clear'];
const SAYS: Record<Asked, string> = {
  wet: 'rain, a storm or snow',
  rain: 'rain',
  storm: 'a storm',
  snow: 'snow',
  fog: 'fog',
  cloudy: 'clouds',
  clear: 'a clear sky',
};
interface Place {
  name: string;
  spot: Spot;
  odds: Chances;
  noon: Weather;
}
const weatherSays = (w: Weather): string => (w.fog && w.kind !== 'fog' ? `${NAMES[w.kind]} and fog` : NAMES[w.kind]);

export class Odds {
  private asked: Asked = 'wet';
  private day: number;
  private places: Place[] = [];
  private colours: Partial<Record<Kind, number[]>> = {};
  private turn = 0;

  private W: Maker;
  private data: WeatherData;
  private table: ClimateTable;
  private warm: (c: number) => string;

  constructor(W: Maker, data: WeatherData, table: ClimateTable, warm: (c: number) => string) {
    this.W = W;
    this.data = data;
    this.table = table;
    this.warm = warm;
    // The day the Atlas's own map opens on: today's date, in the year of the books.
    const { month, date } = dateOf(dayOnEarth(new Date()));
    this.day = dayOf(table.last, month, date);
    for (const id of ['od-month', 'od-date', 'od-year']) $(id).addEventListener('change', () => this.typed());
    $('od-before').addEventListener('click', () => this.go(this.day - 1));
    $('od-after').addEventListener('click', () => this.go(this.day + 1));
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.paint());
    this.listen();
    this.go(this.day);
    // On a phone the map is wider than the screen, so it starts around Sanbi.
    const box = $('od-scroll'),
      sanbi = table.towns.find((t) => t.id === 'sanbi')!;
    box.scrollLeft = (sanbi.x / WIDE) * box.scrollWidth - box.clientWidth / 2;
  }

  private typed(): void {
    const month = Number($<HTMLSelectElement>('od-month').value),
      whole = (id: string) => Math.round(Number($<HTMLInputElement>(id).value)),
      year = whole('od-year');
    this.go(dayOf(Math.min(9999, Math.max(0, year || 0)), month, whole('od-date') || 1));
  }
  private go(day: number): void {
    this.day = Math.min(dayOf(9999, 3, 999), Math.max(0, day));
    const { year, month, date } = dateOf(this.day);
    $<HTMLSelectElement>('od-month').value = String(month);
    $<HTMLInputElement>('od-date').value = String(date);
    $<HTMLInputElement>('od-date').max = String(MONTHS[month].days);
    $<HTMLInputElement>('od-year').value = String(year);
    this.places = this.table.towns.map((t) => {
      const climate =
        this.data.places[t.id] || this.W.zoneClimate[t.zone] ? this.W.place(t.id, t.zone) : this.W.climate('coast');
      return this.at(t.name, { x: t.x, y: t.y, climate });
    });
    this.paint();
    this.draw();
  }
  private at(name: string, spot: Spot): Place {
    return {
      name,
      spot,
      odds: oddsOf(this.W, spot, this.day, this.data.snow_at),
      noon: this.W.at(this.day, NOON, spot.x, spot.y, spot.climate),
    };
  }
  ask(asked: Asked): void {
    this.asked = asked;
    this.draw();
  }

  /** A place's weathers with their chances, without what can't happen. Where the fog never lifts it is certain, and "only fog" is not a chip. */
  private all({ odds, spot, noon }: Place): { kind: Kind; words: string; much: number; came: boolean }[] {
    return ORDER.map((kind) => ({
      kind,
      words: NAMES[kind],
      much: chance(odds, kind, spot.climate),
      came: came(noon, kind),
    })).filter((c) => c.much > 0);
  }
  private chip(kind: Kind, words: string, much: number, itCame: boolean): HTMLElement {
    const c = el(
      'span',
      `od-chip${itCame ? ' came' : ''}`,
      el('i', `k-${kind}`),
      words ? `${words} ` : '',
      el('b', '', percent(much)),
    );
    if (itCame) c.append(el('span', 'od-tick', '✓'));
    return c;
  }

  /** A chip stands over its place, or under it at the top of the map and where that one's chip already hangs over it. */
  private under({ spot: { x, y } }: Place): boolean {
    return y < 120 || this.places.some(({ spot: s }) => s.y < 120 && s.y !== y && Math.abs(s.x - x) < 260 && y < 330);
  }

  draw(): void {
    const { asked, places } = this,
      list = places.map((p) => ({ p, much: chance(p.odds, asked, p.spot.climate), it: came(p.noon, asked) }));
    const most = list.reduce((a, b) => (b.much > a.much ? b : a)),
      least = list.reduce((a, b) => (b.much < a.much ? b : a)),
      never = list.filter((c) => c.much === 0).length,
      hit = list.filter((c) => c.it),
      about = list.reduce((n, c) => n + c.much, 0);
    $('od-says').replaceChildren(
      el('b', '', dateWords(this.day)),
      most.much === 0
        ? `: there is no chance of ${SAYS[asked]} in any kingdom or city.`
        : `: ${SAYS[asked]} is likeliest in ${most.p.name} (${percent(most.much)}) and ${never ? `never comes to ${never} of the kingdoms and cities at this time of the year` : `least likely in ${least.p.name} (${percent(least.much)})`}. ` +
            `By the odds, ${about < 0.5 ? 'fewer than one' : `about ${Math.round(about)}`} of the ${list.length} kingdoms and cities would have it on a day like this. That day ${hit.length ? `${hit.length} ${hit.length === 1 ? 'has' : 'have'} it${hit.length < 6 ? `: ${hit.map((c) => c.p.name).join(', ')}` : ''}` : 'none has it'}.`,
    );
    $('od-chips').replaceChildren(
      ...list.map(({ p, much, it }) => {
        // "Rain or snow" has the colour of what is likeliest to fall there
        const kind =
          asked === 'wet' ? WET.reduce((a, k) => (p.odds[KINDS.indexOf(k)] > p.odds[KINDS.indexOf(a)] ? k : a)) : asked;
        const b = el('button', 'od-pin', el('span', 'od-name', p.name), this.chip(kind, '', much, it));
        b.setAttribute('type', 'button');
        b.setAttribute(
          'aria-label',
          `${p.name}: ${percent(much)} for ${SAYS[asked]}. That day: ${weatherSays(p.noon).toLowerCase()}`,
        );
        b.style.left = `${(p.spot.x / WIDE) * 100}%`;
        b.style.top = `${(p.spot.y / HIGH) * 100}%`;
        if (this.under(p)) b.classList.add('below');
        if (much === 0) b.classList.add('never');
        b.addEventListener('focus', () => this.tell(p));
        b.addEventListener('blur', () => this.tell(null));
        b.addEventListener('pointerenter', () => this.tell(p));
        return b;
      }),
    );
    $('od-key').replaceChildren(
      ...KINDS.map((k) => el('li', '', el('i', `k-${k}`), NAMES[k])),
      el('li', '', el('span', 'od-chip came', el('span', 'od-tick', '✓')), 'What the chip is about comes that day'),
    );
    const head = (words: string) => {
      const th = el('th', '', words);
      th.setAttribute('scope', 'col');
      return th;
    };
    const rows = places.map((p) => {
      const name = el('th', '', p.name),
        { low, high } = dayAt(this.W, p.spot, this.day);
      name.setAttribute('scope', 'row');
      return el(
        'tr',
        '',
        name,
        el(
          'td',
          'od-row',
          el('div', 'od-set', ...this.all(p).map((c) => this.chip(c.kind, c.words, c.much, c.came))),
          el('p', '', `${weatherSays(p.noon)} at noon, ${this.warm(low)} to ${this.warm(high)}`),
        ),
      );
    });
    const table = el(
      'table',
      'od-table',
      el('thead', '', el('tr', '', head('Place'), head('Its odds, and what comes that day'))),
      el('tbody', '', ...rows),
    );
    table.setAttribute('aria-label', `The odds of every kingdom and city on ${dateWords(this.day)}`);
    $('od-table').replaceChildren(table);
  }

  // ---- the map
  /** The weather over the whole map at noon, a few rows at a time. */
  private paint(): void {
    const mine = ++this.turn,
      { climates: grid } = this.table,
      canvas = $('od-map').querySelector('canvas')!,
      pen = canvas.getContext('2d')!;
    const style = getComputedStyle($('climate')),
      made = grid.climates.map((id) => this.W.climate(id));
    for (const k of KINDS)
      this.colours[k] = [1, 3, 5].map((i) =>
        parseInt(
          style
            .getPropertyValue(`--k-${k}`)
            .trim()
            .slice(i, i + 2),
          16,
        ),
      );
    const small = document.createElement('canvas');
    small.width = grid.across;
    small.height = grid.down;
    const at = small.getContext('2d')!,
      picture = at.createImageData(grid.across, grid.down);
    const some = (from: number): void => {
      if (mine !== this.turn) return;
      const since = performance.now();
      let j = from;
      for (; j < grid.down && performance.now() - since < 12; j++)
        for (let i = 0; i < grid.across; i++) {
          const climate = made[grid.climates.indexOf(climateAt(grid, i, j))],
            { kind } = this.W.at(this.day, NOON, (i + 0.5) * grid.cell, (j + 0.5) * grid.cell, climate);
          // a clear sky is paler, so that the weather stands out
          picture.data.set([...this.colours[kind]!, kind === 'clear' ? 130 : 255], (j * grid.across + i) * 4);
        }
      if (j < grid.down) {
        setTimeout(() => some(j));
        return;
      }
      at.putImageData(picture, 0, 0);
      pen.clearRect(0, 0, canvas.width, canvas.height);
      pen.imageSmoothingEnabled = true;
      pen.drawImage(small, 0, 0, canvas.width, canvas.height);
    };
    some(0);
  }
  private tell(p: Place | null): void {
    const map = $('od-map'),
      tip = map.querySelector<HTMLElement>('.cl-tip')!;
    if (!p) {
      tip.hidden = true;
      return;
    }
    const by = map.clientWidth / WIDE;
    tipAt(tip, map, p.spot.x * by, p.spot.y * by, p.name, [
      ...this.all(p).map((c): Told => [
        `k-${c.kind}`,
        percent(c.much),
        `${c.words.toLowerCase()}${c.came ? ' ✓' : ''}`,
      ]),
      ['', this.warm(p.noon.temp), 'at noon'],
    ]);
  }
  private listen(): void {
    const map = $('od-map'),
      { climates: grid } = this.table;
    let last = '';
    map.addEventListener('pointerleave', () => {
      last = '';
      this.tell(null);
    });
    const spot = (e: PointerEvent): void => {
      if ((e.target as Element).closest('.od-pin')) {
        last = '';
        return;
      }
      const r = map.getBoundingClientRect(),
        i = Math.max(0, Math.min(grid.across - 1, Math.floor(((e.clientX - r.left) / r.width) * grid.across))),
        j = Math.max(0, Math.min(grid.down - 1, Math.floor(((e.clientY - r.top) / r.height) * grid.down))),
        is = `${this.day} ${i} ${j}`;
      if (is === last) return;
      last = is;
      const climate = this.W.climate(climateAt(grid, i, j));
      this.tell(this.at(climate.name, { x: (i + 0.5) * grid.cell, y: (j + 0.5) * grid.cell, climate }));
    };
    map.addEventListener('pointermove', spot);
    map.addEventListener('pointerdown', spot);
  }
}
