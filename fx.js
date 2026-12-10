'use strict';
/* Shared helpers + anime motion graphics */
const W = 1280, H = 720, GROUND = 610;
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIn = t => t * t * t;
const smooth = t => t * t * (3 - 2 * t);
const seeded = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

const glowCache = {};
function glow(c, x, y, r, color, alpha = 1) {
  if (r <= 0 || alpha <= 0) return;
  let s = glowCache[color];
  if (!s) {
    s = glowCache[color] = document.createElement('canvas');
    s.width = s.height = 128;
    const g = s.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, color);
    gr.addColorStop(0.3, color + '99');
    gr.addColorStop(1, color + '00');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  }
  const a = c.globalAlpha, op = c.globalCompositeOperation;
  c.globalAlpha = a * clamp(alpha, 0, 1);
  c.globalCompositeOperation = 'lighter';
  c.drawImage(s, x - r, y - r, r * 2, r * 2);
  c.globalAlpha = a;
  c.globalCompositeOperation = op;
}

function poly(c, pts, fill, stroke, lw = 3) {
  c.beginPath();
  for (let i = 0; i < pts.length; i++) i ? c.lineTo(pts[i][0], pts[i][1]) : c.moveTo(pts[i][0], pts[i][1]);
  c.closePath();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); }
  if (fill) { c.fillStyle = fill; c.fill(); }
}

/* four-point anime sparkle */
function star(c, x, y, r, color, rot = 0, thin = 0.14) {
  c.save();
  c.translate(x, y); c.rotate(rot);
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, rr = i % 2 ? r * thin : (i % 4 ? r * 0.6 : r);
    i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.fill();
  c.restore();
}

function lightning(c, x1, y1, x2, y2, color, width = 3, jag = 26, seed = Math.random() * 99) {
  const n = 10, pts = [[x1, y1]];
  for (let i = 1; i < n; i++) pts.push([lerp(x1, x2, i / n) + (seeded(seed + i) - 0.5) * jag * 2, lerp(y1, y2, i / n) + (seeded(seed + i + 40) - 0.5) * jag]);
  pts.push([x2, y2]);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.lineJoin = 'round'; c.lineCap = 'round';
  for (const [w, col, al] of [[width * 4, color, 0.22], [width * 2, color, 0.7], [width * 0.8, '#ffffff', 1]]) {
    c.globalAlpha = al; c.lineWidth = w; c.strokeStyle = col;
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.stroke();
  }
  c.restore();
}

