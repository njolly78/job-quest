#!/usr/bin/env node
'use strict';
/*
 * Look over a sprite sheet (PNG) frame by frame for the flaws that make pixel animation flicker or drift. No dependencies.
 *
 *   node audit-sheet.js sheet.png --frame 48x48 [--row 0] [--count 8] [--json]
 *
 * For each frame: colours used, lone pixels (no neighbour of the same colour), the lowest row (the feet), the size of the
 * drawn area and how much of it changed since the frame before. Then notes on what stands out across the frames.
 * It points at places to look; a smear, a jump or a flash should stand out.
 */
const fs = require('fs');
const zlib = require('zlib');

function readPng(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG file');
  let p = 8, head = null, palette = null, alpha = null; const data = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8), body = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') head = { w: body.readUInt32BE(0), h: body.readUInt32BE(4), depth: body[8], type: body[9], interlace: body[12] };
    else if (type === 'PLTE') palette = body; else if (type === 'tRNS') alpha = body; else if (type === 'IDAT') data.push(body); else if (type === 'IEND') break;
    p += len + 12;
  }
  if (!head) throw new Error('no image header');
  if (head.interlace) throw new Error('interlaced PNGs are not supported: save it again without interlacing');
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[head.type];
  if (!channels || (head.depth !== 8 && !(head.type === 3 || head.type === 0) )) throw new Error('unsupported PNG kind: save it as 8-bit RGBA');
  const raw = zlib.inflateSync(Buffer.concat(data)), bits = channels * head.depth, stride = Math.ceil((head.w * bits) / 8), bpp = Math.max(1, bits >> 3);
  const px = Buffer.alloc(head.w * head.h * 4); let prev = Buffer.alloc(stride), at = 0;
  for (let y = 0; y < head.h; y++) {
    const filter = raw[at++], line = Buffer.from(raw.subarray(at, at + stride)); at += stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? line[i - bpp] : 0, u = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let add = 0;
      if (filter === 1) add = a; else if (filter === 2) add = u; else if (filter === 3) add = (a + u) >> 1;
      else if (filter === 4) { const q = a + u - c, da = Math.abs(q - a), du = Math.abs(q - u), dc = Math.abs(q - c); add = da <= du && da <= dc ? a : du <= dc ? u : c; }
      line[i] = (line[i] + add) & 255;
    }
    for (let x = 0; x < head.w; x++) {
      const o = (y * head.w + x) * 4; let r, g, bl, al = 255;
      if (head.type === 6) [r, g, bl, al] = line.subarray(x * 4, x * 4 + 4);
      else if (head.type === 2) [r, g, bl] = line.subarray(x * 3, x * 3 + 3);
      else if (head.type === 4) { r = g = bl = line[x * 2]; al = line[x * 2 + 1]; }
      else {
        const v = (line[(x * head.depth) >> 3] >> (8 - head.depth - ((x * head.depth) & 7))) & ((1 << head.depth) - 1);
        if (head.type === 3) { r = palette[v * 3]; g = palette[v * 3 + 1]; bl = palette[v * 3 + 2]; al = alpha && v < alpha.length ? alpha[v] : 255; }
        else r = g = bl = Math.round((v * 255) / ((1 << head.depth) - 1));
      }
      px[o] = r; px[o + 1] = g; px[o + 2] = bl; px[o + 3] = al;
    }
    prev = line;
  }
  return { w: head.w, h: head.h, px };
}

