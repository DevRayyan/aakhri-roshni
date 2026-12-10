'use strict';
/* Zalmat: the QAYAMAT ultimate and his long death */

const ZULT = { on: false, t: 0, f: null, target: null, forced: false, free: 0, step: 0, root: null };

/* ---------------- painted pieces ---------------- */
function canvasTex(size, paint) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  paint(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let eyeTex, sealTex;
const demonEye = () => eyeTex ||= canvasTex(512, g => {
  g.translate(256, 256);
  const halo = g.createRadialGradient(0, 0, 40, 0, 0, 256); halo.addColorStop(0, '#ff1030b0'); halo.addColorStop(1, '#ff103000');
  g.fillStyle = halo; g.fillRect(-256, -256, 512, 512);
  g.beginPath(); g.moveTo(-240, 0); g.quadraticCurveTo(0, -170, 240, 0); g.quadraticCurveTo(0, 170, -240, 0); g.closePath();
  const iris = g.createRadialGradient(0, 0, 10, 0, 0, 150); iris.addColorStop(0, '#fff2a0'); iris.addColorStop(0.35, '#ff9a10'); iris.addColorStop(0.75, '#b8001c'); iris.addColorStop(1, '#2a0008');
  g.fillStyle = iris; g.fill(); g.lineWidth = 14; g.strokeStyle = '#ff2a40'; g.stroke();
  g.save(); g.clip();
  g.strokeStyle = '#ffcf5a80'; g.lineWidth = 3;
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); g.lineTo(Math.cos(a + 0.08) * 150, Math.sin(a + 0.08) * 150); g.stroke(); }
  g.fillStyle = '#0a0004'; g.beginPath(); g.ellipse(0, 0, 24, 112, 0, 0, TAU); g.fill();
  g.restore();
});
const demonSeal = () => sealTex ||= canvasTex(1024, g => {
  g.translate(512, 512);
  g.strokeStyle = '#ff1438'; g.shadowColor = '#ff1438'; g.shadowBlur = 24;
  for (const [r, w] of [[490, 14], [450, 5], [330, 8], [150, 6]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
  g.lineWidth = 8;
  for (const skip of [3, 4]) { g.beginPath(); for (let i = 0; i <= 9; i++) { const a = i * skip / 9 * TAU; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 330, Math.sin(a) * 330); } g.stroke(); }
  g.fillStyle = '#ff5a6a';
  for (let i = 0; i < 36; i++) { g.save(); g.rotate(i / 36 * TAU); g.fillRect(-4, -440, 8, 26 + (i % 3) * 12); g.fillRect(-14, -405, 28, 5); g.restore(); }
});

/* ================= QAYAMAT ================= */
function qayamat(f, t, forced) {
  const target = t || nearest(f);
  if (!target || ZULT.on || ULT.on) return false;
  const root = new THREE.Group(); stage.add(root);
  const mid = V((f.x + target.x) / 2, 0, (f.z + target.z) / 2);
  const away = V(f.x - target.x, 0, f.z - target.z).normalize();
  if (away.lengthSq() < 0.5) away.set(1, 0, 0);
  Object.assign(ZULT, { on: true, t: 0, f, target, forced, free: 0, step: 0, root, mid, away, dark: darkTarget, swords: [], chains: [], boom: false });

  const eye = new THREE.Sprite(new THREE.SpriteMaterial({ map: demonEye(), transparent: true, depthWrite: false }));
  eye.position.set(f.x + away.x * 16, 11, f.z + away.z * 16); eye.scale.set(0.01, 0.01, 1);
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: demonSeal(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  seal.rotation.x = -Math.PI / 2; seal.position.set(target.x, 0.07, target.z); seal.scale.setScalar(0.01);
  const sun = new THREE.Group(); sun.visible = false;
  sun.add(new THREE.Mesh(G3.sph(1, 40, 28), new THREE.MeshBasicMaterial({ color: '#050003' })));
  const corona = energyMesh(new THREE.SphereGeometry(1.14, 40, 26), '#ff0a30', { flow: 1.4, u: 14, v: 6, topFade: 0, cut: 0.46 });
  sun.add(corona);
  const rings = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.5 + i * 0.3, i === 1 ? 0.07 : 0.025, 6, 90), addMat(i % 2 ? '#ff9a3a' : '#ff1438', 0.85)); sun.add(m); return m; });
  root.add(eye, seal, sun);
  Object.assign(ZULT, { eye, seal, sun, rings, corona });

  setState(f, 'raise'); f.vx = f.vz = f.vy = 0; f.queue.length = 0; f.invuln = 12;
  setState(target, 'idle'); target.vx = target.vz = 0; faceAt(target, f.x, f.z); faceAt(f, target.x, target.z);
  darkTarget = 1; G.letterT = 1;
  AudioSys.sfx('roar'); AudioSys.sfx('riser'); AudioSys.duck(0.55, 2);
  cracks(f.x, f.z, '#ff1438', 9, 6); shake(0.6); shockwave(V(f.x, 2, f.z), 0.06, 1.2, 0.8);
  return true;
}

