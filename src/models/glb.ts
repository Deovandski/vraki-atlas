// Writes a model as a binary glTF 2.0 file (.glb), and reads enough of one that was made by hand to check it. The same
// model gives the same bytes: there is no date and no version of a program in it.
import { bounds, mesh } from './mesh.ts';
import { FORMAT, type Shape, type V3 } from './model.ts';

const MAGIC = 0x46546c67,
  JSON_PART = 0x4e4f534a,
  BIN_PART = 0x004e4942;
/** glTF counts light, and a colour is written as the eye sees it. */
const light = (hex: string, i: number): number => {
  const v = parseInt(hex.slice(i * 2, i * 2 + 2), 16) / 255;
  return Math.round((v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * 1e4) / 1e4;
};

/** `round` is how many sides a ball has. */
export function glb(shape: Shape, round?: number): Buffer {
  const bin: Buffer[] = [],
    views: object[] = [],
    accessors: object[] = [];
  let length = 0;
  const put = (data: Float32Array | Uint16Array, more: object, target: number): number => {
    const bytes = Buffer.alloc(Math.ceil(data.byteLength / 4) * 4);
    data.forEach((v, i) =>
      data instanceof Float32Array ? bytes.writeFloatLE(v, i * 4) : bytes.writeUInt16LE(v, i * 2),
    );
    views.push({ buffer: 0, byteOffset: length, byteLength: data.byteLength, target });
    bin.push(bytes);
    length += bytes.length;
    return accessors.push({ bufferView: views.length - 1, ...more }) - 1;
  };
  const meshes = shape.parts.map((part) => {
    const m = mesh(part, round),
      at = new Float32Array(m.at),
      [min, max] = bounds([{ at: [...at] }]);
    return {
      name: part.id,
      primitives: [
        {
          attributes: {
            POSITION: put(at, { componentType: 5126, count: at.length / 3, type: 'VEC3', min, max }, 34962),
            NORMAL: put(new Float32Array(m.look), { componentType: 5126, count: at.length / 3, type: 'VEC3' }, 34962),
          },
          indices: put(new Uint16Array(m.tri), { componentType: 5123, count: m.tri.length, type: 'SCALAR' }, 34963),
          material: shape.paints.findIndex((p) => p.id === part.paint),
        },
      ],
    };
  });
  const json = Buffer.from(
    JSON.stringify({
      asset: { version: '2.0', generator: 'vraki-atlas' },
      scene: 0,
      scenes: [{ name: shape.id, nodes: [0] }],
      nodes: [
        {
          name: shape.id,
          children: shape.parts.map((_, i) => i + 1),
          extras: { format: FORMAT, name: shape.name, status: shape.status, sizes: shape.sizes.basis },
        },
        ...shape.parts.map((p, i) => ({ name: p.id, mesh: i, extras: { basis: p.basis } })),
      ],
      meshes,
      materials: shape.paints.map((p) => ({
        name: p.id,
        pbrMetallicRoughness: {
          baseColorFactor: [0, 1, 2].map((i) => light(p.colour, i)).concat(1),
          metallicFactor: 0,
          roughnessFactor: p.material === 'water' || p.material === 'glass' ? 0.1 : 0.9,
        },
        ...(p.glows && { emissiveFactor: [0, 1, 2].map((i) => light(p.colour, i)) }),
        extras: { material: p.material },
      })),
      accessors,
      bufferViews: views,
      buffers: [{ byteLength: length }],
    }),
  );
  const text = Buffer.alloc(Math.ceil(json.length / 4) * 4, ' ');
  json.copy(text);
  const words = (...n: number[]): Buffer => {
    const b = Buffer.alloc(n.length * 4);
    n.forEach((v, i) => b.writeUInt32LE(v, i * 4));
    return b;
  };
  return Buffer.concat([
    words(MAGIC, 2, 28 + text.length + length),
    words(text.length, JSON_PART),
    text,
    words(length, BIN_PART),
    ...bin,
  ]);
}

/** A model file, as far as the Atlas has to know it. */
export interface Read {
  /** The two corners of the space it takes up, in metres. */
  box: [V3, V3];
  triangles: number;
  parts: { name: string; colour: string; glows?: true; at: number[]; tri: number[] }[];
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

/** Reads a .glb. Throws, in plain words, on one that a simple reader couldn't use. */
export function readGlb(file: Buffer): Read {
  if (file.length < 20 || file.readUInt32LE(0) !== MAGIC || file.readUInt32LE(4) !== 2)
    throw new Error('it is not a binary glTF 2.0 file (.glb)');
  if (file.readUInt32LE(8) !== file.length || file.readUInt32LE(16) !== JSON_PART)
    throw new Error('the file is cut short');
  const end = 20 + file.readUInt32LE(12),
    g = JSON.parse(file.toString('utf8', 20, end)) as Gltf,
    bin = file.subarray(end + 8);
  if (g.extensionsRequired?.length) throw new Error(`it needs ${g.extensionsRequired.join(', ')} to be read`);
  if ([...(g.buffers ?? []), ...(g.images ?? [])].some((b) => b.uri !== undefined))
    throw new Error('it needs another file beside it: pack everything into the one .glb');
  const numbers = (at: number, wide: number): number[] => {
    const a = g.accessors![at],
      view = g.bufferViews![a.bufferView!],
      size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
    if (a.sparse || a.bufferView === undefined || !size)
      throw new Error('its numbers are packed in a way nobody expects');
    const step = view.byteStride ?? size * wide,
      from = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return Array.from({ length: a.count * wide }, (_, i) => {
      const p = from + Math.floor(i / wide) * step + (i % wide) * size;
      return a.componentType === 5126
        ? bin.readFloatLE(p)
        : size === 4
          ? bin.readUInt32LE(p)
          : size === 2
            ? bin.readUInt16LE(p)
            : bin.readUInt8(p);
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
        colour = paint?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1];
      parts.push({
        name: own,
        colour: colour.slice(0, 3).map(seen).join(''),
        ...(paint?.emissiveFactor?.some((n) => n > 0) && { glows: true as const }),
        at: v.map((_, i) => {
          const q = i - (i % 3);
          return [0, 1, 2].reduce((n, k) => n + m[k * 4 + (i % 3)] * v[q + k], m[12 + (i % 3)]);
        }),
        tri: p.indices === undefined ? Array.from({ length: v.length / 3 }, (_, i) => i) : numbers(p.indices, 1),
      });
    }
    for (const c of node.children ?? []) walk(c, m, own);
  };
  const whole = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const n of g.scenes?.[g.scene ?? 0]?.nodes ?? []) walk(n, whole, '');
  if (!parts.length) throw new Error('there is nothing in it');
  return { box: bounds(parts), triangles: parts.reduce((n, p) => n + p.tri.length / 3, 0), parts };
}
