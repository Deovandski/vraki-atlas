// The trip planner, beside the shared map: from anywhere to anywhere, with the days and the cost, and the way there drawn
// on the map. It was the lore site's travel planner first (site/js/travel-planner.js there), and counts the same.
//
//   <div data-vraki-travel data-map="#world"></div>
//   <div id="world" data-vraki-map></div>
//   <script type="module" src="map/vraki-map.js"></script>
//   <script type="module" src="map/vraki-travel.js"></script>
//
// or, from a script: `const planner = await mount(element, { map: '#world', way: 'ride' });`
//
// The options are TravelOptions below, and they can stand on the element as data-map, data-way, data-address="off" and so
// on. A trip is kept in the page's address (?from=sanbi&to=forway&way=shared), so that it can be shared as a link. The
// element gets the planner as `vrakiTravel`, and sends `vraki-travel:trip` with what was found, or with nothing once the
// trip is gone. It lives in a shadow root and takes the same colours as the map (--vraki-map-paper and the others). It
// saves nothing and sends nothing.
import { spotOf } from '../atlas/actions.ts';
import { splitKey, type Point } from '../atlas/model.ts';
import { Roads, NO_SHARED, lineOfTrip, priced, type Asked, type End, type Trip } from '../atlas/trip.ts';
import { from as reading } from '../scripts/atlas/start.ts';
import { FORMAT, type MapData } from './data.ts';
import { drawTrip } from './draw-trip.ts';
import { baseOf, esc, once, own, styled } from './loads.ts';
import type { Names } from './names.ts';
import css from './travel.css?inline';
import { tripMap, type TravelData } from './travel-data.ts';
import { ends, Telling } from './trip-text.ts';
import { speakOfTrips, type TripWord } from './travel-words.ts';
import type { VrakiMap } from './vraki-map.ts';

export interface TravelOptions {
  /** The map to draw on: its element, or a selector. Without one, only the words. */
  map?: string | HTMLElement;
  /** The way to travel to begin with: 'shared', 'walk', 'private', 'ride' or 'ride_escort'. */
  way?: string;
  /** Keeps the trip in the page's address, and opens the one that is there. */
  address?: boolean;
  /** Open to begin with. Otherwise it opens for a trip in the address, and when the address ends in its id. */
  open?: boolean;
  /** How many days a circle takes, for a campaign with a pace of its own: the choices. */
  paces?: number[];
  /** A page with the travel rules. */
  rules?: string;
  /** The words and the names in the page's language, as for the map. */
  words?: Partial<Record<TripWord, string>>;
  names?: Names;
  language?: string;
  base?: string;
}
/** A place by its id or its name, a spot as "X 12, Y 34", or its two numbers. */
type Asking = string | { x: number; y: number };
/** What `vraki-travel:trip` hands to the page. */
export interface Found {
  from: string;
  to: string;
  circles: string[];
  days: number;
  nights: number;
  cost: Trip['cost'];
  crossings: { id: string; name: string; pearls: number }[];
  legs: { from: string; to: string; circles: string[] }[];
}
export interface VrakiTravel {
  /** Finds a trip and shows it. Nothing when there is no way. */
  plan(from: Asking, to: Asking, asked?: Partial<Asked>): Found | null;
  clear(): void;
  open(): void;
}

const ENDS = ['from', 'to'] as const,
  KEPT = ['from', 'to', 'way', 'egua', 'people', 'sleep', 'food'];
let planners = 0;

