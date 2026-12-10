'use strict';
/* Input, screen juice, fighters, special powers, HUD */
const keys = {}, pressed = {};
const G = { time: 0, slow: 1, slowT: 0, hitstop: 0, shake: 0, flash: 0, flashColor: '#fff', impact: 0, speed: 0, cut: null, banner: null, sub: null, letter: 0, letterT: 0, fade: 1, fadeT: 0, paused: false, clip: null, scene: null, started: false };
const stage = new THREE.Group(); scene.add(stage);

addEventListener('keydown', e => {
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  AudioSys.init();
  if (e.repeat) return;
  keys[e.code] = pressed[e.code] = true;
  if (e.code === 'KeyM') AudioSys.toggleMute();
  if (e.code === 'KeyC') cam.lock = !cam.lock;
  if ((e.code === 'Escape' || e.code === 'KeyP') && G.started && performance.now() - pausedAt > 300) { G.paused = !G.paused; AudioSys.suspend(G.paused); if (G.paused && locked()) document.exitPointerLock(); }
});
addEventListener('keyup', e => (keys[e.code] = false));
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const locked = () => document.pointerLockElement === glCanvas;
const lockMouse = () => { try { glCanvas.requestPointerLock()?.catch?.(() => {}); } catch { /* drag still turns the camera */ } };
const fighting = () => G.scene?.battle && !G.scene.battle.frozen && G.scene.battle.player;
let pausedAt = 0;
glCanvas.addEventListener('pointerdown', e => {
  AudioSys.init();
  if (G.paused) { G.paused = false; AudioSys.suspend(false); if (fighting()) lockMouse(); return; }
  pressed.Click = true;
  if (fighting()) {
    if (!locked()) lockMouse();
    pressed[e.button === 2 ? 'KeyK' : 'KeyJ'] = true;
  }
});
/* mouse turns the camera: captured pointer, or drag if capture is unavailable */
addEventListener('mousemove', e => {
  if (G.paused || !(locked() || e.buttons) || !fighting()) return;
  cam.yaw += clamp(e.movementX, -120, 120) * 0.0032;
  cam.pitch = clamp(cam.pitch + clamp(e.movementY, -120, 120) * 0.0022, 0.02, 0.95);
});
/* leaving capture in a fight (Esc, Alt-Tab) pauses the game */
document.addEventListener('pointerlockchange', () => {
  if (!locked() && fighting() && !G.paused) { G.paused = true; pausedAt = performance.now(); AudioSys.suspend(true); }
});
glCanvas.addEventListener('contextmenu', e => e.preventDefault());
const skipPressed = () => pressed.Enter || (pressed.Click && !(G.scene?.battle && !G.scene.battle.frozen));

const doFlash = (a, c = '#ffffff') => { G.flash = a; G.flashColor = c; };
const shake = v => (G.shake = Math.max(G.shake, v));
const slowMo = (s, t) => { G.slow = s; G.slowT = t; };
const banner = (text, sub = '', color = '#fff6c8', dur = 2) => (G.banner = { text, sub, color, t: 0, dur });
const texts = [];
const popText = (pos, str, color, size) => texts.push({ pos: pos.clone().add(V(rand(-0.3, 0.3), rand(0, 0.3), 0)), str, color, size, t: 0 });
function cutIn(look, name, color, enemy) { G.cut = { t: 0, look, name, color, enemy }; AudioSys.sfx('charge'); }

/* ---------------- story timeline ---------------- */
const waiters = [];
const until = fn => new Promise(res => waiters.push({ fn, res }));
const wait = sec => { let t = 0; return until(dt => (t += dt) >= sec); };
function say(who, text, color = '#ffffff', time = 3) {
  const sub = (G.sub = { who, text, color, age: 0 });
  return until(dt => {
    sub.age += dt;
    const skip = sub.age > 0.25 && skipPressed();
    if (!skip && sub.age < time) return false;
    if (skip) { pressed.Enter = pressed.Click = false; }
    if (G.sub === sub) G.sub = null;
    return true;
  });
}

/* ---------------- moves ---------------- */
const MOVES = {
  punch:  { keys: [[0, 'idle'], [0.05, 'jabW'], [0.1, 'jab'], [0.18, 'jab'], [0.27, 'idle']], dur: 0.27, hit: 0.095, range: 1.5, dmg: 5, kb: 2.5, lunge: 9, twist: 0.5, tilt: 1.5 },
  punch2: { keys: [[0, 'jab'], [0.05, 'jabW'], [0.11, 'cross'], [0.2, 'cross'], [0.29, 'idle']], dur: 0.29, hit: 0.1, range: 1.55, dmg: 6, kb: 3, lunge: 9, twist: -0.6, tilt: 1.7 },
  punch3: { keys: [[0, 'cross'], [0.13, 'hookW'], [0.2, 'hook'], [0.36, 'hook'], [0.52, 'idle']], dur: 0.52, hit: 0.19, range: 1.8, dmg: 13, kb: 12, lunge: 12, twist: 0.9, tilt: 1.2, heavy: true },
  kick:   { keys: [[0, 'idle'], [0.11, 'kickW'], [0.18, 'kick'], [0.31, 'kick'], [0.48, 'idle']], dur: 0.48, hit: 0.17, range: 1.9, dmg: 11, kb: 9, lunge: 10, twist: -0.9, tilt: 1.57, heavy: true },
  upper:  { keys: [[0, 'idle'], [0.11, 'upperW'], [0.18, 'upper'], [0.36, 'upper'], [0.5, 'jump']], dur: 0.5, hit: 0.17, range: 1.6, dmg: 12, kb: 2, lift: 8, lunge: 7, twist: 0.4, tilt: 0.15, heavy: true, rise: 6.5 },
  blast:  { keys: [[0, 'idle'], [0.13, 'castW'], [0.2, 'cast'], [0.36, 'cast'], [0.46, 'idle']], dur: 0.46, hit: 0.19, ki: 18, twist: 0 },
  ult:    { keys: [[0, 'idle'], [0.25, 'charge'], [0.45, 'castW'], [0.55, 'cast'], [2.1, 'cast'], [2.35, 'idle']], dur: 2.35, hit: 0.55, ki: 100, twist: 0 },
  claw:   { keys: [[0, 'idle'], [0.4, 'hookW'], [0.5, 'hook'], [0.68, 'hook'], [0.9, 'idle']], dur: 0.9, hit: 0.49, range: 2.2, dmg: 10, kb: 8, lunge: 12, twist: 0.8, tilt: 1.3, heavy: true, warn: true },
  slam:   { keys: [[0, 'idle'], [0.3, 'upper'], [0.85, 'raise'], [0.97, 'hook'], [1.4, 'idle']], dur: 1.4, hit: 1.0, range: 3.6, dmg: 16, kb: 11, lift: 6, twist: 0, heavy: true, warn: true },
  volley: { keys: [[0, 'idle'], [0.45, 'castW'], [0.56, 'cast'], [0.95, 'cast'], [1.15, 'idle']], dur: 1.15, hit: 0.55, twist: 0, warn: true },
  sun:    { keys: [[0, 'idle'], [0.4, 'raise'], [1.4, 'raise'], [1.6, 'hook'], [2.3, 'idle']], dur: 2.3, hit: 0.1, twist: 0, warn: true },
};

