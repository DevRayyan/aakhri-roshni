'use strict';
/* 3D rendering: detailed cel-shaded characters, effects */
const glCanvas = document.getElementById('three'), ui = document.getElementById('ui'), u = ui.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x2a0e2e, 22, 85);
const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 260);
let quality = 1, SW = 1280, SH = 720;
function resize() {
  SW = innerWidth; SH = innerHeight;
  renderer.setPixelRatio(clamp(devicePixelRatio || 1, 1, 1.4) * quality);
  renderer.setSize(SW, SH, false);
  ui.width = SW; ui.height = SH;
  camera.aspect = SW / SH; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const hemi = new THREE.HemisphereLight(0xc0b4ff, 0x302030, 1.45); scene.add(hemi);
const sunLight = new THREE.DirectionalLight(0xfff0dc, 2.1); sunLight.position.set(6, 10, 5); scene.add(sunLight);
const backLight = new THREE.DirectionalLight(0xff4060, 1.3); backLight.position.set(-8, 4, -9); scene.add(backLight);

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const jitter = s => V(rand(-s, s), rand(-s, s), rand(-s, s));
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

/* ================= materials ================= */
const ramp = new THREE.DataTexture(new Uint8Array([95, 105, 170, 235, 255, 255]), 6, 1, THREE.RedFormat);
ramp.needsUpdate = true;
const rimColor = { value: new THREE.Color(0x8ab8ff) };
/* toon shading with a hard rim light and a hit flash */
function celMaterial(extra = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...extra });
  m.userData.flash = { value: 0 };
  m.onBeforeCompile = sh => {
    sh.uniforms.rimColor = rimColor; sh.uniforms.flash = m.userData.flash;
    sh.fragmentShader = 'uniform vec3 rimColor; uniform float flash;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
      'float rim = 1.0 - abs(dot(normalize(vViewPosition), normal));\n outgoingLight += rimColor * smoothstep(0.58, 0.66, rim) * 0.34;\n outgoingLight = mix(outgoingLight, vec3(1.6), flash);\n#include <opaque_fragment>');
  };
  return m;
}
const sceneryMat = celMaterial();
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const inkMaterial = w => new THREE.ShaderMaterial({
  side: THREE.BackSide,
  vertexShader: `void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * ${w.toFixed(4)}, 1.0); }`,
  fragmentShader: 'void main(){ gl_FragColor = vec4(0.045, 0.02, 0.07, 1.0); }',
});
const inkMat = inkMaterial(0.0095), inkThick = inkMaterial(0.05);

