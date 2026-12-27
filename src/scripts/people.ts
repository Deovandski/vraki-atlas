// The People page: opens a region's file and shows a year of it. It saves nothing and sends nothing.
import { loading } from '../components/reusable/loading.ts';
import {
  RACES,
  alive,
  at,
  badge,
  childrenOf,
  isGrown,
  living,
  movesOf,
  unpack,
  type Move,
  type People,
  type Person,
} from '../people/file.ts';
import { rankIn, type Rank } from '../people/adventurers.ts';
import { Faces, openParts, paint, type Look, type Parts } from '../people/face.ts';
import { movesPanel, type Spot } from './people-moves.ts';

interface Known {
  id: string;
  badge: string;
  gender: string;
  race: string;
  born: number;
  homes: [number, string][];
  region?: string;
  trades?: [number, string][];
  mother?: string;
  father?: string;
  partner?: string;
  lore: string;
}
/** The books are set in 1039, and the lore says nothing about anybody after it. */
const NOVELS = 1039,
  PAGE = 40;
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, name = '', ...inside: (string | Node)[]) => {
  const e = document.createElement(tag);
  if (name) e.className = name;
  e.append(...inside);
  return e;
};
const root = $('people'),
  from = Number(root.dataset.from),
  to = Number(root.dataset.to),
  slider = $<HTMLInputElement>('p-slider'),
  yearBox = $<HTMLInputElement>('p-year'),
  find = $<HTMLInputElement>('p-find'),
  home = $<HTMLSelectElement>('p-home'),
  like = $<HTMLSelectElement>('p-like'),
  region = $<HTMLSelectElement>('p-region'),
  span = $<HTMLSelectElement>('p-span');
let people: People,
  kids: number[][],
  known: Known[] = [],
  order: number[] = [],
  year = Number(slider.value),
  shown = PAGE,
  one: number | string | null = null;
/** The Moves side of the page: every move of the region, and where the places lie on the map. */
let moving = false,
  moves: Move[] = [],
  spots: Record<string, Spot> = {};

/** The faces. Their file is fetched once, after the people, and a list without faces comes first. */
interface FaceFacts {
  ranks: Rank[];
  by: Record<string, Partial<Look>>;
  lore: Record<string, string>;
}
let parts: Parts | null = null,
  facts: FaceFacts | null = null,
  faces: Faces | null = null;
async function openFaces(): Promise<void> {
  if (!parts || !facts) {
    const [file, more] = await Promise.all([
      fetch(`${root.dataset.files}faces.vpfc`),
      fetch(`${root.dataset.files}faces.json`),
    ]);
    if (!file.ok || !file.body || !more.ok) return;
    facts = (await more.json()) as FaceFacts;
    parts = openParts(
      new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),
    );
  }
  faces = new Faces(people, parts.rules);
}
/** Somebody's face in this year, or as they last looked. */
function face(i: number, px: number): HTMLCanvasElement | null {
  if (!parts || !facts || !faces || faces.people !== people) return null;
  const p = people.all[i],
    y = Math.min(year, p.died - 1),
    rank = facts.ranks[rankIn(people, p, y, facts.ranks)] as Rank | undefined,
    look = faces.look(i, y, rank?.id ?? '', facts.by[`${people.tables.region}/${i}`]);
  if (!look) return null;
  const c = document.createElement('canvas'),
    size = parts.size,
    rgb = paint(look, parts),
    at = c.getContext('2d')!,
    image = at.createImageData((c.width = size), (c.height = size));
  for (let k = 0; k < size * size; k++) {
    image.data.set(rgb.subarray(k * 3, k * 3 + 3), k * 4);
    image.data[k * 4 + 3] = 255;
  }
  at.putImageData(image, 0, 0);
  c.className = 'people-face';
  c.style.width = c.style.height = `${px}px`;
  c.setAttribute('role', 'img');
  c.setAttribute('aria-label', `Pixel art of ${badge(people, p, y)}${rank ? `, ${rank.name} adventurer` : ''}`);
  return c;
}