/* ---------------- fighters ---------------- */
function fighter(o) {
  const f = Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, scale: 1, hp: 100, ki: 40, state: 'idle', t: 0, combo: 0, comboT: 0, invuln: 0, blockT: 0, power: 1, twist: 0, aiT: rand(0.3, 1), sunCool: 6, buffer: '', bufferT: 0, anim: rand(0, 5), team: 'good', armor: 1, minHp: 0, speed: 6.4, aura: 0.14, flash: 0, face: null, level: 1, battle: null }, o);
  f.maxHp = o.maxHp || f.hp; f.shown = f.hp;
  const start = POSES[f.state] || POSES.idle;
  f.pose = clonePose(start); f.from = clonePose(start); f.tmp = clonePose(start);
  f.rig = buildCharacter(f.look, stage);
  f.glow = glowSprite(f.look.aura, 3, stage, 0);
  place(f);
  return f;
}
function setState(f, s) { mixPose(f.from, f.pose, f.pose, 0); f.state = s; f.t = 0; f.hitDone = false; f.twist = 0; }
const busy = f => !!MOVES[f.state] || ['hurt', 'down', 'dash', 'floored', 'getup', 'held'].includes(f.state);
const dirTo = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1; return { x: dx / d, z: dz / d, d }; };
const yawTo = (a, b) => Math.atan2(-(b.z - a.z), b.x - a.x);
const faceAt = (f, x, z) => { f.yaw = yawTo(f, { x, z }); };

function nearest(f) {
  let best = null, bd = 1e9;
  for (const o of f.battle?.fighters || []) {
    if (o === f || o.team === f.team || o.state === 'down' || o.gone) continue;
    const d = Math.hypot(o.x - f.x, o.z - f.z);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

class Battle {
  constructor(list, o = {}) {
    this.fighters = list; this.shots = []; this.frozen = false; this.combo = 0; this.comboShow = 0;
    this.player = list.find(f => f.isPlayer) || null;
    Object.assign(this, o);
    for (const f of list) f.battle = this;
  }
  add(f) { f.battle = this; this.fighters.push(f); return f; }
  get boss() { return this.fighters.find(f => f.ai?.boss); }
  clearShots() { for (const s of this.shots) dispose(s.m); this.shots = []; }

  update(dt) {
    this.comboShow -= dt;
    for (const f of this.fighters) {
      if (ZULT.on && ZULT.f.battle === this) {
        /* QAYAMAT moves everyone itself */
        f.anim += dt; f.t += dt; f.invuln -= dt;
        if (f === ZULT.target && ZULT.boom) physics(f, dt); else { animate(f, dt); draw3d(f, dt); }
        f.shown = Math.max(f.hp, f.shown - f.maxHp * dt * 0.35);
        continue;
      }
      if (ULT.on && ULT.f.battle === this && f !== ULT.f && (ULT.hold || !f.isPlayer)) {
        /* enemies are stunned while the ultimate plays out, but can still be thrown around */
        if (!ULT.hold && (f.state === 'hurt' || f.state === 'down')) { f.anim += dt; f.t = Math.min(f.t + dt, 0.2); physics(f, dt); }
        else draw3d(f, 0);
        f.shown = Math.max(f.hp, f.shown - f.maxHp * dt * 0.35);
        continue;
      }
      f.anim += dt; f.t += dt; f.comboT -= dt; f.invuln -= dt; f.bufferT -= dt; f.sunCool -= dt;
      if (f.state === 'block') f.blockT += dt;
      if (!this.frozen && !f.pose_only) {
        if (f.isPlayer) control(f, dt);
        else if (f.ai) think(f, dt);
      }
      physics(f, dt);
      f.shown = Math.max(f.hp, f.shown - f.maxHp * dt * 0.35);
      if (!this.frozen) f.ki = Math.min(100, f.ki + dt * (f.isPlayer ? 5.5 : 1));
    }
    /* keep bodies apart */
    const list = this.fighters;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], g = dirTo(a, b), min = 0.42 * (a.scale + b.scale);
      if (g.d < min && a.state !== 'dash' && b.state !== 'dash' && a.state !== 'down' && b.state !== 'down' && Math.abs(a.y - b.y) < 1.5) { const p = (min - g.d) / 2; a.x -= g.x * p; a.z -= g.z * p; b.x += g.x * p; b.z += g.z * p; }
    }
    for (const s of ULT.hold || ZULT.on ? [] : this.shots) {
      s.m.position.addScaledVector(s.v, dt); s.life -= dt;
      mote(s.m.position, V(), s.owner.look.aura, 0.55, 0.22);
      for (const t of list) {
        if (t.team === s.owner.team || t.invuln > 0 || t.state === 'down') continue;
        if (Math.hypot(s.m.position.x - t.x, s.m.position.z - t.z) < 0.6 * t.scale && Math.abs(s.m.position.y - (t.y + 1.1 * t.scale)) < 1.2 * t.scale) { hurt(t, s.owner, s.dmg, { kb: 5 }); s.life = 0; break; }
      }
      if (s.m.position.y < 0) s.life = 0;
      if (s.life <= 0) { burst(s.m.position, s.owner.look.aura, 10, 3, 0.3); dispose(s.m); }
    }
    this.shots = this.shots.filter(s => s.life > 0);
  }
}

function startMove(f, name) {
  const m = MOVES[name];
  if (m.ki) { if (f.ki < m.ki) return false; f.ki -= m.ki; }
  if (name === 'ult' && f.isPlayer) { beginUltimate(f); return true; }
  setState(f, name); f.twist = m.twist || 0;
  if (name === 'sun') cutIn(f.look, POWERS.zalmat.name, f.look.aura, true);
  if (name === 'slam') AudioSys.sfx('roar');
  if (m.rise) f.vy = m.rise;
  const t = nearest(f);
  if (m.lunge && t) { const g = dirTo(f, t), v = clamp((g.d - 1.1 * f.scale) * 9, 1.5, m.lunge * 1.6); if (g.d < 5) { f.vx = g.x * v; f.vz = g.z * v; } }
  AudioSys.sfx('whoosh');
  return true;
}

function hurt(target, source, dmg, m = {}) {
  const b = target.battle;
  if (!b || target.invuln > 0 || target.state === 'down' || (b.frozen && !m.forced)) return;
  const g = dirTo(source, target), at = V(target.x - g.x * 0.3, target.y + 1.3 * target.scale, target.z - g.z * 0.3);
  const seen = source.isPlayer || target.isPlayer;
  if (target.state === 'block') {
    if (target.blockT < 0.24 && MOVES[source.state] && !m.soft) {
      popText(at, 'PARRY!', '#ffe97a', 52); impact(at, '#ffe97a', true); AudioSys.sfx('parry'); G.hitstop = 0.18; slowMo(0.35, 0.6);
      setState(source, 'hurt'); source.t = -1; target.ki = Math.min(100, target.ki + 30);
      return;
    }
    AudioSys.sfx('block'); burst(at, '#cfe8ff', 10, 4, 0.25);
    target.hp = Math.max(target.minHp, target.hp - dmg * 0.18); target.vx = g.x * 3; target.vz = g.z * 3;
    return;
  }
  dmg *= target.armor;
  target.hp = Math.max(target.minHp, target.hp - dmg);
  target.flash = seen ? 0.12 : 0;
  if (seen) popText(at.clone().add(V(0, 0.5, 0)), String(Math.max(1, Math.round(dmg * 10))), target.isPlayer ? '#ff7a6a' : m.heavy ? '#ffd23a' : '#ffffff', m.heavy ? 42 : 28);
  impact(at, source.look.aura, m.heavy && seen);
  if (!m.soft && seen) { AudioSys.sfx(m.heavy ? 'heavy' : 'punch'); G.hitstop = m.heavy ? 0.11 : 0.05; shake(m.heavy ? 0.3 : 0.1); if (m.heavy && source.isPlayer) G.impact = 0.07; }
  if (ULT.on && source === ULT.f) { ULT.tally += dmg; ULT.tallyT = 2; }
  if (m.heavy && seen) shockwave(at, 0.018, 1.1, 0.35);
  const flinch = !target.ai?.boss || (ULT.on && source === ULT.f) || (m.heavy && Math.random() < 0.4);
  if (target.hp <= 0) { setState(target, 'down'); target.vy = 6; target.vx = g.x * 5; target.vz = g.z * 5; target.diedAt = G.time; }
  else if (flinch) {
    setState(target, 'hurt'); target.t = m.heavy ? -0.25 : 0;
    const kb = (m.kb || 3) * (target.ai?.boss ? 0.35 : 1);
    target.vx = g.x * kb; target.vz = g.z * kb;
    if (m.lift && !target.ai?.boss) target.vy = m.lift;
  }
  target.ki = Math.min(100, target.ki + 4);
  if (!m.soft) source.ki = Math.min(100, source.ki + 8);
  if (source.isPlayer) { b.combo++; b.comboShow = 1.8; } else if (target.isPlayer) b.combo = 0;
}
/* damage everything hostile inside a circle */
function blastArea(owner, x, z, radius, dmg, o = {}) {
  for (const t of owner.battle?.fighters || []) if (t.team !== owner.team && Math.hypot(t.x - x, t.z - z) < radius + 0.35 * t.scale) hurt(t, owner, dmg * owner.power, o);
}

