'use strict';
/* Anime painted backgrounds. Each area is painted once, then animated lightly. */
const AREAS = {
  aatish: { name: 'AATISH NAGAR', hero: 'Arman', title: 'Aag ka Sher', color: '#ff7a2a', sky: ['#1c0b3a', '#8a2a56', '#ff8a3c', '#ffd88a'], far: '#7a3058', mid: '#4a1838', ground: ['#6a2a24', '#240c10'], edge: '#ffb050', mote: '#ffa53a', vy: -55, sun: [920, 330, '#ffe0a0'], cloud: ['#ff9a6a', '#b84a6a'] },
  darya:  { name: 'DARYA GAON', hero: 'Meher', title: 'Lehron ki Malika', color: '#2ac4ff', sky: ['#0a2468', '#1f74c8', '#78cfee', '#e6fbff'], far: '#4a94c8', mid: '#1f5c96', ground: ['#2a6a78', '#0a2434'], edge: '#aef4ff', mote: '#bff4ff', vy: -22, sun: [1000, 170, '#ffffff'], cloud: ['#ffffff', '#9fd0ee'] },
  hawa:   { name: 'HAWA KOT', hero: 'Zayan', title: 'Toofan ka Beta', color: '#3affa8', sky: ['#2456b8', '#4fa8e8', '#a8e8e0', '#fff6d8'], far: '#7ab8c0', mid: '#3a807c', ground: ['#4a9a62', '#133a30'], edge: '#d8ffcc', mote: '#f4fff0', vy: 6, sun: [260, 150, '#fff8d0'], cloud: ['#ffffff', '#b0dce8'] },
  sang:   { name: 'SANG GARH', hero: 'Bahadur', title: 'Chattan', color: '#ffb81e', sky: ['#2a1e50', '#8a4a70', '#e89a5a', '#ffe0a0'], far: '#a0706a', mid: '#664238', ground: ['#8a6038', '#2c1c12'], edge: '#ffd890', mote: '#ffd890', vy: 12, sun: [340, 300, '#ffe8b0'], cloud: ['#ffc890', '#b06a70'] },
  barf:   { name: 'BARF WADI', hero: 'Sitara', title: 'Chandni ki Talwar', color: '#a890ff', sky: ['#08082c', '#1c1c68', '#4a4aa8', '#b0baf4'], far: '#7a84c4', mid: '#4a528e', ground: ['#e4ecff', '#6a74b4'], edge: '#ffffff', mote: '#ffffff', vy: 48, sun: [1010, 140, '#eef2ff'], cloud: ['#8a90d8', '#3a3e80'] },
  devil:  { name: 'KAALI SALTANAT', color: '#ff2a3a', sky: ['#050006', '#26041a', '#7a0a1e', '#e0401e'], far: '#44081c', mid: '#20030f', ground: ['#2c0a12', '#060103'], edge: '#ff3a1a', mote: '#ff4a1a', vy: -45, sun: [930, 190, '#ff2a1a'], cloud: ['#7a1028', '#24030e'] },
  center: { name: 'SARHAD', color: '#8a6aa8', sky: ['#04030c', '#141032', '#3a2450', '#80405c'], far: '#2a1c3c', mid: '#160e22', ground: ['#2c2034', '#08050c'], edge: '#b08ac8', mote: '#b0a0d8', vy: 8, sun: [640, 170, '#c8b0ff'], cloud: ['#4a3260', '#1a1028'] },
};
const AREA_KEYS = ['aatish', 'darya', 'hawa', 'sang', 'barf'];

const BW = 1600, BH = 760, PS = 1.2;       /* painted size and supersampling */
function canvasLayer(paint) {
  const cv = document.createElement('canvas');
  cv.width = BW * PS; cv.height = BH * PS;
  const g = cv.getContext('2d');
  g.scale(PS, PS);
  paint(g);
  return cv;
}
const vgrad = (g, y0, y1, stops) => { const gr = g.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s)); return gr; };

function paintCloud(g, x, y, s, light, dark, seed) {
  const puffs = [];
  for (let i = 0; i < 11; i++) puffs.push([x + (i - 5) * 24 * s + seeded(seed + i) * 18 * s, y - Math.sin(i / 10 * Math.PI) * 34 * s * (0.6 + seeded(seed + i + 9)), (18 + Math.sin(i / 10 * Math.PI) * 30) * s]);
  g.fillStyle = dark;
  for (const [px, py, r] of puffs) { g.beginPath(); g.arc(px, py + 8 * s, r, 0, TAU); g.fill(); }
  g.fillStyle = light;
  for (const [px, py, r] of puffs) { g.beginPath(); g.arc(px - 3 * s, py - 2 * s, r * 0.8, 0, TAU); g.fill(); }
}

