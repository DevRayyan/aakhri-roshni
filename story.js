'use strict';
/* Story: short anime-style chapters that keep moving on their own */
let bossLevel = 40;

function setScene(scene) { FX.clear(); G.scene = scene; G.slow = 1; G.slowT = 0; G.speed = 0; G.sub = null; camTo(W / 2, H / 2, 1, true); }
async function cut(fn) { G.fadeTarget = 1; await wait(0.42); fn(); G.fadeTarget = 0; await wait(0.2); }

function battleScene(battle, bg, extra = {}) {
  return {
    battle,
    update: dt => { battle.update(dt); if (extra.camera) extra.camera(); else battle.camera(); extra.update?.(dt); },
    draw: cx => { drawBackground(ctx, bg, G.time, extra.dark?.() ?? 0, cx); extra.under?.(); battle.draw(); extra.over?.(); },
    hud: () => { if (!G.sub) battle.hud(); extra.hud?.(); },
  };
}

const sparrer = o => new Fighter({ ai: { moves: ['punch', 'punch2', 'punch3', 'kick', 'upper'], cool: [0.15, 0.6] }, power: 0.8, minHp: 40, speed: 300, ...o });

/* ---------------- title ---------------- */
async function title() {
  AudioSys.music('world');
  const np = clonePose(POSES.charge), zp = clonePose(POSES.stand);
  setScene({
    update() {
      if (Math.random() < 0.035) FX.bolt(rand(440, 840), -20, rand(500, 780), GROUND, Math.random() < 0.5 ? '#6fd8ff' : '#ff3a4a', 0.2);
    },
    draw() {
      drawBackground(ctx, 'center', G.time, 0.15);
      glow(ctx, 300, 430, 420, '#2a7aff', 0.6); glow(ctx, 980, 400, 460, '#ff0a2a', 0.6);
      drawCharacter(ctx, 290, 680, 1, 2.5, LOOKS.noor, np, G.time, { aura: 1.1, ground: 680, expr: 'angry' });
      drawCharacter(ctx, 1000, 690, -1, 2.75, LOOKS.zalmat, zp, G.time, { aura: 1.1, ground: 690 });
    },
    hud() {
      speedLines(ctx, G.time * 0.5, 0.14);
      const y = 150 + Math.sin(G.time * 1.6) * 4;
      big('AAKHRI ROSHNI', W / 2 + 5, y + 6, 112, '#ff2a4a');
      big('AAKHRI ROSHNI', W / 2, y, 112, '#fff6c8');
      label('T H E   L A S T   L I G H T', W / 2, y + 45, 24, '#bfe8ff');
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(G.time * 4);
      big('▶  CLICK TO START', W / 2, 662, 38, '#ffffff');
      ctx.globalAlpha = 1;
    },
  });
  G.fade = 1; G.fadeTarget = 0;
  await until(() => skipPressed());
  pressed.Enter = pressed.Click = false;
  AudioSys.sfx('thunder'); doFlash(1); shake(18);
}

/* ---------------- 1: five kingdoms, five powers ---------------- */
async function world() {
  AudioSys.music('world');
  G.letterTarget = 1;
  const lines = {
    aatish: 'Meri aag raah dikhati hai!', darya: 'Lehron ko koi nahi rok sakta.', hawa: 'Pakar sako to pakro!',
    sang: 'Chattan peeche nahi hat-ti.', barf: 'Thanda dimaagh. Tez talwar.',
  };
  let skipped = false;
  for (const key of AREA_KEYS) {
    if (skipped) break;
    const a = AREAS[key];
    const hero = new Fighter({ name: a.hero, look: LOOKS[key], special: key, x: 300, scale: 1.45, aura: 0.75, team: 'solo' });
    const soldiers = [0, 1, 2, 3].map(i => sparrer({ name: 'Sipahi', look: soldierLook(key), x: 730 + i * 120, y: GROUND, team: i % 2 ? 'b' : 'a', facing: i % 2 ? -1 : 1, scale: 0.9 }));
    const battle = new Battle(soldiers);
    const effects = new Battle([]);
    let t = 0, cast = false;
    await cut(() => setScene(battleScene(battle, key, {
      camera: () => camTo(lerp(420, 700, smooth(clamp(t / 4.5, 0, 1))), 470, lerp(1.28, 1.06, smooth(clamp(t / 4.5, 0, 1)))),
      update: dt => {
        t += dt;
        hero.t += dt; hero.anim += dt;
        if (!cast && t > 1.1) { cast = true; hero.setState('ult'); AudioSys.sfx('beam'); }
        if (hero.state === 'ult') { sampleMove(hero.pose, MOVES.ult, hero.t); if (!hero.hitDone && hero.t > 0.48) { hero.hitDone = true; effects.effects.push(POWERS[key].cast(hero, null)); shake(14); } if (hero.t > MOVES.ult.dur) hero.setState('idle'); }
        else blendPose(hero.pose, POSES.idle, 0.15);
        effects.update(dt);
      },
      over: () => { drawCharacter(ctx, hero.x, GROUND, 1, hero.scale, hero.look, hero.pose, G.time, { aura: hero.state === 'ult' ? 1.5 : 0.7, expr: hero.state === 'ult' ? 'attack' : null }); effects.draw(); },
      hud: () => {
        const s = (1 - easeOut(clamp(t / 0.45, 0, 1))) * -500;
        poly(ctx, [[s, 100], [s + 520, 100], [s + 480, 196], [s, 196]], '#0c0418c8');
        poly(ctx, [[s, 100], [s + 14, 100], [s + 14, 196], [s, 196]], a.color);
        big(a.name, s + 36, 150, 52, a.color, 'left');
        label(`${a.hero}  •  "${a.title}"`, s + 38, 182, 21, '#ffffff', 'left', true);
        if (t > 1.5) big(POWERS[key].name, W - 40, 150, 40, '#fff6c8', 'right');
      },
    })));
    G.sub = { who: a.hero, text: lines[key], color: a.color, age: 0 };
    const sub = G.sub;
    let el = 0;
    await until(dt => { el += dt; sub.age += dt; if (el > 0.3 && skipPressed()) { skipped = true; pressed.Enter = pressed.Click = false; } return skipped || el > 3.7; });
    G.sub = null;
  }
}

