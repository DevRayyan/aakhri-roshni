'use strict';
/* Cel-shaded anime vector characters.
   Angles are measured from straight down, positive = towards the front.            */
const P = (lean, head, aF, aB, lF, lB) => ({ lean, head, aF, aB, lF, lB });
const POSES = {
  idle:   P(0.10, 0.00, [0.55, 2.05], [0.05, 1.85], [0.42, 0.04], [-0.36, -0.52]),
  stand:  P(0.00, 0.00, [0.16, 0.30], [-0.16, -0.05], [0.12, 0.06], [-0.12, -0.10]),
  jump:   P(0.14, -0.1, [-0.5, 0.7], [-0.9, 0.2], [1.35, -0.15], [0.25, -1.45]),
  fall:   P(0.05, 0.05, [1.5, 2.2], [-1.5, -0.9], [0.55, -0.05], [-0.2, -0.85]),
  dash:   P(0.72, -0.5, [-1.1, -0.6], [-1.4, -1.0], [1.1, 0.15], [-0.85, -1.35]),
  block:  P(-0.06, 0.18, [1.05, 2.85], [0.75, 2.6], [0.55, -0.15], [-0.42, -0.75]),
  jabW:   P(-0.05, 0.05, [-0.55, 1.9], [0.8, 2.1], [0.45, 0.0], [-0.4, -0.55]),
  jab:    P(0.34, -0.1, [1.58, 1.58], [-0.6, 1.7], [0.75, 0.1], [-0.62, -0.62]),
  cross:  P(0.46, -0.1, [-0.75, 1.5], [1.62, 1.62], [0.8, 0.15], [-0.72, -0.66]),
  hookW:  P(-0.24, 0.15, [-1.35, 0.1], [1.0, 2.2], [0.62, -0.2], [-0.55, -0.85]),
  hook:   P(0.62, -0.22, [1.75, 1.85], [-1.45, -0.75], [1.0, 0.0], [-0.95, -0.95]),
  kickW:  P(-0.08, 0.0, [0.7, 2.1], [-0.4, 1.2], [1.35, -0.55], [-0.12, -0.18]),
  kick:   P(-0.55, 0.38, [-0.85, 0.4], [1.15, 2.15], [1.95, 1.92], [-0.08, -0.12]),
  upperW: P(0.42, -0.1, [-0.4, 0.5], [0.9, 2.0], [1.0, -0.5], [-0.35, -1.15]),
  upper:  P(-0.2, -0.28, [2.75, 3.1], [-0.75, 0.25], [0.6, -0.35], [-0.22, -0.32]),
  dive:   P(0.35, 0.0, [-1.2, -0.3], [-1.6, -0.8], [0.95, 0.9], [0.3, -1.5]),
  castW:  P(-0.18, 0.1, [-0.9, 0.9], [-0.7, 1.1], [0.75, -0.2], [-0.62, -0.78]),
  cast:   P(0.22, -0.05, [1.52, 1.66], [1.34, 1.80], [0.82, 0.0], [-0.78, -0.76]),
  raise:  P(-0.12, -0.32, [2.45, 2.85], [-2.5, -2.9], [0.4, 0.1], [-0.4, -0.3]),
  charge: P(0.02, 0.1, [0.85, 0.35], [-0.85, -0.3], [0.78, -0.05], [-0.78, -0.2]),
  hurt:   P(-0.48, -0.35, [-0.8, 0.0], [-1.45, -0.7], [0.55, 0.25], [-0.2, -0.62]),
  air:    P(-0.95, -0.35, [-2.2, -2.4], [-1.4, -1.9], [1.2, 0.5], [0.6, 0.2]),
  down:   P(-1.52, 0.1, [-1.75, -1.55], [-1.25, -1.5], [1.55, 1.52], [1.35, 1.7]),
  kneel:  P(0.42, 0.28, [0.5, 0.25], [0.0, 0.15], [1.55, 0.0], [-0.05, -1.62]),
};
const clonePose = p => ({ lean: p.lean, head: p.head, aF: [p.aF[0], p.aF[1]], aB: [p.aB[0], p.aB[1]], lF: [p.lF[0], p.lF[1]], lB: [p.lB[0], p.lB[1]] });
function mixPose(out, a, b, t) {
  out.lean = lerp(a.lean, b.lean, t); out.head = lerp(a.head, b.head, t);
  for (const j of ['aF', 'aB', 'lF', 'lB']) for (let i = 0; i < 2; i++) out[j][i] = lerp(a[j][i], b[j][i], t);
  return out;
}
const blendPose = (cur, tgt, k) => mixPose(cur, cur, tgt, k);

const THIGH = 47, SHIN = 47, TORSO = 52, UARM = 30, FARM = 29;
const INK = '#150b1c';
let ghostColor = null;                      /* when set, everything is painted flat (afterimage / hit flash) */
const C = col => ghostColor || col;
const dirDown = (p, a, len) => [p[0] + Math.sin(a) * len, p[1] + Math.cos(a) * len];

