'use strict';
// Job Quest: Electron main process.
// Security: contextIsolation + sandbox, no nodeIntegration, navigation blocked, only https links
// open (in the system browser), permissions denied, every IPC call checks its sender and arguments.

const path = require('path');
const fs = require('fs');
const { fileURLToPath } = require('url');
const {
  app, BrowserWindow, ipcMain, dialog, shell, clipboard, nativeTheme, Menu, session,
} = require('electron');

const { createSaves, SLOTS } = require('./saves');
const { createSecrets } = require('./secrets');
const claude = require('./claude');
const files = require('./files');

// ---------------------------------------------------------------- app identity + paths
app.setName('Job Quest');
app.setPath('userData', path.join(app.getPath('appData'), 'Job Quest'));
if (process.platform === 'win32') app.setAppUserModelId('com.jobquest.game');

const USER_DIR = app.getPath('userData');
const saves = createSaves(USER_DIR);
const secrets = createSecrets(USER_DIR);
const INDEX_FILE = path.join(__dirname, '..', 'renderer', 'index.html');
const DEV = !app.isPackaged;

let mainWindow = null;

if (!app.requestSingleInstanceLock()) {
  // Another copy is already running; it will focus itself (second-instance below).
  app.quit();
}

// ---------------------------------------------------------------- validation helpers
class ArgError extends Error {
  constructor(message) {
    super(message);
    this.code = 'invalid';
  }
}

function isTrustedSender(event) {
  try {
    const frame = event.senderFrame;
    if (!frame || !frame.url || !frame.url.startsWith('file:')) return false;
    const u = new URL(frame.url);
    u.hash = '';
    u.search = '';
    const p = path.normalize(fileURLToPath(u.href));
    return p.toLowerCase() === path.normalize(INDEX_FILE).toLowerCase();
  } catch {
    return false;
  }
}

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}
function argSlot(v) {
  if (!Number.isInteger(v) || !SLOTS.includes(v)) throw new ArgError('Unknown save slot.');
  return v;
}
function argString(v, max, { required = false, name = 'text' } = {}) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string' && typeof v !== 'number') throw new ArgError(`Invalid ${name}.`);
  const s = String(v);
  if (s.length > max) throw new ArgError(`The ${name} is too long.`);
  if (required && !s.trim()) throw new ArgError(`The ${name} is empty.`);
  return s;
}
function argModel(v) {
  return claude.MODELS.includes(v) ? v : claude.DEFAULT_MODEL;
}
function argSearch(s) {
  if (!isPlainObject(s)) throw new ArgError('Missing search settings.');
  return {
    roles: argString(s.roles, 400, { name: 'roles' }),
    level: ['entry', 'mid', 'senior', 'any'].includes(s.level) ? s.level : 'any',
    location: argString(s.location, 200, { name: 'location' }),
    workStyle: ['remote', 'hybrid', 'onsite', 'any'].includes(s.workStyle) ? s.workStyle : 'any',
    skills: argString(s.skills, 800, { name: 'skills' }),
    minSalary: Number.isFinite(Number(s.minSalary)) ? Math.max(0, Math.round(Number(s.minSalary))) : 0,
    avoid: argString(s.avoid, 400, { name: 'avoid list' }),
  };
}
function argUrls(list) {
  if (list === undefined || list === null) return [];
  if (!Array.isArray(list) || list.length > 2000) throw new ArgError('Invalid list of known postings.');
  return list.filter((u) => typeof u === 'string' && u.length <= 2000);
}
function argPosting(p) {
  if (!isPlainObject(p)) throw new ArgError('Pick a quest first.');
  return {
    title: argString(p.title, 300, { name: 'job title' }),
    company: argString(p.company, 200, { name: 'company' }),
    location: argString(p.location, 200, { name: 'location' }),
    summary: argString(p.summary, 4000, { name: 'summary' }),
    url: argString(p.url, 2000, { name: 'link' }),
    description: argString(p.description, 30000, { name: 'job description' }),
  };
}
function argResume(t) {
  const s = argString(t, 60000, { required: true, name: 'resume text' });
  if (s.trim().length < 40) throw new ArgError('Load your resume in the Resume Forge first.');
  return s;
}
function httpsUrl(v) {
  if (typeof v !== 'string' || v.length > 4000) return null;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- IPC
function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!isTrustedSender(event)) return { ok: false, error: { code: 'forbidden', message: 'Not allowed.' } };
    try {
      const result = await fn(event, ...args);
      return { ok: true, ...(result || {}) };
    } catch (err) {
      if (!(err instanceof ArgError)) console.error(`[ipc] ${channel}:`, err && err.message);
      return { ok: false, error: { code: err.code || 'error', message: (err && err.message) || 'Something went wrong.' } };
    }
  });
}

