import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/**
 * Generates a completely blank classic blue Family Fortunes / Survei 100
 * LED board template in BOTH SVG and truecolor PNG formats:
 *   - public/assets/board/classic-blue-board-blank.svg
 *   - public/assets/board/classic-blue-board-blank.png
 */
const W = 1920;
const H = 900;

const COLS = 26;
const ROWS = 12;

const SCREEN_X = 310;
const SCREEN_Y = 148;
const SCREEN_W = 1300;
const SCREEN_H = 600;
const CELL_W = SCREEN_W / COLS;
const CELL_H = SCREEN_H / ROWS;

const TOP_BOX = { x: W / 2 - 138, y: 18, w: 276, h: 108 };
const LEFT_BOX = { x: 18, y: H / 2 - 58, w: 272, h: 116 };
const RIGHT_BOX = { x: W - 290, y: H / 2 - 58, w: 272, h: 116 };

// --- 1. SVG output ---
function renderDigitBoxSvg(box: { x: number; y: number; w: number; h: number }): string {
  const gap = 8;
  const pad = 8;
  const slotW = (box.w - pad * 2 - gap * 2) / 3;
  const slotH = box.h - pad * 2;
  const slots: string[] = [];

  for (let i = 0; i < 3; i++) {
    const sx = box.x + pad + i * (slotW + gap);
    const sy = box.y + pad;
    slots.push(
      `<rect x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" width="${slotW.toFixed(1)}" height="${slotH.toFixed(1)}" rx="3" fill="url(#slotGrad)" stroke="#1e293b" stroke-width="1.5"/>`
    );
  }

  return `
    <g>
      <rect x="${box.x - 3}" y="${box.y - 3}" width="${box.w + 6}" height="${box.h + 6}" rx="8" fill="#003594" opacity="0.75"/>
      <rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" rx="6" fill="#04070d" stroke="#85beff" stroke-opacity="0.45" stroke-width="2"/>
      ${slots.join('\n      ')}
    </g>
  `;
}

const gridLines: string[] = [];
for (let c = 0; c <= COLS; c++) {
  const x = (SCREEN_X + c * CELL_W).toFixed(1);
  gridLines.push(
    `<line x1="${x}" y1="${SCREEN_Y}" x2="${x}" y2="${SCREEN_Y + SCREEN_H}" stroke="rgba(255,255,255,0.09)" stroke-width="1.5"/>`
  );
}
for (let r = 0; r <= ROWS; r++) {
  const y = (SCREEN_Y + r * CELL_H).toFixed(1);
  gridLines.push(
    `<line x1="${SCREEN_X}" y1="${y}" x2="${SCREEN_X + SCREEN_W}" y2="${y}" stroke="rgba(255,255,255,0.09)" stroke-width="1.5"/>`
  );
}

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="boardBlue" x1="0" y1="0" x2="0.15" y2="1">
      <stop offset="0%" stop-color="#1480ff"/>
      <stop offset="35%" stop-color="#0066ff"/>
      <stop offset="85%" stop-color="#0052d4"/>
      <stop offset="100%" stop-color="#0043b0"/>
    </linearGradient>
    <linearGradient id="bevelTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#a8d4ff" stop-opacity="0.85"/>
      <stop offset="100%" stop-color="#a8d4ff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="slotGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#080b10"/>
      <stop offset="100%" stop-color="#010204"/>
    </linearGradient>
    <linearGradient id="screenSheen" x1="0" y1="0" x2="0.45" y2="1">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.045"/>
      <stop offset="48%" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.18"/>
    </linearGradient>
  </defs>

  <rect x="0" y="0" width="${W}" height="${H}" rx="20" fill="url(#boardBlue)"/>
  <rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="17" fill="none" stroke="url(#bevelTop)" stroke-width="5"/>
  <rect x="6" y="${H - 12}" width="${W - 12}" height="8" rx="4" fill="#002b7a" opacity="0.55"/>

  ${renderDigitBoxSvg(TOP_BOX)}
  ${renderDigitBoxSvg(LEFT_BOX)}
  ${renderDigitBoxSvg(RIGHT_BOX)}

  <rect x="${SCREEN_X - 6}" y="${SCREEN_Y - 6}" width="${SCREEN_W + 12}" height="${SCREEN_H + 12}" rx="10" fill="#00328a" opacity="0.72"/>
  <rect x="${SCREEN_X}" y="${SCREEN_Y}" width="${SCREEN_W}" height="${SCREEN_H}" rx="6" fill="#020305" stroke="#0e1726" stroke-width="3"/>
  ${gridLines.join('\n  ')}
  <rect x="${SCREEN_X}" y="${SCREEN_Y}" width="${SCREEN_W}" height="${SCREEN_H}" rx="6" fill="url(#screenSheen)"/>
  <rect x="${SCREEN_X}" y="${SCREEN_Y}" width="${SCREEN_W}" height="${SCREEN_H}" rx="6" fill="none" stroke="#8ec4ff" stroke-opacity="0.35" stroke-width="2"/>