function makeChain(from, to, parent) {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: '#3a0612' }), edge = addMat('#ff1438', 0.75), links = [];
  const dir = to.clone().sub(from), n = Math.ceil(dir.length() / 0.24);
  const bow = V(rand(-1, 1), rand(0.6, 1.6), rand(-1, 1));
  for (let i = 0; i <= n; i++) {
    const k = i / n, p = from.clone().addScaledVector(dir, k).addScaledVector(bow, Math.sin(k * Math.PI));
    const link = new THREE.Mesh(G3.tor(0.15, 0.045, 12), mat);
    link.position.copy(p);
    link.lookAt(p.clone().add(i % 2 ? V(0, 1, 0) : V(1, 0, 0)));
    link.add(new THREE.Mesh(G3.tor(0.15, 0.014, 12), edge));
    link.visible = false; g.add(link); links.push(link);
  }
  parent.add(g);
  return { g, links, shown: 0 };
}
function makeSword(parent) {
  const g = new THREE.Group(), dark = new THREE.MeshBasicMaterial({ color: '#0c0208' }), edge = addMat('#ff1438', 0.8);
  const blade = new THREE.Mesh(G3.cone(0.2, 2.4, 4), dark); blade.rotation.x = Math.PI; blade.scale.z = 0.35; blade.position.y = 1.2;
  const shine = new THREE.Mesh(G3.cone(0.27, 2.55, 4), edge); shine.rotation.x = Math.PI; shine.scale.z = 0.3; shine.position.y = 1.2;
  const guard = new THREE.Mesh(G3.box(0.75, 0.12, 0.12), dark); guard.position.y = 2.45;
  const grip = new THREE.Mesh(G3.cyl(0.055, 0.055, 0.5, 8), dark); grip.position.y = 2.75;
  const gem = new THREE.Mesh(G3.oct(0.11), edge); gem.position.y = 2.45; gem.scale.z = 1.8;
  g.add(shine, blade, guard, grip, gem); parent.add(g);
  return g;
}

