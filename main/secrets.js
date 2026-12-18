'use strict';
// The player's Anthropic API key, encrypted at rest with Electron safeStorage (Windows DPAPI).
// The key never goes into a save file, a log line, or the renderer.

const fs = require('fs');
const path = require('path');
const { safeStorage } = require('electron');
const { writeAtomic } = require('./saves');

const KEY_RE = /^sk-ant-[A-Za-z0-9_-]{10,250}$/;

function createSecrets(baseDir) {
  const file = path.join(baseDir, 'secrets.bin');

  function validateKey(raw) {
    const key = typeof raw === 'string' ? raw.trim() : '';
    if (!key) return { ok: false, error: 'Paste your API key first.' };
    if (!key.startsWith('sk-ant-')) return { ok: false, error: 'Anthropic API keys start with "sk-ant-". Check that you copied the whole key.' };
    if (key.startsWith('sk-ant-admin')) return { ok: false, error: 'That is an Admin key. Create a regular API key in the Console instead.' };
    if (!KEY_RE.test(key)) return { ok: false, error: 'That key has unexpected characters or length. Copy it again from the Console.' };
    return { ok: true, key };
  }

  function hasKey() {
    try {
      return fs.existsSync(file) && fs.statSync(file).size > 0;
    } catch {
      return false;
    }
  }

  function setKey(raw) {
    const v = validateKey(raw);
    if (!v.ok) return v;
    if (!safeStorage.isEncryptionAvailable()) {
      return { ok: false, error: 'Windows could not provide secure storage for the key, so it was not saved.' };
    }
    fs.mkdirSync(baseDir, { recursive: true });
    const enc = safeStorage.encryptString(v.key);
    writeAtomic(file, enc);
    return { ok: true };
  }

  /** Returns the decrypted key or null. Only ever used inside the main process. */
  function getKey() {
    if (!hasKey()) return null;
    try {
      const key = safeStorage.decryptString(fs.readFileSync(file));
      return validateKey(key).ok ? key : null;
    } catch {
      return null;
    }
  }

  function clearKey() {
    try {
      if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch (e) {
      return { ok: false, error: 'Could not remove the stored key.' };
    }
    return { ok: true };
  }

  return { hasKey, setKey, getKey, clearKey, validateKey };
}

module.exports = { createSecrets };
