'use strict';
// Sandboxed preload: exposes a small, explicit API as window.jq.
// No Node APIs reach the page; every call goes through a validated IPC handler in main.js.

const { contextBridge, ipcRenderer } = require('electron');

const invoke = (channel, ...args) => ipcRenderer.invoke(channel, ...args);

function subscribe(channel, cb) {
  if (typeof cb !== 'function') return () => {};
  const handler = (_event, payload) => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld('jq', {
  // saves
  listSlots: () => invoke('saves:list'),
  load: (slot) => invoke('saves:load', slot),
  save: (slot, data) => invoke('saves:save', slot, data),
  listBackups: (slot) => invoke('saves:backups', slot),
  restoreBackup: (slot, name) => invoke('saves:restore', slot, name),
  exportSave: (slot) => invoke('saves:export', slot),
  importSave: (slot) => invoke('saves:import', slot),
  openSavesFolder: () => invoke('saves:openFolder'),

  // API key (the key itself never comes back to the page)
  hasApiKey: () => invoke('key:has'),
  setApiKey: (key) => invoke('key:set', key),
  clearApiKey: () => invoke('key:clear'),
  testApiKey: () => invoke('key:test'),

  // Claude
  scoutJobs: (args) => invoke('claude:scout', args),
  tailorResume: (args) => invoke('claude:tailor', args),
  coverLetter: (args) => invoke('claude:cover', args),
  cancelClaude: () => invoke('claude:cancel'),
  onClaudeProgress: (cb) => subscribe('claude:progress', cb),

  // files, links, clipboard
  pickResume: () => invoke('files:pickResume'),
  saveDocx: (args) => invoke('files:saveDocx', args),
  openExternal: (url) => invoke('shell:openExternal', url),
  copyText: (text) => invoke('clipboard:write', text),

  // app
  getAppInfo: () => invoke('app:info'),
  onBeforeClose: (cb) => subscribe('app:before-close', cb),
  closeReady: () => ipcRenderer.send('app:close-ready'),
});
