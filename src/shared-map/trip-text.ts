// What the trip planner says about a trip, as HTML: the way there, the days, the cost and what is on the way. No page in
// here, so it can be tested.
import {
  idIn,
  type End,
  type Leg,
  type Node,
  type Paid,
  type Roads,
  type Trip,
  type TripPlace,
} from '../atlas/trip.ts';
import { esc } from './loads.ts';
import type { Names } from './names.ts';
import type { TripSay, TripWord } from './travel-words.ts';

/** How the planner calls things, in the page's language. */
export class Telling {
  readonly roads: Roads;
  readonly t: TripSay;
  private readonly names: Names;
  private readonly lang?: string;
  /** From one place to the next, the way the page reads. */
  private readonly to: string;
  /** Two names that come out the same in this language (Topame and Tofame in Korean) have the English beside them. */
  private readonly alike = new Set<string>();

  constructor(roads: Roads, t: TripSay, names: Names = {}, { lang, rtl }: { lang?: string; rtl?: boolean } = {}) {
    [this.roads, this.t, this.names, this.lang, this.to] = [roads, t, names, lang, rtl ? ' ← ' : ' → '];
    const seen = new Map<string, string>();
    for (const p of roads.map.places) {
      const here = this.here(p),
        english = this.english(p),
        was = seen.get(here);
      if (was === undefined) seen.set(here, english);
      else if (was !== english) this.alike.add(here);
    }
  }
  name = (key: string, english: string): string => this.names[key] ?? english;
  place = (p: { id: string; name: string }): string => this.name(`places/${p.id}`, p.name);
  private city = (p: TripPlace): TripPlace | undefined => (p.in ? this.roads.place.get(p.in) : undefined);
  private here(p: TripPlace): string {
    const city = this.city(p);
    return city ? `${this.place(p)} (${this.place(city)})` : this.place(p);
  }
  english(p: TripPlace): string {
    const city = this.city(p);
    return city ? `${p.name} (${city.name})` : p.name;
  }
  label(p: TripPlace): string {
    const here = this.here(p);
    return this.alike.has(here) ? `${here} (${p.name})` : here;
  }
  end = (e: End): string => (e.place ? this.label(e.place) : `X ${e.x}, Y ${e.y}`);
  node(n: Node): string {
    const id = idIn(n),
      p = this.roads.place.get(id);
    return n[0] === 'c' ? `#${id}` : p ? this.place(p) : id;
  }

  number = (n: number): string => n.toLocaleString(this.lang);
  count = (n: number, one: TripWord, many: TripWord): string => `${this.number(n)} ${this.t(n === 1 ? one : many)}`;
  money(n: number, what = ''): string {
    if (!n) return this.t('trip-free');
    let left = n;
    const parts: string[] = [],
      pearls = (k: number) => this.count(k, 'trip-pearl', 'trip-pearls');
    for (const b of this.roads.rules.balls) {
      const k = Math.floor(left / b.pearls);
      if (!k || b.pearls <= 1) continue;
      parts.push(`${this.number(k)} ${this.name(`balls/${b.id}`, b.name)}`);
      left -= k * b.pearls;
    }
    const balls = parts.length ? ` (${[...parts, ...(left ? [pearls(left)] : [])].join(', ')})` : '';
    return `${pearls(n)}${balls}${what && ` ${what}`}`;
  }
  /** 240 minutes are "4 h", and 150 are "2.5 h". */
  private hours = (minutes: number): string => `${this.number(Math.round(minutes / 30) / 2)} ${this.t('trip-hours')}`;
  private walk = (x: Paid): string => this.name(`crossings/${x.id}/walk`, x.walk_name);

  /** The trip in one line, for the planner while it is closed. */
  short = (from: End, to: End, trip: Trip): string =>
    `${this.end(from)} › ${this.end(to)} · ${this.count(trip.days, 'trip-day', 'trip-days')} · ${this.money(trip.cost.total)}`;

