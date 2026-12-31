// The Models page (src/pages/models.astro): shows one model at a time, the one after the # of the address, and what
// stands beside it. The turning is ModelViewer's.
import { loading } from '../components/reusable/loading.ts';
import { readGlb } from '../components/reusable/read-glb.ts';
import { LOOKS, viewerOf, type Piece } from '../components/reusable/model-viewer.ts';
import type { Solid } from '../models/model.ts';
import { somebody } from '../models/somebody.ts';

const page = document.getElementById('models')!,
  show = document.getElementById('models-show')!,
  said = document.getElementById('models-said')!,
  key = document.getElementById('models-key')!,
  sections = [...page.querySelectorAll<HTMLElement>('.models-facts > section')],
  viewer = viewerOf(show.querySelector('[data-model-viewer]')!),
  box = (name: string): HTMLInputElement => show.querySelector(`[name="${name}"]`)!,
  on = (name: string): boolean => box(name).checked && !box(name).closest('label')!.hidden;
/** The same three colours as in models.css. */
const SURE: Record<string, string> = { drawn: '3b7dd8', stated: '2a9d6f', proposed: 'e8912d' };
let now: HTMLElement;
/** Shows one group of the list. */
function group(id: string): void {
  for (const b of page.querySelectorAll<HTMLElement>('.models-groups button'))
    b.setAttribute('aria-pressed', String(b.dataset.group === id));
  for (const g of page.querySelectorAll<HTMLElement>('.models-group')) g.hidden = g.dataset.group !== id;
}

/** What one bumps into, to see through, with four corners or round. */
function solids(all: Solid[]): Piece[] {
  return all.map(({ form, at, size, up = 0, turn = 0 }) => {
    const n = form === 'box' ? 4 : 28,
      a = (turn * Math.PI) / 180,
      corners = Array.from({ length: n }, (_, i) => {
        const t = ((i + 0.5) / n) * 2 * Math.PI,
          far = form === 'box' ? Math.SQRT1_2 : 0.5,
          [x, z] = [Math.cos(t) * far * size[0], Math.sin(t) * far * size[2]];
        return [at[0] + x * Math.cos(a) - z * Math.sin(a), at[1] + x * Math.sin(a) + z * Math.cos(a)];
      }),
      piece: Piece = { colour: 'd23b6b', solid: 0.32, at: [], tri: [] },
      put = (points: number[][]): void => {
        const from = piece.at.length / 3;
        piece.at.push(...points.flat());
        for (let i = 2; i < points.length; i++) piece.tri.push(from, from + i - 1, from + i);
      };
    corners.forEach(([x, z], i) => {
      const [u, w] = corners[(i + 1) % n];
      put([[u, up, w], [x, up, z], [x, up + size[1], z], [u, up + size[1], w]]); // prettier-ignore
    });
    put(corners.map(([x, z]) => [x, up + size[1], z]).reverse());
    return piece;
  });
}
const fetched = new Map<string, Promise<Piece[]>>();
const pieces = (file: string): Promise<Piece[]> => {
  let it = fetched.get(file);
  if (!it) {
    it = fetch(file).then(async (r) => readGlb(new Uint8Array(await r.arrayBuffer())).parts);
    fetched.set(file, it);
  }
  return it;
};

/** What one bumps into, of every model. It loads when somebody first asks to see it. */
let bodies: Promise<Record<string, Solid[]>> | undefined;
const solidOf = (id: string): Promise<Solid[]> =>
  (bodies ??= fetch(show.dataset.solid!).then((r) => r.json() as Promise<Record<string, Solid[]>>)).then(
    (all) => all[id],
  );

async function dress(): Promise<void> {
  const it = now,
    { model } = viewer;
  if (!model) return;
  const more: Piece[] = [];
  if (on('partner')) more.push(...(await loading('what goes with it', pieces(it.dataset.partner!))));
  if (on('solid')) more.push(...solids(await loading('what one bumps into', solidOf(it.id))));
  if (it !== now) return;
  if (on('person')) more.push(...somebody(model.box));
  viewer.paint = on('sure') ? ({ extras }) => SURE[String(extras?.basis)] ?? null : null;
  key.hidden = !on('sure');
  viewer.beside(more);
}
async function open(): Promise<void> {
  said.textContent = '';
  try {
    if (await loading('the model', viewer.open(on('light') ? now.dataset.light! : now.dataset.file!))) await dress();
  } catch (error) {
    console.error(error);
    said.textContent = 'The model couldn’t be loaded. Check the connection and choose it again.';
  }
}
/** After a switch: the model stays, and what stands with it changes. */
async function again(): Promise<void> {
  said.textContent = '';
  try {
    await dress();
  } catch (error) {
    console.error(error);
    bodies = undefined;
    fetched.clear();
    said.textContent = 'That couldn’t be loaded. Check the connection and press it again.';
  }
}
/** Shows the model of the address, or the first one. */
function choose(): void {
  const id = decodeURIComponent(location.hash.slice(1)),
    next = sections.find((s) => s.id === id) ?? now ?? sections[0];
  if (next === now) return;
  now = next;
  for (const s of sections) s.hidden = s !== now;
  for (const a of page.querySelectorAll<HTMLElement>('.models-list a')) {
    const mine = a.dataset.model === now.id;
    a.toggleAttribute('aria-current', mine);
    if (mine) group(a.closest<HTMLElement>('.models-group')!.dataset.group!);
    // On a phone the list is a strip: bring the chosen one into sight, without moving the page.
    if (mine) {
      const strip = a.closest('ul')!;
      strip.scrollLeft = a.offsetLeft - (strip.clientWidth - a.clientWidth) / 2;
    }
  }
  const { light, partner, partnerWords, sure } = now.dataset;
  for (const [name, there] of Object.entries({ light, partner, sure }))
    show.querySelector<HTMLElement>(`[data-for="${name}"]`)!.hidden = there === undefined;
  document.getElementById('models-partner')!.textContent = partnerWords ?? '';
  const canvas = show.querySelector('canvas')!;
  canvas.setAttribute('aria-label', `${now.querySelector('h2')!.textContent}. ${canvas.dataset.hint}`);
  viewer.look = { ...LOOKS.start };
  void open();
}

page.classList.add('is-live');
show.hidden = false;
page.querySelector<HTMLElement>('.models-groups')!.hidden = false;
show.addEventListener(
  'change',
  ({ target }) => void ((target as HTMLInputElement).name === 'light' ? open() : again()),
);
// A press on the list chooses, and the page stays where it is instead of going to the facts.
page.querySelector('.models-list')!.addEventListener('click', (e) => {
  const a = (e.target as Element).closest<HTMLAnchorElement>('a[data-model]'),
    { ctrlKey, metaKey, shiftKey } = e as MouseEvent;
  if (!a || ctrlKey || metaKey || shiftKey) return;
  e.preventDefault();
  history.pushState(null, '', a.hash);
  choose();
});
page.querySelector('.models-groups')!.addEventListener('click', (e) => {
  const id = (e.target as Element).closest<HTMLElement>('button')?.dataset.group;
  if (id) group(id);
});
addEventListener('popstate', choose);
choose();
// The browser goes to the facts after the #, and what somebody came to see is above them.
if (location.hash) requestAnimationFrame(() => page.scrollIntoView());
