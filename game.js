'use strict';
// ===== helpers =====
const $ = (s, r = document) => r.querySelector(s);
const fmt = n => '€' + Math.floor(n).toLocaleString('nl-NL');
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const key = (x, y) => x + ',' + y;
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const SAVE_KEY = 'dierentuin-save-v1';
const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

// ===== afbeeldingen: PNG uit assets/ als die bestaat, anders emoji/kleuren =====
const IMG = {};
const iconCache = new Map();
function loadArt() {
  const ids = [...Object.keys(ITEMS), ...Object.keys(ANIMALS), ...Object.keys(TRAVEL), 'tex_pad', 'tex_hek',
    ...Object.keys(FLOORS).map(f => 'tex_' + f), ...Object.keys(PLANETS).map(p => 'bg_' + p), ...Object.keys(PLANETS).map(p => 'sky_' + p), ...Object.keys(PLANETS).map(p => 'back_' + p)];
  ids.forEach(id => {
    const im = new Image();
    im.onload = () => { IMG[id] = im; iconCache.delete(id); uiDirty = true; };
    im.src = 'assets/' + id + '.png';
  });
}
const defOf = id => ITEMS[id] || ANIMALS[id] || TRAVEL[id] || { emoji: '❓' };
function drawEmojiDef(g, d, cx, cy, size) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = 1; g.fillStyle = '#000';   // kleuren-emoji nemen de alpha van fillStyle over
  if (d.kind === 'floor') {
    g.fillStyle = FLOORS[d.floor].c1; g.strokeStyle = '#0006'; g.lineWidth = 3;
    g.fillRect(cx - size * 0.45, cy - size * 0.45, size * 0.9, size * 0.9); g.strokeRect(cx - size * 0.45, cy - size * 0.45, size * 0.9, size * 0.9);
    return;
  }
  const s = size * (d.big || 1);
  g.font = Math.round(s) + 'px ' + EMOJI_FONT;
  if (d.tint) g.filter = d.tint;
  g.fillText(d.emoji, cx, cy);
  if (d.tint) g.filter = 'none';
  (d.badges || []).forEach(b => { g.font = Math.round(s * b[3]) + 'px ' + EMOJI_FONT; g.fillText(b[0], cx + b[1] * s, cy + b[2] * s); });
}
function drawSprite(g, id, cx, cy, size) {
  const im = IMG[id];
  if (im) { const k = (defOf(id).big || 1); g.drawImage(im, cx - size * k / 2, cy - size * k / 2, size * k, size * k); }
  else drawEmojiDef(g, defOf(id), cx, cy, size);
}
function icon(id) {
  if (IMG[id]) return IMG[id].src;
  if (iconCache.has(id)) return iconCache.get(id);
  const c = document.createElement('canvas'); c.width = c.height = 104;
  drawEmojiDef(c.getContext('2d'), defOf(id), 52, 54, 72);
  const u = c.toDataURL(); iconCache.set(id, u); return u;
}
// wezen als DOM (gevechtsscherm)
function creHTML(id, size) {
  const d = ANIMALS[id], s = size * (d.big || 1);
  if (IMG[id]) return `<img src="${IMG[id].src}" style="width:${s}px;height:${s}px">`;
  return `<span class="cre" style="font-size:${s}px"><span style="${d.tint ? 'filter:' + d.tint : ''}">${d.emoji}</span>` +
    (d.badges || []).map(b => `<i style="font-size:${b[3] * 100}%;left:${50 + b[1] * 100}%;top:${50 + b[2] * 100}%">${b[0]}</i>`).join('') + '</span>';
}

// ===== spelstatus =====
let S;
function newState() { return { money: START_MONEY, inv: { pad: 5 }, owned: {}, land: 0, landPurchases: 0, floor: {}, obj: {}, animals: [], seen: false, caught: 0, title: 0, entY: ENT_Y0, ver: 2 }; }
// oudere spellen (wereld van 40x40, terrein vanaf tegel 16) verplaatsen naar het midden van de nieuwe, grotere wereld
function shiftSave(s, d) {
  const sh = m => { const o = {}; for (const k in (m || {})) { const [x, y] = k.split(',').map(Number); o[(x + d) + ',' + (y + d)] = m[k]; } return o; };
  s.floor = sh(s.floor); s.obj = sh(s.obj); (s.animals || []).forEach(a => { a.x += d; a.y += d; if (a.tx != null) { a.tx += d; a.ty += d; } }); s.entY = (s.entY || 23) + d; s.ver = 2; return s;
}
function load() { try { let j = JSON.parse(localStorage.getItem(SAVE_KEY)); if (!j) return null; if (!(j.ver >= 2)) j = shiftSave(j, LAND_BASE - 16); const state = Object.assign(newState(), j); if (!Number.isInteger(j.landPurchases)) state.landPurchases = state.land; return state; } catch (e) { return null; } }
let resetting = false;
function save() { if (resetting) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { } }
S = load() || newState();
// de ingang zit altijd op de onderrand van je terrein; bij uitbreiden verhuist hij mee en er komt een pad naar de oude plek
function moveEntrance() {
  const ny = ENT_Y0 + 2 * S.land, oy = S.entY || ENT_Y0; ENT.y = oy;
  if (oy !== ny) {
    S.obj[key(ENT.x, oy)] = 'pad';
    for (let y = oy + 1; y <= ny; y++) if (!S.obj[key(ENT.x, y)]) S.obj[key(ENT.x, y)] = 'pad';
    delete S.obj[key(ENT.x, ny)];
  }
  ENT.y = S.entY = ny;
}
moveEntrance();

const land = () => ({ x0: LAND_BASE - 2 * S.land, y0: LAND_BASE - 2 * S.land, w: 8 + 4 * S.land, h: 8 + 4 * S.land });
function inLand(x, y) { const L = land(); return x >= L.x0 && y >= L.y0 && x < L.x0 + L.w && y < L.y0 + L.h; }
const floorAt = (x, y) => S.floor[key(x, y)] || 'gras';
const objAt = (x, y) => (x === ENT.x && y === ENT.y) ? 'ingang' : (S.obj[key(x, y)] || null);
const isPath = (x, y) => { const o = objAt(x, y); return o === 'pad' || o === 'ingang'; };
const isFence = (x, y) => { const o = objAt(x, y); return !!o && Object.prototype.hasOwnProperty.call(FENCES, o); };
const isSolid = (x, y) => { const o = objAt(x, y); return !!o && o !== 'pad'; };
const unlocked = req => !req || S.owned[req];

let objCache = [], objCacheVer = -1, objCacheN = -1, visitors = [], texts = [], poi = [], fame = 0, simT = 0, spawnT = 3, speed = 1, uiDirty = true, paused = false;

// ===== canvas & camera =====
const cv = $('#cv'), ctx = cv.getContext('2d');
let dpr = 1, W = 0, H = 0;
const cam = { x: 0, y: 0, z: 1 };
function resize() { dpr = window.devicePixelRatio || 1; W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; }
function centerCam() {
  const L = land();
  cam.z = Math.max(0.1, Math.min(W / ((L.w + 2) * TILE), (H - 190) / ((L.h + 2) * TILE), 1.4));
  cam.x = W / 2 - (L.x0 + L.w / 2) * TILE * cam.z; cam.y = (H - 40) / 2 - (L.y0 + L.h / 2) * TILE * cam.z;
}
function zoomAt(sx, sy, f) {
  const nz = Math.max(0.1, Math.min(2.6, cam.z * f)); f = nz / cam.z;
  cam.x = sx - (sx - cam.x) * f; cam.y = sy - (sy - cam.y) * f; cam.z = nz;
}
const toTile = (sx, sy) => { const fx = (sx - cam.x) / cam.z / TILE, fy = (sy - cam.y) / cam.z / TILE; return { x: Math.floor(fx), y: Math.floor(fy), fx, fy }; };