function audit(img, fw, fh, opt = {}) {
  const cols = Math.floor(img.w / fw), rows = Math.floor(img.h / fh), frames = [];
  if (!cols || !rows) throw new Error(`the sheet is ${img.w}x${img.h}, smaller than one ${fw}x${fh} frame`);
  const list = []; for (let r = 0; r < rows; r++) if (opt.row == null || opt.row === r) for (let c = 0; c < cols; c++) list.push([c, r]);
  let before = null;
  for (const [c, r] of list.slice(0, opt.count || list.length)) {
    const at = (x, y) => { if (x < 0 || y < 0 || x >= fw || y >= fh) return -1; const o = ((r * fh + y) * img.w + c * fw + x) * 4; return img.px[o + 3] < 128 ? -1 : (img.px[o] << 16) | (img.px[o + 1] << 8) | img.px[o + 2]; };
    const cells = [], colours = new Set(), lone = []; let x0 = fw, x1 = -1, y0 = fh, y1 = -1, area = 0;
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) {
      const v = at(x, y); cells.push(v); if (v < 0) continue;
      area++; colours.add(v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      let same = false; for (let dy = -1; dy <= 1 && !same; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && at(x + dx, y + dy) === v) { same = true; break; }
      if (!same) lone.push([x, y]);
    }
    if (!area) continue; // an empty cell
    const changed = before ? cells.reduce((n, v, i) => n + (v !== before[i] ? 1 : 0), 0) : 0;
    frames.push({ frame: frames.length, cell: [c, r], colours: colours.size, lone: lone.length, lonePixels: lone.slice(0, 12), feet: y1, width: x1 - x0 + 1, height: y1 - y0 + 1, area, changed, touchesEdge: x0 === 0 || y0 === 0 || x1 === fw - 1 || y1 === fh - 1 });
    before = cells;
  }
  const notes = [], mid = (k) => frames.map((f) => f[k]).sort((a, b) => a - b)[frames.length >> 1];
  const say = (name, test, text) => { const hit = frames.filter(test).map((f) => f.frame); if (hit.length) notes.push(`${name}: frame${hit.length > 1 ? 's' : ''} ${hit.join(', ')}. ${text}`); };
  if (frames.length) {
    const feet = mid('feet'), h = mid('height'), area = mid('area'), lone = mid('lone');
    say('Cut off', (f) => f.touchesEdge, 'The drawing touches the frame edge, so something may be clipped. A larger frame gives swings room.');
    say('Feet move', (f) => Math.abs(f.feet - feet) >= 1, `The lowest row differs from the usual ${feet}. Right for a jump, a bounce or a weapon reaching down; otherwise the character bobs off the ground.`);
    say('Height', (f) => Math.abs(f.height - h) >= 3, `More than 2 px from the usual ${h}. Check that it is a crouch, stretch or raised weapon.`);
    say('Volume', (f) => Math.abs(f.area - area) / area > 0.2, 'Over 20% bigger or smaller than usual. Right for a smear or an outstretched weapon.');
    say('Lone pixels', (f) => f.lone > Math.max(12, lone * 1.6), `Many more single pixels than usual (${lone}; eyes and glints are normal). Strays flicker in a loop: join them to a neighbour or remove them.`);
    say('No change', (f) => f.frame > 0 && f.changed === 0, 'The same as the frame before. A longer hold does this for free.');
    const all = new Set(frames.map((f) => f.colours)); if (Math.max(...all) > 32) notes.push(`Palette: up to ${Math.max(...all)} colours in a frame. Soft edges from scaling or painting can cause this.`);
  }
  return { sheet: [img.w, img.h], frameSize: [fw, fh], frames, notes };
}

if (require.main === module) {
  const args = process.argv.slice(2), file = args.find((a) => /\.png$/i.test(a)), val = (n) => { const i = args.indexOf(n); return i < 0 ? undefined : args[i + 1]; };
  const size = /^(\d+)x(\d+)$/.exec(val('--frame') || '');
  if (!file || !size) { console.error('Usage: node audit-sheet.js sheet.png --frame 48x48 [--row 0] [--count 8] [--json]'); process.exit(2); }
  try {
    const out = audit(readPng(file), +size[1], +size[2], { row: val('--row') === undefined ? null : +val('--row'), count: val('--count') ? +val('--count') : 0 });
    if (args.includes('--json')) console.log(JSON.stringify(out, null, 2));
    else {
      console.log(`${out.frames.length} frames of ${size[0]}\n\nframe  colours  lone px  feet row  size     changed`);
      for (const f of out.frames) console.log(`${String(f.frame).padEnd(7)}${String(f.colours).padEnd(9)}${String(f.lone).padEnd(9)}${String(f.feet).padEnd(10)}${(f.width + 'x' + f.height).padEnd(9)}${f.frame ? f.changed + ' px' : '-'}`);
      console.log(out.notes.length ? '\nWorth a look\n- ' + out.notes.join('\n- ') : '\nNothing stands out.');
    }
  } catch (e) { console.error('Could not read the sheet: ' + e.message); process.exit(1); }
}
module.exports = { readPng, audit };
