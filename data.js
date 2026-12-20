'use strict';
// ===== Spelgegevens (alle prijzen/balans staan hier) =====
const TILE = 48, WORLD = 136, START_MONEY = 1000;
const LAND_BASE = 64, LAND_MAX = 128;   // beginterrein 8x8 in het midden van de wereld; uitbreiden tot maximaal 128x128 (rand van 4 tegels blijft vrij)
const ENT_Y0 = LAND_BASE + 7;
const ENT = { x: LAND_BASE + 3, y: ENT_Y0 };              // ingang van de dierentuin
// 30 uitbreidingen van 4 tegels (8x8 -> 128x128): eerst de oude prijzen, daarna steeds 20% duurder
const LAND_COSTS = (() => { const c = [1000, 3000, 8000, 20000, 50000, 120000]; while (c.length < (LAND_MAX - 8) / 4) c.push(Math.round(c[c.length - 1] * 1.2 / 1000) * 1000); return c; })();
const FAME_TITLES = [[0, 'Boerderijtje'], [15, 'Kleine dierentuin'], [60, 'Stadsdierentuin'], [180, 'Beroemd in het land'], [500, 'Wereldberoemd'], [1200, 'Beroemd in het hele zonnestelsel'], [3000, 'Beroemdste dierentuin van het universum!']];

const HABITATS = { gras: 'Weide', savanne: 'Savanne', jungle: 'Jungle', ijs: 'IJsland', woestijn: 'Woestijn', oerwoud: 'Oerwoud', lava: 'Lavagrond', berg: 'Berggrond', alien: 'Paddenstoelgrond' };

// vloeren (verblijven). req = planeet waarvan je de raket nodig hebt
const FLOORS = {
  gras:     { name: 'Gras',            c1: '#6bbf59', c2: '#62b350', price: 0 },
  savanne:  { name: 'Savannegrond',    c1: '#d1b061', c2: '#c8a758', price: 30 },
  jungle:   { name: 'Junglegrond',     c1: '#2f8f4a', c2: '#2a8443', price: 30 },
  ijs:      { name: 'Ijsvloer',        c1: '#d6f1fb', c2: '#c8e8f5', price: 30 },
  woestijn: { name: 'Woestijnzand',    c1: '#efd08c', c2: '#e8c77e', price: 30 },
  oerwoud:  { name: 'Oerwoudgrond',    c1: '#4f7a2e', c2: '#497329', price: 60, req: 'jurassic' },
  lava:     { name: 'Lavagrond',       c1: '#7a2a1a', c2: '#6d2416', price: 100, req: 'demons' },
  berg:     { name: 'Berggrond',       c1: '#8a8f98', c2: '#80858e', price: 150, req: 'trollen' },
  alien:    { name: 'Paddenstoelgrond', c1: '#6a3fa0', c2: '#61389a', price: 250, req: 'aliens' }
};