// ===== meldingen =====
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800); }
function popup(x, y, txt, color) { texts.push({ x, y, txt, color: color || '#ffe14d', life: 1.5 }); }

// ===== plaatsen =====
let placing = null, ghost = null, paint = true, remove = false, lastPaint = '', worldVer = 0, walking = false, spaceDown = false;
function startPlacing(id) {
  remove = false; placing = id; closeInfo();
  const t = toTile(W / 2, H / 2 - 40); ghost = { x: t.x, y: t.y };
  if (!inLand(ghost.x, ghost.y)) { const L = land(); ghost = { x: L.x0 + (L.w >> 1), y: L.y0 + (L.h >> 1) }; }
  uiDirty = true;
}
function stopPlacing() { placing = null; ghost = null; remove = false; uiDirty = true; }
// een vakje is bezet als er een (niet ontsnapt) dier staat of naartoe loopt
function tileTaken(x, y, self) {
  return S.animals.some(b => b !== self && !b.loose && ((Math.floor(b.x) === x && Math.floor(b.y) === y) || (b.tx != null && Math.floor(b.tx) === x && Math.floor(b.ty) === y)));
}
function canPlace(id, x, y) {
  if (!inLand(x, y)) return 'Dit stuk grond is niet van jou';
  const d = defOf(id);
  if (d.kind === 'floor') return floorAt(x, y) === d.floor ? 'Hier ligt deze vloer al' : '';
  if (objAt(x, y)) return 'Hier staat al iets';
  if ((ANIMALS[id] || d.kind === 'animal') && tileTaken(x, y, null)) return 'Hier staat al een dier';
  return '';
}
function place(id, x, y) {
  const err = canPlace(id, x, y);
  if (err) { toast('✖ ' + err); return false; }
  if (!S.inv[id]) return false;
  const d = defOf(id);
  if (d.kind === 'floor') S.floor[key(x, y)] = d.floor;
  else if (d.kind === 'animal' || ANIMALS[id]) S.animals.push({ id, x: x + 0.5, y: y + 0.5, stress: 0, loose: false, wait: rnd(0.5, 2), rt: 0, contained: true });
  else S.obj[key(x, y)] = id;
  if (--S.inv[id] <= 0) { delete S.inv[id]; stopPlacing(); }
  worldVer++; uiDirty = true; return true;
}
function removeAt(x, y) {
  if (!inLand(x, y)) return;
  const o = S.obj[key(x, y)];
  if (o) { S.money += Math.floor((ITEMS[o].price || 0) / 2); delete S.obj[key(x, y)]; popup(x + 0.5, y + 0.5, '+' + fmt((ITEMS[o].price || 0) / 2)); }
  else if (S.floor[key(x, y)]) delete S.floor[key(x, y)];
  worldVer++;
}
function animalAt(fx, fy, onlyLoose) {
  let best = null, bd = 0.9;
  for (const a of S.animals) { if (onlyLoose && !a.loose) continue; const d = Math.hypot(a.x - fx, a.y - 0.2 - fy); if (d < bd) { bd = d; best = a; } }
  return best;
}
function toInventory(a) { S.animals.splice(S.animals.indexOf(a), 1); S.inv[a.id] = (S.inv[a.id] || 0) + 1; uiDirty = true; }

// ===== invoer =====
const ptrs = new Map(); let pinch = 0, pinchC = null;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
});
cv.addEventListener('pointermove', e => {
  const p = ptrs.get(e.pointerId);
  if (!p) { if (placing && e.pointerType === 'mouse') { const t = toTile(e.clientX, e.clientY); ghost = { x: t.x, y: t.y }; } return; }
  if (ptrs.size >= 2) {
    p.x = e.clientX; p.y = e.clientY; p.moved = true;
    const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
    if (pinch) zoomAt(cx, cy, d / pinch); if (pinchC) { cam.x += cx - pinchC.x; cam.y += cy - pinchC.y; }
    pinch = d; pinchC = { x: cx, y: cy }; return;
  }
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) p.moved = true;
  if (p.moved) {
    if (placing && paint && !(e.buttons & 2) && !spaceDown) paintAt(e.clientX, e.clientY);
    else { cam.x += dx; cam.y += dy; }
  }
  p.x = e.clientX; p.y = e.clientY;
});
const endPtr = e => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  if (!p.moved && ptrs.size === 1 && e.type === 'pointerup' && e.button === 0) tap(e.clientX, e.clientY);
  ptrs.delete(e.pointerId); pinch = 0; pinchC = null; lastPaint = '';
};
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12); }, { passive: false });
function paintAt(sx, sy) {
  const t = toTile(sx, sy), k = key(t.x, t.y); if (k === lastPaint) return; lastPaint = k;
  ghost = { x: t.x, y: t.y }; if (placing) place(placing, t.x, t.y);
}
function tap(sx, sy) {
  const t = toTile(sx, sy);
  if (placing) { ghost = { x: t.x, y: t.y }; if (paint) { lastPaint = ''; paintAt(sx, sy); } return; }
  const a = animalAt(t.fx, t.fy);
  if (a && a.loose) { toInventory(a); toast('🎉 ' + ANIMALS[a.id].name + ' gevangen! Zet hem in het juiste verblijf (' + HABITATS[ANIMALS[a.id].habitat] + ').'); return; }
  if (remove) { if (a) toInventory(a); else removeAt(t.x, t.y); return; }
  if (a) showInfo(a); else closeInfo();
}
function confirmPlace() {
  if (!placing || !ghost) return;
  place(placing, ghost.x, ghost.y);
}
addEventListener('keydown', e => {
  if (F) { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); fAttack(); } else if (e.key === 'Shift' || e.key === 's' || e.key === 'ArrowDown') fDefend(); return; }
  if (!$('#modal').classList.contains('hide')) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeModal(); } return; }
  if (walking) return;
  if (e.key === 'Enter') confirmPlace();
  else if (e.key === 'Escape') { stopPlacing(); closeInfo(); }
  else if (placing && ghost && e.key.startsWith('Arrow')) { e.preventDefault(); ghost.x += (e.key === 'ArrowRight') - (e.key === 'ArrowLeft'); ghost.y += (e.key === 'ArrowDown') - (e.key === 'ArrowUp'); }
});
addEventListener('keydown', e => { if (e.code === 'Space') spaceDown = true; }); addEventListener('keyup', e => { if (e.code === 'Space') spaceDown = false; });
addEventListener('resize', resize);

// ===== info over dier =====
let infoAnimal = null;
function showInfo(a) { infoAnimal = a; renderInfo(); ZOO_AUDIO.animal(a.id); }
function closeInfo() { infoAnimal = null; $('#info').classList.add('hide'); }
function renderInfo() {
  const a = infoAnimal, el = $('#info'); if (!a) return;
  const A = ANIMALS[a.id], here = FLOORS[floorAt(Math.floor(a.x), Math.floor(a.y))];
  let status = a.stress > 5 ? '😟 ongelukkig' : '😊 tevreden';
  const why = [];
  if (floorAt(Math.floor(a.x), Math.floor(a.y)) !== A.habitat) why.push('verkeerd verblijf (hij hoort in: ' + HABITATS[A.habitat] + ', hij staat op: ' + here.name + ')');
  if (!a.contained) why.push('geen gesloten hek eromheen');
  el.classList.remove('hide');
  el.innerHTML = `<h3>${A.emoji} ${A.name}</h3><div>${status} · waarde ${A.appeal}</div>` +
    (why.length ? `<div class="bad" style="color:#ff8a8a">⚠ ${why.join(' én ')}</div>` : '') +
    `<div class="row"><button data-a="back" class="alt">📦 Terug in voorraad</button><button data-a="closeinfo">Sluiten</button></div>`;
}