const FX = {
  list: [],
  clear() { this.list = []; },
  add(o) { o.t = 0; this.list.push(o); },
  /* glowing embers */
  mote(x, y, vx, vy, color, size = 6, life = 1, grav = 0) { this.add({ k: 'mote', x, y, vx, vy, color, size, life, grav }); },
  /* hit sparks: fast streaks */
  sparks(x, y, color, n = 14, speed = 900) {
    for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(speed * 0.35, speed); this.add({ k: 'streak', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: rand(1.5, 4.5), life: rand(0.14, 0.36) }); }
  },
  burst(x, y, color, n = 16, speed = 400, size = 10, grav = 300) {
    for (let i = 0; i < n; i++) { const a = rand(0, TAU), v = rand(speed * 0.2, speed); this.mote(x, y, Math.cos(a) * v, Math.sin(a) * v, color, rand(size * 0.4, size), rand(0.3, 0.8), grav); }
  },
  /* anime impact: star flash + ring + radial wedges */
  impact(x, y, color, big = 1) { this.add({ k: 'impact', x, y, color, big, life: 0.2 + big * 0.06, rot: rand(0, TAU) }); this.sparks(x, y, color, 8 + big * 7, 500 + big * 300); },
  ring(x, y, color, max = 150, life = 0.4, flat = 1) { this.add({ k: 'ring', x, y, color, max, life, flat }); },
  slash(x, y, r, a0, a1, color, width = 22) { this.add({ k: 'slash', x, y, r, a0, a1, color, width, life: 0.18 }); },
  bolt(x1, y1, x2, y2, color = '#9fdcff', life = 0.18, width = 3) { this.add({ k: 'bolt', x1, y1, x2, y2, color, life, width }); },
  dust(x, y, n = 8, dir = 0) { for (let i = 0; i < n; i++) this.add({ k: 'dust', x: x + rand(-20, 20), y: y - rand(0, 8), vx: rand(-160, 160) + dir * 160, vy: rand(-60, -5), size: rand(9, 24), life: rand(0.35, 0.8) }); },
  rocks(x, y, n = 10, color = '#3a2a30') { for (let i = 0; i < n; i++) this.add({ k: 'rock', x: x + rand(-40, 40), y, vx: rand(-320, 320), vy: rand(-760, -260), size: rand(4, 13), life: rand(0.6, 1.1), color, rot: rand(0, TAU) }); },
  text(x, y, str, color = '#ffffff', size = 28) { this.add({ k: 'text', x, y, str, color, size, life: 0.9, tilt: rand(-0.14, 0.14) }); },
  update(dt) {
    for (const p of this.list) {
      p.t += dt;
      if (p.k === 'mote' || p.k === 'rock') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.k === 'rock' ? 1800 : p.grav) * dt; p.rot += dt * 8; }
      else if (p.k === 'streak') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt); }
      else if (p.k === 'dust') { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.05, dt); p.size += 40 * dt; }
      else if (p.k === 'text') p.y -= 40 * dt;
    }
    this.list = this.list.filter(p => p.t < p.life);
    if (this.list.length > 900) this.list.splice(0, this.list.length - 900);
  },
  draw(c) {
    for (const p of this.list) {
      const k = p.t / p.life, a = 1 - k;
      switch (p.k) {
        case 'mote': glow(c, p.x, p.y, p.size * (1 - k * 0.5), p.color, a); break;
        case 'streak':
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.strokeStyle = p.color; c.lineWidth = p.size; c.lineCap = 'round';
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); c.stroke();
          break;
        case 'dust':
          c.globalAlpha = a * 0.4; c.fillStyle = '#cdbfd0';
          c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.fill();
          break;
        case 'rock':
          c.globalAlpha = Math.min(1, a * 2); c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
          poly(c, [[-p.size, 0], [0, -p.size * 0.8], [p.size, 0.2 * p.size], [0, p.size * 0.7]], p.color, '#0c0710', 2); c.restore();
          break;
        case 'ring':
          c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.strokeStyle = p.color; c.lineWidth = 14 * a + 1;
          c.beginPath(); c.ellipse(p.x, p.y, p.max * easeOut(k), p.max * easeOut(k) * p.flat, 0, 0, TAU); c.stroke();
          break;
        case 'impact': {
          const r = (50 + p.big * 40) * (0.5 + easeOut(k));
          c.globalAlpha = a;
          star(c, p.x, p.y, r * 1.5, p.color, p.rot, 0.1);
          star(c, p.x, p.y, r, '#ffffff', p.rot + 0.5, 0.16);
          glow(c, p.x, p.y, r, p.color, a);
          c.globalCompositeOperation = 'lighter'; c.strokeStyle = '#ffffff'; c.lineWidth = 5 * a;
          c.beginPath(); c.arc(p.x, p.y, r * 0.9, 0, TAU); c.stroke();
          break;
        }
        case 'slash': {
          c.globalCompositeOperation = 'lighter';
          const head = lerp(p.a0, p.a1, easeOut(Math.min(1, k * 1.8))), tail = lerp(p.a0, p.a1, easeIn(k));
          for (const [w, col, al] of [[p.width, p.color, 0.65], [p.width * 0.35, '#ffffff', 0.95]]) {
            c.globalAlpha = al * a; c.fillStyle = col;
            c.beginPath();
            for (let i = 0; i <= 14; i++) { const t = lerp(tail, head, i / 14), rr = p.r + w * Math.sin(i / 14 * Math.PI) / 2; i ? c.lineTo(p.x + Math.cos(t) * rr, p.y + Math.sin(t) * rr) : c.moveTo(p.x + Math.cos(t) * rr, p.y + Math.sin(t) * rr); }
            for (let i = 14; i >= 0; i--) { const t = lerp(tail, head, i / 14), rr = p.r - w * Math.sin(i / 14 * Math.PI) / 2; c.lineTo(p.x + Math.cos(t) * rr, p.y + Math.sin(t) * rr); }
            c.fill();
          }
          break;
        }
        case 'bolt': c.globalAlpha = a; lightning(c, p.x1, p.y1, p.x2, p.y2, p.color, p.width); break;
        case 'text':
          c.save(); c.translate(p.x, p.y); c.rotate(p.tilt);
          const s = p.size * (1 + Math.max(0, 0.18 - p.t) * 4);
          c.globalAlpha = Math.min(1, a * 2.5); c.textAlign = 'center';
          c.font = `italic 900 ${s}px Impact, "Arial Black", sans-serif`;
          c.lineWidth = 7; c.strokeStyle = '#12061a'; c.lineJoin = 'round'; c.strokeText(p.str, 0, 0);
          c.fillStyle = p.color; c.fillText(p.str, 0, 0); c.restore();
          break;
      }
      c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
  },
};

/* screen-space anime speed lines radiating to a focus point */
function speedLines(c, time, strength, color = '#ffffff', fx = W / 2, fy = H / 2) {
  if (strength <= 0.01) return;
  const frame = Math.floor(time * 24);
  c.save();
  c.globalAlpha = Math.min(1, strength);
  c.fillStyle = color;
  for (let i = 0; i < 70; i++) {
    const a = seeded(i + frame * 3.1) * TAU, inner = 330 + seeded(i * 7 + frame) * 260, w = 0.004 + seeded(i * 3 + frame) * 0.012;
    c.beginPath();
    c.moveTo(fx + Math.cos(a) * inner, fy + Math.sin(a) * inner * 0.65);
    c.lineTo(fx + Math.cos(a - w) * 1100, fy + Math.sin(a - w) * 1100);
    c.lineTo(fx + Math.cos(a + w) * 1100, fy + Math.sin(a + w) * 1100);
    c.fill();
  }
  c.restore();
}