function mountains(g, baseY, amp, step, color, seed, snow) {
  const pts = [[0, BH]];
  for (let i = 0; i <= BW / step + 1; i++) {
    const x = i * step, y = baseY - (0.25 + seeded(seed + i) * 0.75) * amp;
    pts.push([x - step * 0.5, baseY - seeded(seed + i + 77) * amp * 0.22], [x, y]);
  }
  pts.push([BW, BH]);
  poly(g, pts, color);
  g.save(); g.globalAlpha = 0.16;
  for (let i = 2; i < pts.length - 1; i += 2) {
    const [x, y] = pts[i];
    poly(g, [[x, y], [x + step * 0.42, baseY], [x + step * 0.06, baseY]], '#000000');
    if (snow) { g.globalAlpha = 0.85; poly(g, [[x, y], [x + step * 0.16, y + amp * 0.2], [x + step * 0.03, y + amp * 0.15], [x - step * 0.07, y + amp * 0.22], [x - step * 0.15, y + amp * 0.18]], '#f2f4ff'); g.globalAlpha = 0.16; }
  }
  g.restore();
}

function windows(g, x, y, w, h, color, cols, rows) {
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const wx = x + (i + 0.5) * w / cols - 3, wy = y + (j + 0.4) * h / rows;
    g.fillStyle = color;
    g.beginPath(); g.moveTo(wx, wy + 14); g.lineTo(wx, wy + 4); g.quadraticCurveTo(wx + 3, wy - 3, wx + 6, wy + 4); g.lineTo(wx + 6, wy + 14); g.fill();
    glow(g, wx + 3, wy + 6, 13, color, 0.55);
  }
}
/* a shaded tower with a chosen roof */
function tower(g, x, baseY, w, h, wall, shade, roof, type, light, win) {
  g.fillStyle = wall; g.fillRect(x - w / 2, baseY - h, w, h);
  g.fillStyle = shade; g.fillRect(x - w / 2, baseY - h, w * 0.36, h);
  g.fillStyle = light; g.fillRect(x + w / 2 - 3, baseY - h, 3, h);
  g.fillStyle = shade; g.fillRect(x - w / 2 - 4, baseY - h, w + 8, 8);
  const top = baseY - h;
  if (type === 'spike') {
    poly(g, [[x - w * 0.72, top + 2], [x - w * 0.16, top - w * 0.8], [x, top - w * 1.9], [x + w * 0.16, top - w * 0.8], [x + w * 0.72, top + 2]], roof);
    poly(g, [[x - w * 0.72, top + 2], [x, top - w * 1.9], [x - w * 0.12, top + 2]], shade);
  } else if (type === 'dome') {
    g.fillStyle = roof;
    g.beginPath(); g.moveTo(x - w * 0.62, top); g.bezierCurveTo(x - w * 0.95, top - w * 0.8, x - w * 0.15, top - w * 0.85, x, top - w * 1.45);
    g.bezierCurveTo(x + w * 0.15, top - w * 0.85, x + w * 0.95, top - w * 0.8, x + w * 0.62, top); g.fill();
    g.strokeStyle = light; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + w * 0.3, top - w * 0.15); g.quadraticCurveTo(x + w * 0.55, top - w * 0.6, x, top - w * 1.3); g.stroke();
    g.fillStyle = light; g.fillRect(x - 1.5, top - w * 1.8, 3, w * 0.4);
  } else if (type === 'pagoda') {
    for (let i = 0; i < 3; i++) {
      const y = top - i * w * 0.62, ww = w * (1.15 - i * 0.25);
      g.fillStyle = wall; g.fillRect(x - ww * 0.36, y - w * 0.5, ww * 0.72, w * 0.5);
      g.fillStyle = roof;
      g.beginPath(); g.moveTo(x - ww, y - w * 0.28); g.quadraticCurveTo(x - ww * 0.5, y - w * 0.42, x, y - w * 0.8); g.quadraticCurveTo(x + ww * 0.5, y - w * 0.42, x + ww, y - w * 0.28); g.quadraticCurveTo(x, y - w * 0.5, x - ww, y - w * 0.28); g.fill();
    }
  } else {
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? wall : roof; g.fillRect(x - w / 2 - 5 + i * (w + 10) / 4, top - 15, (w + 10) / 5, 16); }
  }
  if (win) windows(g, x - w / 2 + 4, top + 12, w - 8, h - 30, win, w > 50 ? 2 : 1, Math.max(1, Math.floor(h / 70)));
}