/* ================= geometry kit: many details, one draw call per bone ================= */
const G3 = {
  sph: (r, w = 14, h = 10, ...a) => new THREE.SphereGeometry(r, w, h, ...a),
  cyl: (a, b, h, s = 12, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open),
  box: (a, b, c) => new THREE.BoxGeometry(a, b, c),
  cone: (r, h, s = 8) => new THREE.ConeGeometry(r, h, s),
  tor: (r, t, s = 20, a = TAU) => new THREE.TorusGeometry(r, t, 6, s, a),
  oct: r => new THREE.OctahedronGeometry(r),
  rock: r => new THREE.DodecahedronGeometry(r),
  lathe: (pts, s = 16) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), s),
  /* tapered curved strand: hair locks, horns, tails, fangs */
  lock(p0, p1, p2, p3, r, seg = 10, rad = 6) {
    const curve = new THREE.CubicBezierCurve3(V(...p0), V(...p1), V(...p2), V(...p3));
    const geo = new THREE.TubeGeometry(curve, seg, r, rad, false), pos = geo.attributes.position, v = V(), c = V();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, c);
      const k = 1 - Math.pow(i / seg, 1.6) * 0.95;
      for (let j = 0; j <= rad; j++) { const n = i * (rad + 1) + j; v.fromBufferAttribute(pos, n).sub(c).multiplyScalar(k).add(c); pos.setXYZ(n, v.x, v.y, v.z); }
    }
    return geo;
  },
};
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
/* queue a coloured piece on a group */
function part(g, geo, color, pos = [0, 0, 0], o = {}) {
  if (o.dir) _q.setFromUnitVectors(UP, V(...o.dir).normalize());
  else _q.setFromEuler(_e.set(...(o.rot || [0, 0, 0])));
  _m.compose(V(...pos), _q, V(...(o.scale || [1, 1, 1])));
  const src = geo.index ? geo.toNonIndexed() : geo.clone();
  src.applyMatrix4(_m);
  (g.userData[o.glow ? 'glows' : 'parts'] ||= []).push({ geo: src, color });
  geo.dispose();
}
function merge(list) {
  let n = 0;
  for (const p of list) n += p.geo.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let at = 0;
  for (const p of list) {
    const count = p.geo.attributes.position.count;
    pos.set(p.geo.attributes.position.array, at * 3);
    nor.set(p.geo.attributes.normal.array, at * 3);
    _c.set(p.color);
    for (let i = 0; i < count; i++) col.set([_c.r, _c.g, _c.b], (at + i) * 3);
    at += count; p.geo.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
/* turn queued pieces into meshes, recursively */
function finish(root, mat, ink) {
  const groups = [];
  root.traverse(o => { if (o.userData.parts || o.userData.glows) groups.push(o); });
  for (const g of groups) {
    if (g.userData.parts) {
      const geo = merge(g.userData.parts);
      g.add(new THREE.Mesh(geo, mat));
      if (ink) g.add(new THREE.Mesh(geo, ink));
    }
    if (g.userData.glows) g.add(new THREE.Mesh(merge(g.userData.glows), glowMat));
    delete g.userData.parts; delete g.userData.glows;
  }
}
const SHARED = new Set([sceneryMat, glowMat, inkMat, inkThick]);
function dispose(obj) {
  obj.removeFromParent();
  obj.traverse(o => {
    if (!o.isSprite) o.geometry?.dispose();
    if (o.material && !SHARED.has(o.material)) o.material.dispose();
  });
}

/* ================= faces ================= */
const faceCache = new Map();
function faceTextures(L) {
  if (faceCache.has(L.id)) return faceCache.get(L.id);
  const devil = L.kind === 'devil';
  const make = expr => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 512;
    const g = cv.getContext('2d');
    g.lineCap = 'round'; g.lineJoin = 'round';
    const stroke = (color, w, fn) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); fn(); g.stroke(); };
    for (const side of [-1, 1]) {
      g.save(); g.translate(256 + side * 92, 238); g.scale(side, 1);
      if (L.soldier) {
        const h = expr === 'hurt' ? 4 : expr === 'shout' ? 15 : 19;
        poly(g, [[-40, 0], [-10, -h], [30, -h * 0.8], [42, 2], [14, h * 0.75], [-20, h * 0.6]], '#efe6de');
        g.fillStyle = '#35221a'; g.beginPath(); g.arc(2, 0, Math.min(h * 0.8, 13), 0, TAU); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-3, -4, 3.5, 0, TAU); g.fill();
        stroke('#241410', 9, () => { g.moveTo(-44, -2); g.quadraticCurveTo(-6, -h - 12, 46, -4); });
        stroke('#6a4038', 4, () => { g.moveTo(-30, h + 10); g.quadraticCurveTo(0, h + 18, 30, h + 6); });
      } else if (expr === 'hurt') {
        stroke('#180c20', 17, () => { g.moveTo(-44, -6); g.quadraticCurveTo(0, 22, 50, -14); });
      } else if (devil) {
        poly(g, [[-56, -14], [66, -52], [52, 12], [-30, 22]], '#ffe83a', '#150006', 13);
        glow(g, 8, -12, 40, '#ff9a10', 0.9);
        g.fillStyle = '#8a0010'; g.beginPath(); g.ellipse(6, -10, 8, 25, 0.1, 0, TAU); g.fill();
      } else {
        const open = expr === 'shout' ? 0.82 : 1;
        g.save(); g.scale(1, open);
        poly(g, [[-52, -24], [-18, -44], [40, -40], [54, -8], [40, 40], [4, 50], [-40, 28]], '#ffffff');
        const iris = g.createLinearGradient(0, -34, 0, 46); iris.addColorStop(0, '#1a0c28'); iris.addColorStop(0.45, L.eye); iris.addColorStop(1, '#ffffff');
        g.fillStyle = iris; g.beginPath(); g.ellipse(2, 4, 33, 43, 0, 0, TAU); g.fill();
        stroke('#180c20', 6, () => g.ellipse(2, 4, 33, 43, 0, 0, TAU));
        g.fillStyle = '#10061a'; g.beginPath(); g.ellipse(2, 6, 13, 21, 0, 0, TAU); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-12, -15, 13, 0, TAU); g.fill(); g.beginPath(); g.arc(17, 25, 6, 0, TAU); g.fill();
        stroke('#150b1c', 18, () => { g.moveTo(-56, -26); g.quadraticCurveTo(-6, -66, 60, -36); });
        if (L.female) stroke('#150b1c', 8, () => { g.moveTo(50, -40); g.lineTo(72, -54); g.moveTo(58, -28); g.lineTo(78, -34); });
        else stroke('#150b1c', 7, () => { g.moveTo(54, -34); g.lineTo(66, -22); });
        stroke('#5a3038', 5, () => { g.moveTo(-20, 52); g.quadraticCurveTo(4, 58, 28, 49); });
        g.restore();
      }
      const brow = devil ? '#f2eef8' : (L.hairShade || '#150b1c');
      const dip = expr === 'hurt' ? -26 : expr === 'shout' ? 18 : 4;
      stroke(brow, L.female ? 11 : 18, () => { g.moveTo(-52, -66 + dip); g.quadraticCurveTo(-4, -86, 64, -96 - dip * 0.6); });
      if (!devil && !L.soldier) { g.globalAlpha = 0.3; stroke('#ff6a70', 5, () => { for (let i = 0; i < 3; i++) { g.moveTo(10 + i * 16, 78); g.lineTo(2 + i * 16, 94); } }); g.globalAlpha = 1; }
      if (L.mark) stroke(L.mark, 9, () => { g.moveTo(34, 66); g.lineTo(62, 108); g.moveTo(52, 62); g.lineTo(72, 94); });
      g.restore();
    }
    if (L.soldier) {
      g.globalAlpha = 0.28; g.fillStyle = '#3a2018';
      for (let i = 0; i < 520; i++) { const a = seeded(i) * Math.PI, r = Math.sqrt(seeded(i + 700)); g.fillRect(256 + Math.cos(a) * r * 112, 372 + Math.sin(a) * r * 100, 3, 3); }
      g.globalAlpha = 1;
      stroke('#8a4a40a0', 8, () => { g.moveTo(256, 250); g.lineTo(244, 326); g.lineTo(266, 336); });
    }
    stroke('#a8686880', 6, () => { g.moveTo(260, 300); g.lineTo(250, 330); g.lineTo(262, 334); });
    if (expr === 'shout') {
      poly(g, [[212, 380], [256, 370], [300, 380], [286, 430], [256, 440], [226, 430]], '#4a0c18', '#2a0610', 8);
      poly(g, [[220, 382], [256, 375], [292, 382], [286, 394], [226, 394]], '#ffffff');
      g.fillStyle = '#d85a64'; g.beginPath(); g.ellipse(256, 426, 24, 11, 0, 0, TAU); g.fill();
    } else stroke(devil ? '#3a0614' : '#7a3238', 11, () => { g.moveTo(214, 390); g.quadraticCurveTo(256, expr === 'hurt' || devil ? 372 : 402, 298, devil ? 384 : 388); });
    if (devil) for (const s of [-1, 1]) poly(g, [[256 + s * 34, 383], [256 + s * 22, 424], [256 + s * 12, 380]], '#ffffff', '#2a0610', 4);
    if (L.beard) { poly(g, [[150, 330], [190, 366], [256, 352], [322, 366], [362, 330], [346, 440], [300, 478], [256, 492], [212, 478], [166, 440]], L.hair); stroke('#7a3238', 11, () => { g.moveTo(226, 392); g.lineTo(286, 392); }); }
    if (L.mark && !devil) { g.save(); g.translate(256, 96); poly(g, [[0, -30], [13, 0], [0, 30], [-13, 0]], L.mark); g.restore(); }
    if (devil && L.demonLord) { g.save(); g.translate(256, 92); poly(g, [[0, -36], [18, 0], [0, 36], [-18, 0]], '#ff2a1a', '#ffd23a', 6); g.restore(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  };
  const set = { calm: make('calm'), shout: make('shout'), hurt: make('hurt') };
  faceCache.set(L.id, set);
  return set;
}
for (const key in LOOKS) LOOKS[key].id = key;
const SKINS = [['#e0ac86', '#a87050'], ['#c8895e', '#8e5838'], ['#a86c48', '#74442a'], ['#f0c4a0', '#bc8668']];
const soldier3d = (key, n = Math.floor(Math.random() * 4)) => ({ ...soldierLook(key), id: 'soldier-' + key + (n % 4), soldier: true, helmet: true, weapon: true, spear: n % 3 === 1, pauldron: true, armor: true, core: false, cape: n % 4 === 0 ? soldierLook(key).top : null, skin: SKINS[n % 4][0], skinShade: SKINS[n % 4][1], metal: '#aeb6c6', metalShade: '#6c7488', plume: LOOKS[key].aura, build: 1.02 + (n % 3) * 0.07 });

