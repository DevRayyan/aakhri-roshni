'use strict';
/* Special powers: every fighter has its own look.
   An effect = { t, dur, update(dt, battle), draw(c) } ; battle.zone() deals the damage. */
function drawBeam(c, x1, y1, x2, y2, color, width, time) {
  const len = Math.hypot(x2 - x1, y2 - y1), an = Math.atan2(y2 - y1, x2 - x1);
  c.save();
  c.translate(x1, y1); c.rotate(an);
  c.globalCompositeOperation = 'lighter';
  for (const [w, col, al] of [[width * 1.8, color, 0.2], [width * 1.1, color, 0.65], [width * 0.5, '#ffffff', 0.95]]) {
    c.globalAlpha = al; c.fillStyle = col;
    c.beginPath(); c.moveTo(0, -w * 0.18);
    for (let x = 30; x <= len; x += 34) c.lineTo(x, -w / 2 - Math.sin(x * 0.05 - time * 38) * w * 0.09);
    c.lineTo(len, -w / 2); c.lineTo(len, w / 2);
    for (let x = len; x >= 30; x -= 34) c.lineTo(x, w / 2 + Math.sin(x * 0.045 - time * 33 + 2) * w * 0.09);
    c.lineTo(0, w * 0.18); c.fill();
  }
  c.globalAlpha = 0.8; c.strokeStyle = '#ffffff'; c.lineWidth = 2.5;
  for (let i = 0; i < 9; i++) { const x = ((i * 173 + time * 1700) % Math.max(1, len)), y = (seeded(i) - 0.5) * width * 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 70, y); c.stroke(); }
  c.restore();
  glow(c, x1, y1, width * 1.5, color, 1);
  star(c, x1, y1, width * 1.1, '#ffffff', time * 7);
}

function effect(dur, owner, update, draw) { return { t: 0, dur, owner, tick: 0, update, draw }; }
function every(e, dt, sec, fn) { e.tick -= dt; if (e.tick <= 0) { e.tick = sec; fn(); } }