function updateZalmat(dt) {
  const Z = ZULT;
  if (!Z.on) return;
  const { f, target: p } = Z;
  if (!G.scene?.battle || G.scene.battle !== f.battle) { endZalmat(); return; }
  Z.t += dt;
  const t = Z.t, a = Z.away, side = V(-a.z, 0, a.x);
  const P = () => V(p.x, p.y + 1.2, p.z);
  FXP.dimT = t < 7.9 ? 0.45 : 0;
  /* he rises, wings wide */
  f.y = lerp(f.y, t < 7.9 ? 3.4 + Math.sin(t * 2) * 0.15 : 0, 1 - Math.exp(-2.4 * dt));
  if (t < 7.2 && Math.random() < dt * 60) mote(V(p.x + rand(-9, 9), rand(0, 0.5), p.z + rand(-9, 9)), V(0, rand(2, 6), 0), pick(['#ff1438', '#8a0018', '#ff7a3a']), rand(0.1, 0.34), 1.4);
  Z.eye.scale.set(14 * easeOut(clamp((t - 1.4) / 0.5, 0, 1)), 14 * easeOut(clamp((t - 1.9) / 0.35, 0, 1)) + 0.15, 1);
  Z.eye.material.opacity = clamp((8 - t) * 2, 0, 1);
  Z.seal.scale.setScalar(11 * easeOut(clamp((t - 1.6) / 0.7, 0, 1)));
  Z.seal.rotation.z += dt * (0.5 + t * 0.12);
  Z.seal.material.opacity = clamp((8.2 - t) * 2, 0, 1);

  /* camera and beats */
  if (t < 1.7) {
    setShot(() => [V(f.x - a.x * (4.6 - t) + side.x * (2.4 - t * 0.8), 0.35, f.z - a.z * (4.6 - t) + side.z * (2.4 - t * 0.8)), V(f.x, f.y + 1.7, f.z)], Z.step === 0, 7);
    Z.step = Math.max(Z.step, 1);
    G.shake = Math.max(G.shake, 0.18);
  } else if (t < 3.1) {
    setShot(() => [V(p.x - a.x * 4.4 + side.x * 1.6, 0.7, p.z - a.z * 4.4 + side.z * 1.6), V(f.x + a.x * 5, 6.2, f.z + a.z * 5)], Z.step === 1, 5);
    if (Z.step === 1) { Z.step = 2; AudioSys.sfx('thunder'); shake(0.7); for (let i = 0; i < 6; i++) bolt(Z.eye.position.clone().add(jitter(5)), V(p.x + rand(-7, 7), 0, p.z + rand(-7, 7)), '#ff1438', 0.6, 0.13); }
  } else if (t < 4.5) {
    /* chains from the seal drag the hero off the ground */
    if (Z.step === 2) {
      Z.step = 3; AudioSys.sfx('heavy'); shake(0.8); setState(p, 'held'); p.queue.length = 0;
      for (let i = 0; i < 6; i++) { const an = i / 6 * TAU, base = V(p.x + Math.cos(an) * 4.2, 0, p.z + Math.sin(an) * 4.2); Z.chains.push(makeChain(base, V(p.x + Math.cos(an) * 0.28, 2.1 + (i % 3) * 0.35, p.z + Math.sin(an) * 0.28), Z.root)); burst(base, '#ff1438', 14, 5, 0.35, 8); }
    }
    setShot(() => [V(p.x + side.x * 5.4 - a.x * 1.4, 2.4, p.z + side.z * 5.4 - a.z * 1.4), V(p.x, 2, p.z)], Z.step === 3, 6);
    Z.step = Math.max(Z.step, 3.5);
  } else if (t < 6) {
    if (Z.step < 4) {
      Z.step = 4;
      for (let i = 0; i < 22; i++) {
        const an = i * 2.4, r = 2 + (i % 4) * 0.85, s = makeSword(Z.root);
        s.position.set(p.x + Math.cos(an) * r, 12 + (i % 5), p.z + Math.sin(an) * r);
        s.rotation.set(Math.sin(an) * 0.18, 0, -Math.cos(an) * 0.18);
        Z.swords.push({ s, at: 4.55 + i * 0.055, landed: false });
      }
    }
    const an = Math.atan2(side.z, side.x) + (t - 4.5) * 0.8;
    setShot(() => [V(p.x + Math.cos(an) * 7.8, 4.4, p.z + Math.sin(an) * 7.8), V(p.x, 1.6, p.z)], Z.step === 4, 8);
    Z.step = Math.max(Z.step, 4.5);
  } else if (t < 7.2) {
    if (Z.step < 5) { Z.step = 5; Z.sun.visible = true; AudioSys.sfx('riser'); AudioSys.duck(0.25, 1.6); }
    setShot(() => [V(Z.mid.x + side.x * 15, 3.2, Z.mid.z + side.z * 15), V(Z.mid.x, 4.2, Z.mid.z)], Z.step === 5, 5);
    Z.step = Math.max(Z.step, 5.5);
  }
  for (const s of Z.swords) {
    if (s.landed || t < s.at) continue;
    s.s.position.y = Math.max(-0.5, s.s.position.y - dt * 62);
    if (s.s.position.y <= -0.5) { s.landed = true; const at = V(s.s.position.x, 0.15, s.s.position.z); burst(at, '#ff1438', 12, 6, 0.3, 9); ring(at, '#ff1438', 1.6, 0.3, true); shake(0.3); AudioSys.sfx('block'); }
  }
  for (const c of Z.chains) {
    c.shown = Math.min(c.links.length, c.shown + dt * 55);
    for (let i = 0; i < Math.floor(c.shown); i++) c.links[i].visible = c.g.visible;
  }
  if (t >= 3.1 && t < 7.5 && p.state === 'held') {
    p.y = lerp(p.y, Z.free >= 1 ? 0 : 1.15, 1 - Math.exp(-5 * dt));
    if (Z.free < 1 && Math.random() < dt * 14) bolt(P(), P().add(jitter(2.4)), '#ff1438', 0.12, 0.03);
    if (p.isPlayer && Z.free < 1 && (pressed.Space || (skipPressed()))) {
      Z.free = Math.min(1, Z.free + 0.14); shake(0.3); burst(P(), p.look.aura, 14, 6, 0.28, 3); ring(P(), p.look.aura, 1.2 + Z.free * 2, 0.3);
      AudioSys.sfx('parry');
      if (Z.free >= 1) {
        for (const c of Z.chains) { for (const l of c.links) { if (l.visible && Math.random() < 0.3) burst(l.position, '#ffb0b8', 3, 5, 0.2, 9); } c.g.visible = false; }
        setState(p, 'block'); p.blockT = 1; doFlash(0.35, p.look.aura); shockwave(P(), 0.07); popText(V(p.x, 3, p.z), 'ZANJEER TOOT GAYI!', '#fff6a0', 40);
      }
    }
  }
  /* the black sun falls out of the eye */
  if (t >= 6 && !Z.boom) {
    const fall = clamp((t - 6) / 1.5, 0, 1);
    const grow = easeOut(clamp((t - 6) / 0.7, 0, 1));
    const squeeze = t > 7.2 ? 1 - smooth((t - 7.2) / 0.3) * 0.75 : 1;
    Z.sun.position.set(lerp(f.x, p.x, fall * fall), lerp(10, 1.6, fall * fall * fall), lerp(f.z, p.z, fall * fall));
    Z.sun.scale.setScalar(3.6 * grow * squeeze);
    Z.rings.forEach((r, i) => r.rotation.set(t * (1.4 + i * 0.5), t * (2 - i * 0.4), i));
    tickEnergy(Z.corona, t);
    for (let i = 0; i < 6; i++) { const j = jitter(18); mote(Z.sun.position.clone().add(j), j.multiplyScalar(-2.2), pick(['#ff1438', '#ff9a3a', '#2a0010']), rand(0.2, 0.55), 0.42); }
    G.shake = Math.max(G.shake, 0.15 + fall * 0.8);
    FXP.focus = Z.sun.position.clone(); FXP.zoomT = Math.max(FXP.zoomT, fall * 0.12);
  }
  if (t >= 7.5 && !Z.boom) {
    Z.boom = true;
    Z.sun.visible = false; for (const c of Z.chains) c.g.visible = false;
    G.impact = 0.18; G.hitstop = 0.22; slowMo(0.3, 1.1); G.shake = 1.8; FXP.zoomT = 0.26; doFlash(0.5, '#ff1030');
    AudioSys.sfx('drop'); AudioSys.sfx('explosion'); AudioSys.sfx('thunder');
    megaBlast(p.x, p.z, '#ff0a30', '#ff9a3a', 1.7);
    for (let i = 0; i < 8; i++) { const an = i / 8 * TAU, x = p.x + Math.cos(an) * 6.5, z = p.z + Math.sin(an) * 6.5; after(0.12 + i * 0.07, () => { skyPillar(x, z, '#ff0a30', 0.6, 1.1); cracks(x, z, '#ff1438', 4, 3); shake(0.35); }); }
    const base = p.maxHp * (Z.forced ? 0.55 : 0.24) * (Z.free >= 1 ? 0.45 : 1);
    p.hp = Math.max(p.minHp, p.hp - base); p.flash = 0.2;
    popText(V(p.x, 2.8, p.z), String(Math.round(base * 10)), '#ff7a6a', 62);
    const g = V(p.x - f.x, 0, p.z - f.z).normalize();
    setState(p, 'floored'); p.vy = 8; p.vx = g.x * 7; p.vz = g.z * 7; p.invuln = 2.5;
    for (let i = 0; i < 4; i++) addWound(p);
  }
  if (Z.boom) {
    for (const s of Z.swords) s.s.position.y -= dt * 2.4;
    setShot(() => [V(Z.mid.x + side.x * 17, 6.5, Z.mid.z + side.z * 17), V(p.x, 3, p.z)], false, 3);
    if (p.state === 'floored' && p.y <= 0.001 && t > 8.6) setState(p, 'getup');
  }
  if (t > 9) endZalmat();
}
function endZalmat() {
  const Z = ZULT;
  if (!Z.on) return;
  Z.on = false;
  dispose(Z.root); FXP.dimT = 0; FXP.focus = null; darkTarget = Z.dark;
  const { f, target: p } = Z;
  if (G.scene?.battle !== f.battle) return;
  f.y = 0; f.invuln = 0.5; setState(f, 'idle'); f.aiT = 1.2;
  if (p.state === 'held' || p.state === 'block') setState(p, 'idle');
  if (!f.battle.frozen) { G.letterT = 0; cam.shot = null; cam.yaw = Math.atan2(f.z - p.z, f.x - p.x); }
}
function zalmatHud() {
  const Z = ZULT;
  if (!Z.on) return;
  if (Z.t > 0.5 && Z.t < 3) {
    const k = easeOut(clamp((Z.t - 0.5) / 0.2, 0, 1));
    u.save(); u.translate(vw / 2, vh * 0.76); u.scale(3 - k * 2, 3 - k * 2); u.globalAlpha = clamp((3 - Z.t) * 3, 0, 1);
    txt('QAYAMAT', 8, 10, 118, '#ff0a30'); txt('QAYAMAT', 0, 4, 118, '#12000a'); txt('QAYAMAT', -2, 0, 118, '#ffe0e4');
    plain('— andheray ka aakhri hukm —', 0, 42, 24, '#ffb0b8');
    u.restore();
  }
  if (Z.target.isPlayer && Z.t > 3.2 && Z.t < 7.4 && Z.free < 1) {
    txt('SPACE! ZANJEEREIN TORO!', vw / 2, 120, 46 + Math.sin(G.time * 20) * 3, '#fff6c8');
    hpBar(vw / 2 - 220, 138, 440, 20, Z.free, 0, ['#fff6c8', '#ffb81e']);
  }
}
/* the in-battle sun becomes QAYAMAT; the quick scripted one stays for the fall of the lands */
const smallSun = blackSun;
blackSun = (f, t, forced) => { if (forced || !qayamat(f, t, false)) smallSun(f, t, forced); };

