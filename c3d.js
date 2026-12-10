'use strict';
/* Combat: weapon skills, Zalmat's moveset, thinking fighters, wounds */

/* ---------------- new poses ---------------- */
Object.assign(POSES, {
  guard:   P(0.16, 0.0, [0.75, 2.25], [1.25, 2.05], [0.55, -0.05], [-0.42, -0.7]),
  slashW:  P(-0.22, 0.12, [2.75, 3.85], [1.0, 2.0], [0.45, -0.05], [-0.5, -0.75]),
  slash:   P(0.58, -0.18, [0.95, 0.55], [0.05, 1.5], [1.05, 0.0], [-0.85, -0.9]),
  backW:   P(0.12, 0.0, [0.35, 2.7], [0.9, 2.0], [0.6, -0.1], [-0.45, -0.7]),
  backhand:P(0.3, -0.05, [1.95, 2.0], [-0.5, 0.8], [0.8, 0.0], [-0.7, -0.75]),
  thrustW: P(-0.2, 0.08, [-1.05, 1.45], [1.2, 1.9], [0.4, -0.25], [-0.55, -0.95]),
  thrust:  P(0.55, -0.12, [1.55, 1.55], [-0.5, 0.9], [1.25, 0.05], [-0.95, -1.0]),
  bash:    P(0.5, -0.1, [-0.55, 1.2], [1.5, 1.75], [1.0, 0.0], [-0.8, -0.85]),
  rakeW:   P(-0.15, 0.1, [2.6, 3.3], [-0.4, 0.6], [0.55, -0.1], [-0.5, -0.8]),
  rake:    P(0.55, -0.2, [0.8, 0.9], [-1.3, -0.6], [1.0, 0.0], [-0.9, -0.95]),
  rakeW2:  P(0.35, -0.1, [0.5, 0.6], [2.5, 3.2], [0.85, -0.05], [-0.7, -0.85]),
  rake2:   P(0.6, -0.2, [-1.2, -0.5], [0.85, 0.95], [1.05, 0.05], [-0.85, -0.95]),
  coil:    P(0.55, -0.1, [-0.9, 0.3], [-1.1, 0.1], [1.2, -0.45], [-0.5, -1.4]),
  sweepP:  P(0.5, -0.1, [1.3, 1.4], [-1.5, -1.3], [1.45, 1.25], [0.15, -1.55]),
  reach:   P(0.5, -0.15, [1.5, 1.75], [1.3, 1.6], [1.0, 0.0], [-0.8, -0.85]),
  hoist:   P(-0.15, -0.35, [2.55, 2.9], [0.2, 1.2], [0.6, -0.1], [-0.55, -0.55]),
  tired:   P(0.36, 0.32, [0.35, 0.85], [0.05, 0.6], [0.6, -0.12], [-0.32, -0.78]),
});
POSES.floored = POSES.down; POSES.getup = POSES.kneel; POSES.held = POSES.air; POSES.walk = POSES.guard;

