// Reads a 3D model from a binary glTF 2.0 file (.glb), in a browser or in Node: its triangles, where each one looks, its
// colours and the names of its parts. Pictures on a model (textures) are left out. It needs nothing else, so it can be
// copied into another repository as it is.
//
//   const model = readGlb(new Uint8Array(await (await fetch('fountain.glb')).arrayBuffer()));
//   model.box        // the two corners of the space it takes up, in metres
//   model.parts[0]   // { name, colour: 'rrggbb', at: [x, y, z, …], look: [x, y, z, …], tri: [0, 1, 2, …] }
//
// It throws, in plain words, on a file that it can't read.

type V3 = [number, number, number];
const MAGIC = 0x46546c67,
  JSON_PART = 0x4e4f534a;

/** A model file, as far as somebody has to know it who only looks at it. */
export interface Read {
  /** The two corners of the space it takes up, in metres. */
  box: [V3, V3];
  triangles: number;
  parts: ReadPart[];
}
export interface ReadPart {
  name: string;
  /** `rrggbb`, as the eye sees it (sRGB). */
  colour: string;
  /** It gives light of its own. */
  glows?: true;
  /** Corners, three numbers apiece, and the direction each one looks. */
  at: number[];
  look: number[];
  /** Three corners a triangle, against the clock seen from outside. */
  tri: number[];
  /** Whatever the file says about the part beside its shape (`extras` of its node). */
  extras?: Record<string, unknown>;
}
interface Gltf {
  asset: { version: string };
  extensionsRequired?: string[];
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: {
    name?: string;
    mesh?: number;
    children?: number[];
    matrix?: number[];
    translation?: number[];
    rotation?: number[];
    scale?: number[];
    extras?: Record<string, unknown>;
  }[];
  meshes?: {
    primitives: { attributes: Record<string, number>; indices?: number; material?: number; mode?: number }[];
  }[];
  materials?: { pbrMetallicRoughness?: { baseColorFactor?: number[] }; emissiveFactor?: number[] }[];
  accessors?: { bufferView?: number; byteOffset?: number; componentType: number; count: number; sparse?: unknown }[];
  bufferViews?: { byteOffset?: number; byteStride?: number }[];
  buffers?: { uri?: string }[];
  images?: { uri?: string }[];
}
type Matrix = number[];
const times = (a: Matrix, b: Matrix): Matrix =>
  Array.from({ length: 16 }, (_, i) =>
    [0, 1, 2, 3].reduce((n, k) => n + a[k * 4 + (i % 4)] * b[Math.floor(i / 4) * 4 + k], 0),
  );
const placed = ({
  matrix,
  translation: t = [0, 0, 0],
  rotation: q = [0, 0, 0, 1],
  scale: s = [1, 1, 1],
}: NonNullable<Gltf['nodes']>[number]): Matrix => {
  if (matrix) return matrix;
  const [x, y, z, w] = q;
  return [
    ...[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)].map((v) => v * s[0]),
    0,
    ...[2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)].map((v) => v * s[1]),
    0,
    ...[2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)].map((v) => v * s[2]),
    0,
    ...t,
    1,
  ];
};
const seen = (v: number): string =>
  Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)))
    .toString(16)
    .padStart(2, '0');

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The three directions that a matrix turns, for something that looks one way: a shape that is stretched still looks
 *  straight out of its side. */
