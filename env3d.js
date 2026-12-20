'use strict';
// Omgevingen voor de 3D-wandeling: lucht, wolken, zon/manen, sterren en een horizon met bos, bergen, skyline enz. per planeet.
const ENV3D = (function () {
  const CENTER = (typeof WORLD !== 'undefined' ? WORLD : 40) / 2;
  let scene, amb, sun, far, env = null, skyG = null, root = null, clouds = null, embers = null, cur = null;
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  // vaste "willekeur" zodat een planeet er elke keer hetzelfde uitziet
  let seed = 1; const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rn = (a, b) => a + rr() * (b - a);

  const THEMES = {
    aarde:    { name: 'Aarde',    emoji: '🌍', sky: ['#4f9fe8', '#9fd2fb', '#e4f3ff'], fog: 0xd6ecff, fogN: 40, fogF: 150, ground: 0x4d8f45, outer: ['#3f7a3b', '#3a7237'], amb: [0xffffff, 0.85], sun: [0xfff2d0, 0.7], cloud: '#ffffff', cloudA: 0.95 },
    jurassic: { name: 'Jurassic', emoji: '🌴', sky: ['#e8893a', '#fbbf5e', '#ffe9b0'], fog: 0xffd9a0, fogN: 35, fogF: 140, ground: 0x4f7a2e, outer: ['#42702a', '#3c6624'], amb: [0xfff0d0, 0.85], sun: [0xffd9a0, 0.75], cloud: '#fff1d0', cloudA: 0.8 },
    demons:   { name: 'Demons',   emoji: '🔥', sky: ['#1a0000', '#7a1608', '#ff6a1f'], fog: 0x6a1a0c, fogN: 25, fogF: 120, ground: 0x2a1410, outer: ['#24100d', '#1e0d0a'], amb: [0xff9a80, 0.62], sun: [0xff6a3a, 0.6], cloud: '#2a0a08', cloudA: 0.85 },
    trollen:  { name: 'Trollen',  emoji: '🌲', sky: ['#6f9b97', '#a9c8c0', '#d4e6df'], fog: 0xb4cfc6, fogN: 18, fogF: 100, ground: 0x3f6b45, outer: ['#35603c', '#305836'], amb: [0xe8fff4, 0.8], sun: [0xe0f0e8, 0.5], cloud: '#e8f2ee', cloudA: 0.9 },
    aliens:   { name: 'Aliens',   emoji: '👽', sky: ['#0d0426', '#4b1f90', '#17c9a5'], fog: 0x3a2a78, fogN: 30, fogF: 130, ground: 0x3a1f66, outer: ['#2f1858', '#291450'], amb: [0xd8c8ff, 0.8], sun: [0xc8b8ff, 0.55], cloud: '#b99cff', cloudA: 0.35 }
  };

  // ---------- hulpjes ----------
  const lam = (c, extra) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, extra || {}));
  const basic = (c, extra) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, extra || {}));
  function radial(col, a0 = 1) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, col); r.addColorStop(0.35, col); r.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = a0; g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return t; }
  function cloudTex(col) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = col;
    for (let i = 0; i < 9; i++) { const x = 40 + i * 22 + (i % 2) * 6, y = 70 - Math.sin(i / 8 * Math.PI) * 26 + (i % 3) * 4, r = 24 + Math.sin(i / 8 * Math.PI) * 18; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(0, 0, 0, 128); m.addColorStop(0, '#fff'); m.addColorStop(0.75, '#fff'); m.addColorStop(1, 'rgba(255,255,255,.3)'); g.fillStyle = m; g.fillRect(0, 0, 256, 128);
    return new THREE.CanvasTexture(c);
  }
  function spriteAt(tex, size, x, y, z, opts) { const s = new THREE.Sprite(new THREE.SpriteMaterial(Object.assign({ map: tex, transparent: true, depthWrite: false, fog: false }, opts || {}))); s.scale.set(size, size * ((opts && opts.aspect) || 1), 1); s.position.set(x, y, z); return s; }
  // schaalfactor: de omgeving (bos, bergen, lucht) groeit mee met het terrein; bij 32x32 of kleiner is dat 1
  let K = 1; const calcK = () => { const L = land(); return Math.max(1, (L.w / 2 * 1.4142 + 5) / 27.6); };
  const polar = (r, a) => [CENTER + Math.cos(a) * r * K, CENTER + Math.sin(a) * r * K];

  // instanced bomen: stam + kruin
  function forest(group, n, rMin, rMax, kinds, colors, scaleR) {
    n = Math.min(1500, Math.round(n * K));
    const trunkG = new THREE.CylinderGeometry(0.12, 0.2, 1.3, 6), geos = { round: new THREE.IcosahedronGeometry(1, 1), pine: new THREE.ConeGeometry(1, 2.6, 7), umbrella: new THREE.ConeGeometry(1.8, 0.7, 8), dead: new THREE.ConeGeometry(0.1, 3, 5), mush: new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2) };
    const byKind = {}; kinds.forEach(k => byKind[k] = []);
    for (let i = 0; i < n; i++) { const k = kinds[i % kinds.length]; byKind[k].push(i); }
    const trunks = new THREE.InstancedMesh(trunkG, lam(0x6b4a2a), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), tmp = new THREE.Color();
    trunks.frustumCulled = false; group.add(trunks);
    const crowns = {}; for (const k of kinds) { const im = new THREE.InstancedMesh(geos[k], lam(0xffffff), byKind[k].length); im.frustumCulled = false; crowns[k] = { im, i: 0 }; group.add(im); }
    for (let i = 0; i < n; i++) {
      const k = kinds[i % kinds.length], [x, z] = polar(rn(rMin, rMax), rr() * Math.PI * 2), s = rn(1.1, 2.4) * (scaleR || 1), tall = k === 'dead' ? 1.5 : 1;
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr() * 6);
      m.compose(new THREE.Vector3(x, 0.65 * s, z), q, new THREE.Vector3(s * 0.8, s, s * 0.8)); trunks.setMatrixAt(i, m);
      const c = crowns[k], cy = k === 'pine' ? 2.3 * s : k === 'umbrella' ? 1.4 * s + 0.6 : k === 'dead' ? 2.1 * s : 1.9 * s;
      m.compose(new THREE.Vector3(x, cy, z), q, new THREE.Vector3(s * (k === 'round' ? 1.05 : 0.95), s * (k === 'round' ? 0.95 : 1), s * (k === 'round' ? 1.05 : 0.95)));
      c.im.setMatrixAt(c.i, m); c.im.setColorAt(c.i, tmp.set(pick(colors[k] || colors.round))); c.i++;
      trunks.setColorAt(i, tmp.set(k === 'pine' ? 0x5a3a20 : k === 'dead' ? 0x1c1412 : 0x7a5632));
    }
    trunks.instanceColor.needsUpdate = true; for (const k in crowns) crowns[k].im.instanceColor.needsUpdate = true;
  }
  function mountains(group, n, rMin, rMax, cols, h, snow) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rn(-0.1, 0.1), [x, z] = polar(rn(rMin, rMax), a), hh = rn(h * 0.6, h) * K, w = hh * rn(0.8, 1.3);
      const mt = new THREE.Mesh(new THREE.ConeGeometry(w, hh, 6 + (i % 3)), lam(pick(cols), { flatShading: true })); mt.position.set(x, hh / 2 - 1, z); mt.rotation.y = rr() * 6; group.add(mt);
      if (snow) { const cap = new THREE.Mesh(new THREE.ConeGeometry(w * 0.34, hh * 0.3, 6 + (i % 3)), lam(0xffffff, { flatShading: true })); cap.position.set(x, hh * 0.85 - 1, z); cap.rotation.y = mt.rotation.y; group.add(cap); }
    }
  }
  function hills(group, n, r, cols) {
    for (let i = 0; i < n; i++) { const [x, z] = polar(r + rn(-10, 10), (i / n) * Math.PI * 2 + rn(-.05, .05)), s = rn(14, 26) * K; const h = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, 6.3, 0, 1.58), lam(pick(cols))); h.scale.set(s * 1.8, s * 0.5, s * 1.2); h.position.set(x, -1, z); group.add(h); }
  }
  function windows(w, h, lit) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#7d8aa0'; g.fillRect(0, 0, 64, 128);
    for (let y = 6; y < 124; y += 12) for (let x = 6; x < 60; x += 12) { g.fillStyle = rr() < lit ? '#ffe9a0' : '#3b4a66'; g.fillRect(x, y, 7, 7); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w, h); return t;
  }
  function skyline(group, a0, a1, r) {
    const n = Math.min(170, Math.round(46 * K)); for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * (i / (n - 1)) + rn(-0.01, 0.01), [x, z] = polar(r + rn(-6, 8), a), h = rn(8, 34) * (0.5 + Math.sin((i / (n - 1)) * Math.PI) * 0.9) * K, w = rn(3.5, 7) * K, d = rn(3.5, 6) * K;
      const tex = windows(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 3)), 0.35);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ map: tex, color: pick([0xffffff, 0xe6ecf5, 0xd3dcec]) })); b.position.set(x, h / 2 - 0.5, z); b.rotation.y = -a; group.add(b);
      if (i % 7 === 3) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.5, h * 0.25, 6), lam(0xb0b8c8)); sp.position.set(x, h + h * 0.12, z); group.add(sp); }
    }
  }
  function volcano(group, x, z, s, glowCol) {
    s *= K;
    const v = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.22, s, s * 1.1, 9, 1), lam(0x4a3a34, { flatShading: true })); v.position.set(x, s * 0.55 - 1, z); group.add(v);
    const top = new THREE.Mesh(new THREE.CircleGeometry(s * 0.22, 9), basic(glowCol)); top.rotation.x = -Math.PI / 2; top.position.set(x, s * 1.1 - 0.9, z); group.add(top);
    const g = spriteAt(radial('#ff9a3a'), s * 1.1, x, s * 1.2, z, { blending: THREE.AdditiveBlending, opacity: 0.8 }); group.add(g);
  }
  function bigMushrooms(group, n, rMin, rMax) {
    n = Math.round(n * Math.min(K, 2.5));
    const cols = [0xff4fd8, 0x38e8ff, 0xb066ff, 0x6bff9a, 0xffd23f];
    for (let i = 0; i < n; i++) {
      const [x, z] = polar(rn(rMin, rMax), rr() * 6.28), s = rn(2.5, 9), c = pick(cols);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.14, s * 0.2, s, 8), lam(0xeee8d0, { emissive: 0x332a44 })); stem.position.set(x, s / 2, z); group.add(stem);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(s * 0.62, 14, 8, 0, 6.3, 0, 1.57), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.55 })); cap.position.set(x, s * 0.95, z); group.add(cap);
      if (i % 3 === 0) group.add(spriteAt(radial('#' + c.toString(16).padStart(6, '0')), s * 2.4, x, s * 0.9, z, { blending: THREE.AdditiveBlending, opacity: 0.35 }));
    }
  }
  function boulders(group, n, rMin, rMax, cols) {
    n = Math.round(n * Math.sqrt(K));
    for (let i = 0; i < n; i++) { const [x, z] = polar(rn(rMin, rMax), rr() * 6.28), s = rn(1.2, 4.5); const b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), lam(pick(cols), { flatShading: true })); b.position.set(x, s * 0.4, z); b.scale.y = 0.7; b.rotation.set(rr() * 3, rr() * 3, rr() * 3); group.add(b); }
  }
  function modelsFar(group, ids, n, rMin, rMax, scale) {   // verre dieren, hergebruik van de 3D-modellen
    if (typeof MODELS3D === 'undefined') return;
    for (let i = 0; i < n; i++) { const m = MODELS3D.build(ids[i % ids.length]); if (!m) continue; const [x, z] = polar(rn(rMin, rMax), rr() * 6.28), s = rn(scale * 0.8, scale * 1.2) * Math.pow(K, 0.8); m.scale.set(s, s, s); m.position.set(x, 0, z); m.rotation.y = rr() * 6.28; group.add(m); }
  }

  // ---------- Gemini-afbeeldingen voor lucht en horizon (assets/sky_*.png, back_*.png) ----------
  const A = { sky: false, back: false };
  function artTex(id) {
    const im = typeof IMG !== 'undefined' ? IMG[id] : null; if (!im) return null;
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext('2d').drawImage(im, 0, 0);
    try { c.getContext('2d').getImageData(0, 0, 1, 1); } catch (e) { return null; }            // geblokkeerd (file://) -> zelfgebouwde versie
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.wrapS = THREE.MirroredRepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; return t;
  }
  // ---------- per planeet ----------
  const BUILD = {
    aarde(g) {
      if (!A.back) { hills(g, 14, 85, [0x5b9a4a, 0x6aa855, 0x4f8a42]); mountains(g, 11, 125, 150, [0x8a9bb5, 0x7a8dab, 0x93a3bb], 60, true); skyline(g, Math.PI * 0.18, Math.PI * 0.82, 95); }                     // stad aan de zuidkant
      forest(g, 260, 30, 74, ['round', 'pine', 'round'], { round: [0x3f8f3a, 0x4fa045, 0x2f7d36, 0x6bb04a], pine: [0x1f6a3a, 0x2a7a42, 0x175a32] }, 1.15);
    },
    jurassic(g) {
      if (!A.back) { hills(g, 12, 90, [0x5a8a35, 0x6a9a3d, 0x4a7a2e]); volcano(g, CENTER - 60 * K, CENTER - 95 * K, 48, 0xff7a1a); volcano(g, CENTER + 85 * K, CENTER - 60 * K, 36, 0xffa030); volcano(g, CENTER - 20 * K, CENTER + 120 * K, 42, 0xff7a1a); mountains(g, 8, 130, 150, [0x8a6a4a, 0x7a5a3c], 55, false); }
      forest(g, 230, 30, 76, ['umbrella', 'round', 'umbrella', 'pine'], { umbrella: [0x2f8f3a, 0x3fa040, 0x1f7a34], round: [0x3a7a2a, 0x2f6a24], pine: [0x2a6a30] }, 1.5);
      modelsFar(g, ['brachiosaurus', 'triceratops', 'ankylosaurus', 'brachiosaurus'], 7, 38, 66, 3.4);
    },
    demons(g) {
      if (!A.back) { hills(g, 10, 88, [0x2a1a16, 0x35201a]); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28 + rn(-.2, .2), [x, z] = polar(rn(88, 130), a); volcano(g, x, z, rn(30, 60), pick([0xff5a1a, 0xff8a2a, 0xffb02a])); } mountains(g, 12, 135, 160, [0x1a1210, 0x2a1a16, 0x241612], 70, false); }
      forest(g, 130, 30, 66, ['dead', 'dead', 'pine'], { dead: [0x1a1412, 0x241a16], pine: [0x2a1c18] }, 1.4);
      boulders(g, 40, 28, 72, [0x2a2220, 0x3a2c28]);
      const p = new Float32Array(300 * 3); for (let i = 0; i < 300; i++) { const [x, z] = polar(rn(6, 60), rr() * 6.28); p.set([x, rn(0, 18), z], i * 3); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); embers = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xff8a2a, size: 3, sizeAttenuation: false, transparent: true, opacity: 0.9, fog: false })); embers.frustumCulled = false; g.add(embers);
      modelsFar(g, ['vuurdemon', 'lavademon', 'demonkoning'], 6, 40, 72, 3.2);
    },
    trollen(g) {
      if (!A.back) { hills(g, 14, 80, [0x4a7a52, 0x3f6b45, 0x557f55]); mountains(g, 12, 120, 150, [0x5d7a72, 0x4e6b66, 0x6a8a80], 62, true); }
      forest(g, 380, 28, 76, ['pine', 'pine', 'pine', 'round'], { pine: [0x1f4a34, 0x2a5a3c, 0x183c2c, 0x2f6a44], round: [0x3a6a3a, 0x4a7a44] }, 1.5);
      boulders(g, 55, 28, 76, [0x6a7a70, 0x5a6a60, 0x7a8a7a]);
      modelsFar(g, ['bergtrol', 'mostrol', 'koningstrol', 'bostrol'], 6, 40, 68, 3.6);
    },
    aliens(g) {
      if (!A.back) { hills(g, 12, 85, [0x4a2a80, 0x3a1f66, 0x57308f]); mountains(g, 10, 125, 150, [0x5a2d99, 0x3d7a8a, 0x7a3da0], 58, false); }
      bigMushrooms(g, 70, 28, 88);
      forest(g, 60, 30, 70, ['umbrella'], { umbrella: [0x7a3dd0, 0x28c8b0, 0xd04ab0] }, 1.2);
      modelsFar(g, ['paddenstoelwolf'], 5, 40, 68, 3.4);
    }
  };
  function skyTex(th) {
    const c = document.createElement('canvas'); c.width = 16; c.height = 512; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.26, th.sky[1]); gr.addColorStop(0.5, th.sky[2]); gr.addColorStop(1, th.sky[2]); g.fillStyle = gr; g.fillRect(0, 0, 16, 512);
    return new THREE.CanvasTexture(c);
  }
  function buildSky(id, th) {
    const g = new THREE.Group(); clouds = null;
    const st = artTex('sky_' + id); A.sky = !!st;
    if (st) { st.repeat.set(3, 1); const dm = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, fog: false, depthWrite: false })); dm.renderOrder = -10; g.add(dm); g.scale.setScalar(K); return g; }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(240, 24, 16), new THREE.MeshBasicMaterial({ map: skyTex(th), side: THREE.BackSide, fog: false, depthWrite: false })); dome.renderOrder = -10; g.add(dome);
    const dirs = {
      aarde: [['#fff6c8', 46, [0.55, 0.42, -0.72]]], jurassic: [['#ffd070', 60, [-0.6, 0.38, -0.7]]], demons: [['#ff5a20', 70, [0.2, 0.3, -0.93]]],
      trollen: [['#f4fff8', 30, [0.4, 0.28, -0.87]]], aliens: [['#ff9bd8', 58, [-0.55, 0.5, -0.67]], ['#7ff0ff', 34, [0.6, 0.3, -0.74]]]
    }[id];
    for (const [col, size, d] of dirs) { const s = spriteAt(radial(col), size * 2.2, d[0] * 200, d[1] * 200, d[2] * 200, { blending: THREE.AdditiveBlending }); s.renderOrder = -9; g.add(s); const core = spriteAt(radial(col), size, d[0] * 199, d[1] * 199, d[2] * 199); core.renderOrder = -8; g.add(core); }
    if (id === 'aliens' || id === 'demons') {
      const p = new Float32Array(700 * 3); for (let i = 0; i < 700; i++) { const a = rr() * 6.28, e = rn(0.06, 1.3); p.set([Math.cos(a) * Math.cos(e) * 220, Math.sin(e) * 220, Math.sin(a) * Math.cos(e) * 220], i * 3); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: id === 'aliens' ? 2.2 : 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: id === 'aliens' ? 1 : 0.55 })));
    }
    if (id === 'aliens') { const pl = spriteAt(makePlanet(), 60, -90, 80, -170, {}); g.add(pl); }
    clouds = new THREE.Group(); const ct = cloudTex(th.cloud);
    for (let i = 0; i < 16; i++) { const a = rr() * 6.28, r = rn(50, 170), s = rn(40, 90); const c = spriteAt(ct, s, Math.cos(a) * r, rn(30, 75) * (r / 120 + 0.4), Math.sin(a) * r, { opacity: th.cloudA, aspect: 0.5 }); c.renderOrder = -7; clouds.add(c); }
    g.add(clouds); g.scale.setScalar(K); return g;
  }
  function makePlanet() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(100, 100, 10, 128, 128, 80);
    r.addColorStop(0, '#ffd27a'); r.addColorStop(1, '#c0562a'); g.fillStyle = r; g.beginPath(); g.arc(128, 128, 70, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,230,180,.8)'; g.lineWidth = 9; g.beginPath(); g.ellipse(128, 128, 118, 28, -0.4, 0, 7); g.stroke(); return new THREE.CanvasTexture(c);
  }

  // ---------- openbare functies ----------
  function init(s, ambient, sunLight, farMesh) { scene = s; amb = ambient; sun = sunLight; far = farMesh; }
  function apply(id, force) {
    if (!THEMES[id]) id = 'aarde'; if (cur === id && !force) return; cur = id; K = calcK(); const th = THEMES[id];
    if (skyG) scene.remove(skyG); if (root) scene.remove(root); embers = null; seed = 7;
    skyG = buildSky(id, th); scene.add(skyG);
    const bt = artTex('back_' + id); A.back = !!bt;
    root = new THREE.Group(); BUILD[id](root); scene.add(root);
    if (bt) {   // brede horizonstrook van Gemini rond het park (gespiegeld herhaald, dus zonder naad)
      const rep = 5, rh = Math.min(95, Math.max(30, (bt.image.height / bt.image.width) * (2 * Math.PI * 150) / rep)); bt.repeat.set(rep, 1);
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(150, 150, rh, 72, 1, true), new THREE.MeshBasicMaterial({ map: bt, side: THREE.BackSide, transparent: true, alphaTest: 0.35, fog: false }));
      ring.scale.setScalar(K); ring.position.set(CENTER, (rh / 2 - 2) * K, CENTER); root.add(ring);
    }
    scene.fog = new THREE.Fog(th.fog, th.fogN * K, th.fogF * K); scene.background = new THREE.Color(th.fog);
    amb.color.set(th.amb[0]); amb.intensity = th.amb[1]; sun.color.set(th.sun[0]); sun.intensity = th.sun[1];
    far.material.color.set(th.ground);
  }
  function update(t, dt, camPos) {
    if (skyG) skyG.position.copy(camPos);
    if (clouds) clouds.rotation.y += dt * 0.004;
    if (embers) { const p = embers.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (1.5 + (i % 5) * 0.5); if (y > 20) y = 0; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t + i) * dt * 0.4); } p.needsUpdate = true; }
  }
  const stale = () => !!cur && ((!A.sky && !!IMG['sky_' + cur]) || (!A.back && !!IMG['back_' + cur]));
  const ids = () => Object.keys(THEMES);
  return { init, apply, update, stale, THEMES, ids, current: () => cur, getK: () => K, needsRescale: () => !!cur && Math.abs(calcK() - K) > 0.01 };
})();