  full(from: End, to: End, trip: Trip): string {
    const { t } = this,
      { path, legs, cost, way, water, crossings } = trip,
      wet = water.sea + water.lake + water.swamp,
      note = (words: string) => `<p class="note">${esc(words)}</p>`,
      big = (n: number, one: TripWord, many: TripWord) =>
        `<div><b>${esc(this.number(n))}</b>${esc(t(n === 1 ? one : many))}</div>`;

    const stops = [this.end(from), ...legs.flatMap((l) => (l.end ? [this.node(l.end)] : []))],
      last = this.end(to);
    if (stops.at(-1) !== last && !(to.place && this.place(to.place) === stops.at(-1))) stops.push(last);
    const there = stops
      .map(
        (s, i) =>
          `${i ? '<span class="chev" aria-hidden="true"><i></i><i></i><i></i></span><span class="unseen"> › </span>' : ''}<b>${esc(s)}</b>`,
      )
      .join('');

    const by = this.name(`ways/${way.id}`, way.name),
      boat = wet && way.water_name ? ` / ${this.name(`ways/${way.id}/water`, way.water_name)}` : '';
    const rows: [string, string, number, boolean?][] = [
      [t('trip-fares'), `${by}${boat}`, cost.fares, true],
      [t('trip-escort'), '', cost.escort],
      [t('trip-inns'), '', cost.inns],
      [t('trip-upkeep'), '', cost.upkeep],
      [t('trip-food-cost'), '', cost.food],
      // A fee on the way is a line of its own, also when it comes to nothing (a walker's stairs).
      ...crossings.map((x): [string, string, number, boolean] => [
        this.name(`crossings/${x.id}`, x.name) + (x.q ? ' *' : ''),
        [
          x.walk
            ? `${t('trip-walk-free')}${x.walk_name ? `, ${this.walk(x)}: ${this.hours(x.minutes)} ${t(x.up ? 'trip-up' : 'trip-down')}` : ''}`
            : this.money(x.person, t('trip-each')),
          ...(x.wagon ? [this.money(x.wagon, t('trip-wagon'))] : []),
        ].join(', '),
        x.pearls,
        true,
      ]),
    ];
    const bill = rows
      .filter(([, , n, always]) => n || always)
      .map(
        ([what, how, n]) =>
          `<tr><th scope="row">${esc(what)}${how ? ` <small>(${esc(how)})</small>` : ''}</th><td>${esc(this.money(n))}</td></tr>`,
      )
      .join('');

    const facts = [
      this.count(trip.nights, 'trip-night', 'trip-nights'),
      ...this.wet(water, 0),
      ...(trip.km ? [`${t('trip-off-road')}: ${this.number(trip.km)} ${t('trip-km')}`] : []),
      ...crossings.filter((x) => x.minutes).map((x) => `${this.walk(x)}: +${this.hours(x.minutes)}`),
    ];

    const away = (a: string, b: string, km: number) =>
      `<li>${esc(`${t('trip-off-road')}: ${a}${this.to}${b}, ${this.number(Math.round(km))} ${t('trip-km')}`)}</li>`;
    const steps = path.direct
      ? away(this.end(from), this.end(to), path.kmStart)
      : [
          path.kmStart ? away(this.end(from), this.node(path.first!), path.kmStart) : '',
          ...legs.map((l, i) => this.leg(l, from, to, trip, i === legs.length - 1)),
          path.kmEnd ? away(this.node(path.last!), this.end(to), path.kmEnd) : '',
        ].join('');

    const [bandits, nature, hash] = trip.danger,
      level = (n: number) => `${n} ${t(`trip-level-${n}` as TripWord)}`,
      danger = [
        ...(bandits ? [`${t('trip-bandits')} ${level(bandits)}`] : []),
        ...(nature ? [`${t('trip-nature')} ${level(nature)}`] : []),
        ...(hash ? [`${t('trip-hash')} ${hash}`] : []),
      ];
    return `<p class="there">${there}</p>
<div class="big">${big(trip.circles.length, 'trip-circle', 'trip-circles')}${big(trip.days, 'trip-day', 'trip-days')}${big(cost.total, 'trip-pearl', 'trip-pearls')}</div>
<table><tbody>${bill}<tr class="total"><th scope="row">${esc(t('trip-total'))}</th><td>${esc(this.money(cost.total))}</td></tr></tbody></table>
<p>${esc(facts.join(' · '))}</p>
${way.land_only && wet ? note(t('trip-water-walk')) : ''}${path.shorter ? note(t('trip-shorter')) : ''}
<h3>${esc(t('trip-stops'))}</h3><ol>${steps}</ol>
${to.place?.off_map || from.place?.off_map ? note(t('trip-beyond')) : ''}
${trip.inns.length ? `<p><b>${esc(t('trip-inns'))}:</b> ${trip.inns.map((i) => `${esc(this.place(i))} <span translate="no">#${esc(i.circle)}</span>`).join(', ')}</p>` : ''}
${danger.length ? `<p><b>${esc(t('trip-danger'))}:</b> ${esc(danger.join(' · '))}</p>` : ''}
${trip.open.length ? note(`* ${t('trip-open')} (${trip.open.join(', ')})`) : ''}`;
  }