const CASTLE = {
  aatish(g) {
    poly(g, [[110, 560], [380, 190], [430, 215], [470, 188], [760, 560]], '#4c1834');
    poly(g, [[380, 190], [430, 215], [470, 188], [455, 260], [430, 238], [415, 300], [400, 245]], '#ff7a1a');
    glow(g, 425, 195, 130, '#ff6a10', 0.9);
    g.strokeStyle = '#ff8a20'; g.lineWidth = 7; g.beginPath(); g.moveTo(430, 230); g.bezierCurveTo(400, 320, 470, 380, 420, 540); g.stroke();
    const cx = 1000;
    for (const [dx, w, h] of [[-190, 56, 150], [190, 56, 160], [-118, 66, 220], [118, 66, 232], [0, 120, 280]]) tower(g, cx + dx, 560, w, h, '#5c1a28', '#3a0e1c', '#b02a1c', 'spike', '#ff8a4a', '#ffd23a');
    g.fillStyle = '#4a1422'; g.fillRect(cx - 220, 478, 440, 82);
    for (let i = 0; i < 12; i++) { g.fillStyle = '#4a1422'; g.fillRect(cx - 220 + i * 38, 462, 22, 18); }
    g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(cx - 34, 560); g.lineTo(cx - 34, 515); g.arc(cx, 515, 34, Math.PI, 0); g.lineTo(cx + 34, 560); g.fill(); glow(g, cx, 520, 100, '#ff7a10', 0.8);
  },
  darya(g) {
    const cx = 860;
    g.fillStyle = '#d8eefa'; g.fillRect(cx - 300, 430, 600, 70);
    for (let i = 0; i < 9; i++) { g.fillStyle = '#2a6a9c'; g.beginPath(); g.arc(cx - 266 + i * 66, 500, 24, Math.PI, 0); g.fill(); }
    for (const [dx, w, h] of [[-260, 52, 130], [260, 52, 130], [-165, 66, 180], [165, 66, 180], [-75, 54, 232], [75, 54, 232], [0, 116, 210]]) tower(g, cx + dx, 436, w, h, '#eaf8ff', '#a8cce8', '#1f8ad0', 'dome', '#ffffff', '#4ae0ff');
    for (const x of [cx - 205, cx + 205]) { g.fillStyle = vgrad(g, 430, 560, ['#e8ffffee', '#7ad8ff55']); g.fillRect(x - 16, 440, 32, 120); glow(g, x, 548, 55, '#bff4ff', 0.9); }
    g.fillStyle = vgrad(g, 505, 620, ['#2a9ccc', '#0c4a72']); g.fillRect(0, 505, BW, 120);
    g.globalAlpha = 0.3; g.fillStyle = '#e8faff';
    for (let i = 0; i < 170; i++) g.fillRect(seeded(i) * BW, 510 + seeded(i + 5) * 95, 14 + seeded(i + 9) * 50, 2);
    g.globalAlpha = 1;
  },
  hawa(g) {
    const island = (x, y, s, kind) => {
      poly(g, [[x - 130 * s, y], [x + 130 * s, y], [x + 80 * s, y + 55 * s], [x + 30 * s, y + 62 * s], [x + 8 * s, y + 130 * s], [x - 30 * s, y + 70 * s], [x - 90 * s, y + 48 * s]], '#6a7a72');
      poly(g, [[x - 130 * s, y], [x - 90 * s, y + 48 * s], [x - 30 * s, y + 70 * s], [x + 8 * s, y + 130 * s], [x - 5 * s, y + 20 * s]], '#46544e');
      g.fillStyle = '#6ad07a'; g.beginPath(); g.ellipse(x, y, 132 * s, 14 * s, 0, 0, TAU); g.fill();
      for (let i = -3; i <= 3; i += 2) { g.fillStyle = '#2f9a58'; g.beginPath(); g.arc(x + i * 34 * s, y - 14 * s, 15 * s, 0, TAU); g.fill(); g.fillStyle = '#6ad07a'; g.beginPath(); g.arc(x + i * 34 * s + 3, y - 19 * s, 9 * s, 0, TAU); g.fill(); }
      if (kind) tower(g, x, y, 60 * s, 70 * s, '#f6f0e0', '#c8bca4', '#d0443c', 'pagoda', '#ffffff', '#ffcf5a');
    };
    island(360, 360, 0.9, true); island(880, 300, 1.45, true); island(1320, 390, 0.8, true); island(640, 180, 0.5, false); island(1180, 150, 0.4, false);
    g.strokeStyle = '#e8dcc0'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(470, 362); g.quadraticCurveTo(590, 390, 695, 304); g.stroke();
    g.beginPath(); g.moveTo(1065, 304); g.quadraticCurveTo(1150, 420, 1215, 392); g.stroke();
  },
  sang(g) {
    const cx = 900;
    for (let i = 0; i < 5; i++) {
      const w = 560 - i * 96, y = 560 - i * 56;
      g.fillStyle = '#9a6e50'; g.fillRect(cx - w / 2, y - 58, w, 58);
      g.fillStyle = '#704a38'; g.fillRect(cx - w / 2, y - 58, w * 0.3, 58);
      g.fillStyle = '#d8a874'; g.fillRect(cx - w / 2, y - 60, w, 5);
      windows(g, cx - w / 2 + 20, y - 46, w - 40, 40, '#ffc23a', Math.floor(w / 70), 1);
    }
    tower(g, cx, 282, 110, 76, '#a87a58', '#785040', '#d8a874', 'flat', '#e8c090', '#ffc23a');
    for (const x of [cx - 320, cx + 320]) tower(g, x, 560, 82, 210, '#8a6048', '#5e3e30', '#c8986a', 'flat', '#d8b080', '#ffc23a');
    for (const x of [300, 470]) {
      g.fillStyle = '#7a5244'; g.fillRect(x - 36, 380, 72, 180); g.beginPath(); g.arc(x, 355, 34, 0, TAU); g.fill();
      poly(g, [[x - 62, 560], [x - 50, 392], [x + 50, 392], [x + 62, 560]], '#7a5244');
      g.fillStyle = '#58382e'; g.fillRect(x - 36, 380, 22, 180); g.fillRect(x - 3, 310, 7, 190);
      glow(g, x - 10, 352, 10, '#ffd23a', 1); glow(g, x + 12, 352, 10, '#ffd23a', 1);
    }
  },
  barf(g) {
    const cx = 780;
    const crystal = (x, y, w, h) => {
      poly(g, [[x - w, y], [x - w * 0.75, y - h * 0.68], [x, y - h], [x + w * 0.75, y - h * 0.68], [x + w, y]], '#a8c0ff');
      poly(g, [[x - w, y], [x - w * 0.75, y - h * 0.68], [x, y - h], [x - w * 0.15, y]], '#6a7ed0');
      poly(g, [[x + w * 0.35, y - h * 0.15], [x, y - h * 0.96], [x + w * 0.65, y - h * 0.66]], '#e8f0ff');
    };
    for (const [dx, w, h] of [[-300, 36, 180], [300, 40, 200], [-200, 46, 260], [200, 46, 250], [-95, 52, 320], [95, 52, 330], [0, 78, 420]]) { crystal(cx + dx, 560, w, h); windows(g, cx + dx - w * 0.5, 560 - h * 0.55, w, h * 0.45, '#d8f8ff', 1, 3); }
    glow(g, cx, 150, 90, '#b8d0ff', 0.9);
    for (let i = 0; i < 14; i++) { const x = 40 + seeded(i + 3) * 1500, s = 0.6 + seeded(i + 8); if (Math.abs(x - cx) < 360) continue; for (let k = 0; k < 3; k++) poly(g, [[x - (34 - k * 8) * s, 560 - k * 30 * s], [x, 560 - (60 + k * 30) * s], [x + (34 - k * 8) * s, 560 - k * 30 * s]], k % 2 ? '#2c3a78' : '#243068'); }
  },
  devil(g) {
    const cx = 900;
    poly(g, [[cx - 420, 580], [cx - 300, 450], [cx - 180, 480], [cx - 90, 400], [cx + 110, 395], [cx + 190, 470], [cx + 330, 440], [cx + 430, 580]], '#16030c');
    for (const [dx, w, h] of [[-300, 34, 170], [300, 38, 200], [-200, 52, 270], [195, 52, 250], [-100, 46, 350], [105, 46, 370], [0, 110, 380]]) tower(g, cx + dx, 480, w, h, '#1c0612', '#0e020a', '#2c0818', 'spike', '#c81e2a', '#ff3a1a');
    glow(g, cx, 140, 70, '#ff2a10', 1);
    g.fillStyle = '#ff2a10'; g.beginPath(); g.ellipse(cx, 190, 34, 14, 0, 0, TAU); g.fill(); g.fillStyle = '#200'; g.fillRect(cx - 3, 177, 6, 26);
    g.strokeStyle = '#3a1420'; g.lineWidth = 5;
    for (const dx of [-420, 420]) { g.beginPath(); g.moveTo(cx + dx, 80); g.quadraticCurveTo(cx + dx / 2, 360, cx, 250); g.stroke(); }
    for (let i = 0; i < 9; i++) { const x = 40 + seeded(i + 31) * 430; poly(g, [[x - 20, 580], [x - 4, 460 - seeded(i) * 140], [x + 10, 520], [x + 26, 580]], '#16030c'); }
  },
  center(g) {
    for (let i = 0; i < 9; i++) {
      const x = 80 + i * 180 + seeded(i) * 60, h = 90 + seeded(i + 4) * 220, w = 34 + seeded(i + 2) * 16;
      poly(g, [[x - w / 2, 570], [x - w / 2, 570 - h], [x - w * 0.1, 560 - h + 24], [x + w / 2, 566 - h - 8], [x + w / 2, 570]], '#241634');
      g.fillStyle = '#180e24'; g.fillRect(x - w / 2, 570 - h + 26, w * 0.35, h - 26);
      g.fillStyle = '#6a4a80'; g.fillRect(x + w / 2 - 3, 575 - h, 3, h - 6);
    }
  },
};

