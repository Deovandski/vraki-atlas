// Takes the location (GPS) out of every picture in the repo, and checks that none is left (#48). Phones save where a
// photo was taken inside the picture, and git keeps that copy even after the file is fixed: strip it before committing.
//
//   npm run photos:strip-gps                  strip every picture git has or would add (everything .gitignore lets in)
//   npm run photos:strip-gps -- --check       change nothing; list pictures with a location and exit 1 if there are any
//   npm run photos:strip-gps -- <path>...     only these files or folders (with or without --check)
//
// It reads JPEG, PNG, WebP, HEIC/HEIF, AVIF, TIFF, DNG, GIF, JPEG XL, PSD and SVG, in both places a location is kept:
//   - EXIF: the GPS block's entries and the values they point to are zeroed, and its entry count is set to 0;
//   - XMP: every GPS property is overwritten with spaces.
// The file keeps its size, and the picture isn't re-encoded. The date taken, the orientation and everything else stay.
// A picture with no location is left byte for byte alone.
// What can't be stripped safely (compressed XMP, the video inside a motion photo) is listed by name and exits 1: save
// that picture again without its location. Videos, and places written as words (a city in a caption), aren't checked.
//
// Grew out of the Deovandski site's scripts/strip-gps.mjs, which reads JPEG EXIF only (Deovandski/Deovandski#626 asks
// for the rest). HusbandOutWorld has that one in Python (tools/strip_gps.py). A fix here goes to those too.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, inflateSync } from 'node:zlib';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PICTURE = /\.(jpe?g|jpe|jfif|png|apng|webp|hei[cf]|hif|avif|tiff?|dng|gif|jxl|psd|svg)$/i;
const SIZES: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 }; // bytes per EXIF value type
const GPS_POINTER = 0x8825;
const PNG = Buffer.from('\x89PNG\r\n\x1a\n', 'latin1');

/** What stripping a picture did: `found` is true if it held a location, `stuck` says why some of it is still there. */
interface Result {
  found: boolean;
  stuck?: string;
}

// ---------------------------------------------------------------- EXIF

/** Strips the GPS block of the EXIF (TIFF) data starting at `at`, in place. Nothing past `end` is touched. */
function stripTiff(buf: Buffer, at: number, end: number): Result {
  const t = buf.subarray(at, end);
  const le = t[0] === 0x49; // "II": little endian; "MM": big endian
  const u16 = (o: number): number => (o + 2 > t.length ? 0 : le ? t.readUInt16LE(o) : t.readUInt16BE(o));
  const u32 = (o: number): number => (o + 4 > t.length ? 0 : le ? t.readUInt32LE(o) : t.readUInt32BE(o));
  const result: Result = { found: false };
  const seen = new Set<number>();
  for (
    let ifd = u32(4);
    ifd >= 8 && ifd + 2 <= t.length && !seen.has(ifd) && seen.size < 16;
    ifd = u32(ifd + 2 + u16(ifd) * 12)
  ) {
    seen.add(ifd);
    for (let i = 0; i < u16(ifd); i++) {
      const pointer = ifd + 2 + i * 12;
      if (u16(pointer) !== GPS_POINTER || ![4, 13].includes(u16(pointer + 2))) continue;
      const gps = u32(pointer + 8);
      const count = u16(gps);
      // GPS tags are 0 to 31. Anything else is picture data that happens to look like EXIF.
      if (!count || count > 64 || u16(gps + 2) > 31) continue;
      result.found = true;
      for (let j = 0; j < count; j++) {
        const e = gps + 2 + j * 12;
        if (e + 12 > t.length) {
          result.stuck = 'its EXIF is cut short';
          break;
        }
        const bytes = (SIZES[u16(e + 2)] ?? 1) * u32(e + 4);
        const value = u32(e + 8);
        if (bytes > 4 && (value + bytes > t.length || bytes > 4096)) result.stuck = 'its EXIF is damaged';
        else if (bytes > 4) t.fill(0, value, value + bytes);
        t.fill(0, e, e + 12);
      }
      t.fill(0, gps, gps + 2);
    }
  }
  return result;
}

