'use strict';
// Procedurele 3D-modellen (three.js) voor alle dieren en wezens. Voorkant = +x, boven = +y, 1 eenheid = 1 tegel.
// Gebruik: MODELS3D.build(id) -> THREE.Group (of null), MODELS3D.animate(group, tijd, loopt)
const MODELS3D = (function () {
  const SPH = new THREE.SphereGeometry(1, 14, 10), HEMI = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const mats = {}, geos = {};
  const lam = c => mats['l' + c] || (mats['l' + c] = new THREE.MeshLambertMaterial({ color: c }));
  const glow = c => mats['g' + c] || (mats['g' + c] = new THREE.MeshBasicMaterial({ color: c }));
  const cylG = (a, b, h) => { const k = a + '|' + b + '|' + h; return geos[k] || (geos[k] = new THREE.CylinderGeometry(a, b, h, 8)); };
  const coneG = (r, h) => { const k = 'c' + r + '|' + h; return geos[k] || (geos[k] = new THREE.ConeGeometry(r, h, 8)); };
  const boxG = (x, y, z) => { const k = 'b' + x + '|' + y + '|' + z; return geos[k] || (geos[k] = new THREE.BoxGeometry(x, y, z)); };

  function put(g, mesh, x, y, z, rx, ry, rz) { mesh.position.set(x, y, z); if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0); g.add(mesh); return mesh; }
  const ell = (g, x, y, z, sx, sy, sz, col, m) => { const o = new THREE.Mesh(SPH, m || lam(col)); o.scale.set(sx, sy, sz); return put(g, o, x, y, z); };
  const dome = (g, x, y, z, sx, sy, sz, col, m) => { const o = new THREE.Mesh(HEMI, m || lam(col)); o.scale.set(sx, sy, sz); return put(g, o, x, y, z); };
  const cyl = (g, x, y, z, rt, rb, h, col, rx, ry, rz, m) => put(g, new THREE.Mesh(cylG(rt, rb, h), m || lam(col)), x, y, z, rx, ry, rz);
  const cone = (g, x, y, z, r, h, col, rx, ry, rz, m) => put(g, new THREE.Mesh(coneG(r, h), m || lam(col)), x, y, z, rx, ry, rz);
  const box = (g, x, y, z, w, h, d, col, rx, ry, rz) => put(g, new THREE.Mesh(boxG(w, h, d), lam(col)), x, y, z, rx, ry, rz);
  const eyes = (g, x, y, z, s, col) => { for (const k of [-1, 1]) ell(g, x, y, z + k * s, s * 0.45, s * 0.45, s * 0.45, col || 0x111111); };

  // ledematen die kunnen zwaaien
  function limb(root, x, y, z, len, r, col, ph, amp, footCol) {
    const piv = new THREE.Group(); piv.position.set(x, y, z);
    cyl(piv, 0, -len / 2, 0, r, r * 0.85, len, col); ell(piv, r * 0.6, -len, 0, r * 1.5, r * 0.7, r * 1.1, footCol || col);
    root.add(piv); (root.userData.legs = root.userData.legs || []).push({ p: piv, ph, amp: amp || 0.45 }); return piv;
  }

  // ---------- schattige pastel-stijl (konijn, schaap) ----------
  const VC = new THREE.MeshLambertMaterial({ vertexColors: true }), CC = h => new THREE.Color(h);
  const clamp01 = v => Math.max(0, Math.min(1, v));
  // bol met kleurverloop: fn(nx,ny,nz) geeft per punt op het oppervlak een kleur
  function shell(g, x, y, z, sx, sy, sz, fn) {
    const geo = new THREE.SphereGeometry(1, 26, 18), pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { const c = fn(pos.getX(i), pos.getY(i), pos.getZ(i)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const o = new THREE.Mesh(geo, VC); o.scale.set(sx, sy, sz); o.position.set(x, y, z); g.add(o); return o;
  }
  function bigEyes(g, x, y, z, s) {        // grote glimmende ogen met lichtpuntjes
    for (const k of [-1, 1]) { ell(g, x, y, z * k, s * 0.8, s, s, 0x1d1420); ell(g, x + s * 0.55, y + s * 0.45, z * k - k * s * 0.15, s * 0.3, s * 0.3, s * 0.3, 0xffffff, glow(0xffffff)); ell(g, x + s * 0.5, y - s * 0.4, z * k + k * s * 0.2, s * 0.15, s * 0.15, s * 0.15, 0xffffff, glow(0xdfefff)); }
  }
  const rabbitTint = (x, y, z) => {          // wit met blauw links, geel rechts, roze en mint onderaan
    const w = CC(0xffffff), blue = CC(0xb4dcf4), yel = CC(0xf7eba8), pink = CC(0xf8c9dd), mint = CC(0xbde9d6);
    const c = w.clone(), top = clamp01(0.55 + y * 0.6);
    if (z > 0) c.lerp(yel, clamp01((z - 0.1) * 1.7) * top); else c.lerp(blue, clamp01((-z - 0.1) * 1.7) * top);
    if (y < -0.2) c.lerp(z > 0 ? mint : pink, clamp01((-y - 0.2) * 1.8) * clamp01(Math.abs(z) * 2.2 + 0.1));
    if (x > 0.55) c.lerp(w, clamp01((x - 0.55) * 3));
    return c;
  };
  function rabbit() {
    const g = new THREE.Group();
    shell(g, 0, 0.19, 0, 0.2, 0.19, 0.19, rabbitTint);                       // dik lijfje
    shell(g, 0.11, 0.35, 0, 0.17, 0.15, 0.16, rabbitTint);                    // bolle kop
    ell(g, 0.15, 0.26, 0, 0.1, 0.09, 0.15, 0xffffff);                         // pluizige borst
    for (const k of [-1, 1]) {
      const c = k > 0 ? 0xf7eba8 : 0xb4dcf4;                                  // oren: blauw en geel, roze binnenkant
      const e = ell(g, 0.0, 0.6, k * 0.075, 0.038, 0.16, 0.055, c); e.rotation.x = k * 0.22; e.rotation.z = 0.12;
      const i = ell(g, 0.025, 0.6, k * 0.082, 0.022, 0.12, 0.036, 0xf6a9c4); i.rotation.x = k * 0.22; i.rotation.z = 0.12;
      ell(g, 0.225, 0.295, k * 0.105, 0.02, 0.022, 0.034, 0xf8aac4);             // roze wangetjes
      ell(g, 0.16, 0.12, k * 0.1, 0.07, 0.045, 0.045, 0xffffff);              // pootjes voor
      ell(g, 0.08, 0.035, k * 0.1, 0.1, 0.04, 0.055, 0xffffff);               // achterpoten
    }
    bigEyes(g, 0.255, 0.365, 0.075, 0.03);
    ell(g, 0.285, 0.325, 0, 0.014, 0.011, 0.016, 0xf08aa8);                   // neusje
    ell(g, -0.2, 0.13, 0, 0.07, 0.07, 0.07, 0xffffff); ell(g, -0.24, 0.15, 0.03, 0.04, 0.04, 0.04, 0xffffff);   // staartje
    g.userData.hop = true; return g;
  }
  function sheep() {
    const g = new THREE.Group(), wool = (x, y, z) => {                      // regenboog-wol: geel/groen achter, blauw midden, paars/roze voor
      const t = clamp01((x + 0.3) / 0.6), c = CC(0xeaf0a8).lerp(CC(0xb4d8f4), clamp01(t * 2.6 - 0.2)).lerp(CC(0xc8b6f0), clamp01((t - 0.62) * 3));
      if (y < 0.28) c.lerp(CC(0xb4c0f0), 0.35); if (z * (x > 0 ? 1 : -1) > 0.06) c.lerp(CC(0xf5bedf), 0.35); return c; };
    const sp = [[-0.27, .3, 0], [-0.15, .3, .13], [-0.15, .3, -.13], [0, .3, .15], [0, .3, -.15], [.15, .3, .13], [.15, .3, -.13], [.25, .3, 0], [-0.1, .42, 0], [0.05, .43, .08], [0.05, .43, -.08], [-0.2, .4, .09], [-0.2, .4, -.09], [.17, .4, 0], [-0.05, .21, .1], [-0.05, .21, -.1], [.1, .21, 0], [-0.2, .24, 0]];
    sp.forEach((p, i) => { const r = 0.13 + (i % 3) * 0.012; shell(g, p[0], p[1], p[2], r, r * 0.95, r, (x, y, z) => wool(p[0] + x * r, p[1] + y * r, p[2] + z * r)); });
    ell(g, -0.33, 0.33, 0, .07, .07, .07, 0xc8d8a8);                           // staartkwast
    const skin = 0xf2c291;
    shell(g, 0.33, 0.37, 0, 0.15, 0.15, 0.135, (x, y, z) => CC(skin).lerp(CC(0xf6d3ac), clamp01(x)));
    ell(g, 0.45, 0.33, 0, 0.06, 0.045, 0.06, 0xf6d3ac); ell(g, 0.5, 0.35, 0, 0.014, 0.011, 0.018, 0x6a3a30);   // snuit en neusje
    bigEyes(g, 0.43, 0.41, 0.065, 0.032);
    for (const k of [-1, 1]) {
      const e = ell(g, 0.3, 0.37, k * 0.16, 0.07, 0.03, 0.1, skin); e.rotation.x = -k * 0.75; e.rotation.y = k * 0.2;   // hangende oren
      const i = ell(g, 0.31, 0.37, k * 0.165, 0.045, 0.02, 0.07, 0xf4a9a0); i.rotation.x = -k * 0.75; i.rotation.y = k * 0.2;
      ell(g, 0.42, 0.34, k * 0.1, 0.022, 0.022, 0.03, 0xf59aa0);               // wangetjes
    }
    const tuft = [0xf5bedf, 0xb4d8f4, 0xc8b6f0, 0xf5bedf, 0xeaf0a8]; tuft.forEach((c, i) => ell(g, 0.27 + (i % 2) * 0.05, 0.5 + (i % 2) * 0.02, (i - 2) * 0.055, 0.065, 0.06, 0.065, c));  // pony
    for (const [x, z, ph] of [[.17, .1, 0], [.17, -.1, Math.PI], [-.17, .1, Math.PI], [-.17, -.1, 0]]) limb(g, x, 0.2, z, 0.2, 0.028, 0xf0bf8c, ph, 0.45, 0x7a4a32);
    return g;
  }

  // ---------- gedeelde "schattige" bouwstenen ----------
  const lt = (h, t) => CC(h).lerp(CC(0xffffff), t).getHex();
  const P = { pink: 0xf8c9dd, blue: 0xb4dcf4, yellow: 0xf7eba8, mint: 0xbde9d6, lilac: 0xc8b6f0, peach: 0xffd3b0, cream: 0xfff1e0 };
  // kleurverloop: basis, lichtere buik, pastel-accenten links/rechts
  const pastelFn = (base, a1, a2, str) => { const b = CC(base), cr = CC(P.cream), A1 = CC(a1), A2 = CC(a2), s = str == null ? 0.3 : str;
    return (x, y, z) => { const c = b.clone(); c.lerp(cr, clamp01((-y - 0.1) * 1.4) * 0.55); const top = clamp01(0.55 + y * 0.6);
      if (z > 0) c.lerp(A1, clamp01((z - 0.1) * 1.8) * s * top); else c.lerp(A2, clamp01((-z - 0.1) * 1.8) * s * top); return c; }; };
  // grote kop met snuit, ogen, wangetjes en oren
  function cuteHead(g, hx, hy, o) {
    const hs = o.hs, col = o.col, fn = pastelFn(col, o.a1, o.a2, o.str);
    shell(g, hx, hy, 0, hs * 1.05, hs * 0.96, hs * 0.94, fn);
    const sl = o.snoutL == null ? 0.4 : o.snoutL;
    if (sl > 0) {
      ell(g, hx + hs * (0.72 + sl * 0.18), hy - hs * 0.3, 0, hs * (0.18 + sl * 0.45), hs * 0.4, hs * 0.46, o.col2 || lt(col, 0.45));
      ell(g, hx + hs * (0.78 + sl * 0.62), hy - hs * 0.2, 0, hs * 0.13, hs * 0.1, hs * 0.16, o.nose || 0x6a4048);
    }
    bigEyes(g, hx + hs * 0.74, hy + hs * 0.14, hs * 0.44, hs * 0.2);
    for (const k of [-1, 1]) ell(g, hx + hs * 0.64, hy - hs * 0.2, k * hs * 0.6, hs * 0.13, hs * 0.11, hs * 0.17, 0xf8a8c0);   // wangetjes
    const ec = o.earCol || col, ear = o.ears == null ? 'round' : o.ears;
    for (const k of [-1, 1]) {
      if (ear === 'round') { ell(g, hx - hs * 0.15, hy + hs * 0.85, k * hs * 0.6, hs * 0.3, hs * 0.3, hs * 0.2, ec); ell(g, hx - hs * 0.08, hy + hs * 0.85, k * hs * 0.62, hs * 0.18, hs * 0.18, hs * 0.14, 0xf6a9c4); }
      else if (ear === 'point') { cone(g, hx - hs * 0.12, hy + hs * 1.0, k * hs * 0.5, hs * 0.3, hs * 0.6, ec, 0, 0, -k * 0.15); cone(g, hx - hs * 0.06, hy + hs * 0.98, k * hs * 0.5, hs * 0.16, hs * 0.4, 0xf6a9c4, 0, 0, -k * 0.15); }
      else if (ear === 'big') { const e = ell(g, hx - hs * 0.2, hy + hs * 0.1, k * hs * 1.15, hs * 0.75, hs * 0.95, hs * 0.13, ec); e.rotation.y = k * 0.3; const i = ell(g, hx - hs * 0.15, hy + hs * 0.08, k * hs * 1.2, hs * 0.55, hs * 0.72, hs * 0.09, 0xf6b5c8); i.rotation.y = k * 0.3; }
      else if (ear === 'long') ell(g, hx - hs * 0.2, hy + hs * 1.4, k * hs * 0.4, hs * 0.2, hs * 0.9, hs * 0.18, ec);
      else if (ear === 'droop') { const e = ell(g, hx - hs * 0.1, hy + hs * 0.1, k * hs * 1.0, hs * 0.35, hs * 0.55, hs * 0.14, ec); e.rotation.x = k * 0.25; }
    }
  }
  function limbPaws(g, x, y, z, len, r, col, ph, amp, paw) { return limb(g, x, y, z, len, r, col, ph, amp, paw); }

  // ---------- viervoeters (schattig) ----------
  function cq(o) {
    const g = new THREE.Group(), L = o.L, H = o.H * 1.1, W = o.W * 1.15, leg = o.leg * 0.8, col = lt(o.col, 0.08), a1 = o.a1 || P.pink, a2 = o.a2 || P.blue;
    const by = leg + H / 2; shell(g, 0, by, 0, L / 2, H / 2, W / 2, pastelFn(col, a1, a2, o.str));
    const hip = leg + H * 0.25, lr = (o.legR || 0.035) * 1.4, paw = o.paw || lt(col, 0.45), lc = o.legCol || col;
    limb(g, L * 0.3, hip, W * 0.3, hip, lr, lc, 0, 0.45, paw); limb(g, L * 0.3, hip, -W * 0.3, hip, lr, lc, Math.PI, 0.45, paw);
    limb(g, -L * 0.3, hip, W * 0.3, hip, lr, lc, Math.PI, 0.45, paw); limb(g, -L * 0.3, hip, -W * 0.3, hip, lr, lc, 0, 0.45, paw);
    const a = o.neckUp == null ? 0.7 : o.neckUp, nl = o.neck || 0.1, bx = L * 0.4, bY = by + H * 0.25, hs = o.head * 1.35;
    const ex = bx + nl * Math.cos(a), ey = bY + nl * Math.sin(a);
    if (nl > 0.12) { const nr = o.neckR || hs * 0.45; cyl(g, (bx + ex) / 2, (bY + ey) / 2, 0, nr, nr * 1.3, nl, col, 0, 0, a - Math.PI / 2); ell(g, ex, ey, 0, nr, nr, nr, col); }
    const hx = ex + hs * 0.35, hy = ey + hs * 0.05;
    cuteHead(g, hx, hy, { hs, col, col2: o.col2, a1, a2, str: o.str, snoutL: o.snoutL, nose: o.nose, ears: o.ears, earCol: o.earCol });
    const tl = o.tail == null ? 0.15 : o.tail, tc = o.tailCol || col;
    if (o.tailBall) ell(g, -L / 2 - 0.03, by + H * 0.15, 0, 0.07, 0.07, 0.07, 0xffffff);
    else if (tl > 0) {
      const cx = -L / 2 - tl * 0.4, cy = by + H * 0.1 - tl * 0.1; cyl(g, cx, cy, 0, 0.025, 0.045, tl, tc, 0, 0, Math.PI / 2 + 0.4);
      if (o.tuft) ell(g, cx - Math.cos(0.4) * tl / 2, cy - Math.sin(0.4) * tl / 2, 0, 0.055, 0.055, 0.055, o.tuft);
    }
    g.userData.head = { x: hx, y: hy, s: hs, by, L, H, W, leg, ex, ey };
    return g;
  }
  function stripes(g, n, col, thick) {
    const u = g.userData.head; for (let i = 0; i < n; i++) {
      const x = -u.L * 0.4 + (u.L * 0.8) * (i / (n - 1)), f = Math.sqrt(Math.max(0.05, 1 - (x / (u.L / 2)) ** 2)) * 1.03;
      ell(g, x, u.by, 0, thick || 0.025, u.H / 2 * f, u.W / 2 * f, col);
    }
  }
  function spots(g, n, col, r) {
    const u = g.userData.head; let sd = 3; for (let i = 0; i < n; i++) {
      sd = (sd * 16807) % 2147483647; const x = ((sd / 2147483647) - 0.5) * u.L * 0.7; sd = (sd * 16807) % 2147483647; const a = (sd / 2147483647) * Math.PI * 2, f = Math.sqrt(Math.max(0.05, 1 - (x / (u.L / 2)) ** 2));
      ell(g, x, u.by + Math.sin(a) * u.H / 2 * f * 0.98, Math.cos(a) * u.W / 2 * f * 0.98, r, r * 0.8, r, col);
    }
  }
  function mushrooms(g, n, caps, scale) {
    const u = g.userData.head; for (let i = 0; i < n; i++) {
      const x = -u.L * 0.3 + (u.L * 0.55) * (i / Math.max(1, n - 1)), z = ((i % 3) - 1) * u.W * 0.18, s = scale * (0.8 + (i % 2) * 0.4), y = u.by + u.H * 0.42;
      cyl(g, x, y + s * 0.5, z, s * 0.14, s * 0.18, s, 0xf2ecd4); dome(g, x, y + s, z, s * 0.6, s * 0.38, s * 0.6, 0, glow(caps[i % caps.length]));
    }
  }

  // ---------- tweebenige dino's (schattig) ----------
  function cd(o) {
    const g = new THREE.Group(), L = o.L, col = lt(o.col, 0.08), ly = o.leg * 0.8, a1 = o.a1 || P.pink, a2 = o.a2 || P.blue, fn = pastelFn(col, a1, a2, o.str);
    const bodyY = ly + L * 0.3, hs = o.head * 1.3;
    shell(g, 0, bodyY, 0, L * 0.46, L * 0.34, L * 0.3, fn).rotation.z = 0.15;
    shell(g, -L * 0.5, bodyY - L * 0.06, 0, L * 0.34, L * 0.17, L * 0.16, fn).rotation.z = -0.12;
    shell(g, -L * 0.82, bodyY - L * 0.14, 0, L * 0.24, L * 0.1, L * 0.09, fn).rotation.z = -0.15;
    ell(g, L * 0.06, bodyY - L * 0.1, 0, L * 0.36, L * 0.22, L * 0.24, o.col2 || lt(col, 0.55));
    const lr = o.legR || L * 0.09; limb(g, 0, ly + 0.05, L * 0.17, ly + 0.05, lr, col, 0, 0.5, lt(col, 0.4)); limb(g, 0, ly + 0.05, -L * 0.17, ly + 0.05, lr, col, Math.PI, 0.5, lt(col, 0.4));
    const hx = L * 0.5, hy = bodyY + L * 0.3;
    cyl(g, L * 0.36, bodyY + L * 0.13, 0, hs * 0.55, hs * 0.75, L * 0.25, col, 0, 0, -0.9);
    cuteHead(g, hx, hy, { hs, col, col2: o.col2 || lt(col, 0.5), a1, a2, str: o.str, snoutL: o.snoutL == null ? 0.8 : o.snoutL, nose: 0x6a4048, ears: 'none' });
    for (const k of [-1, 1]) { ell(g, L * 0.36, bodyY - L * 0.08, k * L * 0.22, L * 0.05, L * 0.05, L * 0.04, lt(col, 0.3)); for (const j of [-1, 1]) cone(g, hx + hs * 1.3, hy - hs * 0.55, k * hs * 0.22 + j * 0, hs * 0.05, hs * 0.14, 0xffffff, Math.PI, 0, 0); }
    g.userData.head = { x: hx, y: hy, s: hs, L, bodyY };
    return g;
  }

  // ---------- gestalten op twee benen: demonen, trollen, aap (schattig) ----------
  function ch(o) {
    const g = new THREE.Group(), h = o.h, col = lt(o.col, 0.06), b = o.bulk || 1, a1 = o.a1 || P.pink, a2 = o.a2 || P.blue, fn = pastelFn(col, a1, a2, o.str);
    const legL = h * 0.3, tor = h * 0.4, hs = h * (o.headS || 0.2);
    shell(g, 0, legL + tor * 0.5, 0, h * 0.2 * b, tor * 0.58, h * 0.22 * b, fn).rotation.z = -(o.hunch || 0);
    ell(g, h * 0.05, legL + tor * 0.42, 0, h * 0.14 * b, tor * 0.4, h * 0.19 * b, o.col2 || lt(col, 0.5));
    const lr = h * 0.075 * b, paw = o.paw || lt(col, 0.35);
    limb(g, 0, legL, h * 0.11 * b, legL, lr, col, 0, 0.55, paw); limb(g, 0, legL, -h * 0.11 * b, legL, lr, col, Math.PI, 0.55, paw);
    const sh = legL + tor * 0.85, al = h * (o.arm || 0.3);
    limb(g, 0, sh, h * 0.25 * b, al, h * 0.06 * b, col, Math.PI, 0.5, paw); limb(g, 0, sh, -h * 0.25 * b, al, h * 0.06 * b, col, 0, 0.5, paw);
    const hy = sh + hs * 0.75, hx = h * (o.hunch || 0) * 0.5 + hs * 0.15;
    cuteHead(g, hx, hy, { hs, col, col2: o.col2 || lt(col, 0.5), a1, a2, str: o.str, snoutL: o.snoutL == null ? 0.2 : o.snoutL, nose: o.nose, ears: o.ears || 'none', earCol: o.earCol });
    g.userData.head = { x: hx, y: hy, s: hs, h, sh, legL, b };
    return g;
  }
  function horns(g, col, n) { const u = g.userData.head; for (const k of [-1, 1]) cone(g, u.x - u.s * 0.1, u.y + u.s * 1.0, k * u.s * 0.6, u.s * 0.24, u.s * (n || 0.9), col, k * 0.4, 0, -0.2); }
  function crown(g) { const u = g.userData.head; cyl(g, u.x, u.y + u.s * 0.98, 0, u.s * 0.62, u.s * 0.62, u.s * 0.3, 0xffd96a); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; cone(g, u.x + Math.cos(a) * u.s * 0.52, u.y + u.s * 1.28, Math.sin(a) * u.s * 0.52, u.s * 0.14, u.s * 0.36, 0xffd96a); } ell(g, u.x + u.s * 0.6, u.y + u.s * 1.0, 0, u.s * 0.1, u.s * 0.1, u.s * 0.1, 0xff6ab0, glow(0xff6ab0)); }
  function flames(g, n) { const u = g.userData.head; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = i % 2 ? 0xffe27a : 0xff9a4a; cone(g, u.x + Math.cos(a) * u.s * 0.5, u.y + u.s * 1.15 + (i % 2) * u.s * 0.2, Math.sin(a) * u.s * 0.5, u.s * 0.22, u.s * (0.7 + (i % 2) * 0.4), c, 0, 0, 0, glow(c)); } }
  function cracks(g, col) { const u = g.userData.head; for (let i = 0; i < 9; i++) ell(g, h0(u) * 0.03, u.legL + (i / 9) * u.h * 0.4, ((i % 2) * 2 - 1) * u.h * 0.19 * u.b, u.h * 0.014, u.h * 0.05, u.h * 0.012, 0, glow(col)); }
  const h0 = u => u.h;
  function tuft(g, col, n, r) { const u = g.userData.head; for (let i = 0; i < n; i++) { const a = i * 2.4; ell(g, Math.cos(a) * u.h * 0.12, u.legL + u.h * (0.2 + (i % 4) * 0.07), Math.sin(a) * u.h * 0.2 * u.b, r, r, r, col); } }
  function tail(g, col, tip, len) { const u = g.userData.head; cyl(g, -u.h * 0.16, u.legL + u.h * 0.12, 0, 0.02, 0.04, len || 0.35, col, 0, 0, Math.PI / 2 + 0.7); if (tip) cone(g, -u.h * 0.34, u.legL + u.h * 0.0, 0, 0.05, 0.1, tip, 0, 0, Math.PI / 2 + 0.7); }

  function penguin() {
    const g = new THREE.Group(), dark = pastelFn(0x4a5a8c, P.lilac, P.blue, 0.4);
    shell(g, 0, 0.27, 0, 0.19, 0.27, 0.19, dark); ell(g, 0.06, 0.24, 0, 0.14, 0.22, 0.15, 0xfffaf0);
    shell(g, 0.02, 0.56, 0, 0.17, 0.15, 0.16, dark); ell(g, 0.1, 0.55, 0, 0.1, 0.1, 0.12, 0xfffaf0);
    cone(g, 0.2, 0.52, 0, 0.045, 0.1, 0xffa83a, 0, 0, -Math.PI / 2);
    bigEyes(g, 0.15, 0.6, 0.07, 0.035);
    for (const k of [-1, 1]) { ell(g, 0.12, 0.5, k * 0.1, 0.03, 0.025, 0.04, 0xf8a8c0); const f = ell(g, 0, 0.33, k * 0.21, 0.06, 0.18, 0.028, 0x4a5a8c); f.rotation.x = k * 0.3; ell(g, 0.06, 0.02, k * 0.08, 0.08, 0.025, 0.055, 0xffa83a); }
    return g;
  }

  // ---------- specificaties per dier ----------
  const B = {
    konijn: rabbit, schaap: sheep,
    geit: () => { const g = cq({ L: .5, H: .26, W: .2, leg: .28, legR: .028, col: 0xf3ecdf, a1: P.pink, a2: P.mint, neck: .14, neckUp: .8, head: .09, ears: 'droop', earCol: 0xe6d6bc, tail: .1, snoutL: .35 });
      const u = g.userData.head; for (const k of [-1, 1]) cone(g, u.x - u.s * .2, u.y + u.s * .95, k * u.s * .4, u.s * .16, u.s * 1.1, 0xe3d2ae, 0, 0, .5 * k); cone(g, u.x + u.s * .5, u.y - u.s * .85, 0, u.s * .13, u.s * .45, P.lilac, Math.PI, 0, 0); return g; },
    kip: () => { const g = cq({ L: .3, H: .3, W: .24, leg: .1, legR: .02, col: 0xfff6ea, a1: P.yellow, a2: P.pink, neck: .06, head: .11, ears: 'none', tail: .1, snoutL: .1, nose: 0xff9a3a, legCol: 0xffb04a }); const u = g.userData.head; for (let i = 0; i < 3; i++) ell(g, u.x - .02, u.y + u.s * (.95 + (i === 1 ? .1 : 0)), (i - 1) * u.s * .3, u.s * .18, u.s * .26, u.s * .14, 0xff5a5a); return g; },
    zebra: () => { const g = cq({ L: .8, H: .38, W: .26, leg: .4, legR: .03, col: 0xffffff, a1: P.pink, a2: P.blue, neck: .3, neckUp: .9, head: .13, ears: 'point', earCol: 0xeaeaf5, tail: .22, tailCol: 0x555a78, tuft: 0x555a78, snoutL: .45, str: .22 });
      stripes(g, 8, 0x4a4e6a); const u = g.userData.head; for (let i = 0; i < 4; i++) ell(g, u.ex - .07 + i * .045, u.ey - .04 + i * .06, 0, .02, .035, .055, 0x4a4e6a); return g; },
    giraf: () => { const g = cq({ L: .7, H: .36, W: .24, leg: .7, legR: .03, col: 0xf9d36c, a1: P.peach, a2: P.pink, neck: 1.0, neckUp: 1.2, head: .12, neckR: .065, ears: 'point', earCol: 0xf9d36c, tail: .25, tailCol: 0xf9d36c, tuft: 0xd98a4a, snoutL: .35 });
      spots(g, 26, 0xe39a5a, .05); const u = g.userData.head; for (const k of [-1, 1]) { cyl(g, u.x - .02, u.y + u.s * 1.05, k * .045, .014, .014, .12, 0xd9a860); ell(g, u.x - .02, u.y + u.s * 1.05 + .07, k * .045, .026, .026, .026, 0xf08aa8); } return g; },
    olifant: () => { const g = cq({ L: 1.1, H: .68, W: .55, leg: .4, legR: .09, col: 0xbcc0d8, a1: P.lilac, a2: P.blue, neck: .1, neckUp: .4, head: .3, ears: 'big', earCol: 0xb0b4d0, tail: .3, tuft: 0xa0a4c0, snoutL: .1 });
      const u = g.userData.head; let px = u.x + u.s * .85, py = u.y - u.s * .35; for (let i = 0; i < 4; i++) { cyl(g, px, py, 0, .06 - i * .008, .075 - i * .008, .2, 0xbcc0d8, 0, 0, .25 + i * .35); ell(g, px, py, 0, .07 - i * .01, .07 - i * .01, .07 - i * .01, 0xbcc0d8); px += .08 - i * .01; py -= .17; }
      for (const k of [-1, 1]) cone(g, u.x + u.s * .75, u.y - u.s * .6, k * u.s * .5, .035, .26, 0xfff6e0, 0, 0, -1.2); return g; },
    tijger: () => { const g = cq({ L: .8, H: .34, W: .27, leg: .26, legR: .05, col: 0xf8aa52, a1: P.yellow, a2: P.peach, neck: .1, head: .16, ears: 'round', tail: .5, tailCol: 0xf8aa52, tuft: 0x4a3a5a, snoutL: .35, str: .25 });
      stripes(g, 9, 0x4a3a5a, .03); return g; },
    leeuw: () => { const g = cq({ L: .75, H: .36, W: .27, leg: .3, legR: .05, col: 0xf6c468, a1: P.yellow, a2: P.peach, neck: .1, head: .15, ears: 'round', tail: .45, tailCol: 0xf6c468, tuft: 0xc9773a, snoutL: .35 });
      const u = g.userData.head; shell(g, u.x - .1, u.y - .02, 0, .26, .27, .27, pastelFn(0xd98a4a, P.pink, P.yellow, .55)); cuteHead(g, u.x + .01, u.y - .01, { hs: u.s * .88, col: 0xf6c468, a1: P.yellow, a2: P.peach, snoutL: .35, ears: 'round' }); return g; },
    ijsbeer: () => { const g = cq({ L: .85, H: .48, W: .38, leg: .26, legR: .07, col: 0xffffff, a1: P.blue, a2: P.pink, neck: .12, neckUp: .3, head: .17, ears: 'round', tail: .06, snoutL: .5, nose: 0x3a3a50, str: .35 }); return g; },
    kameel: () => { const g = cq({ L: .8, H: .42, W: .28, leg: .5, legR: .035, col: 0xeccb94, a1: P.peach, a2: P.yellow, neck: .55, neckUp: 1.0, head: .12, ears: 'round', tail: .2, snoutL: .45 });
      const u = g.userData.head; shell(g, .08, u.by + u.H * .55, 0, .16, .18, .15, pastelFn(0xeccb94, P.pink, P.yellow, .4)); shell(g, -.18, u.by + u.H * .5, 0, .13, .15, .14, pastelFn(0xeccb94, P.pink, P.yellow, .4)); return g; },
    aap: () => { const g = ch({ h: .6, col: 0xbf8a58, col2: 0xffe0bc, a1: P.peach, a2: P.pink, arm: .5, bulk: .85, hunch: .3, headS: .24, snoutL: .1, ears: 'round', earCol: 0xbf8a58, paw: 0xffe0bc });
      const u = g.userData.head; ell(g, u.x + u.s * .6, u.y - u.s * .15, 0, u.s * .5, u.s * .55, u.s * .6, 0xffe0bc); bigEyes(g, u.x + u.s * .9, u.y + u.s * .15, u.s * .32, u.s * .17);
      cyl(g, -.1, .26, 0, .025, .03, .34, 0xbf8a58, 0, 0, .9); cyl(g, -.26, .4, 0, .025, .025, .26, 0xbf8a58, 0, 0, -.5); ell(g, -.34, .52, 0, .035, .035, .035, 0xbf8a58); return g; },
    pinguin: penguin,
    triceratops: () => { const g = cq({ L: 1.0, H: .45, W: .45, leg: .22, legR: .08, col: 0xa6d88a, a1: P.mint, a2: P.yellow, neck: .1, neckUp: .3, head: .21, ears: 'none', tail: .35, tuft: 0xa6d88a, snoutL: .3 });
      const u = g.userData.head; shell(g, u.x - .16, u.y + .05, 0, .06, .32, .36, pastelFn(0xf0a8c8, P.lilac, P.pink, .6)); for (const k of [-1, 1]) cone(g, u.x + .1, u.y + .21, k * .1, .04, .28, 0xfff3d6, 0, 0, -.7); cone(g, u.x + .32, u.y - .02, 0, .04, .16, 0xfff3d6, 0, 0, -1.4); return g; },
    ankylosaurus: () => { const g = cq({ L: 1.0, H: .32, W: .5, leg: .15, legR: .08, col: 0xd8c48a, a1: P.peach, a2: P.mint, neck: .08, neckUp: .2, head: .15, ears: 'none', tail: .4, snoutL: .3 });
      const u = g.userData.head; shell(g, 0, u.by + .06, 0, .5, .3, .32, pastelFn(0x9fd8c2, P.blue, P.lilac, .55)); for (let i = 0; i < 12; i++) { const x = -.4 + (i % 6) * .16, z = (i < 6 ? -1 : 1) * .22; cone(g, x, u.by + .17, z, .04, .12, 0xfff3d6); } ell(g, -.72, u.by - .02, 0, .1, .09, .13, 0xb89a6a); return g; },
    brachiosaurus: () => { const g = cq({ L: 1.1, H: .55, W: .45, leg: .4, legR: .09, col: 0x9fdcb8, a1: P.blue, a2: P.yellow, neck: 1.3, neckUp: 1.25, head: .13, neckR: .09, ears: 'none', tail: .5, tuft: 0x9fdcb8, snoutL: .3 }); return g; },
    paddenstoelwolf: () => { const g = cq({ L: .95, H: .38, W: .26, leg: .42, legR: .04, col: 0x6a72c4, a1: P.lilac, a2: 0x7ad8e8, neck: .12, neckUp: .6, head: .2, ears: 'point', earCol: 0x6a72c4, tail: .5, tuft: 0x7ad8e8, snoutL: .8, nose: 0x2a2f4c, str: .5 }); mushrooms(g, 7, [0xc084fc, 0x4ee0f4, 0xf9a8d4], .22); return g; },
    trex: () => cd({ L: 1.0, leg: .4, col: 0xa9cf78, a1: P.yellow, a2: P.mint, head: .24, snoutL: .8 }),
    carnotaurus: () => { const g = cd({ L: .85, leg: .36, col: 0xf08a6a, a1: P.peach, a2: P.pink, head: .2, snoutL: .55 }); horns(g, 0xfff3d6, .8); return g; },
    raptor: () => { const g = cd({ L: .6, leg: .28, col: 0x7ccfae, a1: P.blue, a2: P.mint, head: .13, snoutL: .7, legR: .035 }); const u = g.userData.head; for (let i = 0; i < 5; i++) ell(g, -.18 + i * .07, u.bodyY + .12, 0, .02, .1, .11, 0x3f9a84); return g; },
    spinosaurus: () => { const g = cd({ L: 1.0, leg: .38, col: 0x7cc3e4, a1: P.lilac, a2: P.mint, head: .17, snoutL: 1.2 }); const u = g.userData.head; shell(g, -.05, u.bodyY + .36, 0, .03, .36, .38, pastelFn(0xff9a6a, P.pink, P.yellow, .7)).rotation.z = .1; return g; },
    vuurdemon: () => { const g = ch({ h: 1.0, col: 0xf27a5a, col2: 0xffd0a0, a1: P.yellow, a2: P.pink, bulk: 1.1, headS: .22 }); horns(g, 0x6a4a8a, 1.0); flames(g, 6); tail(g, 0xf27a5a, 0xffe27a, .4); return g; },
    lavademon: () => { const g = ch({ h: 1.1, col: 0x6a5a68, col2: 0x8a7a88, a1: P.lilac, a2: P.pink, bulk: 1.3, headS: .2, hunch: .12 }); horns(g, 0x3a2f3a, .7); cracks(g, 0xffa23a); const u = g.userData.head; for (const k of [-1, 1]) ell(g, u.x + u.s * .64, u.y - u.s * .22, k * u.s * .6, u.s * .15, u.s * .13, u.s * .2, 0xffa23a, glow(0xffa23a)); return g; },
    demonkoning: () => { const g = ch({ h: 1.3, col: 0xc84a7a, col2: 0xf0a0c0, a1: P.lilac, a2: P.pink, bulk: 1.3, headS: .2 }); horns(g, 0x5a3a7a, 1.3); crown(g); const u = g.userData.head; shell(g, -.16, u.legL + u.h * .2, 0, .03, .5, .38, pastelFn(0x7a4aa8, P.lilac, P.pink, .5)); tail(g, 0xc84a7a, 0xffd96a, .4); return g; },
    bergtrol: () => { const g = ch({ h: 1.1, col: 0xbcc0cc, col2: 0xdcdfe8, a1: P.blue, a2: P.lilac, bulk: 1.5, arm: .38, hunch: .18, headS: .21, snoutL: .3 }); const u = g.userData.head; for (let i = 0; i < 6; i++) ell(g, (i % 2) * .05 - .02, u.legL + .12 + i * .07, ((i % 3) - 1) * .2, .08, .06, .08, 0xa4a8b8); for (let i = 0; i < 3; i++) ell(g, -.02, u.sh + .05, (i - 1) * .13, .09, .07, .09, 0x9cd08a); return g; },
    mostrol: () => { const g = ch({ h: 1.05, col: 0x9fdc88, col2: 0xe0f4c8, a1: P.yellow, a2: P.mint, bulk: 1.4, arm: .38, hunch: .22, headS: .21, snoutL: .3 }); tuft(g, 0x6cc070, 14, .09); const u = g.userData.head; for (let i = 0; i < 4; i++) { cone(g, u.x - .05, u.y + u.s * .95, (i - 1.5) * .06, .02, .14, 0x6cc070); } ell(g, u.x - .02, u.y + u.s * 1.1, .08, .03, .03, .03, 0xff8ac0); ell(g, u.x - .04, u.y + u.s * 1.08, -.07, .03, .03, .03, 0xfff0a0); return g; },
    moerastrol: () => { const g = ch({ h: 1.05, col: 0xb4a06a, col2: 0xe6d8a8, a1: P.mint, a2: P.peach, bulk: 1.45, arm: .4, hunch: .26, headS: .22, snoutL: .35 }); tuft(g, 0x8a7a4a, 10, .08); for (let i = 0; i < 4; i++) cone(g, (i - 1.5) * .08, .42 - i * .04, .2, .03, .16, 0xb4e06a, Math.PI, 0, 0); return g; },
    ijstrol: () => { const g = ch({ h: 1.15, col: 0xc4ecfa, col2: 0xf0fbff, a1: P.lilac, a2: P.blue, bulk: 1.3, arm: .38, hunch: .14, headS: .21, snoutL: .3 }); const u = g.userData.head; for (let i = 0; i < 7; i++) cone(g, (i % 3 - 1) * .08, u.sh + .05 + (i % 2) * .05, (i - 3) * .06, .035, .2 + (i % 3) * .05, 0xf0fbff, 0, 0, 0, glow(0xdff4ff)); return g; },
    bostrol: () => { const g = ch({ h: 1.15, col: 0xcaa070, col2: 0xf0d8b0, a1: P.mint, a2: P.peach, bulk: 1.35, arm: .4, hunch: .22, headS: .21, snoutL: .3 }); const u = g.userData.head; for (let i = 0; i < 6; i++) { const z = (i - 2.5) * .08; cyl(g, -.05, u.sh + .1, z, .012, .02, .3 + (i % 2) * .1, 0x9a7040, 0, 0, (i - 2.5) * .15); ell(g, -.05 + (i - 2.5) * .03, u.sh + .32 + (i % 2) * .1, z, .08, .06, .08, i % 2 ? 0x8ad07a : 0xf8a8c8); } return g; },
    lavatrol: () => { const g = ch({ h: 1.25, col: 0x7a6a72, col2: 0x9a8a92, a1: P.lilac, a2: P.pink, bulk: 1.55, arm: .4, hunch: .22, headS: .22, snoutL: .35 }); cracks(g, 0xffa23a); const u = g.userData.head; for (const k of [-1, 1]) ell(g, u.x + u.s * .64, u.y - u.s * .22, k * u.s * .6, u.s * .15, u.s * .13, u.s * .2, 0xffa23a, glow(0xffa23a)); return g; },
    koningstrol: () => { const g = ch({ h: 1.4, col: 0xaa98e0, col2: 0xd8ccf6, a1: P.pink, a2: P.blue, bulk: 1.55, arm: .4, hunch: .12, headS: .21, snoutL: .35 }); crown(g); const u = g.userData.head; for (const k of [-1, 1]) ell(g, 0, u.sh, k * .34, .1, .08, .1, 0xe6e0f8); return g; }
  };

  // een bezoeker als klein mensje (grote kop, schattig)
  const SHIRT = [0xf28a80, 0x7ab8f0, 0x8adf9a, 0xf8dc6a, 0xc79af0, 0xf8b070, 0x7adcc8, 0xf49ac0], SKIN = [0xffdcb8, 0xf0c08e, 0xc98e60, 0xffe4c8], HAIR = [0x4a3424, 0x8a5a30, 0xf0cf7a, 0xc8c8d0, 0x2a2430], PANTS = [0x5a6c8a, 0x6a7a96, 0x9aa4ae, 0x8a6a5a];
  function person(seed) {
    const g = new THREE.Group(), pk = (a, n) => a[Math.abs(Math.floor(seed * 7.3 + n * 3.1)) % a.length];
    const shirt = pk(SHIRT, 1), skin = pk(SKIN, 2), hair = pk(HAIR, 3), pants = pk(PANTS, 4);
    limb(g, 0, 0.34, 0.06, 0.34, 0.04, pants, 0, 0.6, 0x5a4a44); limb(g, 0, 0.34, -0.06, 0.34, 0.04, pants, Math.PI, 0.6, 0x5a4a44);
    shell(g, 0, 0.5, 0, 0.1, 0.17, 0.11, pastelFn(shirt, P.yellow, P.pink, 0.3));
    limb(g, 0, 0.62, 0.14, 0.24, 0.03, shirt, Math.PI, 0.6, skin); limb(g, 0, 0.62, -0.14, 0.24, 0.03, shirt, 0, 0.6, skin);
    ell(g, 0, 0.78, 0, 0.12, 0.125, 0.115, skin); dome(g, -0.01, 0.8, 0, 0.125, 0.11, 0.12, hair);
    bigEyes(g, 0.1, 0.79, 0.05, 0.026); for (const k of [-1, 1]) ell(g, 0.09, 0.74, k * 0.08, 0.02, 0.016, 0.028, 0xf8a8c0);
    g.userData.h = 0.95; return g;
  }
  const api = { forceProc: false, usePlush: false };
  function build(id) {
    if (!api.forceProc && typeof TURN !== 'undefined') { const t = TURN.build(id); if (t) return t; }                  // draaitafel-sprite (Gemini)
    if (!api.forceProc && api.usePlush && typeof PLUSH !== 'undefined') { const p = PLUSH.build(id); if (p) return p; }   // knuffel (uitgeschakeld)
    const f = B[id]; if (!f) return null;
    const g = f(); const box3 = new THREE.Box3().setFromObject(g); g.userData.h = box3.max.y; return g;
  }
  function animate(g, t, moving) {
    if (g.userData.turn) return TURN.animate(g, t, moving);
    if (g.userData.plush) return PLUSH.animate(g, t, moving);
    if (g.userData.hop) { g.position.y = moving ? Math.abs(Math.sin(t * 9)) * 0.1 : 0; return; }
    const L = g.userData.legs; if (!L) return;
    for (const l of L) l.p.rotation.z = moving ? Math.sin(t * 6 + l.ph) * l.amp * 0.8 : l.p.rotation.z * 0.8;
    g.position.y = moving ? Math.abs(Math.sin(t * 7)) * 0.03 : 0;
  }
  Object.assign(api, { build, person, animate, has: id => !!B[id] });
  return api;
})();
