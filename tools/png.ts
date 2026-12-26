// A PNG with a palette, written exactly: the same pixels in, the same pixels out. (sharp's own palette rounds colours.)
import { crc32, deflateSync } from 'node:zlib';

function chunk(name: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(name, 'latin1'), data]),
    out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}
/** `px` holds one 0xrrggbb a pixel. */
export function png(px: Uint32Array, w: number, h: number): Buffer {
  const colours = [...new Set(px)].sort((a, b) => a - b),
    head = Buffer.alloc(13),
    few = colours.length <= 256;
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head[8] = 8;
  head[9] = few ? 3 : 2;
  const at = new Map(colours.map((c, i) => [c, i])),
    wide = few ? 1 : 3,
    rows = Buffer.alloc(h * (w * wide + 1));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = px[y * w + x],
        i = y * (w * wide + 1) + 1 + x * wide;
      if (few) rows[i] = at.get(c)!;
      else rows.writeUIntBE(c, i, 3);
    }
  const palette = Buffer.alloc(colours.length * 3);
  colours.forEach((c, i) => few && palette.writeUIntBE(c, i * 3, 3));
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    ...(few ? [chunk('PLTE', palette)] : []),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