const mv = (keys, dur, hit, o) => ({ keys, dur, hit, twist: 0, ...o });
Object.assign(MOVES, {
  /* soldiers: slower, weighty wind-ups */
  slash:    mv([[0, 'guard'], [0.26, 'slashW'], [0.34, 'slash'], [0.52, 'slash'], [0.8, 'guard']], 0.8, 0.32, { range: 1.75, dmg: 6, kb: 4, lunge: 7, twist: 0.7, tilt: 2.3, blade: true }),
  backhand: mv([[0, 'guard'], [0.2, 'backW'], [0.28, 'backhand'], [0.46, 'backhand'], [0.68, 'guard']], 0.68, 0.26, { range: 1.7, dmg: 5, kb: 3.5, lunge: 6, twist: -0.8, tilt: 1.45, blade: true }),
  thrust:   mv([[0, 'guard'], [0.28, 'thrustW'], [0.36, 'thrust'], [0.55, 'thrust'], [0.82, 'guard']], 0.82, 0.35, { range: 2.15, dmg: 7, kb: 5, lunge: 11, twist: 0.35, tilt: 1.57, blade: true }),
  bash:     mv([[0, 'guard'], [0.17, 'backW'], [0.25, 'bash'], [0.4, 'bash'], [0.6, 'guard']], 0.6, 0.23, { range: 1.4, dmg: 3, kb: 8, lunge: 8, twist: -0.5, breaks: true }),
  /* Zalmat and devils */
  rake1:    mv([[0, 'idle'], [0.2, 'rakeW'], [0.27, 'rake'], [0.42, 'rake'], [0.55, 'idle']], 0.55, 0.26, { range: 2.3, dmg: 6, kb: 2.5, lunge: 12, twist: 0.8, tilt: 2.2, warn: true }),
  rake2:    mv([[0, 'rake'], [0.14, 'rakeW2'], [0.21, 'rake2'], [0.36, 'rake2'], [0.5, 'idle']], 0.5, 0.2, { range: 2.3, dmg: 6, kb: 2.5, lunge: 11, twist: -0.8, tilt: 0.95 }),
  rake3:    mv([[0, 'rake2'], [0.2, 'upperW'], [0.28, 'upper'], [0.5, 'upper'], [0.72, 'idle']], 0.72, 0.27, { range: 2.4, dmg: 10, kb: 3, lift: 9, lunge: 11, twist: 0.5, tilt: 0.1, heavy: true }),
  spike:    mv([[0, 'raise'], [0.2, 'raise'], [0.28, 'hook'], [0.5, 'hook'], [0.65, 'idle']], 0.65, 0.26, { range: 2.6, dmg: 12, kb: 5, heavy: true, floor: true, tilt: 1.57, warn: true }),
  rush:     mv([[0, 'idle'], [0.24, 'coil'], [0.34, 'dash'], [0.55, 'dash'], [0.62, 'hook'], [0.95, 'idle']], 0.95, 0.6, { range: 2.5, dmg: 12, kb: 11, lift: 4, heavy: true, floor: true, twist: 0.6, tilt: 1.3, warn: true }),
  sweep:    mv([[0, 'idle'], [0.45, 'coil'], [0.56, 'sweepP'], [0.8, 'sweepP'], [1.05, 'idle']], 1.05, 0.55, { range: 3.3, dmg: 11, kb: 9, lift: 5, heavy: true, floor: true, round: true, warn: true }),
  grab:     mv([[0, 'idle'], [0.38, 'raise'], [0.48, 'reach'], [0.7, 'hoist'], [1.15, 'hoist'], [1.28, 'slash'], [1.7, 'idle']], 1.7, 0.47, { range: 2.5, grab: true, warn: true }),
});