/* ================= character ================= */
function hairFor(L, skull, rig, w) {
  const c = L.hair, d = L.hairShade, l = L.hairLight, style = L.hairStyle;
  if (style === 'none') return;
  part(skull, G3.sph(0.166, 22, 14, 0, TAU, 0, Math.PI * 0.5), c, [-0.014, 0.012, 0], { rot: [0, 0, 0.42] });
  part(skull, G3.sph(0.16, 18, 12), d, [-0.036, -0.012, 0], { scale: [0.92, 0.95, 0.99] });
  const strand = (from, mid, end, r, col = c) => part(skull, G3.lock(from, mid, mid, end, r, 8, 6), col);
  /* bangs over the forehead */
  const bangs = style === 'long' ? [-0.115, -0.062, -0.01, 0.05, 0.11] : [-0.11, -0.055, 0.005, 0.062, 0.115];
  bangs.forEach((z, i) => strand([0.04, 0.15, z * 0.45], [0.18, 0.14 + (i % 2) * 0.015, z * 0.9], [0.165, 0.035 + Math.abs(z) * -0.25 + (i % 2) * 0.03, z * 1.12 + 0.012], 0.036, i % 2 ? l : c));
  for (const s of [-1, 1]) strand([0.05, 0.11, s * 0.13], [0.11, 0, s * 0.172], [0.07, -0.15, s * 0.14], 0.032);
  if (style === 'spiky' || style === 'hero') {
    for (let i = 0; i < 18; i++) {
      const a = (seeded(i + 3) - 0.5) * 2.5, up = 0.15 + seeded(i + 9) * 0.95;
      const dir = V(-Math.cos(a) * (1.1 - up * 0.5) + 0.12, up, Math.sin(a) * 0.95).normalize();
      const len = 0.17 + seeded(i + 21) * 0.14;
      const s = [dir.x * 0.11, dir.y * 0.11 + 0.02, dir.z * 0.11];
      strand(s, [dir.x * (0.12 + len * 0.7), dir.y * (0.12 + len * 0.7) + 0.06, dir.z * (0.12 + len * 0.7)], [dir.x * (0.14 + len) - 0.07, dir.y * (0.12 + len) + 0.02, dir.z * (0.14 + len)], 0.056, i % 5 === 0 ? l : i % 3 === 0 ? d : c);
    }
  }
  if (style === 'swept') for (let i = 0; i < 14; i++) {
    const z = (i / 13 - 0.5) * 0.28, y = 0.15 - Math.abs(z) * 0.4;
    strand([0.08 - seeded(i) * 0.06, y, z], [-0.14, y + 0.09 + seeded(i + 2) * 0.05, z * 1.4], [-0.34 - seeded(i + 4) * 0.08, y - 0.01 - seeded(i + 6) * 0.08, z * 1.7], 0.05, i % 4 === 0 ? l : i % 3 === 0 ? d : c);
  }
  if (style === 'short') for (let i = 0; i < 20; i++) {
    const a = seeded(i) * TAU, y = 0.1 + seeded(i + 5) * 0.07, x = Math.cos(a) * 0.1 - 0.03, z = Math.sin(a) * 0.12;
    strand([x, y, z], [x - 0.03, y + 0.07, z * 1.15], [x - 0.08, y + 0.045, z * 1.25], 0.038, i % 4 === 0 ? l : c);
  }
  if (style === 'long' || style === 'hero' || L.demonLord) {
    const tress = rig.tress = group(skull, -0.08, 0.02, 0);
    const n = style === 'long' ? 15 : 11, drop = style === 'long' ? 0.66 : 0.52;
    for (let i = 0; i < n; i++) {
      const z = (i / (n - 1) - 0.5) * 0.31, len = drop * (0.75 + seeded(i + 8) * 0.35);
      part(tress, G3.lock([0, 0.05, z * 0.75], [-0.16, -0.06, z * 1.15], [-0.04 - seeded(i) * 0.1, -len * 0.65, z * 1.05], [-0.13 - seeded(i + 1) * 0.1, -len, z * 1.3], 0.055, 12, 6), i % 4 === 0 ? l : i % 3 === 0 ? d : c);
    }
    if (L.female) { part(tress, G3.tor(0.045, 0.017, 14), L.trim, [-0.095, -0.1, 0], { rot: [Math.PI / 2, 0.5, 0] }); part(tress, G3.oct(0.028), L.aura, [-0.14, -0.1, 0], { glow: true }); }
  }
}

