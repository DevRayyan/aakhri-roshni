'use strict';
/* The seven arenas: sky, floor, castle and scenery */
const RADIUS = 22, SHIFT = RADIUS - 11;

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { time: { value: 0 }, dark: { value: 0 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, cloudA: { value: new THREE.Color() }, cloudB: { value: new THREE.Color() }, stars: { value: 0 }, aurora: { value: 0 } },
  vertexShader: 'varying vec3 vp; void main(){ vp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `varying vec3 vp; uniform float time, dark, stars, aurora; uniform vec3 c0, c1, c2, c3, cloudA, cloudB;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
    float fbm(vec2 p){ return n(p)*0.5 + n(p*2.1)*0.27 + n(p*4.7)*0.15 + n(p*9.3)*0.08; }
    void main(){
      vec3 d = normalize(vp); float y = clamp(d.y, 0.0, 1.0);
      vec3 col = mix(c3, c2, smoothstep(0.0,0.09,y));
      col = mix(col, c1, smoothstep(0.07,0.27,y));
      col = mix(col, c0, smoothstep(0.24,0.75,y));
      vec2 uv = d.xz / (d.y + 0.2) * 1.5 + vec2(time*0.022, time*0.006);
      float v = fbm(uv);
      float body = smoothstep(0.5,0.62,v), top = smoothstep(0.62,0.72,v);
      float fade = smoothstep(0.015,0.14,y) * (1.0 - smoothstep(0.55,0.95,y)*0.6);
      col = mix(col, cloudB, body*fade*0.85);
      col = mix(col, cloudA, top*fade*0.9);
      vec2 s = floor(d.xz/(d.y+0.4)*210.0);
      col += stars * step(0.996, h(s)) * (1.0-body) * smoothstep(0.12,0.4,y) * (0.6+0.4*sin(time*3.0+h(s+7.0)*40.0));
      float band = sin(d.x*6.0 + time*0.5 + fbm(d.xz*3.0)*4.0);
      col += aurora * smoothstep(0.2,0.34,y) * (1.0-smoothstep(0.38,0.62,y)) * pow(abs(band),5.0) * mix(vec3(0.1,0.9,0.6), vec3(0.6,0.3,1.0), d.z*0.5+0.5) * 0.7;
      col = mix(col, col*vec3(0.28,0.12,0.3) + vec3(0.05,0.0,0.03), dark);
      gl_FragColor = vec4(col,1.0);
      #include <colorspace_fragment>
    }`,
});
const dome = new THREE.Mesh(new THREE.SphereGeometry(120, 40, 24), skyMat);
scene.add(dome);

function floorTexture(key) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 2048;
  const g = cv.getContext('2d'), a = AREAS[key];
  g.scale(2, 2);
  const base = { aatish: ['#8a4838', '#3a1a18'], darya: ['#bcd8dc', '#4a7a90'], hawa: ['#7ac06a', '#2c6a40'], sang: ['#b89264', '#6a4a30'], barf: ['#f4f8ff', '#9aa8e0'], devil: ['#4a1c28', '#14060c'], center: ['#5a4470', '#241830'] }[key];
  const gr = g.createRadialGradient(512, 512, 40, 512, 512, 520); gr.addColorStop(0, base[0]); gr.addColorStop(1, base[1]); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 900; i++) { g.fillStyle = seeded(i) > 0.5 ? '#ffffff0e' : '#0000001a'; g.beginPath(); g.arc(seeded(i + 1) * 1024, seeded(i + 2) * 1024, 3 + seeded(i + 3) * 30, 0, TAU); g.fill(); }
  g.lineCap = 'round';
  const circle = (r, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(512, 512, r, 0, TAU); g.stroke(); };
  if (key === 'hawa') {
    for (let i = 0; i < 2600; i++) { const x = seeded(i + 11) * 1024, y = seeded(i + 13) * 1024; g.strokeStyle = i % 3 ? '#a8e080aa' : '#2a7a40aa'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x - 2, y - 11); g.lineTo(x, y); g.lineTo(x + 5, y - 9); g.stroke(); }
    for (let i = 0; i < 260; i++) { g.fillStyle = pick(['#ffffff', '#ffe27a', '#ff9ad0']); g.beginPath(); g.arc(seeded(i + 31) * 1024, seeded(i + 41) * 1024, 3, 0, TAU); g.fill(); }
    circle(230, '#e8f0d8', 36); circle(230, '#9aa888', 3);
  } else if (key === 'barf') {
    for (let i = 0; i < 90; i++) { let x = seeded(i + 3) * 1024, y = seeded(i + 4) * 1024; g.strokeStyle = '#7a90d055'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) g.lineTo(x += (seeded(i * 7 + j) - 0.5) * 80, y += (seeded(i * 9 + j) - 0.5) * 80); g.stroke(); }
    for (const r of [180, 360]) { circle(r, '#8aa0f0aa', 5); for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; g.beginPath(); g.moveTo(512, 512); g.lineTo(512 + Math.cos(an) * r, 512 + Math.sin(an) * r); g.stroke(); } }
  } else {
    /* stone tiles in rings */
    g.strokeStyle = '#00000066'; g.lineWidth = 4;
    const rings = [90, 170, 260, 350, 440, 512];
    rings.forEach((r, k) => {
      circle(r, '#00000066', 4); circle(r - 5, '#ffffff18', 2);
      if (!k) return;
      const n = 8 + k * 5;
      g.strokeStyle = '#00000066'; g.lineWidth = 4;
      for (let i = 0; i < n; i++) { const an = (i + (k % 2) * 0.5) / n * TAU; g.beginPath(); g.moveTo(512 + Math.cos(an) * rings[k - 1], 512 + Math.sin(an) * rings[k - 1]); g.lineTo(512 + Math.cos(an) * r, 512 + Math.sin(an) * r); g.stroke(); }
    });
    for (let i = 0; i < 70; i++) {
      let x = seeded(i + 5) * 1024, y = seeded(i + 8) * 1024;
      const lava = key === 'devil' || (key === 'aatish' && i % 2);
      g.strokeStyle = lava ? '#ff5a10' : '#00000050'; g.lineWidth = lava ? 4 : 2; g.shadowColor = '#ff3a00'; g.shadowBlur = lava ? 14 : 0;
      g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) g.lineTo(x += (seeded(i * 5 + j) - 0.5) * 70, y += (seeded(i * 3 + j) - 0.5) * 70); g.stroke();
    }
    g.shadowBlur = 0;
  }
  /* emblem of the land */
  const color = key === 'center' ? '#8ad8ff' : a.color;
  g.shadowColor = color; g.shadowBlur = 22;
  circle(150, color, 8); circle(126, color, 3);
  const n = key === 'devil' ? 7 : key === 'center' ? 5 : { aatish: 3, darya: 6, hawa: 3, sang: 4, barf: 8 }[key];
  g.strokeStyle = color; g.lineWidth = 6; g.beginPath();
  const step = n > 4 ? 2 : 1;
  for (let i = 0; i <= n * (n % 2 || step === 1 ? 1 : 2); i++) { const an = i * step / n * TAU - Math.PI / 2 + (i >= n && n % 2 === 0 ? TAU / n : 0); const x = 512 + Math.cos(an) * 126, y = 512 + Math.sin(an) * 126; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  for (let i = 0; i < 24; i++) { const an = i / 24 * TAU; g.fillStyle = color; g.beginPath(); g.arc(512 + Math.cos(an) * 138, 512 + Math.sin(an) * 138, 4, 0, TAU); g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/* ---------------- building blocks ---------------- */
function tree(g, x, z, h, key) {
  part(g, G3.cyl(h * 0.05, h * 0.09, h * 0.5, 7), '#5a3a28', [x, h * 0.25, z]);
  if (key === 'barf') for (let i = 0; i < 4; i++) { part(g, G3.cone(h * (0.34 - i * 0.06), h * 0.3, 9), '#2c5a70', [x, h * (0.4 + i * 0.17), z]); part(g, G3.cone(h * (0.24 - i * 0.045), h * 0.13, 9), '#eef4ff', [x, h * (0.49 + i * 0.17), z]); }
  else for (const [dx, dy, dz, r] of [[0, 0.66, 0, 0.28], [0.18, 0.55, 0.06, 0.2], [-0.17, 0.57, -0.08, 0.21], [0.03, 0.86, 0.02, 0.18]]) part(g, G3.rock(h * r), dy > 0.7 ? '#8adc7a' : '#3a9a56', [x + dx * h, dy * h, z + dz * h]);
}
function crystal(g, x, y, z, h, color) {
  for (const [dx, dz, k, tx, tz] of [[0, 0, 1, 0, 0], [0.22, 0.05, 0.62, -0.3, 0], [-0.18, -0.08, 0.5, 0.32, 0.1], [0.02, 0.2, 0.42, 0, -0.35]]) {
    part(g, G3.cyl(h * k * 0.11, h * k * 0.15, h * k, 6), color, [x + dx * h, y + h * k * 0.42, z + dz * h], { rot: [tz, 0, tx] });
    part(g, G3.cone(h * k * 0.11, h * k * 0.3, 6), '#ffffff', [x + dx * h - tx * h * k * 0.55, y + h * k * 1.02, z + dz * h + tz * h * k * 0.55], { rot: [tz, 0, tx] });
  }
}
function turret(g, x, y, z, r, h, c) {
  part(g, G3.cyl(r * 0.86, r, h, 10), c.wall, [x, y + h / 2, z]);
  part(g, G3.cyl(r * 1.12, r * 0.95, h * 0.07, 10), c.trim, [x, y + h, z]);
  part(g, G3.cyl(r * 1.04, r * 1.1, h * 0.05, 10), c.trim, [x, y + h * 0.04, z]);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; part(g, G3.box(r * 0.32, r * 0.4, r * 0.32), c.wall, [x + Math.cos(a) * r, y + h + r * 0.28, z + Math.sin(a) * r]); }
  if (c.dome) { part(g, G3.sph(r * 1.02, 16, 12, 0, TAU, 0, Math.PI * 0.55), c.roof, [x, y + h + r * 0.15, z], { scale: [1, 1.25, 1] }); part(g, G3.cone(r * 0.12, r * 1.1, 6), c.trim, [x, y + h + r * 1.9, z]); }
  else { part(g, G3.cone(r * 1.15, r * 2.8, 10), c.roof, [x, y + h + r * 1.55, z]); part(g, G3.cone(r * 0.1, r * 1.2, 5), c.trim, [x, y + h + r * 3.2, z]); }
  part(g, G3.box(r * 0.9, r * 0.5, 0.03), c.flag, [x + r * 0.5, y + h + r * 3.5, z]);
  /* windows facing the arena */
  const front = Math.atan2(-z, -x);
  for (let k = 0; k < 3; k++) for (const s of [-0.38, 0.38]) {
    const a = front + s;
    part(g, G3.box(0.06, r * 0.55, r * 0.24), c.lamp, [x + Math.cos(a) * r * 0.97, y + h * (0.3 + k * 0.23), z + Math.sin(a) * r * 0.97], { rot: [0, -a, 0], glow: true });
  }
}
/* a full castle, built facing the arena centre */
function castle(g, cx, cy, cz, s, c) {
  const toward = Math.atan2(-cz, -cx), rx = -Math.sin(toward), rz = Math.cos(toward), fx = Math.cos(toward), fz = Math.sin(toward);
  const at = (side, ahead) => [cx + rx * side * s + fx * ahead * s, cz + rz * side * s + fz * ahead * s];
  const put = (side, ahead, y, r, h) => { const [x, z] = at(side, ahead); turret(g, x, cy + y * s, z, r * s, h * s, c); };
  put(0, 0, 0, 2.3, 13); put(-5, 1, 0, 1.4, 9); put(5, 1, 0, 1.4, 9); put(-2.7, 3, 0, 0.95, 7); put(2.7, 3, 0, 0.95, 7); put(-8.4, -0.5, 0, 1, 6); put(8.4, -0.5, 0, 1, 6);
  for (const side of [-6.7, -3.5, 3.5, 6.7]) {
    const [x, z] = at(side, 1.5);
    part(g, G3.box(0.8 * s, 4.6 * s, 3.4 * s), c.wall, [x, cy + 2.3 * s, z], { rot: [0, -toward, 0] });
    for (let i = -1; i <= 1; i++) { const [mx, mz] = at(side + i * 1.1, 1.5); part(g, G3.box(0.9 * s, 0.6 * s, 0.55 * s), c.trim, [mx, cy + 4.9 * s, mz], { rot: [0, -toward, 0] }); }
  }
  const [gx, gz] = at(0, 3.9);
  part(g, G3.box(0.4 * s, 4 * s, 3.8 * s), c.wall, [gx, cy + 2 * s, gz], { rot: [0, -toward, 0] });
  const [dx, dz] = at(0, 4.15);
  part(g, G3.box(0.1 * s, 2.6 * s, 1.8 * s), c.lamp, [dx, cy + 1.3 * s, dz], { rot: [0, -toward, 0], glow: true });
  part(g, G3.cyl(0.9 * s, 0.9 * s, 0.1 * s, 16), c.lamp, [dx, cy + 2.6 * s, dz], { rot: [0, -toward, Math.PI / 2], glow: true });
  for (let i = -2; i <= 2; i++) { const [bx, bz] = at(i * 0.38, 4.3); part(g, G3.box(0.12 * s, 3.4 * s, 0.07 * s), c.trim, [bx, cy + 1.7 * s, bz]); }
  /* rock under the walls */
  part(g, G3.cone(13 * s, 9 * s, 11), c.rock, [cx, cy - 4.4 * s, cz], { rot: [Math.PI, 0, 0] });
  part(g, G3.cyl(13 * s, 13.4 * s, 0.8 * s, 11), c.trim, [cx, cy, cz]);
}

const STYLE = {
  aatish: { wall: '#8a2a24', trim: '#e8a040', roof: '#c8401c', lamp: '#ffb040', flag: '#ffd23a', rock: '#3a1410' },
  darya:  { wall: '#e4f0f8', trim: '#3aa8d8', roof: '#1a70c0', lamp: '#8ff0ff', flag: '#2ac4ff', rock: '#4a7a8a', dome: true },
  hawa:   { wall: '#f0e8d0', trim: '#c83a30', roof: '#2a8a6a', lamp: '#fff0a0', flag: '#3affa8', rock: '#6a7a60' },
  sang:   { wall: '#a8845c', trim: '#5a3e28', roof: '#7a5030', lamp: '#ffd060', flag: '#ffb81e', rock: '#6a4a34' },
  barf:   { wall: '#8a90d0', trim: '#eef2ff', roof: '#4a3ca8', lamp: '#d8f0ff', flag: '#c8bfff', rock: '#5a62a0' },
  devil:  { wall: '#26081a', trim: '#7a1028', roof: '#14040c', lamp: '#ff2a10', flag: '#ff1438', rock: '#12040a' },
  light:  { wall: '#d8dcf8', trim: '#ffc93a', roof: '#3a78c8', lamp: '#8ae8ff', flag: '#6fd8ff', rock: '#3a3460' },
};

const arenas = {};
function buildArena(key) {
  const a = AREAS[key], st = STYLE[key] || STYLE.devil;
  const root = new THREE.Group(); scene.add(root);
  const land = group(root), near = group(root);
  const extra = { root, spin: [], bob: [], flames: [], water: null, blocks: [] };

  const floorMat = new THREE.MeshToonMaterial({ map: floorTexture(key), gradientMap: ramp });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(RADIUS + 1.2, 110), floorMat);
  floor.rotation.x = -Math.PI / 2; root.add(floor);
  const cliff = { aatish: '#2c1010', darya: '#3a6070', hawa: '#6a5038', sang: '#7a5638', barf: '#6a74b0', devil: '#160508', center: '#1c1028' }[key];
  const rim = { aatish: '#c85a30', darya: '#e8f8ff', hawa: '#a8d070', sang: '#d8b078', barf: '#ffffff', devil: '#5a1020', center: '#6a4a88' }[key];
  part(land, G3.cyl(RADIUS + 1.2, 9, 11, 40, true), cliff, [0, -5.52, 0]);
  part(land, G3.tor(RADIUS + 1.25, 0.24, 150), rim, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] });
  for (let i = 0; i < 70; i++) { const an = i / 70 * TAU, d = RADIUS + 0.3 - seeded(i) * 1.6; part(land, G3.rock(0.6 + seeded(i + 2) * 1.1), cliff, [Math.cos(an) * d, -0.9 - seeded(i + 4) * 3.4, Math.sin(an) * d]); }

  /* ring of pillars with a lantern or crystal on top */
  /* cover to run around: rocks, crystals, trees or ruins */
  for (let i = 0; i < 10; i++) {
    const an = i / 10 * TAU + seeded(i + 61) * 0.35, d = 12.5 + seeded(i + 33) * 6, x = Math.cos(an) * d, z = Math.sin(an) * d;
    let r = 0.9;
    if (key === 'hawa') { tree(near, x, z, 3 + seeded(i) * 1.4, key); r = 0.45; }
    else if (key === 'barf') { crystal(near, x, 0, z, 1.8 + seeded(i) * 1.2, '#9ab4ff'); r = 0.8; }
    else if (i % 2) {
      const h = 1.4 + seeded(i + 5) * 2.2;
      part(near, G3.box(1.2, 0.3, 1.2), st.trim, [x, 0.15, z]);
      part(near, G3.cyl(0.45, 0.52, h, 12), st.wall, [x, h / 2 + 0.3, z]);
      part(near, G3.tor(0.5, 0.06, 18), st.trim, [x, h * 0.7, z], { rot: [Math.PI / 2, 0, 0] });
      part(near, G3.rock(0.42), st.wall, [x + 0.9, 0.3, z + 0.4]);
      r = 0.6;
    } else {
      part(near, G3.rock(1.05), cliff, [x, 0.55, z], { rot: [seeded(i) * 3, seeded(i + 1) * 3, 0] });
      part(near, G3.rock(0.55), rim, [x + 0.8, 0.28, z - 0.5]);
      part(near, G3.oct(0.2), a.color, [x, 1.8, z], { glow: true });
      r = 1.05;
    }
    extra.blocks.push({ x, z, r });
  }

  for (let i = 0; i < 22; i++) {
    const an = i / 22 * TAU + 0.13, x = Math.cos(an) * (RADIUS + 0.55), z = Math.sin(an) * (RADIUS + 0.55);
    const broken = key === 'center' && seeded(i + 4) < 0.5;
    const h = broken ? 1.2 + seeded(i) * 1.4 : 3.1 + (i % 2) * 0.9;
    part(near, G3.box(1.15, 0.28, 1.15), st.trim, [x, 0.14, z], { rot: [0, -an, 0] });
    part(near, G3.box(0.9, 0.22, 0.9), st.wall, [x, 0.38, z], { rot: [0, -an, 0] });
    part(near, G3.cyl(0.29, 0.34, h, 12), st.wall, [x, h / 2 + 0.45, z]);
    for (const y of [0.62, h * 0.5 + 0.45, h + 0.3]) part(near, G3.tor(0.33, 0.045, 18), st.trim, [x, y, z], { rot: [Math.PI / 2, 0, 0] });
    for (let k = 0; k < 6; k++) { const b = k / 6 * TAU; part(near, G3.box(0.05, h * 0.62, 0.05), st.trim, [x + Math.cos(b) * 0.31, h * 0.5 + 0.5, z + Math.sin(b) * 0.31]); }
    if (broken) { part(near, G3.rock(0.38), st.wall, [x * 0.93, 0.28, z * 0.93]); continue; }
    part(near, G3.box(0.85, 0.2, 0.85), st.trim, [x, h + 0.55, z], { rot: [0, -an, 0] });
    if (i % 2) {
      part(near, G3.cyl(0.36, 0.2, 0.26, 10), st.trim, [x, h + 0.78, z]);
      extra.flames.push(V(x, h + 1.05, z));
    } else {
      part(near, G3.oct(0.24), a.color, [x, h + 1.15, z], { glow: true });
      glowSprite(a.color, 2.2, root, 0.65).position.set(x, h + 1.15, z);
    }
    /* hanging banner facing inward */
    if (i % 3 === 0) {
      part(near, G3.box(0.05, h * 0.55, 0.72), st.flag, [x - Math.cos(an) * 0.4, h * 0.66 + 0.3, z - Math.sin(an) * 0.4], { rot: [0, -an, 0] });
      part(near, G3.oct(0.17), st.trim, [x - Math.cos(an) * 0.45, h * 0.66 + 0.3, z - Math.sin(an) * 0.45], { rot: [0, -an, 0], scale: [0.2, 1.4, 1] });
    }
  }

  /* far mountains */
  for (let i = 0; i < 26; i++) {
    const an = i / 26 * TAU + seeded(i) * 0.2, d = 70 + seeded(i + 3) * 18, h = 14 + seeded(i + 6) * 24;
    const col = new THREE.Color(a.far).getHex();
    part(land, G3.cone(h * 0.62, h, 6), col, [Math.cos(an) * d, h / 2 - 16, Math.sin(an) * d]);
    if (key === 'barf' || key === 'darya') part(land, G3.cone(h * 0.2, h * 0.32, 6), '#eef4ff', [Math.cos(an) * d, h * 0.84 - 16, Math.sin(an) * d]);
  }
  const around = (n, dMin, dMax, fn, seedBase = 0) => { for (let i = 0; i < n; i++) { const an = seeded(i + seedBase) * TAU, d = SHIFT + dMin + seeded(i + seedBase + 9) * (dMax - dMin); fn(Math.cos(an) * d, Math.sin(an) * d, i); } };
  const plane = (color, y, opacity, size = 240) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 48, 48), new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity })); m.rotation.x = -Math.PI / 2; m.position.y = y; root.add(m); return m; };

  if (key === 'center') {
    castle(land, -54, -4, -19, 1.35, STYLE.devil);
    castle(land, 54, -4, 19, 1.35, STYLE.light);
    around(30, 15, 34, (x, z, i) => crystal(land, x, -5 + seeded(i) * 3, z, 1 + seeded(i + 2) * 2.4, i % 2 ? '#6a4a98' : '#3a5a98'), 50);
    plane('#12081e', -9, 1);
  } else {
    castle(land, 47, -2.5, -13, 1.35, st);
    castle(land, -40, -6, 38, 0.75, st);
  }
  if (key === 'aatish') {
    const lava = plane('#ff5a10', -5.2, 1);
    extra.water = { mesh: lava, amp: 0.35, speed: 0.9 };
    around(34, 15, 40, (x, z, i) => { part(land, G3.rock(1.2 + seeded(i) * 2.6), '#2a100e', [x, -5, z]); if (i % 3 === 0) glowSprite('#ff6a10', 5, root, 0.55).position.set(x * 1.1, -4, z * 1.1); }, 12);
    part(land, G3.cyl(4, 22, 30, 12, true), '#3a1418', [44, 6, -60]);
    part(land, G3.cyl(3.9, 4.6, 1.2, 12), '#ff7a1a', [44, 21, -60], { glow: true });
    glowSprite('#ff5a10', 22, root, 0.85).position.set(44, 23, -60);
    extra.smoke = V(44, 22, -60);
  }
  if (key === 'darya') {
    const sea = plane('#1a86c0', -2.4, 0.92);
    extra.water = { mesh: sea, amp: 0.3, speed: 1.6 };
    for (const [x, z] of [[-35, 26], [32, -32], [-18, -44]]) {
      for (let i = 0; i < 6; i++) part(land, G3.rock(3 - i * 0.3), i % 2 ? '#4a7a80' : '#3a6a74', [x + seeded(i + x) * 2, -2 + i * 2, z + seeded(i + z) * 2]);
      part(land, G3.box(1.8, 11, 0.4), '#c8f4ff', [x * 0.93, 3, z * 0.93], { rot: [0, Math.atan2(x, z), 0], glow: true });
      glowSprite('#bff4ff', 6, root, 0.7).position.set(x * 0.93, -2, z * 0.93);
    }
    around(16, 15, 30, (x, z, i) => { part(land, G3.cyl(0.2, 0.34, 4, 7), '#8a6a4a', [x, -0.5, z], { rot: [0, 0, (seeded(i) - 0.5) * 0.4] }); for (let k = 0; k < 6; k++) { const an = k / 6 * TAU; part(land, G3.lock([x, 1.5, z], [x + Math.cos(an) * 1, 2.4, z + Math.sin(an) * 1], [x + Math.cos(an) * 1.9, 2.1, z + Math.sin(an) * 1.9], [x + Math.cos(an) * 2.5, 1, z + Math.sin(an) * 2.5], 0.24, 8, 4), '#2a9a6a'); } part(land, G3.rock(1.3), '#4a7a70', [x, -2.4, z]); }, 70);
  }
  if (key === 'hawa') {
    for (const [x, y, z, s] of [[-33, 6, 27, 1.4], [28, 10, -38, 1.8], [40, 3, 17, 1], [-13, 12, -52, 1.3], [7, -2, 42, 1.1]]) {
      const isle = group(root, x, y, z);
      part(isle, G3.cone(4 * s, 6 * s, 9), '#7a6248', [0, -3 * s, 0], { rot: [Math.PI, 0, 0] });
      part(isle, G3.cyl(4.2 * s, 4 * s, 0.7 * s, 9), '#5aa858', [0, 0.1, 0]);
      for (let i = 0; i < 3; i++) { part(isle, G3.cyl((1.5 - i * 0.35) * s, (1.6 - i * 0.35) * s, 1.3 * s, 8), '#f0e8d0', [0, (1 + i * 1.9) * s, 0]); part(isle, G3.cone((2.5 - i * 0.5) * s, 0.85 * s, 8), '#c8382c', [0, (2 + i * 1.9) * s, 0]); part(isle, G3.box(0.4 * s, 0.6 * s, 0.1), '#fff0a0', [0, (1 + i * 1.9) * s, (1.55 - i * 0.35) * s], { glow: true }); }
      tree(isle, 2.8 * s, 1 * s, 2.4 * s, key); tree(isle, -2.6 * s, -1.4 * s, 2 * s, key);
      extra.bob.push({ o: isle, y, p: x });
    }
    for (const [x, z] of [[-23, -15], [20, 19]]) {
      part(land, G3.cyl(0.7, 1.1, 6.5, 8), '#e8e0c8', [x, 1.6, z]); part(land, G3.cone(1.1, 1.3, 8), '#c8382c', [x, 5.5, z]); part(land, G3.rock(1.8), '#6a5a40', [x, -2, z]);
      const hub = group(root, x * 0.955, 4.4, z * 0.955); hub.rotation.y = Math.atan2(-x, -z);
      const blades = group(hub);
      for (let i = 0; i < 4; i++) { const an = i * Math.PI / 2; part(blades, G3.box(0.12, 3.4, 0.08), '#5a3a28', [-Math.sin(an) * 1.7, Math.cos(an) * 1.7, 0], { rot: [0, 0, an] }); part(blades, G3.box(0.7, 2.6, 0.04), '#f4f0e0', [-Math.sin(an) * 2 + Math.cos(an) * 0.4, Math.cos(an) * 2 + Math.sin(an) * 0.4, 0], { rot: [0, 0, an] }); }
      extra.spin.push({ o: blades, axis: 'z', v: 1.3 });
    }
    plane('#bfe8f0', -14, 1);
    around(30, 12.6, 14, (x, z, i) => { if (i % 2) tree(near, x, z, 1.4 + seeded(i) * 1.2, key); }, 30);
  }
  if (key === 'sang') {
    plane('#8a603c', -7, 1);
    around(40, 15, 42, (x, z, i) => { const h = 3 + seeded(i) * 12; part(land, G3.cyl(1 + seeded(i + 1) * 1.4, 2 + seeded(i + 2) * 1.8, h, 7), i % 2 ? '#a06a48' : '#8a5438', [x, -7 + h / 2, z]); part(land, G3.cyl(1.2 + seeded(i + 1) * 1.5, 1.1 + seeded(i + 1) * 1.4, 0.5, 7), '#d8a870', [x, -7 + h, z]); }, 90);
    for (let k = 0; k < 5; k++) part(land, G3.box(18 - k * 3.4, 2, 18 - k * 3.4), k % 2 ? '#b8905c' : '#9a744a', [38, -6 + k * 2, -46]);
    part(land, G3.oct(1.6), '#ffc030', [38, 6, -46], { glow: true });
    glowSprite('#ffb81e', 11, root, 0.8).position.set(38, 6, -46);
  }
  if (key === 'barf') {
    plane('#dce6ff', -5, 1);
    around(44, 14, 34, (x, z, i) => tree(land, x, z, 3 + seeded(i) * 3.5, key), 40);
    around(18, 13.5, 28, (x, z, i) => crystal(land, x, -2, z, 2 + seeded(i) * 4, i % 2 ? '#9aa8ff' : '#8ae0ff'), 140);
    for (let i = 0; i < 26; i++) { const an = i / 26 * TAU; part(land, G3.cone(0.18, 0.7 + seeded(i) * 1.2, 5), '#dff4ff', [Math.cos(an) * (RADIUS + 1.2), -0.5 - seeded(i) * 0.5, Math.sin(an) * (RADIUS + 1.2)], { rot: [Math.PI, 0, 0] }); }
    glowSprite('#d8e0ff', 22, root, 0.9).position.set(30, 34, -50);
    part(land, G3.sph(4.2, 24, 18), '#f4f6ff', [30, 34, -50], { glow: true });
  }
  if (key === 'devil') {
    const lava = plane('#d81c08', -8, 1);
    extra.water = { mesh: lava, amp: 0.5, speed: 0.7 };
    around(40, 14, 38, (x, z, i) => { const h = 5 + seeded(i) * 14; part(land, G3.cone(0.8 + seeded(i + 1) * 1.8, h, 5), i % 2 ? '#1c060e' : '#2c0a14', [x, -8 + h / 2, z], { rot: [(seeded(i + 4) - 0.5) * 0.4, 0, (seeded(i + 5) - 0.5) * 0.4] }); if (i % 5 === 0) glowSprite('#ff2a08', 6, root, 0.6).position.set(x, -6, z); }, 17);
    around(16, 13, 15, (x, z) => { part(near, G3.sph(0.34, 10, 8), '#e8dcc8', [x, 0, z]); for (const s of [-1, 1]) { part(near, G3.sph(0.09, 8, 6), '#ff3a10', [x * 0.975 + s * 0.12, 0.05, z * 0.975], { glow: true }); part(near, G3.lock([x + s * 0.2, 0.2, z], [x + s * 0.6, 0.4, z], [x + s * 0.7, 0.7, z], [x + s * 0.55, 1, z], 0.09, 8, 5), '#5a1018'); } }, 77);
    /* throne */
    const t = group(root, 0, 0, -9.4);
    for (let k = 0; k < 3; k++) part(t, G3.box(5 - k * 1.1, 0.4, 2.8 - k * 0.5), k % 2 ? '#3a0c1a' : '#240810', [0, 0.2 + k * 0.4, 0]);
    part(t, G3.box(1.8, 3.4, 0.35), '#26081a', [0, 2.9, -0.8]);
    part(t, G3.box(1.2, 2.6, 0.1), '#7a0a1e', [0, 2.8, -0.58]);
    for (let i = -3; i <= 3; i++) part(t, G3.cone(0.16, 1.9 - Math.abs(i) * 0.32, 5), '#12040a', [i * 0.34, 5 - Math.abs(i) * 0.2, -0.8]);
    for (const s of [-1, 1]) { part(t, G3.box(0.35, 1.1, 1.2), '#2c0a14', [s * 1.05, 1.7, -0.2]); part(t, G3.sph(0.22, 10, 8), '#e8dcc8', [s * 1.05, 2.4, 0.35]); part(t, G3.oct(0.16), '#ff1438', [s * 1.05, 2.8, 0.35], { glow: true }); }
    finish(t, sceneryMat, inkMat);
    glowSprite('#ff1a2a', 30, root, 0.85).position.set(-28, 26, -52);
    part(land, G3.sph(4, 24, 18), '#16000a', [-27, 25.4, -50], { glow: true });
  }
  /* floating rocks */
  for (let i = 0; i < 22; i++) {
    const an = seeded(i + 2) * TAU, d = RADIUS + 5 + seeded(i + 11) * 16;
    const g = group(root, Math.cos(an) * d, -3 + seeded(i + 5) * 11, Math.sin(an) * d);
    part(g, G3.rock(0.3 + seeded(i + 3) * 1.1), cliff);
    if (key === 'barf') part(g, G3.cone(0.25, 0.9, 5), '#dff4ff', [0, 0.8, 0]);
    if (key === 'hawa') part(g, G3.sph(0.35 + seeded(i + 3) * 0.8, 8, 6), '#5aa858', [0, 0.4 + seeded(i + 3) * 0.5, 0], { scale: [1.2, 0.35, 1.2] });
    if (key === 'center' || key === 'devil') part(g, G3.oct(0.2), a.color, [0, 1 + seeded(i + 3), 0], { glow: true });
    extra.bob.push({ o: g, y: g.position.y, p: seeded(i + 7) * TAU, spin: 0.12 });
  }

  finish(near, sceneryMat, inkMat);
  finish(root, sceneryMat, null);
  extra.flameSprites = extra.flames.map(p => { const s = glowSprite(key === 'barf' ? '#6ac8ff' : key === 'devil' ? '#ff2a10' : '#ff8a1e', 1.4, root, 0.9); s.position.copy(p); return s; });
  return extra;
}

const WEATHER = {
  aatish: { color: '#ffa53a', vy: 1.6, from: 0 }, darya: { color: '#bff4ff', vy: 0.5, from: 0 }, hawa: { color: '#f4fff0', vy: -0.2, from: 3, wind: 5 },
  sang: { color: '#ffd890', vy: 0.2, from: 1, wind: 2.5 }, barf: { color: '#ffffff', vy: -1.5, from: 6, wind: 0.8 }, devil: { color: '#ff4a1a', vy: 1.4, from: 0 }, center: { color: '#8ab8ff', vy: 0.9, from: 0 },
};
let arena = null, arenaKey = '', skyDark = 0, darkTarget = 0, flameAt = 0;
function showArena(key, dark = 0) {
  if (!arenas[key]) arenas[key] = buildArena(key);
  for (const k in arenas) arenas[k].root.visible = k === key;
  arena = arenas[key]; arenaKey = key;
  const a = AREAS[key], U = skyMat.uniforms;
  U.c0.value.set(a.sky[0]); U.c1.value.set(a.sky[1]); U.c2.value.set(a.sky[2]); U.c3.value.set(a.sky[3]);
  U.cloudA.value.set(a.cloud[0]); U.cloudB.value.set(a.cloud[1]);
  U.stars.value = key === 'barf' || key === 'center' || key === 'devil' ? 1 : 0;
  U.aurora.value = key === 'barf' ? 1 : 0;
  scene.fog.color.set(a.sky[2]).lerp(new THREE.Color(a.sky[1]), 0.5);
  rimColor.value.set(key === 'center' ? '#8ab8ff' : a.color);
  skyDark = darkTarget = dark;
}
const dayFog = new THREE.Color(), nightFog = new THREE.Color(0x12041c);
function updateArena(dt, time) {
  if (!arena) return;
  skyDark = lerp(skyDark, darkTarget, 1 - Math.exp(-dt * 1.5));
  skyMat.uniforms.time.value = time; skyMat.uniforms.dark.value = skyDark;
  const a = AREAS[arenaKey];
  dayFog.set(a.sky[2]).lerp(new THREE.Color(a.sky[1]), 0.5);
  scene.fog.color.copy(dayFog).lerp(nightFog, skyDark);
  hemi.intensity = 1.5 - skyDark * 0.75; sunLight.intensity = 2.1 - skyDark * 1.15; backLight.intensity = 1.1 + skyDark * 1.1;
  for (const s of arena.spin) s.o.rotation[s.axis] += s.v * dt;
  for (const b of arena.bob) { b.o.position.y = b.y + Math.sin(time * 0.5 + b.p) * 0.6; if (b.spin) b.o.rotation.y += b.spin * dt; }
  if (arena.water) {
    const w = arena.water, pos = w.mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(time * w.speed + pos.getX(i) * 0.22) * Math.cos(time * w.speed * 0.7 + pos.getY(i) * 0.19) * w.amp);
    pos.needsUpdate = true;
  }
  arena.flameSprites.forEach((s, i) => s.scale.setScalar(1.3 + Math.sin(time * 11 + i * 2) * 0.25));
  flameAt -= dt;
  if (flameAt <= 0 && arena.flames.length) {
    flameAt = 0.05;
    const p = pick(arena.flames);
    mote(p.clone().add(jitter(0.15)), V(rand(-0.2, 0.2), rand(0.8, 1.8), rand(-0.2, 0.2)), arenaKey === 'barf' ? '#8ad8ff' : arenaKey === 'devil' ? '#ff3a10' : '#ffa53a', 0.2, 0.6);
  }
  if (arena.smoke && Math.random() < dt * 14) mote(arena.smoke.clone().add(jitter(2)), V(rand(-1, 1), rand(3, 6), rand(-1, 1)), '#ff5a10', rand(1, 2.6), 2);
  const w = WEATHER[arenaKey];
  if (Math.random() < dt * 55) mote(V(rand(-RADIUS, RADIUS), w.from + rand(0, 2), rand(-RADIUS, RADIUS)), V((w.wind || 0) + rand(-0.4, 0.4), w.vy * rand(0.6, 1.4), rand(-0.4, 0.4)), w.color, rand(0.05, 0.15), rand(1.4, 3.2));
  if (skyDark > 0.55 && Math.random() < dt * 0.9) { const an = rand(0, TAU); bolt(V(Math.cos(an) * 40, 34, Math.sin(an) * 40), V(Math.cos(an) * 36, -2, Math.sin(an) * 36), '#ff3a5a', 0.25, 0.12); }
}