/* ================= the death of Zalmat ================= */
LOOKS.roshaan = { ...LOOKS.noor, id: 'roshaan', hair: '#e8e4f4', hairShade: '#9a8cb4', hairStyle: 'swept', eye: '#a884ff', glowEyes: false, top: '#4a3a6a', topShade: '#2c2048', trim: '#d8c0ff', aura: '#c0a0ff', cape: '#6a4a9a', capeShade: '#3c2868', coat: '#3a2c58', halo: false, mark: null, build: 1.02 };

/* the body burns away from the feet upwards */
function startDissolve(f) {
  renderer.localClippingEnabled = true;
  const plane = new THREE.Plane(V(0, 1, 0), 0);
  f.rig.root.traverse(o => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m === f.rig.mat || m === f.rig.face.material || o === f.rig.cape || (m.isMeshToonMaterial)) { m.clippingPlanes = [plane]; m.needsUpdate = true; }
    else o.visible = false;
  });
  return level => { plane.constant = -level; };
}
function lightRays(parent) {
  const g = new THREE.Group(), list = [];
  for (let i = 0; i < 16; i++) {
    const d = V(rand(-1, 1), rand(-0.5, 1), rand(-1, 1)).normalize();
    const m = new THREE.Mesh(G3.cyl(0.22, 0.005, 1, 8, true), addMat(i % 3 ? '#fff4d0' : FIVE[i % 5], 0.65));
    m.quaternion.setFromUnitVectors(UP, d); m.visible = false; g.add(m); list.push({ m, d, len: rand(2.5, 7) });
  }
  parent.add(g);
  return { g, list };
}