/* ---------------- wounds ---------------- */
const woundTex = {};
function woundTexture(glowing) {
  const key = glowing ? 'devil' : 'hero';
  if (woundTex[key]) return woundTex[key];
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.lineCap = 'round';
  const bruise = g.createRadialGradient(64, 64, 4, 64, 64, 60);
  bruise.addColorStop(0, glowing ? '#ff7a1a88' : '#3a0420b0'); bruise.addColorStop(1, '#00000000');
  g.fillStyle = bruise; g.fillRect(0, 0, 128, 128);
  for (const [x0, y0, x1, y1, w] of [[26, 34, 98, 78, 8], [22, 56, 86, 100, 6], [46, 22, 106, 56, 5]]) {
    g.strokeStyle = glowing ? '#2a0408' : '#ffe4dc'; g.lineWidth = w + 6; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 8, (y0 + y1) / 2 - 8, x1, y1); g.stroke();
    g.strokeStyle = glowing ? '#ff5a10' : '#4a0008'; g.lineWidth = w + 1; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 8, (y0 + y1) / 2 - 8, x1, y1); g.stroke();
    g.strokeStyle = glowing ? '#ffe27a' : '#d81c2c'; g.lineWidth = w * 0.4; g.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return (woundTex[key] = t);
}
const woundGeo = new THREE.PlaneGeometry(1, 1);
const woundMats = {};
const WOUND_SPOTS = [
  ['spine', 0.34, [1, 0, 0.35], 0.17], ['head', -0.04, [0.75, 0, 0.66], 0.08], ['shoulderF', -0.14, [0.4, 0, 1], 0.12], ['thighF', -0.24, [1, 0, 0.3], 0.15],
  ['spine', 0.2, [1, 0, -0.4], 0.15], ['shoulderB', -0.12, [0.4, 0, -1], 0.12], ['spine', 0.36, [-0.2, 0, 1], 0.16], ['thighB', -0.2, [0.8, 0, -0.6], 0.14], ['elbowF', -0.12, [0.3, 0, 1], 0.1],
];
const ray = new THREE.Raycaster();
/* stick a cut onto the surface of the model, so it moves with the body */
function addWound(f) {
  f.wounds ||= 0;
  if (f.wounds >= WOUND_SPOTS.length || !f.rig) return;
  const [bone, y, d, size] = WOUND_SPOTS[f.wounds++];
  const b = f.rig[bone];
  place(f);
  f.rig.root.updateMatrixWorld(true);
  const at = b.localToWorld(V(0, y, 0));
  const dir = V(...d).normalize().applyQuaternion(f.rig.root.getWorldQuaternion(new THREE.Quaternion()));
  ray.set(at.clone().addScaledVector(dir, 0.9 * f.scale), dir.clone().negate());
  /* only this bone's own surface, so a cut never floats on a raised arm */
  const hit = ray.intersectObjects(b.children.filter(c => c.material === f.rig.mat), false)[0];
  if (!hit) return;
  const devil = f.look.kind === 'devil';
  const mat = woundMats[devil] ||= new THREE.MeshBasicMaterial({ map: woundTexture(devil), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const m = new THREE.Mesh(woundGeo, mat);
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  m.position.copy(b.worldToLocal(hit.point.clone().addScaledVector(normal, 0.012 * f.scale)));
  m.quaternion.setFromUnitVectors(V(0, 0, 1), normal.clone().applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert()));
  m.rotateZ(rand(-0.6, 0.6));
  m.scale.setScalar(size * 1.3 * (f.look.build || 1));
  m.renderOrder = 2;
  b.add(m);
}
const baseFighter = fighter;
fighter = o => {
  const f = baseFighter(o);
  f.queue = []; f.reactT = 0; f.guardT = 0; f.circle = Math.random() < 0.5 ? 1 : -1;
  for (let i = 0; i < (o.wounded || 0); i++) addWound(f);
  return f;
};

/* ---------------- hits ---------------- */
const baseHurt = hurt;
hurt = (target, source, dmg, m = {}) => {
  const b = target.battle;
  if (!b || target.invuln > 0 || target.state === 'down' || (b.frozen && !m.forced)) return;
  const move = MOVES[target.state], their = MOVES[source.state];
  const at = V((target.x + source.x) / 2, 1.4 * target.scale + target.y, (target.z + source.z) / 2);
  /* blades meeting in the middle */
  if (their?.blade && move?.blade && !target.hitDone && Math.random() < 0.5) {
    burst(at, '#fff2b0', 22, 6, 0.2, 9); ring(at, '#ffffff', 0.9, 0.2);
    if (source.isPlayer || target.isPlayer || Math.random() < 0.3) AudioSys.sfx('parry');
    for (const [a, o] of [[source, target], [target, source]]) { const g = dirTo(o, a); setState(a, 'hurt'); a.t = 0.05; a.vx = g.x * 4; a.vz = g.z * 4; a.queue.length = 0; }
    return;
  }
  if (target.state === 'block' && !target.isPlayer) {
    if (ULT.on && source === ULT.f) setState(target, 'idle');
    else if (m.breaks || their?.breaks) { setState(target, 'hurt'); target.t = -0.3; popText(at, 'GUARD BREAK!', '#ffb86a', 26); }
    else if (their?.blade) burst(at, '#ffe9b0', 14, 5, 0.18, 8);
  }
  const blocked = target.state === 'block';
  const before = target.hp;
  baseHurt(target, source, dmg, m);
  if (target.hp >= before || blocked) return;
  target.queue.length = 0;
  if (source.isPlayer || target.isPlayer) burst(at, target.look.kind === 'devil' ? '#ff7a1a' : '#c81028', m.heavy ? 14 : 7, 4, 0.16, 9);
  const level = Math.floor((1 - target.hp / target.maxHp) * (target.ai?.boss ? 11 : 12));
  while ((target.wounds || 0) < Math.min(level, WOUND_SPOTS.length)) { const n = target.wounds || 0; addWound(target); if ((target.wounds || 0) === n) break; }
  if (m.floor && target.hp > 0 && !target.ai?.boss) {
    setState(target, 'floored'); target.vy = m.lift || 4; target.invuln = 1.3;
  }
  if (target.isPlayer && before > target.maxHp * 0.3 && target.hp <= target.maxHp * 0.3) popText(V(target.x, 2.5, target.z), 'ZAKHMI!', '#ff5a5a', 40);
};

const baseResolve = resolve;
resolve = (f, m) => {
  if (m.grab) {
    const t = nearest(f);
    if (!t || t.invuln > 0 || t.y > 1 || t.state === 'floored') return;
    const g = dirTo(f, t), fx = Math.cos(f.yaw), fz = -Math.sin(f.yaw);
    if (g.d > m.range * f.scale || fx * g.x + fz * g.z < 0.3) return;
    f.holding = t; setState(t, 'held'); t.queue.length = 0; t.vx = t.vz = t.vy = 0;
    if (t.isPlayer) { popText(V(t.x, 2.6, t.z), 'PAKAR LIYA!', '#ff4a4a', 42); AudioSys.sfx('roar'); }
    return;
  }
  if (m.round) {
    const p = V(f.x, 0.4, f.z);
    ring(p, '#ff2a4a', m.range, 0.35, true); slashArc(f, f.look.aura, 1.57, true); shake(0.3); AudioSys.sfx('heavy');
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; mote(V(f.x + Math.cos(a) * 1.5, 0.3, f.z + Math.sin(a) * 1.5), V(Math.cos(a) * 9, 0.5, Math.sin(a) * 9), '#ff4a3a', 0.4, 0.28); }
    for (const o of f.battle.fighters) if (o.team !== f.team && o.y < 0.7 && Math.hypot(o.x - f.x, o.z - f.z) < m.range) hurt(o, f, m.dmg * f.power, m);
    return;
  }
  baseResolve(f, m);
};