/* tapered anime limb with outline and one cel shadow */
function taper(c, a, b, wa, wb, fill, shade) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  c.beginPath();
  c.arc(a[0], a[1], wa / 2, ang + Math.PI / 2, ang - Math.PI / 2);
  c.arc(b[0], b[1], wb / 2, ang - Math.PI / 2, ang + Math.PI / 2);
  c.closePath();
  c.lineWidth = 3.2; c.strokeStyle = C(INK); c.stroke();
  c.fillStyle = C(fill); c.fill();
  if (shade && !ghostColor) {
    let px = -Math.sin(ang), py = Math.cos(ang);
    if (px > 0.01 || (Math.abs(px) <= 0.01 && py < 0)) { px = -px; py = -py; }
    c.beginPath();
    c.moveTo(a[0] + px * wa * 0.48, a[1] + py * wa * 0.48);
    c.lineTo(b[0] + px * wb * 0.48, b[1] + py * wb * 0.48);
    c.lineTo(b[0] + px * wb * 0.06, b[1] + py * wb * 0.06);
    c.lineTo(a[0] + px * wa * 0.06, a[1] + py * wa * 0.06);
    c.fillStyle = shade; c.fill();
  }
}

function leg(c, hip, a, L, back, w) {
  const knee = dirDown(hip, a[0], THIGH), ankle = dirDown(knee, a[1], SHIN);
  const col = back ? L.pantsShade : L.pants, sh = back ? null : L.pantsShade;
  taper(c, hip, knee, 20 * w, 13 * w, col, sh);
  taper(c, knee, ankle, 13.5 * w, 9 * w, col, sh);
  /* boot */
  const mid = [lerp(knee[0], ankle[0], 0.38), lerp(knee[1], ankle[1], 0.38)];
  taper(c, mid, ankle, 15 * w, 11 * w, back ? L.dark : L.boot, back ? null : L.dark);
  const flat = Math.abs(a[1]) < 1.2;
  const toe = flat ? [ankle[0] + 15, ankle[1] + 2] : dirDown(ankle, a[1] + 0.9, 15);
  taper(c, ankle, toe, 11 * w, 7 * w, back ? L.dark : L.boot);
  if (!back) taper(c, [mid[0] - 6, mid[1]], [mid[0] + 6, mid[1] - 1], 4, 4, L.trim);
  return ankle;
}

function arm(c, sh, a, L, back, w) {
  const elbow = dirDown(sh, a[0], UARM), hand = dirDown(elbow, a[1], FARM);
  const sleeve = back ? L.topShade : L.top;
  taper(c, sh, elbow, 13.5 * w, 10 * w, L.bare ? (back ? L.skinShade : L.skin) : sleeve, back ? null : (L.bare ? L.skinShade : L.topShade));
  taper(c, elbow, hand, 10 * w, 7.5 * w, back ? L.skinShade : L.skin, back ? null : L.skinShade);
  const mid = [lerp(elbow[0], hand[0], 0.34), lerp(elbow[1], hand[1], 0.34)];
  taper(c, mid, [lerp(elbow[0], hand[0], 0.9), lerp(elbow[1], hand[1], 0.9)], 12.5 * w, 10 * w, back ? L.dark : L.boot, back ? null : L.dark);
  const fist = dirDown(hand, a[1], 4);
  if (L.kind === 'devil') {
    taper(c, hand, fist, 12 * w, 11 * w, back ? L.skinShade : L.skin);
    for (let i = -1; i <= 1; i++) {
      const tip = dirDown(fist, a[1] + i * 0.4, 17), n = a[1] + Math.PI / 2;
      poly(c, [dirDown(fist, n, 3 + i * 4), tip, dirDown(fist, n, -3 + i * 4)], C('#f4e2cf'), C(INK), 1.5);
    }
  } else taper(c, hand, fist, 10.5 * w, 10 * w, back ? L.skinShade : L.skin);
  return fist;
}

/* flowing cloth (cape / scarf / coat tail) */
function ribbon(c, x, y, len, width, color, shade, time, drag, phase, droop) {
  const top = [], bot = [];
  for (let i = 0; i <= 7; i++) {
    const t = i / 7;
    const px = x - t * len * (0.35 + drag * 0.65);
    const py = y + t * len * droop * (1 - drag * 0.75) + Math.sin(time * (7 + drag * 7) - t * 5 + phase) * (3 + t * 11);
    const w = width * (0.45 + t * 0.55);
    top.push([px + w * 0.25 * (1 - drag), py - w * 0.5]);
    bot.unshift([px - w * 0.25 * (1 - drag), py + w * 0.5]);
  }
  poly(c, top.concat(bot), C(color), C(INK), 3);
  if (!ghostColor) poly(c, bot.concat(top.slice().reverse().map((p, i) => [p[0], (p[1] + bot[bot.length - 1 - i][1]) / 2 + 2])), shade);
}

