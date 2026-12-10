'use strict';
/* Music: only the Google Flow Music tracks in audio/. Nothing is composed in code.
   Short hit effects are generated here because Flow Music cannot make sound effects. */
const AudioSys = (() => {
  const TRACKS = ['world', 'devil', 'darkness', 'miracle', 'final', 'sunrise'];
  const MUSIC_VOL = 0.28, SFX_VOL = 0.28;
  const els = {};
  for (const n of TRACKS) {
    const el = new Audio(`audio/${n}.m4a`);
    el.preload = 'auto'; el.loop = true; el.volume = 0;
    els[n] = el;
  }
  let ac, master, noiseBuf, wanted = '', current = null, muted = false, unlocked = false;
  const fades = new Map();
  const lastPlayed = {};

  function fade(el, to, then) {
    clearInterval(fades.get(el));
    const iv = setInterval(() => {
      const d = to - el.volume;
      if (Math.abs(d) < 0.025) { el.volume = to; clearInterval(iv); then?.(); }
      else el.volume = Math.min(1, Math.max(0, el.volume + Math.sign(d) * 0.025));
    }, 60);
    fades.set(el, iv);
  }
  function start() {
    if (!unlocked) return;
    const el = els[wanted] || null;
    if (el === current) return;
    if (current) { const old = current; fade(old, 0, () => old.pause()); }
    current = el;
    if (!el) return;
    el.currentTime = 0; el.muted = muted;
    el.play().catch(() => {});
    fade(el, MUSIC_VOL);
  }

  function init() {
    if (ac) { ac.resume(); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ac.createDynamicsCompressor();
    comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = muted ? 0 : SFX_VOL; master.connect(comp);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    unlocked = true;
    start();
  }

  function thump(t, freq, to, dur, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(t, dur, vol, from, to, type = 'lowpass', attack = 0.004) {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = type;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
  }
  /* only impacts and air: no beeps, no notes */
  const SFX = {
    punch: t => { noise(t, 0.1, 0.7, 1600, 180); thump(t, 140, 55, 0.12, 0.7); },
    kick: t => { noise(t, 0.16, 0.8, 1100, 100); thump(t, 110, 40, 0.24, 0.9); },
    heavy: t => { noise(t, 0.45, 0.9, 1000, 60); thump(t, 90, 30, 0.5, 1); },
    whoosh: t => noise(t, 0.17, 0.18, 500, 2800, 'bandpass', 0.07),
    block: t => noise(t, 0.09, 0.45, 3200, 1200, 'bandpass'),
    parry: t => { noise(t, 0.35, 0.55, 7000, 3500, 'highpass'); thump(t, 200, 60, 0.2, 0.6); },
    blast: t => noise(t, 0.4, 0.5, 3600, 250),
    beam: t => noise(t, 1.3, 0.4, 300, 3000, 'bandpass', 0.3),
    explosion: t => { noise(t, 1.7, 1, 2800, 40); thump(t, 75, 22, 1.4, 1); },
    thunder: t => { noise(t, 0.08, 0.7, 8000, 4000, 'highpass'); noise(t + 0.04, 1.7, 0.8, 600, 50); },
    roar: t => { noise(t, 1.2, 0.6, 500, 90, 'lowpass', 0.2); thump(t, 90, 40, 1, 0.5); },
    charge: t => noise(t, 0.8, 0.25, 400, 5000, 'bandpass', 0.55),
    energy: t => noise(t, 0.35, 0.2, 1200, 5000, 'bandpass', 0.12),
    transform: t => noise(t, 1.8, 0.35, 300, 8000, 'bandpass', 1.3),
    levelup: t => { thump(t, 120, 35, 0.8, 0.8); noise(t, 0.8, 0.4, 900, 80); },
    riser: t => { noise(t, 1.7, 0.55, 180, 7000, 'bandpass', 1.6); noise(t, 1.7, 0.45, 60, 400, 'lowpass', 1.5); thump(t, 30, 75, 1.7, 0.5); },
    drop: t => { thump(t, 150, 24, 1.6, 1.3); noise(t, 0.12, 1, 9000, 3000, 'highpass'); noise(t, 1.2, 0.7, 900, 45); },
  };

  let duckTimer = 0;
  return {
    init,
    /* pull the music back for a moment so the hit lands, then swell */
    duck(level, sec) {
      const el = current;
      if (!el || muted) return;
      clearTimeout(duckTimer);
      fade(el, MUSIC_VOL * level);
      duckTimer = setTimeout(() => { if (current === el) fade(el, MUSIC_VOL * 1.25); }, sec * 1000);
    },
    get muted() { return muted; },
    music(name) { wanted = name || ''; start(); },
    sfx(name) {
      if (!ac || !SFX[name]) return;
      const t = ac.currentTime;
      if (t - (lastPlayed[name] || 0) < 0.05) return;
      lastPlayed[name] = t;
      SFX[name](t + 0.001);
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : SFX_VOL;
      for (const n in els) els[n].muted = muted;
    },
    suspend(p) {
      if (!ac) return;
      if (p) { ac.suspend(); current?.pause(); } else { ac.resume(); current?.play().catch(() => {}); }
    },
  };
})();