// ===== dock (inventaris) en plaatsbalk =====
function renderBar() {
  const bar = $('#bar'), ids = Object.keys(S.inv);
  bar.innerHTML = ids.length ? ids.map(id => `<div class="slot ${placing === id ? 'sel' : ''}" data-a="slot" data-id="${id}"><img src="${icon(id)}" alt=""><b>${S.inv[id]}</b></div>`).join('')
    : '<div class="empty">Je voorraad is leeg. Koop iets in de 🛒 winkel!</div>';
  bar.innerHTML += `<div class="slot ${remove ? 'sel' : ''}" data-a="remove" title="Slopen" style="margin-left:auto;font-size:30px">🗑️</div>`;
  const pl = $('#place');
  if (placing) {
    pl.classList.remove('hide');
    const d = defOf(placing);
    pl.innerHTML = `<div id="phint"></div><div class="row"><button data-a="ok" class="go">✔ Plaats (Enter)</button><button data-a="paint" class="alt">${paint ? '🖱️ Klik plaatst direct: AAN' : '🖱️ Klik plaatst direct: uit'}</button><button data-a="cancel" class="no">✖ Stop</button></div>`;
  } else if (remove) {
    pl.classList.remove('hide');
    pl.innerHTML = `<div id="phint">🗑️ Tik op iets om het te slopen (je krijgt de helft terug). Tik op een dier om het terug te zetten.</div><div class="row"><button data-a="cancel" class="no">✖ Klaar</button></div>`;
  } else pl.classList.add('hide');
  uiDirty = false;
}
function updateHint() {
  const el = $('#phint'); if (!el || !placing || !ghost) return;
  const d = defOf(placing), err = canPlace(placing, ghost.x, ghost.y);
  let extra = '';
  if (ANIMALS[placing] && !err) {
    const f = floorAt(ghost.x, ghost.y);
    if (f !== ANIMALS[placing].habitat) extra = `<div class="warn">⚠ Hier ligt ${FLOORS[f].name}; dit dier hoort op ${FLOORS[ANIMALS[placing].habitat].name}</div>`;
  }
  el.innerHTML = `${d.emoji || ''} <b>${d.name}</b> ×${S.inv[placing]} ` + (err ? `<span class="bad">· ${err}</span>` : (paint ? '<span class="ok">· klik/tik op de kaart om te plaatsen (slepen = meerdere)</span>' : '<span class="ok">· klik/tik op de kaart, daarna ✔</span>')) + extra;
}

// ===== modals =====
let F = null;
function openModal(html) { $('#mbox').innerHTML = html; $('#modal').classList.remove('hide'); }
function closeModal() {
  $('#modal').classList.add('hide'); $('#mbox').innerHTML = '';
  if (F) { cancelAnimationFrame(F.raf); F = null; }
  paused = false; stopTut(); uiDirty = true;
}

// --- winkel ---
let shopTab = 'bouw';
function openShop(tab) {
  if (tab) shopTab = tab;
  let h = `<h2>🛒 Winkel <span class="pill" style="float:right">${fmt(S.money)}</span></h2><div class="tabs">` +
    SHOP_TABS.map(t => `<button data-a="tab" data-id="${t[0]}" class="${t[0] === shopTab ? 'on' : ''}">${t[1]}</button>`).join('') + '</div>';
  if (shopTab === 'reizen') {
    h += Object.keys(TRAVEL).map(id => { const t = TRAVEL[id], own = S.owned[t.unlock];
      return `<div class="card"><img src="${icon(id)}" alt=""><div class="t"><b>${t.name}</b><small>${t.info}</small></div><div class="b">${own ? '<b>✔ Gekocht</b>' : `<button data-a="buy" data-id="${id}" ${S.money < t.price ? 'disabled' : ''}>${fmt(t.price)}</button>`}</div></div>`; }).join('');
  } else if (shopTab === 'grond') {
    const c = S.land < LAND_UNITS ? LAND_COSTS[S.landPurchases] : 0;
    h += `<div class="card"><div class="ic" style="font-size:42px">🗺️</div><div class="t"><b>Meer grond</b><small>Nu: ${land().w}×${land().h} tegels. Elke uitbreiding maakt je terrein maximaal ${LAND_STEP * 4} tegels breder en hoger.</small></div><div class="b">${c ? `<button data-a="buy" data-id="grond" ${S.money < c ? 'disabled' : ''}>${fmt(c)}</button>` : '<b>Maximaal</b>'}</div></div>`;
  } else {
    h += Object.keys(ITEMS).filter(id => ITEMS[id].cat === shopTab).map(id => {
      const it = ITEMS[id], lock = !unlocked(it.req);
      return `<div class="card ${lock ? 'lock' : ''}"><img src="${icon(id)}" alt=""><div class="t"><b>${it.name}</b><small>${lock ? '🔒 Koop eerst de raket (' + PLANETS[it.req].name + ')' : (it.info || '')}</small></div>` +
        `<div class="b">${lock ? '' : `<button data-a="buy" data-id="${id}" data-n="1" ${S.money < it.price ? 'disabled' : ''}>${fmt(it.price)}</button><button class="alt" data-a="buy" data-id="${id}" data-n="10" ${S.money < it.price * 10 ? 'disabled' : ''}>×10</button>`}</div></div>`;
    }).join('');
  }
  h += '<div class="row" style="margin-top:8px"><button data-a="close">Sluiten</button></div>';
  openModal(h);
}
function buy(id, n) {
  if (id === 'grond') {
    const c = LAND_COSTS[S.landPurchases]; if (!c || S.land >= LAND_UNITS || S.money < c) return;
    S.money -= c; S.land += Math.min(LAND_STEP, LAND_UNITS - S.land); S.landPurchases++; moveEntrance(); worldVer++; toast('🗺️ Je hebt meer grond!'); openShop(); return;
  }
  if (TRAVEL[id]) { const t = TRAVEL[id]; if (S.money < t.price) return; S.money -= t.price; S.owned[t.unlock] = true; toast('🚀 ' + t.name + ' gekocht! Open 🚀 om te reizen.'); openShop(); return; }
  const it = ITEMS[id]; n = n || 1; if (!it || S.money < it.price * n) return;
  S.money -= it.price * n; S.inv[id] = (S.inv[id] || 0) + n; uiDirty = true;
  toast('✔ Gekocht! Tik op het vierkantje onderin beeld.'); openShop();
}

