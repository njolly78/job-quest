#!/usr/bin/env node
/*
 * Dev tool: build "Job Quest - Enemy Guide.pdf" (every enemy, boss and enemy shot, with the game's own sprites).
 *
 *   npx electron scripts/enemy-guide.js [out.pdf] [--html]
 *
 * Loads renderer/game/dev.html in a hidden window, takes the sprites from JQGameDev.Spr, lays them out with the
 * descriptions in scripts/enemy-guide-data.js and prints the page to PDF. Default output: exports/.
 * Not part of the packaged app.
 */
'use strict';
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const DATA = require('./enemy-guide-data.js');

const ROOT = path.join(__dirname, '..');
const OUT = path.resolve(process.argv.find((a) => a.endsWith('.pdf')) || path.join(ROOT, 'exports', 'Job Quest - Enemy Guide.pdf'));

/** Runs in the page: every sprite in Spr as PNG data URLs, scaled up with hard pixels. */
function collectSprites(scale) {
  const S = window.JQGameDev.Spr, out = {};
  const isSpr = (v) => v && v.r && v.r.width && v.w;
  const png = (spr) => {
    const c = document.createElement('canvas');
    c.width = spr.w * scale; c.height = spr.h * scale;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    g.drawImage(spr.r, 0, 0, c.width, c.height);
    return { url: c.toDataURL('image/png'), w: spr.w, h: spr.h };
  };
  const walk = (key, v) => {
    if (isSpr(v)) out[key] = png(v);
    else if (Array.isArray(v)) v.forEach((x, i) => walk(key + '.' + i, x));
    else if (v && typeof v === 'object') Object.keys(v).forEach((k) => walk(key + '.' + k, v[k]));
  };
  Object.keys(S).forEach((k) => walk(k, S[k]));
  return out;
}

const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function img(sprites, key, px) {
  const s = sprites[key];
  if (!s) return '<span class="missing">(' + esc(key) + ')</span>';
  const k = px || 3; // screen pixels per game pixel
  return `<img src="${s.url}" style="width:${s.w * k}px;height:${s.h * k}px" alt="${esc(key)}">`;
}

function frames(sprites, keys, px) {
  return `<div class="frames">${keys.map((k) => `<div class="frame">${img(sprites, k, px)}</div>`).join('')}</div>`;
}

function list(items) { return items && items.length ? `<ul>${items.map((t) => `<li>${t}</li>`).join('')}</ul>` : ''; }