function shoot(f, target, spread, speed, dmg) {
  const from = V(f.x, f.y + 1.35 * f.scale, f.z);
  const to = target ? V(target.x, target.y + 1.1 * target.scale, target.z) : from.clone().add(V(Math.cos(f.yaw), 0, -Math.sin(f.yaw)));
  const dir = to.sub(from).normalize().applyAxisAngle(UP, spread);
  const core = new THREE.Mesh(G3.sph(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  core.position.copy(from).addScaledVector(dir, 0.7); stage.add(core);
  glowSprite(f.look.aura, 1.5, core);
  const halo = new THREE.Mesh(G3.tor(0.28, 0.025, 20), addMat(f.look.aura, 0.9)); core.add(halo); core.lookAt(core.position.clone().add(dir));
  f.battle.shots.push({ m: core, v: dir.multiplyScalar(speed), owner: f, dmg, life: 2.4 });
}

function resolve(f, m) {
  const t = f.isPlayer ? (f.aim && f.aim.state !== 'down' ? f.aim : null) : nearest(f);
  if (f.state === 'blast') { AudioSys.sfx('blast'); shoot(f, t, 0, 17, 11 * f.power); return; }
  if (f.state === 'volley') { AudioSys.sfx('blast'); for (const s of [-0.28, 0, 0.28]) shoot(f, t, s, 10, 8 * f.power); return; }
  if (f.state === 'ult') { AudioSys.sfx('beam'); doFlash(0.55, f.look.aura); castPower(f, t || (f.isPlayer ? ULT.aim : null)); return; }
  if (f.state === 'sun') { blackSun(f, t); return; }
  if (m.tilt !== undefined) slashArc(f, f.look.aura, m.tilt, m.heavy);
  if (f.state === 'slam') {
    const p = V(f.x, 0.06, f.z);
    ring(p, 0xff4a2a, m.range, 0.5, true); burst(p, '#ff5a2a', 40, 8, 0.5, 8); shake(0.5); AudioSys.sfx('explosion');
    for (const o of f.battle.fighters) if (o.team !== f.team && Math.hypot(o.x - f.x, o.z - f.z) < m.range && o.y < 0.6) hurt(o, f, m.dmg * f.power, m);
    return;
  }
  const fwd = { x: Math.cos(f.yaw), z: -Math.sin(f.yaw) };
  for (const o of f.battle.fighters) {
    if (o.team === f.team) continue;
    const g = dirTo(f, o);
    if (g.d < m.range * f.scale && fwd.x * g.x + fwd.z * g.z > 0.35 && Math.abs(o.y - f.y) < 1.8 * Math.max(1, o.scale)) hurt(o, f, m.dmg * f.power, m);
  }
}

/* ================= seven special powers ================= */
const FIVE = ['#ff6a1a', '#22c4ff', '#3affa8', '#ffb81e', '#a890ff'];
/* direction and distance from caster to its target (or straight ahead) */
function aim(f, t) {
  if (t) { const g = dirTo(f, t); return { x: g.x, z: g.z, d: clamp(g.d, 3, 20), tx: t.x, tz: t.z }; }
  const x = Math.cos(f.yaw), z = -Math.sin(f.yaw);
  return { x, z, d: 6, tx: f.x + x * 6, tz: f.z + z * 6 };
}
const POWERS = {
  aatish: { name: 'SHOLA AZHDAHA', cast(f, t) {
    const a = aim(f, t), g = new THREE.Group(), segs = [];
    const body = new THREE.MeshBasicMaterial({ color: '#ff7a14' }), belly = new THREE.MeshBasicMaterial({ color: '#ffd23a' });
    for (let i = 0; i < 18; i++) {
      const s = new THREE.Group();
      const r = i ? 0.42 * (1 - i / 22) : 0.46;
      s.add(new THREE.Mesh(G3.sph(r, 12, 10), body));
      if (i) { const fin = new THREE.Mesh(G3.cone(r * 0.45, r * 1.8, 4), belly); fin.position.y = r; s.add(fin); glowSprite('#ff5a10', r * 4.5, s, 0.65); }
      else {
        for (const k of [1, -1]) {
          const jaw = new THREE.Mesh(G3.cone(0.28, 0.85, 8), k > 0 ? body : belly); jaw.rotation.z = -Math.PI / 2 - k * 0.25; jaw.position.set(0.55, k * 0.17, 0); s.add(jaw);
          const horn = new THREE.Mesh(G3.cone(0.09, 0.8, 6), belly); horn.rotation.set(k * 0.45, 0, 1.15); horn.position.set(-0.35, 0.4, k * 0.25); s.add(horn);
          const eye = new THREE.Mesh(G3.sph(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' })); eye.position.set(0.28, 0.2, k * 0.33); s.add(eye);
          const whisker = new THREE.Mesh(G3.lock([0.6, 0.05, k * 0.2], [0.4, 0, k * 0.8], [-0.2, 0.2, k * 0.9], [-0.9, 0.1, k * 0.7], 0.045), belly); s.add(whisker);
        }
        glowSprite('#ff8a1e', 3.4, s, 0.8);
      }
      g.add(s); segs.push(s);
    }
    const start = V(f.x, 1.3, f.z), side = V(-a.z, 0, a.x);
    const path = k => { const d = k * (a.d + 5); return V(start.x + a.x * d, 1.35 + Math.sin(k * 9) * 0.7 + (k < 0.15 ? 0 : 0.2), start.z + a.z * d).addScaledVector(side, Math.sin(k * 11) * 1.1 * Math.min(1, k * 3)); };
    let tick = 0;
    addFx(1.7, g, (o, k, dt) => {
      segs.forEach((s, i) => {
        const q = k * 1.3 - i * 0.022;
        s.visible = q > 0;
        if (!s.visible) return;
        s.position.copy(path(q));
        if (!i) { const n = path(q + 0.01).sub(s.position).normalize(); s.quaternion.setFromUnitVectors(V(1, 0, 0), n); }
        if (Math.random() < 0.35) mote(s.position.clone().add(jitter(0.35)), V(0, rand(0.5, 2.5), 0), pick(['#ff4a10', '#ff9a1e', '#ffd23a']), 0.4, 0.45);
      });
      const h = segs[0].position;
      if ((tick -= dt) <= 0) { tick = 0.14; blastArea(f, h.x, h.z, 1.5, 15, { soft: true, kb: 7, lift: 4 }); }
      shake(0.12);
    }, () => { burst(segs[0].position, '#ff7a1a', 50, 9, 0.7, 3); ring(V(segs[0].position.x, 0.1, segs[0].position.z), '#ff8a1e', 5, 0.6, true); });
  } },

  darya: { name: 'SAMANDAR KA QEHR', cast(f, t) {
    const a = aim(f, t);
    const g = new THREE.Group(); g.rotation.y = Math.atan2(-a.z, a.x);
    const curl = (r, color, op, wide) => {
      const geo = new THREE.CylinderGeometry(r, r, wide, 28, 24, true, -0.5, 3.7);
      geo.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false }));
      m.rotation.z = Math.PI; m.userData.base = geo.attributes.position.array.slice(); g.add(m);
      return m;
    };
    const sheets = [curl(1.9, '#0a62b8', 0.75, 8.5), curl(1.6, '#28b8f0', 0.6, 8), curl(1.25, '#a8f0ff', 0.45, 7.5)];
    const sx = f.x + a.x * 0.8, sz = f.z + a.z * 0.8;
    let tick = 0;
    addFx(1.6, g, (o, k, dt, el) => {
      const d = k * (a.d + 6), rise = Math.min(1, k * 5) * Math.min(1, (1 - k) * 4);
      o.position.set(sx + a.x * d, 1.1 * rise, sz + a.z * d); o.scale.set(rise, rise * 1.25, 1);
      sheets.forEach((m, i) => {
        const p = m.geometry.attributes.position, b = m.userData.base;
        for (let j = 0; j < p.count; j++) { const w = 1 + Math.sin(el * 14 + b[j * 3 + 2] * 2.4 + i * 2) * 0.1; p.setXY(j, b[j * 3] * w, b[j * 3 + 1] * w); }
        p.needsUpdate = true;
      });
      for (let i = 0; i < 7; i++) mote(V(o.position.x + a.x * rand(0.5, 1.8) - a.z * rand(-4, 4), rand(0.2, 3) * rise, o.position.z + a.z * rand(0.5, 1.8) + a.x * rand(-4, 4)), V(a.x * 3, rand(0, 4), a.z * 3), pick(['#ffffff', '#bff4ff', '#4ac8ff']), rand(0.15, 0.45), 0.5, 8);
      if ((tick -= dt) <= 0) { tick = 0.16; for (const side of [-2.6, 0, 2.6]) blastArea(f, o.position.x - a.z * side, o.position.z + a.x * side, 1.4, 7, { soft: true, kb: 9, lift: 4 }); }
      shake(0.14);
    });
  } },

  hawa: { name: 'TOOFAN-E-ZAYAN', cast(f, t) {
    const a = aim(f, t);
    for (const [i, off] of [0, -2.4, 2.4].entries()) {
      const g = new THREE.Group(), rings = [];
      for (let k = 0; k < 13; k++) {
        const m = new THREE.Mesh(new THREE.TorusGeometry(0.18 + k * 0.1, 0.035 + k * 0.006, 5, 28, 4.6), addMat(k % 3 ? '#3affa8' : '#ffffff', 0.7));
        m.rotation.x = Math.PI / 2; m.position.y = 0.15 + k * 0.3; g.add(m); rings.push(m);
      }
      const funnel = new THREE.Mesh(G3.cyl(1.45, 0.15, 4, 24, true), addMat('#2ad890', 0.18)); funnel.position.y = 2; g.add(funnel);
      let tick = 0.2;
      const sx = f.x - a.z * off * 0.4, sz = f.z + a.x * off * 0.4;
      addFx(1.9 + i * 0.1, g, (o, k, dt, el) => {
        const q = smooth(clamp(k * 1.25, 0, 1));
        o.position.set(lerp(sx, a.tx - a.z * off * 0.35, q) + Math.sin(el * 7 + i * 2) * 0.5, 0, lerp(sz, a.tz + a.x * off * 0.35, q) + Math.cos(el * 6 + i) * 0.5);
        o.scale.setScalar(Math.min(1, k * 5) * Math.min(1, (1 - k) * 5));
        rings.forEach((r, n) => { r.rotation.z = el * (13 + n) + n; r.position.x = Math.sin(el * 5 + n * 0.5) * n * 0.02; });
        if (Math.random() < 0.8) { const an = el * 14 + rand(0, 2), r = rand(0.4, 1.4); mote(V(o.position.x + Math.cos(an) * r, rand(0, 3.6), o.position.z + Math.sin(an) * r), V(-Math.sin(an) * 6, 2, Math.cos(an) * 6), pick(['#e0fff2', '#3affa8']), 0.2, 0.3); }
        if ((tick -= dt) <= 0) { tick = 0.17; blastArea(f, o.position.x, o.position.z, 1.1, 3.4, { soft: true, kb: 1, lift: 5 }); }
      });
    }
    shake(0.3);
  } },

  sang: { name: 'CHATTAN KA PANJA', cast(f, t) {
    const a = aim(f, t), reach = a.d + 3;
    const n = Math.ceil(reach / 0.9);
    const rockMat = celMaterial();
    let next = 0;
    const g = new THREE.Group();
    const spikes = [];
    addFx(2.1, g, (o, k, dt, el) => {
      while (next <= n && el > next * 0.055) {
        const d = 1 + next * (reach - 1) / n, x = f.x + a.x * d, z = f.z + a.z * d, h = 1.2 + next / n * 2;
        const s = group(g, x, -h, z);
        part(s, G3.cone(h * 0.24, h, 6), '#a8784a', [0, h / 2, 0], { rot: [rand(-0.15, 0.15), rand(0, 3), rand(-0.15, 0.15)] });
        for (let i = 0; i < 3; i++) { const an = rand(0, TAU), hh = h * rand(0.35, 0.65); part(s, G3.cone(hh * 0.25, hh, 5), i % 2 ? '#8a5c38' : '#c89a64', [Math.cos(an) * h * 0.24, hh / 2, Math.sin(an) * h * 0.24], { rot: [Math.sin(an) * 0.35, 0, -Math.cos(an) * 0.35] }); }
        part(s, G3.oct(h * 0.07), '#ffc83a', [0, h * 0.28, h * 0.2], { glow: true });
        finish(s, rockMat, inkMat);
        spikes.push({ s, h, born: el });
        burst(V(x, 0.2, z), '#d8a05a', 10, 4, 0.5, 9);
        blastArea(f, x, z, 1.2, 9, { soft: false, heavy: true, kb: 4, lift: 7 });
        shake(0.28); if (next % 2 === 0) AudioSys.sfx('heavy');
        next++;
      }
      for (const p of spikes) { const age = el - p.born; p.s.position.y = -p.h * (1 - easeOut(clamp(age * 7, 0, 1))) - Math.max(0, el - 1.6) * 6; }
    });
  } },

  barf: { name: 'CHANDNI KA TOOFAN', cast(f, t) {
    const a = aim(f, t);
    const g = new THREE.Group();
    const moon = group(g, f.x + a.x * a.d * 0.5, 6.2, f.z + a.z * a.d * 0.5);
    moon.add(new THREE.Mesh(G3.sph(0.9, 24, 18), new THREE.MeshBasicMaterial({ color: '#f4f6ff' })));
    glowSprite('#a890ff', 6.5, moon, 0.9);
    const halo = new THREE.Mesh(G3.tor(1.5, 0.04, 48), addMat('#d8ccff', 0.9)); moon.add(halo);
    const ice = addMat('#bfe4ff', 0.92), core = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const shards = [];
    let next = 0.35, tick = 0.7;
    addFx(2.2, g, (o, k, dt, el) => {
      moon.scale.setScalar(easeOut(clamp(el * 3, 0, 1)) * Math.min(1, (1 - k) * 5));
      halo.rotation.set(el * 1.4, el, 0);
      while (el > next && el < 1.7) {
        next += 0.045;
        const s = new THREE.Group();
        s.add(new THREE.Mesh(G3.oct(0.2), ice));
        const c = new THREE.Mesh(G3.oct(0.1), core); s.add(c);
        s.scale.set(1, 3.8, 1);
        const target = V(a.tx + rand(-2.4, 2.4), 0.3, a.tz + rand(-2.4, 2.4));
        s.position.copy(moon.position).add(jitter(1.2));
        s.quaternion.setFromUnitVectors(UP, target.clone().sub(s.position).normalize());
        g.add(s); shards.push({ s, from: s.position.clone(), to: target, t: 0 });
      }
      for (const p of shards) {
        if (p.t >= 1) continue;
        p.t = Math.min(1, p.t + dt * 3.2);
        p.s.position.lerpVectors(p.from, p.to, p.t * p.t);
        if (p.t >= 1) { burst(p.to, '#bff0ff', 5, 3, 0.25, 5); if (Math.random() < 0.3) ring(V(p.to.x, 0.08, p.to.z), '#d8ccff', 1, 0.35, true); }
      }
      if (el > 0.7 && el < 1.9 && (tick -= dt) <= 0) { tick = 0.16; blastArea(f, a.tx, a.tz, 2.6, 7.5, { soft: true, kb: 2, lift: 1 }); AudioSys.sfx('block'); shake(0.12); }
    });
  } },

  noor: { name: 'PAANCH ROSHNIYAN', cast(f, t) {
    const g = new THREE.Group();
    const beam = makeBeam('#3ac8ff', g);
    let tick = 0;
    addFx(1.6, g, (o, k, dt, el) => {
      const dir = V(Math.cos(f.yaw), 0, -Math.sin(f.yaw));
      const from = V(f.x, f.y + 1.35 * f.scale, f.z).addScaledVector(dir, 0.75);
      const open = Math.min(1, k * 7) * Math.min(1, (1 - k) * 5);
      setBeam(beam, from, from.clone().addScaledVector(dir, 20), open);
      for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
        const d = (el * 17 + i * 3 + j * 9) % 18, an = d * 1.4 - el * 14 + i * TAU / 5;
        mote(from.clone().addScaledVector(dir, d).add(V(-dir.z * Math.cos(an) * 0.95, Math.sin(an) * 0.95, dir.x * Math.cos(an) * 0.95)), V(), FIVE[i], 0.55 * open, 0.16);
      }
      shake(0.14); f.invuln = 0.15;
      if ((tick -= dt) <= 0) {
        tick = 0.13;
        for (const o2 of f.battle.fighters) {
          if (o2.team === f.team) continue;
          const rel = V(o2.x - f.x, 0, o2.z - f.z), along = rel.dot(dir), off = Math.abs(rel.x * dir.z - rel.z * dir.x);
          if (along > 0 && off < 1.3) { hurt(o2, f, 6.5 * f.power, { soft: true, kb: 5, lift: 2 }); bolt(V(o2.x + rand(-2, 2), 9, o2.z + rand(-2, 2)), V(o2.x, 0, o2.z), 0x9fdcff); }
        }
      }
    });
  } },

  zalmat: { name: 'KAALA SURAJ', cast(f, t) { blackSun(f, t); } },
};
function castPower(f, t) { POWERS[f.special].cast(f, t); }