// winkelspullen (geen dieren)
const ITEMS = {
  pad:        { cat: 'bouw',  name: 'Pad',        emoji: '🟫', price: 10,  kind: 'obj', info: 'Bezoekers lopen hier overheen.' },
  hek:        { cat: 'bouw',  name: 'Hek',        emoji: '🚧', price: 20,  kind: 'obj', info: 'Houdt dieren binnen.' },
  hek_wit:    { cat: 'bouw',  name: 'Wit hek',    emoji: '🏡', price: 30,  kind: 'obj', info: 'Wit houten hekwerk. Houdt dieren binnen.' },
  hek_ijzer:  { cat: 'bouw',  name: 'Smeedijzeren hek', emoji: '⛓️', price: 45, kind: 'obj', info: 'Sierlijk zwart hek. Houdt dieren binnen.' },
  muur_steen: { cat: 'bouw',  name: 'Stenen muur',     emoji: '🧱', price: 40, kind: 'obj', info: 'Ruwe grijze muur. Houdt dieren binnen.' },
  muur_baksteen: { cat: 'bouw', name: 'Bakstenen muur', emoji: '🧱', price: 50, kind: 'obj', info: 'Rode bakstenen muur. Houdt dieren binnen.' },
  muur_wit:   { cat: 'bouw',  name: 'Witte muur',      emoji: '⬜', price: 60, kind: 'obj', info: 'Gepleisterde witte muur. Houdt dieren binnen.' },
  heg_groen:  { cat: 'bouw',  name: 'Groene heg',      emoji: '🌿', price: 25, kind: 'obj', info: 'Dichte groene heg. Houdt dieren binnen.' },
  heg_bloei:  { cat: 'bouw',  name: 'Bloeiende heg',   emoji: '🌺', price: 35, kind: 'obj', info: 'Heg met roze bloemen. Houdt dieren binnen.' },
  heg_herfst: { cat: 'bouw',  name: 'Herfstheg',       emoji: '🍂', price: 35, kind: 'obj', info: 'Heg met oranje herfstblad. Houdt dieren binnen.' },
  bloem:      { cat: 'decor', name: 'Bloemen',    emoji: '🌸', price: 15,  kind: 'obj', deco: 0.5 },
  boom:       { cat: 'decor', name: 'Boom',       emoji: '🌳', price: 30,  kind: 'obj', deco: 1 },
  bank:       { cat: 'decor', name: 'Bankje',     emoji: '🪑', price: 40,  kind: 'obj', deco: 1 },
  lantaarn:   { cat: 'decor', name: 'Lantaarn',   emoji: '🏮', price: 60,  kind: 'obj', deco: 1.5 },
  fontein:    { cat: 'decor', name: 'Fontein',    emoji: '⛲', price: 250, kind: 'obj', deco: 6 },
  standbeeld: { cat: 'decor', name: 'Standbeeld', emoji: '🗿', price: 600, kind: 'obj', deco: 12 },
  slide:      { cat: 'speel', name: 'Glijbaan',   emoji: '🛝', price: 500,  kind: 'obj', deco: 4,  income: 3 },
  carrousel:  { cat: 'speel', name: 'Draaimolen', emoji: '🎠', price: 800,  kind: 'obj', deco: 6,  income: 5 },
  reuzenrad:  { cat: 'speel', name: 'Reuzenrad',  emoji: '🎡', price: 2500, kind: 'obj', deco: 15, income: 12 }
};
// alles wat als hek werkt (houdt dieren binnen). d2 = tekenstijl in 2D, post/layers = 3D-vorm
// d2.lines: [kleur, breedte] van onder naar boven; d2.post: [kleur, breedte, hoogte]; d2.round: ronde paal
const FENCES = {
  hek:           { d2: { lines: [['#5b3716', 9], ['#b07a3c', 5]], post: [['#5b3716', 12, 18], ['#c28a46', 8, 14]] },
                   post: { w: 0.14, h: 0.75, c: 0x5b3716 }, layers: [{ y: 0.28, th: 0.07, tw: 0.07, c: 0xb07a3c }, { y: 0.55, th: 0.07, tw: 0.07, c: 0xb07a3c }] },
  hek_wit:       { d2: { lines: [['#9a9a9a', 10], ['#ffffff', 6]], post: [['#9a9a9a', 12, 20], ['#ffffff', 8, 16]] },
                   post: { w: 0.14, h: 0.85, c: 0xf2f2f2 }, layers: [{ y: 0.25, th: 0.08, tw: 0.05, c: 0xffffff }, { y: 0.5, th: 0.08, tw: 0.05, c: 0xffffff }, { y: 0.72, th: 0.08, tw: 0.05, c: 0xffffff }] },
  hek_ijzer:     { d2: { lines: [['#000000', 4], ['#3a3a44', 2]], post: [['#000000', 8, 22], ['#e9b93a', 4, 6]] },
                   post: { w: 0.08, h: 1.0, c: 0x15151a }, layers: [{ y: 0.2, th: 0.04, tw: 0.04, c: 0x15151a }, { y: 0.8, th: 0.04, tw: 0.04, c: 0x15151a }, { y: 0.5, th: 0.55, tw: 0.015, c: 0x2a2a33 }] },
  muur_steen:    { d2: { lines: [['#4a4a4f', 20], ['#8d8d93', 15]], post: [['#4a4a4f', 22, 22], ['#a0a0a6', 17, 17]] },
                   post: { w: 0.32, h: 0.95, c: 0x8d8d93 }, layers: [{ y: 0.475, th: 0.95, tw: 0.3, c: 0x8d8d93 }] },
  muur_baksteen: { d2: { lines: [['#5a2418', 20], ['#b5472f', 15]], post: [['#5a2418', 22, 22], ['#c9573b', 17, 17]] },
                   post: { w: 0.32, h: 1.0, c: 0xa33f29 }, layers: [{ y: 0.475, th: 0.95, tw: 0.3, c: 0xb5472f }, { y: 0.97, th: 0.06, tw: 0.34, c: 0x7a2c1c }] },
  muur_wit:      { d2: { lines: [['#9aa0a8', 20], ['#f4f1ea', 15]], post: [['#9aa0a8', 22, 22], ['#ffffff', 17, 17]] },
                   post: { w: 0.34, h: 1.0, c: 0xf4f1ea }, layers: [{ y: 0.48, th: 0.96, tw: 0.28, c: 0xf4f1ea }, { y: 0.98, th: 0.06, tw: 0.36, c: 0x6b6f78 }] },
  heg_groen:     { d2: { lines: [['#1b5e20', 22], ['#2e7d32', 17]], post: [['#1b5e20', 24, 24], ['#388e3c', 19, 19]], round: true },
                   post: { w: 0.4, h: 0.85, c: 0x2e7d32 }, layers: [{ y: 0.42, th: 0.84, tw: 0.38, c: 0x2e7d32 }] },
  heg_bloei:     { d2: { lines: [['#1b5e20', 22], ['#2e7d32', 17], ['#f48fb1', 5]], post: [['#1b5e20', 24, 24], ['#388e3c', 19, 19], ['#f06292', 8, 8]], round: true },
                   post: { w: 0.4, h: 0.85, c: 0x2e7d32 }, layers: [{ y: 0.42, th: 0.84, tw: 0.38, c: 0x2e7d32 }, { y: 0.84, th: 0.1, tw: 0.4, c: 0xf48fb1 }, { y: 0.55, th: 0.06, tw: 0.42, c: 0xf06292 }] },
  heg_herfst:    { d2: { lines: [['#7a2e0e', 22], ['#e0661b', 17]], post: [['#7a2e0e', 24, 24], ['#f08a24', 19, 19]], round: true },
                   post: { w: 0.4, h: 0.85, c: 0xe0661b }, layers: [{ y: 0.42, th: 0.84, tw: 0.38, c: 0xe0661b }, { y: 0.8, th: 0.12, tw: 0.4, c: 0xc62828 }] }
};
for (const k in FLOORS) if (FLOORS[k].price > 0)
  ITEMS['v_' + k] = { cat: 'vloer', name: FLOORS[k].name, emoji: '🟩', price: FLOORS[k].price, kind: 'floor', floor: k, req: FLOORS[k].req, info: 'Verblijf voor: ' + HABITATS[k] };

