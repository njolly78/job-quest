#!/usr/bin/env node
/*
 * Builds the standalone campaign as a static web page in dist-web/ (STANDALONE-PLAN.md): the page, the shared
 * engine and core.js, in one folder any static host can serve. No dependencies.
 *
 *   node scripts/build-web.js        (or: npm run build-web)
 *   node scripts/build-web.js --zip  (or: npm run playtest-zip) also zips it for a play tester, as
 *                                    exports/Job-Quest-Climb-playtest.zip, one "Job Quest - Climb" folder inside
 *   node scripts/build-web.js --demo (or: npm run demo-zip) the same as exports/Job-Quest-Demo.zip, a "Job Quest - Demo"
 *                                    folder; the play-test zip is left alone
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
for (const f of ['maps.js', 'campaign-core.js', 'campaign.js', 'standalone.css', 'HOW-TO-PLAY.txt']) fs.copyFileSync(from('standalone', f), path.join(out, f));
fs.copyFileSync(from('core.js'), path.join(out, 'core.js'));
fs.copyFileSync(from('game', 'index.js'), path.join(out, 'game', 'index.js'));

const size = fs.readdirSync(out, { recursive: true })
  .map((f) => path.join(out, f)).filter((f) => fs.statSync(f).isFile())
  .reduce((a, f) => a + fs.statSync(f).size, 0);
console.log('Built dist-web/ (' + Math.round(size / 1024) + ' KB). Open dist-web/index.html, or serve the folder.');

const demo = process.argv.includes('--demo');
if (demo || process.argv.includes('--zip')) {
  // tar (built into Windows 10 and later, and macOS/Linux) writes a standard zip with "/" in its paths;
  // PowerShell 5.1's Compress-Archive writes "\", which some unzip tools get wrong
  const os = require('os');
  const { execFileSync } = require('child_process');
  const name = demo ? 'Job Quest - Demo' : 'Job Quest - Climb', zipName = demo ? 'Job-Quest-Demo.zip' : 'Job-Quest-Climb-playtest.zip';
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'jq-playtest-'));
  fs.cpSync(out, path.join(stage, name), { recursive: true });
  if (demo) {
    const how = path.join(stage, name, 'HOW-TO-PLAY.txt'), t = fs.readFileSync(how, 'utf8');
    if (!t.includes('(play-test build)')) throw new Error('HOW-TO-PLAY.txt: no "(play-test build)" to change to "(demo)"');
    fs.writeFileSync(how, t.replace('(play-test build)', '(demo)'));
  }
  fs.mkdirSync(path.join(root, 'exports'), { recursive: true });
  const zip = path.join(root, 'exports', zipName);
  fs.rmSync(zip, { force: true });
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  execFileSync(tar, ['-a', '-c', '-f', zip, '-C', stage, name]);
  fs.rmSync(stage, { recursive: true, force: true });
  console.log('Zipped exports/' + zipName + ' (' + Math.round(fs.statSync(zip).size / 1024) + ' KB): send this file.');
}
