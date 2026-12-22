import fs from 'node:fs';
import path from 'node:path';
import { GLYPH_5X7 } from '../src/lib/ledFont';

/**
 * Zero-dependency TrueType (.ttf) generator that converts the 5x7 dot-matrix
 * LED bitmap glyphs from src/lib/ledFont.ts into an installable monospace TTF
 * font (`public/assets/font/Survei100LED.ttf`).
 */

const UNITS_PER_EM = 1000;
const ASCENDER = 880;
const DESCENDER = -120;
const LINE_GAP = 100;
const CELL_STEP = 120;
const DOT_RADIUS = 48;
const DOT_SEGMENTS = 12; // Smooth circular LED dot polygon
const OFFSET_X = 70;
const OFFSET_Y = 40; // Bottom of row 6
const ADVANCE_WIDTH = 740; // 5 * 120 = 600 + 140 padding

interface Point {
  x: number;
  y: number;
  onCurve: boolean;
}

interface GlyphData {
  codePoint: number; // -1 for .notdef
  name: string;
  advanceWidth: number;
  lsb: number;
  contours: Point[][];
}

function makeCircleContour(cx: number, cy: number, r: number): Point[] {
  const pts: Point[] = [];
  // Clockwise winding order for outer TrueType contours
  for (let i = 0; i < DOT_SEGMENTS; i++) {
    const angle = -(2 * Math.PI * i) / DOT_SEGMENTS;
    pts.push({
      x: Math.round(cx + Math.cos(angle) * r),
      y: Math.round(cy + Math.sin(angle) * r),
      onCurve: true,
    });
  }
  return pts;
}

function bitmapToContours(rows: string[]): Point[][] {
  const contours: Point[][] = [];
  for (let r = 0; r < rows.length; r++) {
    const line = rows[r];
    for (let c = 0; c < line.length; c++) {
      if (line[c] === '1') {
        const cx = OFFSET_X + c * CELL_STEP + CELL_STEP / 2;
        const cy = OFFSET_Y + (rows.length - 1 - r) * CELL_STEP + CELL_STEP / 2;
        contours.push(makeCircleContour(cx, cy, DOT_RADIUS));
      }
    }
  }
  return contours;
}

function getBounds(contours: Point[][]): { xMin: number; yMin: number; xMax: number; yMax: number } {
  if (contours.length === 0) return { xMin: 0, yMin: 0, xMax: 0, yMax: 0 };
  let xMin = Infinity;
  let yMin = Infinity;
  let xMax = -Infinity;
  let yMax = -Infinity;
  for (const contour of contours) {
    for (const p of contour) {
      if (p.x < xMin) xMin = p.x;
      if (p.y < yMin) yMin = p.y;
      if (p.x > xMax) xMax = p.x;
      if (p.y > yMax) yMax = p.y;
    }
  }
  return { xMin, yMin, xMax, yMax };
}

class BinaryWriter {
  private chunks: number[] = [];

  uint8(v: number) {
    this.chunks.push(v & 0xff);
  }
  int8(v: number) {
    this.chunks.push(v & 0xff);
  }
  uint16(v: number) {
    this.chunks.push((v >>> 8) & 0xff, v & 0xff);
  }
  int16(v: number) {
    this.uint16(v & 0xffff);
  }
  uint32(v: number) {
    this.chunks.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff);
  }
  int32(v: number) {
    this.uint32(v >>> 0);
  }
  tag(str: string) {
    for (let i = 0; i < 4; i++) this.uint8(str.charCodeAt(i));
  }
  bytes(buf: Buffer) {
    for (let i = 0; i < buf.length; i++) this.chunks.push(buf[i]);
  }
  pad4() {
    while (this.chunks.length % 4 !== 0) this.uint8(0);
  }
  length() {
    return this.chunks.length;
  }
  toBuffer(): Buffer {
    return Buffer.from(this.chunks);
  }
}