function blackSun(f, t, forced) {
  const a = aim(f, t);
  const start = V(f.x, 5.4, f.z), end = V(a.tx, 0.5, a.tz);
  const g = new THREE.Group();
  const sun = group(g);
  sun.add(new THREE.Mesh(G3.sph(1, 28, 20), new THREE.MeshBasicMaterial({ color: '#0a0006' })));
  glowSprite('#ff0a2a', 5.5, sun);
  const halos = [0, 1, 2].map(i => { const m = new THREE.Mesh(G3.tor(1.35 + i * 0.28, 0.035, 48), addMat(i === 1 ? '#ff9a3a' : '#ff1438', 0.85)); sun.add(m); return m; });
  const warn = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.4, 48), addMat('#ff1438', 0.9)); warn.rotation.x = -Math.PI / 2; warn.position.set(end.x, 0.08, end.z); g.add(warn);
  let boom = false;
  addFx(2.1, g, (o, k, dt, el) => {
    halos.forEach((h, i) => h.rotation.set(el * (3 + i), el * (2 - i), i));
    if (el < 1.35) { sun.position.copy(start); sun.scale.setScalar(0.2 + Math.min(1, el) * 0.95); for (let i = 0; i < 3; i++) { const j = jitter(4); mote(start.clone().add(j), j.multiplyScalar(-2.4), '#ff2a4a', 0.35, 0.4); } }
    else if (el < 1.7) sun.position.lerpVectors(start, end, Math.pow((el - 1.35) / 0.35, 2));
    else if (!boom) {
      boom = true; sun.visible = warn.visible = false;
      megaBlast(end.x, end.z, '#ff0a30', '#ff9a3a', 1.15); G.impact = 0.14; G.hitstop = 0.12; FXP.zoomT = 0.18; AudioSys.sfx('drop');
      impact(end, '#ff1438', true); ring(V(end.x, 0.1, end.z), 0xff2a4a, 9, 0.7, true); ring(V(end.x, 0.12, end.z), 0xffd0a0, 6, 0.5, true); burst(end, '#ff2a4a', 90, 13, 0.8, 6); shake(0.8); doFlash(0.9, '#ff1030'); AudioSys.sfx('explosion');
      for (const o2 of f.battle?.fighters || []) if (o2.team !== f.team && (forced || Math.hypot(o2.x - end.x, o2.z - end.z) < 3.4)) hurt(o2, f, 34 * f.power, { heavy: true, kb: 12, lift: 7, forced });
    }
  });
}

