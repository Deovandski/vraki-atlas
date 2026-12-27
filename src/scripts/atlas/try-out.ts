// What the Layers panel can do with the map besides switching layers: another hour or season, the next day with a storm,
// snow, the trip planner, the ways of the mail, and what is at a spot. It loads when one of them is first used.
import seasonRules from '../../../seasons/seasons.json';
import { nameOfLayout } from '../../atlas/actions.ts';
import { YEAR, dateOf, dateWords } from '../../atlas/clock.ts';
import { middles, type SeasonRules } from '../../atlas/seasons.ts';
import type { Key, Point } from '../../atlas/model.ts';
import type { WingaStop } from '../../lib/mail.ts';
import { dangerAt, whatIsAt } from '../../shared-map/at.ts';
import { lineOf } from '../../shared-map/line.ts';
import { mount, type VrakiTravel } from '../../shared-map/vraki-travel.ts';
import type { VrakiMap } from '../../shared-map/vraki-map.ts';
import { speak, type Word } from '../../shared-map/words.ts';
import type { App } from './app.ts';
import type { MapView } from './map.ts';
import { weatherAt } from './place-weather.ts';

const t = speak(),
  $ = <T extends Element>(q: string): T | null => document.querySelector<T>(q);

/** The 96 steps of the day as a clock says them. */
const hourWords = (step: number): string =>
  `${String(step >> 2).padStart(2, '0')}:${String((step % 4) * 15).padStart(2, '0')}`;

export class TryOut {
  private app: App;
  private map: MapView;
  private planner: { host: HTMLElement; ready: Promise<VrakiTravel> } | null = null;
  private watching = 0;

  constructor(app: App, map: MapView) {
    this.app = app;
    this.map = map;
  }

  /** Another hour of the same day. The clock stops, or it would be gone at once. */
  hour(step: number): void {
    const { day } = this.map;
    if (day === undefined) return;
    this.map.pause();
    this.map.goToDay(Math.floor(day) + step / 96);
    this.tellHour();
  }
  /** The middle of a season, in the year that the map shows. */
  season(id: string): void {
    const { day } = this.map,
      it = middles(seasonRules as unknown as SeasonRules).find((m) => m.season === id);
    if (day === undefined || !it) return;
    this.map.goToDay(dateOf(day).year * YEAR + it.of + 0.5);
  }
  /** The next noon with this weather, in the place that is open, or in Sanbi. It is a real day of the calendar. */
  weather(kind: string, words: string): void {
    const { app, map } = this,
      place = app.view === 'world' ? 'sanbi' : app.view,
      from = Math.floor(map.day ?? NaN);
    if (Number.isNaN(from)) return;
    const name = nameOfLayout(app.atlas, place);
    for (let day = from + 1.5; day < from + 3 * YEAR; day++) {
      if (weatherAt(app, place, day)?.weather.kind !== kind) continue;
      map.pause();
      map.goToDay(day);
      app.say(`${words} in ${name}: ${dateWords(day)}.`);
      return;
    }
    app.say(`${name} has no such day in the next three years.`);
  }

  /** What is at a spot of the world map that was pressed, in the line under the map. */
  at(
    key: Key | null,
    at: Point,
    regional: typeof import('./draw-regions.ts') | undefined,
    perils: { drawn: typeof import('./draw-danger.ts'); data: import('./draw-danger.ts').Data } | undefined,
    open: (key: string) => void,
  ): Node {
    const { app } = this,
      { year, show } = app.history;
    return lineOf(whatIsAt(app, key, at, { year, show }, regional), {
      app,
      t,
      names: {},
      regions: regional?.regionsOf(app),
      level: (it) => {
        const level = perils && dangerAt(app, it, year, perils.drawn, perils.data);
        return level ? t('level', { danger: t(`danger-${app.danger.show}` as Word), level }) : null;
      },
      linkOf: () => null,
      links: {},
      open,
    });
  }

  /** The ways of the Winga mail and where they rest, from the Mail page's own list. */
  async mail(): Promise<void> {
    const answer = await fetch(`${this.app.base}/mail-ways.json`);
    if (!answer.ok) throw new Error(`mail-ways.json: ${answer.status}`);
    const { roads, air, stops } = (await answer.json()) as { roads: string; air: string; stops: WingaStop[] };
    const markup =
      `<path class="mail-way mail-way--edge" d="${roads}${air}"/><path class="mail-way" d="${roads}"/><path class="mail-way mail-way--air" d="${air}"/>` +
      stops
        .map(
          (s) =>
            `<g transform="translate(${s.x} ${s.y})"><circle class="fix mail-stop mail-stop--${s.kind}" r="5"/></g>`,
        )
        .join('');
    this.map.mail = () => markup;
  }

  /** After the panel was drawn: what it shows of the map's clock, and the trip planner back in its place. */
  shown(): void {
    const { app, map } = this,
      on = !app.hidden.has('trip-planner'),
      here = $('#trip-here');
    map.groups.trip.style.display = on && app.view === 'world' ? '' : 'none';
    if (on && here) here.append(this.plan());
    if (!on && this.planner) {
      void this.planner.ready.then((p) => p.clear());
      app.asked = null;
      this.planner = null;
    }
    this.tellHour();
    if ($('#f-hour')) this.watching ||= window.setInterval(() => this.tellHour(), 500);
  }
  private tellHour(): void {
    const slider = $<HTMLInputElement>('#f-hour'),
      { day } = this.map;
    if (!slider) {
      clearInterval(this.watching);
      this.watching = 0;
      return;
    }
    if (day === undefined || !slider.offsetParent) return;
    const step = Math.floor((day % 1) * 96 + 1e-6),
      words = hourWords(step),
      says = $('#o-hour')!;
    if (slider.value !== String(step)) slider.value = String(step);
    if (says.textContent !== words) says.textContent = words;
    slider.setAttribute('aria-valuetext', words);
  }

  /** The planner of the other websites, on this map. It is made once, so that a trip stays while the panel changes. */
  private plan(): HTMLElement {
    if (this.planner) return this.planner.host;
    const { app, map } = this,
      host = document.createElement('div'),
      guest = { press: (): void => {} } as unknown as NonNullable<App['guest']>;
    const inside = { map, app: { atlas: app.atlas, guest } },
      asking = (on: boolean): void => void (app.asked = on ? (key, at) => guest.press(key, at) : null),
      stage = Object.assign(document.createElement('div'), {
        vrakiMap: { inside, asking } as unknown as VrakiMap,
        scrollIntoView: () => {},
      });
    const ready = mount(host, { map: stage, address: false, open: true, base: app.base });
    ready.catch((error: unknown) => console.error(error));
    this.planner = { host, ready };
    return host;
  }
}