// --- reizen ---
function openTravel() {
  const h = '<h2>🚀 Reizen</h2><p class="muted">Koop een jeep of raket in de winkel (tab Reizen). Daar vang je wezens voor je dierentuin.</p>' +
    Object.keys(PLANETS).map(pid => { const P = PLANETS[pid], ok = S.owned[P.need];
      return `<div class="card ${ok ? '' : 'lock'}"><div class="ic" style="font-size:42px;text-align:center">${P.emoji}</div><div class="t"><b>${P.name}</b><small>${P.creatures.length} ${P.creatures.length === 1 ? 'wezen' : 'wezens'} om te vangen</small></div><div class="b">${ok ? `<button data-a="planet" data-id="${pid}">${pid === 'aarde' ? '🚙 Rijden' : '🚀 Vliegen'}</button>` : '🔒'}</div></div>`; }).join('') +
    '<div class="row"><button data-a="close">Sluiten</button></div>';
  openModal(h);
}
function openPlanet(pid, skipAnim) {
  if (!skipAnim) {
    paused = true;
    openModal(`<div style="text-align:center;padding:30px;font-size:22px"><div style="font-size:70px;animation:fly 1.5s ease-in">${pid === 'aarde' ? '🚙' : '🚀'}</div>Op weg naar ${PLANETS[pid].name}…</div>`);
    setTimeout(() => { if (!$('#modal').classList.contains('hide')) openPlanet(pid, true); }, 1500); return;
  }
  const P = PLANETS[pid]; paused = true;
  const sc = P.scenery.map((e, i) => `<span style="position:absolute;font-size:${28 + (i * 13) % 26}px;left:${(i * 37 + 8) % 90}%;top:${(i * 23 + 6) % 70}%;opacity:.55">${e}</span>`).join('');
  const bg = IMG['bg_' + pid] ? `url(${IMG['bg_' + pid].src}) center/cover` : P.bg;
  openModal(`<div style="position:relative;background:${bg};border-radius:12px;padding:12px;overflow:hidden"><div style="position:absolute;inset:0;pointer-events:none">${sc}</div><div style="position:relative">` +
    `<h2>${P.emoji} ${P.name}</h2><p class="muted" style="color:#fff">Kies een wezen om te bevechten. Win je, dan is hij van jou.</p>` +
    P.creatures.map(cid => { const C = ANIMALS[cid], d = DIFF[C.diff];
      return `<div class="card"><div class="ic" style="display:flex;align-items:center;justify-content:center">${creHTML(cid, 40)}</div><div class="t"><b>${C.name}</b><small class="${d.cls}">${d.n}</small></div><div class="b"><button data-a="fight" data-pid="${pid}" data-id="${cid}">⚔ Jagen</button></div></div>`; }).join('') +
    `<div class="row"><button data-a="home" class="alt">🏠 Terug naar de dierentuin</button></div></div></div>`);
}

// --- gevecht ---
function fightHTML() {
  const P = PLANETS[F.pid], C = F.C;
  const bg = IMG['bg_' + F.pid] ? `url(${IMG['bg_' + F.pid].src}) center/cover` : P.bg;
  return `<div style="background:${bg};border-radius:12px;padding:12px;text-align:center">
  <h2 style="margin:0">${C.name}</h2><div class="${DIFF[C.diff].cls}">${DIFF[C.diff].n}</div>
  <div id="fe" style="margin:6px 0;min-height:110px;display:flex;align-items:center;justify-content:center">${creHTML(F.cid, 90)}</div>
  <div class="bar"><i id="fhp" style="background:#e53935"></i></div>
  <div id="fmsg" class="cap">Tik op ⚔ als de streep in het groen is!</div>
  <div class="tbar"><div class="tz"></div><div id="tmark"></div></div>
  <div class="row" style="justify-content:center;margin:10px 0"><button class="go" data-a="atk" style="min-width:140px;min-height:56px">⚔ Aanval</button><button class="alt" data-a="def" style="min-width:140px;min-height:56px">🛡 Verdedig</button></div>
  <div>Jij ❤</div><div class="bar"><i id="php" style="background:#43a047"></i></div>
  <div class="muted" style="color:#fff">Verdedig als je ⚠ ziet — niet te vroeg, niet te laat! (Spatie = aanval, Shift = verdedig)</div></div>`;
}
function startFight(pid, cid) {
  const C = ANIMALS[cid], st = DIFF[C.diff];
  F = { pid, cid, C, hp: Math.round(st.hp * (C.hpm || 1)), php: 100, m: 0, dir: 1, st: 'idle', timer: st.int, ct: 0, blocked: false, dcd: 0, acd: 0, over: false, last: performance.now(), shake: 0 };
  F.max = F.hp; paused = true; openModal(fightHTML());
  F.raf = requestAnimationFrame(fightLoop);
}
function fmsg(t) { const e = $('#fmsg'); if (e) e.textContent = t; }
function shake(id) { const e = $(id); if (!e) return; e.style.transform = 'translateX(' + (Math.random() * 20 - 10) + 'px)'; setTimeout(() => e && (e.style.transform = ''), 120); }
function fightLoop(now) {
  if (!F || F.over) return;
  const dt = Math.min(0.05, (now - F.last) / 1000); F.last = now;
  const st = DIFF[F.C.diff];
  F.m += F.dir * dt * st.sp; if (F.m >= 1) { F.m = 1; F.dir = -1; } if (F.m <= 0) { F.m = 0; F.dir = 1; }
  F.acd -= dt; F.dcd -= dt;
  if (F.st === 'idle') { F.timer -= dt; if (F.timer <= 0) { F.st = 'charge'; F.ct = 0; F.blocked = false; fmsg('⚠ ⚠ ⚠  AANVAL! Verdedig nu!'); } }
  else { F.ct += dt; if (F.ct >= 1) {
    if (F.blocked) fmsg('🛡 Geblokt!'); else { const dmg = Math.round(st.dmg * rnd(0.8, 1.2)); F.php -= dmg; fmsg('💥 Au! -' + dmg); shake('#mbox'); }
    F.st = 'idle'; F.timer = st.int * rnd(0.8, 1.2);
    if (F.php <= 0) { endFight(false); return; }
  } }
  const tm = $('#tmark'); if (tm) tm.style.left = (F.m * 100) + '%';
  const h = $('#fhp'), p = $('#php'); if (h) h.style.width = Math.max(0, F.hp / F.max * 100) + '%'; if (p) p.style.width = Math.max(0, F.php) + '%';
  F.raf = requestAnimationFrame(fightLoop);
}
function fAttack() {
  if (!F || F.over || F.acd > 0) return; F.acd = 0.3;
  const dmg = Math.round(8 + 30 * (1 - Math.abs(F.m - 0.5) * 2));
  F.hp -= dmg; fmsg(dmg >= 34 ? '🌟 Voltreffer! -' + dmg : '⚔ Raak! -' + dmg); shake('#fe');
  if (F.hp <= 0) endFight(true);
}
function fDefend() {
  if (!F || F.over || F.dcd > 0) return;
  if (F.st === 'charge' && F.ct >= 0.35) { F.blocked = true; F.dcd = 0.3; fmsg('🛡 Schild omhoog!'); }
  else { F.dcd = 0.8; fmsg('Te vroeg! Wacht tot je ⚠ ziet.'); }
}
function endFight(win) {
  F.over = true; cancelAnimationFrame(F.raf);
  const pid = F.pid, cid = F.cid, C = F.C; F = null;
  if (win) {
    S.inv[cid] = (S.inv[cid] || 0) + 1; S.caught++; uiDirty = true; save();
    openModal(`<div style="text-align:center"><h2>🎉 Gewonnen!</h2><div style="margin:10px">${creHTML(cid, 90)}</div><p><b>${C.name}</b> is nu van jou!<br>Zet hem in een verblijf met <b>${HABITATS[C.habitat]}</b> en een hek eromheen.</p><div class="row" style="justify-content:center"><button data-a="planet2" data-id="${pid}">⚔ Nog een jacht</button><button class="go" data-a="home">🏠 Naar de dierentuin</button></div></div>`);
  } else {
    const lose = Math.floor(S.money * 0.1); S.money -= lose; save();
    openModal(`<div style="text-align:center"><h2>💀 Verloren…</h2><p>${C.name} was te sterk. Je verliest ${fmt(lose)}.</p><div class="row" style="justify-content:center"><button data-a="planet2" data-id="${pid}">Opnieuw proberen</button><button class="go" data-a="home">🏠 Naar de dierentuin</button></div></div>`);
  }
}