/* ---------------- states that unfold over time ---------------- */
function release(t) { if (t.state === 'held') { setState(t, 'floored'); t.invuln = 1; } }
function combatTick(f, dt) {
  f.reactT -= dt;
  if (f.state === 'floored') {
    const quick = f.isPlayer && pressed.Space && f.t > 0.2;
    if (f.y <= 0.001 && (f.t > 0.9 || quick)) { setState(f, 'getup'); f.invuln = 0.7; }
  } else if (f.state === 'getup' && f.t > 0.32) setState(f, 'idle');
  if (f.holding) {
    const t = f.holding;
    if (f.state !== 'grab' || t.state !== 'held') { release(t); f.holding = null; }
    else if (f.t < 1.2) {
      const k = smooth(clamp((f.t - 0.5) / 0.25, 0, 1));
      t.x = f.x + Math.cos(f.yaw) * 1.25 * f.scale; t.z = f.z - Math.sin(f.yaw) * 1.25 * f.scale;
      t.y = k * 1.25 * f.scale; t.vy = 0; t.yaw = f.yaw + Math.PI;
      if (Math.random() < dt * 24) mote(V(t.x, t.y + 1, t.z), jitter(2), '#ff1438', 0.4, 0.3);
    } else {
      f.holding = null;
      setState(t, 'floored'); t.y = 0.05; t.invuln = 1.2;
      t.hp = Math.max(t.minHp, t.hp - 15 * f.power * t.armor); t.flash = 0.15;
      addWound(t);
      const p = V(t.x, 0.3, t.z);
      impact(p, '#ff1438', true); cracks(t.x, t.z, '#ff1438', 4.5, 2.5); ring(p, '#ff4a3a', 4, 0.45, true); burst(p, '#b8a0c0', 30, 7, 0.4, 8);
      shockwave(p, 0.05); shake(0.8); G.hitstop = 0.14; AudioSys.sfx('explosion');
      if (t.isPlayer) popText(V(t.x, 1.8, t.z), String(Math.round(150 * f.power)), '#ff7a6a', 44);
    }
  }
  if (f.state === 'rush' && f.t > 0.26 && f.t < 0.56) {
    const t = nearest(f);
    if (t) {
      const g = dirTo(f, t);
      if (g.d > 1.7) { f.vx = g.x * 17; f.vz = g.z * 17; f.yaw = yawTo(f, t); } else f.t = Math.max(f.t, 0.54);
    }
    mote(V(f.x + rand(-0.4, 0.4), rand(0.3, 2.4), f.z + rand(-0.4, 0.4)), V(), '#ff1438', 0.9, 0.3);
  }
}
const basePhysics = physics;
physics = (f, dt) => { combatTick(f, dt); basePhysics(f, dt); };

