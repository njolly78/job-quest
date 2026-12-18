#!/usr/bin/env node
/*
 * Browser preview of the renderer (dev only): serves renderer/ on http://127.0.0.1:5178
 * so dev-mock.js can stand in for the Electron bridge. Not part of the packaged app.
 *
 *   node scripts/preview.js [port]
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'renderer');
const testSaves = path.join(__dirname, '..', 'test-saves');
const port = Number(process.argv[2]) || 5178;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
};

http.createServer((req, res) => {
  let rel;
  try {
    rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (rel.endsWith('/')) rel += 'index.html';
  // Dev only: /__test-saves/<name>.json serves files made by scripts/make-test-save.js.
  const fromTestSaves = rel.startsWith('/__test-saves/');
  const base = fromTestSaves ? testSaves : root;
  const file = fromTestSaves ? path.join(testSaves, path.basename(rel)) : path.join(root, path.normalize(rel));
  if (!file.startsWith(base + path.sep)) {
    res.writeHead(403).end();
    return;
  }
  fs.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  });
}).listen(port, '127.0.0.1', () => console.log(`Job Quest preview: http://127.0.0.1:${port}/`));