// reizen
const TRAVEL = {
  jeep:           { name: 'Safari-jeep',      emoji: '🚙', price: 10000,   unlock: 'jeep',     info: 'Toegang tot de Leeuwengrot op Aarde.' },
  raket_jurassic: { name: 'Raket Jurassic',   emoji: '🚀', price: 50000,   unlock: 'jurassic', info: 'Reis naar de dinosaurussen.' },
  raket_demons:   { name: 'Raket Demons',     emoji: '🚀', price: 100000,  unlock: 'demons',   info: 'Reis naar de planeet der demonen.' },
  raket_trollen:  { name: 'Raket Trollen',    emoji: '🚀', price: 500000,  unlock: 'trollen',  info: 'Reis naar de trollenplaneet.' },
  raket_aliens:   { name: 'Raket Aliens',     emoji: '🚀', price: 1000000, unlock: 'aliens',   info: 'Reis naar de alienplaneet.' }
};

// moeilijkheid: hp van het wezen, schade per aanval, seconden tussen aanvallen
const DIFF = { 1: { n: 'Makkelijk', cls: 'diff-easy', hp: 70, dmg: 8, int: 2.4, sp: 0.9 },
               2: { n: 'Gemiddeld', cls: 'diff-mid', hp: 130, dmg: 14, int: 2.0, sp: 1.15 },
               3: { n: 'Lastig', cls: 'diff-hard', hp: 220, dmg: 21, int: 1.7, sp: 1.4 } };

