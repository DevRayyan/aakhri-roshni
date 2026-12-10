'use strict';
/* The story, the camera and the game loop */
let bossLevel = 40;

/* ---------------- camera ---------------- */
const cam = { pos: V(-8, 4, 6), at: V(0, 1.2, 0), fov: 55, shot: null, k: 4, yaw: 0, pitch: 0.27, lock: false };
/* shot: function(t) returning [pos, lookAt]; null follows the player */
function setShot(fn, snap = false, k = 4) {
  cam.shot = fn; cam.k = k; cam.t = 0;
  const b = G.scene?.battle;
  if (!fn && b?.player) { const t = b.boss || nearest(b.player); if (t) cam.yaw = Math.atan2(t.z - b.player.z, t.x - b.player.x); cam.pitch = 0.27; }
  if (snap && fn) { const [p, a] = fn(0); cam.pos.copy(p); cam.at.copy(a); }
}
const still = (px, py, pz, ax, ay, az) => () => [V(px, py, pz), V(ax, ay, az)];
const glide = (a, b, dur) => t => { const q = smooth(clamp(t / dur, 0, 1)); return [V(...a[0]).lerp(V(...b[0]), q), V(...a[1]).lerp(V(...b[1]), q)]; };
const orbit = (cx, cy, cz, r, h, speed, from = 0) => t => [V(cx + Math.cos(from + t * speed) * r, h, cz + Math.sin(from + t * speed) * r), V(cx, cy, cz)];

function moveCamera(raw) {
  let pos, at, k = cam.k;
  const b = G.scene?.battle, p = b?.player;
  cam.t = (cam.t || 0) + raw;
  if (cam.shot) [pos, at] = cam.shot(cam.t);
  else if (p) {
    /* free third-person camera behind the player */
    cam.yaw += ((keys.ArrowRight || keys.KeyE ? 1 : 0) - (keys.ArrowLeft || keys.KeyQ ? 1 : 0)) * raw * 2.6;
    const boss = b.boss;
    if (cam.lock && boss) { let d = Math.atan2(boss.z - p.z, boss.x - p.x) - cam.yaw; cam.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, raw * 6); }
    const gx = Math.cos(cam.yaw), gz = Math.sin(cam.yaw), dist = 5.4 + (p.state === 'ult' ? 2 : 0), flat = Math.cos(cam.pitch) * dist, side = 0.8;
    pos = V(p.x - gx * flat - gz * side, 1.5 + Math.sin(cam.pitch) * dist + p.y * 0.55, p.z - gz * flat + gx * side);
    at = V(p.x + gx * 3 - gz * side * 0.6, 1.4 + p.y * 0.55, p.z + gz * 3 + gx * side * 0.6);
    k = 16;
  } else [pos, at] = orbit(0, 1.4, 0, 9, 3, 0.15)(cam.t);
  cam.pos.lerp(pos, 1 - Math.exp(-k * raw)); cam.at.lerp(at, 1 - Math.exp(-(k + 3) * raw));
  camera.position.copy(cam.pos).add(jitter(G.shake * 0.35));
  camera.lookAt(cam.at);
  camera.fov = lerp(camera.fov, p?.state === 'dash' ? 68 : cam.fov, Math.min(1, raw * 10)); camera.updateProjectionMatrix();
}

/* ---------------- scene helpers ---------------- */
function setScene(key, dark, sc = {}) {
  clearFx(); texts.length = 0;
  for (const o of [...stage.children]) dispose(o);
  showArena(key, dark);
  endZalmat(); ULT.on = ULT.hold = false; ULT.tally = 0; FXP.dimT = FXP.dim = FXP.zoomT = FXP.zoom = 0; FXP.waves = []; FXP.focus = null;
  G.scene = sc; G.slow = 1; G.slowT = 0; G.speed = 0; G.sub = null; G.cut = null; cam.fov = 55;
}
async function cutTo(fn) { G.fadeT = 1; await wait(0.35); fn(); G.fadeT = 0; await wait(0.15); }
const hero = (key, o = {}) => fighter({ name: AREAS[key].hero, look: LOOKS[key], special: key, aura: 0.12, pose_only: true, ...o });
const devilLord = (o = {}) => fighter({ name: 'ZALMAT', look: LOOKS.zalmat, team: 'evil', scale: 1.35, level: bossLevel, special: 'zalmat', aura: 0.22, ...o });
const sparrer = o => fighter({ ai: o.look.soldier ? SOLDIER_AI() : DEVIL_AI(), power: 0.7, minHp: 40, speed: 3.6, ...o });
/* five heroes in a line, facing the given point */
function lineUp(x, face, o = {}) {
  return AREA_KEYS.map((key, i) => {
    const f = hero(key, { x: x + Math.abs(i - 2) * -0.45 * Math.sign(face - x), z: (i - 2) * 1.5, ...o });
    faceAt(f, face, f.z * 0.4);
    return f;
  });
}
const still_ = list => new Battle(list, { frozen: true });
/* update a cast of actors that are only posing */
const actors = (list, extra) => { const b = still_(list); return { b, update: dt => { b.update(dt); extra?.(dt); } }; };

/* ---------------- title ---------------- */
async function title() {
  AudioSys.music('world');
  let t = 0;
  setScene('center', 0.25, {});
  const n = fighter({ look: LOOKS.noor, x: -2.1, aura: 0.55, pose_only: true });
  const z = devilLord({ x: 2.1, scale: 1.45, aura: 0.55, pose_only: true });
  faceAt(n, 2.1, 0); faceAt(z, -2.1, 0);
  const a = actors([n, z], dt => {
    t += dt;
    if (Math.random() < dt * 2.5) { const s = Math.random() < 0.5; bolt(V(rand(-1, 1), 8, rand(-1, 1)), V(rand(-0.5, 0.5), 0, rand(-0.5, 0.5)), s ? '#6fd8ff' : '#ff3a4a', 0.2); }
  });
  G.scene = {
    update: a.update,
    hud() {
      speedLines(u, G.time * 0.5, 0.1, '#ffffff', vw / 2, vh / 2);
      const y = 130 + Math.sin(G.time * 1.6) * 4;
      txt('AAKHRI ROSHNI', vw / 2 + 5, y + 6, 106, '#ff2a4a'); txt('AAKHRI ROSHNI', vw / 2, y, 106, '#fff6c8');
      plain('T H E   L A S T   L I G H T   •   3 D', vw / 2, y + 44, 23, '#bfe8ff');
      u.globalAlpha = 0.65 + 0.35 * Math.sin(G.time * 4); txt('▶  CLICK TO START', vw / 2, vh - 56, 38, '#ffffff'); u.globalAlpha = 1;
    },
  };
  setShot(t => [V(Math.sin(t * 0.22) * 2.5, 1.9 + Math.sin(t * 0.3) * 0.3, 6.6), V(0, 1.5, 0)], true);
  G.fade = 1; G.fadeT = 0; G.letterT = 0; G.started = false;
  await until(() => pressed.Enter || pressed.Click || pressed.Space);
  pressed.Enter = pressed.Click = pressed.Space = false;
  G.started = true;
  AudioSys.sfx('thunder'); doFlash(1); shake(0.5);
}