</svg>
`;

// --- 2. Pure Node PNG encoder (zero external delegates required) ---
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgba(width: number, height: number, rgba: Buffer): Buffer {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function fillRect(
  rgba: Buffer,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  g: number,
  b: number,
  a = 255
) {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(W, Math.round(x + w));
  const y1 = Math.min(H, Math.round(y + h));
  const alpha = a / 255;
  const inv = 1 - alpha;

  for (let py = y0; py < y1; py++) {
    const rowOff = py * W * 4;
    for (let px = x0; px < x1; px++) {
      const i = rowOff + px * 4;
      if (a >= 255) {
        rgba[i] = r;
        rgba[i + 1] = g;
        rgba[i + 2] = b;
        rgba[i + 3] = 255;
      } else {
        rgba[i] = Math.round(rgba[i] * inv + r * alpha);
        rgba[i + 1] = Math.round(rgba[i + 1] * inv + g * alpha);
        rgba[i + 2] = Math.round(rgba[i + 2] * inv + b * alpha);
        rgba[i + 3] = 255;
      }
    }
  }
}

function drawDigitBoxPng(rgba: Buffer, box: { x: number; y: number; w: number; h: number }) {
  fillRect(rgba, box.x - 4, box.y - 4, box.w + 8, box.h + 8, 0, 48, 138, 210);
  fillRect(rgba, box.x - 2, box.y - 2, box.w + 4, box.h + 4, 135, 195, 255, 110);
  fillRect(rgba, box.x, box.y, box.w, box.h, 4, 7, 13, 255);

  const gap = 8;
  const pad = 8;
  const slotW = (box.w - pad * 2 - gap * 2) / 3;
  const slotH = box.h - pad * 2;
  for (let i = 0; i < 3; i++) {
    const sx = box.x + pad + i * (slotW + gap);
    const sy = box.y + pad;
    fillRect(rgba, sx - 1, sy - 1, slotW + 2, slotH + 2, 30, 41, 59, 255);
    fillRect(rgba, sx, sy, slotW, slotH, 3, 4, 7, 255);
    // Subtle dark vertical highlight at top of each digit slot
    fillRect(rgba, sx, sy, slotW, 6, 12, 16, 22, 180);
  }
}

const rgba = Buffer.alloc(W * H * 4);

// Base electric blue vertical bevel gradient matching classic Family Fortunes board
for (let y = 0; y < H; y++) {
  const t = y / (H - 1);
  const r = Math.round(18 * (1 - t) + 0 * t);
  const g = Math.round(126 * (1 - t) + 67 * t);
  const b = Math.round(255 * (1 - t) + 178 * t);
  const rowOff = y * W * 4;
  for (let x = 0; x < W; x++) {
    const i = rowOff + x * 4;
    rgba[i] = r;
    rgba[i + 1] = g;
    rgba[i + 2] = b;
    rgba[i + 3] = 255;
  }
}

// Outer glossy rim bevel highlights & bottom shadow
fillRect(rgba, 0, 0, W, 6, 168, 214, 255, 190);
fillRect(rgba, 0, 0, 6, H, 130, 192, 255, 120);
fillRect(rgba, 0, H - 8, W, 8, 0, 40, 114, 200);
fillRect(rgba, W - 6, 0, 6, H, 0, 42, 120, 180);

// Top, Left, Right 3-digit blank score boxes
drawDigitBoxPng(rgba, TOP_BOX);
drawDigitBoxPng(rgba, LEFT_BOX);
drawDigitBoxPng(rgba, RIGHT_BOX);

// Central recessed black dot-matrix screen (26x12 blank grid)
fillRect(rgba, SCREEN_X - 7, SCREEN_Y - 7, SCREEN_W + 14, SCREEN_H + 14, 0, 46, 132, 210);
fillRect(rgba, SCREEN_X - 3, SCREEN_Y - 3, SCREEN_W + 6, SCREEN_H + 6, 135, 195, 255, 100);
fillRect(rgba, SCREEN_X, SCREEN_Y, SCREEN_W, SCREEN_H, 2, 3, 5, 255);

// Tile seams (26 columns x 12 rows)
for (let c = 0; c <= COLS; c++) {
  const lx = Math.round(SCREEN_X + c * CELL_W);
  fillRect(rgba, lx, SCREEN_Y, 2, SCREEN_H, 255, 255, 255, 26);
}
for (let r = 0; r <= ROWS; r++) {
  const ly = Math.round(SCREEN_Y + r * CELL_H);
  fillRect(rgba, SCREEN_X, ly, SCREEN_W, 2, 255, 255, 255, 26);
}

// Write both SVG and PNG
const outDir = path.resolve(process.cwd(), 'public/assets/board');
fs.mkdirSync(outDir, { recursive: true });
const svgPath = path.join(outDir, 'classic-blue-board-blank.svg');
const pngPath = path.join(outDir, 'classic-blue-board-blank.png');
fs.writeFileSync(svgPath, svg, 'utf8');
const pngBuf = encodePngRgba(W, H, rgba);
fs.writeFileSync(pngPath, pngBuf);
console.log(`Generated ${svgPath} (${svg.length} bytes)`);
console.log(`Generated ${pngPath} (${pngBuf.length} bytes)`);
