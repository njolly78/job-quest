/* Job Quest UI helpers: safe DOM building (text only, never raw HTML from data),
 * icons, toasts, confirm dialog, formatting. */
(function () {
  'use strict';

  const UI = {};
  const SVG_NS = 'http://www.w3.org/2000/svg';

  UI.$ = (sel, root) => (root || document).querySelector(sel);
  UI.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /**
   * h('div.card#id', { attrs }, ...children)
   * Strings become text nodes (so data is never parsed as HTML).
   * attrs: class, text, on:{event:fn}, data:{k:v}, style:{...}, plus any attribute/property.
   */
  UI.h = function h(spec, attrs, ...children) {
    const m = /^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i.exec(spec) || [];
    const el = document.createElement(m[1] || 'div');
    (m[2] || '').replace(/([.#])([\w-]+)/g, (_, t, v) => {
      if (t === '.') el.classList.add(v); else el.id = v;
      return '';
    });
    if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
      children.unshift(attrs);
      attrs = null;
    }
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null) continue;
        if (v === false) {
          // false turns a boolean property off (spellcheck, checked, open...); otherwise it is skipped.
          if (k in el && typeof el[k] === 'boolean') el[k] = false;
          continue;
        }
        if (k === 'class') String(v).split(/\s+/).filter(Boolean).forEach((c) => el.classList.add(c));
        else if (k === 'text') el.textContent = String(v);
        else if (k === 'on') Object.entries(v).forEach(([ev, fn]) => el.addEventListener(ev, fn));
        else if (k === 'data') Object.entries(v).forEach(([dk, dv]) => { el.dataset[dk] = String(dv); });
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k in el && !k.includes('-') && k !== 'list' && k !== 'form') {
          try { el[k] = v; } catch { el.setAttribute(k, v === true ? '' : String(v)); }
        } else el.setAttribute(k, v === true ? '' : String(v));
      }
    }
    UI.append(el, children);
    return el;
  };

  UI.append = function (el, children) {
    for (const c of children.flat(Infinity)) {
      if (c === null || c === undefined || c === false || c === '') continue;
      el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  };

  UI.clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  UI.replace = (el, ...children) => UI.append(UI.clear(el), children);

  /** <svg><use href="#i-name"/></svg> from the sprite in index.html. */
  UI.icon = function (name, cls, color) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', `icon ${cls || ''}`.trim());
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (color) svg.style.color = color;
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', `#i-${name}`);
    svg.appendChild(use);
    return svg;
  };

  // ------------------------------------------------------------------ formatting
  UI.fmtDate = (t) => (t ? new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' }) : '');
  UI.fmtDateTime = (t) => (t ? new Date(t).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
  UI.ago = function (t) {
    if (!t) return 'never';
    const s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 5) return 'just now';
    if (s < 60) return `${s}s ago`;
    const m = Math.round(s / 60);
    if (m < 60) return `${m}m ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.round(h / 24);
    return d === 1 ? 'yesterday' : `${d} days ago`;
  };
  UI.money = (n) => `$${Math.round(Number(n) || 0).toLocaleString('en-US')}`;
  UI.plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  UI.httpsUrl = function (u) {
    try {
      const url = new URL(String(u || '').trim());
      return url.protocol === 'https:' ? url.toString() : '';
    } catch {
      return '';
    }
  };

  // ------------------------------------------------------------------ toasts
  let toastRoot = null;
  UI.toast = function (text, opts) {
    const o = opts || {};
    toastRoot = toastRoot || document.getElementById('toasts');
    if (!toastRoot) return;
    const close = () => {
      el.classList.remove('on');
      setTimeout(() => el.remove(), 250);
    };
    const el = UI.h(`div.toast${o.kind ? `.toast-${o.kind}` : ''}`, { role: o.kind === 'error' ? 'alert' : 'status' },
      UI.h('span.toast-text', String(text)),
      o.action ? UI.h('button.btn.btn-small.toast-action', { type: 'button', on: { click: () => { close(); o.action.fn(); } } }, o.action.label) : null,
      UI.h('button.toast-close', { type: 'button', 'aria-label': 'Dismiss', on: { click: close } }, '\u00d7'));
    toastRoot.appendChild(el);
    while (toastRoot.children.length > 4) toastRoot.firstChild.remove();
    requestAnimationFrame(() => el.classList.add('on'));
    setTimeout(close, o.timeout || (o.action ? 9000 : o.kind === 'error' ? 7000 : 3800));
    return close;
  };

  // ------------------------------------------------------------------ dialogs
  function openDialog(dlg) {
    try {
      if (!dlg.open) dlg.showModal();
    } catch {
      dlg.setAttribute('open', '');
    }
  }
  UI.openDialog = openDialog;

  /** confirm({ title, body, ok, cancel, danger }) -> Promise<boolean> */
  UI.confirm = function (o) {
    return new Promise((resolve) => {
      const dlg = document.getElementById('confirmDialog');
      UI.replace(UI.$('.dlg-title', dlg), o.title || 'Are you sure?');
      UI.replace(UI.$('.dlg-body', dlg), o.body || '');
      const ok = UI.$('.dlg-ok', dlg);
      const cancel = UI.$('.dlg-cancel', dlg);
      ok.textContent = o.ok || 'OK';
      cancel.textContent = o.cancel || 'Cancel';
      ok.classList.toggle('btn-danger', !!o.danger);
      ok.classList.toggle('btn-primary', !o.danger);
      const done = (v) => {
        ok.removeEventListener('click', onOk);
        cancel.removeEventListener('click', onCancel);
        dlg.removeEventListener('close', onClose);
        if (dlg.open) dlg.close();
        resolve(v);
      };
      const onOk = () => done(true);
      const onCancel = () => done(false);
      const onClose = () => done(false);
      ok.addEventListener('click', onOk);
      cancel.addEventListener('click', onCancel);
      dlg.addEventListener('close', onClose);
      openDialog(dlg);
      (o.danger ? cancel : ok).focus();
    });
  };

  /** A button that needs a second click to act ("Remove" -> "Click again to remove"). */
  UI.twoStep = function (label, armedLabel, fn, cls) {
    const b = UI.h(`button.btn${cls ? `.${cls}` : '.btn-ghost'}`, { type: 'button' }, label);
    let timer = null;
    b.addEventListener('click', () => {
      if (b.dataset.armed) {
        clearTimeout(timer);
        fn();
        return;
      }
      b.dataset.armed = '1';
      b.textContent = armedLabel;
      b.classList.add('armed');
      timer = setTimeout(() => {
        delete b.dataset.armed;
        b.textContent = label;
        b.classList.remove('armed');
      }, 4000);
    });
    return b;
  };

  /** Labelled form field. */
  UI.field = function (label, control, hint) {
    const id = control.id || `f-${Math.random().toString(36).slice(2, 9)}`;
    control.id = id;
    return UI.h('div.field',
      UI.h('label', { htmlFor: id }, label),
      control,
      hint ? UI.h('div.hint', hint) : null);
  };

  UI.select = function (options, value, attrs) {
    const s = UI.h('select', attrs || {});
    for (const [v, label] of options) s.appendChild(UI.h('option', { value: v, selected: v === value }, label));
    s.value = value;
    return s;
  };

  /** True for text fields, selects and contenteditable elements. */
  UI.isEditable = function (el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag !== 'INPUT') return false;
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image'].includes((el.type || '').toLowerCase());
  };

  // Typing guard: registered before the engine loads, on window in the capture phase, so key
  // events typed into a text field never reach any game key listener (window or document,
  // capture or bubble). Typing itself is unaffected (it is the browser's default action).
  // Shortcuts with Ctrl/Meta/Alt still pass so Ctrl+S, copy and paste keep working.
  for (const type of ['keydown', 'keyup', 'keypress']) {
    window.addEventListener(type, (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (UI.isEditable(e.target)) e.stopImmediatePropagation();
    }, true);
  }

  window.JQUI = UI;
})();