/* ---------------- 1: five kingdoms, five powers ---------------- */
async function world() {
  AudioSys.music('world');
  G.letterT = 1;
  const lines = { aatish: 'Meri aag raah dikhati hai!', darya: 'Lehron ko koi nahi rok sakta.', hawa: 'Pakar sako to pakro!', sang: 'Chattan peeche nahi hat-ti.', barf: 'Thanda dimaagh. Tez talwar.' };
  let skipped = false;
  for (const [index, key] of AREA_KEYS.entries()) {
    if (skipped) break;
    const a = AREAS[key];
    let t = 0, cast = false, h;
    await cutTo(() => {
      setScene(key, 0, {});
      h = hero(key, { x: -3.5, z: 1, scale: 1.12 });
      faceAt(h, 4, -1);
      const troops = [0, 1, 2, 3, 4, 5].map(i => sparrer({ name: 'Sipahi', look: soldier3d(key, i), x: 2.4 + (i % 2) * 1.8 + (i > 3 ? 2.6 : 0), z: i > 3 ? -0.4 + (i % 2) * 0.5 : -4.6 + Math.floor(i / 2) * 7.2 + (i % 2) * 0.4, team: i % 2 ? 'b' : 'a', scale: 0.93 }));
      const b = new Battle(troops);
      const solo = new Battle([h], { frozen: true });
      G.scene = {
        update: dt => {
          t += dt;
          b.update(dt);
          if (!cast && t > 1.25) { cast = true; setState(h, 'ult'); h.pose_only = false; h.team = 'show'; }
          if (h.state === 'ult' && h.hitDone) h.pose_only = true;
          solo.update(dt);
          for (const f of solo.fighters) if (f.state === 'idle') f.pose_only = true;
        },
        hud: () => {
          const s = (1 - easeOut(clamp(t / 0.45, 0, 1))) * -520;
          poly(u, [[s, 90], [s + 520, 90], [s + 480, 186], [s, 186]], '#0c0418c8');
          poly(u, [[s, 90], [s + 14, 90], [s + 14, 186], [s, 186]], a.color);
          txt(a.name, s + 36, 140, 52, a.color, 'left');
          plain(`${a.hero}  •  "${a.title}"`, s + 38, 172, 21, '#ffffff', 'left');
          if (t > 1.5) txt(POWERS[key].name, vw - 40, 140, 40, '#fff6c8', 'right');
        },
      };
      /* a different camera move for every land */
      const moves = [
        glide([[-5.2, 1.5, 3.4], [-3.3, 1.7, 0.8]], [[-8.5, 3.4, 5.8], [0, 1.4, -0.5]], 3.6),
        glide([[-1.5, 1.2, 4], [-3.5, 1.5, 1]], [[-9, 4, 5], [1, 1.2, -0.5]], 3.8),
        glide([[-8, 7, 8], [0, 1, -1]], [[-7, 2.4, 4.5], [0, 1.5, -0.5]], 3.8),
        glide([[-4.6, 0.7, 2.8], [-3, 1.6, 0.6]], [[-8.8, 3, 4], [0.5, 1.4, -0.5]], 3.6),
        glide([[-6.5, 2, 5], [-2, 1.8, 0]], [[-8, 3.2, 3.5], [0, 2.4, -0.8]], 3.8),
      ];
      setShot(moves[index], true, 6);
    });
    G.sub = { who: a.hero, text: lines[key], color: a.color, age: 0 };
    const sub = G.sub;
    let el = 0;
    await until(dt => { el += dt; sub.age += dt; if (el > 0.3 && skipPressed()) { skipped = true; pressed.Enter = pressed.Click = false; } return skipped || el > 4; });
    G.sub = null;
  }
}

/* ---------------- 2: the dark kingdom ---------------- */
async function devils() {
  AudioSys.music('devil');
  let z;
  await cutTo(() => {
    setScene('devil', 0.1, {});
    const make = (name, level, look, x, zz, team, scale, ai) => sparrer({ name, level, look, x, z: zz, team, scale, ...(ai ? { ai } : {}) });
    const b = new Battle([
      make('Imp', 5, LOOKS.imp, -2.9, 0.2, 'a', 0.78), make('Imp', 9, LOOKS.imp, -1.7, 1, 'b', 0.84),
      make('Brute', 18, LOOKS.brute, 1.3, 0.2, 'a', 1.18), make('Warlock', 27, LOOKS.warlock, 3.1, 1.2, 'b', 1.04, { moves: ['punch', 'blast'], cool: [0.3, 0.8], ranged: true }),
    ], { tags: true });
    z = devilLord({ x: 0, z: -9.2, y: 1.2, scale: 1.4, fly: true, pose_only: true, state: 'stand' });
    z.yaw = -Math.PI / 2;
    const throne = new Battle([z], { frozen: true });
    G.scene = { update: dt => { b.update(dt); throne.update(dt); }, hud: () => { if (cam.t > 0.2 && G.focus) { txt('ZALMAT', vw - 50, 150, 76, '#ff3a4a', 'right'); plain(`Demon King  •  Lv ${bossLevel}`, vw - 52, 184, 22, '#ffd0d0', 'right'); } else battleHud(b); } };
    G.focus = false;
    setShot(glide([[-3.4, 1.7, 6.6], [-1, 1.1, 0]], [[3.4, 2.4, 7], [0.8, 1.3, -1]], 3.6), true, 5);
  });
  G.letterT = 1;
  await say('', 'Kaali Saltanat... jahan sirf taqat zinda rehti hai.', '#ff9a8a', 3.4);
  G.focus = true;
  setShot(glide([[2.5, 1.2, -3], [0, 3, -9.2]], [[0.6, 3.3, -6.2], [0, 3.35, -9.2]], 3.4), false, 3);
  await say('Zalmat', 'Aaj raat paanchon roshniyan bujha di jayengi.', '#ff3a4a', 3.2);
  setState(z, 'raise'); z.aura = 1;
  AudioSys.sfx('roar'); shake(0.6); doFlash(0.5, '#ff1030');
  for (let i = 0; i < 5; i++) { bolt(V(rand(-3, 3), 12, -9 + rand(-2, 2)), V(0, 3, -9.2), '#ff1438', 0.35, 0.09); await wait(0.16); }
  await wait(0.5);
  G.focus = false;
}