/* ---------------- control and AI ---------------- */
function control(f, dt) {
  for (const k of ['KeyJ', 'KeyK', 'KeyI', 'KeyL', 'KeyU']) if (pressed[k]) { f.buffer = k; f.bufferT = 0.3; }
  if (['down', 'floored', 'getup', 'held'].includes(f.state)) return;
  const near = nearest(f);
  /* WASD is relative to the camera, so the player can run anywhere */
  const gx = Math.cos(cam.yaw), gz = Math.sin(cam.yaw);
  const fw = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const rt = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  let mx = gx * fw - gz * rt, mz = gz * fw + gx * rt;
  const len = Math.hypot(mx, mz) || 1; mx /= len; mz /= len;
  const moving = fw || rt;
  const m = MOVES[f.state];
  if ((pressed.ShiftLeft || pressed.ShiftRight) && f.state !== 'ult' && f.ki >= 6) {
    f.ki -= 6; setState(f, 'dash'); f.invuln = 0.3; f.vx = (moving ? mx : Math.cos(f.yaw)) * 19; f.vz = (moving ? mz : -Math.sin(f.yaw)) * 19; if (moving) f.yaw = Math.atan2(-mz, mx); AudioSys.sfx('whoosh'); return;
  }
  if ((!busy(f) || (m && f.hitDone && f.t > m.hit + 0.04 && f.state !== 'ult')) && f.bufferT > 0) {
    const k = f.buffer; f.bufferT = 0;
    const act = k === 'KeyJ' ? (f.comboT > 0 ? ['punch', 'punch2', 'punch3'][f.combo % 3] : 'punch') : k === 'KeyK' ? 'kick' : k === 'KeyI' ? 'upper' : k === 'KeyL' ? 'blast' : 'ult';
    /* gentle aim help: close enemies for strikes, enemies in view for energy attacks */
    const ahead = o => { const d = dirTo(f, o); return d.x * gx + d.z * gz; };
    const inView = f.battle.fighters.filter(o => o.team !== f.team && o.state !== 'down' && ahead(o) > 0.55).sort((a, b) => (b.ai?.boss ? 1 : 0) - (a.ai?.boss ? 1 : 0) || ahead(b) - ahead(a))[0];
    const close = near && dirTo(f, near).d < 4.5 ? near : null;
    f.aim = act === 'ult' || act === 'blast' ? inView || close : close;
    f.yaw = f.aim ? yawTo(f, f.aim) : moving ? Math.atan2(-mz, mx) : -cam.yaw;
    if (startMove(f, act)) { if (act.startsWith('punch')) { f.combo = act === 'punch' ? 1 : f.combo + 1; f.comboT = 0.75; } }
    else popText(V(f.x, 2.3, f.z), 'ENERGY KAM!', '#9fc8ff', 22);
    return;
  }
  if (busy(f)) return;
  if (keys.KeyF) { if (f.state !== 'block') { setState(f, 'block'); f.blockT = 0; if (near && dirTo(f, near).d < 6) f.yaw = yawTo(f, near); } f.vx = f.vz = 0; return; }
  if (moving) { let dy = Math.atan2(-mz, mx) - f.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); f.yaw += dy * Math.min(1, dt * 16); }
  const sp = moving ? f.speed : 0;
  f.vx = lerp(f.vx, mx * sp, 1 - Math.pow(1e-6, dt)); f.vz = lerp(f.vz, mz * sp, 1 - Math.pow(1e-6, dt));
  if (pressed.Space && f.y <= 0.001) { f.vy = 8; AudioSys.sfx('whoosh'); }
  const s = f.y > 0.001 ? 'jump' : moving ? 'run' : 'idle';
  if (f.state !== s) setState(f, s);
}