/* ---------------- 2: the dark kingdom ---------------- */
async function devils() {
  AudioSys.music('devil');
  const list = [
    sparrer({ name: 'Imp', level: 5, look: LOOKS.imp, x: 120, team: 'a', scale: 0.8 }),
    sparrer({ name: 'Imp', level: 9, look: LOOKS.imp, x: 250, team: 'b', scale: 0.85 }),
    sparrer({ name: 'Brute', level: 18, look: LOOKS.brute, x: 430, team: 'a', scale: 1.15 }),
    sparrer({ name: 'Warlock', level: 27, look: LOOKS.warlock, x: 700, team: 'b', scale: 1.05, ai: { moves: ['punch', 'blast'], cool: [0.3, 0.8], ranged: 0.5 } }),
  ];
  let t = 0;
  const zp = clonePose(POSES.stand);
  await cut(() => setScene(battleScene(new Battle(list, { tags: true }), 'devil', {
    camera: () => (t < 3.2 ? camTo(420, 470, 1.18) : camTo(1040, 340, 1.4)),
    update: dt => { t += dt; blendPose(zp, t > 4.5 ? POSES.raise : POSES.stand, 0.06); },
    over: () => {
      poly(ctx, [[950, GROUND], [990, 500], [1160, 500], [1210, GROUND]], '#1a0510', '#a01428', 4);
      poly(ctx, [[1010, 500], [1020, 270], [1060, 340], [1075, 240], [1100, 340], [1135, 270], [1145, 500]], '#26081a', '#a01428', 4);
      drawCharacter(ctx, 1076, 502, -1, 1.5, LOOKS.zalmat, zp, G.time, { aura: t > 3.2 ? 1.2 : 0.6, ground: 502 });
    },
    hud: () => { if (t > 3.4) { big('ZALMAT', W - 50, 150, 76, '#ff3a4a', 'right'); label(`Demon King  •  Lv ${bossLevel}`, W - 52, 184, 22, '#ffd0d0', 'right', true); } },
  })));
  G.letterTarget = 1;
  await say('', 'Kaali Saltanat... jahan sirf taqat zinda rehti hai.', '#ff6a5a', 3);
  await say('Zalmat', 'Aaj raat paanchon roshniyan bujha di jayengi.', '#ff3a4a', 3.2);
  AudioSys.sfx('roar'); shake(20); doFlash(0.5, '#ff1030');
  await wait(0.9);
}