function calcChecksum(buf: Buffer): number {
  let sum = 0;
  const len = Math.ceil(buf.length / 4) * 4;
  for (let i = 0; i < len; i += 4) {
    const b0 = buf[i] ?? 0;
    const b1 = buf[i + 1] ?? 0;
    const b2 = buf[i + 2] ?? 0;
    const b3 = buf[i + 3] ?? 0;
    sum = (sum + (((b0 << 24) | (b1 << 16) | (b2 << 8) | b3) >>> 0)) >>> 0;
  }
  return sum;
}

function encodeGlyph(g: GlyphData): Buffer {
  if (g.contours.length === 0) return Buffer.alloc(0);
  const w = new BinaryWriter();
  const bounds = getBounds(g.contours);

  w.int16(g.contours.length); // numberOfContours
  w.int16(bounds.xMin);
  w.int16(bounds.yMin);
  w.int16(bounds.xMax);
  w.int16(bounds.yMax);

  const flat: Point[] = [];
  for (const contour of g.contours) {
    for (const p of contour) flat.push(p);
    w.uint16(flat.length - 1); // endPtsOfContours
  }

  w.uint16(0); // instructionLength

  // Flags (all on-curve, 16-bit absolute deltas)
  for (const p of flat) {
    w.uint8(p.onCurve ? 0x01 : 0x00);
  }

  // X deltas
  let prevX = 0;
  for (const p of flat) {
    w.int16(p.x - prevX);
    prevX = p.x;
  }

  // Y deltas
  let prevY = 0;
  for (const p of flat) {
    w.int16(p.y - prevY);
    prevY = p.y;
  }

  // Pad each glyph entry to 2-byte boundary
  if (w.length() % 2 !== 0) w.uint8(0);
  return w.toBuffer();
}

function buildCmap(glyphs: GlyphData[]): Buffer {
  // Format 4 subtable mapping BMP codepoints -> glyph index
  const mappings: { code: number; gid: number }[] = [];
  glyphs.forEach((g, idx) => {
    if (g.codePoint >= 0 && g.codePoint <= 0xffff) {
      mappings.push({ code: g.codePoint, gid: idx });
    }
  });
  mappings.sort((a, b) => a.code - b.code);

  // Build contiguous segments
  interface Seg {
    start: number;
    end: number;
    delta: number;
  }
  const segs: Seg[] = [];
  for (const m of mappings) {
    const delta = (m.gid - m.code) & 0xffff;
    const last = segs[segs.length - 1];
    if (last && m.code === last.end + 1 && delta === last.delta) {
      last.end = m.code;
    } else {
      segs.push({ start: m.code, end: m.code, delta });
    }
  }
  // Required sentinel segment
  segs.push({ start: 0xffff, end: 0xffff, delta: 1 });

  const segCount = segs.length;
  const segCountX2 = segCount * 2;
  const entrySelector = Math.floor(Math.log2(segCount));
  const searchRange = 2 * Math.pow(2, entrySelector);
  const rangeShift = segCountX2 - searchRange;

  const sub = new BinaryWriter();
  sub.uint16(4); // format
  sub.uint16(16 + segCount * 8); // length
  sub.uint16(0); // language
  sub.uint16(segCountX2);
  sub.uint16(searchRange);
  sub.uint16(entrySelector);
  sub.uint16(rangeShift);

  for (const s of segs) sub.uint16(s.end);
  sub.uint16(0); // reservedPad
  for (const s of segs) sub.uint16(s.start);
  for (const s of segs) sub.uint16(s.delta);
  for (let i = 0; i < segCount; i++) sub.uint16(0); // idRangeOffset

  const subBuf = sub.toBuffer();

  const cmap = new BinaryWriter();
  cmap.uint16(0); // version
  cmap.uint16(2); // numTables: Unicode (0,3) and Windows Unicode BMP (3,1)
  const offset = 4 + 2 * 8;
  cmap.uint16(0);
  cmap.uint16(3);
  cmap.uint32(offset);
  cmap.uint16(3);
  cmap.uint16(1);
  cmap.uint32(offset);
  cmap.bytes(subBuf);
  return cmap.toBuffer();
}

