'use strict';
/* Motion graphics: bloom and distortion pass, energy shaders, cinematic ultimates */

/* ================= post processing ================= */
const FXP = { zoom: 0, zoomT: 0, aberr: 0, dim: 0, dimT: 0, mono: 0, waves: [], focus: null, calm: false };
const post = (() => {
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quadScene.add(quad);
  const vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (uniforms, frag) => new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: 'varying vec2 vUv;\n' + frag, depthTest: false, depthWrite: false });
  const bright = pass({ map: { value: null } }, `uniform sampler2D map;
    void main(){ vec3 c = texture2D(map, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(0.95, 2.1, l), 1.0); }`);
  const blur = pass({ map: { value: null }, step: { value: new THREE.Vector2() } }, `uniform sampler2D map; uniform vec2 step;
    void main(){ vec3 c = texture2D(map, vUv).rgb * 0.227;
      c += (texture2D(map, vUv + step*1.385).rgb + texture2D(map, vUv - step*1.385).rgb) * 0.316;
      c += (texture2D(map, vUv + step*3.231).rgb + texture2D(map, vUv - step*3.231).rgb) * 0.07;
      gl_FragColor = vec4(c, 1.0); }`);
  const final = pass({ map: { value: null }, glowA: { value: null }, glowB: { value: null }, zoom: { value: 0 }, aberr: { value: 0 }, dim: { value: 0 }, mono: { value: 0 }, aspect: { value: 1.7 }, center: { value: new THREE.Vector2(0.5, 0.5) }, waves: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, tint: { value: new THREE.Color(1, 1, 1) } },
    `uniform sampler2D map, glowA, glowB; uniform float zoom, aberr, dim, mono, aspect; uniform vec2 center; uniform vec4 waves[4]; uniform vec3 tint;
    void main(){
      vec2 uv = vUv;
      for (int i = 0; i < 4; i++) {
        vec4 w = waves[i];
        if (w.w <= 0.0) continue;
        vec2 d = (uv - w.xy) * vec2(aspect, 1.0); float r = length(d);
        float band = 1.0 - smoothstep(0.0, 0.09, abs(r - w.z));
        uv -= normalize(d + 0.0001) / vec2(aspect, 1.0) * band * w.w;
      }
      vec2 off = (uv - center);
      vec3 col = vec3(texture2D(map, uv + off*aberr).r, texture2D(map, uv).g, texture2D(map, uv - off*aberr).b);
      if (zoom > 0.001) {
        vec3 sum = col;
        for (int i = 1; i < 8; i++) sum += texture2D(map, uv - off * zoom * float(i) / 7.0).rgb;
        col = mix(col, sum / 8.0, smoothstep(0.02, 0.35, length(off)));
      }
      col += min(texture2D(glowA, uv).rgb * 0.4 + texture2D(glowB, uv).rgb * 0.45, vec3(0.55));
      float lum = dot(col, vec3(0.3, 0.55, 0.15));
      col *= 1.0 - dim * (1.0 - smoothstep(0.35, 0.9, lum));
      col *= 1.0 - smoothstep(0.45, 0.95, length((vUv - 0.5) * vec2(1.1, 1.0))) * (0.28 + dim * 0.4);
      if (mono > 0.5) { float k = smoothstep(0.3, 0.42, lum); col = mix(vec3(0.02), tint * 1.1, mono > 1.5 ? 1.0 - k : k); }
      /* soft shoulder keeps big energy readable instead of flat white */
      col = mix(col, 1.0 - 0.18 * exp(-(col - 0.82) / 0.18), step(0.82, col));
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`);
  let main, small = [], size = '';
  function fit() {
    const w = Math.round(SW * renderer.getPixelRatio()), h = Math.round(SH * renderer.getPixelRatio());
    if (size === w + 'x' + h) return;
    size = w + 'x' + h;
    main?.dispose(); small.forEach(t => t.dispose());
    const make = (x, y, extra = {}) => new THREE.WebGLRenderTarget(Math.max(4, x | 0), Math.max(4, y | 0), { type: THREE.HalfFloatType, ...extra });
    main = make(w, h, { samples: 2 });
    small = [make(w / 4, h / 4), make(w / 4, h / 4), make(w / 10, h / 10), make(w / 10, h / 10)];
  }
  const draw = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quadScene, quadCam); };
  function soften(src, a, b) {
    blur.uniforms.map.value = src.texture; blur.uniforms.step.value.set(1 / a.width, 0); draw(blur, b);
    blur.uniforms.map.value = b.texture; blur.uniforms.step.value.set(0, 1 / a.height); draw(blur, a);
  }
  return () => {
    fit();
    renderer.setRenderTarget(main); renderer.render(scene, camera);
    bright.uniforms.map.value = main.texture; draw(bright, small[0]);
    soften(small[0], small[0], small[1]);
    soften(small[0], small[2], small[3]);
    soften(small[2], small[2], small[3]);
    const U = final.uniforms;
    U.map.value = main.texture; U.glowA.value = small[0].texture; U.glowB.value = small[2].texture;
    U.zoom.value = FXP.zoom; U.aberr.value = FXP.aberr; U.dim.value = FXP.dim; U.mono.value = FXP.mono; U.aspect.value = SW / SH;
    U.center.value.set(0.5, 0.5);
    if (FXP.focus) { const p = FXP.focus.clone().project(camera); if (p.z < 1) U.center.value.set(clamp((p.x + 1) / 2, 0, 1), clamp((p.y + 1) / 2, 0, 1)); }
    for (let i = 0; i < 4; i++) {
      const w = FXP.waves[i], v = U.waves.value[i];
      if (!w) { v.w = 0; continue; }
      const p = w.pos.clone().project(camera);
      v.set((p.x + 1) / 2, (p.y + 1) / 2, w.t * w.speed, p.z < 1 ? w.power * (1 - w.t / w.life) : 0);
    }
    draw(final, null);
  };
})();
/* ripple the screen outward from a point in the world */
function shockwave(pos, power = 0.05, speed = 1.3, life = 0.6) {
  FXP.waves.unshift({ pos: pos.clone(), power, speed, life, t: 0 });
  FXP.waves.length = Math.min(4, FXP.waves.length);
}
function updatePost(raw) {
  for (const w of FXP.waves) w.t += raw;
  FXP.waves = FXP.waves.filter(w => w.t < w.life);
  FXP.zoom = lerp(FXP.zoom, FXP.zoomT, 1 - Math.exp(-9 * raw));
  FXP.zoomT *= Math.pow(0.04, raw);
  FXP.aberr = Math.min(0.025, G.shake * 0.012 + FXP.zoom * 0.08);
  FXP.dim = lerp(FXP.dim, FXP.dimT, 1 - Math.exp(-6 * raw));
  /* at most two flips per impact; N switches them off entirely */
  FXP.mono = FXP.calm || G.impact <= 0 ? 0 : G.impact > 0.09 ? 2 : 1;
}