async function zalmatFalls() {
  AudioSys.music(null);
  let z, noor, friends, rays, light;
  const upd = { fn: null };
  await cutTo(() => {
    setScene('center', 0.75, {});
    z = devilLord({ x: 1.6, scale: 1.5, aura: 0, pose_only: true, state: 'kneel', wounded: 9 });
    z.yaw = Math.PI; z.face = 'hurt';
    noor = fighter({ name: 'Noor', look: LOOKS.noor, x: -5, scale: 1.1, aura: 0.3, pose_only: true, state: 'stand', wounded: 4 });
    noor.yaw = 0;
    friends = AREA_KEYS.map((key, i) => { const h = hero(key, { x: -6.4 - (i % 2), z: (i - 2) * 1.7, state: i % 2 ? 'kneel' : 'stand', wounded: 5 }); faceAt(h, 1.6, 0); return h; });
    const a = actors([z, noor, ...friends]);
    cracks(z.x, z.z, '#ff1438', 10, 60);
    G.scene = { update: dt => { a.update(dt); upd.fn?.(dt); if (Math.random() < dt * 18) mote(V(rand(-7, 7), rand(0, 0.4), rand(-6, 6)), V(rand(-0.3, 0.3), rand(0.3, 1.1), 0), pick(['#ff5a3a', '#8a7a90', '#ffb070']), rand(0.06, 0.18), 3); } };
    setShot(glide([[6, 0.5, 3.4], [1.6, 1, 0]], [[3.7, 1.1, 2.4], [1.6, 1.4, 0]], 7), true, 4);
  });
  G.letterT = 1; G.speed = 0;
  await wait(2.2);
  AudioSys.music('darkness');
  await say('Zalmat', 'Nahi... main andhera hoon... andhera... kabhi nahi marta...', '#ff3a4a', 4.2);
  /* he tries to stand, and cannot */
  setState(z, 'idle'); AudioSys.sfx('roar'); shake(0.5); bolt(V(z.x, 14, z.z), V(z.x, 1, z.z), '#ff1438', 0.5, 0.1);
  await wait(1);
  setState(z, 'kneel'); AudioSys.sfx('heavy'); shake(0.4); burst(V(z.x, 0.2, z.z), '#8a7a90', 30, 4, 0.5, 5);
  await wait(1.2);
  /* Noor walks to him */
  setState(noor, 'walk'); setShot(glide([[-6, 1.7, 4.2], [-3, 1.2, 0]], [[-1.2, 1.5, 4], [0.4, 1.2, 0]], 3.4), true, 4);
  upd.fn = dt => { if (noor.x < -0.4) { noor.vx = 1.7; } else if (noor.state === 'walk') { noor.vx = 0; setState(noor, 'stand'); } };
  await wait(3.4);
  upd.fn = null; noor.vx = 0; setState(noor, 'stand');
  setShot(() => [V(1.4, 2.1, 2.6), V(-0.4, 1.6, 0)], true, 3);
  await say('Noor', 'Tum ne roshni se itni nafrat kyun ki, Zalmat?', '#9fefff', 3.6);
  setShot(() => [V(0.2, 1.4, 1.9), V(1.6, 1.5, 0)], true, 3);
  await say('Zalmat', 'Nafrat...? Main bhi kabhi... roshni hi tha.', '#ff8a94', 4);

  /* ---- the memory ---- */
  let young, five;
  await cutTo(() => {
    setScene('barf', 0, {});
    young = fighter({ name: 'Roshaan', look: LOOKS.roshaan, x: 3.6, aura: 0, pose_only: true, state: 'stand' });
    faceAt(young, -2, 0);
    five = AREA_KEYS.map((key, i) => { const h = hero(key, { x: -2.2 - Math.abs(i - 2) * -0.25, z: (i - 2) * 1.15, state: i % 2 ? 'raise' : 'stand' }); faceAt(h, -6, h.z); return h; });
    const a = actors([young, ...five]);
    G.scene = {
      update: dt => { a.update(dt); if (Math.random() < dt * 22) mote(V(rand(-8, 8), rand(0, 4), rand(-6, 6)), V(0, rand(-0.2, 0.5), 0), '#ffe9c0', rand(0.08, 0.2), 3); },
      hud: () => { u.fillStyle = '#c8904428'; u.fillRect(0, 0, vw, vh); plain('— bahut saal pehle —', vw / 2, 110, 26, '#ffe9c8'); },
    };
    setShot(glide([[0.2, 2.5, 8.6], [0.3, 1.1, 0]], [[2.2, 1.9, 6.4], [1.6, 1.2, 0]], 9), true, 4);
  });
  AudioSys.music('miracle');
  await say('Zalmat', 'Mera naam Roshaan tha... chhata muhafiz.', '#c8a8ff', 3.8);
  await say('Zalmat', 'Paanchon ko ilaaqay mile, log mile... mujhe sirf tanhai.', '#c8a8ff', 4.2);
  setState(young, 'kneel'); young.face = 'hurt';
  setShot(glide([[2, 1.6, 3.2], [3.6, 1, 0]], [[4.6, 1.2, 2.2], [3.6, 0.9, 0]], 5), true, 4);
  await say('Zalmat', 'Kisi ne palat kar nahi dekha... aur andhere ne mujhe gale laga liya.', '#ff8a94', 4.6);
  young.aura = 0; for (let i = 0; i < 70; i++) { const d = jitter(4); mote(V(young.x, 1.2, 0).add(d), d.multiplyScalar(-1.3), pick(['#2a0010', '#ff1438']), rand(0.2, 0.5), 0.8); }
  doFlash(0.45, '#ff0a20'); AudioSys.sfx('thunder'); shake(0.7);
  await wait(1.1);

  /* ---- the light breaks out of him ---- */
  await cutTo(() => {
    setScene('center', 0.6, {});
    z = devilLord({ x: 1.6, scale: 1.5, aura: 0, pose_only: true, state: 'kneel', wounded: 9 });
    z.yaw = Math.PI; z.face = 'hurt';
    noor = fighter({ name: 'Noor', look: LOOKS.noor, x: -1.2, scale: 1.1, aura: 0.3, pose_only: true, state: 'stand', wounded: 4 });
    noor.yaw = 0;
    friends = AREA_KEYS.map((key, i) => { const h = hero(key, { x: -4.4 - (i % 2), z: (i - 2) * 1.7, state: 'stand', wounded: 5 }); faceAt(h, 1.6, 0); return h; });
    const a = actors([z, noor, ...friends]);
    rays = lightRays(stage);
    cracks(z.x, z.z, '#fff0c0', 11, 60);
    light = { on: 0, t: 0 };
    G.scene = {
      update: dt => {
        a.update(dt); upd.fn?.(dt);
        light.t += dt;
        const chest = V(z.x, z.y + 1.9, z.z);
        rays.g.position.copy(chest); rays.g.rotation.y += dt * 0.5;
        rays.list.forEach((r, i) => {
          r.m.visible = light.on * rays.list.length > i;
          const len = r.len * (0.85 + Math.sin(light.t * 9 + i) * 0.15);
          r.m.scale.set(1, len, 1); r.m.position.copy(r.d).multiplyScalar(len / 2);
        });
      },
    };
    setShot(glide([[-2.6, 0.8, 5], [1.6, 1.4, 0]], [[0.2, 1.5, 4.4], [1.6, 2.2, 0]], 5), true, 4);
  });
  AudioSys.sfx('riser');
  upd.fn = dt => {
    light.on = Math.min(1, light.on + dt * 0.28);
    z.y = Math.min(2.6, z.y + dt * 0.55); z.fly = true;
    G.shake = Math.max(G.shake, 0.1 + light.on * 0.3);
    if (Math.random() < dt * (4 + light.on * 16)) { burst(V(z.x, z.y + rand(0.5, 2.4), z.z), '#fff4d0', 8, 5, 0.25, 1); if (Math.random() < 0.3) AudioSys.sfx('parry'); }
  };
  setState(z, 'raise'); z.face = 'shout';
  await say('Zalmat', 'AAAAH!! Ye roshni... andar se... jala rahi hai!', '#ff3a4a', 3.6);
  AudioSys.sfx('roar');
  /* the five stolen lights return home */
  setShot(orbit(z.x, 2.8, z.z, 8.5, 4.2, 0.25, 2.2), true, 3);
  for (let i = 0; i < 5; i++) {
    const h = friends[i], from = V(z.x, z.y + 1.8, z.z), to = V(h.x, 1.4, h.z), orb = new THREE.Group();
    glowSprite(FIVE[i], 1.8, orb); orb.add(new THREE.Mesh(G3.sph(0.14), new THREE.MeshBasicMaterial({ color: '#ffffff' })));
    orb.position.copy(from);
    addFx(1, orb, (o, k) => { o.position.lerpVectors(from, to, smooth(k)); o.position.y += Math.sin(k * Math.PI) * 3; mote(o.position, V(), FIVE[i], 0.6, 0.5); }, () => { ring(V(h.x, 0.1, h.z), FIVE[i], 3, 0.6, true); burst(to, FIVE[i], 30, 4, 0.35, -2); setState(h, 'raise'); h.face = 'calm'; });
    AudioSys.sfx('energy'); shockwave(from, 0.045);
    await wait(0.45);
  }
  await wait(1.2);

  /* ---- he turns to ash ---- */
  upd.fn = null; rays.g.visible = false;
  setState(z, 'stand'); z.face = 'calm'; z.glow.visible = false;
  doFlash(0.6); shockwave(V(z.x, z.y + 1.8, z.z), 0.08, 1.4, 0.9); AudioSys.duck(0.5, 3);
  setShot(() => [V(-0.4, 3.2, 3.6), V(z.x, z.y + 1.4, z.z)], true, 3);
  await say('Zalmat', 'Noor... andhera nafrat se nahi... akele reh jaane se paida hota hai.', '#e8d8ff', 4.8);
  setState(noor, 'cast'); noor.face = 'hurt';
  await say('Noor', 'To ab tum akele nahi ho.', '#9fefff', 3);
  const burn = startDissolve(z);
  let gone = 0;
  upd.fn = dt => {
    gone = Math.min(1, gone + dt / 6);
    const level = z.y - 0.2 + gone * 4.4;
    burn(level);
    for (let i = 0; i < 5; i++) mote(V(z.x + rand(-0.8, 0.8), level + rand(-0.15, 0.15), z.z + rand(-1.1, 1.1)), V(rand(-1.2, 0.2), rand(0.4, 2.2), rand(-0.8, 0.8)), pick(['#fff4d0', '#ffb04a', '#6a4a6a', '#ff5a3a']), rand(0.08, 0.28), rand(1, 2.4));
    z.rig.shadow.visible = gone < 0.6;
  };
  setShot(glide([[-0.6, 2.6, 4.2], [1.6, 3.2, 0]], [[0, 4.4, 5.4], [1.6, 4.6, 0]], 6), false, 2);
  await say('Zalmat', 'Shukriya... pehli dafa... kisi ne... haath barhaya...', '#e8d8ff', 5.4);
  await wait(1.2);
  upd.fn = null; z.rig.root.visible = z.rig.shadow.visible = z.glow.visible = false;

  /* ---- what was left of the sixth guardian ---- */
  const spirit = fighter({ look: LOOKS.roshaan, x: 1.6, y: 1.6, aura: 0, fly: true, pose_only: true, state: 'stand' });
  spirit.yaw = Math.PI; spirit.face = 'calm';
  const spiritBattle = actors([spirit]);
  const star = glowSprite('#e8d8ff', 1, stage, 0); star.position.set(1.6, 3, 0);
  let up = 0, rise = false;
  upd.fn = dt => {
    spiritBattle.update(dt);
    if (!rise) { if (Math.random() < dt * 20) mote(V(spirit.x + rand(-0.4, 0.4), spirit.y + rand(0, 1.8), rand(-0.4, 0.4)), V(0, 0.6, 0), '#e8d8ff', 0.18, 1.2); return; }
    up += dt;
    spirit.y = 1.6 + up * up * 1.5;
    for (let i = 0; i < 3; i++) mote(V(spirit.x + rand(-0.3, 0.3), spirit.y + 1, rand(-0.3, 0.3)), V(0, -1, 0), '#e8d8ff', rand(0.15, 0.4), 1.6);
    star.position.y = spirit.y + 1.2; star.material.opacity = Math.min(1, up * 0.5); star.scale.setScalar(2 + up);
    if (up > 2.8) spirit.rig.root.visible = spirit.rig.shadow.visible = false;
  };
  setShot(() => [V(-0.8, 2.4, 3.8), V(1.6, spirit.y + 1.2, 0)], true, 3);
  AudioSys.music('sunrise');
  await say('Roshaan', 'Alvida, bhaiyo... is dafa main suraj ke saath jaunga.', '#d8c0ff', 4.6);
  setState(spirit, 'raise'); rise = true; AudioSys.sfx('transform');
  setShot(() => [V(-3.5, 1.2, 7), V(1.6, Math.min(13, spirit.y + 1), 0)], false, 2);
  await wait(3.6);
  doFlash(0.7, '#e8d8ff'); ring(star.position, '#e8d8ff', 16, 1.6);
  setState(noor, 'kneel'); noor.face = 'hurt';
  setShot(() => [V(1.8, 1.6, 3.2), V(-1.2, 1.1, 0)], true, 3);
  await say('Noor', 'Alvida... Roshaan.', '#9fefff', 3);
  await say('', 'Us din duniya ne seekha... koi roshni akeli nahi chhorni chahiye.', '#ffd76a', 4.4);
  upd.fn = null;
  G.fadeT = 1;
  await wait(1.2);
}