function buildCharacter(L, parent) {
  const w = L.build || 1, devil = L.kind === 'devil', fem = !!L.female;
  const skin = L.skin, top = L.top, topS = L.topShade, pants = L.pants, boot = L.boot, trim = L.trim, metal = L.metal, metalS = L.metalShade, dark = L.dark || '#241824';
  const mat = celMaterial();
  const root = group(parent);
  const hips = group(root, 0, 1, 0);
  const rig = { root, hips, mat };

  /* ---- hips and belt ---- */
  part(hips, G3.lathe([[0, -0.11], [0.09, -0.09], [0.135, -0.02], [0.125, 0.06], [0.11, 0.1]]), pants, [0, 0, 0], { scale: [0.82 * w, 1, 1.1 * w] });
  part(hips, G3.tor(0.122, 0.028, 24), dark, [0, 0.07, 0], { rot: [Math.PI / 2, 0, 0], scale: [0.84 * w, 1.1 * w, 1] });
  part(hips, G3.tor(0.124, 0.007, 24), trim, [0, 0.095, 0], { rot: [Math.PI / 2, 0, 0], scale: [0.86 * w, 1.12 * w, 1] });
  part(hips, G3.box(0.03, 0.075, 0.085), trim, [0.11 * w, 0.07, 0]);
  part(hips, G3.oct(0.024), L.aura, [0.131 * w, 0.07, 0], { glow: true });
  for (const s of [-1, 1]) { part(hips, G3.box(0.07, 0.085, 0.05), boot, [-0.02, 0.01, s * 0.142 * w], { rot: [0, 0, s * 0.06] }); part(hips, G3.box(0.075, 0.025, 0.056), trim, [-0.02, 0.045, s * 0.142 * w]); }

  /* ---- legs ---- */
  for (const [key, s] of [['F', 1], ['B', -1]]) {
    const thigh = group(hips, 0, -0.03, s * 0.095 * w);
    part(thigh, G3.lathe([[0, -0.49], [0.062, -0.47], [0.07, -0.36], [0.094, -0.16], [0.098, -0.04], [0.07, 0.04], [0, 0.055]]), pants, [0, 0, 0], { scale: [w, 1, w * (fem ? 0.94 : 1)] });
    part(thigh, G3.tor(0.088, 0.013, 18), dark, [0, -0.17, 0], { rot: [Math.PI / 2, 0, 0], scale: [w, w, 1] });
    const shin = group(thigh, 0, -0.47, 0);
    part(shin, G3.lathe([[0, -0.48], [0.042, -0.47], [0.045, -0.36], [0.072, -0.15], [0.064, -0.02], [0, 0.035]]), pants, [0, 0, 0], { scale: [w, 1, w] });
    /* knee guard */
    part(shin, G3.sph(0.066 * w, 12, 8, 0, TAU, 0, Math.PI / 2), metal, [0.036 * w, 0.005, 0], { rot: [0, 0, -Math.PI / 2], scale: [1, 0.75, 1] });
    part(shin, G3.cone(0.022, 0.07, 6), trim, [0.06 * w, 0.06, 0], { rot: [0, 0, -0.5] });
    /* boot */
    part(shin, G3.lathe([[0, -0.5], [0.05, -0.49], [0.055, -0.4], [0.082, -0.22], [0.088, -0.19], [0.074, -0.19]], 14), boot, [0, 0, 0], { scale: [w, 1, w] });
    part(shin, G3.tor(0.083, 0.012, 18), trim, [0, -0.2, 0], { rot: [Math.PI / 2, 0, 0], scale: [w, w, 1] });
    part(shin, G3.tor(0.064, 0.009, 16), trim, [0, -0.33, 0], { rot: [Math.PI / 2, 0, 0], scale: [w, w, 1] });
    part(shin, G3.box(0.03, 0.14, 0.036), metal, [0.07 * w, -0.28, 0], { rot: [0, 0, 0.13] });
    part(shin, G3.sph(0.062, 14, 10), boot, [0.055, -0.49, 0], { scale: [1.75, 0.8, 0.95 * w] });
    part(shin, G3.box(0.23, 0.026, 0.115 * w), dark, [0.058, -0.528, 0]);
    part(shin, G3.sph(0.047, 12, 8), metalS, [0.125, -0.492, 0], { scale: [1.1, 0.8, 1.05 * w] });
    rig['thigh' + key] = thigh; rig['shin' + key] = shin;
  }

  /* ---- torso ---- */
  const spine = group(hips, 0, 0.08, 0); rig.spine = spine;
  const waist = fem ? 0.085 : 0.108;
  part(spine, G3.lathe([[0.1, -0.02], [waist, 0.09], [0.14, 0.22], [0.18, 0.34], [0.19, 0.43], [0.14, 0.52], [0.065, 0.55], [0, 0.56]], 20), top, [0, 0, 0], { scale: [0.74 * w, 1, 1.12 * w] });
  part(spine, G3.lathe([[waist + 0.006, 0.04], [waist + 0.012, 0.12], [0.125, 0.19]], 20), topS, [0, 0, 0], { scale: [0.755 * w, 1, 1.135 * w] });
  if (fem) for (const s of [-1, 1]) part(spine, G3.sph(0.062, 12, 10), top, [0.07, 0.35, s * 0.06], { scale: [0.9, 0.85, 1] });
  /* zip line, sash and stitched trims */
  part(spine, G3.box(0.012, 0.3, 0.014), trim, [0.115 * w, 0.2, 0], { rot: [0, 0, -0.17] });
  part(spine, G3.tor(0.15, 0.011, 28), dark, [0.004, 0.28, 0], { rot: [Math.PI / 2 - 0.15, 0.62, 0], scale: [0.88 * w, 1.2 * w, 1] });
  part(spine, G3.tor(0.075, 0.018, 20), trim, [0.008, 0.535, 0], { rot: [Math.PI / 2, 0, 0], scale: [w, w, 1] });
  if (L.armor) {
    part(spine, G3.sph(0.16, 18, 12, 0, TAU, 0, Math.PI * 0.46), metal, [0.045, 0.385, 0], { rot: [0, 0, -Math.PI / 2], scale: [0.82 * w, 0.72 * w, 1.06 * w] });
    for (let i = 0; i < 3; i++) part(spine, G3.tor(0.118 - i * 0.006, 0.014, 20, Math.PI), i % 2 ? metal : metalS, [0.0, 0.235 - i * 0.052, 0], { rot: [Math.PI / 2, 0, -Math.PI / 2], scale: [0.78 * w, 1.05 * w, 1] });
    for (const s of [-1, 1]) {
      part(spine, G3.box(0.016, 0.17, 0.02), trim, [0.168 * w, 0.385, s * 0.052], { rot: [s * 0.55, 0, 0] });
      part(spine, G3.sph(0.014, 8, 6), trim, [0.14 * w, 0.46, s * 0.12 * w]);
    }
    if (!L.cracks && L.core !== false) {
      part(spine, G3.tor(0.045, 0.011, 18), trim, [0.178 * w, 0.37, 0], { rot: [0, Math.PI / 2, 0] });
      rig.core = new THREE.Mesh(G3.oct(0.038), new THREE.MeshBasicMaterial({ color: L.aura }));
      rig.core.position.set(0.186 * w, 0.37, 0); spine.add(rig.core);
    }
  }
  if (L.cracks) for (const [y, z, a, len] of [[0.4, 0.045, 0.75, 0.17], [0.34, -0.05, -0.6, 0.15], [0.26, 0.02, 0.35, 0.13], [0.19, -0.03, -0.45, 0.09], [0.45, -0.08, 0.5, 0.08]])
    part(spine, G3.box(0.014, len, 0.018), '#ff5a1e', [(0.142 + y * 0.05) * w, y, z * w], { rot: [a, 0, 0], glow: true });
  if (L.collar) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) part(spine, G3.lock([-0.03 - i * 0.03, 0.46, s * (0.13 - i * 0.04)], [-0.12 - i * 0.05, 0.6, s * (0.2 - i * 0.03)], [-0.14 - i * 0.05, 0.68, s * (0.21 - i * 0.04)], [-0.1 - i * 0.06, 0.8 - i * 0.03, s * (0.27 - i * 0.05)], 0.062, 8, 5), i === 1 ? '#3c0412' : L.collar);
  if (L.demonLord) for (let i = 0; i < 4; i++) part(spine, G3.cone(0.03, 0.15 - i * 0.015, 6), '#e8d8c8', [-0.17, 0.44 - i * 0.1, 0], { dir: [-1, 0.5, 0] });

  /* ---- arms ---- */
  for (const [key, s] of [['F', 1], ['B', -1]]) {
    const shoulder = group(spine, 0, 0.44, s * 0.235 * w * (fem ? 0.9 : 1));
    const sleeve = L.bare ? skin : top;
    part(shoulder, G3.lathe([[0, -0.33], [0.045, -0.31], [0.05, -0.23], [0.068, -0.12], [0.074, -0.02], [0.052, 0.045], [0, 0.058]]), sleeve, [0, 0, 0], { scale: [w, 1, w] });
    part(shoulder, G3.tor(0.058, 0.011, 16), trim, [0, -0.22, 0], { rot: [Math.PI / 2, 0, 0], scale: [w, w, 1] });
    const elbow = group(shoulder, 0, -0.31, 0);
    part(elbow, G3.lathe([[0, -0.3], [0.031, -0.28], [0.038, -0.2], [0.056, -0.08], [0.048, 0], [0, 0.03]]), skin, [0, 0, 0], { scale: [w, 1, w] });
    part(elbow, G3.lathe([[0.043, -0.27], [0.049, -0.22], [0.066, -0.1], [0.07, -0.08], [0.056, -0.08]], 14), boot, [0, 0, 0], { scale: [w, 1, w] });
    for (const y of [-0.1, -0.24]) part(elbow, G3.tor(y < -0.2 ? 0.047 : 0.065, 0.008, 16), trim, [0, y, 0], { rot: [Math.PI / 2, 0, 0], scale: [w, w, 1] });
    part(elbow, G3.box(0.022, 0.12, 0.04), metal, [0, -0.165, s * 0.058 * w], { rot: [s * -0.12, 0, 0] });
    /* hand with knuckles and thumb, or claws */
    const hw = devil ? 1.3 : 1;
    part(elbow, G3.sph(0.045 * hw * w, 12, 10), skin, [0.004, -0.325, 0], { scale: [1, 1.12, 0.92] });
    for (let i = 0; i < 4; i++) part(elbow, G3.sph(0.015 * hw * w, 8, 6), skin, [0.034 * w, -0.352, (i - 1.5) * 0.022 * w * hw]);
    part(elbow, G3.sph(0.019 * hw * w, 8, 6), skin, [0.026, -0.315, -s * 0.04 * w], { scale: [1, 1.5, 1] });
    if (devil) for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.03 * w; part(elbow, G3.lock([0.035, -0.35, z], [0.08, -0.38, z * 1.2], [0.1, -0.42, z * 1.4], [0.085, -0.5, z * 1.6], 0.016, 8, 5), '#f4e2cf'); }
    if (L.pauldron) {
      part(shoulder, G3.sph(0.125 * w, 16, 10, 0, TAU, 0, Math.PI * 0.52), metal, [0, 0.015, s * 0.018], { rot: [s * 0.35, 0, 0] });
      part(shoulder, G3.tor(0.12 * w, 0.012, 22), trim, [0, 0.008, s * 0.02], { rot: [Math.PI / 2 + s * 0.35, 0, 0] });
      part(shoulder, G3.sph(0.108 * w, 14, 8, 0, TAU, 0, Math.PI * 0.45), metalS, [0, -0.035, s * 0.042], { rot: [s * 0.6, 0, 0] });
      part(shoulder, G3.oct(0.026), L.aura, [0, 0.122 * w, s * 0.056], { glow: true });
      if (L.demonLord) for (const dx of [-0.065, 0.02, 0.09]) part(shoulder, G3.lock([dx, 0.1, s * 0.06], [dx, 0.2, s * 0.11], [dx, 0.24, s * 0.17], [dx + 0.03, 0.32, s * 0.19], 0.034, 8, 6), '#e8d8c8');
    }
    rig['shoulder' + key] = shoulder; rig['elbow' + key] = elbow;
  }

  /* ---- weapons ---- */
  if (L.spear) {
    const h = rig.elbowF;
    part(h, G3.cyl(0.018, 0.018, 1.75, 8), '#6a4428', [0.28, -0.325, 0], { rot: [0, 0, Math.PI / 2] });
    part(h, G3.cone(0.05, 0.26, 4), '#dfe6f4', [1.28, -0.325, 0], { rot: [0, 0, -Math.PI / 2], scale: [1, 1, 0.35] });
    part(h, G3.tor(0.027, 0.011, 10), trim, [1.14, -0.325, 0], { rot: [0, Math.PI / 2, 0] });
    for (let i = 0; i < 3; i++) part(h, G3.box(0.16, 0.025, 0.006), L.plume, [1.06, -0.36 - i * 0.02, (i - 1) * 0.02], { rot: [0, 0, 0.35] });
  } else if (L.sword || L.weapon) {
    const h = rig.elbowF, big = L.sword ? 1 : 0.8, blade = L.sword ? '#d8ecff' : '#c8ccd8';
    part(h, G3.cyl(0.017, 0.017, 0.17, 8), dark, [0.02, -0.325, 0], { rot: [0, 0, Math.PI / 2] });
    part(h, G3.sph(0.027), trim, [-0.075, -0.325, 0]);
    part(h, G3.box(0.026, 0.19, 0.05), trim, [0.115, -0.325, 0]);
    part(h, G3.box(0.78 * big, 0.062, 0.012), blade, [0.125 + 0.39 * big, -0.325, 0]);
    part(h, G3.cone(0.031, 0.13, 4), blade, [0.125 + 0.845 * big - 0.002, -0.325, 0], { rot: [0, 0, -Math.PI / 2], scale: [1, 1, 0.4] });
    if (L.sword) part(h, G3.box(0.66, 0.011, 0.017), L.aura, [0.47, -0.325, 0], { glow: true });
  }
  if (L.weapon) {
    const h = rig.elbowB;
    part(h, G3.cyl(0.17, 0.17, 0.03, 8), L.metalShade, [0, -0.2, -0.075], { rot: [Math.PI / 2, 0, 0], scale: [0.85, 1, 1.15] });
    part(h, G3.tor(0.165, 0.017, 8), metal, [0, -0.2, -0.09], { scale: [0.85, 1.15, 1] });
    part(h, G3.oct(0.05), L.plume, [0, -0.2, -0.105], { glow: true });
  }

  if (L.soldier) {
    /* tabard with the land's mark, chainmail skirt, back plate, greaves */
    for (const s of [1, -1]) {
      part(hips, G3.box(0.022, 0.4, 0.17 * w), top, [s * 0.128 * w, -0.17, 0], { rot: [0, 0, s * 0.07] });
      part(hips, G3.box(0.028, 0.03, 0.18 * w), trim, [s * 0.14 * w, -0.36, 0], { rot: [0, 0, s * 0.07] });
      part(hips, G3.oct(0.045), L.plume, [s * 0.15 * w, -0.17, 0], { scale: [0.35, 1.3, 1] });
    }
    for (let i = 0; i < 4; i++) part(hips, G3.tor(0.135 + i * 0.012, 0.016, 30), i % 2 ? metal : metalS, [0, -0.01 - i * 0.045, 0], { rot: [Math.PI / 2, 0, 0], scale: [0.86 * w, 1.12 * w, 1] });
    part(spine, G3.sph(0.155, 16, 10, 0, TAU, 0, Math.PI * 0.46), metalS, [-0.035, 0.37, 0], { rot: [0, 0, Math.PI / 2], scale: [0.95 * w, 0.62 * w, 1.04 * w] });
    part(spine, G3.box(0.014, 0.2, 0.03), trim, [0.175 * w, 0.37, 0]);
    part(spine, G3.tor(0.09, 0.03, 20), metal, [0.005, 0.525, 0], { rot: [Math.PI / 2, 0, 0], scale: [w, 1.15 * w, 1] });
    for (const k of ['F', 'B']) part(rig['shin' + k], G3.lathe([[0.06, -0.42], [0.075, -0.3], [0.098, -0.14], [0.084, -0.05]], 14), metalS, [0.012, 0, 0], { scale: [w, 1, w] });
  }

  /* ---- neck and head ---- */
  const neck = group(spine, 0.01, 0.52, 0);
  if (L.soldier) neck.scale.setScalar(0.9);
  part(neck, G3.cyl(0.048 * w, 0.058 * w, 0.12, 12), skin, [0, 0.035, 0]);
  const skull = group(neck, 0.015, 0.19, 0); rig.head = skull;
  part(skull, G3.sph(0.15, 28, 22), skin, [0, 0, 0], { scale: [0.96, 1.04, 0.92] });
  part(skull, G3.sph(0.095, 18, 12), skin, [0.04, -0.07, 0], { scale: [1.04, 0.95, fem ? 0.9 : 1.02] });
  for (const s of [-1, 1]) {
    if (devil) part(skull, G3.cone(0.04, 0.2, 6), skin, [-0.03, 0.01, s * 0.18], { dir: [-0.5, 0.35, s], scale: [1, 1, 0.55] });
    else { part(skull, G3.sph(0.036, 10, 8), skin, [-0.012, -0.012, s * 0.138], { scale: [0.8, 1.25, 0.45] }); if (fem || L.id === 'noor') part(skull, G3.oct(0.018), L.aura, [-0.012, -0.075, s * 0.146], { glow: true }); }
  }
  part(skull, G3.cone(0.017, 0.045, 5), skin, [0.145, -0.035, 0], { rot: [0, 0, -2.2] });
  const faces = rig.faces = faceTextures(L);
  rig.face = new THREE.Mesh(G3.sph(0.1535, 28, 20, Math.PI - 0.95, 1.9, 0.82, 1.5), new THREE.MeshBasicMaterial({ map: faces.calm, transparent: true, depthWrite: false }));
  rig.face.scale.set(0.99, 1.05, 0.94); rig.face.renderOrder = 1;
  skull.add(rig.face);
  if (L.helmet) {
    part(skull, G3.sph(0.178, 22, 12, 0, TAU, 0, Math.PI * 0.47), metal, [-0.012, 0.018, 0], { rot: [0, 0, 0.2] });
    part(skull, G3.tor(0.172, 0.014, 28), metalS, [-0.012, 0.03, 0], { rot: [Math.PI / 2, 0.2, 0] });
    for (const s of [-1, 1]) part(skull, G3.box(0.09, 0.12, 0.025), metal, [0.02, -0.05, s * 0.152]);
    if (L.soldier) {
      part(skull, G3.box(0.022, 0.12, 0.032), metal, [0.162, 0.02, 0], { rot: [0, 0, 0.12] });
      part(skull, G3.sph(0.175, 18, 10, 0, TAU, Math.PI * 0.42, Math.PI * 0.26), metalS, [-0.04, 0.01, 0], { scale: [0.95, 1.05, 0.98] });
    }
    for (let i = 0; i < 6; i++) part(skull, G3.lock([0.07 - i * 0.04, 0.17, 0], [0.04 - i * 0.05, 0.3, 0], [-0.06 - i * 0.05, 0.31, 0], [-0.16 - i * 0.04, 0.22, 0], 0.03, 8, 5), L.plume);
  } else hairFor(L, skull, rig, w);
  if (L.beard) for (let i = 0; i < 9; i++) { const z = (i / 8 - 0.5) * 0.19; part(skull, G3.lock([0.08, -0.1, z], [0.14, -0.15, z * 1.1], [0.13, -0.19, z], [0.1, -0.235 + Math.abs(z) * 0.5, z * 0.85], 0.027, 6, 5), L.hair); }
  if (L.horns) for (const s of [-1, 1]) {
    const k = L.horns, pts = [[0.02, 0.1, s * 0.085], [-0.02, 0.19 * k + 0.02, s * 0.28 * k], [0.02, 0.34 * k, s * 0.31 * k], [0.15 * k, 0.45 * k, s * 0.19 * k]];
    part(skull, G3.lock(...pts, 0.052 * k, 20, 8), L.horn);
    const curve = new THREE.CubicBezierCurve3(...pts.map(p => V(...p)));
    for (let i = 1; i < 5; i++) { const t = i * 0.13, tan = curve.getTangentAt(t); part(skull, G3.tor(0.05 * k * (1 - t * 0.75), 0.007, 12), L.demonLord ? '#7a1830' : '#6a5040', curve.getPointAt(t).toArray(), { dir: [tan.x, tan.y, tan.z], rot: [0, 0, 0] }); }
    if (L.demonLord) part(skull, G3.lock([0, 0.07, s * 0.13], [-0.08, 0.09, s * 0.24], [-0.16, 0.12, s * 0.24], [-0.24, 0.22, s * 0.22], 0.03, 10, 6), L.horn);
  }
  if (L.halo) {
    rig.halo = group(skull, -0.03, 0.36, 0);
    part(rig.halo, G3.tor(0.18, 0.014, 40), '#fff0a8', [0, 0, 0], { rot: [Math.PI / 2, 0, 0], glow: true });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; part(rig.halo, G3.cone(0.013, i % 2 ? 0.06 : 0.1, 4), '#fff6c8', [Math.cos(a) * 0.22, 0, Math.sin(a) * 0.22], { dir: [Math.cos(a), 0, Math.sin(a)], glow: true }); }
  }

  /* ---- coat tails, cape, scarf, wings, tail ---- */
  if (L.coat) {
    rig.coat = group(hips, 0, 0.05, 0);
    for (const [a, len] of [[Math.PI, 0.52], [Math.PI * 0.68, 0.46], [Math.PI * 1.32, 0.46], [Math.PI * 0.4, 0.36], [Math.PI * 1.6, 0.36]]) {
      const x = Math.cos(a) * 0.1 * w, z = Math.sin(a) * 0.14 * w, tilt = Math.cos(a), side = Math.sin(a);
      const panel = G3.cyl(0.075 * w, 0.11 * w, len, 4);
      part(rig.coat, panel, L.coat, [x + tilt * 0.06, -len / 2, z + side * 0.06], { rot: [-side * 0.2, -a, 0], scale: [0.24, 1, 1.15] });
      part(rig.coat, G3.box(0.028, 0.024, 0.16 * w), trim, [x + tilt * 0.11, -len + 0.02, z + side * 0.11], { rot: [-side * 0.2, -a, 0] });
    }
  }
  if (L.cape) {
    const geo = new THREE.PlaneGeometry(0.54 * w, 1.1, 10, 14);
    geo.translate(0, -0.55, 0); geo.rotateY(Math.PI / 2);
    const a = geo.attributes.position, col = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { const t = -a.getY(i) / 1.1, edge = Math.abs(a.getZ(i)) > 0.24 * w; _c.set(t > 0.9 || (edge && t > 0.05) ? trim : t > 0.45 && Math.floor(i % 11) % 4 === 2 ? L.capeShade : L.cape); col.set([_c.r, _c.g, _c.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    rig.cape = new THREE.Mesh(geo, celMaterial({ side: THREE.DoubleSide }));
    rig.cape.position.set(-0.17 * w, 0.48, 0);
    rig.cape.userData.base = a.array.slice();
    spine.add(rig.cape);
    for (const s of [-1, 1]) { part(spine, G3.sph(0.032, 10, 8), trim, [-0.06, 0.5, s * 0.17 * w]); part(spine, G3.lock([0.08, 0.49, s * 0.12], [0, 0.55, s * 0.17], [-0.12, 0.52, s * 0.18], [-0.17 * w, 0.47, s * 0.2 * w], 0.024, 8, 6), L.cape); }
  }
  if (L.scarf) {
    part(spine, G3.tor(0.077, 0.036, 20), L.scarf, [0.01, 0.55, 0], { rot: [Math.PI / 2 + 0.1, 0, 0], scale: [w, w, 1] });
    const geo = new THREE.PlaneGeometry(0.85, 0.13, 16, 1);
    geo.translate(-0.425, 0, 0);
    rig.scarf = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: L.scarf, gradientMap: ramp, side: THREE.DoubleSide }));
    rig.scarf.position.set(-0.07, 0.54, 0.05); rig.scarf.userData.base = geo.attributes.position.array.slice();
    spine.add(rig.scarf);
  }
  if (L.wings) {
    const shape = new THREE.Shape();
    [[0, 0], [0.45, 0.68], [1.1, 1.0], [1.85, 0.72], [1.45, 0.5], [1.65, 0.0], [1.22, 0.18], [1.2, -0.42], [0.84, 0.0], [0.6, -0.5], [0.34, -0.04]].forEach((p, i) => (i ? shape.lineTo(...p) : shape.moveTo(...p)));
    const geo = new THREE.ShapeGeometry(shape);
    const membrane = new THREE.MeshToonMaterial({ color: L.wing, gradientMap: ramp, side: THREE.DoubleSide, emissive: 0x2a000a });
    const edge = new THREE.LineBasicMaterial({ color: 0xff2a48 });
    rig.wings = [-1, 1].map(s => {
      const g = group(spine, -0.15, 0.36, s * 0.1), sheet = group(g);
      sheet.rotation.y = -s * Math.PI / 2;
      const m = new THREE.Mesh(geo, membrane); sheet.add(m);
      m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge));
      const x = s * -1;                       /* shape x maps to outward after the turn */
      const rib = (from, to, r) => part(g, G3.lock(from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 0.1, (from[2] + to[2]) / 2], to, to, r, 12, 6), '#2a0614');
      rib([0, 0, 0], [0, 0.68, s * 0.45], 0.05);
      rib([0, 0.66, s * 0.45], [0, 1.0, s * 1.1], 0.045);
      for (const p of [[1.85, 0.72], [1.65, 0.0], [1.2, -0.42], [0.6, -0.5]]) rib([0, 1.0, s * 1.1], [0, p[1], s * p[0]], 0.028);
      part(g, G3.cone(0.04, 0.2, 6), '#e8d8c8', [0, 1.1, s * 1.1], { dir: [0, 1, s * 0.3] });
      return { g, s, x };
    });
  }
  if (L.tail) {
    rig.tail = group(hips);
    part(rig.tail, G3.lock([-0.09, 0, 0], [-0.6, -0.55, 0], [-0.8, 0.1, 0.1], [-1.05, -0.08, 0.16], 0.055, 22, 8), skin);
    part(rig.tail, G3.cone(0.065, 0.2, 4), trim, [-1.07, -0.065, 0.165], { dir: [-1, 0.55, 0.2], scale: [1, 1, 0.45] });
  }

  finish(root, mat, inkMat);

  rig.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.44 * w, 24), new THREE.MeshBasicMaterial({ color: 0x050008, transparent: true, opacity: 0.5, depthWrite: false }));
  rig.shadow.rotation.x = -Math.PI / 2; parent.add(rig.shadow);
  return rig;
}