const HAIR = {
  spiky: [[-13, 8], [-27, 3], [-19, -4], [-32, -15], [-17, -15], [-23, -31], [-7, -22], [-3, -37], [6, -23], [18, -32], [16, -18], [24, -15], [15, -11], [16, -3], [10, -11], [7, -4], [3, -12], [-4, -5], [-6, 5]],
  swept: [[-12, 9], [-36, 12], [-23, 2], [-44, -4], [-24, -9], [-39, -22], [-16, -19], [-20, -31], [0, -22], [14, -25], [21, -10], [13, -11], [12, -1], [6, -10], [0, -3], [-3, -11], [-8, 4]],
  short: [[-14, 4], [-18, -8], [-13, -20], [-1, -25], [12, -21], [17, -10], [13, -9], [10, -15], [-1, -15], [-7, -9], [-8, 2]],
  long:  [[-13, 10], [-18, -6], [-14, -20], [-1, -25], [13, -20], [19, -7], [20, 6], [14, -2], [13, -11], [8, 0], [5, -13], [-3, -3], [-6, 12]],
  hero:  [[-14, 8], [-24, -2], [-19, -12], [-27, -26], [-11, -22], [-9, -35], [3, -24], [14, -33], [15, -19], [23, -9], [15, -11], [18, 7], [11, -4], [8, -13], [3, -2], [-1, -13], [-6, 6]],
};