/** Every EXIF block in the file, whatever the format: its header is the same everywhere, including inside the extra
 *  pictures a phone puts after the main one. */
function stripExif(buf: Buffer): Result {
  const result: Result = { found: false };
  for (const header of ['II*\0', 'MM\0*']) {
    for (let at = buf.indexOf(header, 0, 'latin1'); at >= 0; at = buf.indexOf(header, at + 1, 'latin1')) {
      // In a JPEG, the block ends where its segment does: FF E1, two bytes of length, "Exif\0\0", then the header.
      const jpeg =
        at >= 10 && buf.readUInt16BE(at - 10) === 0xffe1 && buf.toString('latin1', at - 6, at) === 'Exif\0\0';
      const end = jpeg ? Math.min(buf.length, at - 8 + buf.readUInt16BE(at - 8)) : buf.length;
      const r = stripTiff(buf, at, end);
      result.found ||= r.found;
      result.stuck ??= r.stuck;
    }
  }
  return result;
}

// ---------------------------------------------------------------- XMP

const XMP_GPS = [
  /\s[\w.-]+:GPS[A-Z]\w+\s*=\s*(?:"[^"]*"|'[^']*')/g, //                                 exif:GPSLatitude="…"
  /<([\w.-]+:GPS[A-Z]\w+)\b[^>]*?(?:\/>|>[\s\S]{0,4000}?<\/\1\s*>)/g, //                 <exif:GPSLatitude>…</exif:GPSLatitude>
];
const XMP_LEFT = /:GPS[A-Z][a-z]{3}/;

function stripXmp(buf: Buffer): Result {
  if (buf.includes('G\0P\0S\0L\0a\0', 0, 'latin1')) return { found: true, stuck: 'its XMP is UTF-16' };
  if (!buf.includes(':GPS')) return { found: false };
  let text = buf.toString('latin1'); // one character per byte, so positions match
  if (!XMP_LEFT.test(text)) return { found: false };
  // A JPEG's overflow XMP carries a checksum of itself, so it can't be edited in place.
  const overflow = text.indexOf('http://ns.adobe.com/xmp/extension/\0');
  if (overflow >= 0 && XMP_LEFT.test(text.slice(overflow)))
    return { found: true, stuck: 'its XMP is split over several blocks' };
  for (const re of XMP_GPS) {
    text = text.replace(re, (m: string, ...rest: unknown[]) => {
      const start = rest.find((x) => typeof x === 'number') as number; // where the match starts
      buf.fill(0x20, start, start + m.length);
      return ' '.repeat(m.length);
    });
  }
  return {
    found: true,
    stuck: XMP_LEFT.test(text) ? 'its XMP is written in a way this tool does not know' : undefined,
  };
}

// ---------------------------------------------------------------- what can only be found, not stripped

/** PNG text chunks can be compressed or hex: unpack a copy to look inside. */
function hiddenInPng(buf: Buffer): boolean {
  for (const { type, data } of pngChunks(buf)) {
    if (!['tEXt', 'zTXt', 'iTXt'].includes(type)) continue;
    const zero = data.indexOf(0);
    let body = data.subarray(zero + 1);
    try {
      if (type === 'zTXt') body = inflateSync(body.subarray(1));
      if (type === 'iTXt') {
        const compressed = body[0] === 1;
        body = body.subarray(body.indexOf(0, body.indexOf(0, 2) + 1) + 1); // after the language and the translated keyword
        if (compressed) body = inflateSync(body);
      }
    } catch {
      continue;
    } // not readable by any viewer either
    let copy = Buffer.from(body);
    if (data.toString('latin1', 0, zero).startsWith('Raw profile type')) {
      // ImageMagick: name, length, then hex
      copy = Buffer.from(
        copy
          .toString('latin1')
          .replace(/^\s*\S+\s+\d+\s/, '')
          .replace(/\s+/g, ''),
        'hex',
      );
    }
    if (stripExif(copy).found || stripXmp(copy).found) return true;
  }
  return false;
}