/* walking guard stance and the stagger of a wounded fighter */
const baseAnimate = animate;
animate = (f, dt) => {
  if (f.state === 'walk') {
    const speed = Math.hypot(f.vx, f.vz), s = Math.sin(f.anim * 8), t = f.tmp, g = f.look.weapon ? POSES.guard : POSES.idle;
    mixPose(t, g, g, 0);
    const a = Math.min(1, speed / 2) * 0.34;
    t.lF[0] += s * a; t.lF[1] += s * a - Math.max(0, Math.cos(f.anim * 8)) * a; t.lB[0] -= s * a; t.lB[1] -= s * a + Math.max(0, -Math.cos(f.anim * 8)) * a;
    t.aF[0] += s * 0.06; t.aB[0] -= s * 0.06;
    blendPose(f.pose, t, 1 - Math.pow(1e-7, dt));
    return;
  }
  const hurtBadly = f.hp < f.maxHp * 0.35 && !f.ai?.boss;
  if (f.state === 'idle' && (hurtBadly || f.look.weapon)) {
    const t = f.tmp, g = hurtBadly ? POSES.tired : POSES.guard, b = Math.sin(f.anim * (hurtBadly ? 5.5 : 3));
    mixPose(t, g, g, 0);
    t.lean += b * (hurtBadly ? 0.07 : 0.025); t.head += hurtBadly ? b * 0.05 : 0; t.aF[0] += b * 0.06;
    blendPose(f.pose, t, 1 - Math.pow(1e-7, dt));
    return;
  }
  baseAnimate(f, dt);
};

/* ---------------- minds ---------------- */
/* is someone about to hit me? */
function threat(f) {
  for (const o of f.battle.fighters) {
    if (o.team === f.team) continue;
    const m = MOVES[o.state];
    if (!m || !m.range || o.hitDone || m.grab) continue;
    const g = dirTo(o, f);
    if (g.d < m.range * o.scale + 0.7 && Math.cos(o.yaw) * g.x - Math.sin(o.yaw) * g.z > 0.2) return o;
  }
  return null;
}
function hop(f, x, z, speed) {
  setState(f, 'dash'); f.vx = x * speed; f.vz = z * speed; f.invuln = 0.18;
}
function guardUp(f, sec) { setState(f, 'block'); f.blockT = 1; f.guardT = sec; f.vx = f.vz = 0; }
function attack(f, t, name) {
  f.yaw = yawTo(f, t);
  startMove(f, name);
  if (name === 'slam') { const n = dirTo(f, t); f.vy = 9; f.vx = n.x * Math.min(9, n.d); f.vz = n.z * Math.min(9, n.d); }
}
/* move with intent: close in, circle, or give ground */
function footwork(f, g, want, speed) {
  const gap = g.d - want;
  const radial = clamp(gap * 1.6, -1, 1);
  const side = Math.abs(gap) < 1.4 ? f.circle * 0.75 : 0;
  if (Math.random() < 0.008) f.circle *= -1;
  const run = gap > 2.6;
  const sp = run ? speed : speed * 0.55;
  f.vx = (g.x * radial - g.z * side) * sp; f.vz = (g.z * radial + g.x * side) * sp;
  const s = run ? 'run' : Math.hypot(f.vx, f.vz) > 0.35 ? 'walk' : 'idle';
  if (f.state !== s) setState(f, s);
}

function vanishBehind(f, t, dist, height = 0) {
  burst(V(f.x, 1.4, f.z), '#ff1438', 26, 3, 0.55, 0);
  f.x = t.x - Math.cos(t.yaw) * dist; f.z = t.z + Math.sin(t.yaw) * dist; f.y = height; f.vx = f.vz = f.vy = 0;
  burst(V(f.x, f.y + 1.4, f.z), '#ff1438', 26, 3, 0.55, 0); AudioSys.sfx('whoosh');
  f.yaw = yawTo(f, t);
}