const POWERS = {
  /* Arman: a dragon made of fire */
  aatish: { name: 'SHOLA AZHDAHA', color: '#ff6a1a', cast(f) {
    const dir = f.facing, x0 = f.x, y0 = f.y - 110 * f.scale, trail = [];
    return effect(1.7, f, function (dt, b) {
      const k = this.t / this.dur, d = k * 1500;
      const hx = x0 + dir * d, hy = y0 + Math.sin(k * 11) * 100 * Math.min(1, k * 4);
      trail.unshift([hx, hy]); if (trail.length > 36) trail.pop();
      for (let i = 0; i < 4; i++) FX.mote(hx + rand(-30, 30), hy + rand(-30, 30), -dir * rand(50, 260), rand(-130, 30), pick(['#ff3a0a', '#ff9a1a', '#ffe05a']), rand(10, 24), rand(0.25, 0.6));
      every(this, dt, 0.13, () => b && b.zone(f, hx - 90, hx + 90, 6, dir, '#ff8a1a'));
    }, function (c) {
      for (let i = trail.length - 1; i >= 0; i--) {
        const [x, y] = trail[i], r = 46 * (1 - i / 44);
        glow(c, x, y, r * 2.1, '#ff3a0a', 0.55); glow(c, x, y, r * 1.1, '#ffb01a', 0.8);
        if (i % 5 === 2) poly(c, [[x - 12, y - r * 0.7], [x - dir * 26, y - r * 1.9], [x + 12, y - r * 0.7]], '#ffcf3a', '#8a1a00', 2);
      }
      if (!trail.length) return;
      const [x, y] = trail[0];
      c.save(); c.translate(x, y); c.scale(dir, 1);
      poly(c, [[-40, -34], [4, -46], [30, -26], [82, -20], [66, -4], [36, -6], [50, 8], [30, 6], [74, 30], [26, 40], [-30, 34], [-48, 0]], '#ff7a12', '#6a0a00', 4);
      poly(c, [[-26, -36], [-70, -78], [-6, -44]], '#ffd24a', '#6a0a00', 3); poly(c, [[-44, -22], [-98, -40], [-40, -6]], '#ffd24a', '#6a0a00', 3);
      poly(c, [[6, -26], [32, -20], [10, -12]], '#ffffff'); glow(c, 18, -19, 26, '#ffee80', 1);
      for (let i = 0; i < 4; i++) { poly(c, [[34 + i * 11, -6], [40 + i * 11, 9], [45 + i * 11, -7]], '#ffffff'); }
      c.restore();
    });
  } },
  /* Meher: a towering tidal wave */
  darya: { name: 'SAMANDAR KA QEHR', color: '#22c4ff', cast(f) {
    const dir = f.facing, x0 = f.x;
    return effect(1.8, f, function (dt, b) {
      const x = x0 + dir * easeIn(this.t / this.dur * 0.55 + 0.45) * 1300 * (this.t / this.dur);
      this.x = x;
      for (let i = 0; i < 5; i++) FX.mote(x + dir * rand(-10, 90), GROUND - rand(150, 300), dir * rand(80, 380), rand(-260, 40), pick(['#e8fcff', '#6ad8ff']), rand(5, 14), rand(0.3, 0.7), 900);
      every(this, dt, 0.14, () => b && b.zone(f, x - 130, x + 90, 6, dir, '#6ae0ff', 300));
    }, function (c) {
      const x = this.x ?? x0, h = 330 * Math.min(1, this.t * 3.5) * Math.min(1, (this.dur - this.t) * 2.5);
      c.save(); c.translate(x, GROUND); c.scale(dir, 1);
      for (const [off, col, al, s] of [[-90, '#0a5ab8', 0.75, 0.75], [-35, '#1694e0', 0.82, 0.9], [20, '#4ad0ff', 0.78, 1]]) {
        c.globalAlpha = al;
        c.beginPath(); c.moveTo(off - 300, 0);
        c.bezierCurveTo(off - 150, -h * s * 0.25, off - 110, -h * s * 1.12, off + 20, -h * s);
        c.bezierCurveTo(off + 140, -h * s * 0.9, off + 130, -h * s * 0.55, off + 52, -h * s * 0.56);
        c.bezierCurveTo(off + 92, -h * s * 0.74, off + 24, -h * s * 0.82, off + 2, -h * s * 0.58);
        c.bezierCurveTo(off - 20, -h * s * 0.28, off + 40, -h * s * 0.08, off + 90, 0);
        c.fillStyle = col; c.fill();
        c.strokeStyle = '#eaffff'; c.lineWidth = 5; c.stroke();
      }
      c.globalAlpha = 1; c.strokeStyle = '#ffffffaa'; c.lineWidth = 3;
      for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-20 - i * 8, -h * 0.35, h * (0.16 + i * 0.09), -2.4 + Math.sin(this.t * 9 + i) * 0.3, -1.1); c.stroke(); }
      c.restore();
    });
  } },
  /* Zayan: twin tornadoes */
  hawa: { name: 'TOOFAN-E-ZAYAN', color: '#3affa8', cast(f) {
    const dir = f.facing, x0 = f.x + dir * 90;
    return effect(1.9, f, function (dt, b) {
      this.x = x0 + dir * this.t * 520;
      for (let i = 0; i < 3; i++) FX.mote(this.x + rand(-110, 110), GROUND - rand(0, 340), rand(-300, 300), rand(-200, -40), '#d8ffec', rand(3, 9), 0.4);
      every(this, dt, 0.15, () => b && b.zone(f, this.x - 120, this.x + 120, 5.5, dir, '#8affd0', 60, 420));
    }, function (c) {
      const grow = Math.min(1, this.t * 4) * Math.min(1, (this.dur - this.t) * 3);
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      for (const [ox, s] of [[0, 1], [-dir * 130, 0.62]]) {
        const x = (this.x ?? x0) + ox;
        for (let i = 0; i < 22; i++) {
          const k = i / 21, y = GROUND - k * 370 * s * grow, rx = (18 + k * 120) * s * grow, sway = Math.sin(this.t * 7 + k * 6) * 22 * k;
          const a0 = this.t * (22 - k * 8) + i * 1.9;
          c.strokeStyle = i % 3 ? '#4affb0' : '#ffffff'; c.globalAlpha = 0.65; c.lineWidth = 3 + (i % 4) * 2;
          c.beginPath(); c.ellipse(x + sway, y, rx, rx * 0.24, 0, a0, a0 + 3.9); c.stroke();
        }
        glow(c, x, GROUND - 170 * s, 190 * s * grow, '#1ad080', 0.35);
      }
      c.restore();
    });
  } },
  /* Bahadur: stone spears bursting from the ground */
  sang: { name: 'CHATTAN KA PANJA', color: '#ffb81e', cast(f) {
    const dir = f.facing, x0 = f.x, spikes = [];
    let n = 0;
    return effect(1.7, f, function (dt, b) {
      every(this, dt, 0.085, () => {
        if (n >= 11) return;
        const x = x0 + dir * (90 + n * 96), h = 130 + n * 20;
        spikes.push({ x, h, born: this.t, seed: n }); n++;
        FX.rocks(x, GROUND, 9, '#6a4a30'); FX.dust(x, GROUND, 6); AudioSys.sfx('kick'); shake(10);
        b && b.zone(f, x - 70, x + 70, 9, dir, '#ffcc4a', 120, 640);
      });
    }, function (c) {
      for (const s of spikes) {
        const age = this.t - s.born, h = s.h * easeOut(Math.min(1, age * 9)) * Math.min(1, (this.dur - this.t) * 3);
        poly(c, [[s.x - 46, GROUND + 8], [s.x - 30, GROUND - h * 0.55], [s.x + dir * 22, GROUND - h], [s.x + 20, GROUND - h * 0.5], [s.x + 48, GROUND + 8]], '#a87a48', '#1c100a', 4);
        poly(c, [[s.x - 46, GROUND + 8], [s.x - 30, GROUND - h * 0.55], [s.x + dir * 22, GROUND - h], [s.x - 4, GROUND - h * 0.35]], '#6a4828');
        c.strokeStyle = '#ffcf4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(s.x + 6, GROUND); c.lineTo(s.x - 4, GROUND - h * 0.3); c.lineTo(s.x + 10, GROUND - h * 0.55); c.stroke();
        glow(c, s.x, GROUND - 20, 80, '#ffa01a', Math.max(0, 0.9 - age * 1.5));
      }
    });
  } },
  /* Sitara: moon blades and ice crystals */
  barf: { name: 'CHANDNI KA TOOFAN', color: '#a890ff', cast(f) {
    const dir = f.facing, x0 = f.x, shards = [];
    return effect(1.9, f, function (dt, b) {
      every(this, dt, 0.05, () => { if (this.t < 1.2) shards.push({ x: x0 + dir * rand(80, 900), y: -80, v: rand(900, 1300), s: rand(0.6, 1.4), stuck: 0 }); });
      for (const s of shards) {
        if (!s.stuck) {
          s.y += s.v * dt; s.x += dir * 260 * dt;
          if (s.y >= GROUND - 20) { s.stuck = 0.01; FX.sparks(s.x, GROUND - 10, '#cfe0ff', 6, 400); b && b.zone(f, s.x - 55, s.x + 55, 3.2, dir, '#d8ccff', 60); }
        } else s.stuck += dt;
      }
    }, function (c) {
      const mx = x0 + dir * 420, a = Math.min(1, this.t * 3) * Math.min(1, (this.dur - this.t) * 2);
      c.globalAlpha = a;
      glow(c, mx, 150, 260, '#b8a8ff', 0.8 * a);
      c.fillStyle = '#f4f0ff'; c.beginPath(); c.arc(mx, 150, 86, -1.9 + this.t, 1.9 + this.t); c.arc(mx - Math.cos(this.t) * 34, 150 - Math.sin(this.t) * 34, 72, 1.6 + this.t, -1.6 + this.t, true); c.fill();
      for (const s of shards) {
        if (s.stuck > 0.7) continue;
        c.globalAlpha = a * (1 - s.stuck);
        c.save(); c.translate(s.x, s.y); c.rotate(-dir * 0.24); c.scale(s.s, s.s);
        poly(c, [[0, 34], [-11, -6], [0, -52], [11, -6]], '#b8d4ff', '#3a2a90', 2.5);
        poly(c, [[0, 34], [0, -52], [11, -6]], '#ffffff');
        c.restore(); glow(c, s.x, s.y, 40 * s.s, '#8a7aff', 0.6);
      }
      c.globalAlpha = 1;
    });
  } },
  /* Noor: five lights braided into one thunder beam */
  noor: { name: 'PAANCH ROSHNIYAN', color: '#6fd8ff', cast(f) {
    const dir = f.facing, cols = ['#ff6a1a', '#22c4ff', '#3affa8', '#ffb81e', '#a890ff'];
    return effect(1.7, f, function (dt, b) {
      shake(11);
      f.invuln = 0.15;
      every(this, dt, 0.12, () => {
        FX.bolt(f.x + dir * rand(80, 900), 0, f.x + dir * rand(80, 900), GROUND, pick(cols), 0.15);
        b && b.zone(f, dir > 0 ? f.x : -100, dir > 0 ? W + 100 : f.x, 6, dir, '#ffffff', 120);
      });
    }, function (c) {
      const y = f.y - 96 * f.scale, x1 = f.x + dir * 58 * f.scale, x2 = dir > 0 ? W + 120 : -120;
      const open = easeOut(Math.min(1, this.t * 5)) * Math.min(1, (this.dur - this.t) * 4);
      drawBeam(c, x1, y, x2, y, '#4ac8ff', 120 * open, this.t);
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      cols.forEach((col, i) => {
        c.strokeStyle = col; c.lineWidth = 9 * open; c.beginPath();
        for (let d = 0; d <= Math.abs(x2 - x1); d += 24) { const yy = y + Math.sin(d * 0.016 - this.t * 24 + i * TAU / 5) * (24 + Math.min(80, d * 0.22)) * open; d ? c.lineTo(x1 + dir * d, yy) : c.moveTo(x1, yy); }
        c.stroke();
      });
      c.restore();
    });
  } },
  /* Zalmat: a black sun */
  zalmat: { name: 'KAALA SURAJ', color: '#ff1438', cast(f, target) {
    const x0 = f.x, y0 = Math.max(150, f.y - 300 * f.scale * 0.8), tx = target ? target.x : f.x + f.facing * 500;
    let boom = false;
    return effect(2.1, f, function (dt, b) {
      if (this.t < 1.1) {
        for (let i = 0; i < 4; i++) { const a = rand(0, TAU), r = rand(150, 320); FX.mote(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r, -Math.cos(a) * r * 2.2, -Math.sin(a) * r * 2.2, '#ff2a4a', rand(6, 12), 0.45); }
        this.x = x0; this.y = y0;
      } else if (this.t < 1.5) {
        const k = easeIn((this.t - 1.1) / 0.4);
        this.x = lerp(x0, tx, k); this.y = lerp(y0, GROUND - 40, k);
      } else if (!boom) {
        boom = true;
        shake(34); doFlash(0.9, '#ff1030'); AudioSys.sfx('explosion');
        FX.ring(tx, GROUND, '#ff2a4a', 700, 0.7, 0.3); FX.ring(tx, GROUND - 60, '#ffffff', 420, 0.5); FX.rocks(tx, GROUND, 30); FX.burst(tx, GROUND - 40, '#ff2a4a', 70, 900, 20, 200);
        b && b.zone(f, tx - 330, tx + 330, 26, f.facing, '#ff4a5a', 500, 560);
      }
    }, function (c) {
      if (this.t < 1.5) {
        const r = 30 + easeOut(Math.min(1, this.t / 1.1)) * 82;
        glow(c, this.x, this.y, r * 3, '#ff0a2a', 0.85);
        c.fillStyle = '#0a0006'; c.beginPath(); c.arc(this.x, this.y, r, 0, TAU); c.fill();
        c.strokeStyle = '#ff5a6a'; c.lineWidth = 4; c.stroke();
        for (let i = 0; i < 5; i++) lightning(c, this.x, this.y, this.x + Math.cos(i * 1.3 + this.t * 9) * r * 2.1, this.y + Math.sin(i * 1.3 + this.t * 9) * r * 2.1, '#ff2a4a', 2, 20, Math.floor(this.t * 24) + i * 9);
      } else {
        const k = (this.t - 1.5) / 0.6;
        glow(c, tx, GROUND - 60, 420, '#ff1030', 1 - k);
        c.globalAlpha = 1 - k; c.fillStyle = '#12000a';
        c.beginPath(); c.ellipse(tx, GROUND, 90 + k * 160, 200 + k * 230, 0, Math.PI, 0); c.fill(); c.globalAlpha = 1;
      }
    });
  } },
};