function buildHtml(sprites) {
  const shots = Object.fromEntries(DATA.projectiles.map((p) => [p.kind, p]));
  const shotChip = (kind) => {
    const p = shots[kind];
    return `<span class="chip">${p && p.sprite ? img(sprites, p.sprite, 2) : ''}${esc(p ? p.name : kind)}</span>`;
  };
  const enemyCard = (e) => `
    <section class="card">
      <div class="art">${frames(sprites, e.sprites, e.px || 4)}</div>
      <div class="body">
        <h3>${esc(e.name)} <span class="elite">Elite: ${esc(e.elite)}</span></h3>
        <div class="stats">
          <span><b>Health</b> ${esc(e.hp)}</span><span><b>Size</b> ${esc(e.size)}</span><span><b>Moves</b> ${esc(e.kind)}</span>${e.where ? `<span><b>Found in</b> ${esc(e.where)}</span>` : ''}
        </div>
        <p>${esc(e.moves)}</p>
        <h4>Attacks</h4>${list(e.attacks.map(esc))}
        ${e.shots && e.shots.length ? `<div class="shots"><b>Fires:</b> ${e.shots.map(shotChip).join(' ')}</div>` : ''}
        ${e.tips && e.tips.length ? `<h4>How to beat it</h4>${list(e.tips.map(esc))}` : ''}
        ${e.later ? `<p class="later"><b>Later levels and elites:</b> ${esc(e.later)}</p>` : ''}
      </div>
    </section>`;
  const bossCard = (b) => `
    <section class="card boss">
      <div class="art">${frames(sprites, b.sprites, b.px || 2)}</div>
      <div class="body">
        <h3>${esc(b.name)}</h3>
        <p class="tag">“${esc(b.tagline)}”</p>
        <div class="stats"><span><b>Health</b> ${esc(b.hp)}</span><span><b>Fought in</b> ${esc(b.where)}</span></div>
        <h4>Moves</h4>${list(b.moves.map(esc))}
        ${b.shots && b.shots.length ? `<div class="shots"><b>Fires:</b> ${b.shots.map(shotChip).join(' ')}</div>` : ''}
        ${b.tips && b.tips.length ? `<h4>How to win</h4>${list(b.tips.map(esc))}` : ''}
      </div>
    </section>`;
  const yes = (v) => (v ? '<span class="yes">Yes</span>' : '<span class="no">No</span>');
  const shotRows = DATA.projectiles.map((p) => `
    <tr><td class="shotart">${p.sprite ? img(sprites, p.sprite, 3) : '<span class="drawn">drawn in code</span>'}</td>
      <td><b>${esc(p.name)}</b><br><span class="kind">${esc(p.kind)}</span></td><td>${esc(p.from)}</td><td>${esc(p.moves)}</td>
      <td>${yes(p.breakable)}</td><td>${yes(p.reflect)}</td></tr>`).join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Job Quest - Enemy Guide</title><style>
    @page { size: A4; margin: 14mm 12mm; }
    * { box-sizing: border-box; }
    body { font: 10.5pt/1.38 "Segoe UI", Arial, sans-serif; color: #241c30; margin: 0; }
    h1 { font-size: 26pt; margin: 0 0 2mm; letter-spacing: .5px; }
    h2 { font-size: 15pt; margin: 6mm 0 3mm; padding-bottom: 1.5mm; border-bottom: 2px solid #c8a060; break-after: avoid; }
    h3 { font-size: 12.5pt; margin: 0 0 1mm; }
    h4 { font-size: 9.5pt; text-transform: uppercase; letter-spacing: .6px; color: #7a5a2a; margin: 2mm 0 .5mm; }
    p { margin: 1mm 0; }
    ul { margin: .5mm 0 1mm 4.5mm; padding: 0; } li { margin: .3mm 0; }
    .intro { color: #4a4058; max-width: 170mm; }
    .rules { background: #f6efe0; border: 1px solid #e0cfa8; border-radius: 3mm; padding: 2.5mm 4mm; margin: 3mm 0; }
    .card { display: flex; gap: 4mm; border: 1px solid #ddd2ea; border-radius: 3mm; padding: 3mm; margin: 0 0 3mm; break-inside: avoid; background: #fbf9fd; }
    .card.boss { background: #fdf8f2; border-color: #ead8bc; }
    .art { flex: 0 0 52mm; display: flex; align-items: center; justify-content: center; background: #6d8fb0; border-radius: 2mm; padding: 2mm; }
    .boss .art { flex-basis: 60mm; }
    .frames { display: flex; flex-wrap: wrap; gap: 2mm; justify-content: center; align-items: flex-end; }
    .frame img { image-rendering: pixelated; display: block; }
    .body { flex: 1; min-width: 0; }
    .elite { font-weight: normal; font-size: 9pt; color: #8a6a2a; margin-left: 2mm; }
    .tag { font-style: italic; color: #6a5a7a; }
    .stats { display: flex; flex-wrap: wrap; gap: 1mm 4mm; font-size: 9.5pt; color: #3a3048; margin: 1mm 0; }
    .shots { margin-top: 1.5mm; font-size: 9.5pt; }
    .chip { display: inline-flex; align-items: center; gap: 1mm; background: #eee6f6; border-radius: 2mm; padding: .5mm 2mm; margin: .5mm 1mm .5mm 0; }
    .chip img { image-rendering: pixelated; }
    .later { font-size: 9.5pt; color: #4a4058; }
    .missing { color: #b03030; font-size: 8pt; }
    table { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
    th, td { border-bottom: 1px solid #e4dcef; padding: 1.5mm 2mm; text-align: left; vertical-align: middle; }
    th { background: #efe8f7; font-size: 9pt; }
    tr { break-inside: avoid; }
    td.shotart { background: #6d8fb0; text-align: center; width: 22mm; } td.shotart img { image-rendering: pixelated; }
    .kind { color: #7a6a8a; font-size: 8.5pt; font-family: Consolas, monospace; }
    .drawn { color: #fff; font-size: 8pt; }
    .yes { color: #1e7a3a; font-weight: 600; } .no { color: #9a3a3a; }
    .pagebreak { break-before: page; }
  </style></head><body>
    <h1>Job Quest — Enemy Guide</h1>
    <p class="intro">${esc(DATA.intro)}</p>
    <div class="rules">${list(DATA.rules.map(esc))}</div>
    <h2>Enemies</h2>
    ${DATA.enemies.map(enemyCard).join('')}
    <h2 class="pagebreak">Bosses</h2>
    ${DATA.bosses.map(bossCard).join('')}
    <h2 class="pagebreak">Enemy shots</h2>
    <p class="intro">${esc(DATA.shotsIntro)}</p>
    <table><thead><tr><th>Sprite</th><th>Shot</th><th>Fired by</th><th>How it moves</th><th>Rogue breaks / monk deflects</th><th>Knight's shield reflects</th></tr></thead><tbody>${shotRows}</tbody></table>
  </body></html>`;
}

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  try {
    const win = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false } });
    await win.loadFile(path.join(ROOT, 'renderer', 'game', 'dev.html'));
    // wait until the engine has built its sprites
    for (let i = 0; i < 50; i++) {
      const ready = await win.webContents.executeJavaScript('!!(window.JQGameDev && window.JQGameDev.Spr && window.JQGameDev.Spr.slime)');
      if (ready) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    const sprites = await win.webContents.executeJavaScript(`(${collectSprites.toString()})(6)`);
    const missing = [];
    for (const e of [...DATA.enemies, ...DATA.bosses]) for (const k of e.sprites) if (!sprites[k]) missing.push(k);
    for (const p of DATA.projectiles) if (p.sprite && !sprites[p.sprite]) missing.push(p.sprite);
    if (missing.length) console.warn('Missing sprite keys:', missing.join(', '));
    const html = buildHtml(sprites);
    const tmp = path.join(os.tmpdir(), 'jq-enemy-guide.html');
    fs.writeFileSync(tmp, html);
    const doc = new BrowserWindow({ show: false, width: 1000, height: 1400 });
    await doc.loadFile(tmp);
    const pdf = await doc.webContents.printToPDF({ pageSize: 'A4', printBackground: true, preferCSSPageSize: true });
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, pdf);
    console.log('Wrote', OUT, (pdf.length / 1024).toFixed(0) + ' KB');
    if (process.argv.includes('--html')) { const keep = OUT.replace(/\.pdf$/i, '.html'); fs.copyFileSync(tmp, keep); console.log('Kept', keep); }
    fs.rmSync(tmp, { force: true });
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  }
  app.quit();
});