const plural = (n: number, a: string, b: string) => `${n.toLocaleString('en')} ${n === 1 ? a : b}`;
const kind = (female: boolean, grown: boolean) => (grown ? (female ? 'Woman' : 'Man') : female ? 'Girl' : 'Boy');
const first = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
const placeName = (h: number) =>
  people.tables.places[h]?.name ?? people.tables.elsewhere[h - people.tables.places.length];
const lives = (p: Person, y = year) => placeName(at(p.homes, Math.min(Math.max(y, p.born), p.died - 1)));
const works = (p: Person, y = year) => {
  const t = at(p.trades, Math.min(y, p.died - 1));
  return t < 0 ? (p.race === RACES.indexOf('sorefaries') ? 'No trade' : 'Child') : people.tables.trades[t].name;
};
const now = (steps: [number, string][] = []) => {
  let v = '';
  for (const [y, x] of steps) if (y <= year) v = x;
  return v;
};
/** Known people are shown while the lore puts them in this region, and not after the books. */
const knownAt = (k: Known) => {
  const home = now(k.homes),
    t = people.tables;
  return (
    year <= NOVELS && home !== '' && t.places.some((p) => p.id === home) && (home !== 'forway' || k.region === t.region)
  );
};

async function open(id: string): Promise<void> {
  $('p-count').textContent = 'Opening the people…';
  const [file, lore] = await Promise.all([
    fetch(`${root.dataset.files}${id}.vppl`),
    fetch(`${root.dataset.files}known.json`),
  ]);
  if (!file.ok || !lore.ok || !file.body)
    throw new Error(`The people of this region couldn't be opened (${file.status}).`);
  people = unpack(
    new Uint8Array(await new Response(file.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),
  );
  kids = childrenOf(people.all);
  moves = movesOf(people);
  known = ((await lore.json()) as { people: Known[] }).people;
  const t = people.tables;
  order = [];
  t.names
    .map((n, i): [string, number] => [n, i])
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .forEach(([, i], k) => {
      order[i] = k;
    });
  const group = (label: string, kind: string, words: string[]) => {
    const g = document.createElement('optgroup');
    g.label = label;
    g.append(...words.map((w, i) => new Option(first(w), `${kind}${i}`)));
    return g;
  };
  // Villages that share one point on the map are listed under their town.
  const places = (): Node[] => {
    const towns = new Map<string, HTMLOptGroupElement>(),
      out: Node[] = [];
    t.places.forEach((p, i) => {
      const o = new Option(p.name, String(i));
      if (!p.in) {
        out.push(o);
        return;
      }
      let g = towns.get(p.in);
      if (!g) {
        g = document.createElement('optgroup');
        g.label = first(p.in);
        towns.set(p.in, g);
        out.push(g);
      }
      g.append(o);
    });
    return out;
  };
  home.replaceChildren(new Option('Everywhere', ''), ...places());
  like.replaceChildren(
    new Option('Any character', ''),
    new Option('Has a vice', 'v'),
    new Option('Has a secret', 's'),
    new Option('Known people', 'k'),
    group('Vices', 'v', t.vices),
    group(
      'Secrets',
      's',
      t.secrets.map((s) => s.name),
    ),
    group('Traits', 't', t.traits),
  );
}

/** Whether somebody is what the search and the character list ask for, as they were in a year. */
function wanted(): (i: number, y: number) => boolean {
  const words = find.value.trim().toLowerCase().split(/\s+/).filter(Boolean),
    [kind, n] = [like.value[0], like.value.slice(1)],
    t = people.tables;
  return (i, year) => {
    const p = people.all[i];
    if (kind === 'v' && !(isGrown(p, year) && (n ? p.vice === Number(n) : p.vice >= 0))) return false;
    if (kind === 's' && !(isGrown(p, year) && (n ? p.secret === Number(n) : p.secret >= 0))) return false;
    if (kind === 't' && !p.traits.includes(Number(n))) return false;
    if (kind === 'k') return false;
    if (!words.length) return true;
    const text = `${badge(people, p, year)} ${works(p, year)} ${t.meanings[t.names[at(p.names, year)]] ?? ''}`
      .toLowerCase()
      .replaceAll('-', ' ');
    return words.every((w) => text.includes(w.replaceAll('-', ' ')));
  };
}
function matches(): number[] {
  const wants = wanted(),
    place = home.value;
  return living(people, year)
    .filter((i) => (!place || at(people.all[i].homes, year) === Number(place)) && wants(i, year))
    .sort((a, b) => order[at(people.all[a].names, year)] - order[at(people.all[b].names, year)] || a - b);
}
/** The moves of the last years, up to the year on the slider. */
const lately = (): Move[] => moves.filter((m) => m.year <= year && m.year > year - Number(span.value));
const toTop = () =>
  $('p-one').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
const row = (key: number | string, name: string, line: string) => {
  const pic = typeof key === 'number' ? face(key, 48) : null,
    b = el('button', pic ? 'faced' : '', ...(pic ? [pic] : []), name, el('small', '', line)) as HTMLButtonElement;
  pic?.setAttribute('aria-hidden', 'true');
  b.type = 'button';
  b.setAttribute('aria-current', String(one === key));
  b.onclick = () => {
    show(key);
    if (matchMedia('(max-width: 760px)').matches) toTop();
  };
  return el('li', '', b);
};
function listMoves(): void {
  const wants = wanted(),
    place = home.value,
    found = lately()
      .filter((m) => (!place || m.from === Number(place) || m.to === Number(place)) && wants(m.who, m.year))
      .reverse();
  $('p-count').textContent =
    `${plural(found.length, 'move', 'moves')} from ${year - Number(span.value) + 1} to ${year} A.G.`;
  $('p-list').replaceChildren(
    ...found.slice(0, shown).map((m) => {
      const p = people.all[m.who];
      return row(
        m.who,
        badge(people, p, m.year),
        `${m.year}, ${placeName(m.from)} to ${placeName(m.to)}, aged ${m.year - p.born}`,
      );
    }),
  );
  $('p-next').hidden = found.length <= shown;
}
function list(): void {
  if (moving) return listMoves();
  const found = matches(),
    place = people.tables.places[Number(home.value)]?.id,
    said = find.value.trim().toLowerCase(),
    named = known.filter(
      (k) =>
        knownAt(k) &&
        (!home.value || now(k.homes) === place) &&
        (!like.value || like.value === 'k') &&
        `${k.badge} ${now(k.trades)}`.toLowerCase().includes(said),
    );
  $('p-count').textContent =
    `${plural(found.length, 'person', 'people')} in ${year} A.G.${named.length ? `, and ${plural(named.length, 'known person', 'known people')}` : ''}`;
  $('p-list').replaceChildren(
    ...named.map((k) => row(k.id, k.badge, `Known, ${year - k.born}${now(k.trades) ? `, ${now(k.trades)}` : ''}`)),
    ...found.slice(0, shown).map((i) => {
      const p = people.all[i];
      return row(i, badge(people, p, year), `${year - p.born}, ${works(p)}, ${lives(p)}`);
    }),
  );
  $('p-next').hidden = found.length <= shown;
}

const state = (p: Person) =>
  p.born > year
    ? `Born in ${p.born}`
    : p.died <= year
      ? `Died in ${p.died}, at ${p.died - p.born}`
      : `${year - p.born}, ${works(p)}`;
function card(i: number, me = false): HTMLElement {
  const p = people.all[i],
    pic = p.born > year ? null : face(i, 48);
  pic?.setAttribute('aria-hidden', 'true');
  const b = el(
    'button',
    `people-card${pic ? ' faced' : ''}${me ? ' me' : ''}${alive(p, year) ? '' : ' gone'}`,
    ...(pic ? [pic] : []),
    badge(people, p, Math.min(year, p.died - 1)),
    el('small', '', state(p)),
  ) as HTMLButtonElement;
  b.type = 'button';
  if (!me) b.onclick = () => show(i);
  return b;
}
function link(i: number): HTMLElement {
  const b = el('button', 'people-link', badge(people, people.all[i], year)) as HTMLButtonElement;
  b.type = 'button';
  b.onclick = () => show(i);
  return b;
}
const generation = (title: string, who: HTMLElement[]): HTMLElement[] =>
  who.length ? [el('section', 'people-gen', el('h4', '', title), el('div', '', ...who))] : [];

function person(i: number): Node[] {
  const p = people.all[i],
    t = people.tables,
    name = t.names[at(p.names, Math.max(year, p.born))],
    grown = isGrown(p, year),
    out: Node[] = [],
    up = (who: number[]) => [
      ...new Set(who.flatMap((q) => [people.all[q].mother, people.all[q].father]).filter((q) => q >= 0)),
    ];
  const pic = face(i, 144);
  if (pic) out.push(pic);
  out.push(el('h2', '', badge(people, p, Math.min(year, p.died - 1))));
  if (t.meanings[name]) out.push(el('p', 'people-what', `The name means “${t.meanings[name]}”.`));
  const trade = t.trades[at(p.trades, year)];
  out.push(
    el(
      'p',
      'people-what',
      `${state(p)}${alive(p, year) && trade?.tier ? ` (tier ${trade.tier})` : ''}. ${kind(p.female, grown)}, ${RACES[p.race]}. ${alive(p, year) ? 'Lives' : 'Lived'} in ${lives(p)}.`,
    ),
  );
  const tags = el('ul', 'people-tags', ...p.traits.map((x) => el('li', '', first(t.traits[x]))));
  if (grown && p.vice >= 0) tags.append(el('li', 'vice', `Vice: ${t.vices[p.vice]}`));
  if (grown && p.secret >= 0)
    tags.append(
      el('li', 'secret', `Secret: ${t.secrets[p.secret].name}`, ...(p.other >= 0 ? [' with ', link(p.other)] : [])),
    );
  out.push(tags, el('h3', '', 'Family'));
  const parents = up([i]),
    grand = up(parents),
    great = up(grand),
    partners = p.partners.map(([, q]) => q),
    sisters = [...new Set(parents.flatMap((q) => kids[q]))].filter((q) => q !== i),
    children = kids[i],
    cards = (who: number[]) => who.sort((a, b) => people.all[a].born - people.all[b].born).map((q) => card(q));
  out.push(
    ...generation('Great-grandparents', cards(great)),
    ...generation('Grandparents', cards(grand)),
    ...generation('Parents', cards(parents)),
    ...generation('Same generation', [card(i, true), ...partners.map((q) => card(q)), ...cards(sisters)]),
    ...generation('Children', cards([...children])),
    ...generation('Grandchildren', cards([...new Set(children.flatMap((q) => kids[q]))])),
  );
  if (!parents.length)
    out.push(
      el(
        'p',
        'people-what',
        p.homes[0][1] >= t.places.length
          ? `Their parents are in the ${lives(p, p.born)}.`
          : 'Their parents lived before the years kept here.',
      ),
    );
  // A baby thrown off Gandew's Goodbye Cliff grows up in Flatland, away from the parents.
  const cradle = p.mother >= 0 ? at(people.all[p.mother].homes, p.born) : p.homes[0][1];
  const life: [number, string][] = [
    [
      p.born,
      cradle === p.homes[0][1]
        ? `Born in ${lives(p, p.born)}`
        : `Born in ${placeName(cradle)}, thrown off the Goodbye Cliff, and brought up in ${lives(p, p.born)}`,
    ],
  ];
  p.homes.slice(1).forEach(([y, h]) => life.push([y, `Moved to ${placeName(h)}`]));
  const idle = (j: number) =>
    t.trades[j].tier
      ? ''
      : /street/.test(t.trades[j].name)
        ? 'Lost their home, and lived on the street'
        : 'Began laying flat'; // tier 0 isn't a trade
  p.trades.forEach(([y, j], k) =>
    life.push([
      y,
      idle(j) ||
        `${!k ? 'Started as' : t.trades[p.trades[k - 1][1]].tier ? 'Became' : 'Went back to work as'} ${/^[aeiou]/i.test(t.trades[j].name) ? 'an' : 'a'} ${t.trades[j].name.toLowerCase()}`,
    ]),
  );
  p.names.slice(1).forEach(([y, k]) => life.push([y, `Changed their name to ${t.names[k]}`]));
  p.guilds.forEach(([y, g], k) => {
    if (y > p.born || k) life.push([y, `Joined ${t.guilds[g]}`]);
  });
  p.partners.forEach(([y, q]) => life.push([y, `Settled down with ${t.names[at(people.all[q].names, y)]}`]));
  children.forEach((q) => life.push([people.all[q].born, `Had a child, ${t.names[people.all[q].names[0][1]]}`]));
  life.push([p.died, `Died at ${p.died - p.born}`]);
  out.push(
    el('h3', '', 'Life'),
    el(
      'ol',
      'people-life',
      ...life.sort((a, b) => a[0] - b[0]).map(([y, what]) => el('li', '', el('b', '', String(y)), what)),
    ),
  );
  return out;
}
function knownPerson(k: Known): Node[] {
  const by = (id?: string) => known.find((x) => x.id === id),
    cards = (all: (Known | undefined)[]) =>
      all
        .filter((x) => x !== undefined)
        .map((x) => {
          const b = el('button', 'people-card', x.badge, el('small', '', `Born in ${x.born}`)) as HTMLButtonElement;
          b.type = 'button';
          b.onclick = () => show(x.id);
          return b;
        });
  const place = knownAt(k) ? people.tables.places.find((p) => p.id === now(k.homes))?.name : '',
    more = el('a', '', 'What the lore says') as HTMLAnchorElement;
  more.href = `https://www.husbandoutworld.com/lore/characters/#${k.lore}`;
  const drawn = facts?.lore[k.lore],
    pic = drawn
      ? [
          Object.assign(document.createElement('img'), {
            className: 'people-face',
            src: `${root.dataset.files}faces/${drawn}.png`,
            alt: `Pixel art of ${k.badge}`,
            width: 144,
            height: 144,
          }),
        ]
      : [];
  return [
    ...pic,
    el('h2', '', k.badge),
    el(
      'p',
      'people-what',
      `${year - k.born >= 0 ? `${year - k.born} years old` : `Born in ${k.born}`}. ${kind(k.gender === 'f', year - k.born >= 18)}, ${k.race.toLowerCase()}.${now(k.trades) ? ` ${now(k.trades)}.` : ''}${place ? ` Lives in ${place}.` : ''}`,
    ),
    el('p', 'people-what', 'A known person: written by hand, only from the lore. ', more),
    ...generation('Parents', cards([by(k.mother), by(k.father)])),
    ...generation('Partner', cards(known.filter((x) => x.id === k.partner || x.partner === k.id))),
    ...generation('Children', cards(known.filter((x) => x.mother === k.id || x.father === k.id))),
  ];
}
function show(key: number | string): void {
  one = key;
  const k = typeof key === 'string' ? known.find((x) => x.id === key) : undefined;
  const back = el('button', 'people-btn', 'Back to the map of moves') as HTMLButtonElement;
  back.type = 'button';
  back.onclick = showMoves;
  $('p-one').replaceChildren(
    ...(moving ? [back] : []),
    ...(typeof key === 'number' ? person(key) : k ? knownPerson(k) : []),
  );
  history.replaceState(null, '', `#${region.value}/${year}/${key}${moving ? '/moves' : ''}`);
  list();
}
function showMoves(): void {
  one = null;
  $('p-one').replaceChildren(
    ...movesPanel(
      people.tables,
      lately(),
      spots,
      home.value === '' ? -1 : Number(home.value),
      Number(span.value),
      year,
      (h) => {
        home.value = home.value === String(h) ? '' : String(h);
        shown = PAGE;
        showMoves();
        toTop();
      },
    ),
  );
  history.replaceState(null, '', `#${region.value}/${year}/moves`);
  list();
}
/** What the right side shows again after the year or a choice changed. */
const again = () => (one !== null ? show(one) : moving ? showMoves() : list());
/** The map's file is only fetched when somebody looks at the moves. */
async function turn(on: boolean, who: number | string | null = null): Promise<void> {
  if (on && !Object.keys(spots).length) {
    const map = await loading('the map', fetch(root.dataset.map!));
    if (!map.ok) throw new Error(`The map couldn't be opened (${map.status}).`);
    for (const p of ((await map.json()) as { places: (Spot & { id: string })[] }).places)
      spots[p.id] = { x: p.x, y: p.y, kind: p.kind };
  }
  moving = on;
  shown = PAGE;
  $('p-span-row').hidden = !on;
  $('p-people').setAttribute('aria-pressed', String(!on));
  $('p-moves').setAttribute('aria-pressed', String(on));
  if (on && who === null) showMoves();
  else show(who ?? one ?? somebody());
}
/** Somebody with a family worth looking at, so the page never opens empty. */
function somebody(): number {
  const all = living(people, year);
  return (
    all.find((i) => {
      const p = people.all[i];
      return (
        isGrown(p, year) &&
        year - p.born < 60 &&
        p.mother >= 0 &&
        people.all[p.mother].mother >= 0 &&
        kids[i].length > 1 &&
        p.vice >= 0 &&
        p.secret >= 0 &&
        p.names.length > 1
      );
    }) ?? all[0]
  );
}

let waiting = 0;
function go(y: number): void {
  year = Math.min(to, Math.max(from, Math.round(y)));
  slider.value = String(year);
  yearBox.value = String(year);
  shown = PAGE;
  cancelAnimationFrame(waiting);
  waiting = requestAnimationFrame(again);
}
find.value = new URLSearchParams(location.search).get('find') ?? '';
slider.oninput = () => go(Number(slider.value));
yearBox.onchange = () => go(Number(yearBox.value) || year);
$('p-less').onclick = () => go(year - 5);
$('p-more').onclick = () => go(year + 5);
find.oninput = like.onchange = () => {
  shown = PAGE;
  list();
};
home.onchange = span.onchange = () => {
  shown = PAGE;
  if (moving && one === null) showMoves();
  else list();
};
$('p-people').onclick = () => {
  turn(false).catch(failed);
};
$('p-moves').onclick = () => {
  turn(true).catch(failed);
};
$('p-next').onclick = () => {
  shown += PAGE;
  list();
};

async function start(): Promise<void> {
  const [, there, when, who, also] = location.hash.match(/^#([a-z-]+)\/(\d+)\/([\w-]+?)(\/moves)?$/) ?? [];
  if (there && [...region.options].some((o) => o.value === there)) region.value = there;
  await loading('the people', open(region.value));
  loading('the faces', openFaces())
    .then(() => {
      if (faces) again();
    })
    .catch(() => {}); // the page works without them
  if (when) {
    year = Math.min(to, Math.max(from, Number(when)));
    slider.value = yearBox.value = String(year);
  }
  if (who === 'moves') return turn(true);
  const n = Number(who);
  await turn(!!also, who && known.some((k) => k.id === who) ? who : who && people.all[n] ? n : somebody());
}
region.onchange = () => {
  one = null;
  moving = false;
  history.replaceState(null, '', location.pathname);
  start().catch(failed);
};
const failed = (error: unknown) => {
  $('p-count').textContent = error instanceof Error ? error.message : String(error);
};
start().catch(failed);
