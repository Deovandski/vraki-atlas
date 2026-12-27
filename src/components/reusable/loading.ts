// What a page is still loading after it opened: the counting behind StatusBar.astro, whose top comment says how to use it.
// Without a StatusBar on the page this only counts, so code that is also used elsewhere can go on calling it.

const now = new Set<{ what: string }>(),
  /** What came in once: the browser has it by then, so asking for it again is no news. */
  came = new Set<string>();
/** Of this run, which ends once nothing has been on its way for a moment. */
let done = 0,
  total = 0,
  ending: ReturnType<typeof setTimeout> | undefined,
  tell = (): void => {};
/** Letters in the bar. */
const WIDE = 12;

/** Counts something that is on its way, and hands it back. `what` follows the word "Loading". With `once`, a name such
 *  as its address, it only counts until it has come in for the first time. */
export function loading<T>(what: string, coming: Promise<T>, once?: string): Promise<T> {
  if (once && came.has(once)) return coming;
  const it = { what },
    over = (): void => {
      now.delete(it);
      done += 1;
      // One thing often asks for the next, so a run goes on for a moment.
      if (!now.size)
        ending = setTimeout(() => {
          done = total = 0;
          tell();
        }, 300);
      tell();
    };
  clearTimeout(ending);
  now.add(it);
  total += 1;
  tell();
  coming.then(() => {
    if (once) came.add(once);
    over();
  }, over);
  return coming;
}
/** The same for a picture that the page shows by its address alone, such as one in an SVG. */
export function loadingPicture(what: string, address: string): void {
  if (came.has(address)) return;
  const image = new Image();
  void loading(what, new Promise((come, fail) => ((image.onload = come), (image.onerror = fail))), address).catch(
    () => {}, // whoever shows it deals with that
  );
  image.src = address;
}

/** Says the count in a StatusBar, or that everything is there. What comes in within `wait` milliseconds is never mentioned. */
export function showLoading(row: HTMLElement, { wait = 300, pictures = 'the pictures', ready = 'Ready' } = {}): void {
  const bar = row.querySelector<HTMLElement>('[role="progressbar"]')!,
    words = row.querySelector<HTMLElement>('b')!;
  let due: ReturnType<typeof setTimeout> | undefined,
    late = false;
  tell = () => {
    if (total && !late) {
      due ??= setTimeout(() => {
        due = undefined;
        late = !!now.size; // what was quick is over by now
        if (late) tell();
      }, wait);
      return;
    }
    if (!total) {
      clearTimeout(due);
      due = undefined;
      late = false;
    }
    // While the next thing may still be asked for, the last words stay.
    const [first] = now;
    row.classList.toggle('is-loading', late);
    bar.hidden = !late;
    if (!late) words.textContent = ready;
    else if (first) words.textContent = `Loading ${first.what}${total > 1 ? ` · ${done} of ${total}` : ''}`;
    const part = total ? done / total : 0,
      full = Math.floor(part * WIDE);
    bar.textContent = `[${'█'.repeat(full)}${'░'.repeat(WIDE - full)}]`;
    bar.setAttribute('aria-valuenow', String(Math.round(part * 100)));
    bar.setAttribute('aria-valuetext', words.textContent!);
  };
  // Pictures that the browser leaves until they are near the screen.
  const near = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) {
      const image = target as HTMLImageElement;
      if (!isIntersecting) continue;
      near.unobserve(image);
      if (!image.complete)
        void loading(
          pictures,
          new Promise((come) => {
            for (const end of ['load', 'error']) image.addEventListener(end, come, { once: true });
          }),
        );
    }
  });
  for (const image of document.querySelectorAll('img[loading="lazy"]')) near.observe(image);
  tell();
}
