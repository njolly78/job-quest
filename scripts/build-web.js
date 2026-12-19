#!/usr/bin/env node
/*
 * Builds the standalone campaign as a static web page in dist-web/ (STANDALONE-PLAN.md): the page, the shared
 * engine and core.js, in one folder any static host can serve. No dependencies.
 *
 *   node scripts/build-web.js        (or: npm run build-web)
 *
 * Rebuild the engine first (node renderer/game/build.js) if you changed renderer/game/src.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'dist-web');
const from = (...p) => path.join(root, 'renderer', ...p);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'game'), { recursive: true });

// the page loads ../core.js and ../game/index.js in the repo; in dist-web they sit next to it
const html = fs.readFileSync(from('standalone', 'index.html'), 'utf8')
  .replace('src="../core.js"', 'src="core.js"')
  .replace('src="../game/index.js"', 'src="game/index.js"');
if (html.includes('src="../')) throw new Error('index.html loads a file build-web.js does not copy');
fs.writeFileSync(path.join(out, 'index.html'), html);
for (const f of ['campaign-core.js', 'campaign.js', 'standalone.css']) fs.copyFileSync(from('standalone', f), path.join(out, f));
fs.copyFileSync(from('core.js'), path.join(out, 'core.js'));
fs.copyFileSync(from('game', 'index.js'), path.join(out, 'game', 'index.js'));

const size = fs.readdirSync(out, { recursive: true })
  .map((f) => path.join(out, f)).filter((f) => fs.statSync(f).isFile())
  .reduce((a, f) => a + fs.statSync(f).size, 0);
console.log('Built dist-web/ (' + Math.round(size / 1024) + ' KB). Open dist-web/index.html, or serve the folder.');