// dieren en wezens. price = te koop in winkel; planet = waar je ze vangt
const ANIMALS = {
  konijn:   { name: 'Konijn',   emoji: '🐇', habitat: 'gras',     price: 100,  appeal: 1 },
  schaap:   { name: 'Schaap',   emoji: '🐑', habitat: 'gras',     price: 150,  appeal: 1 },
  geit:     { name: 'Geit',     emoji: '🐐', habitat: 'gras',     price: 200,  appeal: 2 },
  kip:      { name: 'Kip',      emoji: '🐔', habitat: 'gras',     price: 120,  appeal: 1 },
  zebra:    { name: 'Zebra',    emoji: '🦓', habitat: 'savanne',  price: 500,  appeal: 3 },
  giraf:    { name: 'Giraf',    emoji: '🦒', habitat: 'savanne',  price: 900,  appeal: 5 },
  olifant:  { name: 'Olifant',  emoji: '🐘', habitat: 'savanne',  price: 1500, appeal: 7 },
  aap:      { name: 'Aap',      emoji: '🐒', habitat: 'jungle',   price: 400,  appeal: 3 },
  tijger:   { name: 'Tijger',   emoji: '🐅', habitat: 'jungle',   price: 1200, appeal: 6 },
  pinguin:  { name: 'Pinguïn',  emoji: '🐧', habitat: 'ijs',      price: 600,  appeal: 3 },
  ijsbeer:  { name: 'IJsbeer',  emoji: '🐻‍❄️', habitat: 'ijs',   price: 1000, appeal: 5 },
  kameel:   { name: 'Kameel',   emoji: '🐫', habitat: 'woestijn', price: 600,  appeal: 3 },
  leeuw:    { name: 'Leeuw',    emoji: '🦁', habitat: 'savanne',  appeal: 12, planet: 'aarde', diff: 2 },
  // Jurassic
  triceratops:   { name: 'Triceratops',   emoji: '🦏', habitat: 'oerwoud', appeal: 10, planet: 'jurassic', diff: 1 },
  ankylosaurus:  { name: 'Ankylosaurus',  emoji: '🐢', habitat: 'oerwoud', appeal: 10, planet: 'jurassic', diff: 1 },
  brachiosaurus: { name: 'Brachiosaurus', emoji: '🦕', habitat: 'oerwoud', appeal: 12, planet: 'jurassic', diff: 1 },
  raptor:        { name: 'Raptor',        emoji: '🦎', habitat: 'oerwoud', appeal: 20, planet: 'jurassic', diff: 2 },
  spinosaurus:   { name: 'Spinosaurus',   emoji: '🐊', habitat: 'oerwoud', appeal: 22, planet: 'jurassic', diff: 2 },
  carnotaurus:   { name: 'Carnotaurus',   emoji: '🐉', habitat: 'oerwoud', appeal: 35, planet: 'jurassic', diff: 3 },
  trex:          { name: 'T. rex',        emoji: '🦖', habitat: 'oerwoud', appeal: 45, planet: 'jurassic', diff: 3 },
  // Demons
  vuurdemon:  { name: 'Vuurdemon',      emoji: '👹', badges: [['🔥', 0.3, -0.42, 0.5]], habitat: 'lava', appeal: 50,  planet: 'demons', diff: 2 },
  lavademon:  { name: 'Lavademon',      emoji: '👺', badges: [['🌋', 0.3, 0.35, 0.5]],  habitat: 'lava', appeal: 60,  planet: 'demons', diff: 2 },
  demonkoning:{ name: 'Demonenkoning',  emoji: '😈', badges: [['👑', 0, -0.5, 0.55]],   habitat: 'lava', appeal: 120, planet: 'demons', diff: 3 },
  // Trollen
  bergtrol:   { name: 'Bergtrol',   emoji: '🧌', tint: 'grayscale(1)',                       badges: [['🪨', 0.3, 0.35, 0.5]],  habitat: 'berg', appeal: 30,  planet: 'trollen', diff: 1 },
  mostrol:    { name: 'Mostrol',    emoji: '🧌', tint: 'none',                               badges: [['🌿', 0.3, -0.4, 0.5]],  habitat: 'berg', appeal: 32,  planet: 'trollen', diff: 1 },
  moerastrol: { name: 'Moerastrol', emoji: '🧌', tint: 'hue-rotate(40deg) brightness(.8)',   badges: [['💧', 0.3, 0.35, 0.5]],  habitat: 'berg', appeal: 34,  planet: 'trollen', diff: 1 },
  ijstrol:    { name: 'IJstrol',    emoji: '🧌', tint: 'hue-rotate(150deg) saturate(1.6)',   badges: [['❄️', 0.3, -0.4, 0.5]], habitat: 'berg', appeal: 50,  planet: 'trollen', diff: 2 },
  bostrol:    { name: 'Bostrol',    emoji: '🧌', tint: 'hue-rotate(-30deg)',                 badges: [['🌲', 0.32, 0.2, 0.55]], habitat: 'berg', appeal: 55,  planet: 'trollen', diff: 2 },
  lavatrol:   { name: 'Lavatrol',   emoji: '🧌', tint: 'hue-rotate(-90deg) saturate(2)',     badges: [['🔥', 0.3, -0.4, 0.5]],  habitat: 'berg', appeal: 80,  planet: 'trollen', diff: 3 },
  koningstrol:{ name: 'Koningstrol',emoji: '🧌', tint: 'hue-rotate(250deg) saturate(1.5)',   badges: [['👑', 0, -0.5, 0.55]],   habitat: 'berg', appeal: 110, planet: 'trollen', diff: 3 },
  // Aliens
  paddenstoelwolf: { name: 'Paddenstoelwolf', emoji: '🐺', big: 1.35, hpm: 1.4,
    badges: [['🍄', -0.25, -0.38, 0.5], ['🍄', 0, -0.48, 0.6], ['🍄', 0.25, -0.38, 0.5], ['🍄', 0.1, -0.2, 0.4]],
    habitat: 'alien', appeal: 250, planet: 'aliens', diff: 3 }
};

