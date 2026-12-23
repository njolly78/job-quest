'use strict';
// Every script in the app must at least parse. core.js once shipped with an unescaped apostrophe in a class's text
// (2026-12-22 to 23): the engine's dev page doesn't load it, so the app and the campaign were broken and no check said so.
// Usage: node scripts/test-syntax.js

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const found = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.js')) found.push(p);
  }
};
for (const d of ['main', 'renderer', 'scripts']) walk(path.join(root, d));

let bad = 0;
for (const f of found) {
  const src = fs.readFileSync(f, 'utf8').replace(/^#!.*/, '');
  try {
    // as a function body, so a Node script's top-level return or require is fine; nothing runs
    new vm.Script(`(function (exports, require, module, __filename, __dirname) {${src}\n})`, { filename: path.relative(root, f) });
  } catch (e) {
    bad++;
    console.error(`  BROKEN  ${path.relative(root, f)}\n${String(e.stack).split('\n').slice(0, 3).map((l) => l.slice(0, 160)).join('\n')}`);
  }
}
if (bad) { console.error(`\n${bad} of ${found.length} scripts don't parse.`); process.exit(1); }
console.log(`${found.length} scripts parse.`);
