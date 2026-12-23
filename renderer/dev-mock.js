/* Job Quest browser preview: a stand-in for the Electron bridge (window.jq).
 * Only active when the page is opened in a plain browser (no preload). Inside the app,
 * window.jq already exists and this file does nothing.
 * Saves go to localStorage; Claude calls return canned results after a short delay.
 * The API key is never stored here: only a "key is set" flag.
 * Test hook: set window.jqMockFail = 'auth' | 'credit' | 'rate_limit' | 'network' to make the next Claude call fail.
 * Open the preview as /?dev to also turn on the engine's test hooks (window.JQGameDev). */
(function () {
  'use strict';
  if (window.jq) return;
  if (/[?&]dev\b/.test(location.search)) window.JQ_DEV = true;

  const SLOTS = [1, 2, 3];
  const MAX_BACKUPS = 5;
  const BACKUP_EVERY_MS = 10 * 60 * 1000;
  const LS = window.localStorage;
  const slotKey = (n) => `jqmock:slot${n}`;
  const backupKey = (n) => `jqmock:backups${n}`;
  const lastBackup = {}; // slot -> ms (this session)
  const progressListeners = new Set();
  let running = null; // { op, cancel }

  const ok = (o) => Object.assign({ ok: true }, o || {});
  const fail = (code, message) => ({ ok: false, error: { code, message } });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function levelFromXp(xp) {
    let l = 1, need = 100, base = 0;
    while (xp >= base + need) { base += need; l++; need = 100 * l; }
    return l;
  }

  function readJson(key, fallback) {
    try {
      const t = LS.getItem(key);
      return t ? JSON.parse(t) : fallback;
    } catch {
      return fallback;
    }
  }

  function validate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return 'That is not a Job Quest save.';
    if (data.version !== 1) return data.version > 1 ? 'This save is from a newer version of Job Quest.' : 'That is not a Job Quest save.';
    if (!data.hero || typeof data.hero.name !== 'string') return 'The save has no hero.';
    for (const k of ['board', 'quests', 'deeds', 'zones', 'bounties', 'claims']) {
      if (data[k] !== undefined && !Array.isArray(data[k])) return `The save's ${k} list is damaged.`;
      if (data[k] === undefined) data[k] = [];
    }
    data.settings = Object.assign({ model: 'claude-sonnet-5-5', muted: false, musicVolume: 0.5, sfxVolume: 0.7, tv: 40, shake: 100, flash: 'full', tips: true }, data.settings || {});
    if (!data.stash || typeof data.stash !== 'object') data.stash = { coins: 0, scrap: 0, smith: 0, hotbar: [null, null, null, null] };
    return '';
  }

  function backup(slot, text, force) {
    const now = Date.now();
    if (!force && lastBackup[slot] && now - lastBackup[slot] < BACKUP_EVERY_MS) return null;
    if (!text) return null;
    try { JSON.parse(text); } catch { return null; }
    const list = readJson(backupKey(slot), []);
    const name = `slot${slot}-${String(now).padStart(13, '0')}.json`;
    list.unshift({ name, at: now, text });
    LS.setItem(backupKey(slot), JSON.stringify(list.slice(0, MAX_BACKUPS)));
    lastBackup[slot] = now;
    return name;
  }

  function summary(slot) {
    const text = LS.getItem(slotKey(slot));
    if (!text) return { slot, exists: false };
    try {
      const d = JSON.parse(text);
      const xp = (d.deeds || []).reduce((a, x) => a + (Number(x.xp) || 0), 0);
      return {
        slot, exists: true, heroName: d.hero.name, cls: d.hero.cls, xp, level: levelFromXp(xp),
        quests: (d.quests || []).length, zones: (d.zones || []).length, updatedAt: d.updatedAt,
      };
    } catch {
      return { slot, exists: true, corrupt: true, error: 'This save file is damaged.' };
    }
  }

  function emitProgress(op, text) {
    for (const cb of progressListeners) {
      try { cb({ op, text }); } catch (err) { console.error(err); }
    }
  }

  /** Run a fake Claude operation with progress steps; Cancel rejects it. */
  async function fakeRun(op, steps, result) {
    if (!LS.getItem('jqmock:key')) return fail('no_key', 'Add your Anthropic API key in Settings first.');
    if (running) return fail('busy', 'That is already running.');
    let cancelled = false;
    running = { op, cancel: () => { cancelled = true; } };
    try {
      for (const [ms, text] of steps) {
        emitProgress(op, text);
        await wait(ms);
        if (cancelled) return fail('cancelled', 'Cancelled.');
      }
      const forced = window.jqMockFail;
      if (forced) {
        window.jqMockFail = '';
        const msgs = {
          auth: 'Your API key was not accepted. It may have been revoked or mistyped. Paste a fresh key in Settings.',
          credit: 'Your Anthropic account is out of credit. Add credits under Billing at console.anthropic.com, then try again.',
          rate_limit: 'Claude is getting too many requests from this key right now. Wait a minute and try again.',
          network: "Couldn't reach Anthropic. Check your internet connection and try again.",
        };
        return fail(forced, msgs[forced] || 'Something went wrong talking to Claude. Try again.');
      }
      return ok(result());
    } finally {
      running = null;
    }
  }

  // ------------------------------------------------------------------ canned data
  const CANNED_JOBS = [
    { title: 'Junior Data Analyst', company: 'Brightwater Labs', location: 'Columbus, OH (hybrid)', url: 'https://jobs.example.com/brightwater/junior-data-analyst', salary: '$62,000\u2013$70,000', summary: 'Build weekly dashboards and clean sales data for a small analytics team.', posted: '2 days ago', match: 91, why: 'Asks for SQL, Excel and Tableau, which are all on your hero sheet, and it is hybrid in your city.' },
    { title: 'Operations Analyst', company: 'Northwind Freight', location: 'Remote (US)', url: 'https://careers.example.org/northwind/ops-analyst', salary: '$58,000\u2013$66,000', summary: 'Track shipment KPIs, automate reports, and work with the dispatch team.', posted: '5 days ago', match: 84, why: 'Remote, entry-to-mid level, and heavy on Excel reporting.' },
    { title: 'Business Intelligence Associate', company: 'Maple & Finch Health', location: 'Dublin, OH', url: 'https://jobs.example.net/maplefinch/bi-associate', salary: 'Not listed', summary: 'Support the BI lead with SQL queries and Power BI reports for clinics.', posted: '1 week ago', match: 77, why: 'Good skills match, but Power BI is listed instead of Tableau.' },
    { title: 'Reporting Specialist', company: 'Copperline Credit Union', location: 'Westerville, OH (on-site)', url: 'https://jobs.example.com/copperline/reporting-specialist', salary: '$55,000\u2013$61,000', summary: 'Prepare monthly member reports and reconcile data between systems.', posted: '3 days ago', match: 68, why: 'Matches your reporting skills; on-site only and a little below your salary floor.' },
  ];

  const SAMPLE_RESUME = [
    'Alex Rivera',
    'Columbus, OH | alex.rivera@example.com | (555) 010-2233',
    '',
    'SUMMARY',
    'Detail-minded analyst with two years of experience turning messy spreadsheets into clear weekly reports.',
    '',
    'EXPERIENCE',
    'Sales Operations Assistant, Greenleaf Outfitters (2023 - present)',
    '- Built a weekly sales report in Excel used by 12 store managers',
    '- Cleaned and merged three years of order data with SQL',
    '- Cut month-end reporting time from two days to half a day',
    '',
    'Customer Service Associate, Riverbend Market (2021 - 2023)',
    '- Handled 60+ customer questions a day and logged trends for the manager',
    '',
    'EDUCATION',
    'B.S. Business Administration, Ohio State University, 2021',
    '',
    'SKILLS',
    'SQL, Excel (pivot tables, XLOOKUP), Tableau, Google Sheets, customer service',
  ].join('\n');

  function cannedResume(posting) {
    return {
      name: 'Alex Rivera',
      contact: 'Columbus, OH | alex.rivera@example.com | (555) 010-2233',
      summary: `Analyst with two years of experience building clear weekly reports from messy data, ready to bring SQL and Excel skills to ${posting.company || 'your team'}.`,
      skills: ['SQL', 'Excel (pivot tables, XLOOKUP)', 'Tableau', 'Google Sheets', 'Reporting automation'],
      experience: [
        { title: 'Sales Operations Assistant', org: 'Greenleaf Outfitters', dates: '2023 \u2013 present', bullets: ['Built a weekly Excel sales report used by 12 store managers', 'Cleaned and merged three years of order data with SQL', 'Cut month-end reporting time from two days to half a day'] },
        { title: 'Customer Service Associate', org: 'Riverbend Market', dates: '2021 \u2013 2023', bullets: ['Handled 60+ customer questions a day and logged trends for the manager'] },
      ],
      education: ['B.S. Business Administration, Ohio State University, 2021'],
      extras: [],
    };
  }

  function cannedCover(posting, heroName) {
    const role = posting.title || 'the open role';
    const company = posting.company || 'your company';
    return {
      greeting: `Dear ${company} hiring team,`,
      paragraphs: [
        `I am applying for the ${role} position at ${company}. For the past two years I have turned messy sales data into weekly reports that store managers actually use, and I would like to bring that same care to your team.`,
        'At Greenleaf Outfitters I built an Excel sales report used by 12 managers, cleaned three years of order data with SQL, and cut month-end reporting from two days to half a day.',
        `I would welcome the chance to talk about how I can help ${company}. Thank you for your time.`,
      ],
      signoff: `Sincerely,\n${heroName || 'Alex Rivera'}`,
    };
  }

  // ------------------------------------------------------------------ file helpers (browser only)
  function downloadText(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function pickTextFile(accept) {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = accept;
      input.addEventListener('change', () => {
        const f = input.files && input.files[0];
        if (!f) return resolve(null);
        f.text().then((text) => resolve({ name: f.name, text }), () => resolve(null));
      });
      input.addEventListener('cancel', () => resolve(null));
      input.click();
    });
  }

  // ------------------------------------------------------------------ the mock bridge
  window.jq = {
    __mock: true,

    async listSlots() {
      return ok({ slots: SLOTS.map(summary) });
    },
    async load(slot) {
      if (!SLOTS.includes(slot)) return fail('error', 'Unknown save slot.');
      const text = LS.getItem(slotKey(slot));
      if (!text) return ok({ data: null });
      try {
        const d = JSON.parse(text);
        const err = validate(d);
        if (!err) return ok({ data: d });
      } catch { /* fall through to backups */ }
      for (const b of readJson(backupKey(slot), [])) {
        try {
          const d = JSON.parse(b.text);
          if (!validate(d)) return ok({ data: d, recoveredFrom: b.name });
        } catch { /* next */ }
      }
      return fail('ESAVECORRUPT', 'The save file is damaged and no backup could be read.');
    },
    async save(slot, data) {
      if (!SLOTS.includes(slot)) return fail('error', 'Unknown save slot.');
      const d = clone(data);
      const err = validate(d);
      if (err) return fail('invalid', err);
      d.updatedAt = Date.now();
      const prev = LS.getItem(slotKey(slot));
      const b = prev ? backup(slot, prev, false) : null;
      try {
        LS.setItem(slotKey(slot), JSON.stringify(d));
      } catch {
        return fail('error', 'The browser refused to store the save (storage full?).');
      }
      return ok({ savedAt: d.updatedAt, backup: b });
    },
    async listBackups(slot) {
      return ok({ backups: readJson(backupKey(slot), []).map((b) => ({ name: b.name, at: b.at, size: b.text.length })) });
    },
    async restoreBackup(slot, name) {
      const b = readJson(backupKey(slot), []).find((x) => x.name === name);
      if (!b) return fail('error', 'That backup no longer exists.');
      const d = JSON.parse(b.text);
      const err = validate(d);
      if (err) return fail('invalid', err);
      backup(slot, LS.getItem(slotKey(slot)), true);
      d.updatedAt = Date.now();
      LS.setItem(slotKey(slot), JSON.stringify(d));
      return ok({ data: d, savedAt: d.updatedAt });
    },
    async exportSave(slot) {
      const text = LS.getItem(slotKey(slot));
      if (!text) return fail('error', 'This slot has no save yet.');
      const name = `Job Quest - slot ${slot} - ${new Date().toISOString().slice(0, 10)}.json`;
      downloadText(name, text);
      return ok({ fileName: name });
    },
    async importSave(slot) {
      const f = await pickTextFile('.json,application/json');
      if (!f) return ok({ cancelled: true });
      let d;
      try { d = JSON.parse(f.text); } catch { return fail('invalid', 'That file is not a Job Quest save.'); }
      const err = validate(d);
      if (err) return fail('invalid', err);
      backup(slot, LS.getItem(slotKey(slot)), true);
      d.updatedAt = Date.now();
      LS.setItem(slotKey(slot), JSON.stringify(d));
      return ok({ data: d, savedAt: d.updatedAt, fileName: f.name });
    },
    async openSavesFolder() {
      return fail('unsupported', 'The browser preview keeps saves in this browser, not in a folder.');
    },

    async hasApiKey() {
      return ok({ hasKey: !!LS.getItem('jqmock:key') });
    },
    async setApiKey(key) {
      const k = String(key || '').trim();
      if (!k) return fail('invalid', 'Paste your API key first.');
      if (k.startsWith('sk-ant-admin')) return fail('invalid', 'That is an Admin key. Create a regular API key instead.');
      if (!/^sk-ant-[A-Za-z0-9_-]{10,250}$/.test(k)) return fail('invalid', 'That does not look like an Anthropic API key. It should start with sk-ant-.');
      LS.setItem('jqmock:key', '1'); // never the key itself
      return ok({ hasKey: true });
    },
    async clearApiKey() {
      LS.removeItem('jqmock:key');
      return ok({ hasKey: false });
    },
    async testApiKey() {
      if (!LS.getItem('jqmock:key')) return fail('no_key', 'No API key is saved yet.');
      await wait(500);
      return ok({ models: ['claude-sonnet-5-5', 'claude-opus-5-5'] });
    },

    scoutJobs(args) {
      const known = new Set((args && args.knownUrls) || []);
      const roles = (args && args.search && args.search.roles) || 'analyst';
      return fakeRun('scout', [
        [500, 'Planning the search…'],
        [700, `Searching: \u201c${roles.split(',')[0].trim()} jobs\u201d (1 of up to 6)`],
        [700, 'Searching: \u201centry level openings near you\u201d (2 of up to 6)'],
        [600, 'Reading postings and ranking them…'],
      ], () => {
        const jobs = CANNED_JOBS.filter((j) => !known.has(j.url)).map(clone);
        return { jobs, usage: { input: 18000, output: 2200, searches: 2 }, cost: 0.08, model: args.model };
      });
    },
    tailorResume(args) {
      return fakeRun('tailor', [[600, 'Reading your resume…'], [900, 'Tailoring it to the posting…']],
        () => ({ data: cannedResume(args.posting || {}), usage: { input: 4000, output: 1500 }, cost: 0.03, model: args.model }));
    },
    coverLetter(args) {
      return fakeRun('cover', [[600, 'Reading your resume…'], [900, 'Writing the letter…']],
        () => ({ data: cannedCover(args.posting || {}, args.heroName), usage: { input: 3500, output: 900 }, cost: 0.02, model: args.model }));
    },
    async cancelClaude() {
      if (running) running.cancel();
      return ok({ cancelled: running ? 1 : 0 });
    },
    onClaudeProgress(cb) {
      progressListeners.add(cb);
      return () => progressListeners.delete(cb);
    },

    async pickResume() {
      await wait(200);
      return ok({ fileName: 'Alex Rivera resume (sample).docx', text: SAMPLE_RESUME });
    },
    async saveDocx(args) {
      if (!args || !args.doc || !args.doc.data) return fail('invalid', 'Nothing to save.');
      const name = `${String(args.suggestedName || 'Document').replace(/[<>:"/\\|?*]+/g, ' ').trim()}.docx`;
      console.info('[preview] would save', name);
      return ok({ fileName: name });
    },
    async openExternal(url) {
      let u;
      try { u = new URL(url); } catch { return fail('invalid', 'Only https links can be opened.'); }
      if (u.protocol !== 'https:') return fail('invalid', 'Only https links can be opened.');
      console.info('[preview] would open', u.toString());
      return ok();
    },
    async copyText(text) {
      try {
        await navigator.clipboard.writeText(String(text));
        return ok();
      } catch {
        try {
          const ta = document.createElement('textarea');
          ta.value = String(text);
          document.body.appendChild(ta);
          ta.select();
          const done = document.execCommand('copy');
          ta.remove();
          return done ? ok() : fail('error', 'Could not copy.');
        } catch {
          return fail('error', 'Could not copy.');
        }
      }
    },

    async getAppInfo() {
      return ok({ version: '0.1.0', savesDir: '', packaged: false, platform: 'browser' });
    },
    onBeforeClose() {
      return () => {};
    },
    closeReady() {},
  };
})();
