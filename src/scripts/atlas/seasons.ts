// The world map in its seasons, drawn by the graphics card on a canvas under the map's own pictures, by the map's clock
// (life.ts). Deovandski, 2026-12-26: "have the four seasons of world map and be able to transition between them". Which
// season it is and where snow lies is src/atlas/seasons.ts. A turn goes tree by tree. Without WebGL 2, or until its
// pictures are here, the map stays as it was painted, in summer.
import rules from '../../../seasons/seasons.json';
import weather from '../../../weather/weather.json';
import { loading } from '../../components/reusable/loading.ts';
import { covers } from '../../atlas/actions.ts';
import type { Point } from '../../atlas/model.ts';
import {
  SNOW_CELL,
  Snow,
  dressOf,
  seasonsOf,
  type Dress,
  type Look,
  type Painted,
  type SeasonRules,
  type Season,
} from '../../atlas/seasons.ts';
import { makeWeather, type WeatherData } from '../../atlas/weather.ts';
import type { App } from './app.ts';
import type { Seen } from './details.ts';
import type { Painter } from './life.ts';

const RULES = rules as unknown as SeasonRules,
  W = makeWeather(weather as unknown as WeatherData);
/** The pictures on the card: one for the season that is, one for the one that comes, the snow, and the order of the turn. */
type Id = Painted | 'turn';
const SLOTS = ['a', 'b', 'white', 'turn', 'lies', 'lies2'] as const;

const VERTEX = `#version 300 es
in vec2 p; uniform vec4 view; out vec2 uv;
void main() { uv = view.xy + (p * vec2(.5, -.5) + .5) * view.zw; gl_Position = vec4(p, 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform sampler2D a, b, white, turn, lies, lies2;
uniform float part, later, snow;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) { color = vec4(0.); return; }
  vec2 px = uv * vec2(4000., 2000.);
  vec3 one = texture(a, uv).rgb;
  if (part > 0.) {
    // Each tree has a number, and turns when its time comes. The ground changes slowly, one patch a little before the next.
    vec3 who = texture(turn, uv).rgb;
    float tree = .08 + .84 * fract(who.r * 7.31), ground = .3 + .4 * noise(px / 150.);
    float much = mix(smoothstep(ground - .3, ground + .3, part), smoothstep(tree - .07, tree + .07, part), who.b);
    one = mix(one, texture(b, uv).rgb, much);
  }
  if (snow > 0.) {
    // Thin snow lies in spots first, and thick snow everywhere.
    float cover = mix(texture(lies, uv).r, texture(lies2, uv).r, later), spot = noise(px / 26.) * .6 + noise(px / 9.) * .4;
    one = mix(one, texture(white, uv).rgb, smoothstep(spot - .2, spot + .2, cover * 1.45 - .22));
  }
  color = vec4(one, 1.);
}`;

export class Seasons implements Painter {
  readonly place = 'under';
  /** Told when a picture has come, so that a map that stands still is painted again. */
  onready: () => void = () => {};
  /** Told when the towns look different. */
  onwear: () => void = () => {};
  private now: { look: Look; day: number } | null = null;
  private worn = '';
  private app: App;
  private ground: Element;
  private canvas = document.createElement('canvas');
  private gl: WebGL2RenderingContext | null;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private pictures = new Map<Id, WebGLTexture | 'coming' | 'none'>();
  private snow: Snow;
  private look = seasonsOf(RULES);
  private cells: Record<'lies' | 'lies2', WebGLTexture | null> = { lies: null, lies2: null };
  private white = { step: NaN, any: false };
  private told: { much: number; cover: Float32Array } | null = null;
  private drawn = '';

