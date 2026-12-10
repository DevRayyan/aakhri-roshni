'use strict';
/* Engine: loop, camera, input, subtitles, anime fighting */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let RES = 1, quality = 1;
function resize() {
  const css = Math.min(innerWidth / W, innerHeight / H);
  RES = clamp(clamp(css * (window.devicePixelRatio || 1), 0.75, 1.5) * quality, 0.6, 1.5);
  canvas.width = Math.round(W * RES);
  canvas.height = Math.round(H * RES);
}
addEventListener('resize', resize);
resize();

/* ---------- input ---------- */
const keys = {}, pressed = {};
const ALIAS = { ArrowLeft: 'KeyA', ArrowRight: 'KeyD', ArrowUp: 'KeyW', ArrowDown: 'KeyS', ShiftRight: 'ShiftLeft' };
function keyDown(code) { code = ALIAS[code] || code; if (!keys[code]) pressed[code] = true; keys[code] = true; }
function keyUp(code) { code = ALIAS[code] || code; keys[code] = false; }
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  AudioSys.init();
  if (e.code === 'KeyM') { AudioSys.toggleMute(); if (G.clip) G.clip.muted = AudioSys.muted; }
  if (e.code === 'Escape' || e.code === 'KeyP') G.setPause(!G.paused);
  keyDown(e.code);
});
addEventListener('keyup', e => keyUp(e.code));
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
canvas.addEventListener('pointerdown', () => { AudioSys.init(); if (G.paused) G.setPause(false); else pressed.Click = true; });
for (const b of document.querySelectorAll('[data-k]')) {
  b.addEventListener('pointerdown', e => { e.preventDefault(); AudioSys.init(); keyDown(b.dataset.k); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => keyUp(b.dataset.k));
}
const skipPressed = () => pressed.Enter || pressed.Click;

/* ---------- game core ---------- */
const G = {
  time: 0, paused: false, shake: 0, flash: 0, flashColor: '#ffffff', hitstop: 0, slow: 1, slowT: 0,
  letter: 0, letterTarget: 0, fade: 0, fadeTarget: 0, speed: 0, impact: 0,
  scene: null, sub: null, banner: null, cutin: null, clip: null, waiters: [],
  cam: { x: W / 2, y: H / 2, z: 1 }, camTarget: { x: W / 2, y: H / 2, z: 1 },
  setPause(p) {
    this.paused = p;
    if (!this.clip) AudioSys.suspend(p);
    else if (p) this.clip.pause();
    else this.clip.play().catch(() => {});
  },
};
const until = fn => new Promise(res => G.waiters.push({ fn, res }));
/* every story pause can be hurried along with Enter / click */
const wait = sec => { let t = 0; return until(dt => (t += dt) >= sec); };
function doFlash(a = 1, color = '#ffffff') { G.flash = a; G.flashColor = color; }
function shake(v) { G.shake = Math.max(G.shake, v); }
function banner(text, sub = '', color = '#ffd76a', dur = 2.2) { G.banner = { text, sub, color, t: 0, dur }; }
function camTo(x, y, z, snap) { Object.assign(G.camTarget, { x, y, z }); if (snap) Object.assign(G.cam, G.camTarget); }
function slowMo(scale, sec) { G.slow = scale; G.slowT = sec; }

/* anime subtitle: moves on by itself, Enter / click skips */
function say(who, text, color = '#ffd76a', time) {
  const d = (G.sub = { who, text, color, age: 0 });
  const dur = time || clamp(1.1 + text.length * 0.042, 1.8, 4.2);
  return until(dt => {
    if (G.sub !== d) return true;
    d.age += dt;
    if (d.age > dur || (d.age > 0.25 && skipPressed())) { pressed.Enter = pressed.Click = false; G.sub = null; return true; }
    return false;
  });
}

function label(text, x, y, size = 22, color = '#fff', align = 'center', italic = false, font = '"Trebuchet MS", "Segoe UI", sans-serif') {
  ctx.font = `${italic ? 'italic ' : ''}900 ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeStyle = '#0c0514e0';
  ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}
const TITLE_FONT = 'Impact, "Arial Black", sans-serif';
const big = (text, x, y, size, color, align = 'center') => label(text, x, y, size, color, align, true, TITLE_FONT);

/* slanted game-style bar with a delayed "damage" trail */
function bar(x, y, w, h, v, colors, trail, flip = false) {
  const skew = h * 0.55;
  const shape = (from, to) => {
    const a = flip ? x + w - w * to : x + w * from, b = flip ? x + w - w * from : x + w * to;
    ctx.beginPath(); ctx.moveTo(a + skew, y); ctx.lineTo(b + skew, y); ctx.lineTo(b, y + h); ctx.lineTo(a, y + h); ctx.closePath();
  };
  shape(0, 1); ctx.fillStyle = '#0c0616cc'; ctx.fill(); ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 2.5; ctx.stroke();
  if (trail > v) { shape(0, clamp(trail, 0, 1)); ctx.fillStyle = '#ffffffb0'; ctx.fill(); }
  if (v > 0.001) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, colors[0]); g.addColorStop(1, colors[1]);
    shape(0, clamp(v, 0, 1)); ctx.fillStyle = g; ctx.fill();
    shape(0, clamp(v, 0, 1)); ctx.save(); ctx.clip(); ctx.fillStyle = '#ffffff45'; ctx.fillRect(x - 20, y, w + 40, h * 0.34); ctx.restore();
  }
}

function portrait(x, y, r, look, color, flip) {
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x - r, y - r * 0.8); ctx.lineTo(x + r * 0.8, y - r); ctx.lineTo(x + r, y + r * 0.8); ctx.lineTo(x - r * 0.8, y + r); ctx.closePath();
  const g = ctx.createLinearGradient(x, y - r, x, y + r); g.addColorStop(0, color); g.addColorStop(1, '#140a20');
  ctx.fillStyle = g; ctx.fill(); ctx.save(); ctx.clip();
  ctx.translate(x, y); ctx.scale((flip ? -1 : 1) * r / 27, r / 27);
  head(ctx, 0, 4, 0, look, G.time, 'angry', 0);
  ctx.restore();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}

/* ---------- cut-in: the anime "eyes" panel before a special ---------- */
function cutIn(look, name, color, enemy) { G.cutin = { look, name, color, enemy, t: 0, dur: 1.15 }; AudioSys.sfx('charge'); }
function drawCutIn() {
  const c = G.cutin, k = c.t / c.dur;
  const inT = easeOut(clamp(c.t / 0.22, 0, 1)), outT = clamp((c.t - c.dur + 0.16) / 0.16, 0, 1);
  const dir = c.enemy ? -1 : 1;
  ctx.fillStyle = `rgba(6,0,14,${0.68 * inT * (1 - outT)})`; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate((1 - inT) * -W * dir + outT * W * dir, 0);
  const band = [[-60, 245], [W + 60, 165], [W + 60, 475], [-60, 555]];
  poly(ctx, band, '#10061c');
  ctx.save(); ctx.beginPath(); band.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.clip();
  const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(c.enemy ? 1 : 0, c.color); g.addColorStop(c.enemy ? 0 : 1, '#10061c');
  ctx.fillStyle = g; ctx.fillRect(-60, 100, W + 120, 520);
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffffff';
  for (let i = 0; i < 40; i++) {
    const y = 170 + seeded(i) * 380, x = ((seeded(i + 3) * W - dir * c.t * (1800 + seeded(i + 5) * 2000)) % (W + 400) + W + 400) % (W + 400) - 200;
    ctx.globalAlpha = 0.45; ctx.lineWidth = 1 + seeded(i + 7) * 4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 130 + seeded(i + 9) * 260, y); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  /* giant face close-up */
  const fx = c.enemy ? 950 - c.t * 70 : 330 + c.t * 70;
  ctx.save(); ctx.translate(fx, 378); ctx.scale(dir * (10 + k * 1.2), 10 + k * 1.2);
  head(ctx, -3, 2, -0.05, c.look, G.time, 'angry', 0.2);
  ctx.restore();
  glow(ctx, fx + dir * 85, 370, 130, c.color, 0.7);
  star(ctx, fx + dir * 90, 352, 140 * Math.sin(clamp(k * 1.6, 0, 1) * Math.PI), '#ffffff', 0.2, 0.05);
  ctx.restore();
  poly(ctx, [[-60, 245], [W + 60, 165], [W + 60, 180], [-60, 260]], '#ffffff');
  poly(ctx, [[-60, 540], [W + 60, 460], [W + 60, 475], [-60, 555]], '#ffffff');
  big(c.name, c.enemy ? 80 : W - 80, c.enemy ? 520 : 440, 70, '#fff6c8', c.enemy ? 'left' : 'right');
  ctx.restore();
}

/* ---------- moves ---------- */
/* keys: [time, pose] ; the strike keys are reached with a fast ease-out */
const MOVES = {
  punch:  { keys: [[0, 'idle'], [0.05, 'jabW'], [0.1, 'jab'], [0.19, 'jab'], [0.28, 'idle']], dur: 0.28, hit: 0.095, range: 96, dmg: 5, kb: 150, sfx: 'punch', lunge: 560, arc: [-0.5, 0.35] },
  punch2: { keys: [[0, 'jab'], [0.05, 'jabW'], [0.11, 'cross'], [0.2, 'cross'], [0.3, 'idle']], dur: 0.3, hit: 0.1, range: 100, dmg: 6, kb: 170, sfx: 'punch', lunge: 560, arc: [-0.6, 0.3] },
  punch3: { keys: [[0, 'cross'], [0.14, 'hookW'], [0.21, 'hook'], [0.36, 'hook'], [0.52, 'idle']], dur: 0.52, hit: 0.2, range: 118, dmg: 13, kb: 760, lift: 380, sfx: 'heavy', lunge: 820, heavy: true, arc: [-1.5, 0.8] },
  kick:   { keys: [[0, 'idle'], [0.11, 'kickW'], [0.18, 'kick'], [0.3, 'kick'], [0.46, 'idle']], dur: 0.46, hit: 0.17, range: 128, dmg: 11, kb: 560, sfx: 'kick', lunge: 640, heavy: true, arc: [-1.2, 0.9] },
  upper:  { keys: [[0, 'idle'], [0.11, 'upperW'], [0.18, 'upper'], [0.36, 'upper'], [0.5, 'jump']], dur: 0.5, hit: 0.17, range: 104, dmg: 12, kb: 90, lift: 960, sfx: 'kick', lunge: 420, heavy: true, rise: 880, arc: [1.2, -1.7] },
  air:    { keys: [[0, 'jump'], [0.07, 'jabW'], [0.13, 'cross'], [0.26, 'jump']], dur: 0.26, hit: 0.11, range: 105, dmg: 6, kb: 120, lift: 380, sfx: 'punch', hang: true, arc: [-0.8, 0.6] },
  dive:   { keys: [[0, 'jump'], [0.1, 'kickW'], [0.16, 'dive'], [0.6, 'dive']], dur: 0.6, hit: 0.2, range: 125, dmg: 14, kb: 520, sfx: 'heavy', heavy: true, dive: true, arc: [-0.3, 1.5] },
  blast:  { keys: [[0, 'idle'], [0.13, 'castW'], [0.2, 'cast'], [0.36, 'cast'], [0.46, 'idle']], dur: 0.46, hit: 0.19, ki: 18 },
  ult:    { keys: [[0, 'idle'], [0.25, 'charge'], [0.4, 'castW'], [0.5, 'cast'], [1.7, 'cast'], [1.9, 'idle']], dur: 1.9, hit: 0.48, ki: 100 },
  claw:   { keys: [[0, 'idle'], [0.38, 'hookW'], [0.47, 'hook'], [0.64, 'hook'], [0.82, 'idle']], dur: 0.82, hit: 0.46, range: 122, dmg: 10, kb: 420, sfx: 'kick', lunge: 900, heavy: true, warn: true, arc: [-1.5, 0.9] },
  slam:   { keys: [[0, 'idle'], [0.3, 'upper'], [0.85, 'raise'], [0.96, 'hook'], [1.35, 'idle']], dur: 1.35, hit: 0.98, range: 215, dmg: 16, kb: 600, lift: 520, sfx: 'heavy', heavy: true, warn: true, both: true },
  volley: { keys: [[0, 'idle'], [0.45, 'castW'], [0.56, 'cast'], [0.95, 'cast'], [1.15, 'idle']], dur: 1.15, hit: 0.55, warn: true },
  meteor: { keys: [[0, 'idle'], [0.6, 'raise'], [1.2, 'raise'], [1.5, 'idle']], dur: 1.5, hit: 0.68, warn: true },
  sun:    { keys: [[0, 'idle'], [0.3, 'raise'], [1.05, 'raise'], [1.25, 'hook'], [1.9, 'idle']], dur: 1.9, hit: 0.05, warn: true },
};
function sampleMove(out, m, t) {
  const k = m.keys;
  let i = 0;
  while (i < k.length - 2 && t >= k[i + 1][0]) i++;
  const [t0, a] = k[i], [t1, b] = k[i + 1];
  const u = clamp((t - t0) / (t1 - t0 || 1), 0, 1);
  return mixPose(out, POSES[a], POSES[b], t1 - t0 < 0.1 ? easeOut(u) : smooth(u));
}

class Fighter {
  constructor(o) {
    Object.assign(this, {
      name: '', x: 400, y: GROUND, vx: 0, vy: 0, facing: 1, scale: 1.1, hp: 100, ki: 40, level: 1, team: 'good',
      power: 1, armor: 1, speed: 390, state: 'idle', t: 0, combo: 0, comboT: 0, ai: null, aiT: rand(0.2, 1), aura: 0,
      blockT: 0, invuln: 0, minHp: 0, flashT: 0, airJumps: 1, pose: clonePose(POSES.idle), from: clonePose(POSES.idle), tmp: clonePose(POSES.idle),
      anim: rand(0, 9), ghosts: [], ghostT: 0, hitDone: false, special: null,
    }, o);
    this.maxHp = o.maxHp || this.hp;
    this.shown = this.hp;
  }
  get onGround() { return this.y >= GROUND - 0.5; }
  get busy() { return !!MOVES[this.state] || this.state === 'hurt' || this.state === 'down' || this.state === 'dash'; }
  setState(s) { mixPose(this.from, this.pose, this.pose, 0); this.state = s; this.t = 0; this.hitDone = false; }
  start(state) {
    const m = MOVES[state];
    if (m.ki) { if (this.ki < m.ki) return false; this.ki -= m.ki; }
    this.setState(state);
    if (state === 'ult') cutIn(this.look, POWERS[this.special].name, POWERS[this.special].color, this.team === 'evil');
    if (state === 'sun') cutIn(this.look, POWERS.zalmat.name, POWERS.zalmat.color, true);
    if (state === 'meteor' || state === 'slam') AudioSys.sfx('roar');
    if (m.rise) this.vy = -m.rise;
    if (m.dive) { this.vy = 520; this.vx = this.facing * 760; }
    if (m.hang) this.vy = Math.min(this.vy, -150);
    return true;
  }
}

class Battle {
  constructor(fighters, opts = {}) {
    this.fighters = fighters; this.shots = []; this.effects = []; this.opts = opts;
    this.player = fighters.find(f => f.isPlayer) || null;
    this.time = 0; this.combo = 0; this.comboT = 0; this.comboDmg = 0; this.over = false;
  }
  foes(f) { return this.fighters.filter(o => o.team !== f.team && o.state !== 'down'); }
  nearest(f) {
    let best = null, d = 1e9;
    for (const o of this.foes(f)) { const dx = Math.abs(o.x - f.x); if (dx < d) { d = dx; best = o; } }
    return best;
  }
  zone(owner, x0, x1, dmg, dir, color, kb = 160, lift = 0) {
    for (const o of this.foes(owner)) {
      if (o.x > x0 - 30 && o.x < x1 + 30) this.damage(o, dmg * owner.power, dir, { kb, lift, sfx: 'punch', soft: true, color }, owner);
    }
  }
  vanish(f, vx) {
    f.setState('dash'); f.invuln = 0.28; f.vx = vx; AudioSys.sfx('whoosh');
    FX.ring(f.x, f.y - 80, f.look.aura, 90, 0.25);
  }
  control(f) {
    if (f.state === 'down') return;
    const dir = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    const m = MOVES[f.state];
    const cancel = !f.busy || (m && f.hitDone && f.t > m.hit + 0.04 && f.state !== 'ult');
    /* remember the last attack press so combos never feel dropped */
    for (const k of ['KeyJ', 'KeyK', 'KeyI', 'KeyL', 'KeyU']) if (pressed[k]) { f.buffer = k; f.bufferT = 0.3; }
    if (pressed.ShiftLeft && f.state !== 'ult' && f.ki >= 6) { f.ki -= 6; this.vanish(f, (dir || f.facing) * 1250); return; }
    if (cancel && f.bufferT > 0) {
      const k = f.buffer, air = !f.onGround;
      let act = k === 'KeyJ' ? (air ? 'air' : f.comboT > 0 ? ['punch', 'punch2', 'punch3'][f.combo % 3] : 'punch')
        : k === 'KeyK' ? (air ? 'dive' : 'kick') : k === 'KeyI' ? 'upper' : k === 'KeyL' ? 'blast' : 'ult';
      f.bufferT = 0;
      const near = this.nearest(f);
      if (near) f.facing = near.x >= f.x ? 1 : -1;
      if (dir) f.facing = dir;
      if (f.start(act)) {
        if (act.startsWith('punch')) { f.combo = act === 'punch' ? 1 : f.combo + 1; f.comboT = 0.75; }
        const mv = MOVES[act];
        if (mv.lunge && near && !dir) {
          const gap = Math.abs(near.x - f.x) - 80;
          f.vx = f.facing * clamp(gap * 9, 0, mv.lunge * 1.7);
          if (gap > 110) f.ghostT = 0.2;
        } else if (mv.lunge) f.vx = f.facing * mv.lunge * 0.5;
        AudioSys.sfx('whoosh');
      } else FX.text(f.x, f.y - 215, 'ENERGY KAM!', '#9fc8ff', 22);
      return;
    }
    if (f.busy) return;
    if (keys.KeyS && f.onGround) {
      if (f.state !== 'block') { f.setState('block'); f.blockT = 0; }
      f.vx = 0;
      const near = this.nearest(f);
      if (near) f.facing = near.x >= f.x ? 1 : -1;
      return;
    }
    f.vx = lerp(f.vx, dir * f.speed, 0.3);
    if (dir) f.facing = dir;
    if (pressed.KeyW) {
      if (f.onGround) { f.vy = -900; FX.dust(f.x, GROUND, 6); AudioSys.sfx('whoosh'); }
      else if (f.airJumps > 0) { f.airJumps--; f.vy = -760; FX.ring(f.x, f.y, '#ffffff', 80, 0.25, 0.3); AudioSys.sfx('whoosh'); }
    }
    const s = !f.onGround ? 'jump' : dir ? 'run' : 'idle';
    if (f.state !== s) f.setState(s);
  }
  think(f, dt) {
    if (f.busy) return;
    const o = this.nearest(f);
    if (!o) { f.vx = 0; if (f.state !== 'idle') f.setState('idle'); return; }
    f.facing = o.x >= f.x ? 1 : -1;
    const d = Math.abs(o.x - f.x), reach = 95 * f.scale, A = f.ai;
    f.aiT -= dt;
    if (f.state === 'block') { if (f.aiT > 0) return; f.setState('idle'); }
    if (f.aiT <= 0) {
      let choice = null;
      if (A.boss) {
        const list = d < reach + 40 ? ['claw', 'claw', 'claw', 'slam', 'vanish'] : ['volley', 'slam', 'claw', 'volley', 'vanish'];
        if (A.rage) list.push('meteor', 'meteor', 'volley');
        if (A.rage && f.hp < f.maxHp * 0.4 && !A.sunUsed) { list.push('sun', 'sun', 'sun'); }
        choice = pick(list);
        if (choice === 'vanish') {
          /* teleport behind the hero, then strike */
          FX.burst(f.x, f.y - 100, '#ff1438', 20, 300, 14, 0);
          f.x = clamp(o.x - o.facing * 120, 70, W - 70); f.facing = o.x >= f.x ? 1 : -1;
          FX.burst(f.x, f.y - 100, '#ff1438', 20, 300, 14, 0); AudioSys.sfx('whoosh');
          choice = 'claw';
        }
        if (choice === 'claw' && d > 420) choice = 'volley';
        if (choice === 'slam') { f.vx = clamp((o.x - f.x) * 1.1, -700, 700); f.vy = -820; }
        if (choice === 'sun') A.sunUsed = true;
      } else if (d < reach) {
        if (Math.random() < 0.14) { f.setState('block'); f.blockT = 1; f.aiT = 0.4; return; }
        choice = pick(A.moves);
      } else if (A.ranged && Math.random() < A.ranged) choice = 'blast';
      if (choice) {
        f.ki = Math.max(f.ki, MOVES[choice].ki || 0);
        f.start(choice);
        if (MOVES[choice].lunge && !A.boss) f.vx = f.facing * 220;
        f.aiT = rand(A.cool[0], A.cool[1]) + MOVES[choice].dur;
        return;
      }
      f.aiT = 0.12;
    }
    if (d > reach * 0.85) { f.vx = f.facing * f.speed; if (f.state !== 'run') f.setState('run'); }
    else { f.vx = 0; if (f.state !== 'idle') f.setState('idle'); }
  }
  shoot(f, o) {
    this.shots.push(Object.assign({ x: f.x + f.facing * 62 * f.scale, y: f.y - 112 * f.scale, vx: f.facing * 900, vy: 0, r: 24, dmg: 11 * f.power, team: f.team, color: f.look.aura, owner: f, life: 2.2, trail: [] }, o));
  }
  damage(target, dmg, dir, move, source) {
    if (target.invuln > 0 || target.state === 'down') return;
    const cx = target.x - dir * 14, cy = target.y - 105 * target.scale;
    if (target.state === 'block' && dir !== target.facing) {
      if (target.isPlayer && target.blockT < 0.22 && source && MOVES[source.state] && !move?.soft) {
        FX.text(target.x, target.y - 220, 'PARRY!', '#ffe97a', 54);
        FX.impact(target.x + target.facing * 45, cy, '#ffe97a', 2);
        AudioSys.sfx('parry'); G.hitstop = 0.18; slowMo(0.35, 0.5); target.ki = Math.min(100, target.ki + 30);
        source.setState('hurt'); source.t = -0.9; source.vx = -dir * 260;
        return;
      }
      AudioSys.sfx('block');
      FX.sparks(target.x + target.facing * 42, cy, '#cfe8ff', 10, 600);
      FX.ring(target.x + target.facing * 40, cy, '#bfe0ff', 55, 0.22);
      target.vx = dir * 160;
      target.hp = Math.max(target.minHp, target.hp - dmg * 0.18 * target.armor);
      return;
    }
    const real = dmg * target.armor, heavy = !!move?.heavy;
    target.hp = Math.max(target.minHp, target.hp - real);
    target.flashT = 0.07;
    FX.text(target.x + rand(-34, 34), cy - 60 + rand(-14, 14), String(Math.max(1, Math.round(real * 10))), target.isPlayer ? '#ff7a6a' : heavy ? '#ffd23a' : '#ffffff', heavy ? 44 : 28);
    FX.impact(cx, cy + rand(-20, 20), move?.color || source?.look.aura || '#ffcc66', heavy ? 2 : 1);
    if (!move?.soft) {
      AudioSys.sfx(move?.sfx || 'punch');
      G.hitstop = heavy ? 0.11 : 0.055;
      shake(heavy ? 15 : 6);
      if (heavy && source?.isPlayer) { G.impact = 0.075; G.cam.z *= 1.05; }
    }
    if (!target.ai?.boss || (heavy && Math.random() < 0.35)) {
      target.setState('hurt'); target.t = heavy ? -0.22 : 0;
      target.vx = dir * (move?.kb ?? 220) / (target.ai?.boss ? 2.6 : 1);
      if (!target.ai?.boss && (move?.lift || !target.onGround)) target.vy = -(move?.lift || 260);
    }
    target.ki = Math.min(100, target.ki + 4);
    if (source) source.ki = Math.min(100, source.ki + (move?.soft ? 0 : 7));
    if (source?.isPlayer) { this.combo++; this.comboT = 1.8; this.comboDmg += Math.round(real * 10); }
    if (target.isPlayer) { this.combo = 0; this.comboDmg = 0; G.speed = 0; }
    if (target.hp <= 0) { target.setState('down'); target.vy = -560; target.vx = dir * 520; AudioSys.sfx('heavy'); slowMo(0.25, 0.7); }
  }
  resolve(f, m) {
    const s = f.state, col = f.look.aura;
    if (s === 'blast') { AudioSys.sfx('blast'); this.shoot(f); FX.ring(f.x + f.facing * 60, f.y - 112 * f.scale, col, 90, 0.25); return; }
    if (s === 'volley') {
      AudioSys.sfx('blast');
      const o = this.nearest(f);
      for (let i = 0; i < 3; i++) this.shoot(f, { vx: f.facing * (480 + i * 150), vy: o ? ((o.y - 80) - (f.y - 112 * f.scale)) * (0.9 + i * 0.3) : 0, dmg: 7 * f.power, r: 22 });
      return;
    }
    if (s === 'meteor') {
      const o = this.nearest(f);
      if (o) for (let i = 0; i < 6; i++) {
        const tx = clamp(o.x + (i - 2.5) * 150 + rand(-40, 40), 60, W - 60);
        this.shots.push({ x: tx - 140, y: -80 - i * 90, vx: 130, vy: 720, r: 30, dmg: 11 * f.power, team: f.team, color: '#ff4a1a', owner: f, life: 3, meteor: true, trail: [] });
      }
      return;
    }
    if (s === 'ult') { AudioSys.sfx('beam'); FX.ring(f.x, f.y - 90, col, 380, 0.5); doFlash(0.5, col); shake(18); this.effects.push(POWERS[f.special].cast(f, this.nearest(f))); return; }
    if (s === 'sun') { AudioSys.sfx('beam'); this.effects.push(POWERS.zalmat.cast(f, this.nearest(f))); return; }
    if (s === 'slam') { shake(24); FX.ring(f.x, GROUND, '#ff5a2a', 300, 0.45, 0.28); FX.rocks(f.x, GROUND, 18); FX.dust(f.x, GROUND, 16); AudioSys.sfx('heavy'); }
    if (m.arc) {
      const a = f.facing > 0 ? m.arc : [Math.PI - m.arc[0], Math.PI - m.arc[1]];
      FX.slash(f.x + f.facing * 18 * f.scale, f.y - (s === 'upper' ? 120 : 100) * f.scale, 78 * f.scale, a[0], a[1], col, (m.heavy ? 34 : 18) * f.scale);
    }
    for (const o of this.foes(f)) {
      const dx = (o.x - f.x) * (m.both ? Math.sign(o.x - f.x) || 1 : f.facing);
      if (dx > -30 && dx < m.range * f.scale + 30 * (o.scale - 1) && Math.abs(o.y - f.y) < 150 * Math.max(f.scale, o.scale)) {
        this.damage(o, m.dmg * f.power, m.both ? Math.sign(o.x - f.x) || 1 : f.facing, m, f);
        if (!m.both) break;
      }
    }
  }
  update(dt) {
    this.time += dt;
    this.comboT -= dt;
    if (this.comboT <= 0) { this.combo = 0; this.comboDmg = 0; }
    for (const f of this.fighters) {
      f.anim += dt; f.t += dt; f.comboT -= dt; f.invuln -= dt; f.flashT -= dt; f.bufferT -= dt;
      if (f.state === 'block') f.blockT += dt;
      f.shown = Math.max(f.hp, f.shown - f.maxHp * dt * 0.35);
      if (!this.over) {
        if (f.isPlayer) this.control(f);
        else if (f.ai) this.think(f, dt);
      } else if (!f.busy && !f.frozen) { f.vx = 0; if (f.state !== 'idle' && f.state !== 'down' && f.state !== 'charge') f.setState('idle'); }
      const m = MOVES[f.state];
      if (m) {
        if (f.state !== 'slam' && !m.dive && f.t > 0.09) f.vx *= Math.pow(0.0004, dt);
        if (!f.hitDone && f.t >= m.hit) { f.hitDone = true; this.resolve(f, m); }
        if (m.dive && f.onGround && f.t > 0.2) { FX.dust(f.x, GROUND, 12); shake(9); f.setState('idle'); f.vx = 0; }
        else if (f.t >= m.dur) f.setState('idle');
      } else if (f.state === 'hurt') { if (f.t > 0.32 && f.onGround) f.setState('idle'); else if (f.t > 0.7) f.setState('idle'); }
      else if (f.state === 'dash') { if (f.t > 0.17) { f.setState('idle'); f.vx *= 0.2; } }
      else if (f.state === 'down' && f.getUp && f.t > 2.2) { f.hp = f.maxHp; f.setState('idle'); }
      if (f.state === 'hurt' || f.state === 'down') f.vx *= Math.pow(f.onGround ? 0.015 : 0.35, dt);
      const hanging = (f.state === 'air' || f.state === 'ult') && !f.onGround;
      f.vy += (hanging ? 700 : 2500) * dt;
      if (f.state === 'dash') f.vy = 0;
      const wasAir = !f.onGround, fall = f.vy;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < 55 || f.x > W - 55) {
        if (f.state === 'hurt' && Math.abs(f.vx) > 380) { FX.impact(f.x, f.y - 90, '#ffffff', 2); FX.rocks(f.x, f.y - 60, 8); shake(16); AudioSys.sfx('heavy'); f.vx *= -0.35; }
        f.x = clamp(f.x, 55, W - 55);
      }
      if (f.y >= GROUND) {
        f.y = GROUND; f.vy = 0; f.airJumps = 1;
        if (wasAir && fall > 500) { FX.dust(f.x, GROUND, fall > 900 ? 14 : 7); if (f.state === 'down' || f.state === 'hurt') { shake(10); FX.rocks(f.x, GROUND, 8); } }
      }
      f.ki = Math.min(100, f.ki + dt * (f.isPlayer ? 5 : 1));

      /* afterimages */
      f.ghostT -= dt;
      if (f.state === 'dash' || f.ghostT > 0 || (f.state === 'dive')) f.ghosts.push({ x: f.x, y: f.y, facing: f.facing, pose: clonePose(f.pose), a: 0.55 });
      for (const g of f.ghosts) g.a -= dt * 2.6;
      f.ghosts = f.ghosts.filter(g => g.a > 0).slice(-8);

      this.animate(f, dt);
    }
    /* separate bodies */
    const a = this.fighters;
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
      const p = a[i], q = a[j];
      if (p.team === q.team || p.state === 'down' || q.state === 'down' || p.state === 'dash' || q.state === 'dash') continue;
      const dx = q.x - p.x, min = 56;
      if (Math.abs(dx) < min && Math.abs(p.y - q.y) < 110) { const push = (min - Math.abs(dx)) / 2 * (Math.sign(dx) || 1); p.x -= push; q.x += push; }
    }
    for (const s of this.shots) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      s.trail.unshift([s.x, s.y]); if (s.trail.length > 9) s.trail.pop();
      for (const o of this.fighters) {
        if (o.team === s.team || o.state === 'down' || o.invuln > 0) continue;
        if (Math.abs(o.x - s.x) < 36 * o.scale && s.y > o.y - 185 * o.scale && s.y < o.y + 10) {
          this.damage(o, s.dmg, Math.sign(s.vx) || (o.x > s.x ? 1 : -1), { kb: 240, sfx: 'punch', color: s.color }, s.owner);
          s.life = 0; FX.ring(s.x, s.y, s.color, 110, 0.3);
          break;
        }
      }
      if (s.meteor && s.y >= GROUND - 10) { s.life = 0; FX.ring(s.x, GROUND, s.color, 140, 0.35, 0.3); FX.burst(s.x, GROUND, s.color, 18, 480, 14, 400); FX.rocks(s.x, GROUND, 7); shake(10); AudioSys.sfx('kick'); }
    }
    this.shots = this.shots.filter(s => s.life > 0 && s.x > -200 && s.x < W + 200);
    for (const e of this.effects) { e.t += dt; e.update(dt, this); }
    this.effects = this.effects.filter(e => e.t < e.dur);
  }
  animate(f, dt) {
    const m = MOVES[f.state];
    if (m) {
      sampleMove(f.tmp, m, f.t);
      mixPose(f.pose, f.from, f.tmp, clamp(f.t / 0.05, 0, 1));
      return;
    }
    let target = POSES[f.state] || POSES.idle;
    if (f.state === 'run' && f.onGround) {
      /* smooth procedural run cycle */
      const p = f.anim * 13, s = Math.sin(p), s2 = Math.sin(p + Math.PI);
      const t = f.tmp;
      t.lean = 0.36; t.head = -0.18;
      t.lF[0] = s * 0.95 + 0.12; t.lF[1] = t.lF[0] - (0.35 + 1.15 * Math.max(0, Math.cos(p)));
      t.lB[0] = s2 * 0.95 + 0.12; t.lB[1] = t.lB[0] - (0.35 + 1.15 * Math.max(0, -Math.cos(p)));
      t.aF[0] = -s * 1.05 - 0.15; t.aF[1] = t.aF[0] + 1.35;
      t.aB[0] = -s2 * 1.05 - 0.15; t.aB[1] = t.aB[0] + 1.35;
      target = t;
    } else if (f.state === 'idle' && f.onGround) {
      const b = Math.sin(f.anim * 3.2);
      const t = mixPose(f.tmp, POSES.idle, POSES.idle, 0);
      t.lean += b * 0.025; t.aF[0] += b * 0.07; t.aF[1] += b * 0.09; t.aB[1] -= b * 0.07; t.lF[0] += b * 0.035; t.lB[1] -= b * 0.05;
      target = t;
    } else if (!f.onGround && (f.state === 'idle' || f.state === 'run' || f.state === 'jump')) target = f.vy < 0 ? POSES.jump : POSES.fall;
    else if (f.state === 'hurt' && !f.onGround) target = POSES.air;
    blendPose(f.pose, target, 1 - Math.pow(f.state === 'hurt' || f.state === 'block' ? 1e-11 : 1e-8, dt));
  }
  draw() {
    for (const f of this.fighters) {
      const m = MOVES[f.state];
      for (const g of f.ghosts) {
        ctx.globalAlpha = g.a * 0.7;
        drawCharacter(ctx, g.x, g.y, g.facing, f.scale, f.look, g.pose, f.anim, { ghost: f.look.aura, grounded: g.y >= GROUND - 1 });
      }
      ctx.globalAlpha = 1;
      if (f.ai && f.team === 'evil' && m?.warn && f.t < m.hit) {
        FX.mote(f.x + rand(-60, 60), f.y - rand(0, 200), 0, -80, '#ff2020', 10, 0.35);
        glow(ctx, f.x, f.y - 110 * f.scale, 130 * f.scale, '#ff1010', 0.35 + 0.3 * Math.sin(f.t * 34));
        big('!', f.x, f.y - 235 * f.scale, 54, '#ff3a2a');
      }
      const aura = f.state === 'ult' || f.state === 'charge' || f.state === 'sun' ? 1.5 : f.aura;
      const opts = { aura, vx: f.vx, grounded: f.onGround, expr: f.state === 'hurt' || f.state === 'down' ? 'hurt' : m ? 'attack' : f.state === 'block' ? 'angry' : null };
      drawCharacter(ctx, f.x, f.y, f.facing, f.scale, f.look, f.pose, f.anim, opts);
      if (f.flashT > 0) { ctx.globalAlpha = 0.85; drawCharacter(ctx, f.x, f.y, f.facing, f.scale, f.look, f.pose, f.anim, { ghost: '#ffffff', grounded: f.onGround }); ctx.globalAlpha = 1; }
      if (f.state === 'block') {
        const bx = f.x + f.facing * 46 * f.scale, by = f.y - 100 * f.scale;
        glow(ctx, bx, by, 80, f.look.aura, 0.5);
        ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU; const px = bx + Math.cos(a) * 30 * f.scale, py = by + Math.sin(a) * 74 * f.scale; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
        ctx.stroke();
        ctx.globalAlpha = 0.16; ctx.fillStyle = f.look.aura; ctx.fill(); ctx.globalAlpha = 1;
      }
      if (f.state === 'ult' && f.t < 0.48) { const hx = f.x + f.facing * 55 * f.scale, hy = f.y - 100 * f.scale; glow(ctx, hx, hy, 40 + f.t * 220, f.look.aura, 1); star(ctx, hx, hy, 50 + f.t * 150, '#ffffff', f.t * 9); }
      if (this.opts.tags && !f.isPlayer && !f.ai?.boss && f.state !== 'down') {
        label(`${f.name}  Lv ${f.level}`, f.x, f.y - 205 * f.scale, 15, f.team === 'evil' ? '#ffb0a0' : '#e0f4ff');
      }
    }
    for (const e of this.effects) e.draw(ctx);
    for (const s of this.shots) {
      for (let i = s.trail.length - 1; i >= 0; i--) glow(ctx, s.trail[i][0], s.trail[i][1], s.r * 2.2 * (1 - i / 11), s.color, 0.5);
      glow(ctx, s.x, s.y, s.r * 2.8, s.color, 1);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.55, 0, TAU); ctx.fill();
      star(ctx, s.x, s.y, s.r * 2, '#ffffff', G.time * 12);
    }
  }
  /* camera follows the action and breathes in and out with the distance */
  camera() {
    const p = this.player, e = this.fighters.find(f => f.ai?.boss);
    if (!p || !e) { camTo(W / 2, H / 2, 1.03); return; }
    const d = Math.abs(p.x - e.x), z = clamp(1.4 - (d - 150) / 1700, 1.04, 1.36);
    camTo((p.x + e.x) / 2, GROUND - 185 - Math.max(0, GROUND - Math.min(p.y, e.y)) * 0.35, z);
  }
  hud() {
    const p = this.player, e = this.fighters.find(f => f.ai?.boss);
    if (p) {
      portrait(58, 62, 40, p.look, p.look.aura, false);
      label(p.name.toUpperCase(), 112, 34, 22, '#ffffff', 'left', true);
      label(`LV ${p.level}`, 520, 34, 17, '#ffe27a', 'right', true);
      bar(112, 44, 410, 24, p.hp / p.maxHp, p.hp / p.maxHp > 0.3 ? ['#8affb0', '#149a5a'] : ['#ffb05a', '#c8201c'], p.shown / p.maxHp);
      bar(106, 76, 300, 12, p.ki / 100, p.ki >= 100 ? ['#fffce0', '#ffb81e'] : ['#8ae4ff', '#1a5ae0'], 0);
      /* ultimate button */
      const ready = p.ki >= 100, ux = W - 76, uy = H - 80;
      if (ready) glow(ctx, ux, uy, 80 + Math.sin(G.time * 9) * 10, p.look.aura, 0.9);
      ctx.fillStyle = '#0c0616d0'; ctx.beginPath(); ctx.arc(ux, uy, 42, 0, TAU); ctx.fill();
      ctx.strokeStyle = ready ? '#fff6c8' : p.look.aura; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(ux, uy, 42, -Math.PI / 2, -Math.PI / 2 + TAU * p.ki / 100); ctx.stroke();
      big('U', ux, uy + 13, 38, ready ? '#fff6c8' : '#8a82a0');
      if (ready) big('ULTIMATE!', ux, uy - 56, 22, '#fff6c8');
    }
    if (e) {
      portrait(W - 58, 62, 40, e.look, '#ff1438', true);
      label(e.name, W - 112, 34, 22, '#ffb0b8', 'right', true);
      label(`LV ${e.level}`, W - 520, 34, 17, '#ffe27a', 'left', true);
      bar(W - 532, 44, 410, 24, e.hp / e.maxHp, ['#ff7a8a', '#a8001c'], e.shown / e.maxHp, true);
    }
    if (this.combo > 1) {
      const pop = 1 + Math.max(0, this.comboT - 1.65) * 2.2;
      big(String(this.combo), 40, 215, 84 * pop, '#ffd23a', 'left');
      big('HITS', 40 + String(this.combo).length * 46 + 12, 215, 32, '#ffffff', 'left');
      label(`${this.comboDmg} DAMAGE`, 44, 242, 17, '#ffe9b0', 'left', true);
    }
    if (p && this.opts.hint && this.time < 11) {
      ctx.globalAlpha = Math.min(1, 11 - this.time);
      ctx.fillStyle = '#0c0616c0'; ctx.beginPath(); ctx.roundRect(W / 2 - 405, H - 52, 810, 36, 18); ctx.fill();
      label('J Punch   K Kick   I Uppercut   L Blast   U Ultimate   S Block   Shift Dash   W Jump', W / 2, H - 28, 17, '#ffffff');
      ctx.globalAlpha = 1;
    }
  }
}

/* ---------- main loop ---------- */
let last = performance.now(), slowSum = 0, slowN = 0;
/* keep the motion smooth on weaker graphics: trade sharpness for frame rate */
function autoQuality(sec) {
  if (sec > 0.2) return;
  slowSum += sec;
  if (++slowN < 90) return;
  const avg = slowSum / slowN;
  slowSum = slowN = 0;
  if (avg > 0.021 && quality > 0.55) { quality -= 0.15; resize(); }
  else if (avg < 0.0172 && quality < 1) { quality = Math.min(1, quality + 0.05); resize(); }
}
function frame(now) {
  autoQuality((now - last) / 1000);
  const raw = Math.max(0, Math.min(1 / 30, (now - last) / 1000));
  last = now;
  step(raw);
  requestAnimationFrame(frame);
}
function step(raw) {
  if (!G.paused) {
    G.time += raw;
    if (G.cutin) {                       /* the world freezes during a cut-in */
      G.cutin.t += raw;
      if (G.cutin.t >= G.cutin.dur) { G.cutin = null; doFlash(0.55); }
    } else {
      if (G.slowT > 0 && (G.slowT -= raw) <= 0) G.slow = 1;
      let dt = raw * G.slow;
      if (G.hitstop > 0) { G.hitstop -= raw; dt = 0; }
      G.scene?.update?.(dt);
      FX.update(dt);
      G.waiters = G.waiters.filter(w => { if (w.fn(raw)) { w.res(); return false; } return true; });
      for (const k in pressed) pressed[k] = false;
    }
    G.shake *= Math.pow(0.001, raw);
    G.flash = Math.max(0, G.flash - raw * 2.4);
    G.impact -= raw;
    G.letter = lerp(G.letter, G.letterTarget, 1 - Math.pow(0.01, raw));
    G.fade += clamp(G.fadeTarget - G.fade, -raw * 2.4, raw * 2.4);
    const k = 1 - Math.pow(0.02, raw);
    G.cam.x = lerp(G.cam.x, G.camTarget.x, k); G.cam.y = lerp(G.cam.y, G.camTarget.y, k); G.cam.z = lerp(G.cam.z, G.camTarget.z, k);
    if (G.banner && (G.banner.t += raw) > G.banner.dur) G.banner = null;
  }
  render();
}
function render() {
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  ctx.save();
  const z = Math.max(1, G.cam.z), cx = clamp(G.cam.x, W / 2 / z, W - W / 2 / z), cy = clamp(G.cam.y, H / 2 / z, H - H / 2 / z);
  ctx.translate(W / 2 + rand(-1, 1) * G.shake, H / 2 + rand(-1, 1) * G.shake);
  ctx.scale(z, z);
  ctx.translate(-cx, -cy);
  G.scene?.draw?.(cx);
  FX.draw(ctx);
  ctx.restore();

  if (G.impact > 0) {                    /* black-and-white impact frame */
    ctx.save();
    ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'difference'; ctx.globalAlpha = G.impact > 0.04 ? 0.9 : 0.25; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    speedLines(ctx, G.time, 0.9, '#000000');
  }
  speedLines(ctx, G.time, G.speed);
  /* vignette */
  if (!render.vig) { const v = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 800); v.addColorStop(0, '#00000000'); v.addColorStop(1, '#05000cb0'); render.vig = v; }
  ctx.fillStyle = render.vig; ctx.fillRect(0, 0, W, H);

  if (G.flash > 0) { ctx.globalAlpha = Math.min(1, G.flash); ctx.fillStyle = G.flashColor; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (G.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${G.fade})`; ctx.fillRect(0, 0, W, H); }
  if (G.letter > 0.01) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 62 * G.letter); ctx.fillRect(0, H - 62 * G.letter, W, 62 * G.letter); }
  if (!G.cutin) G.scene?.hud?.();
  if (G.cutin) drawCutIn();

  if (G.banner && !G.cutin) {
    const b = G.banner;
    ctx.save();
    ctx.globalAlpha = clamp(Math.min(b.t * 6, (b.dur - b.t) * 3.5), 0, 1);
    const slide = (1 - easeOut(clamp(b.t / 0.3, 0, 1))) * 500;
    const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#00000000'); g.addColorStop(0.5, '#0c0418d8'); g.addColorStop(1, '#00000000');
    ctx.fillStyle = g; ctx.fillRect(0, 150, W, b.sub ? 135 : 100);
    big(b.text, W / 2 + slide, 220, 62, b.color);
    if (b.sub) label(b.sub, W / 2 - slide, 262, 24, '#ffffff', 'center', true);
    ctx.restore();
  }
  if (G.sub) {
    const d = G.sub, a = clamp(d.age * 6, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    const g = ctx.createLinearGradient(0, H - 170, 0, H); g.addColorStop(0, '#00000000'); g.addColorStop(1, '#000000d8');
    ctx.fillStyle = g; ctx.fillRect(0, H - 170, W, 170);
    if (d.who) label(d.who.toUpperCase(), W / 2, H - 82, 19, d.color, 'center', true);
    label(d.text, W / 2, H - 46 + (1 - a) * 10, d.text.length > 80 ? 22 : 28, '#ffffff');
    ctx.restore();
  }
  if (G.paused) {
    ctx.fillStyle = '#06000ec8'; ctx.fillRect(0, 0, W, H);
    big('PAUSED', W / 2, 190, 90, '#fff6c8');
    [['A / D', 'Chalna'], ['W', 'Jump (2 dafa = double)'], ['J', 'Punch combo'], ['K', 'Kick  (hawa mein: dive)'], ['I', 'Uppercut'], ['L', 'Energy blast'], ['U', 'Ultimate'], ['S', 'Block / Parry'], ['Shift', 'Dash'], ['M', 'Mute']]
      .forEach(([k, t], i) => { label(k, W / 2 - 30, 260 + i * 34, 21, '#ffd23a', 'right'); label(t, W / 2 + 10, 260 + i * 34, 21, '#ffffff', 'left'); });
    label('Esc ya click se wapas', W / 2, 650, 20, '#bbb');
  }
}