function buildNameTable(records: { nameID: number; value: string }[]): Buffer {
  const stringChunks: number[] = [];
  const entries: { platformID: number; encodingID: number; languageID: number; nameID: number; length: number; offset: number }[] = [];

  for (const rec of records) {
    // Platform 3 (Windows), Encoding 1 (Unicode BMP UTF-16BE), Language 0x0409 (en-US)
    const utf16: number[] = [];
    for (let i = 0; i < rec.value.length; i++) {
      const code = rec.value.charCodeAt(i);
      utf16.push((code >>> 8) & 0xff, code & 0xff);
    }
    entries.push({
      platformID: 3,
      encodingID: 1,
      languageID: 0x0409,
      nameID: rec.nameID,
      length: utf16.length,
      offset: stringChunks.length,
    });
    stringChunks.push(...utf16);
  }

  entries.sort((a, b) => a.nameID - b.nameID);

  const w = new BinaryWriter();
  w.uint16(0); // format
  w.uint16(entries.length);
  w.uint16(6 + entries.length * 12); // stringOffset
  for (const e of entries) {
    w.uint16(e.platformID);
    w.uint16(e.encodingID);
    w.uint16(e.languageID);
    w.uint16(e.nameID);
    w.uint16(e.length);
    w.uint16(e.offset);
  }
  for (const b of stringChunks) w.uint8(b);
  return w.toBuffer();
}