function head(c, x, y, tilt, L, time, expr, drag) {
  c.save();
  c.translate(x, y); c.rotate(tilt);
  const sway = (i) => Math.sin(time * 5 + i * 1.7) * 1.6;
  const hair = L.hair;
  /* back hair */
  if (L.hairStyle === 'long' || L.hairStyle === 'hero' || L.demonLord) {
    const len = L.demonLord ? 84 : L.hairStyle === 'hero' ? 72 : 66, w = Math.sin(time * 3.4) * 6;
    c.beginPath();
    c.moveTo(-6, -20);
    c.bezierCurveTo(-30 - drag * 26, -8, -26 - drag * 50 + w, len * 0.45, -42 - drag * 70 + w, len * (1 - drag * 0.6));
    c.lineTo(-27 - drag * 40 + w, len * (0.72 - drag * 0.4));
    c.lineTo(-25 - drag * 36, len * (0.98 - drag * 0.55));
    c.bezierCurveTo(-12 - drag * 20, len * 0.55, -4, 18, 4, 2);
    c.closePath();
    c.lineWidth = 3; c.strokeStyle = C(INK); c.stroke(); c.fillStyle = C(L.hairShade); c.fill();
  }
  /* face */
  c.beginPath();
  c.moveTo(-3, -18);
  c.bezierCurveTo(10, -20, 16, -10, 15, -2);
  c.lineTo(17, 4); c.lineTo(14, 6);
  c.bezierCurveTo(14, 12, 11, 17, 7, 18);
  c.bezierCurveTo(0, 18, -6, 12, -9, 8);
  c.bezierCurveTo(-17, 4, -16, -17, -3, -18);
  c.closePath();
  c.lineWidth = 3; c.strokeStyle = C(INK); c.stroke(); c.fillStyle = C(L.skin); c.fill();
  if (!ghostColor) {
    c.fillStyle = L.skinShade;
    c.beginPath(); c.moveTo(-9, 8); c.quadraticCurveTo(0, 17, 7, 18); c.quadraticCurveTo(-1, 10, -2, -4); c.quadraticCurveTo(-10, -2, -9, 8); c.fill();
    /* ear */
    c.beginPath(); c.ellipse(-5, 2, 3.2, 4.8, -0.2, 0, TAU); c.fillStyle = L.skin; c.fill(); c.lineWidth = 1.4; c.strokeStyle = L.skinShade; c.stroke();
    const angry = expr === 'attack' || expr === 'angry' || L.kind === 'devil';
    if (expr === 'hurt') {
      c.strokeStyle = INK; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(4, -3); c.lineTo(10, 0); c.lineTo(4, 2); c.stroke();
    } else if (expr === 'closed') {
      c.strokeStyle = INK; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(3, -1); c.quadraticCurveTo(8, 3, 13, -1); c.stroke();
    } else if (L.kind === 'devil') {
      poly(c, [[1, -5], [14, -2], [12, 2], [4, 1]], '#ffe83a', INK, 1.6);
      c.fillStyle = '#7a0010'; c.fillRect(8.2, -3, 1.8, 4);
      glow(c, 8, -1, 13, '#ffcc00', 0.8);
    } else {
      poly(c, [[2, -4.5], [13, -4], [12, 2.5], [7, 4], [3, 2]], '#ffffff');
      c.fillStyle = L.eye;
      c.beginPath(); c.ellipse(8.6, -0.4, 3.4, 4.3, 0, 0, TAU); c.fill();
      c.fillStyle = INK;
      c.beginPath(); c.ellipse(9, -0.4, 1.5, 2.4, 0, 0, TAU); c.fill();
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(7.4, -2.4, 1.4, 0, TAU); c.fill();
      c.fillRect(9.5, 1.5, 1.2, 1.2);
      c.strokeStyle = INK; c.lineWidth = L.female ? 3 : 2.4; c.lineCap = 'round';
      c.beginPath(); c.moveTo(1.5, -4); c.quadraticCurveTo(7, -7, 14, -4.5); c.stroke();
      if (L.female) { c.lineWidth = 1.4; c.beginPath(); c.moveTo(2, -4); c.lineTo(-1, -6); c.stroke(); }
      if (L.glowEyes) glow(c, 9, 0, 12, L.eye, 0.85);
    }
    c.strokeStyle = L.demonLord ? '#f2eef8' : INK; c.lineWidth = L.female ? 1.5 : 2.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(2, angry ? -11 : -9.5); c.lineTo(14, angry ? -6.5 : -9); c.stroke();
    c.strokeStyle = L.skinShade; c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(14, 3); c.lineTo(15.6, 5); c.stroke();
    if (expr === 'attack' || expr === 'hurt') {
      poly(c, [[7, 8], [13.5, 7.5], [11, 14], [8, 13]], '#5a0f1c', INK, 1.5);
      if (L.kind === 'devil') { poly(c, [[8, 8], [9.5, 12], [11, 8]], '#ffffff'); }
      else c.fillStyle = '#ffffff', c.fillRect(8, 8.2, 4.5, 1.6);
    } else {
      c.strokeStyle = '#6a2c30'; c.lineWidth = 1.7;
      c.beginPath(); c.moveTo(7.5, 10); c.quadraticCurveTo(10, L.kind === 'devil' ? 13 : 10.5, 13, 9); c.stroke();
      if (L.kind === 'devil') poly(c, [[9, 11], [10.5, 14], [12, 10.5]], '#ffffff');
    }
    if (L.beard) poly(c, [[-8, 8], [3, 12], [14, 9], [12, 19], [5, 24], [-3, 18]], L.hair, INK, 2);
    if (L.mark) { c.fillStyle = L.mark; poly(c, [[7, -15], [9.5, -11], [7, -7.5], [4.5, -11]], L.mark); glow(c, 7, -11, 9, L.mark, 0.9); }
  }
  /* front hair */
  if (HAIR[L.hairStyle]) {
    const pts = HAIR[L.hairStyle].map((q, i) => (Math.abs(q[0]) + Math.abs(q[1]) > 28 ? [q[0] + sway(i) - drag * (q[0] < 0 ? 12 : 5), q[1] + sway(i + 3) * 0.6] : q));
    poly(c, pts, C(hair), C(INK), 3);
    if (!ghostColor) {
      c.strokeStyle = L.hairLight; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.arc(-1, -8, 13, -2.45, -1.5); c.stroke();
      c.beginPath(); c.arc(-1, -8, 13, -1.2, -0.95); c.stroke();
    }
  }
  if (L.horns) {
    const s = L.horns;
    for (const d of [-1, 1]) {
      c.beginPath();
      c.moveTo(d * 5 + 1, -15);
      c.bezierCurveTo(d * 24 * s, -17 * s, d * 26 * s, -34 * s, d * 15 * s, -48 * s);
      c.bezierCurveTo(d * 17 * s, -32 * s, d * 10 * s, -26 * s, d * 1, -19);
      c.closePath();
      c.lineWidth = 3; c.strokeStyle = C(INK); c.stroke(); c.fillStyle = C(L.horn); c.fill();
      if (!ghostColor && L.demonLord) glow(c, d * 15 * s, -46 * s, 12, '#ff3a20', 0.9);
    }
  }
  if (L.halo && !ghostColor) {
    c.strokeStyle = '#fff3b8'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(-2, -40, 20, 6, -0.12, 0, TAU); c.stroke();
    glow(c, -2, -40, 30, '#ffd95a', 0.7);
  }
  c.restore();
}