const painted = {};
function paintArea(key) {
  if (painted[key]) return painted[key];
  const a = AREAS[key];
  const sky = canvasLayer(g => {
    g.fillStyle = vgrad(g, 0, 580, a.sky); g.fillRect(0, 0, BW, BH);
    if (key === 'barf' || key === 'center' || key === 'devil') for (let i = 0; i < 260; i++) { g.globalAlpha = 0.3 + seeded(i) * 0.7; g.fillStyle = '#ffffff'; g.fillRect(seeded(i + 1) * BW, seeded(i + 2) * 330, 1.8, 1.8); }
    g.globalAlpha = 1;
    const [sx, sy, sc] = [a.sun[0] + 160, a.sun[1], a.sun[2]];
    glow(g, sx, sy, 330, sc, 0.65);
    g.fillStyle = key === 'devil' ? '#14000a' : sc; g.beginPath(); g.arc(sx, sy, key === 'devil' ? 74 : 46, 0, TAU); g.fill();
    if (key === 'devil') { g.strokeStyle = '#ff4a2a'; g.lineWidth = 6; g.stroke(); }
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.055;
    for (let i = 0; i < 9; i++) { const an = 0.35 + i * 0.28; poly(g, [[sx, sy], [sx + Math.cos(an) * 1100, sy + Math.sin(an) * 1100], [sx + Math.cos(an + 0.09) * 1100, sy + Math.sin(an + 0.09) * 1100]], sc); }
    g.restore();
  });
  const land = canvasLayer(g => {
    mountains(g, 500, 250, 190, a.far, key.length * 7, key === 'barf' || key === 'darya');
    g.fillStyle = vgrad(g, 340, 520, [a.sky[2] + '00', a.sky[2] + '88']); g.fillRect(0, 340, BW, 200);
    CASTLE[key](g);
    if (key !== 'darya') mountains(g, 600, 90, 120, a.mid, key.length * 13, false);
  });
  const floor = canvasLayer(g => {
    g.fillStyle = vgrad(g, GROUND - 40, BH, a.ground);
    g.beginPath(); g.moveTo(0, GROUND - 32);
    for (let x = 0; x <= BW; x += 80) g.lineTo(x, GROUND - 34 + seeded(x) * 9);
    g.lineTo(BW, BH); g.lineTo(0, BH); g.fill();
    g.strokeStyle = a.edge; g.lineWidth = 3; g.globalAlpha = 0.75; g.stroke(); g.globalAlpha = 1;
    /* perspective floor lines */
    g.strokeStyle = '#00000038'; g.lineWidth = 2;
    for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(BW / 2 + i * 62, GROUND - 28); g.lineTo(BW / 2 + i * 190, BH); g.stroke(); }
    for (let y = GROUND - 8, d = 18; y < BH; y += d, d *= 1.5) { g.beginPath(); g.moveTo(0, y); g.lineTo(BW, y); g.stroke(); }
    for (let i = 0; i < 90; i++) {
      const x = seeded(i + 2) * BW, y = GROUND - 22 + seeded(i + 6) * 150, s = 2 + seeded(i + 11) * 7;
      if (key === 'hawa') { g.strokeStyle = i % 2 ? '#8ae080' : '#3a8a50'; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - 1, y - s * 2); g.lineTo(x + 1, y); g.lineTo(x + s, y - s * 1.6); g.stroke(); }
      else poly(g, [[x - s, y], [x - s * 0.3, y - s * 0.8], [x + s, y - s * 0.2], [x + s * 0.7, y + 2]], '#00000050');
    }
  });
  const clouds = canvasLayer(g => {
    g.globalAlpha = key === 'devil' || key === 'center' ? 0.8 : 0.9;
    for (let i = 0; i < 7; i++) paintCloud(g, 90 + i * 232, 70 + seeded(i + key.length) * 190, 0.6 + seeded(i + 4) * 0.75, a.cloud[0], a.cloud[1], i * 13);
  });
  return (painted[key] = { sky, clouds, land, floor });
}