const PLANETS = {
  aarde:    { name: 'Leeuwengrot (Aarde)', need: 'jeep', emoji: '🌍', bg: 'linear-gradient(#3a2c20,#0d0a07)', scenery: ['🪨', '🦴', '🕯️', '🪨'], creatures: ['leeuw'] },
  jurassic: { name: 'Jurassic',  need: 'jurassic', emoji: '🌴', bg: 'linear-gradient(#ffd27a,#7fbf5a 60%,#3d6b2b)', scenery: ['🌴', '🌋', '🌿', '🦴', '☄️'], creatures: ['triceratops', 'ankylosaurus', 'brachiosaurus', 'raptor', 'spinosaurus', 'carnotaurus', 'trex'] },
  demons:   { name: 'Demons',    need: 'demons', emoji: '🔥', bg: 'linear-gradient(#2a0000,#8b1a0a 60%,#ff5a1a)', scenery: ['🔥', '🌋', '💀', '🕸️'], creatures: ['vuurdemon', 'lavademon', 'demonkoning'] },
  trollen:  { name: 'Trollenplaneet', need: 'trollen', emoji: '🌲', bg: 'linear-gradient(#aac3a8,#5d7a63 60%,#3a4a3e)', scenery: ['🌲', '🍄', '🪨', '🌫️'], creatures: ['bergtrol', 'mostrol', 'moerastrol', 'ijstrol', 'bostrol', 'lavatrol', 'koningstrol'] },
  aliens:   { name: 'Alienplaneet', need: 'aliens', emoji: '👽', bg: 'linear-gradient(#1a0b3a,#5b2aa0 60%,#00d4aa)', scenery: ['🍄', '🪐', '✨', '🛸'], creatures: ['paddenstoelwolf'] }
};

for (const k in ANIMALS) {
  const A = ANIMALS[k];
  if (A.price) ITEMS[k] = { cat: 'dier', name: A.name, emoji: A.emoji, price: A.price, kind: 'animal', info: 'Woont in: ' + HABITATS[A.habitat] };
}

const SHOP_TABS = [['bouw', '🧱 Bouwen'], ['vloer', '🟩 Verblijven'], ['dier', '🐾 Dieren'], ['decor', '🌳 Decoratie'], ['speel', '🎠 Speeltuin'], ['reizen', '🚀 Reizen'], ['grond', '🗺️ Grond']];

// ===== prompts voor GPT-afbeeldingen (zie maak-prompts.js) =====
const ART_STYLE = 'cute colorful cartoon game art, soft shading, thick friendly outlines, 3/4 top-down view, centered single subject, transparent background, no text, 512x512';
const TEX_STYLE = 'seamless tileable top-down game texture, hand-painted cartoon style, soft colors, no objects, no text, 512x512';

if (typeof module !== 'undefined') module.exports = { ITEMS, ANIMALS, FLOORS, TRAVEL, PLANETS, HABITATS, ART_STYLE, TEX_STYLE };