function think(f, dt) {
  if (busy(f)) return;
  const t = nearest(f);
  if (!t) { f.vx = f.vz = 0; if (f.state !== 'idle') setState(f, 'idle'); return; }
  const g = dirTo(f, t), boss = f.ai.boss, rage = f.ai.rage;
  const reach = boss ? 2.1 : f.ai.ranged ? 4.5 : 1.35 * f.scale;
  f.aiT -= dt;
  if (f.aiT <= 0 && (boss || g.d < reach + 0.6)) {
    let c;
    if (boss) {
      const list = g.d < reach + 0.5 ? ['claw', 'claw', 'claw', 'slam', 'vanish'] : ['volley', 'claw', 'volley', 'slam', 'vanish'];
      if (rage) list.push('volley', 'sun', 'vanish');
      c = pick(list);
      if (c === 'vanish') {
        burst(V(f.x, 1.4, f.z), '#ff1438', 26, 3, 0.55, 0);
        f.x = t.x - Math.cos(t.yaw) * 1.8; f.z = t.z + Math.sin(t.yaw) * 1.8;
        burst(V(f.x, 1.4, f.z), '#ff1438', 26, 3, 0.55, 0); AudioSys.sfx('whoosh'); c = 'claw';
      }
      if (c === 'claw' && dirTo(f, t).d > 6) c = 'volley';
      if (c === 'sun' && f.sunCool > 0) c = 'claw';
      if (c === 'sun') f.sunCool = 12;
    } else c = pick(f.ai.moves);
    f.yaw = yawTo(f, t);
    startMove(f, c);
    if (c === 'slam') { const n = dirTo(f, t); f.vy = 9; f.vx = n.x * Math.min(9, n.d); f.vz = n.z * Math.min(9, n.d); }
    f.aiT = rand(...f.ai.cool) + MOVES[c].dur;
    return;
  }
  const sp = g.d > reach ? f.speed : 0;
  f.vx = g.x * sp; f.vz = g.z * sp;
  const s = sp ? 'run' : 'idle';
  if (f.state !== s) setState(f, s);
}

/* ---------------- motion ---------------- */
function sampleMove(out, m, t) {
  const k = m.keys; let i = 0;
  while (i < k.length - 2 && t >= k[i + 1][0]) i++;
  const [t0, a] = k[i], [t1, b] = k[i + 1], q = clamp((t - t0) / (t1 - t0 || 1), 0, 1);
  return mixPose(out, POSES[a], POSES[b], t1 - t0 < 0.1 ? easeOut(q) : smooth(q));
}
function animate(f, dt) {
  const m = MOVES[f.state];
  if (m) { sampleMove(f.tmp, m, f.t); mixPose(f.pose, f.from, f.tmp, clamp(f.t / 0.05, 0, 1)); return; }
  let target = POSES[f.state] || POSES.idle;
  const t = f.tmp;
  if (f.state === 'run') {
    const p = f.anim * 12, s = Math.sin(p);
    t.lean = 0.34; t.head = -0.15;
    t.lF[0] = s * 0.95 + 0.12; t.lF[1] = t.lF[0] - (0.35 + 1.15 * Math.max(0, Math.cos(p)));
    t.lB[0] = -s * 0.95 + 0.12; t.lB[1] = t.lB[0] - (0.35 + 1.15 * Math.max(0, -Math.cos(p)));
    t.aF[0] = -s - 0.15; t.aF[1] = t.aF[0] + 1.35; t.aB[0] = s - 0.15; t.aB[1] = t.aB[0] + 1.35;
    target = t; f.twist = s * 0.2;
  } else if (f.state === 'idle' || f.state === 'stand') {
    const b = Math.sin(f.anim * (f.state === 'idle' ? 3.2 : 1.8)), p = POSES[f.state];
    mixPose(t, p, p, 0);
    t.lean += b * 0.03; t.aF[0] += b * 0.07; t.aB[1] -= b * 0.07; t.lF[0] += b * 0.03;
    target = t; f.twist = f.state === 'idle' ? 0.12 : 0;
  } else if (f.state === 'jump') target = f.vy > 0 ? POSES.jump : POSES.fall;
  blendPose(f.pose, target, 1 - Math.pow(1e-8, dt));
}
function physics(f, dt) {
  const m = MOVES[f.state];
  if (m) {
    if (f.state !== 'slam' && f.t > 0.09) { f.vx *= Math.pow(0.0005, dt); f.vz *= Math.pow(0.0005, dt); }
    if (!f.hitDone && f.t >= m.hit && !f.pose_only) { f.hitDone = true; resolve(f, m); }
    if (f.t >= m.dur) setState(f, 'idle');
  } else if (f.state === 'hurt' && f.t > 0.34 && f.y <= 0.001) setState(f, 'idle');
  else if (f.state === 'dash') { mote(V(f.x, f.y + rand(0.4, 1.6), f.z), V(), f.look.aura, 0.8, 0.22); if (f.t > 0.18) { setState(f, 'idle'); f.vx *= 0.2; f.vz *= 0.2; } }
  if (f.state === 'hurt' || f.state === 'down' || f.state === 'floored') { f.vx *= Math.pow(0.03, dt); f.vz *= Math.pow(0.03, dt); }
  if (!f.fly) f.vy -= (f.state === 'ult' ? 6 : 22) * dt;
  if (f.state === 'dash') f.vy = 0;
  f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
  if (f.y <= 0) { if (f.vy < -6) burst(V(f.x, 0.1, f.z), '#b8a8d8', 12, 3, 0.45, 1); f.y = 0; f.vy = 0; }
  if (arena && f.y < 1.6) for (const o of arena.blocks) {
    const ox = f.x - o.x, oz = f.z - o.z, od = Math.hypot(ox, oz), min = o.r + 0.3;
    if (od < min && od > 0.001) { f.x = o.x + ox / od * min; f.z = o.z + oz / od * min; }
  }
  const d = Math.hypot(f.x, f.z);
  if (d > RADIUS - 0.4) {
    f.x *= (RADIUS - 0.4) / d; f.z *= (RADIUS - 0.4) / d;
    if (f.state === 'hurt' && Math.hypot(f.vx, f.vz) > 4) { impact(V(f.x, 1.3, f.z), '#ffffff', true); shake(0.4); AudioSys.sfx('heavy'); f.vx *= -0.3; f.vz *= -0.3; }
  }
  if (f.battle && !f.battle.frozen && (!busy(f) || f.state === 'ult') && (!f.isPlayer || f.state === 'ult')) {
    /* the player's beam follows its locked target, or wherever the camera looks */
    const t = f.isPlayer ? (f.aim && f.aim.state !== 'down' ? f.aim : { x: f.x + Math.cos(cam.yaw), z: f.z + Math.sin(cam.yaw) }) : nearest(f);
    if (t) { let dy = yawTo(f, t) - f.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); f.yaw += dy * Math.min(1, dt * (f.state === 'ult' ? 1.6 : 14)); }
  }
  animate(f, dt);
  draw3d(f, dt);
}
function place(f) {
  f.rig.root.position.set(f.x, f.y, f.z); f.rig.root.rotation.y = f.yaw; f.rig.root.scale.setScalar(f.scale);
  f.rig.shadow.position.set(f.x, 0.025, f.z); f.rig.shadow.scale.setScalar(f.scale * clamp(1 - f.y * 0.18, 0.4, 1));
}
function draw3d(f, dt) {
  applyPose(f, dt, G.time);
  place(f);
  f.flash = Math.max(0, f.flash - dt);
  f.rig.mat.userData.flash.value = f.flash > 0.04 ? 0.85 : 0;
  const m = MOVES[f.state];
  const powered = f.aura > 0.5 || f.state === 'ult' || f.state === 'sun' || (f.isPlayer && f.ki >= 100);
  f.glow.position.set(f.x, f.y + 1.1 * f.scale, f.z); f.glow.scale.set(2.2 * f.scale, 3.4 * f.scale, 1);
  f.glow.material.opacity = 0;
  if (powered && !f.gone && Math.random() < dt * 16) mote(V(f.x + (Math.random() < 0.5 ? -1 : 1) * rand(0.45, 0.8) * f.scale, f.y + rand(0, 0.7), f.z + rand(-0.6, 0.6) * f.scale), V(0, rand(1.5, 3.5), 0), f.look.aura, 0.26, 0.5);
  if (f.ai?.boss && m?.warn && f.t < m.hit && Math.random() < dt * 30) mote(V(f.x + rand(-0.8, 0.8), rand(0, 2.6), f.z + rand(-0.8, 0.8)), V(0, 2, 0), '#ff1010', 0.5, 0.3);
}