/* ---------------- 3: the invasion ---------------- */
async function doomedFight(key, opening, hint) {
  const a = AREAS[key];
  const p = new Fighter({ name: a.hero, level: 22, look: LOOKS[key], special: key, isPlayer: true, x: 340, ki: 100, aura: 0.25, minHp: 14 });
  const z = new Fighter({ name: 'ZALMAT', level: bossLevel, look: LOOKS.zalmat, team: 'evil', x: 940, facing: -1, hp: 900, minHp: 520, armor: 0.5, scale: 1.38, speed: 220, power: 1 + (bossLevel - 40) / 50, ai: { boss: true, cool: [0.3, 0.9] }, aura: 0.55 });
  const soldiers = [0, 1].map(i => new Fighter({ name: 'Sipahi', level: 8, look: soldierLook(key), x: 130 + i * 90, hp: 16, scale: 0.9, ai: { moves: ['punch', 'kick'], cool: [0.8, 1.6] }, power: 0.5, speed: 250 }));
  const battle = new Battle([p, ...soldiers, z], { hint });
  battle.over = true;
  await cut(() => setScene(battleScene(battle, key, { dark: () => 0.22 })));
  G.letterTarget = 1;
  AudioSys.sfx('thunder'); doFlash(0.7, '#ff2030'); shake(22);
  banner('ACHANAK HAMLA!', `${a.name}  —  Ab tum ho ${a.hero}!`, '#ff4a4a', 2);
  await say(opening[0], opening[1], opening[2], 2.2);
  G.letterTarget = 0;
  battle.over = false;
  let t = 0;
  await until(dt => (t += dt) > 28 || p.hp <= p.maxHp * 0.25);
  /* the black sun ends it */
  await until(() => p.state !== 'ult' && !battle.effects.length);
  battle.over = true;
  G.letterTarget = 1;
  battle.shots = [];
  z.setState('sun'); cutIn(z.look, POWERS.zalmat.name, POWERS.zalmat.color, true);
  await until(() => z.t > 1.5);
  for (const f of [p, ...soldiers]) { f.setState('down'); f.vy = -620; f.vx = -480; }
  p.hp = p.maxHp * 0.05;
  await wait(1);
  const old = bossLevel;
  bossLevel += 12; z.level = bossLevel; z.scale += 0.1;
  AudioSys.sfx('levelup'); FX.ring(z.x, z.y - 130, '#ff1438', 420, 0.7); FX.burst(z.x, z.y - 130, '#ff1438', 60, 700, 16, -100);
  banner('LEVEL UP!', `ZALMAT  Lv ${old}  ▶  Lv ${bossLevel}`, '#ff4a5a', 1.7);
  await wait(1.8);
}

