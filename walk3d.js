'use strict';
// 3D rondwandeling als bezoeker. PC: klik = muis vastzetten, WASD lopen, Shift rennen, E vangen, Esc stoppen.
// Touch: links een zwevende stuurknop, rechts slepen om rond te kijken.
(function () {
  if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;   // hex-kleuren als sRGB, anders te bleek
  const v3 = document.getElementById('v3'), cv3 = document.getElementById('cv3');
  const EYE = 1.5, SPEED = 3.2;   // camerahoogte: boven de hekken (0,75) uit, zodat je de dieren goed ziet
  const SIZE = { boom: 2.1, fontein: 1.5, standbeeld: 1.7, reuzenrad: 3.4, carrousel: 2.1, slide: 1.6, bank: 0.8, bloem: 0.6, lantaarn: 1.5,
    olifant: 1.7, giraf: 2.0, brachiosaurus: 2.6, trex: 2.0, carnotaurus: 1.7, spinosaurus: 1.7, triceratops: 1.4, ankylosaurus: 1.1, raptor: 1.1,
    paddenstoelwolf: 1.6, demonkoning: 1.7, koningstrol: 1.9, bergtrol: 1.6, mostrol: 1.5, moerastrol: 1.5, ijstrol: 1.6, bostrol: 1.6, lavatrol: 1.8,
    tijger: 1.0, ijsbeer: 1.2, kameel: 1.4, zebra: 1.1, leeuw: 1.2, konijn: 0.45, schaap: 0.8, geit: 0.8, pinguin: 0.7, aap: 0.8 };
  const player = { x: 0, y: 0, yaw: 0, pitch: 0 }, keys = new Set();
  let animObjs = [], plushN = -1, artN = 0, renderer, scene, camera, ground, groundTex, gcv, staticG, dynG, active = false, building = false, built = -1, raf = 0, lastT = 0;
  window.__walk = { player, keys, step: dt => move(dt), staticCount: () => staticG ? staticG.children.length : -1, rebuild: () => rebuild(), renderGround: () => renderGround() };
  let touchMove = { x: 0, y: 0 }, look = { dx: 0, dy: 0 }, mouseLook = false, nearLoose = null;
  const mats = {}, dyn = new Map();

  // ---- sprites ----
  const tainted = c => { try { c.getContext('2d').getImageData(0, 0, 1, 1); return false; } catch (e) { return true; } };
  function spriteMat(k, draw, fb) {
    if (mats[k]) return mats[k];
    let c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d'));
    if (fb && tainted(c)) { c = document.createElement('canvas'); c.width = c.height = 256; fb(c.getContext('2d')); }   // plaatje geblokkeerd -> emoji
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return (mats[k] = new THREE.SpriteMaterial({ map: t, transparent: true, alphaTest: 0.04 }));
  }
  const matFor = id => spriteMat('s:' + id + (IMG[id] ? '#' : ''), g => drawSprite(g, id, 128, 128, 180), g => drawEmojiDef(g, defOf(id), 128, 128, 180));
  function fenceMat(id, x, y) {
    const neighbours = [...D4, [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([dx, dy]) => isFence(x + dx, y + dy) ? '1' : '0').join('');
    return spriteMat('f:' + id + ':' + neighbours, g => {
      g.scale(256 / TILE, 256 / TILE); g.translate(-x * TILE, -y * TILE); drawFence(x, y, id, g);
    });
  }
  const emojiMat = e => spriteMat('e:' + e, g => { g.font = '200px ' + EMOJI_FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 128, 135); });
  function mkSprite(mat, size, x, z) {
    const s = new THREE.Sprite(mat); s.center.set(0.5, 0.02); s.scale.set(size, size, 1); s.position.set(x, 0, z); return s;
  }

  // ---- wereld opbouwen ----
  let groundArt = true, farMesh = null;
  function newGroundCanvas(wpx, hpx) { gcv = document.createElement('canvas'); gcv.width = wpx; gcv.height = hpx; }
  function renderGround() {
    // alleen het terrein + een rand van 6 tegels; de resolutie per tegel past zich aan zodat de textuur nooit groter dan 4096 px wordt
    const L = land(), M = 6, rx0 = Math.max(0, L.x0 - M), ry0 = Math.max(0, L.y0 - M), rx1 = Math.min(WORLD, L.x0 + L.w + M), ry1 = Math.min(WORLD, L.y0 + L.h + M), rw = rx1 - rx0, rh = ry1 - ry0;
    const T = Math.max(8, Math.min(48, Math.floor(4096 / Math.max(rw, rh))));
    if (!gcv || gcv.width !== rw * T || gcv.height !== rh * T) {
      newGroundCanvas(rw * T, rh * T); if (groundTex) groundTex.dispose();
      groundTex = new THREE.CanvasTexture(gcv); groundTex.encoding = THREE.sRGBEncoding; groundTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      ground.material.map = groundTex; ground.material.needsUpdate = true; ground.geometry.dispose(); ground.geometry = new THREE.PlaneGeometry(rw, rh);
    }
    ground.position.set(rx0 + rw / 2, 0, ry0 + rh / 2);
    const useArt = groundArt, g = gcv.getContext('2d'), oc = ENV3D.THEMES[ENV3D.current() || 'aarde'].outer;
    for (let y = ry0; y < ry1; y++) for (let x = rx0; x < rx1; x++) {
      const px = (x - rx0) * T, py = (y - ry0) * T;
      if (!inLand(x, y)) { g.fillStyle = ((x + y) & 1) ? oc[0] : oc[1]; g.fillRect(px, py, T, T); continue; }
      const fid = floorAt(x, y), im = useArt ? IMG['tex_' + fid] : null;
      if (im) g.drawImage(im, px, py, T + 0.6, T + 0.6); else { g.fillStyle = ((x + y) & 1) ? FLOORS[fid].c1 : FLOORS[fid].c2; g.fillRect(px, py, T + 0.6, T + 0.6); }
      const o = objAt(x, y);
      if (o === 'pad' || o === 'ingang') {
        if (useArt && IMG.tex_pad) g.drawImage(IMG.tex_pad, px, py, T + 0.6, T + 0.6);
        else { g.fillStyle = '#d2b48c'; g.fillRect(px, py, T + 0.6, T + 0.6); g.strokeStyle = '#b08d63'; g.lineWidth = Math.max(1, T / 24); g.strokeRect(px + T / 16, py + T / 16, T - T / 8, T - T / 8); }
      }
    }
    g.strokeStyle = '#ffe14d'; g.lineWidth = Math.max(2, T / 10); g.setLineDash([T / 3, T / 5]); g.strokeRect((L.x0 - rx0) * T, (L.y0 - ry0) * T, L.w * T, L.h * T);
    if (useArt && tainted(gcv)) {              // browser weigert de plaatjes in WebGL (bv. via file://): met kleuren opnieuw
      groundArt = false; gcv = null; return renderGround();
    }
    groundTex.needsUpdate = true;
  }
  const woodM = new THREE.MeshLambertMaterial({ color: 0xb07a3c }), darkM = new THREE.MeshLambertMaterial({ color: 0x5b3716 });
  // per hek-soort: geometrie en materiaal (palen + lagen, in x- en z-richting)
  const fenceKit = {};
  for (const id in FENCES) {
    const F = FENCES[id], mats = {}, m = c => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
    fenceKit[id] = { post: [new THREE.BoxGeometry(F.post.w, F.post.h, F.post.w), m(F.post.c)],
      layers: F.layers.map(l => ({ y: l.y, gx: new THREE.BoxGeometry(1, l.th, l.tw), gz: new THREE.BoxGeometry(l.tw, l.th, 1), mat: m(l.c) })) };
  }
  function afterEnv() { const k = ENV3D.getK(); camera.far = 420 * k; camera.updateProjectionMatrix(); farMesh.scale.set(k, k, 1); }
  function rebuild() {
    if (ENV3D.needsRescale()) { ENV3D.apply(S.env || 'aarde', true); afterEnv(); }   // terrein groter geworden: omgeving mee laten groeien
    built = worldVer; renderGround();
    while (staticG.children.length) staticG.remove(staticG.children[0]);
    // hekken: alle palen en planken als instanced meshes (3 tekenopdrachten in plaats van duizenden losse onderdelen)
    animObjs.length = 0; const parts = [];   // [geometrie, materiaal, posities]
    const bucket = {}, getB = (id, kind, i) => { const kk = id + kind + i; return bucket[kk] || (bucket[kk] = []); };
    for (const k in S.obj) {
      const o = S.obj[k], [x, y] = k.split(',').map(Number); if (o === 'pad') continue;
      if (building) {
        staticG.add(mkSprite(fenceKit[o] ? fenceMat(o, x, y) : matFor(o), SIZE[o] || 1.1, x + 0.5, y + 0.5));
      } else if (fenceKit[o]) {
        const F = FENCES[o], K = fenceKit[o];
        getB(o, 'p', 0).push([x + 0.5, F.post.h / 2, y + 0.5]);
        K.layers.forEach((l, i) => {
          if (fenceKit[S.obj[key(x + 1, y)]]) getB(o, 'x', i).push([x + 1, l.y, y + 0.5]);
          if (fenceKit[S.obj[key(x, y + 1)]]) getB(o, 'z', i).push([x + 0.5, l.y, y + 1]);
        });
      } else {
        const dm = (typeof DECOR3D !== 'undefined') ? DECOR3D.build(o, x, y) : null;
        if (dm) { dm.position.set(x + 0.5, 0, y + 0.5); staticG.add(dm); if (dm.userData.anim) animObjs.push(dm); }
        else staticG.add(mkSprite(matFor(o), SIZE[o] || 1.1, x + 0.5, y + 0.5));
      }
    }
    const dummy = new THREE.Object3D();
    for (const id in fenceKit) {
      const K = fenceKit[id]; parts.push([K.post[0], K.post[1], getB(id, 'p', 0)]);
      K.layers.forEach((l, i) => { parts.push([l.gx, l.mat, getB(id, 'x', i)], [l.gz, l.mat, getB(id, 'z', i)]); });
    }
    for (const [geo, mat, arr] of parts) {
      if (!arr.length) continue; const im = new THREE.InstancedMesh(geo, mat, arr.length); im.frustumCulled = false;
      arr.forEach((p, i) => { dummy.position.set(p[0], p[1], p[2]); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); }); staticG.add(im);
    }
    addGate();
  }
  function addGate() {
    const gx = ENT.x, gz = ENT.y + 0.97, gold = new THREE.MeshLambertMaterial({ color: 0xe9b93a });
    for (const dx of [0.07, 0.93]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14), darkM); p.position.set(gx + dx, 0.95, gz); staticG.add(p); const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), gold); l.position.set(gx + dx, 1.98, gz); staticG.add(l); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.14), darkM); beam.position.set(gx + 0.5, 1.85, gz); staticG.add(beam);
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#2e7d32'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#ffe14d'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = '#fff'; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DIERENTUIN', 256, 68);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    for (const side of [1, -1]) {   // een bord per kant, zodat de tekst van binnen en buiten leesbaar is
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.24), new THREE.MeshBasicMaterial({ map: t }));
      sign.position.set(gx + 0.5, 1.62, gz + side * 0.02); if (side < 0) sign.rotation.y = Math.PI; staticG.add(sign);
    }
  }
  function init() {
    renderer = new THREE.WebGLRenderer({ canvas: cv3, antialias: true });
    renderer.outputEncoding = THREE.sRGBEncoding;
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd8ff); scene.fog = new THREE.Fog(0x9fd8ff, 22, 60);
    camera = new THREE.PerspectiveCamera(72, 1, 0.05, 420); camera.rotation.order = 'YXZ';
    const ambL = new THREE.AmbientLight(0xffffff, 0.85), sun = new THREE.DirectionalLight(0xffffff, 0.6); sun.position.set(5, 10, 3); scene.add(ambL, sun);
    gcv = null; groundTex = null;
    ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
    ground.rotation.x = -Math.PI / 2; scene.add(ground);
    const far = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshBasicMaterial({ color: 0x386438 }));
    far.rotation.x = -Math.PI / 2; far.position.set(WORLD / 2, -0.02, WORLD / 2); scene.add(far); farMesh = far;
    staticG = new THREE.Group(); dynG = new THREE.Group(); scene.add(staticG, dynG);
    marker = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.96), new THREE.MeshBasicMaterial({ color: 0x33ee66, transparent: true, opacity: 0.45, depthWrite: false }));
    marker.rotation.x = -Math.PI / 2; marker.visible = false; scene.add(marker);
    preview = mkSprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0.65, depthWrite: false }), 1, 0, 0);
    preview.visible = false; scene.add(preview);
    ENV3D.init(scene, ambL, sun, far);
  }
  function resize3() { if (!renderer) return; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); updateHudHeight(); }
  function updateHudHeight() { document.documentElement.style.setProperty('--v3hud', document.getElementById('hud').getBoundingClientRect().height + 'px'); }
  addEventListener('resize', () => { if (active) resize3(); });

  // ---- dieren en bezoekers meebewegen ----
  const ang = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * k; };
  function makeAnimal(a) {
    if (building) { const sp = mkSprite(matFor(a.id), SIZE[a.id] || 1, a.x, a.y); sp.userData.flat = true; return sp; }
    const m = (typeof MODELS3D !== 'undefined') ? MODELS3D.build(a.id) : null;
    if (!m) { const sp = mkSprite(matFor(a.id), SIZE[a.id] || 1, a.x, a.y); sp.userData.flat = true; return sp; }
    m.userData.px = a.x; m.userData.py = a.y; m.userData.hd = 0;
    const al = mkSprite(emojiMat('🚨'), 0.4, 0, 0); al.position.y = m.userData.h + 0.15; al.visible = false; m.add(al); m.userData.al = al;
    return m;
  }
  function moveModel(o, x, y, t, dt) {
    const u = o.userData, dx = x - u.px, dz = y - u.py;
    if (Math.hypot(dx, dz) > 0.0008) { u.hd = ang(u.hd, Math.atan2(-dz, dx), Math.min(1, dt * 8)); u.mv = 0.25; } else u.mv = Math.max(0, (u.mv || 0) - dt);
    if (u.turn) { u.px = x; u.py = y; o.position.set(x, 0, y); TURN.update(o, camera.position, u.hd); MODELS3D.animate(o, t, u.mv > 0); return; }
    let ry = u.hd;
    if (u.plush) {   // knuffel: platte kant nooit te ver van de camera af draaien (max. 55 graden), zodat hij niet dun als een pannenkoek lijkt
      const phi = Math.atan2(player.x - x, player.y - y); let d = ((phi - u.hd + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      if (d > Math.PI / 2) d -= Math.PI; else if (d < -Math.PI / 2) d += Math.PI;
      const lim = 0.96, want = Math.abs(d) > lim ? d - Math.sign(d) * lim : 0; u.corr = (u.corr || 0) + (want - (u.corr || 0)) * Math.min(1, dt * 6); ry += u.corr;
    }
    u.px = x; u.py = y; o.rotation.y = ry; o.position.set(x, 0, y); MODELS3D.animate(o, t, u.mv > 0);
  }
  function sync(t, dt) {
    const seen = new Set();
    for (const a of S.animals) {
      seen.add(a); let o = dyn.get(a);
      if (!o) { o = makeAnimal(a); dynG.add(o); dyn.set(a, o); }
      const far = Math.hypot(a.x - player.x, a.y - player.y);
      if (o.userData.flat) {
        o.position.set(a.x, 0.02 + Math.abs(Math.sin(t * (a.loose ? 9 : 3) + a.x * 3)) * (a.loose ? 0.18 : 0.04), a.y);
        o.visible = far > 0.55; const am = matFor(a.id); if (o.material !== am) o.material = am; continue;
      }
      const u = o.userData; moveModel(o, a.x, a.y, t, dt);
      const warn = a.loose || a.stress > 5; u.al.visible = warn;
      if (warn) { const em = a.loose ? '🚨' : '⚠️'; if (u.alE !== em) { u.al.material = emojiMat(em); u.alE = em; } u.al.rotation.z = 0; }
      o.visible = far > 0.7;
    }
    for (const v of visitors) {
      seen.add(v); let o = dyn.get(v);
      if (!o) {
        o = MODELS3D.person(Math.random() * 100); o.userData.px = v.x; o.userData.py = v.y; o.userData.hd = 0;
        const al = mkSprite(emojiMat('😱'), 0.35, 0, 0); al.position.y = 1.0; al.visible = false; o.add(al); o.userData.al = al; dynG.add(o); dyn.set(v, o);
      }
      moveModel(o, v.x, v.y, t, dt); o.userData.al.visible = v.emoji === '😱';
      o.visible = Math.hypot(v.x - player.x, v.y - player.y) > 0.55;
    }
    for (const [k, sp] of dyn) if (!seen.has(k)) { dynG.remove(sp); dyn.delete(k); }
  }

  // ---- bewegen met botsing ----
  function blocked(x, y) {
    const tx = Math.floor(x), ty = Math.floor(y); if (!inLand(tx, ty)) return true;
    const o = objAt(tx, ty); return !!o && o !== 'pad' && o !== 'ingang';
  }
  const free = (x, y, r = 0.22) => !(blocked(x - r, y - r) || blocked(x + r, y - r) || blocked(x - r, y + r) || blocked(x + r, y + r));

  function move(dt) {
    player.yaw -= look.dx * 0.0032; player.pitch = Math.max(-1, Math.min(1, player.pitch - look.dy * 0.0032)); look.dx = look.dy = 0;
    player.yaw += ((keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0)) * 1.8 * dt;
    let f = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - touchMove.y;
    let s = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + touchMove.x;
    const m = Math.hypot(f, s); if (m > 1) { f /= m; s /= m; }
    const sp = SPEED * (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1.7 : 1) * dt;
    const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
    const dx = (fx * f + rx * s) * sp, dz = (fz * f + rz * s) * sp;
    if (free(player.x + dx, player.y)) player.x += dx;
    if (free(player.x, player.y + dz)) player.y += dz;
  }

  function frame(t) {
    if (!active) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
    const pn = (typeof PLUSH !== 'undefined' ? PLUSH.count() : 0) + (typeof TURN !== 'undefined' ? TURN.count() : 0); if (pn !== plushN) { plushN = pn; for (const sp of dyn.values()) dynG.remove(sp); dyn.clear(); }   // knuffelplaatjes nu geladen -> dieren opnieuw opbouwen
    const an = Object.keys(IMG).length; if (built !== worldVer || an !== artN) { artN = an; if (ENV3D.stale()) ENV3D.apply(S.env || 'aarde', true); rebuild(); }
    move(dt);
    camera.position.set(player.x, EYE, player.y); camera.rotation.set(player.pitch, player.yaw, 0);
    ENV3D.update(performance.now() / 1000, dt, camera.position);
    for (const m of animObjs) m.userData.anim(t / 1000);   // draaimolen, reuzenrad, fontein, bomen, bloemen
    sync(t / 1000, dt);
    nearLoose = null; let bd = 1.8;
    for (const a of S.animals) if (a.loose) { const d = Math.hypot(a.x - player.x, a.y - player.y); if (d < bd) { bd = d; nearLoose = a; } }
    document.getElementById('v3catch').classList.toggle('hide', building || !nearLoose);
    if (building) updateBuildTarget();
    renderer.render(scene, camera);
  }

  // ---- bouwen: het midden van de kijkrichting snijdt het grondvlak ----
  const ray = new THREE.Raycaster(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const markerPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.035);
  const hit = new THREE.Vector3(), aim = new THREE.Vector2();
  const buildInfo = document.getElementById('v3buildinfo'), action = document.getElementById('v3action');
  let marker, preview, target = null;
  function setBuildInfo(text) { if (buildInfo.textContent !== text) buildInfo.textContent = text; }
  function buildError(id, x, y) {
    const err = canPlace(id, x, y); if (err) return err;
    const d = defOf(id);
    if (d.kind !== 'floor' && id !== 'pad' && d.kind !== 'animal' && !ANIMALS[id] &&
        player.x + 0.22 > x && player.x - 0.22 < x + 1 && player.y + 0.22 > y && player.y - 0.22 < y + 1) return 'Je staat zelf op dit vakje';
    return '';
  }
  function removeError(x, y) {
    if (!inLand(x, y)) return 'Dit stuk grond is niet van jou';
    if (!S.animals.some(a => Math.floor(a.x) === x && Math.floor(a.y) === y) &&
        !S.obj[key(x, y)] && !S.floor[key(x, y)]) return 'Hier staat niets om te verwijderen';
    return '';
  }
  function updateBuildTarget() {
    if (!building) return;
    action.disabled = !placing && !remove;
    const actionText = remove ? '🗑️ Verwijder' : '✔ Plaats';
    if (action.textContent !== actionText) action.textContent = actionText;
    camera.updateMatrixWorld();
    aim.set(0, 0); ray.setFromCamera(aim, camera);
    const point = ray.ray.intersectPlane(groundPlane, hit);
    target = point && point.distanceTo(camera.position) <= 16 ? { x: Math.floor(point.x), y: Math.floor(point.z) } : null;
    marker.visible = !!target;
    preview.visible = false;
    if (!target) { ghost = null; setBuildInfo('Kijk naar de grond om een vakje te kiezen.'); return; }
    ghost = { x: target.x, y: target.y };
    const err = placing ? buildError(placing, target.x, target.y) : remove ? removeError(target.x, target.y) : 'Kies iets uit je voorraad of kies de prullenbak.';
    marker.material.color.setHex(err ? 0xff4444 : 0x33ee66);
    marker.position.set(target.x + 0.5, 0.035, target.y + 0.5);
    if (!placing && !remove) { setBuildInfo(err); return; }
    if (placing && defOf(placing).kind !== 'floor' && placing !== 'pad') {
      const map = (fenceKit[placing] ? fenceMat(placing, target.x, target.y) : matFor(placing)).map;
      if (preview.material.map !== map) { preview.material.map = map; preview.material.needsUpdate = true; }
      preview.position.set(target.x + 0.5, 0, target.y + 0.5);
      const size = SIZE[placing] || 1.1; preview.scale.set(size, size, 1); preview.visible = true;
    }
    if (placing) {
      const d = defOf(placing);
      const habitat = ANIMALS[placing] && floorAt(target.x, target.y) !== ANIMALS[placing].habitat
        ? ' · ⚠ hoort op ' + FLOORS[ANIMALS[placing].habitat].name : '';
      setBuildInfo(d.name + ' ×' + S.inv[placing] + (err ? ' · ' + err : habitat));
    } else setBuildInfo(err || 'Richt op een dier, voorwerp of vloer om te verwijderen.');
  }
  function buildAction() {
    if (!building || (!placing && !remove)) return;
    if (!target) { toast('Kijk eerst naar de grond.'); return; }
    if (placing) { const err = buildError(placing, target.x, target.y); if (err) toast('✖ ' + err); else place(placing, target.x, target.y); return; }
    const err = removeError(target.x, target.y);
    if (err) { toast('✖ ' + err); return; }
    const a = S.animals.find(a => Math.floor(a.x) === target.x && Math.floor(a.y) === target.y);
    if (a) { toInventory(a); toast('📦 Dier staat in je voorraad'); }
    else if (S.obj[key(target.x, target.y)] || S.floor[key(target.x, target.y)]) removeAt(target.x, target.y);
  }
  function pointsAtTarget(x, y) {
    if (!target || !marker.visible) return false;
    const rect = cv3.getBoundingClientRect();
    aim.set(mouseLook ? 0 : (x - rect.left) / rect.width * 2 - 1, mouseLook ? 0 : 1 - (y - rect.top) / rect.height * 2);
    ray.setFromCamera(aim, camera);
    const point = ray.ray.intersectPlane(markerPlane, hit);
    return !!point && Math.abs(point.x - target.x - 0.5) <= 0.48 && Math.abs(point.z - target.y - 0.5) <= 0.48;
  }
  function setBuilding(on) {
    building = on; stopPlacing(); target = null;
    document.body.classList.toggle('build3d', on);
    document.getElementById('v3build').textContent = on ? '✖ Einde bouwen' : '🧱 Bouwen';
    buildInfo.classList.toggle('hide', !on); action.classList.toggle('hide', !on);
    if (on && player.pitch > -0.35) player.pitch = -0.5;
    if (document.pointerLockElement) document.exitPointerLock();
    if (marker) { marker.visible = false; preview.visible = false; }
    for (const sp of dyn.values()) dynG.remove(sp); dyn.clear(); built = -1;
    document.getElementById('v3hint').textContent = on
      ? (matchMedia('(pointer:coarse)').matches ? 'Richt met het midden · tik op het vak · sleep om te lopen of kijken' : 'Klik op het vak om te plaatsen · klik ernaast voor muisbesturing · rechtsklik of Esc stopt')
      : (matchMedia('(pointer:coarse)').matches ? 'Links: lopen · rechts: rondkijken' : 'Klik voor muisbesturing · rechtsklik of Esc voor cursor · WASD lopen · Shift rennen · E vangen · touchpad: twee vingers rondkijken (I = omkeren)');
  }
  function catchNear() {
    if (!nearLoose) return; const a = nearLoose; nearLoose = null;
    toInventory(a); toast('🎉 ' + ANIMALS[a.id].name + ' gevangen! Zet hem terug in de dierentuin-editor in het juiste verblijf.');
  }

  // ---- omgeving (planeet) ----
  const envOk = id => id === 'aarde' || !!S.owned[PLANETS[id].need];
  function setEnv(id) {
    if (!ENV3D.THEMES[id] || !envOk(id)) id = 'aarde';
    S.env = id; ENV3D.apply(id); afterEnv(); built = -1;
    document.getElementById('v3env').textContent = ENV3D.THEMES[id].emoji + ' ' + ENV3D.THEMES[id].name;
  }
  document.getElementById('v3env').addEventListener('click', () => {
    const ok = ENV3D.ids().filter(envOk), i = ok.indexOf(S.env || 'aarde'); setEnv(ok[(i + 1) % ok.length]);
    if (ok.length === 1) toast('🚀 Koop raketten in de winkel om meer omgevingen vrij te spelen!');
  });
  document.getElementById('v3env').addEventListener('pointerdown', e => e.stopPropagation());

  // ---- in- en uitstappen ----
  function enter() {
    if (active) return; if (!renderer) init();
    stopPlacing(); closeInfo(); closeModal();
    player.x = ENT.x + 0.5; player.y = ENT.y + 0.35; player.yaw = 0; player.pitch = -0.2;
    built = -1; resize3(); setEnv(S.env || 'aarde');
    for (const sp of dyn.values()) dynG.remove(sp); dyn.clear();   // dieren opnieuw opbouwen (knuffelplaatjes kunnen nu geladen zijn)
    v3.classList.remove('hide'); document.body.classList.add('walk'); active = true; walking = true; setWalkBtn();
    document.getElementById('v3hint').textContent = matchMedia('(pointer:coarse)').matches ? 'Links: lopen · rechts: rondkijken' : 'Klik voor muisbesturing · rechtsklik of Esc voor cursor · WASD lopen · Shift rennen · E vangen · touchpad: twee vingers rondkijken (I = omkeren)';
    lastT = performance.now(); raf = requestAnimationFrame(frame);
  }
  function leave() {
    if (!active) return; if (building) setBuilding(false); active = false; walking = false; cancelAnimationFrame(raf);
    if (document.pointerLockElement) document.exitPointerLock();
    keys.clear(); touchMove = { x: 0, y: 0 };
    v3.classList.add('hide'); document.body.classList.remove('walk'); uiDirty = true; setWalkBtn();
  }
  function setWalkBtn() { document.querySelectorAll('#hud [data-a="walk"]').forEach(b => b.textContent = active ? '🗺 2D' : '🚶 3D'); updateHudHeight(); }

  document.addEventListener('click', e => { const b = e.target.closest('[data-a="walk"]'); if (b) { if (active) leave(); else enter(); } });
  document.getElementById('v3exit').addEventListener('click', leave);
  document.getElementById('v3build').addEventListener('click', () => setBuilding(!building));
  action.addEventListener('click', () => { updateBuildTarget(); buildAction(); });
  const cb = document.getElementById('v3catch');
  cb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); catchNear(); });
  document.getElementById('v3exit').addEventListener('pointerdown', e => e.stopPropagation());
  addEventListener('keydown', e => {
    if (!active || !document.getElementById('modal').classList.contains('hide')) return;
    keys.add(e.code);
    if (building && e.code === 'Enter' && !e.repeat) { updateBuildTarget(); buildAction(); e.preventDefault(); }
    if (!building && e.code === 'KeyE') catchNear();
    if (e.code === 'Escape' && !e.repeat) {
      if (building) { setBuilding(false); e.preventDefault(); }
      else if (!mouseLook) leave();
    }
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // muis: pointer lock
  function lockMouse() {
    if (!cv3.requestPointerLock) { toast('✖ Muisbesturing wordt niet ondersteund'); return; }
    try {
      const request = cv3.requestPointerLock();
      if (request && request.catch) request.catch(() => toast('✖ Muisbesturing kon niet worden gestart'));
    } catch (e) { toast('✖ Muisbesturing kon niet worden gestart'); }
  }
  let drag = null, dragged = false;
  cv3.addEventListener('pointerdown', e => {
    if (!active || !building || mouseLook || e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; dragged = false; cv3.setPointerCapture(e.pointerId);
  });
  cv3.addEventListener('pointermove', e => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 4) dragged = true;
    if (dragged) { look.dx += e.clientX - drag.x; look.dy += e.clientY - drag.y; }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  cv3.addEventListener('pointerup', () => { drag = null; });
  cv3.addEventListener('pointercancel', () => { drag = null; dragged = false; });
  cv3.addEventListener('click', e => {
    if (!active || matchMedia('(pointer:coarse)').matches) return;
    if (building) {
      if (dragged) { dragged = false; return; }
      updateBuildTarget();
      if (pointsAtTarget(e.clientX, e.clientY)) buildAction();
      else if (!mouseLook) lockMouse();
    } else if (!mouseLook) lockMouse();
  });
  document.addEventListener('mousedown', e => {
    if (e.button !== 2 || !active || !document.getElementById('modal').classList.contains('hide')) return;
    if (building) { e.preventDefault(); setBuilding(false); }
    else if (document.pointerLockElement === cv3) { e.preventDefault(); document.exitPointerLock(); }
  }, true);
  document.addEventListener('contextmenu', e => {
    if (active && document.getElementById('modal').classList.contains('hide')) e.preventDefault();
  });
  document.addEventListener('pointerlockchange', () => { mouseLook = document.pointerLockElement === cv3; });
  addEventListener('mousemove', e => { if (mouseLook) { look.dx += e.movementX; look.dy += e.movementY; } });

  // laptop-touchpad: vegen met twee vingers = rondkijken, knijpen = in-/uitzoomen (beeldhoek). I = richting omkeren (hangt af van de scrollrichting van je laptop)
  let padSign = localStorage.getItem('padInvert') === '1' ? 1 : -1;
  cv3.addEventListener('wheel', e => {
    if (!active) return; e.preventDefault();
    const m = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1;
    if (e.ctrlKey) { camera.fov = Math.max(40, Math.min(95, camera.fov + e.deltaY * m * 0.4)); camera.updateProjectionMatrix(); return; }   // knijpen op het touchpad
    look.dx += padSign * e.deltaX * m * 1.1; look.dy += padSign * e.deltaY * m * 1.1;
  }, { passive: false });
  addEventListener('keydown', e => { if (active && e.code === 'KeyI') { padSign = -padSign; localStorage.setItem('padInvert', padSign === 1 ? '1' : '0'); toast('↔ Touchpad-richting omgekeerd'); } });

  // touch: zwevende stuurknop links, rondkijken rechts
  function bindTouch(zone, onStart, onMove, onEnd, stickMode) {
    let id = null, ox = 0, oy = 0, stick = null, moved = false, startedBuilding = false, startTime = 0;
    zone.addEventListener('pointerdown', e => {
      if (id !== null || e.pointerType === 'mouse') return;
      id = e.pointerId; zone.setPointerCapture(id); ox = e.clientX; oy = e.clientY;
      moved = false; startedBuilding = building; startTime = performance.now();
      if (stickMode) { stick = document.createElement('div'); stick.className = 'stick'; stick.innerHTML = '<b></b>'; stick.style.left = ox + 'px'; stick.style.top = oy + 'px'; v3.appendChild(stick); }
      onStart && onStart(e); e.preventDefault();
    });
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; const dx = e.clientX - ox, dy = e.clientY - oy;
      if (Math.hypot(dx, dy) > 10) moved = true;
      if (stick) { const m = Math.min(1, Math.hypot(dx, dy) / 55), a = Math.atan2(dy, dx); stick.firstChild.style.transform = `translate(${Math.cos(a) * m * 55}px,${Math.sin(a) * m * 55}px)`; }
      if (moved) onMove && onMove(dx, dy, e);
    });
    const end = e => {
      if (e.pointerId !== id) return; id = null; if (stick) { stick.remove(); stick = null; } onEnd && onEnd();
      if (e.type === 'pointerup' && active && building && startedBuilding && !moved && performance.now() - startTime < 350) {
        updateBuildTarget(); if (pointsAtTarget(e.clientX, e.clientY)) buildAction();
      }
    };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  }
  let lx = 0, ly = 0;
  bindTouch(document.getElementById('t-left'), null, (dx, dy) => { const m = Math.min(1, Math.hypot(dx, dy) / 55), a = Math.atan2(dy, dx); touchMove = { x: Math.cos(a) * m, y: Math.sin(a) * m }; }, () => { touchMove = { x: 0, y: 0 }; }, true);
  bindTouch(document.getElementById('t-right'), e => { lx = e.clientX; ly = e.clientY; }, (dx, dy, e) => { look.dx += (e.clientX - lx) * 1.6; look.dy += (e.clientY - ly) * 1.6; lx = e.clientX; ly = e.clientY; }, null, false);
  bindTouch(cv3, null, null, null, false);
})();