function applyPose(f, dt, time) {
  const r = f.rig, p = f.pose;
  const drop = Math.max(Math.cos(p.lF[0]) * 0.47 + Math.cos(p.lF[1]) * 0.47, Math.cos(p.lB[0]) * 0.47 + Math.cos(p.lB[1]) * 0.47);
  r.hips.position.y = (f.y > 0.01 ? 0.92 : Math.max(drop, 0.1)) + 0.09;
  for (const k of ['F', 'B']) {
    const s = k === 'F' ? -1 : 1;
    r['thigh' + k].rotation.set(s * 0.07, 0, p['l' + k][0]);
    r['shin' + k].rotation.z = p['l' + k][1] - p['l' + k][0];
    r['shoulder' + k].rotation.set(s * 0.15, 0, p['a' + k][0] + p.lean);
    r['elbow' + k].rotation.z = p['a' + k][1] - p['a' + k][0];
  }
  r.spine.rotation.z = -p.lean;
  r.spine.rotation.y = lerp(r.spine.rotation.y, f.twist || 0, 1 - Math.pow(1e-7, dt));
  r.head.rotation.z = -p.head * 0.6 + p.lean * 0.5;
  r.head.rotation.y = -r.spine.rotation.y * 0.8;
  const speed = Math.hypot(f.vx || 0, f.vz || 0), drag = clamp(speed / 7, 0, 1);
  if (r.cape) {
    const a = r.cape.geometry.attributes.position, b = r.cape.userData.base;
    for (let i = 0; i < a.count; i++) {
      const t = -b[i * 3 + 1] / 1.1;
      a.setX(i, b[i * 3] - t * (0.13 + drag * 0.72) + Math.sin(time * (5 + drag * 8) - t * 6 + b[i * 3 + 2] * 7) * t * 0.095);
      a.setY(i, b[i * 3 + 1] * (1 - drag * 0.35));
      a.setZ(i, b[i * 3 + 2] * (1 + t * 0.55));
    }
    a.needsUpdate = true; r.cape.geometry.computeVertexNormals();
  }
  if (r.scarf) {
    const a = r.scarf.geometry.attributes.position, b = r.scarf.userData.base;
    for (let i = 0; i < a.count; i++) {
      const t = -b[i * 3] / 0.85;
      a.setX(i, b[i * 3] * (0.55 + drag * 0.45));
      a.setY(i, b[i * 3 + 1] * (1 - t * 0.5) - t * t * (0.45 - drag * 0.4) + Math.sin(time * 8 - t * 8) * t * 0.07);
      a.setZ(i, Math.sin(time * 6 - t * 6) * t * 0.1);
    }
    a.needsUpdate = true; r.scarf.geometry.computeVertexNormals();
  }
  if (r.tress) r.tress.rotation.set(Math.sin(time * 2.3 + 1) * 0.04, 0, -drag * 0.75 - Math.sin(time * 2.7) * 0.05);
  if (r.coat) r.coat.rotation.z = -drag * 0.45 + p.lean * 0.2 + Math.sin(time * 3) * 0.025;
  if (r.wings) for (const { g, s } of r.wings) g.rotation.y = s * (-0.5 + Math.sin(time * (f.state === 'sun' ? 7 : 2.4)) * 0.22);
  if (r.tail) r.tail.rotation.y = Math.sin(time * 2.6) * 0.35;
  if (r.core) r.core.rotation.y += dt * 3;
  if (r.halo) { r.halo.position.y = 0.36 + Math.sin(time * 3) * 0.015; r.halo.rotation.y += dt * 0.8; }
  const face = f.face || (['hurt', 'down', 'kneel', 'floored', 'getup', 'held'].includes(f.state) ? 'hurt' : MOVES[f.state] || f.state === 'cast' ? 'shout' : f.wounds > 5 && !f.ai?.boss ? 'hurt' : 'calm');
  if (r.face.material.map !== r.faces[face]) r.face.material.map = r.faces[face];
}

