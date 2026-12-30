// Writes a model as a binary glTF 2.0 file (.glb). The same model gives the same bytes: there is no date and no version of
// a program in it. What reads one is src/components/reusable/read-glb.ts, because the browser reads them too.
import { bounds, mesh } from './mesh.ts';
import { FORMAT, type Shape } from './model.ts';

export { readGlb, type Read } from '../components/reusable/read-glb.ts';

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
