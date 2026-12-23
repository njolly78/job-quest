/* Job Quest side panels: Job Board, Quests, Deeds, Bounties, Vault, Resume Forge, Settings,
 * plus the hero sheet (character creation / edit). All text goes in via textContent. */
(function () {
  'use strict';

  const C = window.JQCore;
  const UI = window.JQUI;
  const h = UI.h;
  const jq = window.jq;
  const App = () => window.JQApp;

  const TABS = [
    { id: 'board', label: 'Job Board', short: 'Board', icon: 'board', build: buildBoard },
    { id: 'quests', label: 'Quests', short: 'Quests', icon: 'quest', build: buildQuests },
    { id: 'deeds', label: 'Deeds', short: 'Deeds', icon: 'star', build: buildDeeds },
    { id: 'bounties', label: 'Bounties', short: 'Bounties', icon: 'gift', build: buildBounties },
    { id: 'vault', label: 'Relic vault', short: 'Vault', icon: 'chest', build: buildVault },
    { id: 'forge', label: 'Resume Forge', short: 'Forge', icon: 'hammer', build: buildForge },
    { id: 'settings', label: 'Settings', short: 'Settings', icon: 'gear', build: buildSettings },
  ];

  const P = {};
  const inst = {};
  let tabEls = {};
  let bodyEl = null;
  let active = null;

  // ================================================================== tabs
  P.buildTabs = function (tablist, body) {
    bodyEl = body;
    UI.clear(tablist);
    UI.clear(body);
    tabEls = {};
    for (const k of Object.keys(inst)) delete inst[k];
    for (const t of TABS) {
      const badge = h('span.badge', { hidden: true });
      const btn = h('button.tab', {
        type: 'button', role: 'tab', id: `tab-${t.id}`, 'aria-controls': `panel-${t.id}`, 'aria-selected': 'false', tabIndex: -1,
        'aria-label': t.label, title: t.label,
        data: { tab: t.id },
        on: { click: () => App().showTab(t.id) },
      }, UI.icon(t.icon), h('span.tab-label', t.short), badge);
      btn.addEventListener('keydown', (e) => {
        const i = TABS.findIndex((x) => x.id === t.id);
        let j = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % TABS.length;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + TABS.length) % TABS.length;
        if (e.key === 'Home') j = 0;
        if (e.key === 'End') j = TABS.length - 1;
        if (j !== null) {
          e.preventDefault();
          App().showTab(TABS[j].id);
          tabEls[TABS[j].id].btn.focus();
        }
      });
      tabEls[t.id] = { btn, badge };
      tablist.appendChild(btn);
    }
  };

  P.select = function (id, focusPanel) {
    if (!tabEls[id]) id = 'board';
    active = id;
    for (const t of TABS) {
      const sel = t.id === id;
      tabEls[t.id].btn.setAttribute('aria-selected', sel ? 'true' : 'false');
      tabEls[t.id].btn.tabIndex = sel ? 0 : -1;
      if (inst[t.id]) inst[t.id].root.hidden = !sel;
    }
    if (!inst[id]) {
      const t = TABS.find((x) => x.id === id);
      const made = t.build();
      made.root.id = `panel-${id}`;
      made.root.setAttribute('role', 'tabpanel');
      made.root.setAttribute('aria-labelledby', `tab-${id}`);
      inst[id] = made;
      bodyEl.appendChild(made.root);
    }
    inst[id].update();
    renderBadges();
    bodyEl.scrollTop = 0;
    if (focusPanel) {
      inst[id].root.tabIndex = -1;
      inst[id].root.focus({ preventScroll: true });
    }
  };

  P.render = function () {
    if (active && inst[active]) inst[active].update();
    renderBadges();
  };

  P.progress = function (op) {
    for (const k of Object.keys(inst)) if (inst[k].progress) inst[k].progress(op);
  };

  function renderBadges() {
    const d = App().data;
    if (!d) return;
    const set = (id, n, gold) => {
      const b = tabEls[id] && tabEls[id].badge;
      if (!b) return;
      b.hidden = !n;
      b.textContent = String(n);
      b.classList.toggle('gold', !!gold);
    };
    set('board', d.board.filter((p) => p.status === 'open').length);
    set('quests', d.quests.filter((q) => q.stage !== 'offer' && q.stage !== 'rejected').length);
    const unclaimed = d.bounties.reduce((a, b) => a + C.bountyProgress(b, d.deeds, d.claims).unclaimed, 0);
    set('bounties', unclaimed, true);
  }

  function header(title, sub) {
    return h('header', h('h2', title), sub ? h('p', sub) : null);
  }

  function openLink(url) {
    const safe = UI.httpsUrl(url);
    if (!safe) {
      UI.toast('Only https links can be opened.', { kind: 'error' });
      return;
    }
    jq.openExternal(safe).then((r) => {
      if (r && !r.ok) UI.toast(r.error.message, { kind: 'error' });
    });
  }
  P.openLink = openLink;

  function linkButton(url, label) {
    const safe = UI.httpsUrl(url);
    if (!safe) return null;
    return h('button.btn.btn-small', { type: 'button', title: safe, on: { click: () => openLink(safe) } }, UI.icon('external'), label || 'Open posting');
  }

  function spinnerLine(text) {
    return h('div.progress-line', { role: 'status' }, h('span.spinner', { 'aria-hidden': 'true' }), h('span', text || 'Working…'));
  }

  function searchSummary(s) {
    const parts = [];
    parts.push(s.roles ? s.roles : 'any role');
    parts.push({ entry: 'entry level', mid: 'mid level', senior: 'senior', any: 'any level' }[s.level] || 'any level');
    parts.push(s.location || 'anywhere in the US');
    parts.push({ remote: 'remote', hybrid: 'hybrid', onsite: 'on-site', any: 'any work style' }[s.workStyle] || 'any work style');
    if (Number(s.minSalary) > 0) parts.push(`${UI.money(s.minSalary)}+`);
    return parts;
  }

  // ================================================================== JOB BOARD
  function buildBoard() {
    const root = h('section.tabpanel');
    const scoutCard = h('div.card');
    const list = h('div.list');
    const dismissed = h('details.disclosure');
    let progressEl = null;

    const form = postingForm();
    UI.append(root, [
      header('Job Board', 'Real, open US postings ranked against your hero sheet. Accept the ones worth applying to.'),
      scoutCard,
      h('div.notice', 'Postings can close or change. Open the link and check it is still accepting applications before you apply.'),
      list,
      form.el,
      dismissed,
    ]);

    function renderScout() {
      const a = App();
      const d = a.data;
      const info = C.MODEL_INFO[d.settings.model] || C.MODEL_INFO['claude-sonnet-5-5'];
      const busy = !!a.busy.scout;
      const sum = searchSummary(d.hero.search);
      progressEl = busy ? spinnerLine(a.progress.scout || 'Working…') : null;
      const last = a.lastScout;
      UI.replace(scoutCard,
        h('div.card-head',
          h('div.search-summary', 'Looking for ', h('b', sum[0]), ` \u00b7 ${sum.slice(1).join(' \u00b7 ')}`),
          h('button.btn.btn-ghost.btn-small', { type: 'button', on: { click: () => a.openHeroSheet() } }, 'Edit hero sheet')),
        a.hasKey ? null : h('div.notice.notice-warn',
          'Scouting uses your own Anthropic API key (pay-as-you-go). Add it in Settings to start. Until then, you can add postings yourself below.'),
        h('div.btn-row',
          h('button.btn.btn-primary', {
            type: 'button', disabled: busy || !a.hasKey,
            on: { click: () => a.scout() },
          }, UI.icon('sparkle'), busy ? 'Scouting…' : 'Scout with Claude'),
          busy ? h('button.btn', { type: 'button', on: { click: () => a.cancelClaude() } }, 'Cancel') : null,
          a.hasKey ? null : h('button.btn', { type: 'button', on: { click: () => a.showTab('settings') } }, 'Add API key')),
        progressEl,
        h('div.hint', `${info.name} \u00b7 ${info.scout} (estimate). Only your search settings are sent, never your name or resume.`),
        last && !busy ? h(`div.small${last.error ? '.error-text' : '.faint'}`,
          last.error ? `Last scout failed: ${last.error}`
            : `Last scout ${UI.ago(last.at)}: ${UI.plural(last.added, 'new posting', 'new postings')}${Number.isFinite(last.cost) ? ` \u00b7 about $${last.cost.toFixed(2)} (estimate)` : ''}`) : null);
    }

    function postingCard(p) {
      const a = App();
      const manual = p.source === 'manual';
      const meta = [p.location, p.salary, p.posted ? `posted ${p.posted}` : '', manual ? 'added by you' : `found ${UI.fmtDate(p.foundAt)}`].filter(Boolean);
      return h('article.card.posting',
        h('div.card-head',
          h('div', h('h3', p.title || 'Untitled role'), h('div.company', p.company || '')),
          manual ? h('span.chip', 'Manual') : h('span.chip.chip-good', `${p.match}% match`)),
        h('div.meta', meta.join(' \u00b7 ')),
        manual ? null : h('div.bar.match', { role: 'img', 'aria-label': `${p.match} percent match` }, h('i', { style: { width: `${p.match}%` } })),
        p.why ? h('p.why', p.why) : null,
        p.summary ? h('p.summary', p.summary) : null,
        h('div.btn-row',
          linkButton(p.url),
          h('button.btn.btn-small.btn-primary', { type: 'button', on: { click: () => a.acceptPosting(p.id) } }, 'Accept quest'),
          h('button.btn.btn-small.btn-ghost', {
            type: 'button',
            on: {
              click: () => {
                p.status = 'dismissed';
                a.commit({ hero: false });
                UI.toast('Dismissed.', { action: { label: 'Undo', fn: () => { p.status = 'open'; a.commit({ hero: false }); } } });
              },
            },
          }, 'Not for me')));
    }

    function update() {
      const d = App().data;
      renderScout();
      const open = d.board.filter((p) => p.status === 'open')
        .sort((x, y) => (y.source === 'claude') - (x.source === 'claude') || (y.match || 0) - (x.match || 0) || (y.foundAt || 0) - (x.foundAt || 0));
      UI.replace(list, open.length ? open.map(postingCard)
        : h('div.empty', App().hasKey ? 'No open postings. Scout with Claude, or add one yourself below.' : 'No postings yet. Add one yourself below, or add an API key to scout with Claude.'));
      const gone = d.board.filter((p) => p.status === 'dismissed');
      dismissed.hidden = !gone.length;
      const wasOpen = dismissed.open;
      UI.replace(dismissed,
        h('summary', `Dismissed postings (${gone.length})`),
        h('div.disclosure-body', gone.slice(-40).reverse().map((p) => h('div.card-head',
          h('div', h('b', p.title), h('div.small.muted', p.company)),
          h('button.btn.btn-small', { type: 'button', on: { click: () => { p.status = 'open'; App().commit({ hero: false }); } } }, 'Restore')))));
      dismissed.open = wasOpen;
    }

    function progress(op) {
      if (op !== 'scout' || !progressEl) return;
      progressEl.lastChild.textContent = App().progress.scout || 'Working…';
    }

    return { root, update, progress };
  }

  function postingForm() {
    const title = h('input', { maxLength: 160, placeholder: 'Data Analyst', required: true, autocomplete: 'off' });
    const company = h('input', { maxLength: 120, placeholder: 'Brightwater Labs', required: true, autocomplete: 'off' });
    const location = h('input', { maxLength: 120, placeholder: 'Columbus, OH or Remote', autocomplete: 'off' });
    const url = h('input', { type: 'url', maxLength: 2000, placeholder: 'https://…', autocomplete: 'off', spellcheck: false });
    const salary = h('input', { maxLength: 120, placeholder: '$65k\u201375k', autocomplete: 'off' });
    const notes = h('textarea', { maxLength: 1000, rows: 3, placeholder: 'What the role is about (optional)' });
    const err = h('div.small.error-text', { role: 'alert' });
    const el = h('details.disclosure');

    function submit(accept) {
      err.textContent = '';
      if (!title.value.trim() || !company.value.trim()) {
        err.textContent = 'Add at least a job title and a company.';
        (title.value.trim() ? company : title).focus();
        return;
      }
      if (url.value.trim() && !UI.httpsUrl(url.value)) {
        err.textContent = 'The link must start with https://';
        url.focus();
        return;
      }
      const a = App();
      const p = {
        id: C.uid(), title: title.value.trim(), company: company.value.trim(), location: location.value.trim(),
        url: UI.httpsUrl(url.value), salary: salary.value.trim(), summary: notes.value.trim(), posted: '',
        match: 0, why: '', source: 'manual', foundAt: Date.now(), status: 'open',
      };
      a.data.board.push(p);
      for (const i of [title, company, location, url, salary, notes]) i.value = '';
      if (accept) a.acceptPosting(p.id);
      else {
        a.commit({ hero: false });
        UI.toast('Posting added to the board.', { kind: 'good' });
      }
    }

    UI.append(el, [
      h('summary', 'Add a posting yourself'),
      h('form.disclosure-body', { noValidate: true, on: { submit: (e) => { e.preventDefault(); submit(false); } } },
        h('div.grid2', UI.field('Job title *', title), UI.field('Company *', company)),
        h('div.grid2', UI.field('Location', location), UI.field('Salary', salary)),
        UI.field('Link to the posting', url),
        UI.field('Notes', notes),
        err,
        h('div.btn-row',
          h('button.btn', { type: 'submit' }, 'Add to board'),
          h('button.btn.btn-primary', { type: 'button', on: { click: () => submit(true) } }, 'Add and accept quest'))),
    ]);
    return { el };
  }

  // ================================================================== QUESTS
  /** 42.3 -> "42.3s", 75.2 -> "1:15.2" */
  function fmtTime(sec) {
    const t = Math.round(Number(sec) * 10) / 10;
    if (!Number.isFinite(t) || t <= 0) return '\u2014';
    if (t < 60) return `${t.toFixed(1)}s`;
    const m = Math.floor(t / 60);
    const rest = (t - m * 60).toFixed(1).padStart(4, '0');
    return `${m}:${rest}`;
  }

  const NEXT = {
    accepted: [['applied', 'I applied', 20]],
    applied: [['response', 'Heard back', 40], ['interview', 'Got an interview', 80], ['rejected', 'Rejected', 25]],
    response: [['interview', 'Got an interview', 80], ['offer', 'Got an offer', 300], ['rejected', 'Rejected', 25]],
    interview: [['interview', 'Another interview round', 80], ['offer', 'Got an offer', 300], ['rejected', 'Rejected', 25]],
    offer: [],
    rejected: [],
  };

  function buildQuests() {
    const root = h('section.tabpanel');
    const list = h('div.list');
    const openNotes = new Set();

    const company = h('input', { maxLength: 120, placeholder: 'Brightwater Labs', autocomplete: 'off' });
    const role = h('input', { maxLength: 160, placeholder: 'Junior analyst', autocomplete: 'off' });
    const url = h('input', { type: 'url', maxLength: 2000, placeholder: 'https://… (optional)', spellcheck: false, autocomplete: 'off' });
    const applied = h('input', { type: 'checkbox', checked: true });
    const err = h('div.small.error-text', { role: 'alert' });
    const addForm = h('details.disclosure',
      h('summary', 'Log a quest you found yourself'),
      h('form.disclosure-body', {
        noValidate: true,
        on: {
          submit: (e) => {
            e.preventDefault();
            err.textContent = '';
            if (!company.value.trim()) { err.textContent = 'Add the company name.'; company.focus(); return; }
            if (url.value.trim() && !UI.httpsUrl(url.value)) { err.textContent = 'The link must start with https://'; url.focus(); return; }
            App().addQuest({ company: company.value, role: role.value, url: url.value }, applied.checked);
            company.value = '';
            role.value = '';
            url.value = '';
            addForm.open = false;
          },
        },
      },
      h('div.grid2', UI.field('Company *', company), UI.field('Role', role)),
      UI.field('Link', url),
      h('label.check', applied, 'I already sent the application (+20 XP and a new level)'),
      err,
      h('div.btn-row', h('button.btn.btn-primary', { type: 'submit' }, 'Add quest'))));

    UI.append(root, [
      header('Quests', 'Log each real step as it happens. Every milestone adds a new level to your world map.'),
      list,
      addForm,
    ]);

    function track(q) {
      const done = q.stage === 'offer' || q.stage === 'rejected';
      const reached = (s) => q.history.some((x) => x.stage === s);
      const steps = [
        ['Accepted', true, ''],
        ['Applied', reached('applied'), ''],
        ['Heard back', reached('response') || reached('interview') || q.stage === 'offer', ''],
        [q.rounds ? `Interview (${q.rounds})` : 'Interview', reached('interview'), ''],
        [q.stage === 'rejected' ? 'Rejected' : 'Offer', done, q.stage === 'rejected' ? 'bad' : 'win'],
      ];
      return h('div.track', { 'aria-label': `Stage: ${C.STAGE_LABEL[q.stage]}` },
        steps.map(([label, on, kind]) => h(`div.step${on ? '.on' : ''}${on && kind ? `.${kind}` : ''}`, h('i'), label)));
    }

    /** The quest's levels (zones) in order, with cleared / challenge marks, best time and Play. */
    function levelList(q) {
      const a = App();
      const zones = a.data.zones.filter((z) => z.questId === q.id).sort((x, y) => (x.seq || 0) - (y.seq || 0));
      if (!zones.length) return null;
      const canPlay = a.gameHas('playZone');
      return h('div.levels',
        h('div.levels-head', `Levels (${zones.length})`),
        h('ul.level-list', zones.map((z) => {
          const title = C.zoneTitle(z);
          const kind = (C.MILESTONE_LABEL[z.milestone] || 'Level') + (z.milestone === 'interview' && z.round ? ` ${z.round}` : '');
          // the game works the par out from the level's length (levels were made 2x longer after some pars were saved)
          const parS = z.challenge && z.challenge.type === 'speed'
            ? (window.JQGame && JQGame.parTime && z.seed != null ? JQGame.parTime(z.milestone, z.seed) : Number(z.challenge.par)) : 0;
          const par = parS > 0 ? ` (${Math.round(parS)}s)` : '';
          const ch = (C.CHALLENGE_TEXT[z.challenge && z.challenge.type] || 'Challenge') + par;
          const about = [kind, z.biome ? C.biomeName(z.biome) : '', ...(Array.isArray(z.modifiers) ? z.modifiers.filter((m) => !(z.milestone === 'offer' && m === 'night')).map(C.modifierText) : [])].filter(Boolean).join(' \u00b7 ');
          return h(`li.level${z.cleared ? '.cleared' : ''}`,
            h('span.lv-info', h('span.lv-name', title), h('span.lv-kind', about)),
            h(`span.lv-mark${z.cleared ? '.on' : ''}`, { role: 'img', title: z.cleared ? 'Cleared' : 'Not cleared yet', 'aria-label': z.cleared ? 'Cleared' : 'Not cleared yet' }, '\u2713'),
            h(`span.lv-star${z.challengeMet ? '.on' : ''}`, { role: 'img', title: `${ch}: ${z.challengeMet ? 'met' : 'not met yet'}`, 'aria-label': `${ch}: ${z.challengeMet ? 'met' : 'not met yet'}` }, '\u2605'),
            h('span.lv-time', { title: 'Best time' }, z.bestTime ? fmtTime(z.bestTime) : '\u2014'),
            canPlay ? h('button.btn.btn-small.lv-play', {
              type: 'button', 'aria-label': `Play ${title}`, on: { click: () => a.playZone(z.id) },
            }, 'Play') : null);
        })));
    }

    function questCard(q) {
      const a = App();
      const done = q.stage === 'offer' || q.stage === 'rejected';
      const chipCls = { accepted: '', applied: '.chip-blue', response: '.chip-blue', interview: '.chip-purple', offer: '.chip-gold', rejected: '.chip-bad' }[q.stage] || '';
      const appliedAt = (q.history.find((x) => x.stage === 'applied') || {}).at;
      const dates = [`Accepted ${UI.fmtDate(q.createdAt)}`, appliedAt ? `applied ${UI.fmtDate(appliedAt)}` : '', `updated ${UI.ago(q.updatedAt)}`].filter(Boolean).join(' \u00b7 ');

      const contacts = h('textarea', { rows: 2, maxLength: 2000, placeholder: 'Recruiter, hiring manager, referral…', value: q.contacts || '' });
      const notes = h('textarea', { rows: 3, maxLength: 4000, placeholder: 'Interview dates, questions asked, follow-up plans…', value: q.notes || '' });
      contacts.addEventListener('input', () => { q.contacts = contacts.value; q.updatedAt = Date.now(); a.touch(); });
      notes.addEventListener('input', () => { q.notes = notes.value; q.updatedAt = Date.now(); a.touch(); });
      const det = h('details.disclosure', { open: openNotes.has(q.id) },
        h('summary', `Notes & contacts${q.notes || q.contacts ? ' \u2022' : ''}`),
        h('div.disclosure-body', UI.field('Contacts', contacts), UI.field('Notes', notes)));
      det.addEventListener('toggle', () => { if (det.open) openNotes.add(q.id); else openNotes.delete(q.id); });

      const next = NEXT[q.stage] || [];
      return h(`article.card.quest${done ? '.done' : ''}`,
        h('div.card-head',
          h('div.who', h('h3', q.company), q.role ? h('div.role', q.role) : null),
          h(`span.chip${chipCls}`, C.STAGE_LABEL[q.stage] + (q.stage === 'interview' && q.rounds > 1 ? ` \u00b7 round ${q.rounds}` : ''))),
        track(q),
        h('div.dates', dates),
        q.stage === 'accepted' ? h('div.small.muted', 'Apply for real first, then press "I applied" to open a new level.') : null,
        q.stage === 'offer' ? h('div.small.ok-text', 'Quest won! Your golden castle awaits on the map.') : null,
        q.stage === 'rejected' ? h('div.small.muted', 'This one did not work out. Your forge level turns it into armour.') : null,
        next.length ? h('div.next-steps', next.map(([stage, label, xp]) => h(`button.btn.btn-small${stage === 'rejected' ? '' : '.btn-primary'}`, {
          type: 'button', on: { click: () => a.logMilestone(q.id, stage) },
        }, label, h('small', `+${xp}`)))) : null,
        levelList(q),
        q.docs && q.docs.length ? h('div.small.faint', `Documents: ${q.docs.map((x) => `${x.kind === 'cover' ? 'cover letter' : 'resume'} ${x.fileName} (${UI.fmtDate(x.at)})`).join('; ')}`) : null,
        det,
        h('div.btn-row',
          linkButton(q.url),
          done ? null : h('button.btn.btn-small', {
            type: 'button',
            on: { click: () => { a.addDeed('followup', { questId: q.id, note: q.company }); q.updatedAt = Date.now(); a.commit(); } },
          }, 'Sent a follow-up +5'),
          h('span', { style: { flex: '1' } }),
          UI.twoStep('Remove', 'Click again to remove', () => a.removeQuest(q.id), 'btn-ghost')));
    }

    function update() {
      const qs = App().data.quests;
      const activeQs = qs.filter((q) => q.stage !== 'offer' && q.stage !== 'rejected').sort((x, y) => y.updatedAt - x.updatedAt);
      const finished = qs.filter((q) => q.stage === 'offer' || q.stage === 'rejected').sort((x, y) => y.updatedAt - x.updatedAt);
      if (!qs.length) {
        UI.replace(list, h('div.empty', 'No quests yet. Accept one from the Job Board, or log one you already applied to below.'));
        addForm.open = true;
        return;
      }
      UI.replace(list,
        activeQs.length ? activeQs.map(questCard) : h('div.empty', 'No active quests. Find new ones on the Job Board.'),
        finished.length ? h('div.section-title', `Finished (${finished.length})`) : null,
        finished.map(questCard));
    }

    return { root, update };
  }

  // ================================================================== DEEDS
  function buildDeeds() {
    const root = h('section.tabpanel');
    const questSel = h('select', { 'aria-label': 'Link the deed to a quest' });
    const note = h('input', { maxLength: 200, placeholder: 'Who or what? (optional)', autocomplete: 'off' });
    const quick = h('div.quick-deeds');
    const streakCard = h('div.card');
    const stats = h('div.stat-grid');
    const chron = h('ul.chronicle');
    const more = h('button.btn.btn-small', { type: 'button' }, 'Show more');
    let shown = 40;
    more.addEventListener('click', () => { shown += 40; update(); });

    for (const type of C.QUICK_DEEDS) {
      const D = C.DEEDS[type];
      quick.appendChild(h('button.btn', {
        type: 'button',
        on: {
          click: () => {
            const a = App();
            const qid = questSel.value || null;
            const q = qid ? a.findQuest(qid) : null;
            const n = note.value.trim();
            a.addDeed(type, { questId: qid, note: [q ? q.company : '', n].filter(Boolean).join(' \u2014 ') });
            if (q) q.updatedAt = Date.now();
            note.value = '';
            a.commit();
          },
        },
      }, h('span', D.short || D.label), h('small', `+${D.xp} XP`)));
    }

    UI.append(root, [
      header('Deeds', 'Small steps count. Every deed earns XP and a chance at a relic, and keeps your streak alive.'),
      h('div.card', h('h3', 'Log a deed'), quick, h('div.grid2', UI.field('For quest', questSel), UI.field('Note', note))),
      streakCard,
      stats,
      h('div.card', h('h3', 'Chronicle'), h('p.small.muted', 'Logged something by mistake? Strike it from the record.'), chron, more),
    ]);

    function update() {
      const d = App().data;
      const keep = questSel.value;
      UI.replace(questSel, h('option', { value: '' }, 'No particular quest'),
        d.quests.filter((q) => q.stage !== 'rejected').map((q) => h('option', { value: q.id }, q.role ? `${q.company} \u2014 ${q.role}` : q.company)));
      questSel.value = d.quests.some((q) => q.id === keep) ? keep : '';

      // streak calendar: last 28 days
      const S = C.streaks(d.deeds);
      const perDay = {};
      d.deeds.forEach((x) => { const k = C.dayKey(x.at); perDay[k] = (perDay[k] || 0) + 1; });
      const days = [];
      const today = new Date();
      for (let i = 27; i >= 0; i--) {
        const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i, 12);
        const k = C.dayKey(dt);
        const n = perDay[k] || 0;
        const lvl = n === 0 ? '' : n === 1 ? '.l1' : n <= 3 ? '.l2' : '.l3';
        days.push(h(`div.day${lvl}${i === 0 ? '.today' : ''}`, {
          title: `${dt.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}: ${UI.plural(n, 'deed', 'deeds')}`,
        }, String(dt.getDate())));
      }
      UI.replace(streakCard,
        h('div.card-head', h('h3', 'Streak'), h('span.chip.chip-gold', `${S.cur}-day streak \u00b7 best ${S.best}`)),
        h('div.cal', { role: 'img', 'aria-label': `Deeds over the last 28 days. Current streak ${S.cur} days.` }, days),
        h('div.hint', S.cur ? 'Log any deed today to keep it going.' : 'Log a deed today to start a streak.'));

      const count = (t) => d.deeds.filter((x) => x.type === t).length;
      UI.replace(stats,
        statBox(d.quests.length, 'quests begun'), statBox(count('apply'), 'applications'), statBox(count('interview'), 'interviews'),
        statBox(count('response'), 'replies'), statBox(count('offer'), 'offers'), statBox(Object.keys(C.owned(d.deeds)).length, 'relics found'));

      const sorted = d.deeds.slice().sort((x, y) => y.at - x.at);
      UI.replace(chron, sorted.length ? sorted.slice(0, shown).map(deedRow) : h('li.muted', 'Nothing written yet. Your first deed starts the story.'));
      more.hidden = sorted.length <= shown;
    }

    function deedRow(x) {
      const D = C.DEEDS[x.type] || { label: x.type };
      const it = x.drop && C.ITEM[x.drop];
      return h('li',
        h('div',
          h('div.what', D.label),
          h('div.sub', [x.note, UI.fmtDateTime(x.at)].filter(Boolean).join(' \u00b7 ')),
          it ? h('div.sub', 'Found ', h('span', { style: { color: `var(--${it.r})` } }, it.n)) : null),
        h('div.btn-row', h('span.xp-gain', `+${x.xp} XP`), UI.twoStep('Strike', 'Sure?', () => App().strikeDeed(x.id), 'btn-ghost')));
    }

    return { root, update };
  }

  function statBox(n, label) {
    return h('div.stat-box', h('b', String(n)), h('span', label));
  }

  // ================================================================== BOUNTIES
  function buildBounties() {
    const root = h('section.tabpanel');
    const list = h('div.list');
    let editing = null; // bounty id being edited

    const title = h('input', { maxLength: 80, placeholder: "Into the dragon's den", autocomplete: 'off' });
    const reward = h('input', { maxLength: 80, placeholder: '$5 coffee gift card', autocomplete: 'off' });
    const sponsor = h('input', { maxLength: 60, placeholder: 'Sam (leave empty for a self reward)', autocomplete: 'off' });
    const type = UI.select(Object.entries(C.BOUNTY_TYPES).map(([k, v]) => [k, v.verb]), 'interview');
    const count = h('input', { type: 'number', min: 1, max: 500, value: 1 });
    const repeat = h('input', { type: 'checkbox', checked: true });
    const err = h('div.small.error-text', { role: 'alert' });
    const submitBtn = h('button.btn.btn-primary', { type: 'submit' }, 'Post bounty');
    const cancelBtn = h('button.btn', { type: 'button', hidden: true }, 'Cancel edit');
    const formTitle = h('h3', 'Post a bounty');
    const form = h('form.card', { noValidate: true },
      formTitle,
      h('p.small.muted', 'Set a real reward for yourself, or name a friend who agreed to sponsor it. When you earn it, copy the claim message and send it to them.'),
      h('div.grid2', UI.field('Bounty name *', title), UI.field('Reward *', reward)),
      UI.field('Sponsor', sponsor, 'Optional. A friend who pays out when you earn it.'),
      h('div.grid2', UI.field('For every', type), UI.field('How many', count)),
      h('label.check', repeat, 'Repeats each time (otherwise it pays once)'),
      err,
      h('div.btn-row', submitBtn, cancelBtn));

    function resetForm() {
      editing = null;
      title.value = '';
      reward.value = '';
      sponsor.value = '';
      type.value = 'interview';
      count.value = 1;
      repeat.checked = true;
      err.textContent = '';
      submitBtn.textContent = 'Post bounty';
      formTitle.textContent = 'Post a bounty';
      cancelBtn.hidden = true;
    }
    cancelBtn.addEventListener('click', resetForm);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      err.textContent = '';
      if (!title.value.trim() || !reward.value.trim()) {
        err.textContent = 'Give the bounty a name and a reward.';
        (title.value.trim() ? reward : title).focus();
        return;
      }
      const a = App();
      const fields = {
        title: title.value.trim(), reward: reward.value.trim(), sponsor: sponsor.value.trim(), type: type.value,
        count: Math.max(1, Math.min(500, Math.round(Number(count.value) || 1))), repeat: repeat.checked,
      };
      if (editing) {
        const b = a.data.bounties.find((x) => x.id === editing);
        if (b) Object.assign(b, fields);
        UI.toast('Bounty updated.', { kind: 'good' });
      } else {
        a.data.bounties.push({ id: C.uid(), ...fields, createdAt: Date.now() });
        UI.toast('Bounty posted. Deeds from now on count toward it.', { kind: 'good' });
      }
      resetForm();
      a.commit({ hero: false });
    });

    UI.append(root, [
      header('Bounties', 'Real rewards for real progress. Earn one, claim it, then send the claim message to your sponsor.'),
      list,
      form,
    ]);

    function proofText(b, prog, n) {
      const a = App();
      const deeds = C.bountyProof(b, prog, n);
      if (b.type === 'streak') {
        const x = deeds[0];
        return x ? `a ${x.streak}-day deed streak ending ${UI.fmtDate(x.at)}` : 'my deed streak';
      }
      const verb = { interview: 'interview with', apply: 'application to', response: 'heard back from', offer: 'offer from', network: 'reached out to' }[b.type] || '';
      const parts = deeds.map((x) => {
        const q = x.questId ? a.findQuest(x.questId) : null;
        const who = q ? q.company : (x.note || '').split(' \u2014 ')[0];
        const date = new Date(x.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        if (b.type === 'network') return who ? `reached out to ${who} on ${date}` : `reached out to someone on ${date}`;
        return who ? `${verb} ${who} on ${date}` : `${C.BOUNTY_TYPES[b.type].one} on ${date}`;
      });
      return parts.join('; ') || 'see my Job Quest chronicle';
    }

    function claimMessage(b, prog, claim) {
      return `Hey ${b.sponsor}! Job Quest bounty earned: '${b.title}' \u2014 ${b.reward}. Proof: ${proofText(b, prog, claim.n)}. \uD83C\uDF89`;
    }

    function bountyCard(b) {
      const a = App();
      const d = a.data;
      const prog = C.bountyProgress(b, d.deeds, d.claims);
      const T = C.BOUNTY_TYPES[b.type] || { one: b.type, many: b.type };
      const rule = `${b.repeat ? 'For every' : 'For reaching'} ${prog.k} ${prog.k === 1 ? T.one : T.many}${b.type === 'streak' ? ' (best streak)' : ''}, counted from ${UI.fmtDate(b.createdAt)}`;
      const status = prog.done ? 'Earned!' : `${prog.toNext} more to go`;
      const claims = prog.claims.slice().sort((x, y) => x.n - y.n);
      return h('article.card.bounty',
        h('div.card-head', h('h3', b.title), h('span.reward', b.reward)),
        h('div.rule', rule),
        h('div.small.muted', b.sponsor ? `Sponsored by ${b.sponsor}` : 'Self reward'),
        h('div.bar', { role: 'progressbar', 'aria-valuenow': prog.pct, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': `${b.title} progress` }, h('i', { style: { width: `${prog.pct}%` } })),
        h('div.small', status + (b.repeat && prog.earned ? ` \u00b7 earned ${prog.earned} so far` : '')),
        prog.unclaimed > 0 ? h('div.btn-row', h('button.btn.btn-primary', {
          type: 'button',
          on: {
            click: () => {
              const n = prog.claims.length + 1;
              const claim = { id: C.uid(), bountyId: b.id, n, at: Date.now(), status: 'claimed' };
              d.claims.push(claim);
              a.commit({ hero: false });
              UI.toast(b.sponsor ? `Claimed! Copy the claim message and send it to ${b.sponsor}.` : 'Claimed! Go treat yourself.', { kind: 'gold' });
            },
          },
        }, UI.icon('gift'), `Claim reward${prog.unclaimed > 1 ? ` (${prog.unclaimed} waiting)` : ''}`)) : null,
        claims.length ? h('div.claims', claims.map((c) => h('div.claim',
          h('span.grow', `#${c.n} \u00b7 claimed ${UI.fmtDate(c.at)}`),
          h(`span.chip${c.status === 'delivered' ? '.chip-good' : '.chip-gold'}`, c.status === 'delivered' ? 'Delivered' : 'Awaiting delivery'),
          b.sponsor ? h('button.btn.btn-small', {
            type: 'button',
            on: {
              click: async () => {
                const r = await jq.copyText(claimMessage(b, prog, c));
                UI.toast(r && r.ok ? `Claim message copied. Paste it into a message to ${b.sponsor}.` : 'Could not copy to the clipboard.', { kind: r && r.ok ? 'good' : 'error' });
              },
            },
          }, 'Copy claim message') : null,
          c.status !== 'delivered' ? h('button.btn.btn-small', {
            type: 'button', on: { click: () => { c.status = 'delivered'; c.deliveredAt = Date.now(); a.commit({ hero: false }); } },
          }, 'Mark delivered') : null))) : null,
        h('div.btn-row',
          h('button.btn.btn-small.btn-ghost', {
            type: 'button',
            on: {
              click: () => {
                editing = b.id;
                title.value = b.title;
                reward.value = b.reward;
                sponsor.value = b.sponsor || '';
                type.value = b.type;
                count.value = b.count;
                repeat.checked = !!b.repeat;
                submitBtn.textContent = 'Save changes';
                formTitle.textContent = 'Edit bounty';
                cancelBtn.hidden = false;
                form.scrollIntoView({ block: 'start' });
                title.focus();
              },
            },
          }, 'Edit'),
          UI.twoStep('Delete', 'Click again to delete', () => {
            d.bounties = d.bounties.filter((x) => x.id !== b.id);
            d.claims = d.claims.filter((x) => x.bountyId !== b.id);
            if (editing === b.id) resetForm();
            a.commit({ hero: false });
            UI.toast('Bounty deleted.');
          }, 'btn-ghost')));
    }

    function update() {
      const bs = App().data.bounties.slice().sort((x, y) => x.createdAt - y.createdAt);
      UI.replace(list, bs.length ? bs.map(bountyCard) : h('div.empty', 'No bounties yet. Post one below, like "$5 coffee for every interview", sponsored by a friend or by future you.'));
    }

    return { root, update };
  }

  // ================================================================== VAULT
  function buildVault() {
    const root = h('section.tabpanel');
    const summary = h('p.muted');
    const grid = h('div.relics');
    UI.append(root, [
      header('Relic vault', 'Relics drop from deeds and first level clears. Interviews always drop something rare or better, offers drop the crown, and rejections forge armour.'),
      summary,
      grid,
    ]);
    function update() {
      const have = C.owned(App().data.deeds);
      summary.textContent = `${Object.keys(have).length} of ${C.ITEMS.length} relics found.`;
      const items = C.ITEMS.slice().sort((x, y) => C.RARITY_ORDER.indexOf(x.r) - C.RARITY_ORDER.indexOf(y.r));
      UI.replace(grid, items.map((it) => {
        const n = have[it.id] || 0;
        const inner = [
          n > 1 ? h('em', `\u00d7${n}`) : null,
          UI.icon(it.i, '', `var(--${it.r})`),
          h('b', n ? it.n : 'Undiscovered'),
          h('span', { style: { color: `var(--${it.r})` } }, it.r),
        ];
        return n
          ? h('button.relic', { type: 'button', title: it.f, on: { click: () => App().showLoot(it.id, '', true) } }, inner)
          : h('div.relic.locked', { title: 'Not yet found' }, inner);
      }));
    }
    return { root, update };
  }

  // ================================================================== RESUME FORGE
  function buildForge() {
    const root = h('section.tabpanel');
    const forge = { questId: '', description: '', result: null, savedFor: null };
    const resumeCard = h('div.card');
    const targetCard = h('div.card');
    const resultCard = h('div.card', { hidden: true });
    const questSel = h('select');
    const desc = h('textarea', { rows: 5, maxLength: 30000, placeholder: 'Paste the job description here for a much better match (optional).' });
    const resumeText = h('textarea.resume-text', { rows: 12, maxLength: 60000, spellcheck: false, 'aria-label': 'Resume text' });
    let progressEl = null;

    resumeText.addEventListener('input', () => {
      const d = App().data;
      if (!d.resume) d.resume = { fileName: 'typed resume', text: '', loadedAt: Date.now() };
      d.resume.text = resumeText.value;
      App().touch();
    });
    questSel.addEventListener('change', () => { forge.questId = questSel.value; renderTarget(); });
    desc.addEventListener('input', () => { forge.description = desc.value; });

    UI.append(root, [
      header('Resume Forge', 'Tailor your real resume and write a cover letter for one quest, then save them as Word files. Claude only rephrases and reorders what is in your resume; it never invents experience.'),
      resumeCard,
      targetCard,
      resultCard,
    ]);

    async function loadResume() {
      const r = await jq.pickResume();
      if (!r || r.cancelled) return;
      if (!r.ok) {
        UI.toast(r.error.message, { kind: 'error' });
        return;
      }
      App().data.resume = { fileName: r.fileName, text: r.text, loadedAt: Date.now() };
      App().commit({ hero: false });
      UI.toast(`Loaded ${r.fileName}. Check the text below and fix anything that came out garbled.`, { kind: 'good' });
    }

    function renderResume() {
      const d = App().data;
      const r = d.resume;
      if (document.activeElement !== resumeText) resumeText.value = r ? r.text : '';
      UI.replace(resumeCard,
        h('div.card-head',
          h('div', h('h3', 'Your resume'), h('div.small.muted', r ? `${r.fileName} \u00b7 loaded ${UI.fmtDate(r.loadedAt)}` : 'Load a .docx or .pdf file.')),
          h('button.btn', { type: 'button', on: { click: loadResume } }, r ? 'Load a different file' : 'Load resume')),
        r ? resumeText : h('div.empty', 'No resume loaded yet.'),
        r ? h('div.hint', 'This text is what Claude reads. Edits save automatically. It is sent to Claude only when you tailor or write a letter, never to web search.') : null);
    }

    function questPosting(q) {
      const p = q && q.postingId ? App().data.board.find((x) => x.id === q.postingId) : null;
      return {
        title: q ? (q.role || (p && p.title) || '') : '',
        company: q ? q.company : '',
        location: p ? p.location : '',
        summary: p ? p.summary : '',
        url: q ? q.url : '',
        description: forge.description,
      };
    }

    function renderTarget() {
      const a = App();
      const d = a.data;
      const qs = d.quests.filter((q) => q.stage !== 'rejected');
      const keep = forge.questId;
      UI.replace(questSel, h('option', { value: '' }, qs.length ? 'Choose a quest…' : 'No quests yet'),
        qs.map((q) => h('option', { value: q.id }, q.role ? `${q.company} \u2014 ${q.role}` : q.company)));
      questSel.value = qs.some((q) => q.id === keep) ? keep : '';
      forge.questId = questSel.value;
      if (document.activeElement !== desc) desc.value = forge.description;

      const busyOp = a.busy.tailor ? 'tailor' : a.busy.cover ? 'cover' : null;
      const reasons = [];
      if (!a.hasKey) reasons.push('add your API key in Settings');
      if (!d.resume || (d.resume.text || '').trim().length < 40) reasons.push('load your resume');
      if (!forge.questId) reasons.push('choose a quest');
      const can = !reasons.length && !busyOp;
      const info = C.MODEL_INFO[d.settings.model] || C.MODEL_INFO['claude-sonnet-5-5'];
      progressEl = busyOp ? spinnerLine(a.progress[busyOp] || 'Working…') : null;
      UI.replace(targetCard,
        h('h3', 'Target quest'),
        UI.field('Quest', questSel),
        UI.field('Job description', desc),
        h('div.btn-row',
          h('button.btn.btn-primary', { type: 'button', disabled: !can, on: { click: () => run('tailor') } }, UI.icon('hammer'), 'Tailor resume'),
          h('button.btn.btn-primary', { type: 'button', disabled: !can, on: { click: () => run('cover') } }, UI.icon('scroll'), 'Write cover letter'),
          busyOp ? h('button.btn', { type: 'button', on: { click: () => a.cancelClaude() } }, 'Cancel') : null),
        progressEl,
        reasons.length && !busyOp ? h('div.small.muted', `To use the forge: ${reasons.join(', ')}.`) : null,
        h('div.hint', `${info.name} \u00b7 ${info.tailor}, ${info.cover} (estimates).`));
    }

    async function run(kind) {
      const a = App();
      const d = a.data;
      const q = a.findQuest(forge.questId);
      if (!q || !d.resume) return;
      a.busy[kind] = true;
      a.progress[kind] = 'Starting…';
      forge.result = null;
      update();
      const args = { resumeText: d.resume.text, posting: questPosting(q), model: d.settings.model };
      let res;
      try {
        res = kind === 'tailor' ? await jq.tailorResume(args) : await jq.coverLetter({ ...args, heroName: d.hero.name });
      } catch (err) {
        res = { ok: false, error: { message: String(err && err.message) } };
      }
      a.busy[kind] = false;
      a.progress[kind] = '';
      if (a.data !== d) return; // the player switched saves meanwhile
      if (!res || !res.ok) {
        const e = (res && res.error) || {};
        if (e.code !== 'cancelled') UI.toast(e.message || 'Claude could not finish that.', { kind: 'error' });
        if (e.code === 'auth' || e.code === 'no_key') a.refreshKey();
        update();
        return;
      }
      forge.result = { kind: kind === 'tailor' ? 'resume' : 'cover', data: res.data, questId: q.id, cost: res.cost, savedFile: null, deedLogged: false };
      update();
      resultCard.scrollIntoView({ block: 'start' });
    }

    function resumePreview(r) {
      return h('div.doc-preview',
        r.name ? h('div.doc-name', r.name) : null,
        r.contact ? h('div.doc-contact', r.contact) : null,
        r.summary ? [h('h4', 'Summary'), h('p', r.summary)] : null,
        r.skills && r.skills.length ? [h('h4', 'Skills'), h('p', r.skills.join('  \u2022  '))] : null,
        r.experience && r.experience.length ? [h('h4', 'Experience'), r.experience.map((j) => [
          h('div.job', h('div', j.title, j.org ? ` \u2014 ${j.org}` : ''), h('span', j.dates || '')),
          j.bullets && j.bullets.length ? h('ul', j.bullets.map((b) => h('li', b))) : null,
        ])] : null,
        r.education && r.education.length ? [h('h4', 'Education'), r.education.map((e) => h('p', e))] : null,
        r.extras && r.extras.length ? [h('h4', 'Additional'), h('ul', r.extras.map((e) => h('li', e)))] : null);
    }

    function coverPreview(c) {
      return h('div.doc-preview',
        h('p', new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })),
        c.greeting ? h('p', c.greeting) : null,
        (c.paragraphs || []).map((p) => h('p', p)),
        String(c.signoff || '').split(/\n+/).filter(Boolean).map((l) => h('p', { style: { margin: '0' } }, l)));
    }

    async function saveDoc() {
      const a = App();
      const r = forge.result;
      const q = a.findQuest(r.questId);
      const company = q ? q.company : 'Job';
      const who = (r.kind === 'resume' && r.data.name) || a.data.hero.name;
      const suggestedName = `${who} - ${company} - ${r.kind === 'resume' ? 'Resume' : 'Cover letter'}`;
      const res = await jq.saveDocx({ suggestedName, doc: { kind: r.kind, data: r.data } });
      if (!res || res.cancelled) return;
      if (!res.ok) {
        UI.toast(res.error.message, { kind: 'error' });
        return;
      }
      r.savedFile = res.fileName;
      if (q) {
        q.docs.push({ kind: r.kind, fileName: res.fileName, at: Date.now() });
        q.updatedAt = Date.now();
      }
      a.commit({ hero: false });
      UI.toast(`Saved ${res.fileName}.`, { kind: 'good' });
    }

    function renderResult() {
      const r = forge.result;
      resultCard.hidden = !r;
      if (!r) return;
      const a = App();
      const q = a.findQuest(r.questId);
      UI.replace(resultCard,
        h('div.card-head',
          h('h3', r.kind === 'resume' ? 'Tailored resume' : 'Cover letter'),
          q ? h('span.chip', q.company) : null),
        h('div.notice.notice-warn', 'Read it through before you send it. Make sure every line is true for you.'),
        r.kind === 'resume' ? resumePreview(r.data) : coverPreview(r.data),
        h('div.btn-row',
          h('button.btn.btn-primary', { type: 'button', on: { click: saveDoc } }, UI.icon('save'), r.savedFile ? 'Save another copy' : 'Save as .docx'),
          r.savedFile && !r.deedLogged ? h('button.btn', {
            type: 'button',
            on: {
              click: () => {
                r.deedLogged = true;
                a.addDeed('tailor', { questId: r.questId, note: q ? q.company : '' });
                a.commit();
              },
            },
          }, 'Log deed: tailored a resume +10 XP') : null,
          h('button.btn.btn-ghost', { type: 'button', on: { click: () => { forge.result = null; update(); } } }, 'Discard')),
        r.savedFile ? h('div.small.ok-text', `Saved as ${r.savedFile}.`) : null,
        Number.isFinite(r.cost) ? h('div.hint', `This draft cost about $${r.cost.toFixed(2)} (estimate).`) : null);
    }

    function update() {
      renderResume();
      renderTarget();
      renderResult();
    }

    function progress(op) {
      if ((op !== 'tailor' && op !== 'cover') || !progressEl) return;
      progressEl.lastChild.textContent = App().progress[op] || 'Working…';
    }

    return { root, update, progress };
  }

  // ================================================================== SETTINGS
  function buildSettings() {
    const root = h('section.tabpanel');
    const keyCard = h('div.card');
    const modelCard = h('div.card');
    const audioCard = h('div.card');
    const savesCard = h('div.card');
    const heroCard = h('div.card');
    const aboutCard = h('div.card');
    const keyInput = h('input', { type: 'password', placeholder: 'sk-ant-…', autocomplete: 'off', spellcheck: false, maxLength: 300, 'aria-label': 'Anthropic API key' });
    const keyMsg = h('div.small', { role: 'status' });
    let backups = null;

    UI.append(root, [header('Settings'), keyCard, modelCard, audioCard, savesCard, heroCard, aboutCard]);

    async function saveKey() {
      keyMsg.className = 'small';
      keyMsg.textContent = '';
      const r = await jq.setApiKey(keyInput.value);
      if (!r || !r.ok) {
        keyMsg.className = 'small error-text';
        keyMsg.textContent = (r && r.error && r.error.message) || 'Could not save the key.';
        return;
      }
      keyInput.value = '';
      keyMsg.className = 'small ok-text';
      keyMsg.textContent = 'Key saved and encrypted. Testing it…';
      await App().refreshKey();
      testKey();
    }
    async function testKey() {
      keyMsg.className = 'small';
      keyMsg.textContent = 'Testing the key…';
      const r = await jq.testApiKey();
      if (r && r.ok) {
        keyMsg.className = 'small ok-text';
        const m = r.models || [];
        keyMsg.textContent = m.length ? 'The key works. Claude is ready to scout.' : 'The key works, but the Claude models this game uses were not listed for it. Scouting may fail.';
      } else {
        keyMsg.className = 'small error-text';
        keyMsg.textContent = (r && r.error && r.error.message) || 'The key test failed.';
      }
    }
    async function clearKey() {
      const r = await jq.clearApiKey();
      if (r && r.ok) {
        keyMsg.className = 'small';
        keyMsg.textContent = 'Key removed from this computer.';
        App().refreshKey();
      } else {
        UI.toast((r && r.error && r.error.message) || 'Could not remove the key.', { kind: 'error' });
      }
    }

    function renderKey() {
      const a = App();
      UI.replace(keyCard,
        h('div.card-head', h('h3', 'Claude API key'),
          a.hasKey ? h('span.chip.chip-good', 'Saved, encrypted') : h('span.chip', 'Not set')),
        h('p.small.muted', 'Job scouting, resume tailoring and cover letters use your own Anthropic API key, billed pay-as-you-go to your Anthropic account. The key is encrypted with your Windows login and never goes into save files.'),
        h('ol.steps-list',
          h('li', 'Go to console.anthropic.com and sign in or create an account (it is separate from claude.ai).'),
          h('li', 'Under Billing, add a few dollars of credit. A scout costs cents.'),
          h('li', 'Under API keys, create a key, copy it, and paste it below.')),
        h('div.btn-row', h('button.btn.btn-small', { type: 'button', on: { click: () => openLink('https://console.anthropic.com/settings/keys') } }, UI.icon('external'), 'Open console.anthropic.com')),
        h('form', { noValidate: true, on: { submit: (e) => { e.preventDefault(); saveKey(); } } },
          h('div.stack',
            UI.field(a.hasKey ? 'Replace the key' : 'Paste your key', keyInput),
            h('div.btn-row',
              h('button.btn.btn-primary', { type: 'submit' }, 'Save key'),
              a.hasKey ? h('button.btn', { type: 'button', on: { click: testKey } }, 'Test key') : null,
              a.hasKey ? UI.twoStep('Remove key', 'Click again to remove', clearKey, 'btn-ghost') : null))),
        keyMsg);
    }

    function renderModel() {
      const d = App().data;
      const opts = Object.entries(C.MODEL_INFO).map(([id, info]) => {
        const input = h('input', { type: 'radio', name: 'jq-model', value: id, checked: d.settings.model === id });
        input.addEventListener('change', () => {
          if (!input.checked) return;
          d.settings.model = id;
          App().commit({ hero: false });
          UI.toast(`Using ${info.name}.`, { kind: 'good' });
        });
        return h('label.model-opt', input, h('div',
          h('b', info.name), h('div.small.muted', info.note), h('div.est', info.price),
          h('div.est', `${info.scout} \u00b7 ${info.tailor} \u00b7 ${info.cover}`)));
      });
      UI.replace(modelCard,
        h('h3', 'Claude model'),
        h('div.stack', { role: 'radiogroup', 'aria-label': 'Claude model' }, opts),
        h('div.hint', 'Web search costs $10 per 1,000 searches (about $0.01 each), up to 6 per scout. All costs here are estimates: they depend on page sizes and answer length. See your real usage at console.anthropic.com.'));
    }

    function renderAudio() {
      const d = App().data;
      const s = d.settings;
      const mute = h('input', { type: 'checkbox', checked: !!s.muted });
      const music = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(s.musicVolume * 100), 'aria-label': 'Music volume' });
      const sfx = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(s.sfxVolume * 100), 'aria-label': 'Sound effects volume' });
      const tv = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Number.isFinite(s.tv) ? s.tv : 40, 'aria-label': 'TV look' });
      const tvVal = h('span', `${tv.value}%`);
      tv.addEventListener('input', () => { s.tv = Number(tv.value); tvVal.textContent = `${tv.value}%`; App().syncScreen(); App().touch(); });
      const musicVal = h('span', `${music.value}%`);
      const sfxVal = h('span', `${sfx.value}%`);
      const apply = () => {
        s.muted = mute.checked;
        s.musicVolume = Number(music.value) / 100;
        s.sfxVolume = Number(sfx.value) / 100;
        musicVal.textContent = `${music.value}%`;
        sfxVal.textContent = `${sfx.value}%`;
        App().syncAudio();
        App().touch();
      };
      mute.addEventListener('change', apply);
      music.addEventListener('input', apply);
      sfx.addEventListener('input', apply);
      UI.replace(audioCard,
        h('h3', 'Sound'),
        h('label.check', mute, 'Mute all sound (M in game)'),
        h('div.slider-row', h('span', 'Music'), music, musicVal),
        h('div.slider-row', h('span', 'Sound effects'), sfx, sfxVal),
        h('h3', 'Picture'),
        h('div.slider-row', h('span', 'TV look (T in game)'), tv, tvVal));
    }

    async function loadBackups() {
      const a = App();
      const r = await jq.listBackups(a.slot);
      backups = r && r.ok ? r.backups : [];
      renderSaves();
    }

    function applyLoaded(data, message) {
      const a = App();
      a.data = data;
      a.lastSavedAt = Date.now();
      a.dirty = false;
      a.currentZoneId = null;
      a.syncAudio();
      a.syncScreen();
      a.commit({ world: true });
      UI.toast(message, { kind: 'good' });
      loadBackups();
    }

    function renderSaves() {
      const a = App();
      const list = backups === null
        ? h('div.small.muted', 'Loading backups…')
        : backups.length
          ? h('ul.backup-list', backups.map((b) => h('li',
            h('span', `${new Date(b.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} \u00b7 ${Math.max(1, Math.round(b.size / 1024))} KB`),
            h('button.btn.btn-small', {
              type: 'button',
              on: {
                click: async () => {
                  const yes = await UI.confirm({
                    title: 'Restore this backup?',
                    body: `Your current progress in slot ${a.slot} is backed up first, then replaced with the save from ${new Date(b.at).toLocaleString()}.`,
                    ok: 'Restore',
                  });
                  if (!yes) return;
                  await a.saveNow();
                  const r = await jq.restoreBackup(a.slot, b.name);
                  if (!r || !r.ok) { UI.toast((r && r.error && r.error.message) || 'Restore failed.', { kind: 'error' }); return; }
                  applyLoaded(r.data, 'Backup restored.');
                },
              },
            }, 'Restore'))))
          : h('div.small.muted', 'No backups yet. One is made each session and every 10 minutes of play.');
      UI.replace(savesCard,
        h('div.card-head', h('h3', 'Saves'), h('span.chip', `Slot ${a.slot}`)),
        h('p.small.muted', 'Progress saves automatically after every milestone, deed, level clear and settings change. Each slot keeps its 5 newest backups.'),
        h('div.btn-row',
          h('button.btn.btn-primary', { type: 'button', on: { click: () => a.manualSave() } }, UI.icon('save'), 'Save now'),
          h('button.btn', {
            type: 'button',
            on: { click: () => a.toMainMenu() },
          }, 'Switch hero / slot')),
        h('div.section-title', 'Backups'),
        list,
        h('div.section-title', 'Move your save'),
        h('div.btn-row',
          h('button.btn', {
            type: 'button',
            on: {
              click: async () => {
                await a.saveNow();
                const r = await jq.exportSave(a.slot);
                if (!r || r.cancelled) return;
                UI.toast(r.ok ? `Exported to ${r.fileName}.` : r.error.message, { kind: r.ok ? 'good' : 'error' });
              },
            },
          }, 'Export save…'),
          h('button.btn', {
            type: 'button',
            on: {
              click: async () => {
                const yes = await UI.confirm({
                  title: `Import a save into slot ${a.slot}?`,
                  body: 'The file you pick replaces the progress in this slot. Your current progress is kept as a backup first.',
                  ok: 'Choose file…',
                });
                if (!yes) return;
                await a.saveNow();
                const r = await jq.importSave(a.slot);
                if (!r || r.cancelled) return;
                if (!r.ok) { UI.toast(r.error.message, { kind: 'error' }); return; }
                applyLoaded(r.data, `Imported ${r.fileName || 'save'}.`);
              },
            },
          }, 'Import save…'),
          a.mock ? null : h('button.btn.btn-ghost', {
            type: 'button',
            on: { click: async () => { const r = await jq.openSavesFolder(); if (r && !r.ok) UI.toast(r.error.message, { kind: 'error' }); } },
          }, 'Open saves folder')));
    }

    function renderHero() {
      const a = App();
      const hero = a.data.hero;
      const cls = C.CLASSES[hero.cls] || C.CLASSES.knight;
      UI.replace(heroCard,
        h('h3', 'Hero sheet'),
        h('div.small', h('b', hero.name), ` \u00b7 ${cls.name}`),
        h('div.small.muted', `Searching for: ${searchSummary(hero.search).join(' \u00b7 ')}`),
        hero.search.skills ? h('div.small.muted', `Skills: ${hero.search.skills}`) : null,
        hero.search.avoid ? h('div.small.muted', `Avoid: ${hero.search.avoid}`) : null,
        h('div.btn-row', h('button.btn', { type: 'button', on: { click: () => a.openHeroSheet() } }, 'Edit hero sheet')));
    }

    function renderAbout() {
      const a = App();
      const info = a.appInfo || {};
      UI.replace(aboutCard,
        h('h3', 'About'),
        h('div.small.muted', `Job Quest ${info.version || ''}${a.mock ? ' (browser preview)' : ''}`),
        info.savesDir ? h('div.small.muted', 'Saves folder: ', h('span.mono', info.savesDir)) : null,
        h('div.small.muted', 'Apply first, then play. Playing never replaces applying.'));
    }

    function update() {
      renderKey();
      renderModel();
      renderAudio();
      renderSaves();
      renderHero();
      renderAbout();
      loadBackups();
    }

    return { root, update };
  }

  // ================================================================== HERO SHEET (create / edit)
  P.heroForm = function (root, opts) {
    const mode = opts.mode;
    const hero = opts.hero || { name: '', cls: 'knight', search: { roles: '', level: 'any', location: '', workStyle: 'any', skills: '', minSalary: 0, avoid: '' } };
    const s = hero.search || {};
    let cls = C.CLASSES[hero.cls] ? hero.cls : 'knight';

    const name = h('input', { maxLength: 40, value: hero.name || '', placeholder: 'Sir Applies-a-Lot', autocomplete: 'off', required: true });
    const roles = h('input', { maxLength: 300, value: s.roles || '', placeholder: 'Data analyst, business analyst', autocomplete: 'off' });
    const level = UI.select([['any', 'Any level'], ['entry', 'Entry level'], ['mid', 'Mid level'], ['senior', 'Senior']], s.level || 'any');
    const location = h('input', { maxLength: 150, value: s.location || '', placeholder: 'Columbus, OH', autocomplete: 'off' });
    const workStyle = UI.select([['any', 'Any'], ['remote', 'Remote'], ['hybrid', 'Hybrid'], ['onsite', 'On-site']], s.workStyle || 'any');
    const skills = h('textarea', { rows: 3, maxLength: 600, value: s.skills || '', placeholder: 'SQL, Excel, Tableau, customer service' });
    const minSalary = h('input', { type: 'number', min: 0, step: 1000, value: Number(s.minSalary) > 0 ? String(s.minSalary) : '', placeholder: '60000' });
    const avoid = h('input', { maxLength: 300, value: s.avoid || '', placeholder: 'Commission-only sales, night shifts' });
    const err = h('div.small.error-text', { role: 'alert' });

    const cards = C.CLASS_ORDER.map((id) => {
      const k = C.CLASSES[id];
      const input = h('input', { type: 'radio', name: 'jq-class', value: id, checked: id === cls });
      input.addEventListener('change', () => { if (input.checked) cls = id; });
      const art = h('canvas', { width: 96, height: 96, 'aria-hidden': 'true' });
      window.JQApp.registerPreview(art, () => id);
      const pips = (n, max, extra) => h(`div.pips${extra || ''}`, Array.from({ length: max }, (_, i) => h(`i${i < n ? '.on' : ''}`)));
      return h('label.class-card', input, art,
        h('h3', k.name),
        h('div.blurb', k.blurb),
        h('div.stats',
          h('span', 'Hearts'), pips(k.hearts, 6, '.hearts'),
          h('span', 'Speed'), pips(k.speed, 5),
          h('span', 'Power'), pips(k.power, 5),
          h('span', 'Range'), pips(k.range, 5)),
        h('ul.kit',
          h('li', h('b', 'Attack (X/J): '), k.attack),
          h('li', h('b', 'Special (C/K): '), k.special),
          h('li', h('b', 'Passive: '), k.passive)));
    });

    function submit(e) {
      e.preventDefault();
      err.textContent = '';
      const nm = name.value.trim();
      if (!nm) {
        err.textContent = 'Give your hero a name.';
        name.focus();
        return;
      }
      const sal = Math.max(0, Math.round(Number(minSalary.value) || 0)); // 0 = no minimum
      opts.onSubmit({
        ...hero,
        name: nm.slice(0, 40),
        cls,
        search: {
          ...s,
          roles: roles.value.trim(), level: level.value, location: location.value.trim(), workStyle: workStyle.value,
          skills: skills.value.trim(), minSalary: sal, avoid: avoid.value.trim(),
        },
      });
    }

    UI.replace(root, h('form.create-wrap', { noValidate: true, on: { submit } },
      h('div.create-head',
        h('h1', mode === 'edit' ? 'Edit hero sheet' : 'Create your hero'),
        h('div.muted', mode === 'edit' ? 'Changes apply right away.' : 'Your class changes how the side scroller plays. Your search settings drive the job board.')),
      h('div.card', UI.field('Hero name', name, 'Shown in the game. Never sent to web search.')),
      h('div', h('h2', { style: { marginBottom: '10px', fontSize: '17px' } }, 'Choose a class'),
        h('div.class-grid', { role: 'radiogroup', 'aria-label': 'Class' }, cards),
        h('p.small.muted', { style: { marginTop: '8px' } }, 'Every hero: \u2190 \u2192 move, Z (or Space) jump, hold \u2193 to duck, \u2193 + Jump drop down through a platform, X attack, \u2191 + X attack upward, \u2193 + X in the air attack downward (bounces off foes), hold X and let go for a charged attack, E interact, 1\u20134 use hotbar items. The special (C/K) is also each class\u2019s way to dodge.')),
      h('div.card',
        h('h2', { style: { fontSize: '17px' } }, 'What jobs are you hunting?'),
        h('p.small.muted', 'Claude uses these to search for real US postings. Only these settings are sent to web search: never your name or resume.'),
        h('div.create-form',
          UI.field('Roles', roles, 'Job titles you want, separated by commas.'),
          h('div.grid2', UI.field('Level', level), UI.field('Work style', workStyle)),
          UI.field('Location', location, 'City and state, or leave empty for anywhere in the US.'),
          UI.field('Minimum salary (USD per year)', minSalary, 'Optional.'),
          UI.field('Skills', skills),
          UI.field('Avoid', avoid, 'Industries, companies or job types to skip.'))),
      err,
      h('div.create-actions',
        h('button.btn', { type: 'button', on: { click: () => opts.onCancel() } }, mode === 'edit' ? 'Cancel' : 'Back'),
        h('button.btn.btn-primary', { type: 'submit' }, mode === 'edit' ? 'Save hero sheet' : 'Begin the quest'))));
    root.scrollTop = 0;
    name.focus();
  };

  window.JQPanels = P;
})();
