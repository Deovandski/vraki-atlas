// PanZoom (reusable component): move and zoom an SVG drawing with a mouse, a trackpad, fingers or the keyboard.
//
//   <svg id="map" tabindex="0" role="application" aria-label="Map"><g> … the drawing, in its own units … </g></svg>
//
//   const stage = new PanZoom(document.querySelector('#map'), {
//     bounds: [0, 0, 4000, 2000],                     // the drawing's box, in its own units: x0, y0, x1, y1
//     tap: (point, target) => { … },                  // pressed without moving; point is in the drawing's units
//     grab: (point, target) => ({ move, end, cancel }) // return something to drag it, or nothing to move the map
//   });
//   stage.fit();  stage.show([x0, y0, x1, y1]);  stage.zoomBy(1.5);  stage.setBounds([…], home);
//
// Options: bounds, home (what fit() shows, when not everything), maxZoom (default 60: how far in, as a multiple of the whole drawing), tap, grab, hover(point | null),
// onview(view) after every move. The svg's first <g> gets the transform, and the svg gets the custom property --inv
// (1 / zoom), so a thing that must keep its size on the screen is drawn inside
// <g style="transform: scale(var(--inv))">.
// Keys on the focused svg: + and - zoom, 0 shows everything, the arrows move the map (a page that wants the arrows for
// itself handles the key first and calls preventDefault()). Two fingers pinch. No animation, so there is nothing to
// switch off for reduced motion. It saves nothing and sends nothing. New here (HusbandOutWorld's layer-map.js scrolls a
// finished picture; this one is for a drawing that is being edited).

export type XY = [number, number];
export type Box = [number, number, number, number];
export interface Drag { move(to: XY): void; end(to: XY): void; cancel(): void }
export interface PanZoomOptions {
  bounds: Box;
  /** What fit() and the 0 key show, when that isn't the whole drawing. */
  home?: Box;
  maxZoom?: number;
  tap?: (point: XY, target: Element) => void;
  grab?: (point: XY, target: Element) => Drag | null | undefined;
  hover?: (point: XY | null) => void;
  onview?: (view: { x: number; y: number; k: number }) => void;
}

const SLOP = 5; // pixels a press may wander and still be a press

export class PanZoom {
  view = { x: 0, y: 0, k: 1 };
  private svg: SVGSVGElement;
  private options: PanZoomOptions;
  private fingers = new Map<number, XY>();
  private press: { at: XY; target: Element; drag: Drag | null; moved: boolean } | null = null;
  private pinch = 0;

