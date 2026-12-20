'use strict';
// "Knuffel"-modellen: elk 2D-dierplaatje (assets/<id>.png) wordt opgepompt tot een echt 3D-volume.
// Voorkant = het plaatje zelf, achterkant = het door Gemini getekende achteraanzicht (assets/<id>_back.png, anders de gespiegelde voorkant).
// Zo lijkt het 3D-model precies op de 2D-afbeelding. Werkt niet als de browser de plaatjes in WebGL weigert (file://): dan blijft het bouwmodel.
const PLUSH = (function () {
  // hoogte in tegels, en of het plaatje naar links kijkt ('L') of naar rechts/voren ('R')
  const SPEC = {
    konijn: [.5, 'L'], schaap: [.6, 'R'], geit: [.75, 'L'], zebra: [.9, 'L'], giraf: [1.9, 'L'], olifant: [1.2, 'L'], aap: [.65, 'R'], tijger: [.85, 'R'], pinguin: [.7, 'R'],
    ijsbeer: [.9, 'R'], kameel: [1.2, 'R'], leeuw: [.95, 'R'], triceratops: [.95, 'L'], ankylosaurus: [.65, 'R'], brachiosaurus: [1.8, 'L'], raptor: [.85, 'R'],
    spinosaurus: [.95, 'R'], carnotaurus: [.95, 'R'], trex: [1.15, 'R'], vuurdemon: [1.0, 'R'], lavademon: [1.1, 'R'], demonkoning: [1.3, 'R'], bergtrol: [1.2, 'R'],
    mostrol: [1.1, 'R'], moerastrol: [1.1, 'R'], ijstrol: [1.2, 'R'], bostrol: [1.2, 'R'], lavatrol: [1.3, 'R'], koningstrol: [1.5, 'R'], paddenstoelwolf: [1.0, 'R']
  };
  const img = {}, state = {}, data = {}, built = {};
  function loadOne(name) {
    return new Promise(res => { const im = new Image(); im.onload = () => { img[name] = im; res(true); }; im.onerror = () => res(false); im.src = 'assets/' + name + '.png'; });
  }
  let ready0 = null;
  function load() { if (!ready0) ready0 = Promise.all(Object.keys(SPEC).flatMap(id => [loadOne(id), loadOne(id + '_back')])); return ready0; }
  function pixels(name) {        // pixeldata van een plaatje; null als de browser dat blokkeert
    if (data[name] !== undefined) return data[name];
    const im = img[name]; if (!im) return null;
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    try { return (data[name] = { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }); } catch (e) { return (data[name] = null); }
  }
  const ready = id => !!SPEC[id] && !!pixels(id);

  function make(id) {
    const P = pixels(id), W = P.w, Hh = P.h, a = (x, y) => P.d[(y * W + x) * 4 + 3];
    let x0 = W, y0 = Hh, x1 = 0, y1 = 0;
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (a(x, y) > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, cell = Math.max(bw, bh) / 80, nx = Math.ceil(bw / cell), ny = Math.ceil(bh / cell);
    const worldH = SPEC[id][0], k = worldH / bh, wW = bw * k, mir = SPEC[id][1] === 'L';
    // alpha per roosterpunt + afstand tot de rand (chamfer)
    const N = (nx + 1) * (ny + 1), alpha = new Uint8Array(N), dist = new Float32Array(N), idx = (i, j) => j * (nx + 1) + i;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const px = Math.min(W - 1, Math.round(x0 + i * cell)), py = Math.min(Hh - 1, Math.round(y0 + j * cell)); alpha[idx(i, j)] = a(px, py) > 128 ? 1 : 0; dist[idx(i, j)] = alpha[idx(i, j)] ? 1e9 : 0; }
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { let d = dist[idx(i, j)]; if (i > 0) d = Math.min(d, dist[idx(i - 1, j)] + 1); if (j > 0) d = Math.min(d, dist[idx(i, j - 1)] + 1); if (i > 0 && j > 0) d = Math.min(d, dist[idx(i - 1, j - 1)] + 1.41); if (i < nx && j > 0) d = Math.min(d, dist[idx(i + 1, j - 1)] + 1.41); dist[idx(i, j)] = d; }
    for (let j = ny; j >= 0; j--) for (let i = nx; i >= 0; i--) { let d = dist[idx(i, j)]; if (i < nx) d = Math.min(d, dist[idx(i + 1, j)] + 1); if (j < ny) d = Math.min(d, dist[idx(i, j + 1)] + 1); if (i < nx && j < ny) d = Math.min(d, dist[idx(i + 1, j + 1)] + 1.41); if (i > 0 && j < ny) d = Math.min(d, dist[idx(i - 1, j + 1)] + 1.41); dist[idx(i, j)] = d; }
    const reach = 0.3 * Math.max(nx, ny), thick = Math.min(wW, worldH) * 0.3;     // halve dikte
    const pos = [[], []], uv = [[], []], col = [[], []], ind = [];
    for (const s of [0, 1]) {                                                       // 0 = voor, 1 = achter
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const t = Math.min(1, dist[idx(i, j)] / reach), z = alpha[idx(i, j)] ? thick * (1 - Math.pow(1 - t, 3)) : 0, px = x0 + i * cell, py = y0 + j * cell;
        pos[s].push((i / nx - 0.5) * wW, (1 - j / ny) * worldH, s ? -z : z);
        const u = s ? (x0 + x1 + 1 - px) / W : px / W; uv[s].push(u, 1 - py / Hh);
      }
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a0 = idx(i, j), b = idx(i + 1, j), c = idx(i, j + 1), d = idx(i + 1, j + 1); ind.push([a0, c, b, b, c, d]); }
    // indices: voor tegen de klok in (gezien vanaf +z), achter omgekeerd
    const idsFront = [], idsBack = [];
    for (const q of ind) { idsFront.push(q[0], q[1], q[2], q[3], q[4], q[5]); idsBack.push(q[0], q[2], q[1], q[3], q[5], q[4]); }
    const mats = [], gs = [];
    for (const s of [0, 1]) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos[s], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv[s], 2));
      g.setIndex(s ? idsBack : idsFront); g.computeVertexNormals();
      const n = g.attributes.normal, c = new Float32Array(n.count * 3), L = new THREE.Vector3(0.35, 0.7, s ? -0.6 : 0.6).normalize();
      for (let v = 0; v < n.count; v++) { const dot = n.getX(v) * L.x + n.getY(v) * L.y + n.getZ(v) * L.z, sh = (0.86 + 0.14 * Math.max(0, Math.min(1, 0.3 + dot * 0.9))) * (s ? 0.95 : 1); c[v * 3] = c[v * 3 + 1] = c[v * 3 + 2] = sh; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); gs.push(g);
      const useBack = s && img[id + '_back'] && pixels(id + '_back'), im = useBack ? img[id + '_back'] : img[id];
      const tex = new THREE.Texture(im); tex.needsUpdate = true; tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
      mats.push(new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5, side: THREE.FrontSide }));
    }
    return { gs, mats, h: worldH, w: wW, mir };
  }
  function build(id) {
    if (!ready(id)) return null; const m = built[id] || (built[id] = make(id));
    const g = new THREE.Group(), piv = new THREE.Group(); g.add(piv);
    for (const s of [0, 1]) piv.add(new THREE.Mesh(m.gs[s], m.mats[s]));
    if (m.mir) piv.scale.x = -1;
    g.userData = { plush: true, h: m.h, w: m.w, piv, hop: id === 'konijn' };
    return g;
  }
  function animate(g, t, moving) {
    const u = g.userData, p = u.piv, k = u.h;
    if (moving) { const s = Math.sin(t * (u.hop ? 9 : 7)); p.position.y = Math.abs(s) * k * (u.hop ? 0.18 : 0.07); p.rotation.z = (u.hop ? 0.06 : 0.09) * Math.sin(t * (u.hop ? 4.5 : 3.5)); p.scale.y = 1 + 0.03 * s; }
    else { p.position.y *= 0.8; p.rotation.z *= 0.8; p.scale.y = 1 + 0.015 * Math.sin(t * 2); }
  }
  return { load, ready, build, animate, SPEC, ids: Object.keys(SPEC), count: () => Object.keys(img).length };
})();