/* cam: camera x for parallax, dark: 0..1 */
function drawBackground(c, key, time, dark = 0, cam = W / 2) {
  const a = AREAS[key], p = paintArea(key), off = cam - W / 2;
  const put = (img, x, y = 0) => c.drawImage(img, x, y, BW, BH);
  put(p.sky, -160 + off * 0.85, -20);
  const drift = (time * 9) % BW;
  c.globalAlpha = 0.9;
  put(p.clouds, -drift + off * 0.65); put(p.clouds, BW - drift + off * 0.65);
  c.globalAlpha = 1;
  if (key === 'barf') {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      c.globalAlpha = 0.13; c.fillStyle = ['#3affc0', '#6a8aff', '#c06aff'][k];
      c.beginPath(); c.moveTo(0, 60 + k * 30);
      for (let x = 0; x <= W; x += 80) c.lineTo(x, 80 + k * 34 + Math.sin(x * 0.006 + time * 0.6 + k * 2) * 40);
      for (let x = W; x >= 0; x -= 80) c.lineTo(x, 190 + k * 34 + Math.sin(x * 0.008 + time * 0.8 + k) * 50);
      c.fill();
    }
    c.restore();
  }
  put(p.land, -160 + off * 0.35, -10);
  if (key === 'hawa') for (const [x, y] of [[1105, 235], [255, 305]]) {
    const px = x - 160 + off * 0.35;
    c.strokeStyle = '#f4ecd8'; c.lineWidth = 7; c.lineCap = 'round';
    c.fillStyle = '#c8bca4'; c.fillRect(px - 5, y, 10, 54);
    for (let i = 0; i < 4; i++) { const an = time * 1.6 + i * Math.PI / 2; c.beginPath(); c.moveTo(px, y); c.lineTo(px + Math.cos(an) * 46, y + Math.sin(an) * 46); c.stroke(); }
  }
  if (key === 'devil' && Math.random() < 0.012) FX.bolt(rand(500, 1200), 0, rand(500, 1200), rand(200, 360), '#ff4a5a', 0.25, 2);
  put(p.floor, -160, -10);
  if (key === 'devil') for (let i = 0; i < 12; i++) glow(c, i * 120 + 30, GROUND + 40 + (i % 3) * 18, 46, '#ff3a10', 0.35 + 0.3 * Math.sin(time * 2 + i));
  if (Math.random() < 0.3) FX.mote(rand(0, W), a.vy < 0 ? rand(380, 650) : rand(0, 420), rand(-20, 20) + (key === 'hawa' ? 180 : 0), a.vy * rand(0.6, 1.6), a.mote, rand(2, 6), rand(1.4, 3.6));

  if (dark > 0) {
    c.fillStyle = `rgba(14,0,28,${dark * 0.62})`; c.fillRect(-60, -60, W + 120, H + 120);
    c.strokeStyle = `rgba(180,190,255,${dark * 0.3})`; c.lineWidth = 1.4;
    c.beginPath();
    for (let i = 0; i < 150 * dark; i++) { const x = (seeded(i) * W + time * 220) % W, y = (seeded(i + 50) * H + time * 1200) % H; c.moveTo(x, y); c.lineTo(x + 5, y + 28); }
    c.stroke();
  }
}