/* ---------------- 3: the invasion ---------------- */
async function doomedFight(key, opening, hint) {
  const a = AREAS[key];
  let p, z, b, troops;
  await cutTo(() => {
    setScene(key, 0.45, {});
    p = fighter({ name: a.hero, level: 22, look: LOOKS[key], special: key, isPlayer: true, x: -3, ki: 100, minHp: 14 });
    z = devilLord({ x: 3.4, hp: 900, minHp: 520, armor: 0.5, speed: 3.6, power: 1 + (bossLevel - 40) / 60, ai: { boss: true, cool: [0.4, 1.1] } });
    faceAt(p, 3.4, 0); faceAt(z, -3, 0);
    troops = [-2, -1, 1, 2].map((s, i) => fighter({ name: 'Sipahi', level: 8, look: soldier3d(key, i), x: -4.5 + Math.abs(s) * 0.4, z: s * 2.1, hp: 34, ai: SOLDIER_AI(), power: 0.45, speed: 3.6 }));
    b = new Battle([p, ...troops, z], { hint, frozen: true });
    G.scene = { battle: b, update: dt => b.update(dt) };
    setShot(glide([[6, 1.2, 3], [3.4, 2, 0]], [[-1, 3, 5.5], [0, 1.4, 0]], 2.4), true, 5);
  });
  G.letterT = 1;
  AudioSys.sfx('thunder'); doFlash(0.7, '#ff2030'); shake(0.6);
  for (let i = 0; i < 4; i++) bolt(V(z.x + rand(-2, 2), 12, z.z + rand(-2, 2)), V(z.x, 1, z.z), '#ff1438', 0.4, 0.09);
  banner('ACHANAK HAMLA!', `${a.name}  —  Ab tum ho ${a.hero}!`, '#ff4a4a', 2.2);
  await say(opening[0], opening[1], opening[2], 2.4);
  G.letterT = 0;
  setShot(null);
  b.frozen = false;
  let t = 0;
  await until(dt => (t += dt) > 34 || (t > 16 && p.hp <= p.maxHp * 0.25));
  await until(() => p.state !== 'ult' && !G.cut && !ULT.on);
  /* the black sun ends it */
  b.frozen = true; b.clearShots();
  G.letterT = 1;
  for (const f of [p, ...troops]) { f.vx = f.vz = 0; if (f.state !== 'down') setState(f, 'idle'); f.invuln = 0; }
  z.minHp = 520; faceAt(z, p.x, p.z);
  setState(z, 'sun'); z.hitDone = true; cutIn(z.look, POWERS.zalmat.name, '#ff1438', true);
  p.minHp = 6;
  qayamat(z, p, true);
  await until(() => !ZULT.on);
  G.letterT = 1;
  const old = bossLevel;
  bossLevel += 12; z.level = bossLevel; z.scale += 0.12;
  setState(z, 'charge');
  setShot(() => [V(z.x - 3.4, 1.4, z.z + 4.2), V(z.x, 2.1, z.z)], false, 5);
  AudioSys.sfx('levelup'); ring(V(z.x, 0.1, z.z), '#ff1438', 7, 0.8, true); burst(V(z.x, 2, z.z), '#ff1438', 70, 7, 0.6, -1);
  banner('LEVEL UP!', `ZALMAT  Lv ${old}  ▶  Lv ${bossLevel}`, '#ff4a5a', 1.9);
  await wait(2);
}

/* three kingdoms fall at once: rapid cuts */
async function tripleFall() {
  G.letterT = 1;
  banner('TEENON PAR EK SAATH!', '', '#ff4a4a', 1.6);
  const voices = { hawa: 'Hawayein... ruk gayin?!', sang: 'Chattan... toot rahi hai!', barf: 'Chandni... bujh gayi...' };
  for (const key of ['hawa', 'sang', 'barf']) {
    let h, z;
    await cutTo(() => {
      setScene(key, 0.65, {});
      h = hero(key, { x: -2.4, hp: 100, minHp: 5 }); z = devilLord({ x: 5, y: 1.6, fly: true, pose_only: true, state: 'raise' });
      faceAt(h, 5, 0); faceAt(z, -2.4, 0); setState(h, 'cast');
      const b = new Battle([h, z], { frozen: true });
      G.scene = { update: dt => b.update(dt), hud: () => txt(AREAS[key].hero.toUpperCase(), 80, 150, 60, AREAS[key].color, 'left') };
      blackSun(z, h, true);
      setShot(glide([[-6.5, 2.2, 4.5], [0, 2.6, 0]], [[-7, 1.4, 3], [-1.5, 1.8, 0]], 2.2), true, 6);
    });
    G.sub = { who: AREAS[key].hero, text: voices[key], color: AREAS[key].color, age: 2 };
    await wait(1.65);
    bossLevel += 12;
    await wait(0.5);
    G.sub = null;
  }
}

async function invasion() {
  bossLevel = 40;
  AudioSys.music('devil');
  await doomedFight('aatish', ['Arman', 'Jab tak saans hai, mera shehar nahi jalega!', '#ff9a4a'], true);
  await doomedFight('darya', ['Meher', 'Arman gira hai... hamara hausla nahi!', '#5fe0ff'], true);
  await tripleFall();
}