function drawAura(c, x, y, s, color, time, power) {
  if (power <= 0) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let layer = 0; layer < 2; layer++) {
    const rx = (48 - layer * 13) * s * (0.85 + power * 0.2), ry = (112 - layer * 24) * s * (0.85 + power * 0.22);
    const cy = y - 82 * s;
    c.beginPath();
    for (let i = 0; i <= 30; i++) {
      const a = i / 30 * TAU - Math.PI / 2, up = Math.max(0, -Math.sin(a));
      const flick = (i % 2 ? 1 : 0.2) * (0.6 + 0.4 * Math.sin(i * 7.3 + time * (17 + layer * 5)));
      const r = 1 + flick * (0.18 + up * 0.55);
      const px = x + Math.cos(a) * rx * r, py = cy + Math.sin(a) * ry * r;
      i ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.fillStyle = layer ? '#ffffff' : color;
    c.globalAlpha = (layer ? 0.1 : 0.26) * Math.min(1.4, power);
    c.fill();
  }
  c.restore();
  glow(c, x, y - 82 * s, 130 * s * power, color, 0.28 * power);
}

/* opts: aura, vx, grounded, expr, ghost, noShadow, ground, alpha */
function drawCharacter(c, x, y, facing, scale, L, pose, time, opts = {}) {
  const ground = opts.ground ?? GROUND;
  const w = L.build || 1;
  c.save();
  if (!opts.noShadow && !opts.ghost) {
    const k = clamp(1 - (ground - y) / 300, 0.35, 1);
    c.fillStyle = '#0a041066';
    c.beginPath(); c.ellipse(x, ground + 3, 46 * scale * w * k, 8 * scale * k, 0, 0, TAU); c.fill();
  }
  if (opts.aura && !opts.ghost) drawAura(c, x, y, scale, L.aura, time, opts.aura);
  c.translate(x, y);
  c.scale(facing * scale, scale);
  ghostColor = opts.ghost || null;

  const drop = Math.max(Math.cos(pose.lF[0]) * THIGH + Math.cos(pose.lF[1]) * SHIN, Math.cos(pose.lB[0]) * THIGH + Math.cos(pose.lB[1]) * SHIN);
  const hipH = (opts.grounded === false ? 86 : Math.max(drop, 6)) + 7;
  const hip = [0, -hipH];
  const sh = [Math.sin(pose.lean) * TORSO, hip[1] - Math.cos(pose.lean) * TORSO];
  const nx = Math.cos(pose.lean), ny = Math.sin(pose.lean);       /* across the torso */
  const ux = Math.sin(pose.lean), uy = -Math.cos(pose.lean);      /* up the torso */
  const at = (u, n) => [hip[0] + ux * u + nx * n, hip[1] + uy * u + ny * n];
  const drag = clamp(Math.abs(opts.vx || 0) / 650, 0, 1);
  const breath = Math.sin(time * 3.2) * 1.1;

  if (L.wings) {
    const flap = Math.sin(time * 3) * 0.16;
    for (const [rot, col, sc] of [[-0.5 + flap, L.dark, 1], [0.15 - flap, L.wing, 0.9]]) {
      c.save(); c.translate(sh[0] - 6, sh[1] + 12); c.rotate(rot); c.scale(sc, sc);
      poly(c, [[0, 0], [-46, -58], [-96, -82], [-150, -60], [-122, -44], [-138, -8], [-106, -20], [-102, 28], [-74, -2], [-54, 40], [-34, 4], [-4, 20]], C(col), C(INK), 3.5);
      if (!ghostColor) {
        c.strokeStyle = L.trim; c.lineWidth = 2.5;
        for (const e of [[-138, -8], [-102, 28], [-54, 40]]) { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-56, -60, e[0], e[1]); c.stroke(); }
      }
      c.restore();
    }
  }
  if (L.cape) ribbon(c, sh[0] - 6, sh[1] + 10, 92, 38, L.cape, L.capeShade, time, drag, 0, 0.95);
  if (L.scarf) { ribbon(c, sh[0] - 6, sh[1] - 4, 80, 13, L.scarf, L.capeShade, time * 1.15, Math.max(0.55, drag), 1.4, 0.3); }
  if (L.tail) {
    const t = Math.sin(time * 3.6) * 14;
    c.lineCap = 'round';
    for (const [lw, col] of [[11, INK], [7, L.skinShade]]) {
      c.lineWidth = lw; c.strokeStyle = C(col);
      c.beginPath(); c.moveTo(hip[0] - 4, hip[1] + 4); c.bezierCurveTo(-48, hip[1] + 34, -58, hip[1] - 28 + t, -84, hip[1] - 10 + t); c.stroke();
    }
    poly(c, [[-80, hip[1] - 20 + t], [-102, hip[1] - 13 + t], [-82, hip[1] + t]], C(L.trim), C(INK), 2.5);
  }

  const shB = at(TORSO - 9, -9 * w), shF = at(TORSO - 11, 8 * w);
  leg(c, [hip[0] - 6, hip[1]], pose.lB, L, true, w);
  const handB = arm(c, shB, pose.aB, L, true, w);

  /* torso */
  const cw = (L.female ? 17 : 22) * w, ww = (L.female ? 8.5 : 12) * w, hw = (L.female ? 14 : 13) * w;
  const body = [at(TORSO + 1, -cw * 0.72), at(TORSO + 3, cw * 0.5), at(TORSO - 14 + breath * 0.4, cw * (L.female ? 0.98 : 0.92)), at(TORSO - 26, cw * 0.62), at(20, ww), at(0, hw), at(-6, 0), at(0, -hw), at(20, -ww), at(TORSO - 16, -cw * 0.86)];
  poly(c, body, C(L.top), C(INK), 3.4);
  if (!ghostColor) {
    poly(c, [at(TORSO + 1, -cw * 0.72), at(TORSO - 16, -cw * 0.86), at(20, -ww), at(0, -hw), at(-6, 0), at(18, -ww * 0.2), at(TORSO - 18, -cw * 0.3)], L.topShade);
    /* open collar + trim */
    poly(c, [at(TORSO + 2, -1), at(TORSO + 2, cw * 0.48), at(TORSO - 17, cw * 0.38)], L.inner || L.skin, INK, 1.8);
    c.strokeStyle = L.trim; c.lineWidth = 3.2; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(...at(TORSO + 2, -3)); c.lineTo(...at(TORSO - 18, cw * 0.37)); c.lineTo(...at(14, ww * 0.5)); c.stroke();
    if (L.armor) {
      poly(c, [at(TORSO - 14, cw * 0.1), at(TORSO - 10, cw * 0.85), at(TORSO - 27, cw * 0.66), at(TORSO - 32, cw * 0.2)], L.metal, INK, 2.4);
      poly(c, [at(TORSO - 14, cw * 0.1), at(TORSO - 32, cw * 0.2), at(TORSO - 27, cw * 0.4)], L.metalShade);
    }
    if (L.core) { const q = at(TORSO - 20, cw * 0.4); glow(c, q[0], q[1], 17, L.aura, 0.85 + Math.sin(time * 5) * 0.15); poly(c, [[q[0], q[1] - 7], [q[0] + 5, q[1]], [q[0], q[1] + 7], [q[0] - 5, q[1]]], '#ffffff', L.trim, 2); }
    if (L.cracks) {
      c.strokeStyle = '#ff4a1e'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(...at(TORSO - 6, -4)); c.lineTo(...at(TORSO - 22, 6)); c.lineTo(...at(TORSO - 25, -5)); c.lineTo(...at(12, 3)); c.stroke();
      const q = at(TORSO - 21, 5); glow(c, q[0], q[1], 26, '#ff2a10', 0.7 + Math.sin(time * 6) * 0.3);
    }
  }
  taper(c, at(5, -hw), at(5, hw), 9, 9, L.dark);
  if (!ghostColor) { const q = at(5, hw * 0.55); poly(c, [[q[0], q[1] - 6], [q[0] + 6, q[1]], [q[0], q[1] + 6], [q[0] - 6, q[1]]], L.trim, INK, 1.8); }

  leg(c, [hip[0] + 6, hip[1]], pose.lF, L, false, w);
  if (L.coat) {
    ribbon(c, hip[0] - 5, hip[1] + 5, 54, 20, L.coat, L.capeShade, time, drag, 2.1, 1.0);
    const fl = Math.sin(time * 4) * 3;
    poly(c, [at(4, 0), at(4, hw), [hip[0] + 19 * w + fl, hip[1] + 36], [hip[0] + 5, hip[1] + 28]], C(L.coat), C(INK), 2.6);
  }

  /* neck + head */
  taper(c, at(TORSO - 3, 1), at(TORSO + 11, 3), 11 * w, 9 * w, L.skinShade);
  const hc = [sh[0] + Math.sin(pose.lean + pose.head) * 25 + 3, sh[1] - Math.cos(pose.lean + pose.head) * 25];
  head(c, hc[0], hc[1], pose.lean * 0.45 + pose.head * 0.6, L, time, opts.expr, drag);
  if (L.collar) poly(c, [at(TORSO + 15, -13), at(TORSO - 4, -3), at(TORSO - 2, -18)], C(L.collar), C(INK), 2.6);

  const handF = arm(c, shF, pose.aF, L, false, w);
  if (L.pauldron) {
    const q = at(TORSO - 5, 6 * w), s = L.demonLord ? 1.45 : 1;
    poly(c, [[q[0] - 15 * s, q[1] + 5], [q[0] - 8 * s, q[1] - 11 * s], [q[0] + 9 * s, q[1] - 10 * s], [q[0] + 16 * s, q[1] + 6], [q[0], q[1] + 11]], C(L.metal), C(INK), 3);
    if (!ghostColor) { poly(c, [[q[0] - 15 * s, q[1] + 5], [q[0], q[1] + 11], [q[0] + 16 * s, q[1] + 6], [q[0], q[1] + 3]], L.metalShade); }
    if (L.demonLord) for (const d of [-9, 4]) poly(c, [[q[0] + d - 4, q[1] - 12], [q[0] + d - 5, q[1] - 31], [q[0] + d + 5, q[1] - 13]], C('#e8d8c8'), C(INK), 2);
  }
  if (L.sword) {
    const a = pose.aF[1] + 1.35, tip = dirDown(handF, a, 74), n = a + Math.PI / 2;
    poly(c, [dirDown(handF, n, 4.5), dirDown(dirDown(handF, a, 60), n, 3.5), tip, dirDown(dirDown(handF, a, 60), n, -3.5), dirDown(handF, n, -4.5)], C('#e9f4ff'), C(INK), 2.4);
    taper(c, dirDown(handF, n, 11), dirDown(handF, n, -11), 6, 6, L.trim);
    if (!ghostColor) glow(c, (handF[0] + tip[0]) / 2, (handF[1] + tip[1]) / 2, 40, L.aura, 0.45);
  }
  if (opts.aura > 0.9 && !ghostColor) { glow(c, handF[0], handF[1], 22, L.aura, 0.9); glow(c, handB[0], handB[1], 18, L.aura, 0.7); }
  ghostColor = null;
  c.restore();
}