/* ================= energy shader: licking flames of any colour ================= */
function energyMat(color, o = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, color: { value: new THREE.Color(color) }, alpha: { value: o.alpha ?? 1 }, flow: { value: o.flow ?? 2 }, cut: { value: o.cut ?? 0.45 }, scaleU: { value: o.u ?? 7 }, scaleV: { value: o.v ?? 3 }, topFade: { value: o.topFade ?? 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float time, alpha, flow, cut, scaleU, scaleV, topFade; uniform vec3 color;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p, float wrap){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float x0=mod(i.x,wrap), x1=mod(i.x+1.0,wrap);
        return mix(mix(h(vec2(x0,i.y)),h(vec2(x1,i.y)),f.x), mix(h(vec2(x0,i.y+1.0)),h(vec2(x1,i.y+1.0)),f.x), f.y); }
      void main(){
        vec2 p = vec2(vUv.x*scaleU, vUv.y*scaleV - time*flow);
        float v = n(p, scaleU)*0.65 + n(p*2.0 + vec2(3.0, -time*flow), scaleU*2.0)*0.35;
        float fade = (1.0 - smoothstep(0.35, 1.0, vUv.y)*topFade) * smoothstep(0.0, 0.06, vUv.y + (1.0-topFade));
        float band = smoothstep(cut, cut+0.12, v);
        float core = smoothstep(cut+0.2, cut+0.3, v);
        gl_FragColor = vec4(color*(0.85 + core*0.7) + core*0.25, (band*0.55 + core*0.25) * fade * alpha);
      }`,
  });
}
const energyMesh = (geo, color, o) => new THREE.Mesh(geo, energyMat(color, o));
const tickEnergy = (obj, t) => obj.traverse(m => { if (m.material?.uniforms?.time) m.material.uniforms.time.value = t; });
const after = (sec, fn) => addFx(sec, new THREE.Group(), null, fn);

/* flaming aura that wraps a fighter */
function auraPillar(f, color, life, size = 1) {
  const g = new THREE.Group();
  const inner = energyMesh(new THREE.CylinderGeometry(1.05, 0.75, 0.7, 36, 1, true), color, { flow: 3.4, u: 9, v: 2.6, cut: 0.52, alpha: 0.6 });
  const outer = energyMesh(new THREE.CylinderGeometry(1.7, 1.25, 0.45, 40, 1, true), color, { flow: 2.1, cut: 0.6, u: 11, v: 3, alpha: 0.4 });
  inner.position.y = 0.35; outer.position.y = 0.22;
  g.add(inner, outer);
  addFx(life, g, (o, k, dt, el) => {
    o.position.set(f.x, f.y, f.z);
    const s = size * f.scale * Math.min(1, el * 5) * Math.min(1, (1 - k) * 4);
    o.scale.set(s, s * (1 + Math.sin(el * 30) * 0.06), s);
    o.rotation.y += dt * 2;
    tickEnergy(o, el);
  });
}
/* streaks of power rushing into a point */
function converge(f, color, life) {
  const g = new THREE.Group(), mat = addMat(color, 0.95), white = addMat('#ffffff', 0.95), list = [];
  for (let i = 0; i < 70; i++) {
    const m = new THREE.Mesh(G3.cyl(0.002, 0.035, 1, 4), i % 4 ? mat : white);
    const d = V(rand(-1, 1), rand(-0.35, 1), rand(-1, 1)).normalize();
    m.quaternion.setFromUnitVectors(UP, d);
    g.add(m); list.push({ m, d, r: rand(1, 9), v: rand(9, 17) });
  }
  addFx(life, g, (o, k, dt) => {
    o.position.set(f.x, f.y + 1.2 * f.scale, f.z);
    for (const s of list) {
      s.r -= s.v * dt;
      if (s.r < 0.3) s.r = rand(5, 9);
      s.m.position.copy(s.d).multiplyScalar(s.r);
      s.m.scale.set(1, 0.5 + s.r * 0.22, 1);
    }
  });
}
/* stones tearing loose from the ground and hanging in the air */
function levitate(f, color, life) {
  const g = new THREE.Group(), mat = new THREE.MeshToonMaterial({ color: '#4a3a56', gradientMap: ramp, emissive: new THREE.Color(color), emissiveIntensity: 0.25 }), list = [];
  for (let i = 0; i < 22; i++) {
    const m = new THREE.Mesh(G3.rock(rand(0.07, 0.3)), mat);
    const a = rand(0, TAU), r = rand(1.2, 4.5);
    g.add(m); list.push({ m, a, r, top: rand(0.7, 3.4), v: rand(0.7, 1.6), spin: jitter(4) });
  }
  addFx(life, g, (o, k, dt, el) => {
    o.position.set(f.x, 0, f.z);
    for (const s of list) {
      const rise = easeOut(clamp(el * s.v * 0.8, 0, 1)), fling = Math.max(0, el - life + 0.35) * 22;
      s.m.position.set(Math.cos(s.a) * (s.r + fling), s.top * rise + Math.sin(el * 7 + s.a) * 0.08, Math.sin(s.a) * (s.r + fling));
      s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt;
    }
  });
}
const crackCache = {};
function crackTexture(color) {
  if (crackCache[color]) return crackCache[color];
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  g.lineCap = 'round'; g.shadowColor = color; g.shadowBlur = 18;
  for (let i = 0; i < 18; i++) {
    let a = i / 18 * TAU + rand(-0.15, 0.15), r = 20, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r, w = rand(7, 14);
    while (r < rand(150, 250)) {
      g.beginPath(); g.moveTo(x, y);
      r += rand(20, 42); a += rand(-0.25, 0.25); x = 256 + Math.cos(a) * r; y = 256 + Math.sin(a) * r;
      g.lineTo(x, y); g.strokeStyle = color; g.lineWidth = w; g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.3; g.stroke();
      if (Math.random() < 0.35) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-40, 40), y + rand(-40, 40)); g.strokeStyle = color; g.lineWidth = w * 0.4; g.stroke(); }
      w = Math.max(1.5, w * 0.8);
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return (crackCache[color] = t);
}
function cracks(x, z, color, size, life = 3.5) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: crackTexture(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.set(-Math.PI / 2, 0, rand(0, TAU)); m.position.set(x, 0.045 + Math.random() * 0.01, z);
  addFx(life, m, (o, k, dt, el) => { o.scale.setScalar(size * easeOut(clamp(el * 6, 0, 1))); o.material.opacity = Math.min(1, (1 - k) * 2); });
}
/* column of light from the ground to the sky */
function skyPillar(x, z, color, radius, life) {
  const g = new THREE.Group();
  const shell = energyMesh(new THREE.CylinderGeometry(radius, radius, 30, 30, 1, true), color, { flow: 5, u: 10, v: 9, topFade: 0.3, cut: 0.38 });
  const core = new THREE.Mesh(G3.cyl(radius * 0.45, radius * 0.45, 30, 20, true), addMat('#ffffff', 0.35));
  shell.position.y = core.position.y = 15;
  g.add(shell, core); g.position.set(x, 0, z);
  addFx(life, g, (o, k, dt, el) => {
    const s = easeOut(clamp(el * 7, 0, 1)) * Math.min(1, (1 - k) * 3);
    o.scale.set(s, 1, s); o.rotation.y += dt * 3; tickEnergy(o, el);
  });
}
/* the big one */
function megaBlast(x, z, color, second = '#ffffff', size = 1) {
  const at = V(x, 1.1, z);
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const dome = energyMesh(new THREE.SphereGeometry(1, 40, 24), color, { flow: 2.6, u: 12, v: 5, topFade: 0, cut: 0.34 });
  const core = new THREE.Mesh(G3.sph(1, 28, 18), addMat(second, 0.45));
  const flare = glowSprite(color, 1, g, 0.55); flare.position.y = 1;
  g.add(dome, core);
  addFx(1.15, g, (o, k, dt, el) => {
    const q = 1 - Math.pow(1 - k, 4);
    dome.scale.setScalar((0.5 + q * 6.2) * size); core.scale.setScalar((0.4 + q * 3) * size * (1 - k));
    dome.material.uniforms.alpha.value = Math.pow(1 - k, 0.8); core.material.opacity = 0.45 * (1 - k);
    flare.scale.setScalar((3 + q * 11) * size); flare.material.opacity = 0.55 * (1 - k);
    tickEnergy(o, el);
  });
  for (let i = 0; i < 3; i++) after(i * 0.09, () => { ring(V(x, 0.12 + i * 0.1, z), i % 2 ? second : color, (7 + i * 3.5) * size, 0.7, true); });
  ring(at, '#ffffff', 6 * size, 0.45);
  shockwave(at, 0.075, 1.5, 0.75);
  skyPillar(x, z, color, 0.9 * size, 1.3);
  cracks(x, z, color, 11 * size);
  /* debris and smoke */
  const rocks = new THREE.Group(), mat = new THREE.MeshToonMaterial({ color: '#3a2c48', gradientMap: ramp }), list = [];
  for (let i = 0; i < 34; i++) { const m = new THREE.Mesh(G3.rock(rand(0.08, 0.34)), mat); m.position.set(x, 0.3, z); rocks.add(m); const a = rand(0, TAU), s = rand(3, 13) * size; list.push({ m, v: V(Math.cos(a) * s, rand(4, 15), Math.sin(a) * s), spin: jitter(9) }); }
  addFx(1.8, rocks, (o, k, dt) => {
    for (const p of list) { p.v.y -= 19 * dt; p.m.position.addScaledVector(p.v, dt); if (p.m.position.y < 0.1) { p.m.position.y = 0.1; p.v.multiplyScalar(0.5); p.v.y = Math.abs(p.v.y); } p.m.rotation.x += p.spin.x * dt; p.m.rotation.z += p.spin.z * dt; p.m.scale.setScalar(Math.min(1, (1 - k) * 3)); }
  });
  const smoke = new THREE.Group(), puffs = [];
  for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('#2a1c34'), transparent: true, depthWrite: false, opacity: 0.7 })); const a = i / 18 * TAU; s.position.set(x, 0.6, z); smoke.add(s); puffs.push({ s, vx: Math.cos(a) * rand(3, 8) * size, vz: Math.sin(a) * rand(3, 8) * size, vy: rand(0.3, 2.4) }); }
  addFx(2, smoke, (o, k, dt) => { for (const p of puffs) { p.s.position.x += p.vx * dt * (1 - k); p.s.position.z += p.vz * dt * (1 - k); p.s.position.y += p.vy * dt; p.s.scale.setScalar(1.4 + k * 4.5 * size); p.s.material.opacity = 0.62 * (1 - k); } });
  burst(at, color, 70, 15 * size, 0.85, 7); burst(at, second, 40, 10 * size, 0.55, 3);
  for (let i = 0; i < 7; i++) bolt(V(x + rand(-9, 9), 22, z + rand(-9, 9)), V(x + rand(-1, 1), 0, z + rand(-1, 1)), color, 0.45, 0.14);
}

/* ================= cinematic ultimate ================= */
const COLORS = {
  aatish: ['#ff5a0a', '#ffd23a'], darya: ['#12a8ff', '#c8f8ff'], hawa: ['#1ee890', '#eafff4'], sang: ['#ff9a10', '#ffe090'],
  barf: ['#8a6aff', '#e4dcff'], noor: ['#2ab8ff', '#fff2b0'], zalmat: ['#ff0a30', '#ff9a3a'],
};
const ULT = { on: false, hold: false, t: 0, f: null, tally: 0, tallyT: 0, name: '', color: '#fff' };

function beginUltimate(f) {
  const key = f.special, [c1] = COLORS[key];
  const boss = f.battle.boss;
  const aim = (f.aim && f.aim.state !== 'down' ? f.aim : null) || boss || nearest(f);
  if (aim) { f.aim = aim; f.yaw = yawTo(f, aim); }
  Object.assign(ULT, { on: true, hold: true, t: 0, f, aim, phase: 0, tally: 0, tallyT: 0, name: POWERS[key].name, color: c1, before: aim ? aim.hp : 0 });
  setState(f, 'charge'); f.vx = f.vz = 0; f.invuln = 6; f.face = 'shout';
  AudioSys.sfx('riser'); AudioSys.duck(0.4, 1.7);
  FXP.focus = V(f.x, f.y + 1.2, f.z);
  auraPillar(f, c1, 2.2, 1.05); converge(f, c1, 1.55); levitate(f, c1, 1.75);
  cracks(f.x, f.z, c1, 7, 3);
  ring(V(f.x, 0.1, f.z), c1, 5, 0.6, true); shockwave(V(f.x, 1, f.z), 0.035, 1.1);
}
function updateUltimate(dt) {
  const U = ULT, f = U.f;
  if (!U.on) return;
  if (!G.scene?.battle || G.scene.battle !== f.battle) { endUltimate(); return; }
  U.t += dt; U.tallyT -= dt;
  const [c1, c2] = COLORS[f.special];
  const fx = Math.cos(f.yaw), fz = -Math.sin(f.yaw), s = f.scale;
  const focus = V(f.x, f.y + 1.35 * s, f.z);
  const aim = U.aim || { x: f.x + fx * 7, z: f.z + fz * 7 };
  const dist = clamp(Math.hypot(aim.x - f.x, aim.z - f.z), 4, 18);
  if (U.hold) {
    /* 1: low sweeping close-up while the power gathers */
    FXP.dimT = 0.62; FXP.focus = focus;
    FXP.zoomT = Math.max(FXP.zoomT, 0.03 + U.t * 0.05);
    G.shake = Math.max(G.shake, 0.05 + U.t * 0.14);
    G.speed = 0.35;
    const a = Math.atan2(fz, fx) - 1.15 + U.t * 1.0, r = 3.6 - U.t * 0.9;
    setShot(() => [V(f.x + Math.cos(a) * r, 0.45 + U.t * 0.55, f.z + Math.sin(a) * r), focus], false, 14);
    if (Math.random() < dt * 22) bolt(focus.clone().add(jitter(2.6)), focus, c2, 0.12, 0.035);
    if (U.phase === 0 && U.t > 0.75) { U.phase = 1; cutIn(f.look, U.name, c1, false); }
    if (U.phase === 1 && !G.cut && U.t > 1.0) {
      /* 2: release */
      U.phase = 2; U.hold = false; U.t = 0;
      G.impact = 0.16; doFlash(0.35, c2); G.shake = 1.1; FXP.zoomT = 0.2; shockwave(focus, 0.08, 1.7, 0.7);
      ring(V(f.x, 0.1, f.z), c1, 11, 0.7, true); burst(focus, c1, 60, 12, 0.6, 2);
      AudioSys.sfx('drop'); AudioSys.sfx('beam');
      setState(f, 'ult'); f.t = 0.46; f.face = 'shout';
      U.title = 0;
    }
  } else {
    U.title += dt;
    FXP.dimT = 0.4; G.speed = U.t < 0.6 ? 0.45 : 0.12;
    const mid = V(f.x + fx * dist * 0.5, 1.7, f.z + fz * dist * 0.5), end = V(f.x + fx * dist, 1.2, f.z + fz * dist);
    FXP.focus = end;
    const side = V(-fz, 0, fx);
    if (U.t < 0.75) setShot(() => [V(f.x - fx * (3.2 - U.t) , 2.3, f.z - fz * (3.2 - U.t)).addScaledVector(side, 1.9), end], U.phase === 2, 12);
    else if (U.t < 1.9) setShot(() => [mid.clone().addScaledVector(side, dist * 0.62 + 5).add(V(-fx * 1.5, 1.4 + (U.t - 0.75), -fz * 1.5)), mid], U.phase === 3, 7);
    else setShot(t => { const a = Math.atan2(side.z, side.x) + (U.t - 1.9) * 0.7; return [V(end.x + Math.cos(a) * 12, 4.6, end.z + Math.sin(a) * 12), V(end.x, 2.2, end.z)]; }, false, 6);
    if (U.phase === 2) U.phase = 3; else if (U.phase === 3 && U.t >= 0.75) { U.phase = 4; AudioSys.sfx('whoosh'); }
    /* 3: the finishing blow */
    if (U.phase === 4 && U.t > 1.65) {
      U.phase = 5;
      const t = U.aim, x = t ? t.x : end.x, z = t ? t.z : end.z;
      megaBlast(x, z, c1, c2, 1.05);
      G.impact = 0.16; G.hitstop = 0.16; slowMo(0.25, 0.9); G.shake = 1.5; FXP.zoomT = 0.24; doFlash(0.45, c2);
      AudioSys.sfx('drop'); AudioSys.sfx('explosion'); AudioSys.sfx('thunder');
      blastArea(f, x, z, 4.2, 38, { heavy: true, kb: 12, lift: 8 });
    }
    if (U.phase === 5 && U.t > 2.9) endUltimate();
  }
}
function endUltimate() {
  const f = ULT.f;
  ULT.on = ULT.hold = false; FXP.dimT = 0; G.speed = 0; FXP.focus = null;
  if (f) { f.face = null; f.invuln = 0.6; if (f.state === 'charge') setState(f, 'idle'); }
  if (G.scene?.battle === f?.battle && !f.battle.frozen) { cam.shot = null; cam.yaw = Math.atan2(-Math.sin(f.yaw), Math.cos(f.yaw)); }
}
/* name slam and running damage total */
function ultimateHud() {
  const U = ULT;
  if (U.on && !U.hold && U.title < 1.15) {
    const k = easeOut(clamp(U.title / 0.16, 0, 1)), a = clamp((1.15 - U.title) * 4, 0, 1);
    u.save(); u.globalAlpha = a; u.translate(vw / 2, vh * 0.78); u.rotate(-0.05); u.scale(3 - k * 2, 3 - k * 2);
    poly(u, [[-vw, -52], [vw, -66], [vw, 22], [-vw, 36]], '#08020ec0');
    txt(U.name + '!!', 6, 12, 86, U.color); txt(U.name + '!!', 0, 7, 86, '#ffffff');
    u.restore();
  }
  if (U.tally > 0 && (U.on || U.tallyT > 0)) {
    const pop = 1 + Math.max(0, U.tallyT - 1.7) * 1.2;
    u.globalAlpha = U.on ? 1 : clamp(U.tallyT, 0, 1);
    txt(String(Math.round(U.tally * 10)), vw - 60, vh * 0.4, 74 * pop, '#ffd23a', 'right');
    txt('TOTAL DAMAGE', vw - 62, vh * 0.4 + 36, 24, '#ffffff', 'right');
    u.globalAlpha = 1;
  }
}

/* ================= every power turned up ================= */
const baseCast = {};
for (const key in POWERS) if (key !== 'zalmat') baseCast[key] = POWERS[key].cast;
function extras(key, f, t) {
  const a = aim(f, t), [c1, c2] = COLORS[key], side = { x: -a.z, z: a.x };
  const spot = (d, off = 0) => [f.x + a.x * d + side.x * off, f.z + a.z * d + side.z * off];
  auraPillar(f, c1, 1.7, 0.85);
  for (let i = 0; i < 4; i++) after(i * 0.13, () => { ring(V(f.x + a.x * (1 + i * 0.5), 1.4, f.z + a.z * (1 + i * 0.5)), i % 2 ? c2 : c1, 2.4 + i * 0.5, 0.35); shockwave(V(f.x, 1.4, f.z), 0.02, 1.4, 0.4); });
  if (key === 'aatish') {
    after(0.18, () => baseCast.aatish(f, t));
    for (let i = 1; i <= 6; i++) after(0.25 + i * 0.13, () => { const [x, z] = spot(i * a.d / 5, (i % 2 ? 1 : -1) * 1.5); skyPillar(x, z, '#ff5a0a', 0.55, 0.7); burst(V(x, 0.3, z), '#ffa51e', 22, 7, 0.55, 5); cracks(x, z, '#ff5a0a', 3.4, 2); shake(0.35); AudioSys.sfx('heavy'); });
  }
  if (key === 'darya') {
    after(0.55, () => baseCast.darya(f, t));
    after(1.0, () => { skyPillar(a.tx, a.tz, '#12a8ff', 1.7, 1.1); shockwave(V(a.tx, 1, a.tz), 0.06); for (let i = 0; i < 4; i++) after(i * 0.1, () => burst(V(a.tx, 1 + i, a.tz), '#c8f8ff', 40, 9, 0.5, 11)); });
  }
  if (key === 'hawa') {
    const g = new THREE.Group();
    for (const [r1, r2, c, flow] of [[3.6, 0.4, c1, 3], [2.6, 0.2, '#ffffff', 5], [4.6, 0.9, c1, 2]]) { const m = energyMesh(new THREE.CylinderGeometry(r1, r2, 10, 36, 1, true), c, { flow, u: 6, v: 5, cut: 0.5, topFade: 0.5 }); m.position.y = 5; g.add(m); }
    g.position.set(a.tx, 0, a.tz);
    after(0.5, () => addFx(1.35, g, (o, k, dt, el) => { const s = easeOut(clamp(el * 3, 0, 1)) * Math.min(1, (1 - k) * 4); o.scale.set(s, s, s); o.children.forEach((m, i) => (m.rotation.y -= dt * (9 + i * 4))); tickEnergy(o, el); for (let i = 0; i < 3; i++) { const an = el * 11 + rand(0, TAU), r = rand(1, 4); mote(V(o.position.x + Math.cos(an) * r, rand(0, 8), o.position.z + Math.sin(an) * r), V(-Math.sin(an) * 12, 4, Math.cos(an) * 12), pick([c1, c2]), 0.35, 0.35); } }));
  }
  if (key === 'sang') {
    after(0.2, () => { for (const off of [-0.45, 0.45]) { const yaw = f.yaw; f.yaw = yaw + off; baseCast.sang(f, null); f.yaw = yaw; } });
    after(0.95, () => {
      const g = new THREE.Group(), mat = celMaterial();
      part(g, G3.cone(1.8, 7.5, 7), '#a8784a', [0, 3.75, 0]);
      for (let i = 0; i < 7; i++) { const an = i / 7 * TAU, h = 2.4 + seeded(i) * 2.4; part(g, G3.cone(h * 0.2, h, 6), i % 2 ? '#8a5c38' : '#c89a64', [Math.cos(an) * 1.5, h * 0.45, Math.sin(an) * 1.5], { rot: [Math.sin(an) * 0.4, 0, -Math.cos(an) * 0.4] }); part(g, G3.oct(0.16), '#ffc83a', [Math.cos(an) * 1.2, 1.6 + seeded(i + 3), Math.sin(an) * 1.2], { glow: true }); }
      finish(g, mat, inkThick);
      g.position.set(a.tx, -7.5, a.tz);
      addFx(1.5, g, (o, k, dt, el) => (o.position.y = -7.5 * (1 - easeOut(clamp(el * 7, 0, 1))) - Math.max(0, el - 1.1) * 18));
      shake(1); shockwave(V(a.tx, 0.5, a.tz), 0.07); burst(V(a.tx, 0.4, a.tz), '#d8a05a', 60, 11, 0.7, 10);
    });
  }
  if (key === 'barf') {
    after(0.9, () => {
      const g = new THREE.Group(), ice = new THREE.MeshBasicMaterial({ color: '#b8c4ff', transparent: true, opacity: 0.82, blending: THREE.AdditiveBlending, depthWrite: false }), list = [];
      for (let i = 0; i < 18; i++) { const an = i / 18 * TAU * (i < 12 ? 1.5 : 1), tilt = i < 12 ? 0.75 : 0.25, len = i < 12 ? 3.6 : 5.6; const m = new THREE.Mesh(G3.oct(0.5), ice); const d = V(Math.cos(an) * Math.sin(tilt), Math.cos(tilt), Math.sin(an) * Math.sin(tilt)); m.quaternion.setFromUnitVectors(UP, d); g.add(m); list.push({ m, d, len }); }
      g.position.set(a.tx, 0, a.tz);
      let broke = false;
      addFx(1.1, g, (o, k, dt, el) => {
        const s = easeOut(clamp(el * 6, 0, 1));
        for (const p of list) { p.m.scale.set(s * 0.9, p.len * s, s * 0.9); p.m.position.copy(p.d).multiplyScalar(p.len * 0.45 * s); }
        if (!broke && el > 0.75) { broke = true; o.visible = false; burst(V(a.tx, 2, a.tz), '#e4dcff', 90, 13, 0.55, 9); shockwave(V(a.tx, 2, a.tz), 0.06); AudioSys.sfx('parry'); }
      });
      shake(0.7); AudioSys.sfx('heavy');
    });
  }
  if (key === 'noor') {
    /* five spirits of the heroes coil around the beam */
    const g = new THREE.Group(), coils = FIVE.map(c => { const m = new THREE.Mesh(new THREE.BufferGeometry(), addMat(c, 0.95)); g.add(m); return m; });
    const gate = [1.7, 2.3, 3].map((r, i) => { const m = new THREE.Mesh(G3.tor(r, 0.05, 72), addMat(i === 1 ? c2 : c1, 0.9)); g.add(m); return m; });
    let redraw = 0;
    addFx(1.75, g, (o, k, dt, el) => {
      const dir = V(Math.cos(f.yaw), 0, -Math.sin(f.yaw)), right = V(-dir.z, 0, dir.x), from = V(f.x, f.y + 1.35 * f.scale, f.z).addScaledVector(dir, 0.8);
      const open = Math.min(1, k * 6) * Math.min(1, (1 - k) * 5);
      gate.forEach((m, i) => { m.position.copy(from).addScaledVector(dir, -0.9 - i * 0.12); m.lookAt(m.position.clone().add(dir)); m.rotation.z = el * (i % 2 ? -3 : 2.2); m.scale.setScalar(open); });
      if ((redraw -= dt) > 0) return;
      redraw = 0.045;
      coils.forEach((m, i) => {
        const pts = [];
        for (let j = 0; j <= 26; j++) { const d = j * 0.7, an = d * 0.85 - el * 13 + i * TAU / 5, r = (0.25 + Math.min(1.35, d * 0.28)) * open; pts.push(from.clone().addScaledVector(dir, d).addScaledVector(right, Math.cos(an) * r).add(V(0, Math.sin(an) * r, 0))); }
        m.geometry.dispose();
        m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.085 * open + 0.01, 5);
      });
    });
    for (let i = 0; i < 5; i++) after(i * 0.12, () => { const an = Math.PI * (0.15 + i * 0.175); const p = V(f.x - a.x * 1.6 + side.x * Math.cos(an) * 3.2, 0.8 + Math.sin(an) * 3.4, f.z - a.z * 1.6 + side.z * Math.cos(an) * 3.2); const s = glowSprite(FIVE[i], 2.2, new THREE.Group()); const g2 = s.parent; g2.position.copy(p); addFx(1.2, g2, (o, k) => { s.scale.setScalar(2.2 + Math.sin(k * 40) * 0.3); s.material.opacity = Math.min(1, (1 - k) * 3); }); bolt(p, V(f.x, 1.5, f.z), FIVE[i], 0.5, 0.09); ring(p, FIVE[i], 1.6, 0.4); AudioSys.sfx('energy'); });
  }
}
for (const key in baseCast) {
  POWERS[key].cast = (f, t) => {
    if (key === 'noor' || key === 'aatish' || key === 'hawa' || key === 'barf') baseCast[key](f, t);
    if (key === 'darya') baseCast.darya(f, t);
    if (key === 'sang') baseCast.sang(f, t);
    extras(key, f, t);
  };
}
addEventListener('keydown', e => { if (e.code === 'KeyN' && !e.repeat) { FXP.calm = !FXP.calm; banner(FXP.calm ? 'FLASH KAM' : 'FLASH NORMAL', '', '#bfe8ff', 1); } });
