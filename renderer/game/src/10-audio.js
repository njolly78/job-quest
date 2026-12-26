/* ==========================================================================
 * 10-audio.js — WebAudio chiptune: pulse/triangle/noise channels,
 * a tiny step sequencer with procedurally composed themes, and SFX.
 * Audio is created only after the first key press / click (unlock()).
 * ======================================================================== */

const Sound = (function () {
  let ac = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null, duck = null, warpF = null, warp = 1;
  const waves = {};
  const st = { muted: false, music: 0.5, sfx: 0.7 };
  let song = null, songId = null, pos = 0, nextT = 0, wanted = null, resumeAfter = null;
  const songCache = {};

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const warned = new Set();
  function warnOnce(key, err) { if (warned.has(key)) return; warned.add(key); console.warn('[JQGame] audio problem in ' + key, err); }

  function init() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ac = new AC(); } catch (e) { ac = null; return false; }
    master = ac.createGain();
    master.connect(ac.destination);
    duck = ac.createGain(); duck.connect(master);
    warpF = ac.createBiquadFilter(); warpF.type = 'lowpass'; warpF.frequency.value = 20000; warpF.connect(duck);
    musicBus = ac.createGain(); musicBus.connect(warpF);
    sfxBus = ac.createGain(); sfxBus.connect(master);
    // white noise buffer (1 s)
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // pulse waves with NES-like duty cycles
    for (const [name, duty] of [['p12', 0.125], ['p25', 0.25], ['p50', 0.5]]) {
      const n = 48, re = new Float32Array(n), im = new Float32Array(n);
      for (let k = 1; k < n; k++) {
        re[k] = Math.sin(2 * Math.PI * k * duty) / (k * Math.PI);
        im[k] = (1 - Math.cos(2 * Math.PI * k * duty)) / (k * Math.PI);
      }
      waves[name] = ac.createPeriodicWave(re, im);
    }
    applyVolumes();
    return true;
  }

  function applyVolumes() {
    if (!ac) return;
    const now = ac.currentTime;
    master.gain.setTargetAtTime(st.muted ? 0 : 1, now, 0.02);
    musicBus.gain.setTargetAtTime(clamp(st.music, 0, 1) * 0.55, now, 0.05);
    sfxBus.gain.setTargetAtTime(clamp(st.sfx, 0, 1) * 0.7, now, 0.02);
  }

  function unlock() {
    if (!init()) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    if (wanted && wanted !== songId) startSong(wanted);
  }

  function osc(wave, freq, t, dur, vol, bus, o) {
    o = o || {};
    const n = ac.createOscillator();
    if (waves[wave]) n.setPeriodicWave(waves[wave]); else n.type = wave;
    n.frequency.setValueAtTime(freq, t);
    if (o.slide) n.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + (o.slideT || dur));
    if (o.vib) {
      const l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = o.vibRate || 7; lg.gain.value = freq * o.vib;
      l.connect(lg).connect(n.frequency); l.start(t); l.stop(t + dur + 0.05);
    }
    const gn = ac.createGain();
    const a = o.attack != null ? o.attack : 0.004;
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.linearRampToValueAtTime(vol, t + a);
    if (o.sustain) gn.gain.setValueAtTime(vol * o.sustain, t + dur * 0.5);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(gn).connect(bus);
    n.start(t); n.stop(t + dur + 0.03);
  }

  function noise(t, dur, vol, bus, o) {
    o = o || {};
    const s = ac.createBufferSource();
    s.buffer = noiseBuf; s.loop = true;
    s.playbackRate.value = o.rate || 1;
    let node = s;
    if (o.filter) {
      const f = ac.createBiquadFilter();
      f.type = o.filter; f.frequency.setValueAtTime(o.freq || 1000, t);
      if (o.sweep) f.frequency.exponentialRampToValueAtTime(o.sweep, t + dur);
      f.Q.value = o.q || 1;
      node.connect(f); node = f;
    }
    const gn = ac.createGain();
    gn.gain.setValueAtTime(vol, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    node.connect(gn).connect(bus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.03);
  }

  /* ---------------- SFX ---------------- */
  const SFX = {
    jump(t, b) { osc('p25', 280, t, 0.14, 0.22, b, { slide: 620, slideT: 0.1 }); },
    djump(t, b) { osc('p25', 420, t, 0.12, 0.2, b, { slide: 980, slideT: 0.08 }); noise(t, 0.08, 0.08, b, { filter: 'highpass', freq: 3000 }); },
    land(t, b) { noise(t, 0.07, 0.18, b, { filter: 'lowpass', freq: 500 }); },
    coin(t, b) { osc('p50', 988, t, 0.07, 0.16, b); osc('p50', 1319, t + 0.06, 0.22, 0.16, b); },
    hit(t, b) { noise(t, 0.09, 0.3, b, { filter: 'bandpass', freq: 1400, q: 0.8 }); osc('p50', 260, t, 0.08, 0.16, b, { slide: 110 }); },
    hurt(t, b) { osc('p50', 620, t, 0.34, 0.2, b, { slide: 140, vib: 0.06, vibRate: 22 }); },
    kill(t, b) { noise(t, 0.25, 0.25, b, { filter: 'lowpass', freq: 3000, sweep: 300 }); osc('p25', 520, t, 0.2, 0.14, b, { slide: 70 }); },
    sword(t, b) { noise(t, 0.16, 0.3, b, { filter: 'bandpass', freq: 600, sweep: 4200, q: 1.4 }); osc('p12', 300, t, 0.08, 0.08, b, { slide: 900 }); },
    arrow(t, b) { osc('triangle', 1400, t, 0.09, 0.22, b, { slide: 500 }); noise(t, 0.05, 0.1, b, { filter: 'highpass', freq: 4000 }); },
    volley(t, b) { for (let i = 0; i < 3; i++) SFX.arrow(t + i * 0.045, b); },
    dagger(t, b) { osc('p12', 1700, t, 0.05, 0.16, b, { slide: 1100 }); noise(t, 0.05, 0.1, b, { filter: 'highpass', freq: 5000 }); },
    throw(t, b) { osc('p12', 1000, t, 0.12, 0.14, b, { slide: 450 }); noise(t, 0.1, 0.08, b, { filter: 'bandpass', freq: 2500, sweep: 900 }); },
    fireball(t, b) { noise(t, 0.3, 0.25, b, { filter: 'lowpass', freq: 1800, sweep: 200 }); osc('sawtooth', 220, t, 0.22, 0.08, b, { slide: 70 }); },
    punch(t, b) { noise(t, 0.06, 0.25, b, { filter: 'lowpass', freq: 900 }); osc('sine', 140, t, 0.09, 0.3, b, { slide: 55 }); },
    block(t, b) { osc('square', 1250, t, 0.16, 0.08, b); osc('square', 1720, t, 0.12, 0.06, b); noise(t, 0.05, 0.15, b, { filter: 'highpass', freq: 5000 }); },
    blink(t, b) { osc('p25', 300, t, 0.2, 0.16, b, { slide: 1800, vib: 0.03, vibRate: 30 }); },
    dash(t, b) { noise(t, 0.22, 0.25, b, { filter: 'bandpass', freq: 400, sweep: 3000, q: 1.2 }); },
    stamp(t, b) { osc('square', 180, t, 0.06, 0.18, b, { slide: 90 }); noise(t, 0.06, 0.2, b, { filter: 'lowpass', freq: 700 }); },
    gulp(t, b) { osc('p25', 260, t, 0.07, 0.13, b, { slide: 120 }); osc('p25', 170, t + 0.08, 0.09, 0.13, b, { slide: 420 }); }, // (57-hungry.js)
    spit(t, b) { osc('p25', 700, t, 0.1, 0.12, b, { slide: 300 }); },
    coinThrow(t, b) { osc('p50', 1200, t, 0.05, 0.1, b); osc('p50', 900, t + 0.04, 0.05, 0.1, b); },
    checkpoint(t, b) { [72, 76, 79, 84].forEach((m, i) => osc('p25', mtof(m), t + i * 0.06, 0.12, 0.15, b)); },
    // clocking in: the stamp comes down, and the clock's bell
    punchIn(t, b) { noise(t, 0.05, 0.3, b, { filter: 'lowpass', freq: 900 }); osc('square', 92, t, 0.07, 0.16, b, { slide: 50 }); noise(t + 0.07, 0.04, 0.16, b, { filter: 'bandpass', freq: 2400, q: 2 }); [84, 91].forEach((m, i) => { osc('triangle', mtof(m), t + 0.14 + i * 0.09, 0.5, 0.16, b); osc('sine', mtof(m + 12), t + 0.14 + i * 0.09, 0.3, 0.05, b); }); },
    // the wizard's Storm (51-storm.js)
    stoneCast(t, b) { noise(t, 0.16, 0.26, b, { filter: 'lowpass', freq: 700, sweep: 180 }); osc('square', 120, t, 0.12, 0.14, b, { slide: 62 }); },
    stoneHit(t, b) { noise(t, 0.12, 0.3, b, { filter: 'lowpass', freq: 1600, sweep: 240 }); osc('sine', 130, t, 0.13, 0.3, b, { slide: 46 }); noise(t + 0.05, 0.16, 0.1, b, { filter: 'bandpass', freq: 2600, sweep: 900, q: 2 }); },
    boulder(t, b) { noise(t, 0.4, 0.34, b, { filter: 'lowpass', freq: 900, sweep: 90 }); osc('sine', 90, t, 0.3, 0.34, b, { slide: 32 }); noise(t + 0.08, 0.3, 0.12, b, { filter: 'bandpass', freq: 1800, sweep: 500, q: 1.5 }); },
    iceCast(t, b) { noise(t, 0.24, 0.12, b, { filter: 'highpass', freq: 3000, sweep: 6500 }); [88, 95, 100].forEach((m, i) => osc('triangle', mtof(m), t + i * 0.035, 0.18, 0.08, b)); },
    freeze(t, b) { osc('sine', 150, t, 0.14, 0.26, b, { slide: 60 }); noise(t, 0.2, 0.2, b, { filter: 'highpass', freq: 2600, sweep: 7000 }); [91, 98, 103, 110].forEach((m, i) => osc('triangle', mtof(m), t + 0.02 + i * 0.03, 0.3, 0.07, b)); },
    stormBolt(t, b) { noise(t, 0.1, 0.4, b, { filter: 'highpass', freq: 3000 }); noise(t, 0.7, 0.4, b, { filter: 'lowpass', freq: 5000, sweep: 110 }); osc('sawtooth', 1400, t, 0.14, 0.13, b, { slide: 70 }); osc('sine', 80, t + 0.02, 0.4, 0.3, b, { slide: 30 }); },
    meteorFall(t, b) { osc('sawtooth', 900, t, 0.4, 0.06, b, { slide: 160 }); noise(t, 0.42, 0.2, b, { filter: 'bandpass', freq: 2600, sweep: 300, q: 1.2 }); },
    meteorHit(t, b) { noise(t, 0.7, 0.42, b, { filter: 'lowpass', freq: 1500, sweep: 80 }); osc('sine', 100, t, 0.45, 0.4, b, { slide: 26 }); osc('square', 60, t, 0.16, 0.14, b, { slide: 34 }); },
    gust(t, b) { noise(t, 0.3, 0.24, b, { filter: 'bandpass', freq: 500, sweep: 2600, q: 1.4 }); noise(t + 0.08, 0.24, 0.1, b, { filter: 'bandpass', freq: 1800, sweep: 500, q: 2 }); },
    waystone(t, b) { [67, 71, 74, 79, 83, 86].forEach((m, i) => osc('triangle', mtof(m), t + i * 0.04, 0.25, 0.2, b)); },
    warp(t, b) { osc('p25', 180, t, 0.45, 0.14, b, { slide: 2200, vib: 0.04, vibRate: 18 }); noise(t, 0.45, 0.08, b, { filter: 'bandpass', freq: 500, sweep: 6000 }); },
    levelup(t, b) { [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => osc('p50', mtof(m), t + i * 0.055, 0.16, 0.14, b)); },
    loot(t, b) { [84, 88, 91, 96].forEach((m, i) => osc('triangle', mtof(m), t + i * 0.07, 0.35, 0.18, b)); noise(t, 0.3, 0.04, b, { filter: 'highpass', freq: 8000 }); },
    clear(t, b) {
      [[72, 0], [76, 0.1], [79, 0.2], [84, 0.3]].forEach(([m, d]) => { osc('p25', mtof(m), t + d, 0.18, 0.15, b); osc('p50', mtof(m - 12), t + d, 0.18, 0.06, b); });
      osc('p25', mtof(88), t + 0.42, 0.5, 0.16, b, { vib: 0.01 }); osc('triangle', mtof(60), t + 0.42, 0.5, 0.25, b);
    },
    menuMove(t, b) { osc('p50', 880, t, 0.035, 0.08, b); },
    menuSelect(t, b) { osc('p50', 660, t, 0.09, 0.12, b, { slide: 1320 }); },
    pause(t, b) { osc('p50', 988, t, 0.06, 0.1, b); osc('p50', 659, t + 0.07, 0.09, 0.1, b); },
    gate(t, b) { osc('square', 90, t, 0.25, 0.18, b, { slide: 55 }); noise(t, 0.2, 0.18, b, { filter: 'lowpass', freq: 400 }); },
    forge(t, b) { osc('square', 1900, t, 0.22, 0.06, b); osc('triangle', 2550, t, 0.3, 0.12, b); noise(t, 0.08, 0.25, b, { filter: 'highpass', freq: 3000 }); },
    shock(t, b) { noise(t, 0.45, 0.35, b, { filter: 'lowpass', freq: 400, sweep: 80 }); osc('sine', 70, t, 0.35, 0.4, b, { slide: 35 }); },
    roar(t, b) { osc('sawtooth', 95, t, 0.9, 0.16, b, { slide: 55, vib: 0.08, vibRate: 11 }); osc('square', 62, t, 0.9, 0.08, b, { slide: 40 }); noise(t, 0.9, 0.12, b, { filter: 'lowpass', freq: 900, sweep: 200 }); },
    bossHit(t, b) { noise(t, 0.14, 0.32, b, { filter: 'bandpass', freq: 900 }); osc('square', 140, t, 0.12, 0.14, b, { slide: 70 }); },
    clink(t, b) { osc('triangle', 2400, t, 0.08, 0.12, b); osc('square', 3100, t, 0.04, 0.04, b); },
    // an attack bouncing off armor (54-armor.js): a hard knock, then steel ringing on. Nothing else in the game rings
    armor(t, b) { noise(t, 0.04, 0.24, b, { filter: 'highpass', freq: 4500 }); osc('square', 1245, t, 0.05, 0.09, b); osc('triangle', 2489, t, 0.32, 0.16, b, { slide: 2440 }); osc('triangle', 3951, t, 0.2, 0.07, b); },
    bossDie(t, b) {
      for (let i = 0; i < 6; i++) noise(t + i * 0.12, 0.35, 0.3 - i * 0.03, b, { filter: 'lowpass', freq: 2400 - i * 300, sweep: 120 });
      osc('sawtooth', 400, t, 1.2, 0.12, b, { slide: 40 });
    },
    // the opening (77-letgo.js): the loudspeaker while it is still kind, coffee into a mug, somebody's shoes on the carpet
    chime(t, b) { osc('triangle', 784, t, 0.32, 0.2, b); osc('triangle', 1047, t + 0.17, 0.5, 0.2, b); osc('sine', 1568, t + 0.17, 0.4, 0.05, b); },
    pour(t, b) { noise(t, 0.8, 0.09, b, { filter: 'bandpass', freq: 700, sweep: 1700, q: 3 }); for (let i = 0; i < 7; i++) osc('sine', 380 + i * 45, t + 0.05 + i * 0.1, 0.06, 0.06, b, { slide: 520 + i * 60 }); },
    clap(t, b) { noise(t, 0.03, 0.06 + 0.05 * Math.random(), b, { filter: 'bandpass', freq: 1300 + 900 * Math.random(), q: 2 }); }, // one pair of hands
    murmur(t, b) { osc('triangle', 300 + (Math.floor(t * 9) % 4) * 28, t, 0.07, 0.11, b); }, // a letter of it, kind and then not
    bark(t, b) { osc('square', 196, t, 0.05, 0.05, b); noise(t, 0.03, 0.03, b, { filter: 'bandpass', freq: 1800, q: 3 }); },
    step(t, b) { noise(t, 0.05, 0.12, b, { filter: 'lowpass', freq: 420 }); osc('sine', 110, t, 0.05, 0.1, b, { slide: 70 }); },
    ring(t, b) { for (let i = 0; i < 6; i++) osc('p50', i % 2 ? 1480 : 1760, t + i * 0.045, 0.045, 0.08, b); },
    boo(t, b) { osc('triangle', 520, t, 0.6, 0.2, b, { slide: 300, vib: 0.05, vibRate: 6 }); },
    thunder(t, b) { noise(t, 1.4, 0.35, b, { filter: 'lowpass', freq: 600, sweep: 60 }); },
    portcullis(t, b) { for (let i = 0; i < 8; i++) noise(t + i * 0.05, 0.04, 0.15, b, { filter: 'bandpass', freq: 1800 }); osc('square', 70, t + 0.4, 0.2, 0.15, b); },
    rest(t, b) { [60, 64, 67, 72].forEach((m, i) => osc('triangle', mtof(m), t + i * 0.12, 0.6, 0.18, b)); },
    gulp(t, b) { [0, 0.13, 0.26].forEach((k, i) => osc('sine', 250 + i * 50, t + k, 0.09, 0.26, b, { slide: 430 + i * 60 })); },
    vend(t, b) { osc('square', 55, t, 0.28, 0.12, b); noise(t + 0.3, 0.09, 0.32, b, { filter: 'lowpass', freq: 700 }); osc('triangle', 130, t + 0.3, 0.14, 0.24, b, { slide: 60 }); osc('p50', 1319, t + 0.5, 0.2, 0.12, b); },
    tube(t, b) { noise(t, 0.45, 0.2, b, { filter: 'bandpass', freq: 900 }); osc('sine', 180, t, 0.4, 0.16, b, { slide: 620 }); osc('triangle', 210, t + 0.45, 0.1, 0.22, b, { slide: 90 }); },
    dummy(t, b) { noise(t, 0.07, 0.22, b, { filter: 'lowpass', freq: 1200 }); osc('triangle', 300, t, 0.06, 0.12, b, { slide: 200 }); },
    wind(t, b) { noise(t, 1.2, 0.08, b, { filter: 'bandpass', freq: 500, sweep: 1400, q: 2 }); },
    summon(t, b) { osc('p25', 200, t, 0.5, 0.12, b, { slide: 800, vib: 0.1, vibRate: 14 }); },
    /* ---- Revision 2 ---- */
    fwip(t, b) { noise(t, 0.12, 0.16, b, { filter: 'bandpass', freq: 2400, sweep: 500, q: 1.5 }); osc('p12', 700, t, 0.08, 0.06, b, { slide: 260 }); },
    shadowflip(t, b) { noise(t, 0.2, 0.18, b, { filter: 'bandpass', freq: 600, sweep: 3200, q: 2 }); osc('p25', 520, t, 0.12, 0.12, b, { slide: 1300 }); },
    backflip(t, b) { noise(t, 0.18, 0.18, b, { filter: 'bandpass', freq: 3000, sweep: 700, q: 1.4 }); osc('p25', 900, t, 0.14, 0.12, b, { slide: 400 }); },
    sand(t, b) { noise(t, 0.4, 0.14, b, { filter: 'lowpass', freq: 900, sweep: 200 }); },
    crack(t, b) { osc('square', 1500, t, 0.08, 0.08, b); noise(t, 0.09, 0.22, b, { filter: 'highpass', freq: 2500 }); osc('square', 900, t + 0.03, 0.06, 0.06, b, { slide: 600 }); },
    guardBreak(t, b) {
      noise(t, 0.35, 0.35, b, { filter: 'bandpass', freq: 1800, sweep: 300, q: 0.7 });
      osc('square', 1300, t, 0.1, 0.12, b, { slide: 400 }); osc('sawtooth', 220, t + 0.04, 0.4, 0.12, b, { slide: 60 });
      [0.12, 0.2, 0.28].forEach((d, i) => osc('triangle', 2200 - i * 400, t + d, 0.06, 0.06, b));
    },
    web(t, b) { noise(t, 0.2, 0.12, b, { filter: 'bandpass', freq: 1200, sweep: 600, q: 3 }); osc('triangle', 300, t, 0.15, 0.08, b, { slide: 180 }); },
    tally(t, b) { osc('p50', 1568, t, 0.03, 0.07, b); },
    starStamp(t, b) { osc('sine', 120, t, 0.12, 0.35, b, { slide: 50 }); noise(t, 0.08, 0.25, b, { filter: 'lowpass', freq: 1200 }); [84, 91].forEach((m, i) => osc('p25', mtof(m), t + 0.05 + i * 0.06, 0.2, 0.12, b)); },
    whoosh(t, b) { noise(t, 0.45, 0.25, b, { filter: 'bandpass', freq: 300, sweep: 4000, q: 1.1 }); osc('p25', 160, t, 0.3, 0.1, b, { slide: 900 }); },
    chant(t, b) { for (let i = 0; i < 4; i++) osc('triangle', 196 * Math.pow(1.122, i), t + i * 0.22, 0.3, 0.1, b, { vib: 0.04, vibRate: 5, attack: 0.05 }); osc('p12', 98, t, 1, 0.05, b, { slide: 150, attack: 0.2 }); },
    ripple(t, b) { osc('sine', 600, t, 0.7, 0.2, b, { slide: 120, vib: 0.08, vibRate: 9 }); osc('p12', 300, t, 0.7, 0.06, b, { slide: 80 }); },
    rumble(t, b) { noise(t, 0.6, 0.18, b, { filter: 'lowpass', freq: 220, sweep: 120 }); },
    shatter(t, b) { noise(t, 0.22, 0.22, b, { filter: 'highpass', freq: 2200, sweep: 6000 }); osc('triangle', 1900, t, 0.06, 0.06, b, { slide: 1200 }); },
    sizzle(t, b) { noise(t, 0.3, 0.12, b, { filter: 'highpass', freq: 4500 }); },
    zap(t, b) { noise(t, 0.5, 0.35, b, { filter: 'lowpass', freq: 5000, sweep: 200 }); osc('sawtooth', 1200, t, 0.12, 0.12, b, { slide: 90 }); },
    crackle(t, b) { for (let i = 0; i < 5; i++) noise(t + i * 0.08, 0.03, 0.08, b, { filter: 'highpass', freq: 5000 }); },
    hiss(t, b) { noise(t, 0.6, 0.06, b, { filter: 'highpass', freq: 3500, sweep: 6000 }); },
    gas(t, b) { noise(t, 0.6, 0.18, b, { filter: 'bandpass', freq: 700, sweep: 1600, q: 0.8 }); },
    click(t, b) { osc('square', 1800, t, 0.025, 0.06, b); },
    spikes(t, b) { noise(t, 0.08, 0.2, b, { filter: 'highpass', freq: 3000 }); osc('square', 600, t, 0.06, 0.08, b, { slide: 1200 }); },
    flame(t, b) { noise(t, 0.55, 0.22, b, { filter: 'lowpass', freq: 1400, sweep: 500 }); },
    swoosh(t, b) { noise(t, 0.2, 0.1, b, { filter: 'bandpass', freq: 900, sweep: 300, q: 2 }); },
    crumble(t, b) { for (let i = 0; i < 4; i++) noise(t + i * 0.07, 0.06, 0.12, b, { filter: 'lowpass', freq: 800 }); },
    blub(t, b) { osc('sine', 260, t, 0.1, 0.15, b, { slide: 520 }); osc('sine', 300, t + 0.12, 0.08, 0.1, b, { slide: 600 }); },
    bite(t, b) { osc('square', 300, t, 0.05, 0.16, b, { slide: 120 }); noise(t, 0.05, 0.25, b, { filter: 'lowpass', freq: 1500 }); },
    // the Buzzword Bat's wind-up before a swoop (2026-12-19): two short rising squeaks
    screech(t, b) { osc('square', 1400, t, 0.06, 0.07, b, { slide: 2100 }); osc('square', 1600, t + 0.09, 0.08, 0.07, b, { slide: 2600 }); },
    rattle(t, b) { for (let i = 0; i < 6; i++) osc('square', i % 2 ? 260 : 220, t + i * 0.04, 0.03, 0.08, b); },
    skitter(t, b) { for (let i = 0; i < 6; i++) noise(t + i * 0.035, 0.02, 0.08, b, { filter: 'highpass', freq: 3500 }); },
    envelope(t, b) { for (let i = 0; i < 3; i++) osc('p25', 880 + i * 220, t + i * 0.05, 0.05, 0.08, b, { slide: 600 }); },
    rune(t, b) { osc('triangle', 440, t, 0.3, 0.1, b, { slide: 660, vib: 0.05, vibRate: 10 }); },
    boom(t, b) { noise(t, 0.3, 0.3, b, { filter: 'lowpass', freq: 1200, sweep: 120 }); osc('sine', 110, t, 0.2, 0.25, b, { slide: 40 }); },
    unlock(t, b) { [67, 72, 76, 79, 84].forEach((m, i) => osc('p25', mtof(m), t + i * 0.07, 0.2, 0.14, b)); osc('triangle', mtof(48), t + 0.3, 0.5, 0.2, b); },
    mapStep(t, b) { osc('p50', 520, t, 0.03, 0.06, b); },
    // a charge attack is ready (2026-12-22): a bright two-note ping
    chargeReady(t, b) { osc('p25', 1320, t, 0.05, 0.1, b); osc('triangle', 1980, t + 0.05, 0.14, 0.14, b); },
    regain(t, b) { osc('p25', 200, t, 0.8, 0.1, b, { slide: 600 }); noise(t, 0.6, 0.06, b, { filter: 'bandpass', freq: 400, sweep: 1500 }); },
  };

  function sfx(name) {
    if (!ac || st.muted || ac.state !== 'running') return;
    const f = SFX[name];
    if (f) { try { f(ac.currentTime + 0.005, sfxBus); } catch (e) { warnOnce('sfx ' + name, e); } }
  }

  /* ---------------- music composition ---------------- */
  const SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11], phrygdom: [0, 1, 4, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
    mixo: [0, 2, 4, 5, 7, 9, 10],
  };
  const RHYTHMS = [
    [4, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0],
    [2, 0, 2, 0, 4, 0, 0, 0, 2, 0, 2, 0, 4, 0, 0, 0],
    [3, 0, 0, 1, 4, 0, 0, 0, 3, 0, 0, 1, 4, 0, 0, 0],
    [2, 0, 2, 0, 2, 0, 2, 0, 6, 0, 0, 0, 0, 0, 2, 0],
    [6, 0, 0, 0, 0, 0, 2, 0, 4, 0, 0, 0, 4, 0, 0, 0],
    [2, 0, 1, 1, 2, 0, 2, 0, 4, 0, 0, 0, 2, 0, 2, 0],
    [3, 0, 0, 3, 0, 0, 2, 0, 4, 0, 0, 0, 4, 0, 0, 0],
    [1, 1, 2, 0, 2, 0, 2, 0, 8, 0, 0, 0, 0, 0, 0, 0],
  ];
  const SONG_DEFS = {
    title: { seed: 11, bpm: 116, root: 60, scale: 'major', prog: [0, 5, 3, 4, 0, 5, 3, 4], lead: 'p25', bass: 'eighths', drums: 'march', arp: true },
    forest: { seed: 21, bpm: 122, root: 60, scale: 'major', prog: [0, 4, 5, 3, 0, 4, 3, 4], lead: 'p25', bass: 'eighths', drums: 'march' },
    caves: { seed: 33, bpm: 92, root: 57, scale: 'minor', prog: [0, 5, 6, 0, 0, 5, 3, 4], lead: 'p12', bass: 'pulse', drums: 'soft', arp: true, echo: true },
    desert: { seed: 47, bpm: 104, root: 62, scale: 'phrygdom', prog: [0, 0, 1, 0, 0, 6, 1, 0], lead: 'p50', bass: 'pulse', drums: 'shuffle', swing: 0.1 },
    snow: { seed: 52, bpm: 96, root: 64, scale: 'lydian', prog: [0, 1, 0, 1, 3, 4, 0, 0], lead: 'triangle', bass: 'pulse', drums: 'soft', arp: true, echo: true },
    swamp: { seed: 68, bpm: 98, root: 55, scale: 'dorian', prog: [0, 3, 0, 3, 6, 3, 4, 0], lead: 'p12', bass: 'walk', drums: 'shuffle', swing: 0.22 },
    sky: { seed: 75, bpm: 132, root: 65, scale: 'lydian', prog: [0, 1, 4, 0, 3, 4, 5, 4], lead: 'p25', bass: 'eighths', drums: 'rock', arp: true },
    // Unemployment Hell (the standalone campaign): slow, low and a little ominous, with an office-muzak echo
    hell: { seed: 141, bpm: 86, root: 52, scale: 'harmonic', prog: [0, 6, 5, 4, 0, 6, 3, 4], lead: 'p12', bass: 'pulse', drums: 'soft', echo: true },
    autumn: { seed: 89, bpm: 108, root: 59, scale: 'minor', prog: [0, 5, 2, 6, 0, 5, 3, 4], lead: 'p50', bass: 'walk', drums: 'march' },
    boss: { seed: 97, bpm: 152, root: 57, scale: 'harmonic', prog: [0, 0, 5, 4, 0, 0, 5, 4], lead: 'p50', bass: 'boss', drums: 'boss', arp: true },
    finale: { seed: 105, bpm: 126, root: 60, scale: 'major', prog: [0, 3, 4, 0, 5, 3, 4, 0], lead: 'p25', bass: 'eighths', drums: 'march', arp: true, harmony: true },
    map: { seed: 127, bpm: 110, root: 62, scale: 'mixo', prog: [0, 3, 4, 0, 5, 3, 6, 4], lead: 'p25', bass: 'walk', drums: 'march', arp: true },
    // an ordinary office, before all of it (77-letgo.js): one little tune, and fewer to play it as the desks empty
    office: { seed: 159, bpm: 108, root: 60, scale: 'major', prog: [0, 5, 1, 4, 0, 5, 1, 4], lead: 'triangle', bass: 'walk', drums: 'shuffle', swing: 0.16, arp: true },
    office2: { seed: 159, bpm: 92, root: 60, scale: 'major', prog: [0, 5, 1, 4, 0, 5, 1, 4], lead: 'triangle', bass: 'pulse', drums: 'none', swing: 0.16 },
    office3: { seed: 159, bpm: 72, root: 57, scale: 'minor', prog: [0, 5, 1, 4, 0, 5, 1, 4], lead: 'triangle', bass: 'none', drums: 'none', echo: true },
    forge: { seed: 113, bpm: 100, root: 57, scale: 'mixo', prog: [0, 6, 3, 0, 0, 6, 4, 0], lead: 'p50', bass: 'pulse', drums: 'anvil' },
  };

  function compose(def) {
    const rng = makeRng(def.seed * 7919 + 1);
    const sc = SCALES[def.scale];
    const deg2m = (d) => def.root + 12 * Math.floor(d / 7) + sc[((d % 7) + 7) % 7];
    const bars = def.prog.length, total = bars * 16;
    const ev = Array.from({ length: total }, () => []);
    const add = (step, e) => { if (step >= 0 && step < total) ev[step].push(e); };

    // --- melody: phrase structure A A' B C A A' B' End
    const rA = RHYTHMS[rng.int(0, RHYTHMS.length - 1)];
    let rB = RHYTHMS[rng.int(0, RHYTHMS.length - 1)];
    if (rB === rA) rB = RHYTHMS[(RHYTHMS.indexOf(rA) + 3) % RHYTHMS.length];
    const plan = ['A', 'A2', 'B', 'C', 'A', 'A2', 'B2', 'E'];
    const memo = {};
    let prev = 9;
    const genBar = (barIdx, rhythm, endOnTonic) => {
      const chordRoot = def.prog[barIdx];
      const tones = [chordRoot, chordRoot + 2, chordRoot + 4];
      const notes = [];
      for (let s = 0; s < 16; s++) {
        const d = rhythm[s]; if (!d) continue;
        let deg;
        if (s % 8 === 0) {
          // strong beat: nearest chord tone (octave-shifted) to prev
          let best = 9, bd = 99;
          for (const tn of tones) for (const o of [0, 7, 14]) {
            const c = tn + o, dist = Math.abs(c - prev) + rng.next() * 2.5;
            if (c >= 6 && c <= 16 && dist < bd) { bd = dist; best = c; }
          }
          deg = best;
        } else {
          const r = rng.next();
          deg = prev + (r < 0.36 ? 1 : r < 0.72 ? -1 : r < 0.86 ? 2 : r < 0.95 ? -2 : 0);
        }
        deg = clamp(deg, 6, 16);
        notes.push([s, deg, d]);
        prev = deg;
      }
      if (endOnTonic && notes.length) { const last = notes[notes.length - 1]; last[1] = prev > 10 ? 14 : 7; }
      return notes;
    };
    plan.forEach((p, bar) => {
      let notes;
      if (p === 'A' && memo.A) notes = memo.A;
      else if (p === 'A2' && memo.A2) notes = memo.A2;
      else if (p === 'A') notes = memo.A = genBar(bar, rA, false);
      else if (p === 'A2') { notes = memo.A.map((n) => n.slice()); const tail = genBar(bar, rA, false); for (let i = Math.max(0, notes.length - 2); i < notes.length; i++) if (tail[i]) notes[i][1] = tail[i][1]; memo.A2 = notes; }
      else if (p === 'B') notes = memo.B = genBar(bar, rB, false);
      else if (p === 'B2') { notes = memo.B.map((n) => [n[0], n[1] + 1, n[2]]); }
      else if (p === 'C') notes = genBar(bar, RHYTHMS[(RHYTHMS.indexOf(rB) + 1) % RHYTHMS.length], false);
      else notes = [[0, 9, 4], [4, 8, 4], [8, 7, 8]];
      for (const [s, deg, d] of notes) {
        const m = deg2m(deg);
        add(bar * 16 + s, { ch: 'lead', m, d, v: 0.13 });
        if (def.harmony) add(bar * 16 + s, { ch: 'harm', m: deg2m(deg - 2), d, v: 0.06 });
        if (def.echo) add(bar * 16 + s + 3, { ch: 'echo', m, d: Math.min(d, 2), v: 0.045 });
      }
    });

    // --- bass, arps, drums per bar
    for (let bar = 0; bar < bars; bar++) {
      const cr = def.prog[bar];
      const rootM = deg2m(cr) - 24, fifthM = deg2m(cr + 4) - 24, thirdM = deg2m(cr + 2) - 24;
      const b0 = bar * 16;
      if (def.bass === 'eighths') for (let s = 0; s < 16; s += 2) add(b0 + s, { ch: 'bass', m: s % 4 === 2 ? rootM + 12 : rootM, d: 2, v: 0.2 });
      else if (def.bass === 'pulse') for (let s = 0; s < 16; s += 4) add(b0 + s, { ch: 'bass', m: s === 8 ? fifthM : rootM, d: 3, v: 0.22 });
      else if (def.bass === 'walk') [rootM, thirdM, fifthM, rootM + 11].forEach((m, i) => add(b0 + i * 4, { ch: 'bass', m, d: 3, v: 0.22 }));
      else if (def.bass === 'boss') for (let s = 0; s < 16; s++) add(b0 + s, { ch: 'bass', m: s % 8 === 6 ? rootM + 12 : rootM, d: 1, v: 0.2 });

      if (def.arp) {
        const arp = [deg2m(cr), deg2m(cr + 2), deg2m(cr + 4), deg2m(cr + 7)];
        for (let s = 0; s < 16; s++) add(b0 + s, { ch: 'arp', m: arp[s % 4] + (def.bass === 'boss' ? 0 : 12), d: 1, v: 0.035 });
      } else {
        add(b0, { ch: 'pad', m: deg2m(cr), d: 8, v: 0.03 }); add(b0, { ch: 'pad', m: deg2m(cr + 2), d: 8, v: 0.03 });
        add(b0 + 8, { ch: 'pad', m: deg2m(cr), d: 8, v: 0.03 }); add(b0 + 8, { ch: 'pad', m: deg2m(cr + 4), d: 8, v: 0.03 });
      }

      const D = (s, k) => add(b0 + s, { ch: k });
      switch (def.drums) {
        case 'march': [0, 8].forEach((s) => D(s, 'kick')); [4, 12].forEach((s) => D(s, 'snare')); for (let s = 2; s < 16; s += 4) D(s, 'hat'); if (bar % 4 === 3) { D(14, 'snare'); D(15, 'snare'); } break;
        case 'soft': D(0, 'kick'); D(10, 'kick'); [4, 12].forEach((s) => D(s, 'hat')); break;
        case 'rock': [0, 6, 8].forEach((s) => D(s, 'kick')); [4, 12].forEach((s) => D(s, 'snare')); for (let s = 0; s < 16; s += 2) D(s, 'hat'); break;
        case 'shuffle': [0, 10].forEach((s) => D(s, 'kick')); [4, 12].forEach((s) => D(s, 'snare')); [0, 3, 6, 8, 11, 14].forEach((s) => D(s, 'hat')); break;
        case 'boss': [0, 4, 8, 10, 12].forEach((s) => D(s, 'kick')); [4, 12].forEach((s) => D(s, 'snare')); for (let s = 0; s < 16; s++) D(s, 'hat'); if (bar % 2) { D(14, 'snare'); D(15, 'snare'); } break;
        case 'anvil': D(0, 'kick'); D(8, 'kick'); D(4, 'anvil'); D(12, 'anvil'); D(14, 'hat'); break;
        default: break;
      }
    }
    return { bpm: def.bpm, swing: def.swing || 0, total, ev, lead: def.lead, loop: true };
  }

  function fanfare() {
    // hand-written "ta-ta-ta TAAA" victory jingle (one shot)
    const total = 48, ev = Array.from({ length: total }, () => []);
    const L = [[0, 67, 1], [1, 67, 1], [2, 67, 1], [3, 72, 5], [8, 70, 3], [11, 72, 2], [13, 74, 2], [15, 76, 3], [18, 74, 2], [20, 76, 3], [23, 79, 2], [25, 84, 16]];
    const B = [[0, 48, 3], [3, 48, 5], [8, 46, 5], [13, 50, 5], [18, 52, 5], [23, 55, 2], [25, 48, 16]];
    L.forEach(([s, m, d]) => { ev[s].push({ ch: 'lead', m, d, v: 0.15 }); ev[s].push({ ch: 'harm', m: m - 4, d, v: 0.06 }); });
    B.forEach(([s, m, d]) => ev[s].push({ ch: 'bass', m, d, v: 0.24 }));
    [0, 3, 8, 13, 18, 25].forEach((s) => ev[s].push({ ch: 'snare' }));
    ev[25].push({ ch: 'kick' });
    return { bpm: 150, swing: 0, total, ev, lead: 'p25', loop: false };
  }

  function getSong(id) {
    if (songCache[id]) return songCache[id];
    let s = null;
    if (id === 'fanfare') s = fanfare();
    else if (SONG_DEFS[id]) s = compose(SONG_DEFS[id]);
    if (s) songCache[id] = s;
    return s;
  }

  function playEvent(e, t, stepDur, s) {
    const b = musicBus;
    if (warp !== 1 && e.m) e = Object.assign({}, e, { m: e.m + 12 * Math.log2(warp) });
    switch (e.ch) {
      case 'lead': osc(s.lead, mtof(e.m), t, e.d * stepDur * 0.95, e.v, b, { vib: e.d >= 4 ? 0.008 : 0, vibRate: 6, sustain: 0.7 }); break;
      case 'harm': osc('p50', mtof(e.m), t, e.d * stepDur * 0.9, e.v, b, { sustain: 0.7 }); break;
      case 'echo': osc(s.lead, mtof(e.m), t, e.d * stepDur * 0.9, e.v, b); break;
      case 'bass': osc('triangle', mtof(e.m), t, e.d * stepDur * 0.92, e.v * 1.4, b, { sustain: 0.85 }); break;
      case 'arp': osc('p12', mtof(e.m), t, stepDur * 0.9, e.v, b); break;
      case 'pad': osc('p12', mtof(e.m), t, e.d * stepDur * 0.95, e.v, b, { attack: 0.03, sustain: 0.6 }); break;
      case 'kick': osc('sine', 150, t, 0.13, 0.42, b, { slide: 42, slideT: 0.1 }); break;
      case 'snare': noise(t, 0.12, 0.16, b, { filter: 'bandpass', freq: 1800, q: 0.7 }); osc('triangle', 190, t, 0.06, 0.1, b, { slide: 120 }); break;
      case 'hat': noise(t, 0.03, 0.05, b, { filter: 'highpass', freq: 7000 }); break;
      case 'anvil': osc('triangle', 2400, t, 0.18, 0.05, b); osc('square', 1800, t, 0.06, 0.02, b); break;
      default: break;
    }
  }

  function startSong(id) {
    const s = getSong(id);
    if (!s) return;
    song = s; songId = id; pos = 0;
    nextT = ac.currentTime + 0.06;
  }

  /** Request a song, or silence (null). If it's a one-shot (fanfare), resumes `wanted` afterwards. */
  function music(id) {
    if (!id) { wanted = songId = song = null; return; }
    if (id === 'fanfare') {
      resumeAfter = wanted && wanted !== 'fanfare' ? wanted : resumeAfter;
      wanted = 'fanfare';
      if (ac && ac.state === 'running') startSong('fanfare');
      return;
    }
    if (wanted === 'fanfare' && songId === 'fanfare' && song && pos < song.total) { resumeAfter = id; return; }
    if (wanted === id && songId === id) return;
    wanted = id;
    if (ac && ac.state === 'running') startSong(id);
  }

  function tick() {
    if (!ac || ac.state !== 'running') return;
    if (wanted && wanted !== songId) startSong(wanted);
    if (!song) return;
    const now = ac.currentTime;
    if (nextT < now - 0.25) nextT = now + 0.05; // tab was hidden; don't burst-schedule
    const stepDur = 60 / song.bpm / 4;
    while (nextT < now + 0.16) {
      if (pos >= song.total) {
        if (song.loop) pos = 0;
        else { const back = resumeAfter || 'title'; resumeAfter = null; wanted = back; startSong(back); return; }
      }
      const swingOff = pos % 2 === 1 ? song.swing * stepDur : 0;
      if (!st.muted) for (const e of song.ev[pos]) { try { playEvent(e, nextT + swingOff, stepDur, song); } catch (err) { warnOnce('song ' + songId, err); } }
      pos++;
      nextT += stepDur;
    }
  }

  /** Reorg Warlock gravity spell: muffle and slightly flatten the music. */
  function setWarp(on) {
    warp = on ? 0.94 : 1;
    if (!ac || !warpF) return;
    warpF.frequency.setTargetAtTime(on ? 900 : 20000, ac.currentTime, on ? 0.15 : 0.05);
  }

  function setDuck(on) {
    if (!ac) return;
    duck.gain.setTargetAtTime(on ? 0.35 : 1, ac.currentTime, 0.08);
  }

  function set(o) {
    if (!o) return;
    if (typeof o.muted === 'boolean') st.muted = o.muted;
    if (typeof o.musicVolume === 'number' && isFinite(o.musicVolume)) st.music = clamp(o.musicVolume, 0, 1);
    if (typeof o.sfxVolume === 'number' && isFinite(o.sfxVolume)) st.sfx = clamp(o.sfxVolume, 0, 1);
    applyVolumes();
  }

  function toggleMute() { st.muted = !st.muted; applyVolumes(); return st.muted; }

  function destroy() {
    if (ac) { try { ac.close(); } catch (e) { /* ignore */ } }
    ac = null; warpF = null; warp = 1; song = null; songId = null; wanted = null; resumeAfter = null; pos = 0; nextT = 0;
  }

  return { unlock, sfx, music, tick, set, toggleMute, setDuck, setWarp, destroy, get muted() { return st.muted; }, get volumes() { return { muted: st.muted, musicVolume: st.music, sfxVolume: st.sfx }; }, get ready() { return !!ac && ac.state === 'running'; }, get song() { return songId; } };
})();