/* ---------- cast of characters ---------- */
const base = {
  skin: '#ffd9b8', skinShade: '#e3a183', pants: '#2c2a44', pantsShade: '#1b1930', dark: '#1d1426', boot: '#4a3340',
  metal: '#dfe4f2', metalShade: '#9aa3c0', kind: 'hero', build: 1, core: true, pauldron: true, armor: true,
};
const LOOKS = {
  aatish: { ...base, hair: '#e8401e', hairShade: '#9c1f14', hairLight: '#ffae6a', hairStyle: 'spiky', eye: '#ff8a1e', top: '#b8201c', topShade: '#7a1014', trim: '#ffc23a', aura: '#ff6a1a', scarf: '#ffb52e', capeShade: '#b0501a', boot: '#6a2018', metal: '#ffcf5a', metalShade: '#c07f20', inner: '#2a1418' },
  darya:  { ...base, female: true, hair: '#1f7fd8', hairShade: '#0f4a92', hairLight: '#9fe4ff', hairStyle: 'long', eye: '#18c8e8', top: '#e8f8ff', topShade: '#9fc8e8', trim: '#12a8d8', aura: '#22c4ff', coat: '#1274b8', capeShade: '#0a4a80', pants: '#124a72', pantsShade: '#0b304e', boot: '#1a6a9a', mark: '#4ff0ff', build: 0.9 },
  hawa:   { ...base, hair: '#3fe0a8', hairShade: '#14906c', hairLight: '#e0fff2', hairStyle: 'swept', eye: '#1fd08a', top: '#2f8a6c', topShade: '#1c5a48', trim: '#e6fff0', aura: '#3affa8', scarf: '#f2fff8', capeShade: '#8ac8ac', pants: '#e8e2d0', pantsShade: '#b4aa90', boot: '#2c5c4c', armor: false, pauldron: false, bare: true, build: 0.94 },
  sang:   { ...base, skin: '#d89a72', skinShade: '#a86a4c', hair: '#3a2418', hairShade: '#20120c', hairLight: '#8a6040', hairStyle: 'short', beard: true, eye: '#d89a20', top: '#7a5428', topShade: '#503416', trim: '#ffcc4a', aura: '#ffb81e', pants: '#4a3a2a', pantsShade: '#30241a', metal: '#b89a68', metalShade: '#7a603c', build: 1.34, bare: true },
  barf:   { ...base, female: true, skin: '#ffe6d6', skinShade: '#dcae9e', hair: '#eef0ff', hairShade: '#a9aedc', hairLight: '#ffffff', hairStyle: 'long', eye: '#8a6aff', top: '#4a3ca8', topShade: '#2c2272', trim: '#d8ccff', aura: '#a890ff', cape: '#c8c4f4', capeShade: '#8a86c8', coat: '#5a4cbc', pants: '#241e52', pantsShade: '#161236', boot: '#d8d8f4', sword: true, mark: '#c8a8ff', build: 0.9 },
  noor:   { ...base, hair: '#fff2b0', hairShade: '#e0b84a', hairLight: '#ffffff', hairStyle: 'hero', eye: '#2ad0ff', glowEyes: true, top: '#f6f4ff', topShade: '#bcc0e8', trim: '#ffc93a', aura: '#6fd8ff', cape: '#2a55d0', capeShade: '#1a3488', coat: '#f0eeff', pants: '#27408a', pantsShade: '#182858', boot: '#e8e6fa', metal: '#ffd95a', metalShade: '#c8901e', halo: true, mark: '#6fe8ff', build: 1.06 },
  zalmat: { ...base, kind: 'devil', demonLord: true, skin: '#a8486a', skinShade: '#6e2446', hair: '#e8e4f4', hairShade: '#9a8cb4', hairLight: '#ffffff', hairStyle: 'swept', eye: '#ffe83a', top: '#241026', topShade: '#12061a', trim: '#e0213a', aura: '#ff1438', horns: 1.15, horn: '#2a1020', wings: true, wing: '#5a0c26', tail: true, cape: '#6a0a1e', capeShade: '#3c0412', coat: '#1c0a1e', collar: '#8a0e26', pants: '#1a0c20', pantsShade: '#0e0612', dark: '#0e0612', boot: '#38122a', metal: '#33182f', metalShade: '#1c0b1b', cracks: true, core: false, inner: '#4a0a18', build: 1.2 },
  imp:    { ...base, kind: 'devil', skin: '#e8694a', skinShade: '#a83a2c', hairStyle: 'none', top: '#5a2620', topShade: '#3a1612', trim: '#f0b060', aura: '#ff7a3a', horns: 0.55, horn: '#f0dcc0', tail: true, armor: false, pauldron: false, core: false, bare: true, build: 0.82 },
  brute:  { ...base, kind: 'devil', skin: '#8a62b4', skinShade: '#573a7c', hairStyle: 'none', top: '#2e1c48', topShade: '#1c1030', trim: '#d0a8ff', aura: '#a84aff', horns: 0.85, horn: '#d8cce8', core: false, bare: true, metal: '#6a5a88', metalShade: '#44385c', build: 1.45 },
  warlock:{ ...base, kind: 'devil', skin: '#7ad09a', skinShade: '#3e8a68', hair: '#123a2a', hairShade: '#0a241a', hairLight: '#4a9a70', hairStyle: 'long', top: '#10352c', topShade: '#08201a', trim: '#9aff5a', aura: '#5aff3a', horns: 0.8, horn: '#1a4a30', coat: '#123c30', cape: '#0a2a22', capeShade: '#05160f', armor: false, pauldron: false, build: 0.95 },
};
const soldierLook = key => ({ ...LOOKS[key], hair: '#3a2a30', hairShade: '#20161c', hairLight: '#7a6268', hairStyle: 'short', female: false, beard: false, eye: '#5a3a2a', top: LOOKS[key].topShade, topShade: '#241a26', cape: null, scarf: null, coat: null, mark: null, sword: false, core: false, pauldron: false, bare: false, metal: '#9aa0b4', metalShade: '#646a80', build: 0.95 });

