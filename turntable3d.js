'use strict';
// Draaitafel-sprites: een dier uit 7 getekende hoeken (assets/<id>_t0..t6.png, gemaakt met genereer-draaitafel.py), de andere kant gespiegeld.
// t0 = recht van voren (0 graden), t3 = zijkant (90), t6 = recht van achteren (180); de hoeken 1-5 kijken naar rechts. Samen met spiegelen: 12 richtingen.
// Per frame wordt de hoek gekozen die past bij de kijkrichting van de camera ten opzichte van de looprichting van het dier.
const TURN = (function () {
  const N = 7;
  const H = { konijn: .5, schaap: .65, geit: .75, kip: .5, zebra: .95, giraf: 1.9, olifant: 1.2, aap: .65, tijger: .85, pinguin: .7, ijsbeer: .9, kameel: 1.2, leeuw: .95,
    triceratops: .95, ankylosaurus: .65, brachiosaurus: 1.8, raptor: .85, spinosaurus: .95, carnotaurus: .95, trex: 1.15, vuurdemon: 1.0, lavademon: 1.1, demonkoning: 1.3,
    bergtrol: 1.2, mostrol: 1.1, moerastrol: 1.1, ijstrol: 1.2, bostrol: 1.2, lavatrol: 1.3, koningstrol: 1.5, paddenstoelwolf: 1.0 };   // hoogte in tegels
  const img = {}, tex = {}, ok = {}, st = {}, prom = {};
  const plane = new THREE.PlaneGeometry(1, 1); plane.translate(0, 0.5, 0);
  const shadowGeo = new THREE.CircleGeometry(1, 20), shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false });
  const loadOne = (id, k) => new Promise(res => { const im = new Image(); im.onload = () => { img[id + k] = im; res(true); }; im.onerror = () => res(false); im.src = 'assets/' + id + '_t' + k + '.png'; });
  function request(id) {           // plaatjes van een dier pas laden als ze nodig zijn
    if (!H[id]) return Promise.resolve(false);
    if (!prom[id]) { st[id] = 'laden'; prom[id] = Promise.all([...Array(N).keys()].map(k => loadOne(id, k))).then(r => (st[id] = r.every(Boolean) ? 'ok' : 'mist') === 'ok'); }
    return prom[id];
  }
  const loadAll = () => Promise.all(Object.keys(H).map(request));
  function usable(id) {            // door de browser toegestaan als WebGL-textuur?
    if (ok[id] !== undefined) return ok[id];
    try { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.drawImage(img[id + 0], 0, 0, 4, 4); g.getImageData(0, 0, 1, 1); return (ok[id] = true); } catch (e) { return (ok[id] = false); }
  }
  function ready(id) { if (!H[id]) return false; request(id); return st[id] === 'ok' && usable(id); }
  function texOf(id, k) { const n = id + k; if (!tex[n]) { const t = new THREE.Texture(img[n]); t.needsUpdate = true; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; tex[n] = t; } return tex[n]; }
  function build(id) {
    if (!ready(id)) return null;
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ map: texOf(id, 0), alphaTest: 0.5, side: THREE.DoubleSide }), mesh = new THREE.Mesh(plane, mat);
    const sh = new THREE.Mesh(shadowGeo, shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.01; sh.scale.set(H[id] * 0.42, H[id] * 0.42 * 0.7, 1); g.add(sh);
    g.add(mesh); g.userData = { turn: true, id, h: H[id], mesh, mat, view: -1, hd: 0 };
    return g;
  }
  const _v = new THREE.Vector3(), STEP = Math.PI / (N - 1);
  // g: het diermodel, camPos: camerapositie, hd: looprichting van het dier (zelfde afspraak als rotation.y van de andere modellen)
  function update(g, camPos, hd) {
    const u = g.userData; g.getWorldPosition(_v); let cx = camPos.x - _v.x, cz = camPos.z - _v.z; const len = Math.hypot(cx, cz) || 1; cx /= len; cz /= len;
    const fx = Math.cos(hd), fz = -Math.sin(hd), a = fx * cx + fz * cz, side = fx * cz + fz * (-cx), phi = Math.atan2(side, a);
    const idx = Math.min(N - 1, Math.round(Math.abs(phi) / STEP)), flip = phi < 0;
    g.rotation.y = Math.atan2(cx, cz);
    if (u.view !== idx) { u.view = idx; u.mat.map = texOf(u.id, idx); u.mat.needsUpdate = true; u.aspect = img[u.id + idx].naturalWidth / img[u.id + idx].naturalHeight; }
    u.mesh.scale.set((flip ? -1 : 1) * u.h * u.aspect, u.h * (u.sq || 1), 1);
  }
  function animate(g, t, moving) {
    const u = g.userData; if (moving) { const s = Math.sin(t * 8); u.mesh.position.y = Math.abs(s) * u.h * 0.07; u.sq = 1 + 0.04 * s; } else { u.mesh.position.y *= 0.8; u.sq = 1 + 0.015 * Math.sin(t * 2); }
  }
  return { request, load: loadAll, loadAll, ready, build, update, animate, IDS: Object.keys(H), count: () => Object.keys(img).length };
})();