  /** By sea, by lake or river, and through the swamps, apart. One that is all there is has no number of its own. */
  private wet({ sea, lake, swamp }: Trip['water'], all: number): string[] {
    return (
      [
        [sea, 'trip-by-sea'],
        [lake, 'trip-by-lake'],
        [swamp, 'trip-by-swamp'],
      ] as const
    )
      .filter(([n]) => n)
      .map(([n, how]) => (n === all ? this.t(how) : `${this.number(n)} ${this.t(how)}`));
  }
  private leg(l: Leg, from: End, to: End, { path }: Trip, last: boolean): string {
    const { t } = this,
      water = { sea: 0, lake: 0, swamp: 0 };
    for (const c of l.circles) if (c.water) water[c.water]++;
    const what = [
        this.count(l.circles.length, 'trip-circle', 'trip-circles'),
        ...this.wet(water, l.circles.length),
        ...(l.road.main ? [t('trip-main-road')] : []),
      ],
      a = l.start === path.first && !path.kmStart ? this.end(from) : this.node(l.start),
      b = l.end
        ? `${this.node(l.end)}${l.end[0] === 'e' ? ` (${t('trip-edge')})` : ''}`
        : last && !path.kmEnd
          ? this.end(to)
          : `#${l.circles.at(-1)!.id}`;
    return `<li><b>${esc(a)}${this.to}${esc(b)}</b>: ${esc(what.join(', '))}</li>`;
  }
}

/** What somebody typed, as an end of a trip: a place by its id or its name, in the page's language or in English, or a
 *  spot, such as "X 1234, Y 567". */
export function ends(telling: Telling): (typed: string) => End | null {
  const { place } = telling.roads,
    by = new Map<string, TripPlace>(),
    rank = ['city', 'village', 'poi', 'landmark'],
    all = [...place.values()].sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind)),
    know = (name: string, p: TripPlace): void => void (by.has(same(name)) || by.set(same(name), p));
  for (const p of all) {
    know(telling.label(p), p);
    know(telling.place(p), p);
  }
  for (const p of all) {
    know(telling.english(p), p);
    know(p.name, p);
  }
  return (typed) => {
    const words = typed.trim(),
      spot = /x\D*?(\d+)\D+?y\D*?(\d+)/i.exec(words) ?? /^(\d+)\s*[,;]\s*(\d+)$/.exec(words);
    if (spot) return { x: Number(spot[1]), y: Number(spot[2]) };
    const p = place.get(words) ?? by.get(same(words));
    return p ? { place: p, x: p.x, y: p.y } : null;
  };
}
/** Letters of any script count, with the marks they need (Thai and Hindi vowels, Japanese voicing); accents don't. */
const same = (words: string): string =>
  words
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