function buildFont(): Buffer {
  const glyphs: GlyphData[] = [];

  // .notdef glyph (empty hollow box outline made of LED dots)
  glyphs.push({
    codePoint: -1,
    name: '.notdef',
    advanceWidth: ADVANCE_WIDTH,
    lsb: OFFSET_X,
    contours: bitmapToContours([
      '11111',
      '10001',
      '10001',
      '10001',
      '10001',
      '10001',
      '11111',
    ]),
  });

  // Add all glyphs defined in GLYPH_5X7
  for (const [char, bitmap] of Object.entries(GLYPH_5X7)) {
    const code = char.charCodeAt(0);
    const contours = bitmapToContours(bitmap);
    const bounds = getBounds(contours);
    glyphs.push({
      codePoint: code,
      name: `uni${code.toString(16).toUpperCase().padStart(4, '0')}`,
      advanceWidth: ADVANCE_WIDTH,
      lsb: contours.length > 0 ? bounds.xMin : 0,
      contours,
    });
  }

  // Mirror lowercase a-z to uppercase LED dot-matrix glyphs so any text renders cleanly
  for (let code = 97; code <= 122; code++) {
    const upper = String.fromCharCode(code - 32);
    const bitmap = GLYPH_5X7[upper];
    if (!bitmap) continue;
    const contours = bitmapToContours(bitmap);
    const bounds = getBounds(contours);
    glyphs.push({
      codePoint: code,
      name: `uni${code.toString(16).toUpperCase().padStart(4, '0')}`,
      advanceWidth: ADVANCE_WIDTH,
      lsb: contours.length > 0 ? bounds.xMin : 0,
      contours,
    });
  }

  // Global font bounds
  let gXMin = Infinity;
  let gYMin = Infinity;
  let gXMax = -Infinity;
  let gYMax = -Infinity;
  for (const g of glyphs) {
    if (g.contours.length === 0) continue;
    const b = getBounds(g.contours);
    if (b.xMin < gXMin) gXMin = b.xMin;
    if (b.yMin < gYMin) gYMin = b.yMin;
    if (b.xMax > gXMax) gXMax = b.xMax;
    if (b.yMax > gYMax) gYMax = b.yMax;
  }
  if (!Number.isFinite(gXMin)) {
    gXMin = 0;
    gYMin = 0;
    gXMax = ADVANCE_WIDTH;
    gYMax = ASCENDER;
  }

  // glyf & loca (long 32-bit offsets)
  const glyfWriter = new BinaryWriter();
  const locaWriter = new BinaryWriter();
  for (const g of glyphs) {
    locaWriter.uint32(glyfWriter.length());
    glyfWriter.bytes(encodeGlyph(g));
  }
  locaWriter.uint32(glyfWriter.length());
  const glyfBuf = glyfWriter.toBuffer();
  const locaBuf = locaWriter.toBuffer();

  // hmtx
  const hmtxWriter = new BinaryWriter();
  for (const g of glyphs) {
    hmtxWriter.uint16(g.advanceWidth);
    hmtxWriter.int16(g.lsb);
  }
  const hmtxBuf = hmtxWriter.toBuffer();

  // maxp v1.0
  const maxPoints = Math.max(...glyphs.map((g) => g.contours.reduce((s, c) => s + c.length, 0)));
  const maxContours = Math.max(...glyphs.map((g) => g.contours.length));
  const maxp = new BinaryWriter();
  maxp.uint32(0x00010000);
  maxp.uint16(glyphs.length);
  maxp.uint16(maxPoints);
  maxp.uint16(maxContours);
  maxp.uint16(0); // maxCompositePoints
  maxp.uint16(0); // maxCompositeContours
  maxp.uint16(1); // maxZones
  maxp.uint16(0); // maxTwilightPoints
  maxp.uint16(0); // maxStorage
  maxp.uint16(0); // maxFunctionDefs
  maxp.uint16(0); // maxInstructionDefs
  maxp.uint16(0); // maxStackElements
  maxp.uint16(0); // maxSizeOfInstructions
  maxp.uint16(0); // maxComponentElements
  maxp.uint16(0); // maxComponentDepth
  const maxpBuf = maxp.toBuffer();

  // hhea
  const hhea = new BinaryWriter();
  hhea.uint32(0x00010000); // version
  hhea.int16(ASCENDER);
  hhea.int16(DESCENDER);
  hhea.int16(LINE_GAP);
  hhea.uint16(ADVANCE_WIDTH);
  hhea.int16(gXMin);
  hhea.int16(ADVANCE_WIDTH - gXMax);
  hhea.int16(gXMax);
  hhea.int16(1); // caretSlopeRise
  hhea.int16(0); // caretSlopeRun
  hhea.int16(0); // caretOffset
  hhea.int16(0);
  hhea.int16(0);
  hhea.int16(0);
  hhea.int16(0);
  hhea.int16(0); // metricDataFormat
  hhea.uint16(glyphs.length); // numberOfHMetrics
  const hheaBuf = hhea.toBuffer();

  // head (checkSumAdjustment filled at end)
  const head = new BinaryWriter();
  head.uint32(0x00010000); // majorVersion.minorVersion
  head.uint32(0x00010000); // fontRevision
  head.uint32(0); // checkSumAdjustment placeholder
  head.uint32(0x5f0f3cf5); // magicNumber
  head.uint16(0x000b); // flags
  head.uint16(UNITS_PER_EM);
  // created & modified (mac epoch seconds = 0)
  head.uint32(0);
  head.uint32(0);
  head.uint32(0);
  head.uint32(0);
  head.int16(gXMin);
  head.int16(gYMin);
  head.int16(gXMax);
  head.int16(gYMax);
  head.uint16(0); // macStyle
  head.uint16(8); // lowestRecPPEM
  head.int16(2); // fontDirectionHint
  head.int16(1); // indexToLocFormat = long (32-bit)
  head.int16(0); // glyphDataFormat
  const headBuf = head.toBuffer();

  // OS/2 v3
  const os2 = new BinaryWriter();
  os2.uint16(3); // version
  os2.int16(ADVANCE_WIDTH); // xAvgCharWidth
  os2.uint16(400); // usWeightClass (Regular)
  os2.uint16(5); // usWidthClass (Medium)
  os2.uint16(0); // fsType (installable)
  os2.int16(650); // ySubscriptXSize
  os2.int16(600); // ySubscriptYSize
  os2.int16(0);
  os2.int16(140);
  os2.int16(650);
  os2.int16(600);
  os2.int16(0);
  os2.int16(480);
  os2.int16(49); // yStrikeoutSize
  os2.int16(258); // yStrikeoutPosition
  os2.int16(0); // sFamilyClass
  // panose (10 bytes: Latin, monospaced)
  for (const b of [2, 0, 5, 9, 0, 0, 0, 0, 0, 0]) os2.uint8(b);
  os2.uint32(0x00000001); // ulUnicodeRange1 (Basic Latin)
  os2.uint32(0);
  os2.uint32(0);
  os2.uint32(0);
  os2.tag('S100'); // achVendID
  os2.uint16(0x0040); // fsSelection (REGULAR)
  os2.uint16(0x0020); // usFirstCharIndex (space)
  os2.uint16(0x00b7); // usLastCharIndex (middle dot)
  os2.int16(ASCENDER);
  os2.int16(DESCENDER);
  os2.int16(LINE_GAP);
  os2.uint16(ASCENDER);
  os2.uint16(Math.abs(DESCENDER));
  os2.uint32(1); // ulCodePageRange1 (Latin 1)
  os2.uint32(0);
  os2.int16(620); // sxHeight
  os2.int16(880); // sCapHeight
  os2.uint16(0); // usDefaultChar
  os2.uint16(0x0020); // usBreakChar
  os2.uint16(0); // usMaxContext
  const os2Buf = os2.toBuffer();

  // post v3 (no glyph names table needed)
  const post = new BinaryWriter();
  post.uint32(0x00030000); // format 3.0
  post.uint32(0); // italicAngle
  post.int16(-80); // underlinePosition
  post.int16(40); // underlineThickness
  post.uint32(1); // isFixedPitch (monospace)
  post.uint32(0);
  post.uint32(0);
  post.uint32(0);
  post.uint32(0);
  const postBuf = post.toBuffer();

  const cmapBuf = buildCmap(glyphs);
  const nameBuf = buildNameTable([
    { nameID: 0, value: 'Copyright Survei 100 LED Font' },
    { nameID: 1, value: 'Survei 100 LED' },
    { nameID: 2, value: 'Regular' },
    { nameID: 3, value: 'Survei100LED-Regular' },
    { nameID: 4, value: 'Survei 100 LED Regular' },
    { nameID: 5, value: 'Version 1.000' },
    { nameID: 6, value: 'Survei100LED-Regular' },
  ]);

  const tables: { tag: string; data: Buffer }[] = [
    { tag: 'OS/2', data: os2Buf },
    { tag: 'cmap', data: cmapBuf },
    { tag: 'glyf', data: glyfBuf },
    { tag: 'head', data: headBuf },
    { tag: 'hhea', data: hheaBuf },
    { tag: 'hmtx', data: hmtxBuf },
    { tag: 'loca', data: locaBuf },
    { tag: 'maxp', data: maxpBuf },
    { tag: 'name', data: nameBuf },
    { tag: 'post', data: postBuf },
  ];

  const numTables = tables.length;
  const entrySelector = Math.floor(Math.log2(numTables));
  const searchRange = 16 * Math.pow(2, entrySelector);
  const rangeShift = numTables * 16 - searchRange;

  const dirLen = 12 + numTables * 16;
  let offset = dirLen;
  const records: { tag: string; checksum: number; offset: number; length: number; padded: Buffer }[] = [];

  for (const t of tables) {
    const padLen = (4 - (t.data.length % 4)) % 4;
    const padded = padLen > 0 ? Buffer.concat([t.data, Buffer.alloc(padLen)]) : t.data;
    records.push({
      tag: t.tag,
      checksum: calcChecksum(padded),
      offset,
      length: t.data.length,
      padded,
    });
    offset += padded.length;
  }

  const font = new BinaryWriter();
  font.uint32(0x00010000); // TrueType sfntVersion
  font.uint16(numTables);
  font.uint16(searchRange);
  font.uint16(entrySelector);
  font.uint16(rangeShift);

  let headOffset = 0;
  for (const r of records) {
    font.tag(r.tag);
    font.uint32(r.checksum);
    font.uint32(r.offset);
    font.uint32(r.length);
    if (r.tag === 'head') headOffset = r.offset;
  }

  for (const r of records) {
    font.bytes(r.padded);
  }

  const outBuf = font.toBuffer();
  const wholeChecksum = calcChecksum(outBuf);
  const checkSumAdjustment = (0xb1b0afba - wholeChecksum) >>> 0;
  outBuf.writeUInt32BE(checkSumAdjustment, headOffset + 8);
  return outBuf;
}

const outPath = path.resolve(process.cwd(), 'public/assets/font/Survei100LED.ttf');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const ttf = buildFont();
fs.writeFileSync(outPath, ttf);
console.log(`Generated ${outPath} (${ttf.length} bytes)`);