/* ================= baby ================= */
function buildBaby(parent) {
  const root = group(parent), body = group(root);
  const mat = celMaterial({ emissive: 0x1c1c30 });
  const white = "#eef0ff", fold = "#b9c0ee", gold = "#ffc93a", skin = "#ffcfa8", ink = "#5a2c34";
  /* swaddled body, narrowing to the feet */
  part(body, G3.lathe([[0, -0.36], [0.05, -0.34], [0.1, -0.25], [0.16, -0.1], [0.17, 0.02], [0.13, 0.11], [0.07, 0.14], [0, 0.15]], 28), white, [0, 0, 0], { scale: [0.86, 1, 1.05] });
  /* crossed folds with golden hems */
  for (const s of [-1, 1]) {
    part(body, G3.lock([0.05, 0.13, s * 0.15], [0.17, 0.04, s * 0.1], [0.17, -0.08, -s * 0.04], [0.09, -0.22, -s * 0.1], 0.036, 14, 8), s > 0 ? fold : white);
    part(body, G3.lock([0.07, 0.12, s * 0.12], [0.2, 0.03, s * 0.07], [0.2, -0.09, -s * 0.06], [0.11, -0.22, -s * 0.11], 0.012, 14, 6), gold);
  }
  part(body, G3.tor(0.118, 0.014, 30), gold, [0, -0.2, 0], { rot: [Math.PI / 2, 0, 0], scale: [0.88, 1.07, 1] });
  part(body, G3.oct(0.034), "#7fe8ff", [0.205, -0.05, 0], { glow: true });
  /* big round head inside a hood */
  const y = 0.3;
  part(body, G3.sph(0.172, 32, 24), skin, [0.02, y, 0]);
  part(body, G3.sph(0.2, 30, 22, 0, TAU, 0, Math.PI * 0.56), white, [-0.008, y + 0.006, 0], { rot: [0, 0, 1.12] });
  part(body, G3.tor(0.178, 0.022, 36), gold, [0.05, y - 0.012, 0], { rot: [0, Math.PI / 2, 0] });
  for (const [z, len] of [[0, 1], [0.045, 0.75], [-0.045, 0.75]]) part(body, G3.lock([0.1, y + 0.14, z], [0.2, y + 0.17, z * 1.2], [0.22, y + 0.12 + (1 - len) * 0.03, z * 1.6 + 0.02], [0.185, y + 0.085 + (1 - len) * 0.04, z * 1.8 + 0.035], 0.026 * len, 10, 6), "#ffe27a");
  for (const s of [-1, 1]) {
    part(body, G3.tor(0.03, 0.0045, 14, Math.PI), ink, [0.188, y - 0.005, s * 0.062], { rot: [Math.PI, Math.PI / 2, 0] });
    part(body, G3.sph(0.024, 10, 8), "#ff8f9a", [0.17, y - 0.05, s * 0.1], { scale: [0.35, 0.6, 1] });
    part(body, G3.sph(0.038, 12, 10), skin, [0.15, 0.07, s * 0.07], { scale: [0.9, 1, 1.1] });
  }
  part(body, G3.sph(0.012, 8, 6), skin, [0.192, y - 0.035, 0]);
  part(body, G3.tor(0.015, 0.004, 10, Math.PI), ink, [0.185, y - 0.068, 0], { rot: [Math.PI, Math.PI / 2, 0] });
  part(body, G3.tor(0.15, 0.009, 40), "#fff0a8", [-0.02, y + 0.27, 0], { rot: [Math.PI / 2, 0, 0], glow: true });
  finish(root, mat, inkMat);
  return root;
}