  /** `ground` holds the map's own picture, in an element with the class `the-map`. */
  constructor(app: App, ground: Element) {
    this.app = app;
    this.ground = ground;
    this.canvas.className = 'atlas__seasons';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.hidden = true;
    ground.before(this.canvas);
    this.snow = new Snow(W, app.world.size, (at) => W.climate(W.zoneClimate[this.zone(at)] ?? 'coast'), RULES.snow);
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.hide();
      this.pictures.clear();
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.gl = this.start();
      this.onready();
    });
    this.gl = this.start();
  }
  /** How a town at this spot looks now, or nothing for as it was drawn, in summer. */
  wears(at: Point): Dress | null {
    const { now, snow } = this;
    if (!now) return null;
    const cover = this.asked() ?? snow.cover(Snow.step(now.day)),
      cell = Math.floor(at[1] / SNOW_CELL) * snow.wide + Math.floor(at[0] / SNOW_CELL);
    return dressOf(now.look, cover[cell] ?? 0);
  }
  private dress(now: { look: Look; day: number } | null): void {
    this.now = now;
    const worn = now
      ? `${now.look.to} ${Math.round(now.look.part * 12)} ${this.app.guest?.snow ?? Snow.step(now.day)}`
      : '';
    if (worn === this.worn) return;
    this.worn = worn;
    this.onwear();
  }
  /** Back to the map as it was painted. */
  hide(): void {
    this.dress(null);
    this.leave();
  }
  /** Takes the map away. A place that is open keeps its season. */
  leave(): void {
    if (this.app.view === 'world') this.dress(null);
    this.canvas.hidden = true;
    this.ground.classList.remove('has-seasons');
    this.drawn = '';
  }

  private zone(at: Point): string {
    return String(this.app.atlas.all('zones').find(([, z]) => covers(z.shapes as Point[][], at))?.[1].id ?? '');
  }
  private start(): WebGL2RenderingContext | null {
    const gl = this.canvas.getContext('webgl2', { antialias: false });
    if (!gl) return null;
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
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      return null;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['view', 'part', 'later', 'snow']) this.at[name] = gl.getUniformLocation(program, name);
    SLOTS.forEach((name, i) => gl.uniform1i(gl.getUniformLocation(program, name), i));
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.cells = { lies: gl.createTexture(), lies2: gl.createTexture() };
    this.white.step = NaN;
    return gl;
  }

  /** A picture that is on the card, or nothing while it's on its way. */
  private picture(id: Id): WebGLTexture | null {
    const known = this.pictures.get(id);
    if (known) return typeof known === 'string' ? null : known;
    this.pictures.set(id, 'coming');
    const { app } = this,
      file = id === 'summer' ? app.official.pictures[app.world.pictures.plain].file : `seasons/${id}.webp`;
    loading('the seasons', this.load(`${app.base}/data/${file}`, id), file).then(
      (texture) => {
        this.pictures.set(id, texture);
        this.onready();
      },
      (error: unknown) => {
        console.error(error);
        this.pictures.set(id, 'none'); // the map stays as it is
      },
    );
    return null;
  }
  private async load(href: string, id: Id): Promise<WebGLTexture> {
    const res = await fetch(href);
    if (!res.ok) throw new Error(`${href}: ${res.status}`);
    const image = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none' }),
      gl = this.gl!,
      texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE7); // one that nothing else uses
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    image.close();
    const wrap = [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T] as const;
    for (const side of wrap) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    // The numbers of the trees mean nothing in between two of them.
    if (id === 'turn') {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    } else {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    }
    return texture;
  }
  /** Only the pictures of now and of the season that comes next stay on the card. */
  private forget(look: Look, next: Season): void {
    for (const [id, texture] of this.pictures)
      if (id !== 'snow' && id !== 'turn' && ![look.from, look.to, next].includes(id) && typeof texture !== 'string') {
        this.gl!.deleteTexture(texture);
        this.pictures.delete(id);
      }
  }
  /** The snow that a page asked for (Guest in app.ts), everywhere but where it never snows. */
  private asked(): Float32Array | null {
    const much = this.app.guest?.snow;
    if (much === undefined || much === null) return null;
    if (this.told?.much !== much) {
      const { wide, high } = this.snow;
      this.told = {
        much,
        cover: Float32Array.from({ length: wide * high }, (_, i) => {
          const at: Point = [((i % wide) + 0.5) * SNOW_CELL, (Math.floor(i / wide) + 0.5) * SNOW_CELL];
          return ['boil', 'island'].includes(W.zoneClimate[this.zone(at)]) ? 0 : much;
        }),
      };
    }
    return this.told.cover;
  }
  /** Where snow lies, as two small pictures: now, and a quarter of a day later. */
  private lying(day: number): number {
    const { snow, white } = this,
      gl = this.gl!,
      told = this.asked(),
      { now, next, part, step } = told ? { now: told, next: told, part: 0, step: -1 - this.told!.much } : snow.at(day);
    if (step !== white.step) {
      white.step = step;
      white.any = now.some((v) => v > 0) || next.some((v) => v > 0);
      for (const [name, cover] of [
        ['lies', now],
        ['lies2', next],
      ] as const) {
        gl.activeTexture(gl.TEXTURE7);
        gl.bindTexture(gl.TEXTURE_2D, this.cells[name]);
        const bytes = Uint8Array.from(cover, (v) => Math.round(v * 255));
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, snow.wide, snow.high, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
          gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }
    }
    return part;
  }

  paint(_pen: CanvasRenderingContext2D, seen: Seen, day: number): void {
    const { gl, canvas, ground, app } = this;
    // The picture of an open place is shown alone (map.css), so the map isn't painted behind it either.
    if (!gl || gl.isContextLost() || !ground.querySelector('.the-map') || ground.querySelector('.pixel-art')) {
      this.leave();
      if (app.view === 'world') return;
      // A place that is open, with no map around it: only its own picture follows the days.
      this.snow.ahead(Snow.step(day), 60);
      this.dress({ look: this.look(day), day });
      return;
    }
    const look = this.look(day),
      soon = this.look(day + 12).to,
      from = this.picture(look.from),
      to = this.picture(look.to),
      turn = this.picture('turn'),
      later = this.lying(day),
      white = this.white.any ? this.picture('snow') : null;
    if (!this.told || this.white.step >= 0) this.snow.ahead(this.white.step, 60);
    if (!from || !to || !turn) {
      if (canvas.hidden) return; // the first time: the map as it was painted waits underneath
      this.hide();
      return;
    }
    this.picture(soon);
    this.forget(look, soon);
    const dots = Math.min(devicePixelRatio || 1, 2),
      wide = Math.round(ground.clientWidth * dots),
      high = Math.round(ground.clientHeight * dots),
      [w, h] = app.world.size,
      view = [seen.x0 / w, seen.y0 / h, (seen.x1 - seen.x0) / w, (seen.y1 - seen.y0) / h],
      part = look.from === look.to ? 0 : look.part;
    const key = [
      wide,
      high,
      ...view,
      look.from,
      look.to,
      part.toFixed(4),
      white ? `${this.white.step} ${day.toFixed(2)}` : '',
    ].join(' ');
    if (key !== this.drawn) {
      this.drawn = key;
      if (canvas.width !== wide || canvas.height !== high) {
        canvas.width = wide;
        canvas.height = high;
      }
      gl.viewport(0, 0, wide, high);
      [from, to, white, turn, this.cells.lies, this.cells.lies2].forEach((texture, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, texture);
      });
      gl.uniform4fv(this.at.view, view);
      gl.uniform1f(this.at.part, part);
      gl.uniform1f(this.at.later, later);
      gl.uniform1f(this.at.snow, white ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    canvas.hidden = false;
    ground.classList.add('has-seasons');
    this.dress({ look, day });
  }
}