/* ---------------- 4: darkness ---------------- */
async function darkness() {
  AudioSys.music('darkness');
  let z, list;
  await cutTo(() => {
    setScene('center', 0.5, {});
    list = lineUp(-4.5, 5, { state: 'kneel', wounded: 6 });
    z = devilLord({ x: 4.8, scale: 2.1, aura: 0.6, pose_only: true, state: 'stand' });
    faceAt(z, -4, 0);
    const a = actors([...list, z], () => { if (Math.random() < 0.02) { bolt(V(rand(2, 9), 15, rand(-6, 6)), V(z.x, 3.5, 0), '#ff2a4a', 0.25, 0.08); AudioSys.sfx('thunder'); } });
    G.scene = { update: a.update };
    darkTarget = 1;
    setShot(glide([[-8.5, 2.2, 5.5], [-4, 1, 0]], [[-2.2, 0.8, 2.6], [4.8, 3.2, 0]], 6.5), true, 4);
  });
  G.letterT = 1;
  await say('Sitara', 'Suraj... bujh raha hai.', '#c8bfff', 3);
  setState(z, 'raise');
  await say('Zalmat', 'Ab is duniya mein koi roshni baaqi nahi!', '#ff3a4a', 3.4);
  G.fadeT = 1;
  await wait(1.4);
}

/* ---------------- 5: the miracle child ---------------- */
async function miracle() {
  AudioSys.music('miracle');
  setScene('center', 0.95, {});
  const list = lineUp(-4.5, 0, { state: 'kneel', wounded: 6 });
  const z = devilLord({ x: 5.8, scale: 1.8, aura: 0.45, pose_only: true, state: 'idle' });
  faceAt(z, 0, 0);
  const baby = buildBaby(stage);
  baby.scale.setScalar(1.4); baby.rotation.y = 0.7;
  const aura = glowSprite('#6ac8ff', 5, stage, 0.7), core = glowSprite('#fff3b0', 2.2, stage, 0.9);
  const beams = list.map(f => { const m = makeBeam(f.look.aura, stage, 0.2); m.visible = false; return m; });
  const orbiters = [0, 1].map(i => { const m = new THREE.Mesh(G3.tor(0.95 + i * 0.3, 0.012, 56), addMat(i ? '#ffe9a0' : '#9fdcff', 0.8)); stage.add(m); return m; });
  let t = 0, give = 0, babyY = 14, noor = null, grow = 0;
  const b = still_([...list, z]);
  G.scene = {
    update: dt => {
      t += dt;
      b.update(dt);
      babyY = lerp(14, 2.6, easeOut(clamp(t / 4, 0, 1))) + give * 0.1;
      const pos = V(0, babyY, 0);
      baby.position.set(0, babyY + Math.sin(t * 2.4) * 0.08, 0);
      aura.position.copy(pos); core.position.copy(pos).add(V(0, 0, -0.5));
      aura.scale.setScalar(5 + give * 0.9 + Math.sin(t * 9) * 0.25);
      orbiters.forEach((m, i) => { m.position.copy(pos); m.rotation.set(t * (1.4 + i), t * (0.8 - i * 1.7), i); m.visible = baby.visible; });
      if (baby.visible && Math.random() < dt * 9) { const d = jitter(1).normalize().multiplyScalar(rand(1.4, 3)); bolt(pos, pos.clone().add(d), '#8fd8ff', 0.13, 0.025); }
      if (baby.visible && Math.random() < dt * 5) { bolt(V(rand(-5, 5), 18, rand(-5, 5)), pos, '#cfefff', 0.2, 0.05); if (Math.random() < 0.2) { AudioSys.sfx('thunder'); doFlash(0.2, '#bfe8ff'); } }
      list.forEach((f, i) => {
        const on = i < give && baby.visible;
        beams[i].visible = on;
        if (!on) return;
        const from = V(f.x + Math.cos(f.yaw) * 0.7, 1.45, f.z - Math.sin(f.yaw) * 0.7);
        setBeam(beams[i], from, pos, 0.5 + give * 0.12);
        if (Math.random() < 0.5) mote(from, pos.clone().sub(from).multiplyScalar(1.6), f.look.aura, 0.35, 0.6);
      });
      if (noor) {
        grow = Math.min(1, grow + dt * 0.45);
        const q = smooth(grow);
        noor.scale = lerp(0.35, 1.2, q); noor.y = lerp(2.4, 0, q);
      }
    },
  };
  G.letterT = 1; G.fade = 1; G.fadeT = 0;
  setShot(glide([[-3, 1.2, 8], [0, 10, 0]], [[0, 2.2, 6], [0, 2.8, 0]], 4), true, 5);
  AudioSys.sfx('thunder'); shake(0.6); bolt(V(0, 24, 0), V(0, 8, 0), '#cfefff', 0.6, 0.18);
  await wait(4);
  AudioSys.sfx('heavy'); shake(0.5); ring(V(0, 0.1, 0), '#bfe9ff', 10, 1, true); doFlash(0.6, '#cfefff');
  darkTarget = 0.7;
  setShot(glide([[2.5, 1.6, 4], [0, 2.6, 0]], [[3.5, 2.2, 6.5], [-2, 1.8, 0]], 3), false, 4);
  await say('Arman', 'Utho sab! Apni aakhri taqat is bachay ko de do!', '#ff9a4a', 3);
  setShot(orbit(-1.5, 1.9, 0, 8.8, 2.8, 0.16, 0.75), false, 3);
  for (const f of list) { setState(f, 'cast'); f.face = 'shout'; f.aura = 1; await wait(0.55); give++; AudioSys.sfx('energy'); shake(0.15 + give * 0.07); ring(V(f.x, 0.1, f.z), f.look.aura, 2.2, 0.5, true); }
  await wait(0.6);
  AudioSys.sfx('transform');
  G.speed = 0.6;
  setShot(glide([[2.2, 2.4, 6], [0, 2.8, 0]], [[0.8, 2.6, 3.4], [0, 2.9, 0]], 1.6), false, 5);
  for (let i = 0; i < 8; i++) { bolt(V(rand(-7, 7), 18, rand(-7, 7)), V(0, babyY, 0), '#ffffff', 0.4, 0.09); doFlash(0.2 + i * 0.09); shake(0.3 + i * 0.07); await wait(0.17); }
  doFlash(2);
  G.speed = 0;
  /* the child becomes a hero before our eyes */
  baby.visible = false;
  for (const f of list) { setState(f, 'kneel'); f.face = null; f.aura = 0.1; }
  noor = fighter({ name: 'Noor', look: LOOKS.noor, x: 0, y: 2.4, scale: 0.35, aura: 1, fly: true, pose_only: true, state: 'charge' });
  noor.yaw = 0.15; b.add(noor);
  G.letterT = 1;
  AudioSys.sfx('transform'); ring(V(0, 2.4, 0), '#ffffff', 7, 1);
  setShot(glide([[3.6, 2.6, 1.2], [0, 2.4, 0]], [[4.8, 1.4, 1.4], [0, 1.5, 0]], 2.4), true, 5);
  await until(() => grow >= 1);
  noor.fly = false; setState(noor, 'stand');
  AudioSys.sfx('explosion'); ring(V(0, 0.1, 0), '#ffffff', 12, 1, true); burst(V(0, 1.2, 0), '#ffe9a0', 80, 8, 0.5, -1); shake(0.8); doFlash(0.8);
  aura.visible = core.visible = false; darkTarget = 0.45;
  banner('N O O R', 'Aasman ka beta', '#fff6c8', 2.6);
  setShot(glide([[2.2, 2.1, 0.4], [0, 1.85, 0]], [[3.2, 0.7, 1.4], [0, 1.5, 0]], 2.6), false, 4);
  await wait(2.8);
  setShot(still(-1.5, 2.4, 7, 0.5, 1.3, 0), false, 3);
  faceAt(noor, 5.8, 0);
  await say('Noor', 'Aaram karo. Is andheray se ab main larunga.', '#9fefff', 3);
}