function bossThink(f, dt, t) {
  const rage = f.ai.rage, g = dirTo(f, t);
  /* juggle: follow a launched fighter into the air and smash them down */
  if (f.state === 'rake3' && f.hitDone && t.state === 'hurt' && t.y > 0.5) { f.queue.length = 0; vanishBehind(f, t, -1.4, t.y); f.vy = 3; startMove(f, 'spike'); return; }
  if (!busy(f) && f.state !== 'block' && f.reactT <= 0 && threat(f)) {
    f.reactT = rage ? 0.8 : 1.3;
    const r = Math.random();
    if (r < 0.28) { const s = Math.random() < 0.5 ? 1 : -1; hop(f, -g.z * s, g.x * s, 13); f.queue = ['rake1', 'rake2']; return; }
    if (r < 0.48) { guardUp(f, 0.5); f.queue = ['rake3']; return; }
  }
  if (busy(f)) return;
  if (f.queue.length) { if (g.d < 4.5) attack(f, t, f.queue.shift()); else f.queue.length = 0; return; }
  f.aiT -= dt;
  if (f.aiT > 0) { footwork(f, g, 3, f.speed); return; }
  const close = g.d < 3.4;
  const list = close ? ['combo', 'combo', 'combo', 'sweep', 'grab', 'slam', 'vanish'] : ['rush', 'rush', 'volley', 'vanish', 'slam'];
  if (rage) list.push('combo', 'volley', 'sun', 'rush');
  let c = pick(list);
  if (c === f.last && c !== 'combo') c = close ? 'combo' : 'rush';
  if (c === 'sun' && f.sunCool > 0) c = 'rush';
  f.last = c;
  let first = c;
  if (c === 'sun') f.sunCool = 12;
  if (c === 'combo') { first = 'rake1'; f.queue = ['rake2', 'rake3']; }
  if (c === 'vanish') { vanishBehind(f, t, 1.9); first = 'rake1'; f.queue = ['rake3']; }
  if (c === 'grab' && g.d > 2.4) { f.x += g.x * (g.d - 2.1); f.z += g.z * (g.d - 2.1); }
  attack(f, t, first);
  if (c === 'grab' && t.isPlayer) popText(V(f.x, 3.4, f.z), 'BACHO!', '#ff3a3a', 30);
  f.aiT = rand(...f.ai.cool) * (rage ? 0.6 : 1) + (f.queue.length ? 1.1 : MOVES[first].dur);
}

function troopThink(f, dt, t) {
  const g = dirTo(f, t), ranged = f.ai.ranged;
  const reach = ranged ? 4.5 : 1.55 * f.scale;
  if (!busy(f) && f.state !== 'block' && f.reactT <= 0) {
    const o = threat(f);
    if (o) {
      f.reactT = rand(0.5, 1.2);
      const r = Math.random();
      if (r < 0.46) { f.yaw = yawTo(f, o); guardUp(f, rand(0.35, 0.65)); if (Math.random() < 0.7) f.queue = [pick(f.ai.moves)]; return; }
      if (r < 0.66) { const n = dirTo(o, f), s = Math.random() < 0.5 ? 0.8 : -0.8; hop(f, n.x - n.z * s, n.z + n.x * s, 8); return; }
    }
  }
  if (busy(f)) return;
  if (f.queue.length) { if (g.d < reach + 1) attack(f, t, f.queue.shift()); else f.queue.length = 0; return; }
  f.aiT -= dt;
  if (f.aiT <= 0 && g.d < reach + 0.7) {
    const first = pick(f.ai.moves);
    attack(f, t, first);
    if (Math.random() < 0.4) f.queue = [pick(f.ai.moves)];
    f.aiT = rand(...f.ai.cool) + MOVES[first].dur;
    return;
  }
  /* wait just outside reach, looking for an opening */
  footwork(f, g, f.aiT > 0.15 ? reach + 0.8 : reach - 0.2, f.speed);
}

think = (f, dt) => {
  if (f.state === 'block') {
    f.guardT -= dt;
    if (f.guardT <= 0) setState(f, 'idle'); else return;
  }
  if (f.state === 'floored' || f.state === 'getup' || f.state === 'held' || f.state === 'down' || f.state === 'hurt') return;
  const m = MOVES[f.state];
  /* chain the next blow before the last one has recovered */
  if (m && f.queue.length && f.hitDone && f.t > m.hit + 0.12) {
    const t = nearest(f);
    if (t && dirTo(f, t).d < 4.5) { attack(f, t, f.queue.shift()); return; }
  }
  const t = nearest(f);
  if (!t) { f.vx = f.vz = 0; if (!busy(f) && f.state !== 'idle') setState(f, 'idle'); return; }
  if (f.ai.boss) bossThink(f, dt, t); else troopThink(f, dt, t);
};

const SOLDIER_AI = () => ({ moves: ['slash', 'backhand', 'thrust', 'slash', 'bash'], cool: [0.25, 0.9] });
const DEVIL_AI = () => ({ moves: ['rake1', 'rake2', 'kick', 'punch3', 'upper'], cool: [0.2, 0.8] });