// saves
handle('saves:list', () => ({ slots: saves.listSlots() }));
handle('saves:load', (_e, slot) => saves.load(argSlot(slot)));
handle('saves:save', (_e, slot, data) => {
  argSlot(slot);
  if (!isPlainObject(data)) throw new ArgError('Nothing to save.');
  const r = saves.save(slot, data);
  return { savedAt: r.savedAt, backup: r.backup };
});
handle('saves:backups', (_e, slot) => ({ backups: saves.listBackups(argSlot(slot)) }));
handle('saves:restore', (_e, slot, name) => {
  const r = saves.restoreBackup(argSlot(slot), argString(name, 80, { required: true, name: 'backup name' }));
  return { data: r.data, savedAt: r.savedAt };
});
handle('saves:export', async (e, slot) => {
  argSlot(slot);
  const text = saves.exportText(slot);
  let hero = 'hero';
  try { hero = JSON.parse(text).hero.name || hero; } catch { /* ignore */ }
  const stamp = new Date().toISOString().slice(0, 10);
  const suggested = `Job Quest - ${String(hero).replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').trim().slice(0, 40)} - slot ${slot} - ${stamp}.json`;
  const win = BrowserWindow.fromWebContents(e.sender);
  const res = await dialog.showSaveDialog(win, {
    title: 'Export save',
    defaultPath: path.join(app.getPath('documents'), suggested),
    filters: [{ name: 'Job Quest save', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePath) return { cancelled: true };
  fs.writeFileSync(res.filePath, text, 'utf8');
  return { filePath: res.filePath, fileName: path.basename(res.filePath) };
});
handle('saves:import', async (e, slot) => {
  argSlot(slot);
  const win = BrowserWindow.fromWebContents(e.sender);
  const res = await dialog.showOpenDialog(win, {
    title: 'Import a save',
    defaultPath: app.getPath('documents'),
    properties: ['openFile'],
    filters: [{ name: 'Job Quest save', extensions: ['json'] }],
  });
  if (res.canceled || !res.filePaths || !res.filePaths[0]) return { cancelled: true };
  const file = res.filePaths[0];
  if (fs.statSync(file).size > 25 * 1024 * 1024) throw new Error('That file is too large to be a save.');
  const r = saves.importText(slot, fs.readFileSync(file, 'utf8'));
  return { data: r.data, savedAt: r.savedAt, fileName: path.basename(file) };
});
handle('saves:openFolder', async () => {
  fs.mkdirSync(saves.savesDir, { recursive: true });
  const err = await shell.openPath(saves.savesDir);
  if (err) throw new Error(err);
  return {};
});

// API key
handle('key:has', () => ({ hasKey: secrets.hasKey() }));
handle('key:set', (_e, key) => {
  const r = secrets.setKey(typeof key === 'string' ? key.slice(0, 400) : '');
  if (!r.ok) throw new ArgError(r.error);
  return { hasKey: true };
});
handle('key:clear', () => {
  const r = secrets.clearKey();
  if (!r.ok) throw new Error(r.error);
  return { hasKey: false };
});
handle('key:test', async () => {
  const key = secrets.getKey();
  if (!key) return { ok: false, error: { code: 'no_key', message: 'No API key is saved yet.' } };
  try {
    const r = await claude.testKey(key);
    const hasModels = claude.MODELS.filter((m) => r.models.includes(m));
    return { models: hasModels };
  } catch (err) {
    claude.logError('testKey', err);
    return { ok: false, error: claude.friendlyError(err) };
  }
});

// Claude operations (one controller per operation so Cancel can stop them)
const running = new Map();
async function runClaude(event, op, model, fn) {
  const key = secrets.getKey();
  if (!key) return { ok: false, error: { code: 'no_key', message: 'Add your Anthropic API key in Settings first.' } };
  if (running.has(op)) return { ok: false, error: { code: 'busy', message: 'That is already running.' } };
  const controller = new AbortController();
  running.set(op, controller);
  const progress = (text) => {
    if (!event.sender.isDestroyed()) event.sender.send('claude:progress', { op, text: String(text).slice(0, 300) });
  };
  try {
    return await fn({ apiKey: key, signal: controller.signal, progress });
  } catch (err) {
    claude.logError(op, err);
    return { ok: false, error: claude.friendlyError(err, model) };
  } finally {
    running.delete(op);
  }
}

handle('claude:scout', (e, args) => {
  if (!isPlainObject(args)) throw new ArgError('Missing search settings.');
  const search = argSearch(args.search);
  const knownUrls = argUrls(args.knownUrls);
  const model = argModel(args.model);
  return runClaude(e, 'scout', model, (ctx) => claude.scoutJobs({ ...ctx, search, knownUrls, model }));
});
handle('claude:tailor', (e, args) => {
  if (!isPlainObject(args)) throw new ArgError('Missing details.');
  const resumeText = argResume(args.resumeText);
  const posting = argPosting(args.posting);
  const model = argModel(args.model);
  return runClaude(e, 'tailor', model, (ctx) => claude.tailorResume({ ...ctx, resumeText, posting, model }));
});
handle('claude:cover', (e, args) => {
  if (!isPlainObject(args)) throw new ArgError('Missing details.');
  const resumeText = argResume(args.resumeText);
  const posting = argPosting(args.posting);
  const heroName = argString(args.heroName, 80, { name: 'name' });
  const model = argModel(args.model);
  return runClaude(e, 'cover', model, (ctx) => claude.coverLetter({ ...ctx, resumeText, posting, heroName, model }));
});
handle('claude:cancel', () => {
  for (const c of running.values()) c.abort();
  return { cancelled: running.size };
});

// files
handle('files:pickResume', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  const res = await dialog.showOpenDialog(win, {
    title: 'Load your resume',
    defaultPath: app.getPath('documents'),
    properties: ['openFile'],
    filters: [{ name: 'Resume', extensions: ['docx', 'pdf'] }, { name: 'Plain text', extensions: ['txt', 'md'] }],
  });
  if (res.canceled || !res.filePaths || !res.filePaths[0]) return { cancelled: true };
  const file = res.filePaths[0];
  const text = await files.extractResumeText(file);
  return { fileName: path.basename(file), text };
});
handle('files:saveDocx', async (e, args) => {
  if (!isPlainObject(args) || !isPlainObject(args.doc)) throw new ArgError('Nothing to save.');
  const fileName = files.safeFileName(argString(args.suggestedName, 200, { name: 'file name' }), args.doc.kind === 'cover' ? 'Cover letter' : 'Resume');
  const buf = await files.buildDocx(args.doc);
  const win = BrowserWindow.fromWebContents(e.sender);
  const res = await dialog.showSaveDialog(win, {
    title: args.doc.kind === 'cover' ? 'Save cover letter' : 'Save tailored resume',
    defaultPath: path.join(app.getPath('documents'), fileName),
    filters: [{ name: 'Word document', extensions: ['docx'] }],
  });
  if (res.canceled || !res.filePath) return { cancelled: true };
  fs.writeFileSync(res.filePath, buf);
  return { filePath: res.filePath, fileName: path.basename(res.filePath) };
});
handle('shell:openExternal', async (_e, url) => {
  const safe = httpsUrl(url);
  if (!safe) throw new ArgError('Only https links can be opened.');
  await shell.openExternal(safe);
  return {};
});
handle('clipboard:write', (_e, text) => {
  clipboard.writeText(argString(text, 20000, { required: true, name: 'text' }));
  return {};
});
handle('app:info', () => ({
  version: app.getVersion(), savesDir: saves.savesDir, packaged: app.isPackaged, platform: process.platform,
}));

// ---------------------------------------------------------------- window
function createWindow() {
  const devIcon = path.join(__dirname, '..', 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    show: false,
    title: 'Job Quest',
    backgroundColor: '#0d1017',
    autoHideMenuBar: true,
    ...(DEV && fs.existsSync(devIcon) ? { icon: devIcon } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      webviewTag: false,
      spellcheck: true,
      devTools: DEV,
    },
  });

  mainWindow.loadFile(INDEX_FILE);
  mainWindow.once('ready-to-show', () => mainWindow.show());

  // Dev only: echo page warnings and errors to the terminal running `npm start`.
  if (DEV) {
    mainWindow.webContents.on('console-message', (event) => {
      if (event.level !== 'warning' && event.level !== 'error') return;
      console.log(`[renderer ${event.level}] ${event.message} (${path.basename(String(event.sourceId || ''))}:${event.lineNumber})`);
    });
  }

  // Let the page flush its autosave before the window closes.
  let allowClose = false;
  let closeTimer = null;
  const finishClose = () => {
    if (allowClose) return;
    allowClose = true;
    clearTimeout(closeTimer);
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close();
  };
  ipcMain.removeAllListeners('app:close-ready');
  ipcMain.on('app:close-ready', (event) => {
    if (isTrustedSender(event)) finishClose();
  });
  mainWindow.on('close', (e) => {
    if (allowClose) return;
    e.preventDefault();
    mainWindow.webContents.send('app:before-close');
    clearTimeout(closeTimer);
    closeTimer = setTimeout(finishClose, 3000);
  });
  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    console.error('[main] renderer gone:', details.reason);
    allowClose = true;
  });
  mainWindow.on('closed', () => { mainWindow = null; });

  // Keyboard extras: F11 fullscreen for everyone; DevTools + reload only in development.
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') {
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      event.preventDefault();
    } else if (DEV && (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i'))) {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    } else if (DEV && input.control && !input.shift && input.key.toLowerCase() === 'r') {
      mainWindow.webContents.reload();
      event.preventDefault();
    }
  });

  // Right-click menu for text fields (handy for pasting the API key).
  mainWindow.webContents.on('context-menu', (_e, params) => {
    const template = [];
    if (params.isEditable) {
      template.push({ role: 'cut', enabled: params.editFlags.canCut }, { role: 'copy', enabled: params.editFlags.canCopy },
        { role: 'paste', enabled: params.editFlags.canPaste }, { type: 'separator' }, { role: 'selectAll' });
    } else if (params.selectionText && params.selectionText.trim()) {
      template.push({ role: 'copy' });
    }
    if (template.length) Menu.buildFromTemplate(template).popup({ window: mainWindow });
  });
}

// Lock down every web contents: no navigation, no new windows, no webviews.
app.on('web-contents-created', (_e, contents) => {
  contents.on('will-navigate', (event, url) => {
    event.preventDefault();
    const safe = httpsUrl(url);
    if (safe) shell.openExternal(safe);
  });
  contents.on('will-redirect', (event) => event.preventDefault());
  contents.on('will-attach-webview', (event) => event.preventDefault());
  contents.setWindowOpenHandler(({ url }) => {
    const safe = httpsUrl(url);
    if (safe) shell.openExternal(safe);
    return { action: 'deny' };
  });
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  nativeTheme.themeSource = 'dark'; // dark title bar on Windows 10/11
  Menu.setApplicationMenu(null);
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, permission, callback) => callback(permission === 'fullscreen'));
  ses.setPermissionCheckHandler((_wc, permission) => permission === 'fullscreen');
  createWindow();
});

app.on('window-all-closed', () => app.quit());

process.on('unhandledRejection', (err) => console.error('[main] unhandled rejection:', err && err.message));