export async function mount(host: HTMLElement, options: TravelOptions = {}): Promise<VrakiTravel> {
  const page = host.shadowRoot ?? host.attachShadow({ mode: 'open' }),
    language = await own<{ words?: TravelOptions['words']; names?: Names }>(options.language),
    names: Names = { ...language?.names, ...options.names },
    t = speakOfTrips({ ...language?.words, ...options.words }),
    base = baseOf(options.base, import.meta.url),
    data$ = reading(base),
    address = options.address !== false,
    id = `trip-${++planners}`;
  page.adoptedStyleSheets = styled(css);
  const field = (k: (typeof ENDS)[number]) => `<div class="field"><label for="${id}-${k}">${esc(t(`trip-${k}`))}</label>
    <div class="end"><input id="${id}-${k}" name="${k}" list="${id}-places" autocomplete="off" placeholder="${esc(t('trip-place'))}"><button type="button" data-pick="${k}" aria-pressed="false" aria-label="${esc(`${t('trip-pick')}: ${t(`trip-${k}`)}`)}" title="${esc(t('trip-pick'))}">${PIN}</button></div></div>`;
  const chosen = (name: string, word: TripWord, more = '') =>
    `<label class="field"${more}><span>${esc(t(word))}</span><select name="${name}"></select></label>`;
  page.innerHTML = `<details${options.open ? ' open' : ''}><summary><h2>${esc(t('trip-title'))}</h2><span class="short"></span>${CHEVRON}</summary><div class="body">
  <p class="lead">${esc(t('trip-lead'))}</p>
  <form novalidate>
    <div class="ends">${field('from')}<button type="button" data-do="swap" aria-label="${esc(t('trip-swap'))}" title="${esc(t('trip-swap'))}">⇅</button>${field('to')}</div>
    <datalist id="${id}-places"></datalist>
    <div class="choices">${chosen('way', 'trip-way')}${options.paces?.length ? chosen('pace', 'trip-pace') : ''}${chosen('egua', 'trip-egua', ' hidden')}
      <label class="field"><span>${esc(t('trip-people'))}</span><input type="number" name="people" min="1" max="99" value="1" inputmode="numeric"></label>
      ${chosen('sleep', 'trip-sleep')}<label class="tick"><input type="checkbox" name="food" checked>${esc(t('trip-food'))}</label></div>
    <div class="buttons"><button class="go">${esc(t('trip-go'))}</button><button type="button" data-do="clear">${esc(t('trip-clear'))}</button><button type="button" data-do="share" hidden>${esc(t('trip-share'))}</button></div>
  </form>
  <div class="found" aria-live="polite"><p class="note">${esc(t('trip-none'))}</p></div>
  ${options.rules ? `<p class="lead"><a href="${esc(options.rules)}">${esc(t('trip-rules'))}</a></p>` : ''}</div></details>`;

  const $ = <T extends Element>(q: string): T => page.querySelector<T>(q)!,
    tab = $<HTMLDetailsElement>('details'),
    form = $<HTMLFormElement>('form'),
    found = $<HTMLElement>('.found'),
    short = $<HTMLElement>('.short'),
    share = $<HTMLButtonElement>('[data-do="share"]'),
    typed = { from: $<HTMLInputElement>('[name="from"]'), to: $<HTMLInputElement>('[name="to"]') },
    choice = (name: string) => page.querySelector<HTMLSelectElement>(`select[name="${name}"]`),
    people = $<HTMLInputElement>('[name="people"]'),
    food = $<HTMLInputElement>('[name="food"]'),
    say = (words: string): void => void (found.innerHTML = `<p class="note">${esc(words)}</p>`);

  let roads: Roads;
  try {
    const [map, travel] = await Promise.all([
      once(`${base} map.json`, () => data$<MapData>('map.json')),
      once(`${base} map-travel.json`, () => data$<TravelData>('map-travel.json')),
    ]);
    if (map.format !== FORMAT) throw new Error(`map.json has format ${map.format}, and this script reads ${FORMAT}.`);
    roads = new Roads(tripMap(map, travel), travel.rules);
  } catch (error) {
    say(t('trip-failed'));
    throw error;
  }
  const { rules } = roads,
    telling = new Telling(roads, t, names, {
      lang: host.closest('[lang]')?.getAttribute('lang') ?? undefined,
      rtl: getComputedStyle(host).direction === 'rtl',
    }),
    endOf = ends(telling);

  // ---------------------------------------------------------------- what there is to choose
  const option = (value: string, words: string) => `<option value="${esc(value)}">${esc(words)}</option>`;
  choice('way')!.innerHTML = rules.ways
    .map((w) =>
      option(
        w.id,
        telling.name(
          `ways/${w.id}${w.water_name ? '/both' : ''}`,
          w.water_name ? `${w.name} / ${w.water_name.split(' ').at(-1)}` : w.name,
        ),
      ),
    )
    .join('');
  if (options.way) choice('way')!.value = options.way;
  choice('egua')!.innerHTML = rules.eguas.kinds
    .map((k) => option(k.id, telling.name(`eguas/${k.id}`, k.name)))
    .join('');
  choice('sleep')!.innerHTML =
    option('camp', t('trip-camp')) +
    rules.nights.tiers.map((k) => option(k.id, telling.name(`inns/${k.id}`, k.name))).join('');
  const pace = choice('pace');
  if (pace) pace.innerHTML = options.paces!.map((n) => option(String(n), telling.number(n))).join('');
  const order = ['city', 'village', 'poi', 'landmark'];
  $('datalist').innerHTML = [
    ...new Set(
      roads.map.places
        .map((p) => ({ at: order.indexOf(p.kind), name: telling.label(p) }))
        .sort((a, b) => a.at - b.at || a.name.localeCompare(b.name, document.documentElement.lang || undefined))
        .map((p) => p.name),
    ),
  ]
    .map((name) => `<option value="${esc(name)}"></option>`)
    .join('');
  const onEgua = (): void =>
    void (choice('egua')!.closest('label')!.hidden = !rules.ways.find((w) => w.id === choice('way')!.value)?.egua);
  onEgua();

  // ---------------------------------------------------------------- the map beside it
  const mapHost = (): (HTMLElement & { vrakiMap?: VrakiMap }) | null =>
    typeof options.map === 'string' ? document.querySelector<HTMLElement>(options.map) : (options.map ?? null);
  let undraw: (() => void) | null = null;
  /** The same map, or the one that has come in its place on a page that changes without loading again. */
  function draw(): void {
    undraw?.();
    undraw = null;
    const map = mapHost()?.vrakiMap?.inside.map;
    if (!map || !trip) return;
    const line = lineOfTrip(roads, trip.path, picked.from!, picked.to!);
    undraw = drawTrip(
      map,
      line,
      trip.circles.map((c): Point => [roads.circle.get(c)!.x, roads.circle.get(c)!.y]),
    );
    const xs = line.map((p) => p[0]),
      ys = line.map((p) => p[1]),
      room = 60,
      // On a phone the map's own buttons cover more of its sides.
      side = map.svg.clientWidth < 600 ? room + (Math.max(...xs) - Math.min(...xs)) * 0.2 : room;
    map.show([Math.min(...xs) - side, Math.min(...ys) - room, Math.max(...xs) + side, Math.max(...ys) + room]);
  }

  // ---------------------------------------------------------------- finding a trip
  const picked: Record<(typeof ENDS)[number], End | null> = { from: null, to: null };
  let trip: Trip | null = null;
  function put(k: (typeof ENDS)[number], end: End | null): void {
    picked[k] = end;
    if (end) typed[k].value = telling.end(end);
  }
  function none(words: string): null {
    const had = trip;
    trip = null;
    short.textContent = '';
    share.hidden = true;
    say(words);
    draw();
    if (had) host.dispatchEvent(new CustomEvent('vraki-travel:trip', { bubbles: true, detail: null }));
    return null;
  }
  function run(): Found | null {
    // An end that was picked stays that place, also when another has the same name.
    for (const k of ENDS)
      if (!picked[k] || telling.end(picked[k]) !== typed[k].value) picked[k] = endOf(typed[k].value);
    const { from, to } = picked;
    if (!from || !to) return none(t('trip-none'));
    const asked: Asked = {
        way: choice('way')!.value,
        egua: choice('egua')!.value,
        people: Number(people.value),
        sleep: choice('sleep')!.value,
        food: food.checked,
        pace: Number(pace?.value ?? 1),
      },
      path = roads.trip(from, to, rules.ways.find((w) => w.id === asked.way) ?? rules.ways[0]);
    if (!path) return none(t('trip-no-way'));
    if (path === NO_SHARED) return none(t('trip-no-shared'));
    trip = priced(roads, path, asked);
    short.textContent = telling.short(from, to, trip);
    found.innerHTML = telling.full(from, to, trip);
    share.hidden = !(address && navigator.clipboard);
    share.textContent = t('trip-share');
    draw();
    if (address) keep(from, to, asked, !!trip.way.egua);
    const { circles, days, nights, cost, crossings, legs } = trip,
      detail: Found = {
        from: telling.end(from),
        to: telling.end(to),
        circles,
        days,
        nights,
        cost,
        crossings: crossings.map((x) => ({ id: x.id, name: x.name, pearls: x.pearls })),
        legs: legs.map((l) => ({ from: l.road.from, to: l.road.to, circles: l.circles.map((c) => c.id) })),
      };
    host.dispatchEvent(new CustomEvent('vraki-travel:trip', { bubbles: true, detail }));
    return detail;
  }
  function plan(from: Asking, to: Asking, asked: Partial<Asked> = {}): Found | null {
    for (const k of ['way', 'egua', 'sleep', 'pace'] as const) {
      const select = choice(k),
        want = asked[k];
      if (select && want !== undefined && [...select.options].some((o) => o.value === String(want)))
        select.value = String(want);
    }
    if (asked.people !== undefined) people.value = String(asked.people);
    if (asked.food !== undefined) food.checked = asked.food;
    onEgua();
    const end = (it: Asking) => (typeof it === 'string' ? endOf(it) : { x: Math.round(it.x), y: Math.round(it.y) });
    for (const [k, it] of [
      ['from', from],
      ['to', to],
    ] as const) {
      typed[k].value = typeof it === 'string' ? it : '';
      put(k, end(it));
    }
    tab.open = true;
    return run();
  }

  // ---------------------------------------------------------------- the address: ?from=sanbi&to=forway&way=shared
  const write = (change: (q: URLSearchParams) => void): void => {
    const q = new URLSearchParams(location.search);
    change(q);
    history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}${location.hash}`);
  };
  function keep(from: End, to: End, asked: Asked, egua: boolean): void {
    const key = (e: End) => e.place?.id ?? `${e.x},${e.y}`,
      its: Record<string, string> = {
        ...asked,
        from: key(from),
        to: key(to),
        people: String(trip!.people),
        food: asked.food ? '1' : '0',
        pace: '',
      };
    write((q) => {
      for (const k of KEPT) q.set(k, its[k]);
      if (!egua) q.delete('egua');
    });
  }
  function clear(): void {
    typed.from.value = typed.to.value = '';
    picked.from = picked.to = null;
    none(t('trip-none'));
    if (address) write((q) => KEPT.forEach((k) => q.delete(k)));
  }

  // ---------------------------------------------------------------- an end that is pressed on the map
  let stop: (() => void) | null = null;
  function pick(k: (typeof ENDS)[number]): void {
    const button = $<HTMLButtonElement>(`[data-pick="${k}"]`),
      again = button.getAttribute('aria-pressed') === 'true',
      map = mapHost();
    stop?.();
    const guest = map?.vrakiMap?.inside.app.guest;
    if (again || !map || !guest) return;
    const usual = guest.press,
      input = typed[k];
    button.setAttribute('aria-pressed', 'true');
    input.placeholder = t('trip-picking');
    map.vrakiMap!.asking(true);
    map.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
    guest.press = (key, at) => {
      stop!();
      const { list, id } = key ? splitKey(key) : { list: '', id: '' },
        place = list === 'places' ? roads.place.get(id) : undefined,
        item = list === 'circles' || list === 'unnamed' ? map.vrakiMap!.inside.app.atlas.get(key!) : undefined,
        [x, y] = (item && spotOf(item)) ?? at;
      put(k, place ? { place, x: place.x, y: place.y } : { x: Math.round(x), y: Math.round(y) });
      if (typed.from.value && typed.to.value) run();
      else typed[k === 'from' ? 'to' : 'from'].focus();
    };
    stop = () => {
      guest.press = usual;
      map.vrakiMap!.asking(false);
      button.setAttribute('aria-pressed', 'false');
      input.placeholder = t('trip-place');
      stop = null;
    };
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run();
  });
  form.addEventListener('change', (e) => {
    const { name } = e.target as HTMLInputElement;
    if (name === 'way') onEgua();
    const both = typed.from.value && typed.to.value;
    if (both) run();
  });
  page.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLElement>('[data-do], [data-pick]');
    if (button?.dataset.pick) pick(button.dataset.pick as 'from' | 'to');
    else if (button?.dataset.do === 'clear') clear();
    else if (button?.dataset.do === 'swap') {
      const { from, to } = picked,
        words = [typed.from.value, typed.to.value];
      [picked.from, picked.to] = [to, from];
      [typed.to.value, typed.from.value] = words;
      if (words.every(Boolean)) run();
    } else if (button?.dataset.do === 'share')
      navigator.clipboard.writeText(location.href).then(
        () => (share.textContent = t('trip-copied')),
        (error: unknown) => console.error(error),
      );
  });
  page.addEventListener('keydown', (e) => {
    if ((e as KeyboardEvent).key === 'Escape') stop?.();
  });
  document.addEventListener('vraki-map:ready', (e) => {
    if (e.target === mapHost()) draw();
  });

  const its: VrakiTravel = { plan, clear, open: () => void (tab.open = true) };
  (host as HTMLElement & { vrakiTravel?: VrakiTravel }).vrakiTravel = its;
  if (host.id && location.hash === `#${host.id}`) tab.open = true;
  if (address) {
    const q = new URLSearchParams(location.search),
      [from, to] = [q.get('from'), q.get('to')];
    if (from && to)
      plan(from, to, {
        ...(Object.fromEntries(
          ['way', 'egua', 'sleep'].flatMap((k) => (q.has(k) ? [[k, q.get(k)!]] : [])),
        ) as Partial<Asked>),
        ...(q.has('people') ? { people: Number(q.get('people')) } : {}),
        food: q.get('food') !== '0',
      });
  }
  host.dispatchEvent(new CustomEvent('vraki-travel:ready', { detail: its, bubbles: true }));
  return its;
}
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
const PIN =
    '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>',
  CHEVRON =
    '<svg class="turn" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** What stands on the element. */
export function readTravel(data: Record<string, string | undefined>): TravelOptions {
  const said = (word: string | undefined, usual: boolean) =>
    word === undefined ? usual : !['off', 'no', 'false', '0'].includes(word);
  const paces = data.paces
    ?.split(/[\s,]+/)
    .map(Number)
    .filter((n) => n > 0);
  return {
    map: data.map,
    way: data.way,
    address: said(data.address, true),
    open: said(data.open, false),
    paces,
    rules: data.rules,
    language: data.language,
    base: data.base,
  };
}
export function mountAll(within: ParentNode = document): void {
  for (const host of within.querySelectorAll<HTMLElement>('[data-vraki-travel]'))
    if (!host.shadowRoot) mount(host, readTravel(host.dataset)).catch((error: unknown) => console.error(error));
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mountAll());
else mountAll();