/* ================= HUD (2D overlay) ================= */
let vw = 1280, vh = 720;
function txt(s, x, y, size, color, align = 'center', italic = true) {
  u.font = `${italic ? 'italic ' : ''}900 ${size}px Impact, "Arial Black", sans-serif`;
  u.textAlign = align; u.lineJoin = 'round'; u.lineWidth = Math.max(3, size / 7);
  u.strokeStyle = '#0c0514e8'; u.strokeText(s, x, y); u.fillStyle = color; u.fillText(s, x, y);
}
function plain(s, x, y, size, color, align = 'center') {
  u.font = `700 ${size}px "Trebuchet MS", sans-serif`; u.textAlign = align; u.lineJoin = 'round'; u.lineWidth = 4;
  u.strokeStyle = '#0c0514d0'; u.strokeText(s, x, y); u.fillStyle = color; u.fillText(s, x, y);
}
function hpBar(x, y, w, h, v, trail, colors, flip) {
  const shape = to => { const a = flip ? x + w - w * to : x, b = flip ? x + w : x + w * to; u.beginPath(); u.moveTo(a + h * 0.5, y); u.lineTo(b + h * 0.5, y); u.lineTo(b, y + h); u.lineTo(a, y + h); u.closePath(); };
  shape(1); u.fillStyle = '#0c0616cc'; u.fill(); u.strokeStyle = '#fff'; u.lineWidth = 2; u.stroke();
  if (trail > v) { shape(trail); u.fillStyle = '#ffffffb0'; u.fill(); }
  if (v > 0.002) { const g = u.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, colors[0]); g.addColorStop(1, colors[1]); shape(clamp(v, 0, 1)); u.fillStyle = g; u.fill(); }
}
function portrait(look, x, y, color, flip) {
  u.save();
  u.beginPath(); u.arc(x, y, 34, 0, TAU); u.fillStyle = '#1a0e28'; u.fill(); u.clip();
  u.translate(x, y + 8); u.scale(flip ? -1.9 : 1.9, 1.9);
  head(u, -2, 0, 0, look, G.time, null, 0);
  u.restore();
  u.strokeStyle = color; u.lineWidth = 4; u.beginPath(); u.arc(x, y, 34, 0, TAU); u.stroke();
}
function toScreen(pos) {
  const p = pos.clone().project(camera);
  return p.z < 1 ? { x: (p.x + 1) / 2 * vw, y: (1 - p.y) / 2 * vh } : null;
}
function battleHud(b) {
  const p = b.player, boss = b.boss;
  if (b.tags) for (const f of b.fighters) {
    if (!f.name || f.gone) continue;
    const s = toScreen(V(f.x, f.y + 2.15 * f.scale, f.z));
    if (s) plain(`${f.name}  Lv ${f.level}`, s.x, s.y, 17, f.team === 'good' ? '#bfe8ff' : '#ffd0c0');
  }
  if (!p || b.frozen) return;
  portrait(p.look, 52, 56, p.look.aura);
  txt(p.name, 96, 38, 28, '#fff', 'left'); plain('Lv ' + p.level, 480, 36, 17, '#ffe27a', 'right');
  hpBar(96, 46, 390, 22, p.hp / p.maxHp, p.shown / p.maxHp, ['#8affb0', '#149a5a']);
  hpBar(92, 76, 270, 11, p.ki / 100, 0, p.ki >= 100 ? ['#fffce0', '#ffb81e'] : ['#8ae4ff', '#1a5ae0']);
  if (p.ki >= 100) txt('U = ' + POWERS[p.special].name, 96, 120, 22 + Math.sin(G.time * 9), '#fff6c8', 'left');
  if (boss) {
    portrait(boss.look, vw - 52, 56, '#ff3a4a', true);
    txt(boss.name, vw - 96, 38, 28, '#ffb0b8', 'right'); plain('Lv ' + boss.level, vw - 486, 36, 17, '#ff9aa8', 'left');
    hpBar(vw - 496, 46, 390, 22, boss.hp / boss.maxHp, boss.shown / boss.maxHp, ['#ff7a8a', '#a8001c'], true);
  }
  radar(b);
  if (boss && boss.state !== 'down') {
    const sp = toScreen(V(boss.x, boss.y + 1.4 * boss.scale, boss.z));
    if (!sp || sp.x < 20 || sp.x > vw - 20) {
      let off = Math.atan2(boss.z - p.z, boss.x - p.x) - cam.yaw; off = Math.atan2(Math.sin(off), Math.cos(off));
      const side = off > 0 ? 1 : -1, x = side > 0 ? vw - 50 : 50, y = vh / 2;
      poly(u, [[x + side * 26, y], [x - side * 10, y - 24], [x - side * 10, y + 24]], '#ff2a48', '#ffffff', 3);
      plain('ZALMAT', x - side * 6, y + 48, 16, '#ffb0b8');
    }
  }
  if (b.comboShow > 0 && b.combo > 1) { txt(String(b.combo), 40, 240, 80, '#ffd23a', 'left'); txt('HITS', 50 + String(b.combo).length * 44, 240, 30, '#fff', 'left'); }
  if (b.hint) {
    u.fillStyle = '#0c0616b0'; u.beginPath(); u.roundRect(vw / 2 - 540, vh - 46, 1080, 32, 16); u.fill();
    u.font = '700 16px "Trebuchet MS", sans-serif'; u.textAlign = 'center'; u.fillStyle = '#fff';
    u.fillText('WASD chalo   Mouse / ← → camera   C lock   J punch   K kick   I uppercut   L blast   U ultimate   F block   Shift dash   Space jump', vw / 2, vh - 25);
  }
}
/* top-down map of the battleground; up is where the camera looks */
function radar(b) {
  const p = b.player, R = 70, cx = 92, cy = vh - 140, k = R / RADIUS;
  const at = (x, z) => { const dx = x * k, dz = z * k, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); return [cx - dx * s + dz * c, cy - dx * c - dz * s]; };
  u.beginPath(); u.arc(cx, cy, R, 0, TAU); u.fillStyle = '#0c0616a0'; u.fill(); u.strokeStyle = '#ffffffb0'; u.lineWidth = 2; u.stroke();
  for (const o of arena.blocks) { const [x, y] = at(o.x, o.z); u.fillStyle = '#ffffff50'; u.beginPath(); u.arc(x, y, Math.max(2, o.r * k), 0, TAU); u.fill(); }
  for (const f of b.fighters) {
    if (f.gone || f.state === 'down' || f === p) continue;
    const [x, y] = at(f.x, f.z);
    u.fillStyle = f.team === p.team ? '#6ae8a0' : '#ff3a50'; u.beginPath(); u.arc(x, y, f.ai?.boss ? 7 : 4, 0, TAU); u.fill();
  }
  const [x, y] = at(p.x, p.z), c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), fx = Math.cos(p.yaw), fz = -Math.sin(p.yaw);
  const dx = -fx * s + fz * c, dy = -fx * c - fz * s;
  poly(u, [[x + dx * 9, y + dy * 9], [x - dx * 5 - dy * 6, y - dy * 5 + dx * 6], [x - dx * 5 + dy * 6, y - dy * 5 - dx * 6]], '#ffffff', '#1a6ae0', 2);
}
function drawHud(raw) {
  u.setTransform(1, 0, 0, 1, 0, 0);
  u.clearRect(0, 0, SW, SH);
  const s = Math.min(SW / 1280, SH / 720);
  vw = SW / s; vh = SH / s;
  u.setTransform(s, 0, 0, s, 0, 0);
  if (G.clip) {
    const v = G.clip, k = Math.min(vw / 1280, vh / 720);
    u.fillStyle = '#000'; u.fillRect(0, 0, vw, vh);
    u.drawImage(v, (vw - 1280 * k) / 2, (vh - 720 * k) / 2, 1280 * k, 720 * k);
    plain('ENTER  ▶▶', vw - 30, vh - 24, 15, '#ffffffaa', 'right');
  } else {
    const dash = G.scene?.battle?.player?.state === 'dash';
    speedLines(u, G.time, G.impact > 0 ? 0.9 : dash ? 0.5 : G.speed, G.impact > 0.09 || G.impact <= 0 ? '#ffffff' : '#000000', vw / 2, vh / 2);
    for (const t of texts) {
      t.t += raw; t.pos.y += raw * 0.9;
      const p = toScreen(t.pos);
      if (p) { u.globalAlpha = clamp((0.9 - t.t) * 3, 0, 1); txt(t.str, p.x, p.y, t.size * (1 + Math.max(0, 0.15 - t.t) * 4), t.color); u.globalAlpha = 1; }
    }
    while (texts.length && texts[0].t > 0.9) texts.shift();
    if (G.scene?.battle && !G.sub && !ULT.hold && !ZULT.on) battleHud(G.scene.battle);
    G.scene?.hud?.();
    ultimateHud();
    zalmatHud();
  }
  /* letterbox */
  if (G.letter > 0.005 && !G.clip) { u.fillStyle = '#000'; u.fillRect(0, 0, vw, 66 * G.letter); u.fillRect(0, vh - 66 * G.letter, vw, 66 * G.letter + 1); }
  if (G.sub && !G.clip) {
    const q = G.sub, y = vh - 78, shown = q.text.slice(0, Math.ceil(q.age * 55));
    u.font = '700 25px "Trebuchet MS", sans-serif';
    const wide = u.measureText(q.text).width + 60;
    u.fillStyle = '#08040ecc'; u.beginPath(); u.roundRect(vw / 2 - wide / 2, y - 12, wide, 56, 12); u.fill();
    if (q.who) txt(q.who.toUpperCase(), vw / 2, y - 18, 24, q.color);
    plain(shown, vw / 2, y + 25, 25, q.who ? '#ffffff' : q.color);
  }
  if (G.banner) {
    const b = G.banner;
    b.t += raw;
    u.globalAlpha = clamp(Math.min(b.t * 6, (b.dur - b.t) * 3), 0, 1);
    const slide = (1 - easeOut(clamp(b.t * 4, 0, 1))) * -300;
    txt(b.text, vw / 2 + slide, 215, 68, b.color); if (b.sub) txt(b.sub, vw / 2 - slide, 258, 26, '#fff');
    u.globalAlpha = 1; if (b.t > b.dur) G.banner = null;
  }
  if (G.cut) {
    const c = G.cut, inT = easeOut(clamp(c.t / 0.2, 0, 1)), dir = c.enemy ? -1 : 1, cy = vh / 2;
    u.fillStyle = `rgba(6,0,14,${0.6 * inT})`; u.fillRect(0, 0, vw, vh);
    u.save(); u.translate((1 - inT) * -vw * dir, 0);
    poly(u, [[-60, cy - 110], [vw + 60, cy - 190], [vw + 60, cy + 120], [-60, cy + 200]], '#10061c'); u.save(); u.clip();
    const g = u.createLinearGradient(0, 0, vw, 0); g.addColorStop(c.enemy ? 1 : 0, c.color); g.addColorStop(c.enemy ? 0 : 1, '#10061c'); u.fillStyle = g; u.fillRect(-60, 0, vw + 120, vh);
    const fx = c.enemy ? vw - 330 - c.t * 70 : 330 + c.t * 70;
    u.translate(fx, cy + 20); u.scale(dir * (10 + c.t), 10 + c.t); head(u, -3, 2, -0.05, c.look, G.time, 'angry', 0.2);
    u.restore();
    speedLines(u, G.time, 0.5, '#ffffff', fx, cy);
    txt(c.name, c.enemy ? 70 : vw - 70, c.enemy ? cy + 175 : cy + 80, 62, '#fff6c8', c.enemy ? 'left' : 'right');
    u.restore();
  }
  if (G.flash > 0) { u.globalAlpha = Math.min(FXP.calm ? 0.25 : 0.82, G.flash); u.fillStyle = G.flashColor; u.fillRect(0, 0, vw, vh); u.globalAlpha = 1; }
  if (G.fade > 0.005) { u.globalAlpha = Math.min(1, G.fade); u.fillStyle = '#000'; u.fillRect(0, 0, vw, vh); u.globalAlpha = 1; }
  if (G.paused) {
    u.fillStyle = '#06000ec0'; u.fillRect(0, 0, vw, vh);
    txt('PAUSE', vw / 2, vh / 2 - 150, 90, '#fff6c8');
    ['W A S D  —  chalna      Mouse / ← →  —  camera      C  —  devil par lock', 'J / K  —  punch / kick   (left / right click)', 'I / L  —  uppercut / blast', 'U  —  ultimate (energy bar poori ho)', 'F  —  block (waqt par = parry)', 'Shift / Space  —  dash / jump', 'Enter  —  scene skip      M  —  mute      N  —  flash kam'].forEach((t, i) => plain(t, vw / 2, vh / 2 - 80 + i * 36, 22, '#ffffff'));
    plain('Esc ya click = wapas', vw / 2, vh / 2 + 200, 20, '#bfe8ff');
  }
}
