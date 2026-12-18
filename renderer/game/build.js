#!/usr/bin/env node
/*
 * Concatenates renderer/game/src/*.js (in filename order) into
 * renderer/game/index.js, wrapped in a single IIFE. No dependencies.
 *
 *   node renderer/game/build.js
 *
 * index.js is committed; the app only ever includes index.js.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');
const outFile = path.join(__dirname, 'index.js');
const parts = fs.readdirSync(srcDir).filter((f) => f.endsWith('.js')).sort();

let out = '';
out += '/*!\n * Job Quest game engine (window.JQGame)\n';
out += ' * GENERATED FILE - edit renderer/game/src/*.js and run `node renderer/game/build.js`.\n';
out += ' * Parts: ' + parts.join(', ') + '\n */\n';
out += '(function () {\n\'use strict\';\n\n';
for (const f of parts) {
  const code = fs.readFileSync(path.join(srcDir, f), 'utf8').replace(/\r\n/g, '\n');
  out += '// ---------------------------------------------------------------- ' + f + '\n';
  out += code.trimEnd() + '\n\n';
}
out += '})();\n';
// Keep the bundle pure ASCII so it works regardless of the page's charset.
out = out.replace(/[^\x00-\x7f]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
fs.writeFileSync(outFile, out);
console.log('Built ' + path.relative(process.cwd(), outFile) + ' from ' + parts.length + ' parts (' + Math.round(out.length / 1024) + ' KB)');