/* ================= particles and effects ================= */
const glowTex = {};
function glowTexture(color) {
  if (glowTex[color]) return glowTex[color];
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, color); gr.addColorStop(1, color + '00');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return (glowTex[color] = t);
}
const spriteMat = (color, opacity = 1) => new THREE.SpriteMaterial({ map: glowTexture(color), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false });
function glowSprite(color, size, parent = scene, opacity = 1) { const s = new THREE.Sprite(spriteMat(color, opacity)); s.scale.setScalar(size); parent.add(s); return s; }
const addMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });

const pool = [], effects = [];
for (let i = 0; i < 800; i++) { const s = new THREE.Sprite(spriteMat('#ffffff')); s.visible = false; scene.add(s); pool.push({ s, life: 0 }); }
let poolAt = 0;
function mote(pos, vel, color, size, life, grav = 0) {
  const p = pool[poolAt = (poolAt + 1) % pool.length];
  p.s.material.map = glowTexture(color); p.s.position.copy(pos); p.s.visible = true;
  p.vel = vel.clone(); p.size = size; p.life = life; p.t = 0; p.grav = grav;
}
function burst(pos, color, n = 18, speed = 5, size = 0.35, grav = 4) { for (let i = 0; i < n; i++) mote(pos, jitter(speed), color, rand(size * 0.4, size), rand(0.2, 0.65), grav); }
/* a temporary object: tick(obj, 0..1, dt) until it expires */
function addFx(life, obj, tick, end) { scene.add(obj); effects.push({ obj, life, t: 0, tick, end }); return obj; }
function updateFx(dt) {
  for (const p of pool) {
    if (!p.s.visible) continue;
    p.t += dt;
    if (p.t >= p.life) { p.s.visible = false; continue; }
    p.vel.y -= p.grav * dt;
    p.s.position.addScaledVector(p.vel, dt);
    p.s.scale.setScalar(p.size * 2 * (1 - p.t / p.life * 0.6));
    p.s.material.opacity = 1 - p.t / p.life;
  }
  for (let i = 0; i < effects.length; i++) {
    const e = effects[i];
    e.t += dt;
    if (e.t >= e.life) { e.end?.(); dispose(e.obj); effects.splice(i--, 1); }
    else e.tick?.(e.obj, e.t / e.life, dt, e.t);
  }
}
function clearFx() {
  for (const e of effects) dispose(e.obj);
  effects.length = 0;
  for (const p of pool) p.s.visible = false;
}
function ring(pos, color, max, life = 0.4, flat = false) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48), addMat(color, 1));
  m.position.copy(pos); m.scale.setScalar(0.1);
  if (flat) m.rotation.x = -Math.PI / 2;
  addFx(life, m, (o, k) => { o.scale.setScalar(0.1 + max * (1 - Math.pow(1 - k, 3))); o.material.opacity = 1 - k; if (!flat) o.quaternion.copy(camera.quaternion); });
}
function impact(pos, color, big) {
  const s = new THREE.Sprite(spriteMat(color)); s.position.copy(pos);
  addFx(0.18, s, (o, k) => { o.scale.setScalar((big ? 3.4 : 1.8) * (0.5 + k)); o.material.opacity = 1 - k; });
  ring(pos, 0xffffff, big ? 1.5 : 0.8, 0.22);
  const spikes = new THREE.Group(); spikes.position.copy(pos);
  const mat = addMat(0xffffff, 1);
  for (let i = 0; i < (big ? 12 : 7); i++) { const d = jitter(1).normalize(); const m = new THREE.Mesh(G3.cone(0.045, rand(0.6, 1.4), 4), mat); m.quaternion.setFromUnitVectors(UP, d); m.position.copy(d).multiplyScalar(0.55); spikes.add(m); }
  addFx(0.13, spikes, (o, k) => { o.scale.setScalar((big ? 1.1 : 0.6) * (0.5 + k * 0.8)); mat.opacity = 1 - k; });
  burst(pos, color, big ? 22 : 10, big ? 9 : 5, 0.3);
}
function bolt(a, b, color = 0x9fdcff, life = 0.16, r = 0.05) {
  const pts = [];
  for (let i = 0; i <= 10; i++) pts.push(a.clone().lerp(b, i / 10).add(i && i < 10 ? jitter(0.55) : V()));
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 40, r, 5), addMat(color, 1));
  addFx(life, m, (o, k) => (o.material.opacity = 1 - k));
}
/* a layered energy beam between two points; setBeam() re-aims it */
function makeBeam(color, parent, scale = 1) {
  const g = group(parent);
  for (const [r, c, o] of [[0.85, color, 0.24], [0.52, color, 0.55], [0.24, '#ffffff', 0.95]]) {
    const geo = G3.cyl(r * scale, r * scale, 1, 22, true); geo.translate(0, 0.5, 0);
    g.add(new THREE.Mesh(geo, addMat(c, o)));
  }
  glowSprite(color, 3.4 * scale, g);
  return g;
}
function setBeam(g, a, b, width = 1) {
  const d = b.clone().sub(a), len = Math.max(0.01, d.length()), wob = 1 + Math.sin(performance.now() * 0.05) * 0.08;
  g.position.copy(a);
  for (let i = 0; i < 3; i++) { const m = g.children[i]; m.quaternion.setFromUnitVectors(UP, d.clone().normalize()); m.scale.set(width * wob, len, width * wob); }
  g.children[3].scale.setScalar(3.4 * width);
}
function slashArc(f, color, tilt, big) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.75, big ? 1.55 : 1.15, 36, 1, -1.4, 2.8), addMat(color, 0.9));
  const g = new THREE.Group(); g.add(m);
  g.position.set(f.x, f.y + 1.25 * f.scale, f.z); g.rotation.y = f.yaw; m.rotation.x = tilt; g.scale.setScalar(f.scale);
  addFx(0.18, g, (o, k) => { o.children[0].material.opacity = 0.9 * (1 - k); o.children[0].rotation.z = lerp(0.9, -0.9, k); });
}