function turning(m: Matrix): V3[] {
  const [x, y, z] = [0, 1, 2].map((i) => m.slice(i * 4, i * 4 + 3) as V3);
  const turns = [cross(y, z), cross(z, x), cross(x, y)],
    mirrored = x[0] * turns[0][0] + x[1] * turns[0][1] + x[2] * turns[0][2] < 0;
  return mirrored ? turns.map((v) => v.map((n) => -n) as V3) : turns;
}
/** Where the corners of a shape look when nothing says it: as the triangles they belong to do. */
export function looks(at: number[], tri: number[]): number[] {
  const out = new Array<number>(at.length).fill(0),
    corner = (i: number): V3 => [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
  for (let i = 0; i < tri.length; i += 3) {
    const [a, b, c] = [corner(tri[i]), corner(tri[i + 1]), corner(tri[i + 2])],
      n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    for (const p of [tri[i], tri[i + 1], tri[i + 2]]) for (let k = 0; k < 3; k++) out[p * 3 + k] += n[k];
  }
  return out;
}

/** Reads a .glb. Throws, in plain words, on one that a simple reader couldn't use. */
export function readGlb(file: Uint8Array): Read {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength),
    word = (at: number): number => view.getUint32(at, true);
  if (file.length < 20 || word(0) !== MAGIC || word(4) !== 2)
    throw new Error('it is not a binary glTF 2.0 file (.glb)');
  if (word(8) !== file.length || word(16) !== JSON_PART) throw new Error('the file is cut short');
  const end = 20 + word(12),
    g = JSON.parse(new TextDecoder().decode(file.subarray(20, end))) as Gltf,
    bin = end + 8;
  if (g.extensionsRequired?.length) throw new Error(`it needs ${g.extensionsRequired.join(', ')} to be read`);
  if ([...(g.buffers ?? []), ...(g.images ?? [])].some((b) => b.uri !== undefined))
    throw new Error('it needs another file beside it: pack everything into the one .glb');
  const numbers = (at: number, wide: number): number[] => {
    const a = g.accessors![at],
      part = g.bufferViews![a.bufferView!],
      size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
    if (a.sparse || a.bufferView === undefined || !size)
      throw new Error('its numbers are packed in a way nobody expects');
    const step = part.byteStride ?? size * wide,
      from = bin + (part.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return Array.from({ length: a.count * wide }, (_, i) => {
      const p = from + Math.floor(i / wide) * step + (i % wide) * size;
      return a.componentType === 5126
        ? view.getFloat32(p, true)
        : size === 4
          ? view.getUint32(p, true)
          : size === 2
            ? view.getUint16(p, true)
            : view.getUint8(p);
    });
  };
  const parts: Read['parts'] = [];
  const walk = (at: number, around: Matrix, name: string): void => {
    const node = g.nodes![at],
      m = times(around, placed(node)),
      own = node.name ?? name;
    for (const p of node.mesh === undefined ? [] : g.meshes![node.mesh].primitives) {
      if ((p.mode ?? 4) !== 4) throw new Error('it has something that is not triangles');
      const v = numbers(p.attributes.POSITION, 3),
        paint = g.materials?.[p.material ?? -1],
        colour = paint?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1],
        tri = p.indices === undefined ? Array.from({ length: v.length / 3 }, (_, i) => i) : numbers(p.indices, 1),
        n = p.attributes.NORMAL === undefined ? looks(v, tri) : numbers(p.attributes.NORMAL, 3),
        turns = turning(m);
      parts.push({
        name: own,
        colour: colour.slice(0, 3).map(seen).join(''),
        ...(paint?.emissiveFactor?.some((n) => n > 0) && { glows: true as const }),
        at: v.map((_, i) => {
          const q = i - (i % 3);
          return [0, 1, 2].reduce((n, k) => n + m[k * 4 + (i % 3)] * v[q + k], m[12 + (i % 3)]);
        }),
        look: n.map((_, i) => {
          const q = i - (i % 3);
          return [0, 1, 2].reduce((sum, k) => sum + turns[k][i % 3] * n[q + k], 0);
        }),
        tri,
        ...(node.extras && { extras: node.extras }),
      });
    }
    for (const c of node.children ?? []) walk(c, m, own);
  };
  const whole = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const n of g.scenes?.[g.scene ?? 0]?.nodes ?? []) walk(n, whole, '');
  if (!parts.length) throw new Error('there is nothing in it');
  const box: Read['box'] = [
    [Infinity, Infinity, Infinity],
    [-Infinity, -Infinity, -Infinity],
  ];
  for (const { at } of parts)
    at.forEach((n, i) => {
      box[0][i % 3] = Math.min(box[0][i % 3], n);
      box[1][i % 3] = Math.max(box[1][i % 3], n);
    });
  return { box, triangles: parts.reduce((n, p) => n + p.tri.length / 3, 0), parts };
}