/* ---------------- 6: the final battle ---------------- */
async function finalBattle() {
  AudioSys.music('final');
  let p, z, b;
  await cutTo(() => {
    setScene('center', 0.45, {});
    p = fighter({ name: 'Noor', level: 99, look: LOOKS.noor, special: 'noor', isPlayer: true, x: -3.2, scale: 1.1, hp: 230, ki: 70, speed: 6.8, power: 1.1, minHp: 1 });
    z = devilLord({ x: 3.2, hp: 800, minHp: 90, level: Math.max(bossLevel, 100), scale: 1.45, speed: 3.9, ai: { boss: true, cool: [0.45, 1.2] } });
    faceAt(p, 3.2, 0); faceAt(z, -3.2, 0);
    b = new Battle([p, z], { hint: true });
    G.scene = { battle: b, update: dt => b.update(dt) };
    setShot(null);
  });
  G.letterT = 0;
  banner('FINAL BATTLE', 'NOOR  vs  ZALMAT', '#ffe27a', 2);
  let rage = false, risen = false;
  while (true) {
    await until(() => (!rage && z.hp <= 420) || (!risen && p.hp <= p.maxHp * 0.22) || z.hp <= 90);
    await until(() => p.state !== 'ult' && z.state !== 'sun' && !G.cut && !ULT.on && !ZULT.on);
    if (!risen && p.hp <= p.maxHp * 0.22) { risen = true; await lastStand(b, p, z); continue; }
    if (!rage && z.hp <= 420) {
      rage = true;
      b.frozen = true; G.letterT = 1; b.clearShots();
      p.vx = p.vz = z.vx = z.vz = 0; setState(p, 'idle'); setState(z, 'charge');
      setShot(() => [V(z.x - 4, 1.2, z.z + 4.4), V(z.x, 2.3, z.z)], false, 4);
      AudioSys.sfx('roar'); shake(0.9); doFlash(0.7, '#ff0a20'); G.speed = 0.5;
      await say('Zalmat', 'BAS! Poori duniya ka andhera... MERE ANDAR AA!', '#ff3a4a', 2.6);
      for (let i = 0; i < 6; i++) { bolt(V(z.x + rand(-6, 6), 16, z.z + rand(-6, 6)), V(z.x, 2, z.z), '#ff1438', 0.4, 0.1); AudioSys.sfx('thunder'); z.scale += 0.07; shake(0.4); await wait(0.2); }
      z.level += 50; z.power = 1.2; z.ai.rage = true; z.ai.cool = [0.3, 0.9]; z.speed = 4.8; z.aura = 0.7; darkTarget = 0.85; setState(z, 'idle'); G.speed = 0;
      banner('ANDHERAY KA DEVTA', `ZALMAT  Lv ${z.level}`, '#ff3a4a', 1.7);
      await wait(1.2);
      b.frozen = false; G.letterT = 0; setShot(null);
      z.sunCool = 14; z.queue.length = 0; startMove(z, 'sun');
      continue;
    }
    break;
  }
  if (!risen) await lastStand(b, p, z);
  await beamClash(z);
}