function hidden(buf: Buffer): string | undefined {
  if (buf.subarray(0, 8).equals(PNG) && hiddenInPng(buf)) return 'its location is in a compressed or hex text block';
  const text = buf.includes('\xa9xyz', 0, 'latin1') || buf.includes('location.ISO6709') ? buf.toString('latin1') : '';
  if (/\xa9xyz[\s\S]{4}[+-]\d|location\.ISO6709[\s\S]{0,4000}?[+-]\d+\.\d+[+-]\d+\.\d+/.test(text))
    return 'the video inside it (a motion photo) has a location';
  if (/brob(?:Exif|xml )/.test(buf.toString('latin1', 0, Math.min(buf.length, 1 << 20))) && buf.includes('JXL '))
    return 'its details are compressed, so they cannot be read';
}

// ---------------------------------------------------------------- PNG checksums

function* pngChunks(buf: Buffer): Generator<{ type: string; data: Buffer; start: number; end: number }> {
  for (let i = 8; i + 12 <= buf.length;) {
    const end = i + 8 + buf.readUInt32BE(i);
    if (end + 4 > buf.length) return;
    yield { type: buf.toString('latin1', i + 4, i + 8), data: buf.subarray(i + 8, end), start: i + 4, end };
    i = end + 4;
  }
}

/** Each PNG chunk ends with a checksum: write it again for the ones that changed. */
function fixPng(buf: Buffer, before: Buffer): void {
  for (const { start, end } of pngChunks(buf)) {
    if (buf.compare(before, start, end, start, end)) buf.writeUInt32BE(crc32(buf.subarray(start, end)), end);
  }
}

// ---------------------------------------------------------------- files

function strip(buf: Buffer): Result {
  if (buf.toString('latin1', 0, 19) === 'version https://git')
    return { found: true, stuck: 'only its Git LFS pointer is here: run `git lfs pull` first' };
  const before = Buffer.from(buf);
  const exif = stripExif(buf);
  const xmp = stripXmp(buf);
  if ((exif.found || xmp.found) && buf.subarray(0, 8).equals(PNG)) fixPng(buf, before);
  const other = hidden(buf);
  return { found: exif.found || xmp.found || !!other, stuck: exif.stuck ?? xmp.stuck ?? other };
}

function pictures(paths: string[]): string[] {
  const files = paths.length
    ? paths.flatMap((p) =>
        fs.statSync(p).isDirectory()
          ? (fs.readdirSync(p, { recursive: true }) as string[]).map((f) => path.join(p, f))
          : [p],
      )
    : execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 1 << 28,
      })
        .split('\0')
        .filter(Boolean)
        .map((f) => path.join(ROOT, f));
  return [...new Set(files)]
    .filter((f) => PICTURE.test(f) && fs.lstatSync(f, { throwIfNoEntry: false })?.isFile())
    .sort();
}

const args = process.argv.slice(2);
const check = args.includes('--check');
const files = pictures(args.filter((a) => !a.startsWith('--')));
let found = 0;
let stuck = 0;
for (const file of files) {
  const name = path.relative(process.cwd(), file);
  const buf = fs.readFileSync(file);
  const before = Buffer.from(buf);
  const r = strip(buf);
  if (!r.found) continue;
  found++;
  if (!check && !buf.equals(before)) fs.writeFileSync(file, buf);
  if (r.stuck) {
    stuck++;
    console.error(`can't be stripped (${r.stuck}): ${name}`);
  } else {
    console.error(`${check ? 'has a location' : 'location removed'}: ${name}`);
  }
}
if (check && found)
  console.error(`${found} of ${files.length} pictures carry a location. Run: npm run photos:strip-gps`);
else if (stuck)
  console.error(
    `${stuck} picture(s) still need you: save them again without their location, or leave them out of the repo.`,
  );
else if (found) console.log(`Removed the location from ${found} of ${files.length} pictures.`);
else console.log(`${files.length} pictures checked: none carries a location.`);
process.exit(check ? Number(found > 0) : Number(stuck > 0));
