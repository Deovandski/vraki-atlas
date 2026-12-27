// The live stats on the right of StatusBar.astro, loaded once the page is quiet: how many pictures a second the browser
// paints, the memory of the page, what it has downloaded, and the processor and graphics card it runs on. A browser that
// doesn't share something shows "n/a". Everything stays on the page.

/** The graphics card as the browser names it, or nothing. How busy it is, no browser tells a page. */
export function gpuName(): string {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info'),
      name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext(); // a page may only have a few of them
    return name;
  } catch {
    return '';
  }
}
/** "ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)" says "Apple M2". */
export const shortGpu = (name: string): string =>
  (/^ANGLE \([^,]+, (.+)\)$/.exec(name)?.[1] ?? name)
    .replace(/^ANGLE Metal Renderer: |^Vulkan [\d.]+ \(|^Mesa /, '')
    .replace(
      / \(0x.*| Direct3D.*|, (?:Unspecified Version|D3D|OpenGL|Vulkan|SwiftShader driver).*| \(LLVM.*|\/PCIe.*/,
      '',
    )
    .trim();
const size = (bytes: number): string => {
  const mb = bytes / 1024 / 1024;
  if (mb < 1) return `${Math.round(bytes / 1024)} KB`;
  return mb < 1024 ? `${mb.toFixed(mb < 10 ? 1 : 0)} MB` : `${(mb / 1024).toFixed(1)} GB`;
};

/** Writes the stats into the row and keeps them up to date while the page is in sight. */
export function showStats(box: HTMLElement): void {
  const NA = 'n/a',
    set = (key: string, says: string, title = ''): void => {
      let el = box.querySelector<HTMLElement>(`[data-stat="${key}"]`);
      if (!el) {
        el = document.createElement('span');
        el.dataset.stat = key;
        el.append(document.createElement('i'), document.createElement('b'));
        el.firstChild!.textContent = key;
        box.append(el);
      }
      if (el.lastChild!.textContent !== says) el.lastChild!.textContent = says;
      if (title && el.title !== title) el.title = title;
    };
  set('FPS', '…', 'Pictures the browser paints in a second');
  set('MEM', NA, 'Memory of this page’s scripts, as this browser tells it');
  set('NET', '…', 'Downloaded since the page opened');
  set('CPU', navigator.hardwareConcurrency ? `${navigator.hardwareConcurrency} cores` : NA, 'Processor cores');
  const gpu = gpuName();
  set('GPU', shortGpu(gpu) || NA, gpu || 'This browser doesn’t name the graphics card');

  const [page] = performance.getEntriesByType('navigation') as PerformanceResourceTiming[];
  let got = page?.transferSize ?? 0,
    files = 1;
  new PerformanceObserver((list) => {
    for (const it of list.getEntries() as PerformanceResourceTiming[]) {
      got += it.transferSize || 0;
      files += 1;
    }
  }).observe({ type: 'resource', buffered: true });

  const look = (): void => {
    if (document.hidden) return;
    const { memory } = performance as Performance & { memory?: { usedJSHeapSize: number } };
    if (memory) set('MEM', size(memory.usedJSHeapSize));
    set('NET', size(got), `Downloaded since the page opened: ${files} files`);
    // Counting every frame would keep a page that stands still awake, so it counts for half a second at a time.
    let first = 0,
      frames = 0;
    const frame = (at: number): void => {
      first ||= at;
      if (at - first < 500) {
        frames += 1;
        requestAnimationFrame(frame);
      } else set('FPS', String(Math.round((frames * 1000) / (at - first))));
    };
    requestAnimationFrame(frame);
  };
  look();
  setInterval(look, 2000);
}