/* Noor falls; the whole world lends their light */
async function lastStand(b, p, z) {
  b.frozen = true; b.clearShots(); G.letterT = 1;
  p.vx = p.vz = z.vx = z.vz = 0; if (p.state !== 'down') setState(p, 'idle'); faceAt(z, p.x, p.z);
  setState(z, 'sun'); z.hitDone = true; cutIn(z.look, POWERS.zalmat.name, '#ff1438', true);
  p.minHp = 1; qayamat(z, p, true);
  await until(() => !ZULT.on);
  setState(p, 'down'); p.hp = 1; p.aura = 0; setState(z, 'idle');
  AudioSys.music(null);
  await wait(1);
  const friends = AREA_KEYS.map((key, i) => {
    const an = Math.PI * 0.35 + i * Math.PI * 0.33;
    const f = hero(key, { x: clamp(p.x + Math.cos(an) * 3, 2 - RADIUS, RADIUS - 2) * 0.96, z: clamp(p.z + Math.sin(an) * 3, 2 - RADIUS, RADIUS - 2) * 0.96, state: 'down' });
    faceAt(f, p.x, p.z);
    return b.add(f);
  });
  const light = () => mote(V(rand(-11, 11), rand(0, 0.6), rand(-11, 11)), V(0, rand(0.8, 2.6), 0), '#ffe9a0', rand(0.1, 0.32), rand(2, 4));
  let shower = 0, rising = 0, orbitFrom = 0;
  const base = G.scene;
  G.scene = {
    battle: b,
    update: dt => { base.update(dt); for (let i = 0; i < shower; i++) light(); },
    hud: () => { if (rising > 0) { txt('UTHO NOOR!', vw / 2, 150, 64 + Math.sin(G.time * 12) * 4, '#fff6c8'); plain('SPACE dabao!', vw / 2, 188, 22, '#fff'); hpBar(vw / 2 - 260, 204, 520, 20, rising, 0, ['#fff6c8', '#ffb81e']); } },
  };
  setShot(() => [V(p.x + 4, 2.4, p.z + 4), V(p.x, 0.6, p.z)], false, 2);
  await say('Zalmat', 'Khatam. Roshni... mar gayi.', '#ff3a4a', 2.6);
  AudioSys.music('sunrise');
  const voices = ['Meri aag abhi zinda hai...', 'Darya kabhi nahi sookhta.', 'Hum hawa ban kar uthayenge!', 'Chattan jhukti nahi!', 'Raat gehri ho to sitaray chamaktay hain.'];
  for (let i = 0; i < 5; i++) {
    const f = friends[i];
    setState(f, 'raise'); f.aura = 1;
    setShot(() => [V(f.x + Math.cos(f.yaw - 0.4) * 2.8, 1.5, f.z - Math.sin(f.yaw - 0.4) * 2.8), V(f.x, 1.5, f.z)], true, 6);
    AudioSys.sfx('energy'); shake(0.2); ring(V(f.x, 0.1, f.z), f.look.aura, 3, 0.6, true); bolt(V(f.x, 1.8, f.z), V(p.x, 0.4, p.z), f.look.aura, 0.8, 0.07);
    await say(f.name, voices[i], AREAS[f.look.id].color, 1.9);
  }
  shower = 2;
  /* sweep around the side away from Zalmat so nothing blocks the view */
  orbitFrom = Math.atan2(p.z - z.z, p.x - z.x) - 0.8;
  setShot(orbit(p.x, 1.2, p.z, 6, 5, 0.22, orbitFrom), true, 3);
  z.rig.root.visible = z.rig.shadow.visible = z.glow.visible = false;
  AudioSys.sfx('transform');
  await say('Poori duniya', 'UTHO, NOOR! HUM TUMHARE SAATH HAIN!', '#ffe9a0', 2.4);
  rising = 0.05;
  await until(dt => {
    if (pressed.Space || skipPressed()) { rising += 0.11; AudioSys.sfx('energy'); shake(0.3); ring(V(p.x, 0.1, p.z), '#9fefff', 1.5 + rising * 3, 0.4, true); }
    rising += dt * 0.14;                       /* fills by itself, tapping is faster */
    G.speed = rising * 0.4;
    for (const f of friends) if (Math.random() < dt * 8) mote(V(f.x, 2, f.z), V(p.x - f.x, -1.4, p.z - f.z), f.look.aura, 0.4, 0.9);
    return rising >= 1;
  });
  rising = 0; G.speed = 0; shower = 1;
  z.rig.root.visible = z.rig.shadow.visible = z.glow.visible = true;
  setState(p, 'charge'); p.aura = 1; p.hp = p.maxHp; p.shown = p.hp; p.ki = 100; p.power = 1.55; p.level = 'MAX'; p.minHp = 1; p.invuln = 3;
  doFlash(1.6); AudioSys.sfx('explosion'); AudioSys.sfx('thunder'); shake(1);
  ring(V(p.x, 0.1, p.z), '#ffffff', 14, 1, true); burst(V(p.x, 1.2, p.z), '#ffe27a', 110, 11, 0.7, -1);
  FIVE.forEach((c, i) => ring(V(p.x, 0.15 + i * 0.3, p.z), c, 4 + i, 0.9, true));
  setShot(() => [V(p.x + Math.cos(p.yaw - 0.35) * 3.4, 0.8, p.z - Math.sin(p.yaw - 0.35) * 3.4), V(p.x, 1.6, p.z)], false, 5);
  AudioSys.music('final');
  banner('MAIN AKELA NAHI!', 'NOOR  —  LEVEL MAX', '#fff6c8', 2.2);
  await wait(2.3);
  for (const f of friends) { f.gone = true; f.rig.root.visible = f.rig.shadow.visible = f.glow.visible = false; b.fighters.splice(b.fighters.indexOf(f), 1); }
  setState(p, 'idle'); setState(z, 'idle');
  G.letterT = 0; setShot(null);
  if (z.hp > z.minHp) b.frozen = false;
}