function drawBaby(c, x, y, s, time) {
  glow(c, x, y, 200 * s, '#5ac8ff', 0.55);
  glow(c, x, y, 95 * s, '#fff3b0', 0.9);
  star(c, x, y, 170 * s, '#9fdcff', time * 0.5, 0.05);
  c.save();
  c.translate(x, y + Math.sin(time * 2.4) * 4);
  c.scale(s, s);
  /* swaddle */
  c.beginPath(); c.moveTo(-20, -6); c.bezierCurveTo(-30, 20, -12, 40, 2, 40); c.bezierCurveTo(22, 36, 30, 14, 20, -6); c.quadraticCurveTo(0, 6, -20, -6); c.closePath();
  c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#fbf8ff'; c.fill();
  poly(c, [[-22, 2], [-8, 34], [2, 40], [-4, 14]], '#c8ccee');
  c.strokeStyle = '#ffc93a'; c.lineWidth = 4; c.beginPath(); c.moveTo(-18, 2); c.quadraticCurveTo(4, 20, 22, 4); c.stroke();
  /* head */
  c.beginPath(); c.arc(0, -22, 19, 0, TAU); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ffdcc0'; c.fill();
  poly(c, [[-18, -30], [-8, -46], [-2, -36], [8, -50], [8, -37], [18, -36], [10, -33], [2, -36], [-6, -32]], '#fff2b0', INK, 2);
  c.strokeStyle = INK; c.lineWidth = 2.4; c.lineCap = 'round';
  for (const d of [-8, 8]) { c.beginPath(); c.moveTo(d - 5, -21); c.quadraticCurveTo(d, -16, d + 5, -21); c.stroke(); }
  c.lineWidth = 1.8; c.beginPath(); c.arc(0, -13, 3.4, 0.2, Math.PI - 0.2); c.stroke();
  c.fillStyle = '#ff9a9a88'; for (const d of [-12, 12]) { c.beginPath(); c.ellipse(d, -15, 4, 2.4, 0, 0, TAU); c.fill(); }
  for (const d of [-1, 1]) { c.beginPath(); c.arc(d * 21, 4 + Math.sin(time * 5 + d) * 3, 7, 0, TAU); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); c.fillStyle = '#ffdcc0'; c.fill(); }
  c.restore();
  if (Math.random() < 0.3) { const a = rand(0, TAU), r = rand(70, 170) * s; FX.bolt(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, '#8fd8ff', 0.12, 2); }
}
