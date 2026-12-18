#!/usr/bin/env node
/*
 * Generates the Job Quest app icon as pixel art, with no dependencies and no network:
 *   build/icon.png  (256x256, used for the dev window)
 *   build/icon.ico  (16, 24, 32, 48, 64, 128 as 32-bit BMP entries + 256 as PNG; used by electron-builder/NSIS)
 *
 *   node build/make-icon.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// ---------------------------------------------------------------- 32x32 pixel art (RGBA)
const N = 32;
const PAL = {
  K: [16, 20, 30, 255], // outline
  B: [38, 54, 92, 255], // background
  b: [27, 38, 66, 255], // background shade
  G: [242, 194, 48, 255], // gold
  g: [176, 124, 18, 255], // dark gold
  Y: [255, 230, 140, 255], // light gold
  S: [222, 228, 238, 255], // silver
  s: [140, 152, 176, 255], // silver shade
  W: [255, 255, 255, 255],
  R: [226, 66, 58, 255],
  H: [118, 72, 34, 255], // handle
};
const art = Array.from({ length: N }, () => Array(N).fill(null));
const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) art[y][x] = PAL[c]; };

// Rounded-square background with a 1px outline and a soft vertical gradient.
const R = 6;
function insideRounded(x, y, inset) {
  const lo = inset, hi = N - 1 - inset, r = R - inset;
  const cx = x < lo + r ? lo + r : x > hi - r ? hi - r : x;
  const cy = y < lo + r ? lo + r : y > hi - r ? hi - r : y;
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.5 && x >= lo && x <= hi && y >= lo && y <= hi;
}
const BG_TOP = [48, 70, 118], BG_BOTTOM = [22, 31, 56];
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    if (!insideRounded(x, y, 0)) continue;
    if (!insideRounded(x, y, 1)) { set(x, y, 'K'); continue; }
    const t = Math.floor((y / (N - 1)) * 4) / 4; // 4 bands keep it pixel-art
    art[y][x] = BG_TOP.map((c, i) => Math.round(c + (BG_BOTTOM[i] - c) * t)).concat(255);
  }
}

// Shield: flat top (y 7..17), tapering to a point at y 28.
function shieldHalf(y) {
  if (y < 7 || y > 28) return -1;
  if (y <= 17) return 10;
  return Math.max(0, Math.round(10 - ((y - 17) * 10) / 11));
}
for (let y = 6; y <= 29; y++) {
  for (let x = 4; x <= 27; x++) {
    const half = shieldHalf(y);
    const dx = x < 16 ? 15 - x : x - 16; // symmetric around the 15|16 seam
    if (half >= 0 && dx < half) {
      const edge = dx === half - 1 || y === 7 || (y > 17 && shieldHalf(y + 1) <= dx);
      if (edge) set(x, y, 'K');
      else if (x < 16) set(x, y, dx > half - 4 && y < 19 ? 'Y' : 'G');
      else set(x, y, dx > half - 3 ? 'g' : 'G');
    }
  }
}

// Sword pointing down over the shield: pommel, handle, crossguard with a gem, blade, tip.
for (let x = 14; x <= 17; x++) { set(x, 1, 'K'); set(x, 4, 'K'); }
set(13, 2, 'K'); set(13, 3, 'K'); set(18, 2, 'K'); set(18, 3, 'K');
for (let x = 14; x <= 17; x++) { set(x, 2, x < 16 ? 'Y' : 'G'); set(x, 3, x < 16 ? 'G' : 'g'); }
for (let y = 5; y <= 7; y++) { set(14, y, 'K'); set(15, y, 'H'); set(16, y, 'H'); set(17, y, 'K'); }
for (let x = 9; x <= 22; x++) { set(x, 8, 'K'); set(x, 9, x < 16 ? 'Y' : 'g'); set(x, 10, 'K'); }
set(8, 9, 'K'); set(23, 9, 'K');
set(15, 9, 'R'); set(16, 9, 'R');
for (let y = 11; y <= 24; y++) { set(14, y, 'K'); set(15, y, 'S'); set(16, y, 's'); set(17, y, 'K'); }
set(15, 12, 'W'); set(15, 13, 'W');
set(15, 25, 'S'); set(16, 25, 's'); set(14, 25, 'K'); set(17, 25, 'K');
set(15, 26, 'K'); set(16, 26, 'K');

/** Nearest-neighbour scale of the 32x32 art to size x size, as RGBA bytes (top-down). */
function render(size) {
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = art[Math.floor((y * N) / size)][Math.floor((x * N) / size)];
      if (!c) continue;
      px.set(c, (y * size + x) * 4);
    }
  }
  return px;
}

// ---------------------------------------------------------------- PNG
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size) {
  const rgba = render(size);
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- ICO (BMP entries + PNG for 256)
function bmpEntry(size) {
  const rgba = render(size);
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8); // XOR + AND masks
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(0, 16); // BI_RGB
  const xor = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const s = (y * size + x) * 4;
      const d = ((size - 1 - y) * size + x) * 4; // bottom-up
      xor[d] = rgba[s + 2];
      xor[d + 1] = rgba[s + 1];
      xor[d + 2] = rgba[s];
      xor[d + 3] = rgba[s + 3];
    }
  }
  const rowBytes = Math.ceil(size / 32) * 4;
  const and = Buffer.alloc(rowBytes * size); // all 0: alpha channel decides transparency
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (rgba[(y * size + x) * 4 + 3] === 0) {
        const row = size - 1 - y;
        and[row * rowBytes + (x >> 3)] |= 0x80 >> (x & 7);
      }
    }
  }
  return Buffer.concat([header, xor, and]);
}

function ico(sizes) {
  const images = sizes.map((s) => (s === 256 ? png(256) : bmpEntry(s)));
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2); // icon
  head.writeUInt16LE(sizes.length, 4);
  const dir = Buffer.alloc(16 * sizes.length);
  let offset = 6 + dir.length;
  sizes.forEach((s, i) => {
    const e = i * 16;
    dir[e] = s === 256 ? 0 : s;
    dir[e + 1] = s === 256 ? 0 : s;
    dir[e + 2] = 0;
    dir[e + 3] = 0;
    dir.writeUInt16LE(1, e + 4);
    dir.writeUInt16LE(32, e + 6);
    dir.writeUInt32LE(images[i].length, e + 8);
    dir.writeUInt32LE(offset, e + 12);
    offset += images[i].length;
  });
  return Buffer.concat([head, dir, ...images]);
}

const outDir = __dirname;
fs.writeFileSync(path.join(outDir, 'icon.png'), png(256));
fs.writeFileSync(path.join(outDir, 'icon.ico'), ico([16, 24, 32, 48, 64, 128, 256]));
console.log('Wrote build/icon.png and build/icon.ico');