async function beamClash(zOld) {
  const old = G.scene.battle;
  old.frozen = true; old.clearShots();
  G.letterT = 1;
  await say('Zalmat', 'Agar main girunga to poori duniya mere saath jayegi!!', '#ff3a4a', 2.6);
  cutIn(LOOKS.noor, 'AAKHRI ROSHNI', '#4ac8ff', false);
  setScene('center', 0.8, {});
  const n = fighter({ look: LOOKS.noor, x: -5.5, scale: 1.2, aura: 1, pose_only: true, state: 'cast' });
  const z = devilLord({ x: 5.8, scale: 1.8, aura: 1, pose_only: true, state: 'cast' });
  n.face = z.face = 'shout';
  faceAt(n, 5, 0); faceAt(z, -5, 0);
  const spirits = AREA_KEYS.map((key, i) => hero(key, { x: -7.6 - (i % 2) * 1.2, z: (i - 2) * 1.5, y: 0.8 + (i % 2) * 0.9, fly: true, state: 'cast', aura: 1 }));
  for (const f of spirits) faceAt(f, 0, 0);
  const a = actors([n, z, ...spirits]);
  const blue = makeBeam('#3ac8ff', stage), red = makeBeam('#ff0a30', stage);
  const clash = glowSprite('#ffffff', 4, stage);
  const halo = new THREE.Mesh(G3.tor(1.3, 0.06, 48), addMat('#ffffff', 0.9)); stage.add(halo);
  let v = 0.5, started = false;
  const from = V(-4.6, 1.75, 0), to = V(4.4, 2.2, 0), mid = V();
  G.scene = {
    update: dt => {
      a.update(dt);
      mid.lerpVectors(from, to, v);
      setBeam(blue, from, mid, 0.75 + v * 0.4); setBeam(red, to, mid, 0.75 + (1 - v) * 0.4);
      clash.position.copy(mid); clash.scale.setScalar(4 + Math.sin(G.time * 30) * 0.7);
      halo.position.copy(mid); halo.rotation.set(0, Math.PI / 2, G.time * 9); halo.scale.setScalar(1 + Math.sin(G.time * 17) * 0.2);
      for (let i = 0; i < 4; i++) mote(mid, jitter(9), Math.random() < 0.5 ? '#9fe8ff' : '#ff5a6a', rand(0.1, 0.4), 0.35);
      if (Math.random() < dt * 14) bolt(mid, mid.clone().add(jitter(4)), Math.random() < 0.5 ? '#9fe8ff' : '#ff5a6a', 0.13);
      spirits.forEach(f => { if (Math.random() < dt * 9) mote(V(f.x + 0.7, f.y + 1.4, f.z), from.clone().sub(V(f.x + 0.7, f.y + 1.4, f.z)).multiplyScalar(2), f.look.aura, 0.35, 0.5); });
    },
    hud: () => {
      speedLines(u, G.time, 0.35, '#ffffff', vw / 2, vh / 2);
      if (started) txt('SPACE! SPACE! SPACE!', vw / 2, 135, 58 + Math.sin(G.time * 22) * 4, '#fff6c8');
      hpBar(vw / 2 - 300, 152, 600, 24, v, 0, ['#bff0ff', '#1a8ae0']);
    },
  };
  setShot(t => [V(lerp(-2, 2, v) + Math.sin(t * 0.5) * 2, 2.6, 11 - Math.max(0, v - 0.5) * 6), V(lerp(-2, 2.5, v), 1.8, 0)], true, 3);
  AudioSys.sfx('beam'); shake(0.7);
  await wait(1.2);
  started = true;
  let hum = 0, said = 0, el = 0;
  await until(dt => {
    el += dt;
    if (pressed.Space || skipPressed()) { v += 0.04; shake(0.35); burst(mid, '#ffffff', 10, 12, 0.3, 0); }
    v = clamp(v - dt * (el > 7 ? -0.08 : v > 0.75 ? 0.14 : 0.09), 0.12, 1);
    shake(0.2);
    if ((hum -= dt) <= 0) { hum = 1.5; AudioSys.sfx('beam'); }
    if (said === 0 && v > 0.66) { said = 1; banner('"AUR ZOR SE!"', '', '#ff9a4a', 1.1); }
    if (said === 1 && v > 0.82) { said = 2; banner('"HUM SAATH HAIN!"', '', '#ffe27a', 1.1); }
    return v >= 0.98;
  });
  AudioSys.music(null); G.banner = null; G.impact = 0.3; slowMo(0.15, 1.2);
  setState(z, 'hurt'); z.face = 'hurt';
  await wait(0.4);
  doFlash(2.6);
  AudioSys.sfx('explosion'); AudioSys.sfx('thunder'); AudioSys.sfx('roar'); shake(1.4);
  burst(V(z.x, 2, 0), '#ffffff', 150, 16, 0.9, 1);
  setShot(() => [V(z.x - 6, 2.2, 8.5), V(z.x, 2.4, 0)], true, 4);
  for (let i = 0; i < 5; i++) {
    megaBlast(z.x + rand(-1.5, 1.5), rand(-1.5, 1.5), i % 2 ? '#3ac8ff' : '#ffe27a', '#ffffff', 0.7 + i * 0.18);
    AudioSys.sfx('explosion'); shake(1);
    await wait(0.42);
  }
  doFlash(1.4);
  await wait(0.9);
}