// --- uitlegfilmpje ---
const SLIDES = [
  ['🦁🐘🦒', 'Welkom!', 'Je hebt een klein stuk grond. Bouw de beroemdste dierentuin van het universum!'],
  ['🟫🚧🌳', 'Bouwen', 'Koop spullen in de 🛒 winkel. Er komt een vierkantje onderin beeld. Tik erop, tik op de kaart waar het moet staan en druk op ✔ (of Enter).'],
  ['🚶🧱🌳', 'Bouwen in 3D', 'Kies 🚶 3D en daarna 🧱 Bouwen. Kies iets uit je voorraad; op een computer gaat de muisbesturing dan aan. Richt met het midden op de grond en klik of tik op het vak om te plaatsen. Met de prullenbak verwijder je iets. Rechtsklik geeft de cursor terug; stop met Esc of ✖ Einde bouwen.'],
  ['🐇🚧🌱', 'Dieren en verblijven', 'Zet een dier op de juiste vloer en bouw een gesloten hek eromheen. Een dier in het verkeerde verblijf kan ontsnappen!'],
  ['🚨🦁😱', 'Ontsnapt!', 'Een ontsnapt dier jaagt je bezoekers weg. Tik snel op het dier om het te vangen en zet het in een goed verblijf.'],
  ['🚶👧💰', 'Geld verdienen', 'Bezoekers lopen over je paden vanaf de ingang 🚪. Hoe beter je dierentuin, hoe meer bezoekers en geld.'],
  ['🚙🚀🪐', 'Andere planeten', 'Koop een safari-jeep (€10.000) voor de Leeuwengrot, of een raket naar Jurassic, Demons, de Trollen en de Aliens. Versla de wezens en neem ze mee naar je dierentuin!']
];
let tutI = 0, tutTimer = null;
function openTut() { tutI = 0; paused = true; renderTut(); clearInterval(tutTimer); tutTimer = setInterval(() => { if (tutI < SLIDES.length - 1) { tutI++; renderTut(); } }, 6000); }
function renderTut() {
  const s = SLIDES[tutI], last = tutI === SLIDES.length - 1;
  openModal(`<div style="text-align:center"><div class="tut-e">${[...s[0]].map((c, i) => `<span style="animation-delay:${i * 0.25}s">${c}</span>`).join('')}</div><h2>${s[1]}</h2><p style="font-size:17px">${s[2]}</p>` +
    `<div class="muted">${SLIDES.map((_, i) => i === tutI ? '●' : '○').join(' ')}</div><div class="row" style="justify-content:center;margin-top:10px"><button class="no" data-a="tutskip">Overslaan</button><button class="go" data-a="${last ? 'tutskip' : 'tutnext'}">${last ? '▶ Beginnen!' : 'Volgende ▶'}</button></div></div>`);
}
function stopTut() { clearInterval(tutTimer); tutTimer = null; if (!S.seen) { S.seen = true; save(); } }

// --- menu ---
function openMenu() {
  openModal(`<h2>☰ Menu</h2><div class="row"><button data-a="savenow" class="go">💾 Opslaan</button><button data-a="help2" class="alt">❓ Uitleg</button><button data-a="center" class="alt">🎯 Dierentuin centreren</button><button data-a="show" class="alt">🐾 Dierenshow (3D)</button></div>
  <div class="row" style="margin-top:8px"><button data-a="export" class="go">⬇ Opslaan als bestand</button><label class="fbtn">⬆ Openen uit bestand<input type="file" id="saveFile"></label></div>
  <p class="muted">Dit spel slaat zichzelf elke 10 seconden op in je browser. Met "Opslaan als bestand" download je een back-up die je later of op een ander apparaat kunt openen. Dieren gevangen: ${S.caught}.</p>
  <div class="row"><button data-a="reset" class="no">🗑 Nieuw spel (wist alles)</button><button data-a="close">Sluiten</button></div>`);
}