/* three kingdoms fall at once: slanted anime panels */
async function triplePanel() {
  const keys3 = ['hawa', 'sang', 'barf'];
  const heroes = keys3.map((key, i) => ({ key, f: new Fighter({ look: LOOKS[key], special: key, x: 0, team: 'solo' }), hit: 1.5 + i * 0.55, down: false }));
  let t = 0;
  await cut(() => setScene({
    update: dt => {
      t += dt;
      for (const h of heroes) {
        if (!h.down && t > h.hit) { h.down = true; bossLevel += 12; AudioSys.sfx('explosion'); shake(26); doFlash(0.5, '#ff1030'); }
        blendPose(h.f.pose, h.down ? POSES.hurt : t > 0.6 ? POSES.cast : POSES.idle, 0.2);
      }
    },
    draw: () => {
      ctx.fillStyle = '#05000a'; ctx.fillRect(-60, -60, W + 120, H + 120);
      heroes.forEach((h, i) => {
        const slide = (1 - easeOut(clamp(t * 2.2 - i * 0.25, 0, 1))) * (i % 2 ? -H : H);
        const x0 = i * 430, shape = [[x0 + 50, slide - 10], [x0 + 470, slide - 10], [x0 + 390, slide + H + 10], [x0 - 30, slide + H + 10]];
        ctx.save(); ctx.beginPath(); shape.forEach((q, j) => (j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.clip();
        ctx.save(); ctx.translate(x0 + 210 - 780, slide); drawBackground(ctx, h.key, G.time, h.down ? 0.75 : 0.25); ctx.restore();
        drawCharacter(ctx, x0 + 130 - (h.down ? 40 : 0), slide + 650, 1, 2.1, h.f.look, h.f.pose, G.time, { aura: h.down ? 0 : 1.2, ground: slide + 650, expr: h.down ? 'hurt' : 'attack' });
        if (t > h.hit - 0.35) {
          const k = clamp((t - h.hit + 0.35) / 0.35, 0, 1);
          const sx = lerp(x0 + 520, x0 + 190, k), sy = lerp(-100, 450, k);
          if (!h.down) { glow(ctx, sx, sy, 190, '#ff1030', 1); ctx.fillStyle = '#0a0004'; ctx.beginPath(); ctx.arc(sx, sy, 70, 0, TAU); ctx.fill(); }
          else { glow(ctx, x0 + 200, 480, 330, '#ff1030', Math.max(0, 1 - (t - h.hit))); }
        }
        speedLines(ctx, G.time + i, h.down ? 0.5 : 0, '#ff2a40', x0 + 220, 400);
        big(AREAS[h.key].hero.toUpperCase(), x0 + 210, slide + 130, 52, AREAS[h.key].color);
        if (h.down) big('FALLEN', x0 + 200, 190, 44, '#ff3a4a');
        ctx.restore();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 8;
        ctx.beginPath(); shape.forEach((q, j) => (j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.stroke();
      });
    },
  }));
  G.letterTarget = 0;
  banner('TEENON PAR EK SAATH!', '', '#ff4a4a', 1.3);
  await wait(4.2);
}

async function invasion() {
  bossLevel = 40;
  AudioSys.music('devil');
  await doomedFight('aatish', ['Arman', 'Jab tak saans hai, mera shehar nahi jalega!', '#ff9a4a'], true);
  await doomedFight('darya', ['Meher', 'Arman gira hai... hamara hausla nahi!', '#5fe0ff'], false);
  await triplePanel();
}

/* ---------------- shared hero line-up ---------------- */
const makeHeroes = () => AREA_KEYS.map((key, i) => ({ key, name: AREAS[key].hero, x: 90 + i * 108, y: GROUND, facing: 1, scale: 1.02, look: LOOKS[key], pose: clonePose(POSES.kneel), target: POSES.kneel, aura: 0 }));
const poseHeroes = (heroes, dt) => heroes.forEach(h => blendPose(h.pose, h.target, 1 - Math.pow(0.001, dt)));
const drawHeroes = heroes => heroes.forEach(h => drawCharacter(ctx, h.x, h.y, h.facing, h.scale, h.look, h.pose, G.time + h.x, { aura: h.aura, expr: h.target === POSES.down ? 'closed' : h.target === POSES.kneel ? 'hurt' : null }));

/* ---------------- 4: darkness ---------------- */
async function darkness() {
  AudioSys.music('darkness');
  const heroes = makeHeroes();
  const zp = clonePose(POSES.stand);
  let dark = 0.4, t = 0;
  await cut(() => setScene({
    update: dt => {
      t += dt; poseHeroes(heroes, dt); blendPose(zp, t > 3.5 ? POSES.raise : POSES.stand, 0.05);
      dark = Math.min(1, dark + dt * 0.12);
      camTo(lerp(380, 760, smooth(clamp(t / 7, 0, 1))), 440, 1.2);
      if (Math.random() < 0.012) { FX.bolt(rand(600, W), -20, rand(600, W), 420, '#ff2a4a', 0.25); AudioSys.sfx('thunder'); }
    },
    draw: cx => {
      drawBackground(ctx, 'center', G.time, dark, cx);
      drawHeroes(heroes);
      glow(ctx, 1040, 330, 430, '#a00020', 0.75);
      drawCharacter(ctx, 1040, GROUND, -1, 2.25, LOOKS.zalmat, zp, G.time, { aura: 1.1 });
    },
  }));
  G.letterTarget = 1;
  await say('Sitara', 'Suraj... bujh raha hai.', '#c8bfff', 2.6);
  await say('Zalmat', 'Ab is duniya mein koi roshni baaqi nahi!', '#ff3a4a', 3);
  G.fadeTarget = 1;
  await wait(1.4);
}

/* ---------------- 5: the miracle child ---------------- */
async function miracle() {
  AudioSys.music('miracle');
  const heroes = makeHeroes();
  const baby = { x: 650, y: -80, s: 1.15 };
  const zp = clonePose(POSES.stand), np = clonePose(POSES.kneel);
  let t = 0, give = 0, noor = false, dark = 1, nt = POSES.kneel;
  setScene({
    update: dt => {
      t += dt;
      poseHeroes(heroes, dt); blendPose(np, nt, 0.08);
      if (!noor) {
        baby.y = lerp(-80, 420, easeOut(clamp(t / 3.6, 0, 1)));
        if (Math.random() < 0.14) { FX.bolt(baby.x + rand(-260, 260), -20, baby.x, baby.y, '#9fe0ff', 0.2); if (Math.random() < 0.25) { AudioSys.sfx('thunder'); doFlash(0.22, '#bfe8ff'); } }
        for (let i = 0; i < give; i++) if (Math.random() < 0.5) { const h = heroes[i]; FX.mote(h.x + 45, h.y - 115, (baby.x - h.x - 45) * 1.4, (baby.y - h.y + 115) * 1.4, h.look.aura, 13, 0.7); }
      }
    },
    draw: cx => {
      drawBackground(ctx, 'center', G.time, dark, cx);
      glow(ctx, 1100, 400, 320, '#a00020', 0.6);
      drawCharacter(ctx, 1100, GROUND, -1, 2.1, LOOKS.zalmat, zp, G.time, { aura: 1 });
      if (!noor) for (let i = 0; i < give; i++) drawBeam(ctx, heroes[i].x + 45, heroes[i].y - 115, baby.x, baby.y, heroes[i].look.aura, 16 + give * 3, G.time);
      drawHeroes(heroes);
      if (noor) { glow(ctx, baby.x, 440, 380, '#6fd8ff', 0.65); drawCharacter(ctx, baby.x, GROUND, 1, 1.65, LOOKS.noor, np, G.time, { aura: 1.3 }); }
      else drawBaby(ctx, baby.x, baby.y - give * 8, baby.s + give * 0.32, G.time);
    },
  });
  G.letterTarget = 1; G.fade = 1; G.fadeTarget = 0;
  AudioSys.sfx('thunder'); shake(22); FX.bolt(650, -20, 650, 300, '#cfefff', 0.5, 7);
  camTo(650, 330, 1.25);
  await wait(3.4);
  AudioSys.sfx('heavy'); shake(18); FX.ring(650, GROUND, '#bfe9ff', 620, 0.9, 0.25); doFlash(0.6, '#cfefff'); AudioSys.sfx('cry');
  dark = 0.8;
  camTo(W / 2, 430, 1.06);
  await say('Arman', 'Utho sab! Apni aakhri taqat is bachay ko de do!', '#ff9a4a', 2.8);
  heroes.forEach(h => { h.target = POSES.cast; h.aura = 1; });
  for (give = 1; give <= 5; give++) {
    AudioSys.sfx('energy'); shake(8 + give * 3); FX.ring(heroes[give - 1].x, GROUND - 100, heroes[give - 1].look.aura, 170, 0.45);
    camTo(650, 400, 1.06 + give * 0.05);
    await wait(0.55);
  }
  give = 5;
  AudioSys.sfx('transform');
  G.speed = 0.7;
  for (let i = 0; i < 7; i++) { FX.bolt(rand(150, 1150), -20, 650, 410, '#ffffff', 0.4, 5); doFlash(0.25 + i * 0.09); shake(14 + i * 4); await wait(0.17); }
  doFlash(2);
  G.speed = 0;
  noor = true; dark = 0.45;
  G.letterTarget = 1;
  heroes.forEach(h => { h.target = POSES.kneel; h.aura = 0; });
  AudioSys.sfx('explosion'); FX.ring(650, 470, '#ffffff', 900, 1); shake(26);
  camTo(650, 450, 1.55);
  await wait(0.9);
  nt = POSES.stand;
  banner('N O O R', 'Aasman ka beta', '#fff6c8', 2.4);
  await wait(2.4);
  camTo(W / 2, 430, 1.08);
  await say('Noor', 'Aaram karo. Is andheray se ab main larunga.', '#9fefff', 2.8);
}

/* ---------------- 6: the final battle ---------------- */
async function finalBattle() {
  AudioSys.music('final');
  const p = new Fighter({ name: 'Noor', level: 99, look: LOOKS.noor, special: 'noor', isPlayer: true, x: 320, scale: 1.18, hp: 230, ki: 70, speed: 460, aura: 0.7, power: 1.15, minHp: 1 });
  const z = new Fighter({ name: 'ZALMAT', level: Math.max(bossLevel, 100), look: LOOKS.zalmat, team: 'evil', x: 960, facing: -1, hp: 520, minHp: 70, scale: 1.4, speed: 250, ai: { boss: true, cool: [0.35, 1] }, aura: 0.75 });
  const battle = new Battle([p, z]);
  let dark = 0.45;
  await cut(() => setScene(battleScene(battle, 'center', { dark: () => dark, update: () => { if (z.ai.rage && Math.random() < 0.025) FX.bolt(rand(0, W), -20, rand(0, W), GROUND, '#ff2a4a', 0.2); } })));
  G.letterTarget = 0;
  banner('FINAL BATTLE', 'NOOR  vs  ZALMAT', '#ffe27a', 1.8);
  let rage = false, risen = false;
  while (true) {
    await until(() => (!rage && z.hp <= 300) || (!risen && p.hp <= p.maxHp * 0.22) || z.hp <= 70);
    await until(() => !battle.effects.length && p.state !== 'ult' && z.state !== 'sun');
    if (!risen && p.hp <= p.maxHp * 0.22) { risen = true; await lastStand(battle, p, z); continue; }
    if (!rage && z.hp <= 300) {
      rage = true;
      battle.over = true; G.letterTarget = 1; battle.shots = [];
      z.setState('charge');
      AudioSys.sfx('roar'); shake(30); doFlash(0.7, '#ff0a20'); G.speed = 0.5;
      await say('Zalmat', 'BAS! Poori duniya ka andhera... MERE ANDAR AA!', '#ff3a4a', 2.4);
      for (let i = 0; i < 5; i++) { FX.bolt(rand(0, W), -20, z.x, z.y - 150, '#ff1438', 0.35, 6); AudioSys.sfx('thunder'); z.scale += 0.09; shake(18); await wait(0.2); }
      z.level += 50; z.power = 1.2; z.ai.rage = true; z.ai.cool = [0.25, 0.75]; z.speed = 280; z.aura = 1.25; dark = 0.75; z.setState('idle'); G.speed = 0;
      banner('ANDHERAY KA DEVTA', `ZALMAT  Lv ${z.level}`, '#ff3a4a', 1.5);
      await wait(1.2);
      battle.over = false; G.letterTarget = 0;
      continue;
    }
    break;
  }
  if (!risen) await lastStand(battle, p, z);
  await beamClash();
}

/* Noor falls; the whole world lends him its light */
async function lastStand(battle, p, z) {
  battle.over = true; battle.shots = []; G.letterTarget = 1;
  z.setState('sun'); cutIn(z.look, POWERS.zalmat.name, POWERS.zalmat.color, true);
  await until(() => z.t > 1.5);
  p.setState('down'); p.vy = -700; p.vx = -p.facing * 420; p.aura = 0; p.hp = 1;
  slowMo(0.3, 1.2);
  AudioSys.music(null);
  await wait(1.5);
  const heroes = makeHeroes();
  heroes.forEach((h, i) => { h.x = 70 + i * 92; h.target = POSES.down; h.pose = clonePose(POSES.down); h.scale = 0.9; });
  const lights = [];
  let rising = 0;
  const base = G.scene;
  G.scene = {
    battle,
    update: dt => { base.update(dt); poseHeroes(heroes, dt); camTo(p.x < W / 2 ? 420 : 640, 480, 1.22); for (const l of lights) { l.y -= dt * l.v; if (l.y < -20) l.y = GROUND + 60; } },
    draw: cx => { base.draw(cx); drawHeroes(heroes); for (const l of lights) glow(ctx, l.x + Math.sin(G.time + l.v) * 12, l.y, l.r, '#ffe9a0', 0.9); },
    hud: () => { if (rising > 0) { big('UTHO NOOR!', W / 2, 140, 64 + Math.sin(G.time * 12) * 4, '#fff6c8'); label('SPACE dabao!', W / 2, 175, 22, '#fff'); bar(W / 2 - 260, 188, 520, 20, rising, ['#fff6c8', '#ffb81e'], 0); } },
  };
  await say('Zalmat', 'Khatam. Roshni... mar gayi.', '#ff3a4a', 2.4);
  AudioSys.music('sunrise');
  const voices = ['Meri aag abhi zinda hai...', 'Darya kabhi nahi sookhta.', 'Hum hawa ban kar uthayenge!', 'Chattan jhukti nahi!', 'Raat gehri ho to sitaray chamaktay hain.'];
  for (let i = 0; i < 5; i++) {
    const h = heroes[i];
    h.target = POSES.raise; h.aura = 1.1;
    AudioSys.sfx('energy'); shake(7); FX.ring(h.x, h.y - 90, h.look.aura, 190, 0.55);
    await say(h.name, voices[i], AREAS[h.key].color, 1.7);
  }
  for (let i = 0; i < 120; i++) lights.push({ x: rand(0, W), y: rand(120, GROUND + 80), v: rand(20, 80), r: rand(6, 19) });
  AudioSys.sfx('transform');
  await say('Poori duniya', 'UTHO, NOOR! HUM TUMHARE SAATH HAIN!', '#ffe9a0', 2.2);
  rising = 0.05;
  await until(dt => {
    if (pressed.Space || skipPressed()) { rising += 0.11; AudioSys.sfx('energy'); shake(10); FX.ring(p.x, p.y - 30, '#9fefff', 140 + rising * 180, 0.35); }
    rising += dt * 0.14;                       /* fills by itself, mashing is faster */
    G.speed = rising * 0.5;
    return rising >= 1;
  });
  rising = 0; G.speed = 0;
  p.setState('charge'); p.aura = 1.8; p.hp = p.maxHp; p.shown = p.hp; p.ki = 100; p.power = 1.55; p.level = 'MAX'; p.frozen = true;
  doFlash(1.6); AudioSys.sfx('explosion'); AudioSys.sfx('thunder'); shake(36);
  FX.ring(p.x, p.y - 90, '#ffffff', 1100, 1); FX.burst(p.x, p.y - 90, '#ffe27a', 110, 1000, 20, -60);
  G.scene = {
    battle, hud: base.hud,
    update: base.update,
    draw: cx => { base.draw(cx); for (const l of lights) { l.y -= l.v / 60; if (l.y < -20) l.y = GROUND + 60; glow(ctx, l.x, l.y, l.r, '#ffe9a0', 0.5); } },
  };
  AudioSys.music('final');
  banner('MAIN AKELA NAHI!', 'NOOR  —  LEVEL MAX', '#fff6c8', 2);
  await wait(2);
  p.frozen = false; p.setState('idle'); z.setState('idle');
  G.letterTarget = 0;
  if (z.hp > 70) battle.over = false;
}

async function beamClash() {
  const battle = G.scene.battle;
  battle.over = true; battle.shots = []; battle.effects = [];
  G.letterTarget = 1;
  await say('Zalmat', 'Agar main girunga to poori duniya mere saath jayegi!!', '#ff3a4a', 2.4);
  cutIn(LOOKS.noor, 'AAKHRI ROSHNI', '#4ac8ff', false);
  const spirits = makeHeroes();
  let v = 0.5, started = false, t = 0;
  const lx = 330, rx = 940, y = 480;
  setScene({
    update: dt => { t += dt; const mid = lerp(lx, rx, v); camTo(lerp(640, mid, 0.5), 450, 1.1 + Math.sin(t * 3) * 0.02 + Math.max(0, v - 0.5) * 0.3); },
    draw: cx => {
      drawBackground(ctx, 'center', G.time, 0.75, cx);
      ctx.save(); ctx.globalAlpha = 0.6;
      spirits.forEach((h, i) => drawCharacter(ctx, 55 + i * 50, GROUND - 40 - Math.sin(G.time * 2 + i) * 12 - (i % 2) * 90, 1, 1.15, h.look, POSES.cast, G.time + i, { aura: 1.3, noShadow: true, grounded: false }));
      ctx.restore();
      drawCharacter(ctx, lx - 80, GROUND, 1, 1.5, LOOKS.noor, POSES.cast, G.time, { aura: 1.7, expr: 'attack', vx: 500 });
      drawCharacter(ctx, rx + 120, GROUND, -1, 2.15, LOOKS.zalmat, POSES.cast, G.time, { aura: 1.5, expr: 'attack', vx: 500 });
      const mid = lerp(lx, rx, v);
      drawBeam(ctx, lx, y, mid, y, '#3ac8ff', 96 + v * 50, G.time);
      drawBeam(ctx, rx, y, mid, y, '#ff0a30', 96 + (1 - v) * 50, G.time);
      spirits.forEach((h, i) => { if (Math.random() < 0.4) FX.mote(55 + i * 50, 430, (lx - 55 - i * 50) * 2.2, (y - 430) * 2.2, h.look.aura, 11, 0.45); });
      glow(ctx, mid, y, 200 + Math.sin(G.time * 30) * 30, '#ffffff', 1);
      star(ctx, mid, y, 230, '#ffffff', G.time * 5, 0.06);
      if (Math.random() < 0.6) FX.bolt(mid, y, mid + rand(-280, 280), y + rand(-250, 130), Math.random() < 0.5 ? '#9fe8ff' : '#ff5a6a', 0.13);
      if (Math.random() < 0.3) FX.rocks(mid + rand(-200, 200), GROUND, 2);
    },
    hud: () => {
      speedLines(ctx, G.time, 0.45);
      big(started ? 'SPACE! SPACE! SPACE!' : '', W / 2, 135, 60 + Math.sin(G.time * 22) * 4, '#fff6c8');
      bar(W / 2 - 300, 152, 600, 24, v, ['#bff0ff', '#1a8ae0'], 1);
    },
  });
  AudioSys.sfx('beam'); shake(24);
  await wait(1);
  started = true;
  let hum = 0, said = 0, el = 0;
  await until(dt => {
    el += dt;
    if (pressed.Space || skipPressed()) { v += 0.04; shake(11); FX.sparks(lerp(lx, rx, v), y, '#ffffff', 10, 1100); }
    v = clamp(v - dt * (el > 7 ? -0.08 : v > 0.75 ? 0.14 : 0.09), 0.12, 1);
    shake(7);
    if ((hum -= dt) <= 0) { hum = 1.5; AudioSys.sfx('beam'); }
    if (said === 0 && v > 0.66) { said = 1; banner('"AUR ZOR SE!"', '', '#ff9a4a', 1.1); }
    if (said === 1 && v > 0.82) { said = 2; banner('"HUM SAATH HAIN!"', '', '#ffe27a', 1.1); }
    return v >= 0.98;
  });
  AudioSys.music(null); G.banner = null; G.impact = 0.3; slowMo(0.15, 1.2);
  await wait(0.35);
  doFlash(2.6);
  AudioSys.sfx('explosion'); AudioSys.sfx('thunder'); AudioSys.sfx('roar'); shake(60);
}

/* ---------------- 7: sunrise ---------------- */
async function ending() {
  const heroes = makeHeroes();
  heroes.forEach((h, i) => { h.x = 330 + i * 80 + (i > 2 ? 230 : 0); h.facing = i > 2 ? -1 : 1; h.target = POSES.stand; h.pose = clonePose(POSES.stand); });
  let dawn = 0, giving = false, dusk = false, eye = 0;
  const np = clonePose(POSES.stand);
  let nt = POSES.stand, noorA = 1, babyA = 0;
  setScene({
    update: dt => {
      dawn = Math.min(1, dawn + dt * 0.16);
      poseHeroes(heroes, dt); blendPose(np, nt, 0.05);
      if (giving) {
        noorA = Math.max(0, noorA - dt * 0.3); babyA = Math.min(1, babyA + dt * 0.3);
        for (let i = 0; i < 2; i++) { const h = pick(heroes); FX.mote(640 + rand(-30, 30), GROUND - rand(30, 220), (h.x - 640) * 0.9, rand(-90, 20), h.look.aura, 11, 1.1); }
      }
    },
    draw: cx => {
      if (!dusk) {
        drawBackground(ctx, 'hawa', G.time, (1 - dawn) * 0.9, cx);
        glow(ctx, 640, 430 - dawn * 230, 120 + 480 * dawn, '#ffd27a', dawn * 0.8);
        drawHeroes(heroes);
        if (noorA > 0) { ctx.globalAlpha = noorA; drawCharacter(ctx, 640, GROUND, 1, 1.5, LOOKS.noor, np, G.time, { aura: 1, expr: giving ? 'closed' : null }); ctx.globalAlpha = 1; }
        if (babyA > 0) { ctx.globalAlpha = babyA; drawBaby(ctx, 640, 545, 1.15, G.time); ctx.globalAlpha = 1; }
      } else {
        ctx.fillStyle = '#030005'; ctx.fillRect(-60, -60, W + 120, H + 120);
        if (eye > 0) {
          glow(ctx, 640, 360, 240, '#ff0a10', eye * 0.8);
          ctx.fillStyle = '#ffdd30'; ctx.beginPath(); ctx.moveTo(540, 360); ctx.quadraticCurveTo(640, 360 - 55 * eye, 750, 340); ctx.quadraticCurveTo(640, 360 + 45 * eye, 540, 360); ctx.fill();
          ctx.fillStyle = '#300'; ctx.beginPath(); ctx.ellipse(645, 354, 8, 24 * eye, 0, 0, TAU); ctx.fill();
        }
      }
    },
  });
  G.letterTarget = 1; G.fade = G.fadeTarget = 0;
  doFlash(3); FX.ring(640, 400, '#ffffff', 1100, 1.8);
  AudioSys.music('sunrise');
  await wait(1.5);
  await say('', 'Aur andheray ke baad... pehli dafa suraj nikla.', '#ffd76a', 3);
  await say('Noor', 'Ye roshni meri nahi thi... tumhari thi. Wapas le lo.', '#9fefff', 3.4);
  nt = POSES.raise; giving = true; AudioSys.sfx('transform');
  camTo(640, 470, 1.35);
  await wait(3.4);
  AudioSys.sfx('cry');
  heroes.forEach(h => (h.target = POSES.kneel));
  camTo(640, 500, 1.55);
  await say('Meher', 'Sab kuch lauta diya... wo phir se bacha ban gaya.', '#5fe0ff', 3.2);
  await say('Arman', 'Tum ne hamein bachaya, Noor. Ab hum tumhein paalenge.', '#ff9a4a', 3.4);
  AudioSys.sfx('thunder'); FX.bolt(640, -20, 640, 520, '#bfe9ff', 0.5, 6); doFlash(0.5);
  await wait(1.6);
  G.fadeTarget = 1; AudioSys.music(null);
  await wait(1.6);
  dusk = true; G.fadeTarget = 0; camTo(W / 2, H / 2, 1, true);
  await wait(1.2);
  AudioSys.sfx('roar');
  await until(dt => (eye = Math.min(1, eye + dt * 3)) >= 1);
  shake(22);
  await say('???', '...lekin bacha... abhi sirf bacha hai.', '#ff3a3a', 2.8);
  doFlash(1, '#ff0000'); AudioSys.sfx('thunder');
  AudioSys.music('miracle');
  setScene({
    draw: () => { drawBackground(ctx, 'center', G.time, 0.15); glow(ctx, 640, 420, 440, '#4ab8ff', 0.65); drawBaby(ctx, 640, 470, 1.5, G.time); },
    hud: () => { big('AAKHRI ROSHNI', W / 2, 130, 84, '#fff6c8'); label('TO BE CONTINUED...', W / 2, 178, 26, '#bfe4ff', 'center', true); big('▶  CLICK = DOBARA', W / 2, 662, 32, '#fff'); },
  });
  G.letterTarget = 0;
  await until(() => skipPressed());
  pressed.Enter = pressed.Click = false;
}

const CHAPTERS = [world, devils, invasion, darkness, miracle, finalBattle, ending];
async function play() {
  const start = Math.max(0, CHAPTERS.findIndex(c => c.name === location.hash.slice(1)));
  let first = start;
  while (true) {
    G.letterTarget = 0;
    await title();
    for (let i = first; i < CHAPTERS.length; i++) await CHAPTERS[i]();
    first = 0;
  }
}
for (const key in AREAS) paintArea(key);
play();
requestAnimationFrame(frame);