  constructor(svg: SVGSVGElement, options: PanZoomOptions) {
    this.svg = svg;
    this.options = options;
    svg.style.touchAction = 'none';
    svg.addEventListener('pointerdown', (e) => this.down(e));
    svg.addEventListener('pointermove', (e) => this.move(e));
    svg.addEventListener('pointerup', (e) => this.up(e, false));
    svg.addEventListener('pointercancel', (e) => this.up(e, true));
    svg.addEventListener('pointerleave', () => options.hover?.(null));
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0016)), this.spot(e));
    }, { passive: false });
    svg.addEventListener('keydown', (e) => this.key(e));
    // When the room for it changes (a panel opens, the phone turns), what was in the middle stays there.
    let size: XY = [0, 0];
    new ResizeObserver(() => {
      const { width, height } = svg.getBoundingClientRect(), [w, h] = size;
      size = [width, height];
      if (w && h && width && height) this.set({ ...this.view, x: this.view.x + (width - w) / 2, y: this.view.y + (height - h) / 2 });
    }).observe(svg);
  }

  setBounds(bounds: Box, home?: Box): void { this.options.bounds = bounds; this.options.home = home; }
  /** From the screen (pixels from the svg's corner) to the drawing's own units. */
  toDrawing([x, y]: XY): XY { return [(x - this.view.x) / this.view.k, (y - this.view.y) / this.view.k]; }
  fit(): void { this.show(this.options.home ?? this.options.bounds, 0.08); }

  /** Show a box of the drawing, whole, with a margin (a share of the screen). */
  show([x0, y0, x1, y1]: Box, margin = 0.15): void {
    const { width, height } = this.svg.getBoundingClientRect();
    if (!width || !height) return;
    const k = this.limit(Math.min(width / Math.max(x1 - x0, 1e-6), height / Math.max(y1 - y0, 1e-6)) * (1 - margin));
    this.set({ k, x: width / 2 - ((x0 + x1) / 2) * k, y: height / 2 - ((y0 + y1) / 2) * k });
  }
  zoomBy(factor: number, at?: XY): void {
    const { width, height } = this.svg.getBoundingClientRect();
    const [x, y] = at ?? [width / 2, height / 2];
    const k = this.limit(this.view.k * factor), [mx, my] = this.toDrawing([x, y]);
    this.set({ k, x: x - mx * k, y: y - my * k });
  }

  private whole(): number {
    const { width, height } = this.svg.getBoundingClientRect(), [x0, y0, x1, y1] = this.options.bounds;
    return Math.min(width / (x1 - x0), height / (y1 - y0)) || 1;
  }
  private limit(k: number): number {
    const whole = this.whole();
    return Math.min(Math.max(k, whole * 0.6), whole * (this.options.maxZoom ?? 60));
  }
  private set(view: { x: number; y: number; k: number }): void {
    // The middle of the screen never leaves the drawing, so it can't be lost.
    const { width, height } = this.svg.getBoundingClientRect(), [x0, y0, x1, y1] = this.options.bounds;
    const hold = (v: number, size: number, a: number, b: number) => Math.min(Math.max(v, size / 2 - b * view.k), size / 2 - a * view.k);
    this.view = { k: view.k, x: hold(view.x, width, x0, x1), y: hold(view.y, height, y0, y1) };
    this.svg.querySelector('g')?.setAttribute('transform', `translate(${this.view.x} ${this.view.y}) scale(${this.view.k})`);
    this.svg.style.setProperty('--inv', String(1 / this.view.k));
    this.options.onview?.(this.view);
  }
  private spot(e: MouseEvent): XY {
    const box = this.svg.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  }
  private spread(): number {
    const [a, b] = [...this.fingers.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  private middle(): XY {
    const [a, b] = [...this.fingers.values()];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  }

  private down(e: PointerEvent): void {
    if (e.button > 0) return;
    const at = this.spot(e), target = e.target as Element;
    this.fingers.set(e.pointerId, at);
    try { this.svg.setPointerCapture(e.pointerId); } catch { /* the finger is already up */ }
    if (this.fingers.size === 1) this.press = { at, target, moved: false, drag: this.options.grab?.(this.toDrawing(at), target) ?? null };
    else if (this.fingers.size === 2) {
      this.press?.drag?.cancel();
      this.press = null;
      this.pinch = this.spread();
    }
  }
  private move(e: PointerEvent): void {
    const at = this.spot(e), last = this.fingers.get(e.pointerId);
    this.options.hover?.(this.toDrawing(at));
    if (!last) return;
    if (this.fingers.size === 2) {
      const before = this.middle();
      this.fingers.set(e.pointerId, at);
      const after = this.middle(), spread = this.spread();
      this.set({ ...this.view, x: this.view.x + after[0] - before[0], y: this.view.y + after[1] - before[1] });
      if (this.pinch) this.zoomBy(spread / this.pinch, after);
      this.pinch = spread;
      return;
    }
    if (!this.press) { this.fingers.set(e.pointerId, at); return; }
    if (!this.press.moved && Math.hypot(at[0] - this.press.at[0], at[1] - this.press.at[1]) < SLOP) return;
    this.press.moved = true;
    if (this.press.drag) this.press.drag.move(this.toDrawing(at));
    else this.set({ ...this.view, x: this.view.x + at[0] - last[0], y: this.view.y + at[1] - last[1] });
    this.fingers.set(e.pointerId, at);
  }
  private up(e: PointerEvent, cancelled: boolean): void {
    if (!this.fingers.delete(e.pointerId)) return;
    this.pinch = 0;
    const press = this.press;
    this.press = null;
    if (!press || this.fingers.size) return;
    const at = this.toDrawing(this.spot(e));
    if (cancelled) press.drag?.cancel();
    else if (press.moved) press.drag?.end(at);
    else { press.drag?.cancel(); this.options.tap?.(this.toDrawing(press.at), press.target); }
  }
  private key(e: KeyboardEvent): void {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const by: Record<string, XY> = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };
    if (e.key === '+' || e.key === '=') this.zoomBy(1.4);
    else if (e.key === '-') this.zoomBy(1 / 1.4);
    else if (e.key === '0') this.fit();
    else if (by[e.key]) this.set({ ...this.view, x: this.view.x + by[e.key][0], y: this.view.y + by[e.key][1] });
    else return;
    e.preventDefault();
  }
}