/* ---------------- 7: sunrise ---------------- */
async function ending() {
  setScene('hawa', 0.85, {});
  darkTarget = 0;
  const list = AREA_KEYS.map((key, i) => { const an = (i - 2) * 0.62; const f = hero(key, { x: Math.sin(an) * 3.4, z: -Math.cos(an) * 3.4 + 0.8, state: 'stand' }); faceAt(f, 0, 0.8); return f; });
  const n = fighter({ look: LOOKS.noor, x: 0, z: 0.8, scale: 1.15, aura: 0.5, pose_only: true, state: 'stand' });
  n.yaw = -Math.PI / 2;
  const baby = buildBaby(stage);
  baby.position.set(0, 1, 0.8); baby.rotation.y = -Math.PI / 2; baby.scale.setScalar(0); baby.visible = false;
  const dawn = glowSprite('#ffd27a', 4, stage, 0.7); dawn.position.set(0, 1, -26);
  let giving = false, give = 0;
  const a = actors([...list, n], dt => {
    dawn.position.y = Math.min(9, dawn.position.y + dt * 1.1); dawn.scale.setScalar(6 + dawn.position.y * 2.2);
    if (Math.random() < dt * 14) mote(V(rand(-8, 8), rand(0, 1), rand(-8, 6)), V(0, rand(0.4, 1.4), 0), '#ffe9a0', rand(0.08, 0.2), 3);
    if (!giving) return;
    give = Math.min(1, give + dt * 0.28);
    n.scale = 1.15 * (1 - give * 0.8); n.y = give * 0.7;
    n.fly = true;
    if (give >= 0.7) { baby.visible = true; baby.scale.setScalar(smooth((give - 0.7) / 0.3) * 1.5); }
    if (give >= 1) { n.gone = true; n.rig.root.visible = n.rig.shadow.visible = false; }
    for (let i = 0; i < 2; i++) { const h = pick(list); mote(V(rand(-0.3, 0.3), rand(0.4, 2), 0.8), V(h.x * 0.9, rand(-0.5, 0.2), (h.z - 0.8) * 0.9), h.look.aura, 0.3, 1.1); }
    for (const h of list) h.aura = 0.45;
  });
  G.scene = { update: a.update };
  G.letterT = 1; G.fade = G.fadeT = 0;
  doFlash(3); ring(V(0, 2, 0), '#ffffff', 16, 1.8);
  AudioSys.music('sunrise');
  setShot(glide([[0, 1.2, 9], [0, 4.5, -6]], [[0, 2.6, 7.4], [0, 1.4, 0]], 5), true, 5);
  await wait(1.8);
  await say('', 'Aur andheray ke baad... pehli dafa suraj nikla.', '#ffd76a', 3.4);
  setShot(glide([[2, 1.9, 4.4], [0, 1.5, 0.8]], [[-1.4, 1.7, 4.2], [0, 1.4, 0.8]], 7), false, 3);
  await say('Noor', 'Ye roshni meri nahi thi... tumhari thi. Wapas le lo.', '#9fefff', 3.8);
  setState(n, 'raise'); giving = true; AudioSys.sfx('transform');
  await wait(4.2);
  for (const h of list) { setState(h, 'kneel'); while ((h.wounds || 0) < 6) { const n = h.wounds || 0; addWound(h); if ((h.wounds || 0) === n) break; } }
  for (const h of list) h.face = 'calm';
  setShot(still(0.6, 1.7, 3.4, 0, 1, 0.8), false, 2);
  await say('Meher', 'Sab kuch lauta diya... wo phir se bacha ban gaya.', '#5fe0ff', 3.4);
  await say('Arman', 'Tum ne hamein bachaya, Noor. Ab hum tumhein paalenge.', '#ff9a4a', 3.6);
  AudioSys.sfx('thunder'); bolt(V(0, 16, 0.8), V(0, 1.2, 0.8), '#bfe9ff', 0.6, 0.12); doFlash(0.5);
  await wait(1.8);
  G.fadeT = 1; AudioSys.music(null);
  await wait(1.6);
  /* something is still watching */
  let eye = 0, dusk = true;
  setScene('devil', 1, {
    hud: () => {
      u.fillStyle = '#030005'; u.fillRect(0, 0, vw, vh);
      if (eye > 0) {
        const cx = vw / 2, cy = vh / 2;
        glow(u, cx, cy, 260, '#ff0a10', eye * 0.8);
        u.fillStyle = '#ffdd30'; u.beginPath(); u.moveTo(cx - 110, cy); u.quadraticCurveTo(cx, cy - 55 * eye, cx + 120, cy - 20); u.quadraticCurveTo(cx, cy + 45 * eye, cx - 110, cy); u.fill();
        u.fillStyle = '#300'; u.beginPath(); u.ellipse(cx + 5, cy - 6, 8, 24 * eye, 0, 0, TAU); u.fill();
      }
    },
  });
  G.fade = G.fadeT = 0;
  await wait(1.2);
  AudioSys.sfx('roar');
  await until(dt => (eye = Math.min(1, eye + dt * 3)) >= 1);
  shake(0.6);
  await say('???', '...lekin bacha... abhi sirf bacha hai.', '#ff3a3a', 3);
  doFlash(1, '#ff0000'); AudioSys.sfx('thunder');
  AudioSys.music('miracle');
  setScene('center', 0.15, {});
  const last = buildBaby(stage);
  last.position.set(0, 1.7, 0); last.scale.setScalar(1.8); last.rotation.y = -Math.PI / 2;
  const g1 = glowSprite('#4ab8ff', 5, stage, 0.55); g1.position.set(0, 1.7, -1);
  G.scene = {
    update: () => { last.position.y = 1.7 + Math.sin(G.time * 2) * 0.1; last.rotation.y = -Math.PI / 2 + Math.sin(G.time * 0.8) * 0.35; if (Math.random() < 0.12) bolt(last.position, last.position.clone().add(jitter(2)), '#8fd8ff', 0.13, 0.025); },
    hud: () => { txt('AAKHRI ROSHNI', vw / 2, 130, 84, '#fff6c8'); plain('TO BE CONTINUED...', vw / 2, 176, 26, '#bfe4ff'); txt('▶  CLICK = DOBARA', vw / 2, vh - 60, 32, '#fff'); },
  };
  setShot(still(0, 1.9, 4.4, 0, 1.8, 0), true);
  G.letterT = 0;
  await until(() => pressed.Enter || pressed.Click);
  pressed.Enter = pressed.Click = false;
}

const CHAPTERS = [world, devils, invasion, darkness, miracle, finalBattle, zalmatFalls, ending];
async function play() {
  let first = Math.max(0, CHAPTERS.findIndex(c => c.name === location.hash.slice(1)));
  while (true) {
    await title();
    for (let i = first; i < CHAPTERS.length; i++) await CHAPTERS[i]();
    first = 0;
  }
}

/* ---------------- loop ---------------- */
function tick(raw) {
  if (G.paused) { drawHud(0); return; }
  G.time += raw;
  const world3d = !G.clip;
  if (G.cut) { G.cut.t += raw; if (G.cut.t >= 1.1) { G.cut = null; doFlash(0.5); } }
  else {
    if (G.slowT > 0 && (G.slowT -= raw) <= 0) G.slow = 1;
    let dt = raw * G.slow;
    if (G.hitstop > 0) { G.hitstop -= raw; dt = 0; }
    if (world3d) { updateUltimate(dt); updateZalmat(dt); G.scene?.update?.(dt); updateFx(dt); updateArena(dt, G.time); }
    for (const w of [...waiters]) if (w.fn(raw)) { waiters.splice(waiters.indexOf(w), 1); w.res(); }
    for (const k in pressed) delete pressed[k];
  }
  G.impact -= raw; G.flash = Math.max(0, G.flash - raw * 2.4); G.shake *= Math.pow(0.002, raw);
  G.letter = lerp(G.letter, G.letterT, 1 - Math.exp(-6 * raw));
  G.fade += clamp(G.fadeT - G.fade, -raw * 3, raw * 3);
  if (world3d) { updatePost(raw); moveCamera(raw); post(); }
  drawHud(raw);
}
let lastFrame = performance.now(), slowSum = 0, slowN = 0;
function frame(now) {
  const sec = (now - lastFrame) / 1000; lastFrame = now;
  /* trade sharpness for smoothness on weak graphics */
  if (sec < 0.2 && !document.hidden) {
    slowSum += sec;
    if (++slowN >= 90) {
      const avg = slowSum / slowN; slowSum = slowN = 0;
      if (avg > 0.022 && quality > 0.5) { quality -= 0.12; resize(); }
      else if (avg < 0.0172 && quality < 1) { quality = Math.min(1, quality + 0.05); resize(); }
    }
  }
  tick(clamp(sec, 0, 1 / 30));
  requestAnimationFrame(frame);
}
play();
requestAnimationFrame(frame);