// ===== opslaan als bestand en openen =====
const SAVE_FORMAT = 'dierentuin-spel';
function exportSave() {
  save();
  const data = JSON.stringify({ format: SAVE_FORMAT, versie: 2, opgeslagen: new Date().toISOString(), spel: S }, null, 1);
  const d = new Date(), p = n => String(n).padStart(2, '0'), naam = `dierentuin-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = naam; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('⬇ Opgeslagen als ' + naam);
}
// bestand van buiten is niet te vertrouwen: alleen bekende dingen overnemen
function cleanSave(j) {
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);   // (eerst definiëren: wordt hieronder meteen gebruikt)
  let s = j && j.format === SAVE_FORMAT ? j.spel : null; if (!s || typeof s !== 'object') return null;
  if (!(s.ver >= 2)) { try { s = shiftSave(JSON.parse(JSON.stringify(s)), LAND_BASE - 16); } catch (e) { return null; } }
  const num = (v, a, b, d) => (typeof v === 'number' && isFinite(v)) ? Math.max(a, Math.min(b, v)) : d, out = newState();
  out.money = num(s.money, 0, 1e12, START_MONEY); out.land = Math.floor(num(s.land, 0, LAND_UNITS, 0)); out.landPurchases = Math.floor(num(s.landPurchases, 0, LAND_COSTS.length, out.land)); out.caught = Math.floor(num(s.caught, 0, 1e6, 0)); out.title = Math.floor(num(s.title, 0, FAME_TITLES.length - 1, 0));
  out.seen = !!s.seen; out.entY = ENT_Y0 + 2 * out.land; out.ver = 2; out.env = (typeof s.env === 'string' && own(PLANETS, s.env)) ? s.env : 'aarde';
  const known = id => own(ITEMS, id) || own(ANIMALS, id);
  out.inv = {}; for (const k in (s.inv || {})) if (known(k)) out.inv[k] = Math.floor(num(s.inv[k], 0, 1e5, 0)); for (const k in out.inv) if (!out.inv[k]) delete out.inv[k];
  out.owned = {}; for (const k in (s.owned || {})) if (s.owned[k] && (k === 'jeep' || own(PLANETS, k))) out.owned[k] = true;
  out.floor = {}; for (const k in (s.floor || {})) if (/^\d+,\d+$/.test(k) && typeof s.floor[k] === 'string' && own(FLOORS, s.floor[k])) out.floor[k] = s.floor[k];
  out.obj = {}; for (const k in (s.obj || {})) if (/^\d+,\d+$/.test(k) && typeof s.obj[k] === 'string' && own(ITEMS, s.obj[k]) && ITEMS[s.obj[k]].kind === 'obj') out.obj[k] = s.obj[k];
  out.animals = (Array.isArray(s.animals) ? s.animals : []).filter(a => a && typeof a.id === 'string' && own(ANIMALS, a.id) && isFinite(a.x) && isFinite(a.y)).slice(0, 500).map(a => ({ id: a.id, x: a.x, y: a.y, stress: num(a.stress, 0, 100, 0), loose: !!a.loose, wait: 1, rt: 0, contained: true }));
  return out;
}
let pendingLoad = null;
// de bestandskiezer is een echte <input type=file> in het menu (code-gestuurd openen wordt door sommige browsers/tablets geblokkeerd)
document.addEventListener('change', e => {
  if (!e.target || e.target.id !== 'saveFile') return; const inp = e.target, f = inp.files && inp.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = () => { inp.value = ''; offerLoad(String(r.result), f.name); }; r.onerror = () => toast('✖ Bestand kon niet gelezen worden'); r.readAsText(f);
});
function offerLoad(text, naam) {
  let j; try { j = JSON.parse(text); } catch (e) { toast('✖ Dit is geen geldig spelbestand'); return; }
  const c = cleanSave(j); if (!c) { toast('✖ Dit bestand hoort niet bij dit spel'); return; }
  pendingLoad = c; const dieren = c.animals.length, voorraad = Object.values(c.inv).reduce((a, b) => a + b, 0), wanneer = j.opgeslagen ? new Date(j.opgeslagen).toLocaleString('nl-NL') : 'onbekend';
  openModal(`<h2>⬆ Spel openen?</h2><p><b>${naam.replace(/[<>&]/g, '')}</b><br>Opgeslagen: ${wanneer}<br>💰 ${fmt(c.money)} · 🐾 ${dieren} dieren in de dierentuin · 📦 ${voorraad} in voorraad · 🗺️ grond niveau ${c.land}</p>
    <p class="muted">Je <b>huidige</b> spel wordt hierdoor vervangen. Download eerst een back-up als je het wilt bewaren.</p>
    <div class="row"><button class="go" data-a="loadfile">Ja, dit spel laden</button><button class="alt" data-a="export">⬇ Eerst huidige spel downloaden</button><button data-a="close">Annuleren</button></div>`);
}
function applyLoad() {
  if (!pendingLoad) return; resetting = true;      // voorkomt dat het oude spel bij het herladen weer wordt opgeslagen
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(pendingLoad)); } catch (e) { resetting = false; toast('✖ Opslaan in de browser mislukt'); return; }
  location.reload();
}

// ===== klik-afhandeling (alles via data-a) =====
function toggleFull() {
  const d = document, de = d.documentElement;
  if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
  else { const f = de.requestFullscreen || de.webkitRequestFullscreen; if (f) { const r = f.call(de); if (r && r.catch) r.catch(() => {}); } }
}
if (!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)) document.querySelectorAll('.fsbtn').forEach(b => b.style.display = 'none');   // bv. iPhone kan dit niet
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, id = el.dataset.id;
  switch (a) {
    case 'shop': openShop(); break;
    case 'tab': openShop(id); break;
    case 'buy': buy(id, +el.dataset.n || 1); break;
    case 'close': closeModal(); break;
    case 'travel': openTravel(); break;
    case 'planet': openPlanet(id); break;
    case 'planet2': openPlanet(id, true); break;
    case 'fight': startFight(el.dataset.pid, id); break;
    case 'atk': fAttack(); break;
    case 'def': fDefend(); break;
    case 'home': closeModal(); break;
    case 'slot': if (placing === id) stopPlacing(); else startPlacing(id); break;
    case 'remove': if (remove) stopPlacing(); else { stopPlacing(); remove = true; closeInfo(); uiDirty = true; } break;
    case 'ok': confirmPlace(); break;
    case 'cancel': stopPlacing(); break;
    case 'paint': paint = !paint; uiDirty = true; break;
    case 'back': if (infoAnimal) { toInventory(infoAnimal); closeInfo(); toast('📦 Dier staat in je voorraad'); } break;
    case 'closeinfo': closeInfo(); break;
    case 'speed': speed = speed % 3 + 1; $('#spd').textContent = '×' + speed; break;
    case 'audio':
      ZOO_AUDIO.toggle().then(result => {
        $('#audio').textContent = result.enabled ? '🔊' : '🔇';
        if (!result.available) toast('✖ Audio starten lukt niet in deze browser');
      });
      break;
    case 'zin': zoomAt(W / 2, H / 2, 1.25); break;
    case 'full': toggleFull(); break;
    case 'zout': zoomAt(W / 2, H / 2, 0.8); break;
    case 'help': case 'help2': openTut(); break;
    case 'menu': openMenu(); break;
    case 'savenow': save(); toast('💾 Opgeslagen'); break;
    case 'export': exportSave(); break;
    case 'loadfile': applyLoad(); break;
    case 'show': save(); location.href = 'dierenshow.html'; break;
    case 'center': closeModal(); centerCam(); break;
    case 'tutnext': tutI++; renderTut(); break;
    case 'tutskip': closeModal(); break;
    case 'reset': openModal('<h2>🗑 Nieuw spel?</h2><p>Je huidige dierentuin, geld en dieren worden <b>gewist</b>. Dit kan niet ongedaan worden gemaakt.</p><div class="row"><button class="no" data-a="reset2">Ja, alles wissen</button><button data-a="close">Nee, terug</button></div>'); break;
    case 'reset2': resetting = true; try { localStorage.removeItem(SAVE_KEY); } catch (e) { } location.reload(); break;
  }
});

// ===== simulatie =====
function regionContained(a) {
  const sx = Math.floor(a.x), sy = Math.floor(a.y), seen = new Set([key(sx, sy)]), q = [[sx, sy]];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i]; if (isPath(x, y)) return false;
    for (const [dx, dy] of D4) {
      const nx = x + dx, ny = y + dy; if (!inLand(nx, ny)) return false; if (isFence(nx, ny)) continue;
      const k = key(nx, ny); if (seen.has(k)) continue; seen.add(k); if (seen.size > 2500) return false; q.push([nx, ny]);
    }
  }
  return true;
}
function updAnimal(a, dt) {
  const A = ANIMALS[a.id];
  if (a.loose) {
    let tgt = null, bd = 14;
    for (const v of visitors) { const d = Math.hypot(v.x - a.x, v.y - a.y); if (d < bd) { bd = d; tgt = v; } }
    if (tgt) { a.tx = tgt.x; a.ty = tgt.y; } else if (!a.tx || Math.hypot(a.tx - a.x, a.ty - a.y) < 0.3 || (a.wait -= dt) < 0) { const L = land(); a.tx = rnd(L.x0 + 1, L.x0 + L.w - 1); a.ty = rnd(L.y0 + 1, L.y0 + L.h - 1); a.wait = 4; }
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy) || 1, sp = 1.9 * dt;
    a.x += dx / d * Math.min(sp, d); a.y += dy / d * Math.min(sp, d);
    return;
  }
  a.rt -= dt; if (a.rt <= 0) { a.rt = 0.5; a.contained = regionContained(a); }
  const wrong = floorAt(Math.floor(a.x), Math.floor(a.y)) !== A.habitat;
  if (!a.contained || wrong) { a.stress += dt * (a.contained ? 1 : 1.5); } else a.stress = Math.max(0, a.stress - dt * 2);
  if (a.stress > 8 && !a.warned) { a.warned = true; toast('⚠ ' + A.name + ' is ongelukkig!'); }
  if (a.stress < 3) a.warned = false;
  if (a.stress >= 20) { a.loose = true; a.warned = false; toast('🚨 ' + A.name + ' is ontsnapt! Tik op hem om hem te vangen!'); return; }
  if (a.tx != null) {
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy), sp = 0.9 * dt;
    if (d <= sp) { a.x = a.tx; a.y = a.ty; a.tx = null; a.wait = rnd(0.8, 3); } else { a.x += dx / d * sp; a.y += dy / d * sp; }
  } else if ((a.wait -= dt) <= 0) {
    const sx = Math.floor(a.x), sy = Math.floor(a.y), opts = D4.map(([dx, dy]) => [sx + dx, sy + dy]).filter(([x, y]) => inLand(x, y) && !isSolid(x, y) && !tileTaken(x, y, a));
    if (opts.length) { const o = pick(opts); a.tx = o[0] + 0.5; a.ty = o[1] + 0.5; } else a.wait = 2;
  }
}
function bfs(sx, sy) {
  const par = new Map([[key(sx, sy), null]]), q = [[sx, sy]];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy, k = key(nx, ny); if (par.has(k) || !isPath(nx, ny)) continue; par.set(k, [x, y]); q.push([nx, ny]); }
  }
  return par;
}
function route(par, tx, ty) {
  if (!par.has(key(tx, ty))) return null;
  const r = []; let c = [tx, ty]; while (c) { r.push(c); c = par.get(key(c[0], c[1])); } r.reverse(); r.shift(); return r;
}
function refreshPoi() {
  poi = []; const L = land(), anim = S.animals.filter(a => !a.loose);
  const plays = Object.keys(S.obj).filter(k => ITEMS[S.obj[k]] && ITEMS[S.obj[k]].income).map(k => k.split(',').map(Number));
  for (let y = L.y0; y < L.y0 + L.h; y++) for (let x = L.x0; x < L.x0 + L.w; x++) {
    if (!isPath(x, y) || (x === ENT.x && y === ENT.y)) continue;
    if (anim.some(a => Math.hypot(a.x - x - 0.5, a.y - y - 0.5) < 3.2) || plays.some(p => Math.hypot(p[0] + 0.5 - x - 0.5, p[1] + 0.5 - y - 0.5) < 2.5)) poi.push([x, y]);
  }
}
function calcFame() {
  let f = 0;
  for (const a of S.animals) if (!a.loose) f += ANIMALS[a.id].appeal * 4 * (a.stress > 5 ? 0.3 : 1);
  let paths = 0;
  for (const k in S.obj) { const o = ITEMS[S.obj[k]]; if (S.obj[k] === 'pad') paths++; else if (o && o.deco) f += o.deco; }
  f += paths * 0.15; f -= S.animals.filter(a => a.loose).length * 40;
  return Math.max(0, f);
}
function nextGoal(v) {
  const par = bfs(Math.floor(v.x), Math.floor(v.y));
  if (v.goals-- > 0) {
    const reach = poi.filter(p => par.has(key(p[0], p[1])));
    if (reach.length) { const g = pick(reach); v.path = route(par, g[0], g[1]) || []; v.mode = 'walk'; return; }
  }
  headHome(v, 'leave');
}
function headHome(v, mode) { const par = bfs(Math.floor(v.x), Math.floor(v.y)); v.path = route(par, ENT.x, ENT.y) || []; v.mode = mode; }
function spawnVisitor() {
  if (!isPath(ENT.x, ENT.y - 1) || S.animals.some(a => a.loose)) return;
  if (!S.animals.some(a => !a.loose)) return;
  const fee = 10 + fame * 0.6; S.money += fee; popup(ENT.x + 0.5, ENT.y, '+' + fmt(fee), '#9cff9c');
  const v = { x: ENT.x + 0.5, y: ENT.y + 0.5, mode: 'walk', path: [], goals: 2 + Math.floor(Math.random() * 3), t: 0, pay: 1, emoji: pick(['🧑', '👧', '👦', '👩', '👨', '🧒', '👴', '👵']), done: false };
  visitors.push(v); nextGoal(v);
}
function updVisitor(v, dt) {
  v.pay -= dt;
  if (v.mode !== 'flee') for (const a of S.animals) if (a.loose && Math.hypot(a.x - v.x, a.y - v.y) < 4.5) { v.mode = 'flee'; v.emoji = '😱'; headHome(v, 'flee'); break; }
  for (const a of S.animals) if (a.loose && Math.hypot(a.x - v.x, a.y - v.y) < 0.8) { v.done = true; popup(v.x, v.y, '😱 weg!', '#ff8a8a'); return; }
  if (v.path.length) {
    const t = v.path[0], tx = t[0] + 0.5, ty = t[1] + 0.5, dx = tx - v.x, dy = ty - v.y, d = Math.hypot(dx, dy), sp = (v.mode === 'flee' ? 3.2 : 1.5) * dt;
    if (d <= sp) { v.x = tx; v.y = ty; v.path.shift(); } else { v.x += dx / d * sp; v.y += dy / d * sp; }
  } else if (v.mode === 'walk') { v.mode = 'dwell'; v.t = rnd(2, 5); }
  else if (v.mode === 'dwell') { v.t -= dt; if (v.t <= 0) nextGoal(v); }
  else v.done = true;
  if (v.pay <= 0 && (v.mode === 'walk' || v.mode === 'dwell')) {
    let sum = 0;
    for (const a of S.animals) if (!a.loose && Math.hypot(a.x - v.x, a.y - v.y) < 3.5) sum += ANIMALS[a.id].appeal * (a.stress > 5 ? 0.3 : 1);
    for (const k in S.obj) { const it = ITEMS[S.obj[k]]; if (it && it.income) { const p = k.split(',').map(Number); if (Math.hypot(p[0] + 0.5 - v.x, p[1] + 0.5 - v.y) < 2.5) sum += it.income; } }
    if (sum > 0) { S.money += sum; popup(v.x, v.y - 0.4, '+' + fmt(sum)); v.pay = 3; } else v.pay = 1;
  }
}
let acc = 0, fameT = 0, poiT = 0, hudT = 0, saveT = 0;
function update(dt) {
  simT += dt;
  S.animals.forEach(a => updAnimal(a, dt));
  fameT -= dt; if (fameT <= 0) { fameT = 0.5; fame = calcFame(); }
  poiT -= dt; if (poiT <= 0) { poiT = 1; refreshPoi(); }
  spawnT -= dt; if (spawnT <= 0) { spawnT = Math.max(0.8, 10 / (1 + fame / 25)); spawnVisitor(); }
  visitors.forEach(v => updVisitor(v, dt)); visitors = visitors.filter(v => !v.done);
  texts.forEach(t => { t.life -= dt; t.y -= dt * 0.6; }); texts = texts.filter(t => t.life > 0);
  const ti = FAME_TITLES.reduce((b, t, i) => fame >= t[0] ? i : b, 0);
  if (ti > S.title) { S.title = ti; toast('🏆 ' + FAME_TITLES[ti][1] + '!'); }
}

// ===== tekenen =====
const patt = {};
function texPattern(id) { if (!IMG[id]) return null; return patt[id] || (patt[id] = ctx.createPattern(IMG[id], 'repeat')); }
function drawTile(x, y, far) {
  const own = inLand(x, y), fid = floorAt(x, y), f = FLOORS[fid];
  if (!own) { if (far) return; ctx.fillStyle = ((x + y) & 1) ? '#2f4d35' : '#2b4731'; ctx.fillRect(x * TILE, y * TILE, TILE + 0.6, TILE + 0.6); return; }
  const im = far ? null : IMG['tex_' + fid];   // uitgezoomd: geen plaatjes per tegel (veel sneller bij een groot terrein)
  if (im) ctx.drawImage(im, x * TILE, y * TILE, TILE + 0.6, TILE + 0.6);
  else { ctx.fillStyle = ((x + y) & 1) ? f.c1 : f.c2; ctx.fillRect(x * TILE, y * TILE, TILE + 0.6, TILE + 0.6); }
}
function drawFence(x, y, id) {
  const cx = (x + 0.5) * TILE, cy = (y + 0.5) * TILE, st = FENCES[id].d2;
  ctx.lineCap = st.round ? 'round' : 'butt';
  for (const [c, w] of st.lines) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
    for (const [dx, dy] of D4) if (isFence(x + dx, y + dy)) { ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * TILE, cy + dy * TILE); }
    for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) if (isFence(x + dx, y + dy) && !isFence(x + dx, y) && !isFence(x, y + dy)) { ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * TILE, cy + dy * TILE); }
    ctx.stroke();
  }
  for (const [c, w, h] of st.post) { ctx.fillStyle = c; if (st.round) { ctx.beginPath(); ctx.arc(cx, cy, w / 2, 0, 7); ctx.fill(); } else ctx.fillRect(cx - w / 2, cy - h / 2, w, h); }
}
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#1d3b24'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(cam.x, cam.y); ctx.scale(cam.z, cam.z);
  const x0 = Math.max(0, Math.floor(-cam.x / cam.z / TILE)), x1 = Math.min(WORLD - 1, Math.ceil((W - cam.x) / cam.z / TILE));
  const y0 = Math.max(0, Math.floor(-cam.y / cam.z / TILE)), y1 = Math.min(WORLD - 1, Math.ceil((H - cam.y) / cam.z / TILE));
  const far = cam.z < 0.3;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) drawTile(x, y, far);
  const L = land();
  if (cam.z > 0.6) { ctx.strokeStyle = '#0000001f'; ctx.lineWidth = 1; ctx.beginPath(); for (let x = L.x0; x <= L.x0 + L.w; x++) { ctx.moveTo(x * TILE, L.y0 * TILE); ctx.lineTo(x * TILE, (L.y0 + L.h) * TILE); } for (let y = L.y0; y <= L.y0 + L.h; y++) { ctx.moveTo(L.x0 * TILE, y * TILE); ctx.lineTo((L.x0 + L.w) * TILE, y * TILE); } ctx.stroke(); }
  ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 4; ctx.setLineDash([14, 8]); ctx.strokeRect(L.x0 * TILE, L.y0 * TILE, L.w * TILE, L.h * TILE); ctx.setLineDash([]);
  // objecten onder de dieren: paden
  const padIm = far ? null : IMG.tex_pad;
  for (let y = Math.max(y0, L.y0); y <= Math.min(y1, L.y0 + L.h - 1); y++) for (let x = Math.max(x0, L.x0); x <= Math.min(x1, L.x0 + L.w - 1); x++) {
    const o = objAt(x, y); if (o !== 'pad' && o !== 'ingang') continue;
    if (padIm) ctx.drawImage(padIm, x * TILE, y * TILE, TILE + 0.6, TILE + 0.6);
    else { ctx.fillStyle = '#d2b48c'; ctx.fillRect(x * TILE, y * TILE, TILE + 0.6, TILE + 0.6); if (!far) { ctx.strokeStyle = '#b08d63'; ctx.lineWidth = 2; ctx.strokeRect(x * TILE + 3, y * TILE + 3, TILE - 6, TILE - 6); } }
  }
  // dingen + dieren + bezoekers, gesorteerd op y
  const list = [];
  if (objCacheVer !== worldVer || objCacheN !== Object.keys(S.obj).length) { objCache = []; for (const k in S.obj) { const o = S.obj[k]; if (o === 'pad') continue; const [x, y] = k.split(',').map(Number); objCache.push({ o, x, y }); } objCacheVer = worldVer; objCacheN = Object.keys(S.obj).length; }
  for (const c of objCache) { const o = c.o, x = c.x, y = c.y; if (x >= x0 - 1 && x <= x1 + 1 && y >= y0 - 1 && y <= y1 + 1) list.push({ y: y + 0.5, t: 'o', id: o, x, yy: y }); }
  list.push({ y: ENT.y - 0.9, t: 'gate' });   // eerst tekenen, zodat bezoekers er altijd voor staan
  S.animals.forEach(a => list.push({ y: a.y, t: 'a', a })); visitors.forEach(v => list.push({ y: v.y, t: 'v', v }));
  list.sort((p, q) => p.y - q.y);
  for (const it of list) {
    if (it.t === 'o') { if (far) { ctx.fillStyle = FENCES[it.id] ? FENCES[it.id].d2.lines[FENCES[it.id].d2.lines.length > 1 ? 1 : 0][0] : '#2e7d32'; ctx.fillRect(it.x * TILE + TILE * 0.15, it.yy * TILE + TILE * 0.15, TILE * 0.7, TILE * 0.7); } else if (FENCES[it.id]) drawFence(it.x, it.yy, it.id); else { shadow((it.x + 0.5) * TILE, (it.yy + 0.85) * TILE, TILE * 0.35); drawSprite(ctx, it.id, (it.x + 0.5) * TILE, (it.yy + 0.5) * TILE, TILE * 0.9); } }
    else if (it.t === 'gate') { ctx.font = Math.round(TILE * 0.9) + 'px ' + EMOJI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText('🚪', (ENT.x + 0.5) * TILE, (ENT.y + 0.5) * TILE); }
    else if (it.t === 'a') {
      const a = it.a, A = ANIMALS[a.id], px = a.x * TILE, py = a.y * TILE;
      shadow(px, py + TILE * 0.3, TILE * 0.3 * (A.big || 1));
      if (a.loose) { ctx.fillStyle = '#ff000055'; ctx.beginPath(); ctx.arc(px, py, TILE * 0.7, 0, 7); ctx.fill(); }
      drawSprite(ctx, a.id, px, py - TILE * 0.1, TILE * 0.8);
      if (a.loose) { ctx.fillStyle = '#000'; ctx.font = '22px ' + EMOJI_FONT; ctx.fillText('🚨', px, py - TILE * 0.75); }
      else if (a.stress > 3) { ctx.fillStyle = '#000a'; ctx.fillRect(px - 18, py - TILE * 0.78, 36, 7); ctx.fillStyle = a.stress > 12 ? '#e53935' : '#ffb300'; ctx.fillRect(px - 17, py - TILE * 0.78 + 1, 34 * Math.min(1, a.stress / 20), 5); ctx.fillStyle = '#000'; ctx.font = '18px ' + EMOJI_FONT; ctx.fillText('⚠️', px + 24, py - TILE * 0.75); }
    } else { const v = it.v; shadow(v.x * TILE, v.y * TILE + TILE * 0.22, TILE * 0.16); ctx.fillStyle = '#000'; ctx.font = Math.round(TILE * 0.55) + 'px ' + EMOJI_FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v.emoji, v.x * TILE, v.y * TILE); }
  }
  // spook van het te plaatsen ding
  if (placing && ghost) {
    const err = canPlace(placing, ghost.x, ghost.y), d = defOf(placing);
    ctx.fillStyle = err ? '#ff000055' : '#00ff0044'; ctx.fillRect(ghost.x * TILE, ghost.y * TILE, TILE, TILE);
    ctx.strokeStyle = err ? '#ff5252' : '#7dff95'; ctx.lineWidth = 3; ctx.strokeRect(ghost.x * TILE + 1, ghost.y * TILE + 1, TILE - 2, TILE - 2);
    ctx.globalAlpha = 0.75;
    if (d.kind === 'floor') { ctx.fillStyle = FLOORS[d.floor].c1; ctx.fillRect(ghost.x * TILE + 4, ghost.y * TILE + 4, TILE - 8, TILE - 8); }
    else if (placing === 'pad') { ctx.fillStyle = '#d2b48c'; ctx.fillRect(ghost.x * TILE + 3, ghost.y * TILE + 3, TILE - 6, TILE - 6); }
    else drawSprite(ctx, placing, (ghost.x + 0.5) * TILE, (ghost.y + 0.5) * TILE, TILE * 0.85);
    ctx.globalAlpha = 1;
  }
  ctx.font = 'bold 16px ' + EMOJI_FONT; ctx.textAlign = 'center';
  for (const t of texts) { ctx.globalAlpha = Math.min(1, t.life); ctx.fillStyle = '#000'; ctx.fillText(t.txt, t.x * TILE + 1, t.y * TILE + 1); ctx.fillStyle = t.color; ctx.fillText(t.txt, t.x * TILE, t.y * TILE); }
  ctx.globalAlpha = 1; ctx.restore();
}
function shadow(x, y, r) { ctx.fillStyle = '#0003'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, 7); ctx.fill(); }

// ===== hoofdlus =====
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!paused) for (let i = 0; i < speed; i++) update(dt);
  if (!walking) draw();
  hudT -= dt; if (hudT <= 0) {
    hudT = 0.25;
    $('#money').textContent = '💰 ' + fmt(S.money); $('#fame').textContent = '⭐ ' + Math.floor(fame) + ' · ' + FAME_TITLES[S.title][1]; $('#vis').textContent = '👥 ' + visitors.length;
    if (infoAnimal) { if (S.animals.includes(infoAnimal)) { if (infoAnimal.loose) closeInfo(); else renderInfo(); } else closeInfo(); }
  }
  if (uiDirty) renderBar();
  updateHint();
  saveT -= dt; if (saveT <= 0) { saveT = 10; save(); }
  requestAnimationFrame(loop);
}

// ===== start =====
resize(); centerCam(); loadArt(); renderBar();
addEventListener('beforeunload', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
if (!S.seen) openTut();
requestAnimationFrame(loop);
