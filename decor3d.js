'use strict';
// 3D-modellen voor decoratie en attracties (procedureel, three.js). 1 eenheid = 1 tegel, de voet staat op y = 0.
// DECOR3D.build(id, x, y) -> THREE.Group (of null); heeft het model beweging, dan is er g.userData.anim(t) (t in seconden).
const DECOR3D = (function () {
  const mats = {}, geos = {};
  const M = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return mats[k] || (mats[k] = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}))); };
  const MB = c => { const k = 'b' + c; return mats[k] || (mats[k] = new THREE.MeshBasicMaterial({ color: c })); };
  const geo = (k, f) => geos[k] || (geos[k] = f());
  const sphG = () => geo('s', () => new THREE.SphereGeometry(1, 16, 12));
  function sph(g, x, y, z, sx, sy, sz, col, o) { const m = new THREE.Mesh(sphG(), typeof col === 'object' ? col : M(col, o)); m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz); m.position.set(x, y, z); g.add(m); return m; }
  function cyl(g, x, y, z, rt, rb, h, col, o, seg) { const m = new THREE.Mesh(geo('c' + rt + '|' + rb + '|' + h + '|' + (seg || 12), () => new THREE.CylinderGeometry(rt, rb, h, seg || 12)), typeof col === 'object' ? col : M(col, o)); m.position.set(x, y, z); g.add(m); return m; }
  function cone(g, x, y, z, r, h, col, o, seg) { const m = new THREE.Mesh(geo('k' + r + '|' + h + '|' + (seg || 14), () => new THREE.ConeGeometry(r, h, seg || 14)), typeof col === 'object' ? col : M(col, o)); m.position.set(x, y, z); g.add(m); return m; }
  function box(g, x, y, z, w, h, d, col, o) { const m = new THREE.Mesh(geo('b' + w + '|' + h + '|' + d, () => new THREE.BoxGeometry(w, h, d)), typeof col === 'object' ? col : M(col, o)); m.position.set(x, y, z); g.add(m); return m; }
  function torus(g, x, y, z, R, r, col, rx) { const m = new THREE.Mesh(geo('t' + R + '|' + r, () => new THREE.TorusGeometry(R, r, 8, 36)), typeof col === 'object' ? col : M(col)); m.position.set(x, y, z); if (rx) m.rotation.x = rx; g.add(m); return m; }
  // balk van punt a naar punt b
  function bar(g, a, b, r, col) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); const m = cyl(g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, r, L, col, null, 8);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()); return m; }
  let glowTex = null;
  function glow(g, x, y, z, s, col) {
    if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const k = c.getContext('2d'), r = k.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,240,180,1)'); r.addColorStop(0.4, 'rgba(255,220,120,.45)'); r.addColorStop(1, 'rgba(255,220,120,0)'); k.fillStyle = r; k.fillRect(0, 0, 64, 64); glowTex = new THREE.CanvasTexture(c); }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })); sp.scale.set(s, s, 1); sp.position.set(x, y, z); g.add(sp); return sp;
  }
  const rng = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const PETAL = [0xff8fb8, 0xffd23f, 0x8fc8ff, 0xff9f5a, 0xc79bff, 0xffffff];

  // ---------------- decoratie ----------------
  function boom(r) {
    const g = new THREE.Group(), v = Math.floor(r() * 3), ph = r() * 6;
    const trunk = [0x9b6a3c, 0x8a5c33][v & 1];
    cyl(g, 0, 0.45, 0, 0.07, 0.14, 0.9, trunk); for (let i = 0; i < 4; i++) { const a = i * 1.57 + r(); const c = cone(g, Math.cos(a) * 0.12, 0.05, Math.sin(a) * 0.12, 0.05, 0.22, trunk); c.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); }
    if (v === 1) {          // dennenboom
      [[0.85, 0.52, 0.7, 0x3f9a5a], [1.25, 0.42, 0.62, 0x4aa864], [1.6, 0.31, 0.56, 0x57b872], [1.9, 0.19, 0.45, 0x66c680]].forEach(c => cone(g, 0, c[0], 0, c[1], c[2], c[3], null, 10));
      sph(g, 0, 2.17, 0, 0.05, 0.05, 0.05, 0xffe27a, { emissive: 0x665520 });
    } else {                // loofboom (groen of roze bloesem)
      const cols = v === 2 ? [0xf8a8c8, 0xfbc4da, 0xf590b8] : [0x58b862, 0x6fcf75, 0x49a856], hi = v === 2 ? 0xffe3ee : 0x8fe08a;
      sph(g, 0, 1.45, 0, 0.58, 0.52, 0.58, cols[0]);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; sph(g, Math.cos(a) * 0.4, 1.3 + (i % 2) * 0.28, Math.sin(a) * 0.4, 0.36, 0.33, 0.36, cols[1 + (i % 2)]); }
      sph(g, 0.05, 1.98, 0, 0.36, 0.3, 0.36, hi);
      for (let i = 0; i < 7; i++) { const a = r() * 6.28, e = 0.3 + r() * 0.9; sph(g, Math.cos(a) * 0.62 * Math.cos(e - 0.3), 1.2 + Math.sin(e) * 0.7, Math.sin(a) * 0.62 * Math.cos(e - 0.3), 0.055, 0.055, 0.055, v === 2 ? 0xffffff : 0xff6b6b); }
    }
    g.userData.anim = t => { g.rotation.z = Math.sin(t * 0.9 + ph) * 0.012; g.rotation.x = Math.cos(t * 0.7 + ph) * 0.01; };
    return g;
  }
  function bloem(r) {
    const g = new THREE.Group(), heads = [];
    for (let i = 0; i < 9; i++) {
      const a = r() * 6.28, d = 0.08 + r() * 0.34, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.2 + r() * 0.24, col = pick(r, PETAL);
      cyl(g, x, h / 2, z, 0.011, 0.014, h, 0x4fae55, null, 6);
      const head = new THREE.Group(); head.position.set(x, h, z); g.add(head); heads.push(head);
      sph(head, 0, 0, 0, 0.04, 0.03, 0.04, 0xffd23f, { emissive: 0x443300 });
      for (let k = 0; k < 6; k++) { const q = k * 1.047; const p = sph(head, Math.cos(q) * 0.06, 0, Math.sin(q) * 0.06, 0.05, 0.016, 0.034, col); p.rotation.y = -q; }
      const leaf = sph(g, x + 0.04, h * 0.4, z, 0.06, 0.012, 0.025, 0x5cc062); leaf.rotation.z = 0.5;
    }
    for (let i = 0; i < 12; i++) { const a = r() * 6.28, d = 0.05 + r() * 0.4; cone(g, Math.cos(a) * d, 0.07, Math.sin(a) * d, 0.02, 0.15, 0x6fd072, null, 5); }
    g.userData.anim = t => { heads.forEach((h, i) => { h.rotation.z = Math.sin(t * 1.6 + i) * 0.14; h.rotation.x = Math.cos(t * 1.3 + i * 2) * 0.1; }); };
    return g;
  }
  function bank(r) {
    const g = new THREE.Group(), wood = pick(r, [0xe0a46a, 0xf0b27a, 0xd99a62]), metal = pick(r, [0x5e86b0, 0x6bb08a, 0xc86a8a]);
    for (let i = 0; i < 4; i++) box(g, 0, 0.43, -0.14 + i * 0.093, 0.95, 0.035, 0.08, wood);
    for (let i = 0; i < 3; i++) { const b = box(g, 0, 0.63 + i * 0.1, -0.21 - i * 0.02, 0.95, 0.07, 0.03, wood); b.rotation.x = -0.12; }
    for (const s of [-1, 1]) { box(g, s * 0.42, 0.21, 0, 0.05, 0.42, 0.34, metal); box(g, s * 0.42, 0.58, -0.1, 0.05, 0.4, 0.04, metal).rotation.x = -0.12; cyl(g, s * 0.42, 0.56, 0.02, 0.025, 0.025, 0.3, metal, null, 8).rotation.x = Math.PI / 2; sph(g, s * 0.42, 0.56, 0.17, 0.04, 0.04, 0.04, metal); }
    return g;
  }
  function lantaarn(r) {
    const g = new THREE.Group(), metal = 0x4f7894;
    cyl(g, 0, 0.07, 0, 0.1, 0.15, 0.14, metal); cyl(g, 0, 0.8, 0, 0.032, 0.045, 1.45, metal, null, 8); torus(g, 0, 0.3, 0, 0.05, 0.016, metal, Math.PI / 2);
    cyl(g, 0, 1.55, 0, 0.12, 0.09, 0.05, metal); cyl(g, 0, 1.7, 0, 0.11, 0.11, 0.24, MB(0xfff0b0)); cone(g, 0, 1.9, 0, 0.18, 0.16, metal, null, 8); sph(g, 0, 2.0, 0, 0.035, 0.035, 0.035, metal);
    for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; cyl(g, Math.cos(a) * 0.11, 1.7, Math.sin(a) * 0.11, 0.012, 0.012, 0.25, metal, null, 5); }
    const gl = glow(g, 0, 1.7, 0, 0.9); g.userData.anim = t => { gl.material.opacity = 0.85 + Math.sin(t * 3) * 0.08; };
    return g;
  }
  function fontein(r) {
    const g = new THREE.Group(), stone = 0xdcd8e8, stone2 = 0xc8c2da, water = M(0x7fd8f8, { transparent: true, opacity: 0.82, emissive: 0x103848 });
    cyl(g, 0, 0.12, 0, 0.5, 0.56, 0.24, stone); torus(g, 0, 0.24, 0, 0.5, 0.04, stone2, Math.PI / 2); const w1 = cyl(g, 0, 0.215, 0, 0.46, 0.46, 0.04, water);
    cyl(g, 0, 0.45, 0, 0.09, 0.12, 0.45, stone2); cyl(g, 0, 0.7, 0, 0.3, 0.2, 0.1, stone); torus(g, 0, 0.75, 0, 0.3, 0.03, stone2, Math.PI / 2); const w2 = cyl(g, 0, 0.745, 0, 0.27, 0.27, 0.03, water);
    cyl(g, 0, 0.88, 0, 0.05, 0.07, 0.22, stone2); cyl(g, 0, 1.0, 0, 0.15, 0.09, 0.06, stone); sph(g, 0, 1.06, 0, 0.07, 0.06, 0.07, stone2);
    const drops = []; for (let i = 0; i < 14; i++) drops.push(sph(g, 0, 1, 0, 0.022, 0.03, 0.022, 0xbfeaff, { transparent: true, opacity: 0.9, emissive: 0x204860 }));
    g.userData.anim = t => {
      drops.forEach((d, i) => { const u = (t * 0.9 + i * 0.0714) % 1, big = i % 2, a = i * 2.4, rad = (big ? 0.34 : 0.2) * u, top = big ? 0.3 : 0.2;
        d.position.set(Math.cos(a) * rad, (big ? 1.08 : 1.1) + top * 4 * u * (1 - u) - (big ? 0.33 : 0.38) * u, Math.sin(a) * rad); });
      w1.position.y = 0.215 + Math.sin(t * 2) * 0.004; w2.position.y = 0.745 + Math.sin(t * 2.4) * 0.004; w1.rotation.y = t * 0.2;
    };
    return g;
  }
  function standbeeld(r) {
    const g = new THREE.Group(), stone = 0xe4dfee, gold = M(0xf4c542, { emissive: 0x3a2a00 }), gold2 = M(0xd99a2b, { emissive: 0x2a1800 });
    box(g, 0, 0.06, 0, 0.72, 0.12, 0.72, 0xcfc8de); box(g, 0, 0.27, 0, 0.56, 0.3, 0.56, stone); box(g, 0, 0.45, 0, 0.62, 0.07, 0.62, 0xcfc8de);
    sph(g, -0.04, 0.62, 0, 0.2, 0.17, 0.17, gold); sph(g, 0.05, 0.8, 0, 0.15, 0.25, 0.14, gold);                       // zittende leeuw
    for (const s of [-1, 1]) { cyl(g, 0.14, 0.62, s * 0.07, 0.04, 0.045, 0.34, gold, null, 8); sph(g, 0.16, 0.47, s * 0.07, 0.06, 0.035, 0.05, gold); sph(g, -0.12, 0.5, s * 0.12, 0.1, 0.05, 0.05, gold); }
    sph(g, 0.1, 1.04, 0, 0.19, 0.19, 0.17, gold2); sph(g, 0.13, 1.03, 0, 0.13, 0.13, 0.12, gold); sph(g, 0.22, 0.99, 0, 0.07, 0.05, 0.06, gold);
    for (const s of [-1, 1]) { sph(g, 0.2, 1.08, s * 0.06, 0.02, 0.02, 0.02, 0x2a1800); sph(g, 0.12, 1.2, s * 0.1, 0.05, 0.05, 0.03, gold); }
    cyl(g, -0.2, 0.55, 0, 0.018, 0.025, 0.4, gold, null, 6).rotation.z = 1.2; sph(g, -0.38, 0.62, 0, 0.05, 0.05, 0.05, gold2);
    g.userData.anim = t => { g.children.forEach(c => { if (c.material && c.material.emissive && c.material.emissive.r > 0.05) c.material.emissiveIntensity = 0.8 + Math.sin(t * 1.5) * 0.25; }); };
    return g;
  }

  // ---------------- attracties ----------------
  function slide(r) {
    const g = new THREE.Group(), red = 0xf0647a, blue = 0x6ab0f0, yellow = 0xffd23f, orange = 0xff8a3d;
    for (const [x, z] of [[-0.22, -0.24], [0.22, -0.24], [-0.22, 0.24], [0.22, 0.24]]) cyl(g, x, 0.5, z, 0.03, 0.035, 1.0, red, null, 8);
    box(g, 0, 0.72, 0, 0.52, 0.05, 0.56, blue); for (const s of [-1, 1]) { box(g, 0, 0.82, s * 0.27, 0.5, 0.12, 0.025, yellow); box(g, -0.25, 0.82, 0, 0.025, 0.12, 0.56, yellow); }
    cone(g, 0, 1.14, 0, 0.45, 0.28, orange, null, 4).rotation.y = Math.PI / 4; sph(g, 0, 1.3, 0, 0.04, 0.04, 0.04, 0xffffff);
    const fl = box(g, 0.1, 1.4, 0, 0.15, 0.09, 0.012, 0xff5a8a); cyl(g, 0, 1.3, 0, 0.01, 0.01, 0.3, 0xffffff, null, 5);
    for (const s of [-1, 1]) bar(g, [-0.17 + 0, 0.05, -0.3 * s * 0 - 0.3 + (s > 0 ? 0.6 : 0)], [-0.17, 0.72, s * 0.28 * 0 + (s > 0 ? 0.3 : -0.3)], 0.018, 0xe6e6f0);
    for (let i = 0; i < 5; i++) { const y = 0.12 + i * 0.12; bar(g, [-0.17, y, -0.28], [-0.17, y, 0.28], 0.014, 0xe6e6f0); }
    let px = 0.26, py = 0.74; const N = 14;          // glijbaan: gebogen helling
    for (let i = 1; i <= N; i++) {
      const t = i / N, x = 0.26 + t * 0.78, y = 0.74 * Math.pow(1 - t, 1.9) + 0.05, dx = x - px, dy = y - py, L = Math.hypot(dx, dy) + 0.012, ang = Math.atan2(dy, dx);
      const seg = new THREE.Group(); seg.position.set((x + px) / 2, (y + py) / 2, 0); seg.rotation.z = ang; g.add(seg);
      box(seg, 0, 0, 0, L, 0.03, 0.3, yellow); for (const s of [-1, 1]) box(seg, 0, 0.04, s * 0.15, L, 0.07, 0.025, orange);
      px = x; py = y;
    }
    return g;
  }
  function paard(col, mane) {
    const h = new THREE.Group();
    sph(h, 0, 0, 0, 0.14, 0.07, 0.06, col); const neck = cyl(h, 0.12, 0.08, 0, 0.03, 0.04, 0.14, col, null, 8); neck.rotation.z = -0.5;
    sph(h, 0.19, 0.15, 0, 0.065, 0.045, 0.04, col); sph(h, 0.24, 0.13, 0, 0.025, 0.02, 0.025, 0xffb0c8);
    sph(h, 0.19, 0.2, 0.025, 0.015, 0.03, 0.01, col); sph(h, 0.19, 0.2, -0.025, 0.015, 0.03, 0.01, col);
    for (const [x, z] of [[0.09, 0.04], [0.09, -0.04], [-0.09, 0.04], [-0.09, -0.04]]) { const l = cyl(h, x, -0.08, z, 0.014, 0.012, 0.13, col, null, 6); l.rotation.z = x > 0 ? 0.3 : -0.2; }
    sph(h, 0.11, 0.15, 0, 0.012, 0.07, 0.025, mane); const tail = sph(h, -0.16, -0.02, 0, 0.012, 0.08, 0.02, mane); tail.rotation.z = 0.5;
    sph(h, 0.2, 0.155, 0.04, 0.008, 0.008, 0.008, 0x222222); sph(h, 0.2, 0.155, -0.04, 0.008, 0.008, 0.008, 0x222222);
    return h;
  }
  function carrousel(r) {
    const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
    cyl(g, 0, 0.04, 0, 0.62, 0.65, 0.08, 0xc9b4e8); torus(g, 0, 0.08, 0, 0.62, 0.03, 0xf0b8d4, Math.PI / 2);
    cyl(spin, 0, 0.1, 0, 0.58, 0.58, 0.04, 0xfff0d8); cyl(spin, 0, 0.55, 0, 0.06, 0.06, 1.0, 0xf4c542, { emissive: 0x2a1c00 }, 10);
    const roof = new THREE.Mesh(geo('roof', () => { const gm = new THREE.ConeGeometry(0.7, 0.4, 16, 1, true), col = new Float32Array(gm.attributes.position.count * 3), pos = gm.attributes.position;
      const c1 = new THREE.Color(0xff8fb8), c2 = new THREE.Color(0xfff0d8); for (let i = 0; i < pos.count; i++) { const a = Math.atan2(pos.getZ(i), pos.getX(i)), c = (Math.floor((a + Math.PI) / (Math.PI / 8)) % 2) ? c1 : c2; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      gm.setAttribute('color', new THREE.BufferAttribute(col, 3)); return gm; }), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    roof.position.y = 1.2; spin.add(roof); cyl(spin, 0, 1.02, 0, 0.7, 0.7, 0.05, 0xf4c542); sph(spin, 0, 1.43, 0, 0.06, 0.06, 0.06, 0xffe27a, { emissive: 0x554400 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; sph(spin, Math.cos(a) * 0.69, 1.0, Math.sin(a) * 0.69, 0.03, 0.03, 0.03, 0xfff0b0, { emissive: 0x665520 }); }
    const horses = [], cols = [0xffffff, 0xffc4dc, 0xbdeedd, 0xd2c4ff];
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.28, hg = new THREE.Group(); hg.position.set(Math.cos(a) * 0.4, 0.5, Math.sin(a) * 0.4); hg.rotation.y = -a; spin.add(hg);
      cyl(hg, 0, 0.1, 0, 0.012, 0.012, 0.95, 0xf4c542, null, 6); const p = paard(cols[i], [0xff8fb8, 0x8fc8ff, 0xffd23f, 0xff9f5a][i]); p.scale.setScalar(1.7); p.position.y = 0.04; p.rotation.y = 0; hg.add(p); horses.push(hg); }
    g.userData.anim = t => { spin.rotation.y = t * 0.55; horses.forEach((h, i) => { h.children[1].position.y = 0.04 + Math.sin(t * 2.2 + i * 1.57) * 0.07; }); };
    return g;
  }
  function reuzenrad(r) {
    const g = new THREE.Group(), R = 1.0, cy = 1.45, wheel = new THREE.Group(), steel = 0xf4f0fa, accent = 0xff8fb8;
    wheel.position.y = cy; g.add(wheel);
    box(g, 0, 0.04, 0, 1.5, 0.08, 0.7, 0xc9b4e8);
    for (const z of [-0.2, 0.2]) for (const s of [-1, 1]) bar(g, [s * 0.62, 0.08, z], [0, cy, z * 0.85], 0.03, accent);
    cyl(g, 0, cy, 0, 0.04, 0.04, 0.56, 0xf4c542, null, 10).rotation.x = Math.PI / 2;
    for (const z of [-0.12, 0.12]) { torus(wheel, 0, 0, z, R, 0.025, steel); torus(wheel, 0, 0, z, R * 0.55, 0.014, steel); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; bar(wheel, [0, 0, z], [Math.cos(a) * R, Math.sin(a) * R, z], 0.011, steel); } sph(wheel, 0, 0, z * 1.3, 0.07, 0.07, 0.07, 0xf4c542); }
    const gond = [], gc = [0xff8fb8, 0x8fc8ff, 0xffd23f, 0xbdeedd, 0xd2c4ff, 0xff9f5a, 0xffa0c8, 0x9fe0ff];
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, gp = new THREE.Group(); gp.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); wheel.add(gp); const gg = new THREE.Group(); gp.add(gg);
      cyl(gg, 0, -0.04, 0, 0.008, 0.008, 0.12, steel, null, 5); box(gg, 0, -0.18, 0, 0.2, 0.15, 0.2, gc[i]); box(gg, 0, -0.1, 0, 0.22, 0.02, 0.22, 0xffffff); cone(gg, 0, -0.04, 0, 0.17, 0.1, gc[(i + 3) % 8], null, 4).rotation.y = Math.PI / 4;
      sph(gg, 0.101, -0.17, 0, 0.005, 0.045, 0.06, 0xbfeaff); gond.push(gg); }
    sph(g, 0, cy + R + 0.12, 0, 0.001, 0.001, 0.001, 0xffffff);
    g.userData.anim = t => { wheel.rotation.z = -t * 0.18; gond.forEach(gg => { gg.rotation.z = t * 0.18; }); };
    return g;
  }

  const B = { boom, bloem, bank, lantaarn, fontein, standbeeld, slide, carrousel, reuzenrad };
  // Formaat: 1 tegel = ongeveer 1,8 meter (een bezoeker is 0,95 hoog). Schaal per model (x, y, z) zodat de maten kloppen:
  // boom ~5 m, bankje ~1,5 m breed met zitting op 45 cm, lantaarn ~3,5 m, fontein ~3 m breed, standbeeld ~2,7 m, glijbaan ~3,6 m hoog, draaimolen ~4 m hoog, reuzenrad ~7 m.
  const SCALE = { boom: [1.4, 1.4, 1.4], bloem: [1, 1, 1], bank: [0.9, 0.6, 0.85], lantaarn: [1, 1, 1], fontein: [1.35, 1.35, 1.35], standbeeld: [1.4, 1.4, 1.4], slide: [1.4, 1.4, 1.4], carrousel: [1.5, 1.5, 1.5], reuzenrad: [1.55, 1.55, 1.55] };
  const H = { boom: 3.1, bloem: 0.5, bank: 0.5, lantaarn: 2.0, fontein: 1.55, standbeeld: 1.9, slide: 2.0, carrousel: 2.2, reuzenrad: 4.0 };
  // dichtstbijzijnde pad (of ingang) zoeken, zodat een bankje daarheen kijkt; geeft de draaihoek terug (voorkant = +z) of null
  function faceToPath(x, y) {
    if (typeof objAt !== 'function') return null;
    for (let d = 1; d <= 12; d++) {
      let best = null, bd = 1e9;
      for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
        const o = objAt(x + dx, y + dy); if (o !== 'pad' && o !== 'ingang') continue;
        const dist = dx * dx + dy * dy; if (dist < bd) { bd = dist; best = [dx, dy]; }
      }
      if (best) return Math.abs(best[0]) > Math.abs(best[1]) ? (best[0] > 0 ? Math.PI / 2 : -Math.PI / 2) : (best[1] > 0 ? 0 : Math.PI);
    }
    return null;
  }
  function build(id, x, y) {
    const f = B[id]; if (!f) return null;
    const r = rng(((Math.floor(x) * 73856093) ^ (Math.floor(y) * 19349663)) % 2147483646 + 1), inner = f(r), g = new THREE.Group(); g.add(inner);
    inner.rotation.y = Math.floor(r() * 4) * Math.PI / 2 + (id === 'boom' || id === 'bloem' ? r() * 6.28 : 0);
    if (id === 'bank') { const a = faceToPath(Math.floor(x), Math.floor(y)); if (a !== null) inner.rotation.y = a; }
    const s = SCALE[id], v = id === 'boom' ? 0.88 + r() * 0.28 : 1; g.scale.set(s[0] * v, s[1] * v, s[2] * v);
    if (inner.userData.anim) g.userData.anim = inner.userData.anim;
    g.userData.h = H[id] * v; return g;
  }
  return { build, has: id => !!B[id], IDS: Object.keys(B), H };
})();
