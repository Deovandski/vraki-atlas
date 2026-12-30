// The working part of ModelViewer.astro, whose top comment says how to use it: draws a 3D model with WebGL, without a
// library, and turns it round. It draws only when something changes, never by itself.
import { looks, readGlb, type Read, type ReadPart } from './read-glb.ts';

/** Something that is drawn: a part of a model, or what a page puts beside it. */
export type Piece = Pick<ReadPart, 'at' | 'tri' | 'colour' | 'glows'> & {
  /** Where its corners look. Left out, it is worked out from the triangles. */
  look?: number[];
  /** 0 to 1. What can be seen through is drawn last. */
  solid?: number;
};
type V3 = [number, number, number];

const VERTEX = `#version 300 es
in vec3 at; in vec3 look; uniform mat4 camera; out vec3 n; out vec3 p;
void main() { n = look; p = at; gl_Position = camera * vec4(at, 1.0); }`;
// The same light as the pictures that a page may show beside it: from above, a little from the reader's right.
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 n; in vec3 p; uniform vec4 paint; uniform vec3 sun; uniform float lamp, ground, reach; uniform vec3 middle, line; out vec4 seen;
void main() {
  if (ground > 0.5) {
    vec2 near = abs(p.xz - floor(p.xz + 0.5)), wide = fwidth(p.xz);
    vec2 on = 1.0 - smoothstep(wide * 0.6, wide * 1.6, near);
    float far = length(p.xz - middle.xz) / reach;
    seen = vec4(mix(paint.rgb, line, max(on.x, on.y) * 0.9), 1.0 - smoothstep(0.82, 1.0, far));
  } else {
    float lit = lamp > 0.5 ? 1.05 : 0.6 + 0.45 * max(0.0, dot(normalize(n), sun));
    seen = vec4(min(paint.rgb * lit, 1.0), paint.a);
  }
  seen.rgb *= seen.a;
}`;
const rgb = (hex: string): V3 => [0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255) as V3;
const unit = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** How the reader stands: how far round it, clockwise from its front, how far up, and how close. In degrees. */
export interface Look {
  turn: number;
  up: number;
  close: number;
}
/** The first look, and what the buttons go to. */
export const LOOKS: Record<string, Look> = {
  start: { turn: -32, up: 24, close: 1 },
  front: { turn: 0, up: 8, close: 1 },
  side: { turn: 90, up: 8, close: 1 },
  back: { turn: 180, up: 8, close: 1 },
  above: { turn: 0, up: 89, close: 1 },
};
const between = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));

/** Where the reader's eye is, and what turns the model's metres into the screen. `size` is how much has to fit in. */
export function camera(
  { turn, up, close }: Look,
  middle: V3,
  size: number,
  wide: number,
): { matrix: Float32Array; right: V3 } {
  const [a, b] = [(turn * Math.PI) / 180, (up * Math.PI) / 180],
    back: V3 = [-Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)],
    right: V3 = [Math.cos(a), 0, Math.sin(a)],
    over = cross(back, right),
    // A narrow window has to stand farther away, or the sides are cut off.
    far = (size * 4 * Math.max(1, 1.15 / wide)) / close,
    eye = middle.map((v, i) => v + back[i] * far) as V3,
    zoom = 3.1,
    [near, end] = [Math.max(size * 0.02, far - size * 4), far + size * 8],
    z = (end + near) / (near - end);
  const row = (v: V3, by: number): number[] => [v[0] * by, v[1] * by, v[2] * by, -dot(v, eye) * by];
  const rows = [
      row(right, zoom / wide),
      row(over, zoom),
      row(back, z).map((v, i) => v + (i === 3 ? (2 * end * near) / (near - end) : 0)),
      row(back, -1),
    ],
    matrix = new Float32Array(16);
  rows.forEach((r, y) => r.forEach((v, x) => (matrix[x * 4 + y] = v)));
  return { matrix, right };
}

interface Drawn {
  piece: Piece;
  shape: WebGLVertexArrayObject;
  buffers: WebGLBuffer[];
  count: number;
}

export class ModelViewer {
  readonly el: HTMLElement;
  /** The model that is shown, once it is there. */
  model: Read | null = null;
  look: Look = { ...LOOKS.start };
  /** Gives a part another colour than its own, or null for its own. */
  paint: ((part: ReadPart) => string | null) | null = null;
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private drawn: Drawn[] = [];
  private floor: Drawn | null = null;
  private more: Piece[] = [];
  private box: [V3, V3] = [
    [-1, 0, -1],
    [1, 1, 1],
  ];
  private due = 0;
  private asked = 0;

  constructor(el: HTMLElement) {
    this.el = el;
    this.canvas = el.querySelector('canvas')!;
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.gl = this.program = null;
    });
    this.canvas.addEventListener('webglcontextrestored', () => this.build());
    new ResizeObserver(() => this.draw()).observe(this.canvas);
    this.listen();
  }

  /** Fetches a model and shows it. It is read once, so its numbers are there for the page too. */
  async open(address: string): Promise<Read | null> {
    const mine = ++this.asked,
      answer = await fetch(address);
    if (!answer.ok) throw new Error(`${address}: ${answer.status}`);
    const model = readGlb(new Uint8Array(await answer.arrayBuffer()));
    if (mine !== this.asked) return null; // another one was asked for in the meantime
    this.model = model;
    this.build();
    return model;
  }
  /** What stands beside the model or around it: a person for its size, for example. */
  beside(pieces: Piece[]): void {
    this.more = pieces;
    this.build();
  }
  /** Looks from somewhere else. */
  from(look: Partial<Look>): void {
    const it = { ...this.look, ...look };
    this.look = { turn: it.turn % 360, up: between(it.up, -10, 89), close: between(it.close, 0.5, 8) };
    this.draw();
  }

  // ---- drawing
  /** Hands everything to the graphics card again. */
  build(): void {
    if (!this.model) return;
    const gl = (this.gl ??= this.canvas.getContext('webgl2', { antialias: true, alpha: true }));
    if (!gl) {
      this.el.classList.add('has-no-3d');
      return;
    }
    if (!this.program && !this.start(gl)) return;
    for (const d of [...this.drawn, ...(this.floor ? [this.floor] : [])]) {
      gl.deleteVertexArray(d.shape);
      for (const b of d.buffers) gl.deleteBuffer(b);
    }
    const parts = this.model.parts.map((p): Piece => ({ ...p, ...this.painted(p) })),
      all = [...parts, ...this.more];
    this.box = [
      [Infinity, 0, Infinity],
      [-Infinity, 0, -Infinity],
    ];
    for (const { at } of all)
      for (let i = 0; i < at.length; i++) {
        this.box[0][i % 3] = Math.min(this.box[0][i % 3], at[i]);
        this.box[1][i % 3] = Math.max(this.box[1][i % 3], at[i]);
      }
    this.drawn = all.map((p) => this.put(gl, p)).sort((a, b) => (b.piece.solid ?? 1) - (a.piece.solid ?? 1));
    const { middle, size } = this.room,
      r = size * 1.7,
      y = -0.002;
    this.floor = this.put(gl, {
      colour: 'c9c6bd',
      at: [-r, y, -r, r, y, -r, r, y, r, -r, y, r].map((v, i) => (i % 3 === 1 ? v : v + middle[i % 3])),
      look: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      tri: [0, 2, 1, 0, 3, 2],
    });
    this.draw();
  }
  private painted(part: ReadPart): { colour?: string; glows?: true | undefined } {
    const colour = this.paint?.(part);
    return colour ? { colour, glows: undefined } : {};
  }
  private get room(): { middle: V3; size: number } {
    const [lo, hi] = this.box;
    return {
      middle: lo.map((v, i) => (v + hi[i]) / 2) as V3,
      size: Math.max(...hi.map((v, i) => v - lo[i]), Math.hypot(hi[0] - lo[0], hi[2] - lo[2])) / 2,
    };
  }
  private start(gl: WebGL2RenderingContext): boolean {
    const program = gl.createProgram();
    for (const [kind, text] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'at');
    gl.bindAttribLocation(program, 1, 'look');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      this.el.classList.add('has-no-3d');
      return false;
    }
    this.program = program;
    // What was on the card before it was lost is gone.
    this.drawn = [];
    this.floor = null;
    for (const name of ['camera', 'paint', 'sun', 'lamp', 'ground', 'reach', 'middle', 'line'])
      this.at[name] = gl.getUniformLocation(program, name);
    return true;
  }
  private put(gl: WebGL2RenderingContext, piece: Piece): Drawn {
    const shape = gl.createVertexArray(),
      buffers: WebGLBuffer[] = [],
      fill = (kind: number, data: Float32Array | Uint32Array): void => {
        const b = gl.createBuffer();
        gl.bindBuffer(kind, b);
        gl.bufferData(kind, data, gl.STATIC_DRAW);
        buffers.push(b);
      };
    gl.bindVertexArray(shape);
    [piece.at, piece.look ?? looks(piece.at, piece.tri)].forEach((numbers, i) => {
      fill(gl.ARRAY_BUFFER, new Float32Array(numbers));
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0);
    });
    fill(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(piece.tri));
    gl.bindVertexArray(null);
    return { piece, shape, buffers, count: piece.tri.length };
  }
  /** Draws it once more, with the next picture of the screen. */
  draw(): void {
    this.due ||= requestAnimationFrame(() => {
      this.due = 0;
      this.paintAll();
    });
  }
  private paintAll(): void {
    const { gl, canvas, floor } = this,
      { clientWidth: w, clientHeight: h } = canvas;
    if (!gl || !this.program || !floor || !w || !h) return;
    const dots = Math.min(2, devicePixelRatio || 1),
      [W, H] = [Math.round(w * dots), Math.round(h * dots)];
    if (canvas.width !== W || canvas.height !== H) [canvas.width, canvas.height] = [W, H];
    const { middle, size } = this.room,
      { matrix, right } = camera(this.look, middle, size, W / H);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.at.camera, false, matrix);
    gl.uniform3fv(this.at.sun, unit([0.35 + right[0], 1.5, 0.35 + right[2]]));
    gl.uniform3fv(this.at.middle, middle);
    gl.uniform3fv(this.at.line, rgb('a8a498'));
    gl.uniform1f(this.at.reach, size * 1.7);
    // From below, the ground would hide the model.
    for (const d of this.look.up < 0 ? this.drawn : [floor, ...this.drawn]) {
      const { colour, glows, solid = 1 } = d.piece;
      gl.uniform1f(this.at.ground, d === floor ? 1 : 0);
      gl.uniform1f(this.at.lamp, glows ? 1 : 0);
      gl.uniform4fv(this.at.paint, [...rgb(colour), solid]);
      gl.depthMask(solid === 1 && d !== floor);
      gl.bindVertexArray(d.shape);
      gl.drawElements(gl.TRIANGLES, d.count, gl.UNSIGNED_INT, 0);
    }
    gl.depthMask(true);
    gl.bindVertexArray(null);
    this.el.classList.add('is-there');
  }

  // ---- turning it
  private listen(): void {
    const { canvas, el } = this,
      fingers = new Map<number, [number, number]>(),
      apart = (): number => {
        const [a, b] = [...fingers.values()];
        return Math.hypot(a[0] - b[0], a[1] - b[1]);
      };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const was = fingers.get(e.pointerId);
      if (!was) return;
      const before = fingers.size === 2 ? apart() : 0;
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      const { turn, up, close } = this.look;
      if (before) this.from({ close: (close * apart()) / before });
      if (fingers.size === 1)
        this.from({ turn: turn - (e.clientX - was[0]) * 0.5, up: up + (e.clientY - was[1]) * 0.4 });
      else if (fingers.size === 2) this.from({ up: this.look.up + (e.clientY - was[1]) * 0.2 });
    });
    for (const over of ['pointerup', 'pointercancel'] as const)
      canvas.addEventListener(over, (e) => fingers.delete(e.pointerId));
    // The wheel scrolls the page until the model was pressed, so that nobody gets stuck on it.
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (document.activeElement !== canvas && !e.ctrlKey) return;
        e.preventDefault();
        this.from({ close: this.look.close * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)) });
      },
      { passive: false },
    );
    canvas.addEventListener('keydown', (e) => {
      const { turn, up, close } = this.look,
        to = {
          ArrowLeft: { turn: turn + 15 },
          ArrowRight: { turn: turn - 15 },
          ArrowUp: { up: up - 10 },
          ArrowDown: { up: up + 10 },
          '+': { close: close * 1.25 },
          '=': { close: close * 1.25 },
          '-': { close: close / 1.25 },
          Home: LOOKS.start,
        }[e.key];
      if (!to || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      this.from(to);
    });
    el.addEventListener('click', (e) => {
      const it = (e.target as Element).closest<HTMLButtonElement>('[data-look]')?.dataset.look;
      if (!it) return;
      if (it === 'closer' || it === 'farther')
        this.from({ close: this.look.close * (it === 'closer' ? 1.3 : 1 / 1.3) });
      else this.from(LOOKS[it]);
    });
  }
}

const all = new WeakMap<Element, ModelViewer>();
/** The viewer of an element that ModelViewer.astro drew. It is made the first time it is asked for. */
export function viewerOf(el: Element): ModelViewer {
  let it = all.get(el);
  if (!it) all.set(el, (it = new ModelViewer(el as HTMLElement)));
  return it;
}
