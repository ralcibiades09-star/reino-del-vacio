/** Cliente RPG - Punto de entrada principal */
import { CONFIG } from '../shared/config.js';
import { audio, SFX, MUSIC, AUDIO_CTRL } from '../shared/audio.js';
import { ATLAS, loadAtlases, preloadCritical, buildMapTextures, getFrame, getFrameCount, getAnimFrame, drawSprite } from '../shared/assets.js';
import { initInput, KEY_STATE, MOUSE_STATE, RPG_ACTIONS, RPG_DEFAULTS, createControlScheme, getPlayerInput } from '../shared/input.js';
import { screenEffects, createEffectsObject, updateEffects, drawEffects, spawnDamageNumber, spawnFloater, spawnComboText, spawnHitEffect } from '../shared/fx.js';
import { loadSettings, showToast, startTutorial, shouldShowTutorial, createSettingsPanel, confirmDialog } from '../shared/ui.js';
import { MG, MapGen } from '../../mapgen.js';
import { makeControls } from '../../controls.js';

// ---- Estado del juego ----
const cv = document.getElementById('game');
const g = cv.getContext('2d');

let Z = CONFIG.CANVAS.ZOOM_BASE;
let VW = CONFIG.CANVAS.RPG_VIEW_W;
let VH = CONFIG.CANVAS.RPG_VIEW_H;
let map = null;
let miniBase = null;
const CH = CONFIG.MAP.CHUNK_SIZE;
const chunks = new Map();

const players = new Map();
const mobs = new Map();
const projs = [];
const effects = createEffectsObject();

let me = null;
let ws = null;
let connected = false;
let ping = 0;
let shake = 0;
let lastT = 0;
let running = false;
let chatOpen = false;

// Controles
const ctl = createControlScheme('rpg', 'CONTROLES — RPG', RPG_ACTIONS, RPG_DEFAULTS, {
  onOpen: () => { Object.keys(KEY_STATE).forEach(k => KEY_STATE[k] = false); },
  onClose: () => { Object.keys(KEY_STATE).forEach(k => KEY_STATE[k] = false); refreshKeyLabels(); },
  onChange: () => refreshKeyLabels(),
});

// HUD elements
const hotbar = document.getElementById('hotbar');
let hotEls = [];

// ---- Utilidades ----
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const now = () => performance.now() / 1000;
const rpx = v => Math.round(v * Z) / Z;

// ---- Mapa / Chunks ----
function tileAt(tx, ty) {
  return (tx < 0 || ty < 0 || tx >= map.W || ty >= map.H) ? MG.T.DEEP : map.tile[ty * map.W + tx];
}
const isWater = t => t === MG.T.DEEP || t === MG.T.SHALLOW;

function renderChunk(cx, cy) {
  const c = document.createElement('canvas');
  c.width = CH * 32; c.height = CH * 32;
  const x = c.getContext('2d');
  const TEXTURES = window.TEXTURES;

  for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
    const tx = cx * CH + i, ty = cy * CH + j, px = i * 32, py = j * 32;
    const t = tileAt(tx, ty), v = (tx >= 0 && ty >= 0 && tx < map.W && ty < map.H) ? map.variant[ty * map.W + tx] : 0;
    if (TEXTURES[t]) x.drawImage(TEXTURES[t][v], px, py);

    const nb = [tileAt(tx, ty - 1), tileAt(tx + 1, ty), tileAt(tx, ty + 1), tileAt(tx - 1, ty)];
    if (isWater(t)) {
      x.fillStyle = '#e8f6ff';
      for (let s = 0; s < 4; s++) if (!isWater(nb[s])) {
        for (let k = 0; k < 16; k += 2) if (((k + tx * 3 + ty * 5) % 6) !== 0) {
          if (s === 0) x.fillRect(px + k * 2, py, 2, 2);
          else if (s === 2) x.fillRect(px + k * 2, py + 30, 2, 2);
          else if (s === 1) x.fillRect(px + 30, py + k * 2, 2, 2);
          else x.fillRect(px, py + k * 2, 2, 2);
        }
      }
      if (t === MG.T.DEEP) for (let s = 0; s < 4; s++) if (nb[s] === MG.T.SHALLOW) {
        x.fillStyle = '#2b55a866';
        if (s === 0) x.fillRect(px, py, 32, 4);
        else if (s === 2) x.fillRect(px, py + 28, 32, 4);
        else if (s === 1) x.fillRect(px + 28, py, 4, 32);
        else x.fillRect(px, py, 4, 32);
      }
    } else if (t === MG.T.GRASS || t === MG.T.FOREST || t === MG.T.STONE) {
      x.fillStyle = t === MG.T.STONE ? '#5d5d66' : '#2f6a2a';
      for (let s = 0; s < 4; s++) if (nb[s] === MG.T.SAND || nb[s] === MG.T.SHALLOW) {
        if (s === 0) x.fillRect(px, py, 32, 2);
        else if (s === 2) x.fillRect(px, py + 30, 32, 2);
        else if (s === 1) x.fillRect(px + 30, py, 2, 32);
        else x.fillRect(px, py, 2, 32);
      }
    } else if (t === MG.T.MOUNT && nb[2] !== MG.T.MOUNT) {
      x.fillStyle = '#2a2a36'; x.fillRect(px, py + 20, 32, 12);
      x.fillStyle = '#3c3c4c'; for (let k = 0; k < 8; k++) x.fillRect(px + k * 4 + ((tx + k) % 2) * 2, py + 20, 2, 12);
      x.fillStyle = '#1a1a22'; x.fillRect(px, py + 30, 32, 2);
    }

    if (tx >= 0 && ty >= 0 && tx < map.W && ty < map.H) {
      const o = map.obj[ty * map.W + tx];
      if (o === MG.O.FLOWER && TEXTURES.flowers) x.drawImage(TEXTURES.flowers[(tx * 7 + ty * 3) & 3], px + 6 + ((tx * 5) % 14), py + 6 + ((ty * 11) % 14), 12, 12);
      else if (o === MG.O.BUSH && TEXTURES.bushes) x.drawImage(TEXTURES.bushes[(tx + ty) & 1], px + 4, py + 10);
    }
  }
  return c;
}

function getChunk(cx, cy) {
  const k = cx + cy * 4096;
  let c = chunks.get(k);
  if (c) { chunks.delete(k); chunks.set(k, c); return c; }
  c = renderChunk(cx, cy);
  chunks.set(k, c);
  if (chunks.size > CONFIG.MAP.MAX_CHUNKS) chunks.delete(chunks.keys().next().value);
  return c;
}

function buildMini() {
  miniBase = document.createElement('canvas');
  miniBase.width = map.W; miniBase.height = map.H;
  const x = miniBase.getContext('2d'), im = x.createImageData(map.W, map.H);
  const col = [[20, 40, 110], [47, 120, 200], [220, 197, 138], [79, 154, 62], [47, 110, 52], [138, 138, 146], [74, 74, 88]];
  for (let i = 0; i < map.W * map.H; i++) {
    let k = col[map.tile[i]];
    if (map.obj[i] === MG.O.TREE) k = [30, 80, 38];
    im.data[i * 4] = k[0]; im.data[i * 4 + 1] = k[1]; im.data[i * 4 + 2] = k[2]; im.data[i * 4 + 3] = 255;
  }
  x.putImageData(im, 0, 0);
}

function blockedAt(x, y) {
  const tx = Math.floor(x / 32), ty = Math.floor(y / 32);
  if (tx < 0 || ty < 0 || tx >= map.W || ty >= map.H) return true;
  return map.blocked[ty * map.W + tx] === 1;
}

const hitbox = (x, y) => blockedAt(x - 7, y - 3) || blockedAt(x + 7, y - 3) || blockedAt(x - 7, y + 3) || blockedAt(x + 7, y + 3);

function moveEnt(e, dx, dy) {
  if (!hitbox(e.x + dx, e.y)) e.x += dx;
  if (!hitbox(e.x, e.y + dy)) e.y += dy;
}

// ---- Clases y acciones ----
const CLASSES = {
  sword: { label: 'Espadachín del Vacío', speed: 92, run: 150, color: '#a78bfa', mpMax: 100, fps: { idle: 6, walk: 9, run: 12 } },
  archer: { label: 'Arquera Mágica', speed: 88, run: 145, color: '#e9ddff', mpMax: 100, fps: { idle: 6, walk: 10, run: 13 } },
};

const ACTS = {
  sword: {
    attack: { anim: 'attack', dur: 0.52, hit: [0.22], lock: true, fn(a) { slashFx(a, 46, '#ffffff'); hitArc(a, 54, 0.1, 12); SFX.swing(); lunge(a, 5); } },
    combo: { anim: 'combo', dur: 0.46, hit: [0.2], lock: true, fn(a) { slashFx(a, 58, '#c9b3ff'); hitArc(a, 62, 0.0, 17); SFX.swing(); lunge(a, 7); } },
    air: { anim: 'air', dur: 0.4, hit: [0.18], lock: false, fn(a) { slashFx(a, 48, '#ffffff'); hitArc(a, 54, 0.1, 15); SFX.swing(); } },
    kick: { anim: 'kick', dur: 0.4, hit: [0.16], lock: true, cd: 1, fn(a) { burst(me.x + a.ax * 22, me.y - 10, '#fff', 6); hitArc(a, 40, 0.4, 11); SFX.hit(); lunge(a, 8); } },
    counter: { anim: 'counter', dur: 0.6, hit: [0.3], lock: true, inv: [0, 0.32], cd: 4, cost: 10, fn(a) { lunge(a, 60); slashFx(a, 64, '#b79cff'); hitArc(a, 72, 0.3, 22); SFX.swing(); shake = 3; } },
    dodge: { anim: 'dodge', dur: 0.36, hit: [], lock: true, inv: [0, 0.3], cd: 0.8, move: [0, 0.3, 250], fn() {} },
    sk1: { anim: 'sp_circle', dur: 0.7, hit: [0.28], lock: true, cd: 5, cost: 20, fn(a) { ringFx(me.x, me.y - 6, 76, '#b79cff'); hitCircle(me.x, me.y, 76, 26); SFX.swing(); SFX.magic(); shake = 4; } },
    sk2: { anim: 'sp_cross', dur: 0.7, hit: [0.3], lock: true, cd: 7, cost: 25, fn(a) { crossFx(me.x + a.ax * 34, me.y - 14); hitArc(a, 72, -0.1, 34); lunge(a, 20); SFX.swing(); SFX.hit(); shake = 5; } },
    sk3: { anim: 'sp_ki', dur: 0.6, hit: [0.28], lock: true, cd: 6, cost: 25, fn(a) { shoot('ki', a, 270, 0.95, 30, 14, false); SFX.magic(); } },
    sk4: { anim: 'sp_tele', dur: 0.55, hit: [0.22], lock: true, inv: [0, 0.55], cd: 6, cost: 15, fn(a) { teleport(a, 160); } },
    ult: { anim: 'ultimate', dur: 1.7, hit: [0.75], lock: true, inv: [0, 1.0], cd: 25, cost: 80, fn(a) { ringFx(me.x, me.y - 6, 130, '#8a5cff', 1.0, true); hitCircle(me.x, me.y, 130, 80); SFX.ult(); shake = 12; } }
  },
  archer: {
    attack: { anim: 'attack', dur: 0.5, hit: [0.22], lock: true, fn(a) { shoot('arrow', a, 360, 0.7, 10, 6, false); SFX.arrow(); } },
    combo: { anim: 'combo', dur: 0.56, hit: [0.3], lock: true, fn(a) { shoot('arrow', a, 380, 0.7, 13, 6, false); SFX.arrow(); } },
    air: { anim: 'air', dur: 0.38, hit: [0.16], lock: false, fn(a) { shoot('arrow', a, 360, 0.7, 10, 6, false); SFX.arrow(); } },
    counter: { anim: 'counter', dur: 0.6, hit: [0.3], lock: true, inv: [0, 0.32], cd: 4, cost: 10, fn(a) { ringFx(me.x, me.y - 6, 56, '#e9ddff', 0.4); hitCircle(me.x, me.y, 56, 18); shoot('arrow', a, 400, 0.6, 14, 6, false); SFX.magic(); shake = 3; } },
    dodge: { anim: 'dodge', dur: 0.36, hit: [], lock: true, inv: [0, 0.3], cd: 0.8, move: [0, 0.3, 250], fn() {} },
    sk1: { anim: 'arrow', dur: 0.8, hit: [0.4], lock: true, cd: 5, cost: 20, fn(a) { shoot('marrow', a, 430, 0.9, 30, 12, true); SFX.magic(); shake = 3; } },
    sk2: { anim: 'rain', dur: 0.9, hit: [0.4], lock: true, cd: 9, cost: 30, fn(a) { startRain(me.x + a.ax * 110, me.y + a.ay * 110, 62); SFX.magic(); } },
    sk3: { anim: 'sp_tele', dur: 0.55, hit: [0.22], lock: true, inv: [0, 0.55], cd: 6, cost: 15, fn(a) { teleport(a, 160); } },
    sk4: { anim: 'sp_divine', dur: 0.9, hit: [0.45], lock: true, cd: 8, cost: 35, fn(a) { beamFx(a, 230, 40, '#c9b3ff'); hitBeam(a, 230, 40, 40); SFX.magic(); shake = 6; } },
    ult: { anim: 'ultimate', dur: 1.8, hit: [0.9], lock: true, inv: [0, 1.0], cd: 25, cost: 80, fn(a) { beamFx(a, 440, 74, '#a78bfa', 1.0); hitBeam(a, 440, 74, 90); SFX.ult(); shake = 12; } }
  }
};

const HOTBAR_CFG = {
  sword: [['Space', 'Esquiva', 'dodge', '#6cf'], ['U', 'Contra', 'counter', '#b79cff'], ['1', 'Corte circ.', 'sk1', '#fff'], ['2', 'Corte cruz', 'sk2', '#a87cff'], ['3', 'Onda de ki', 'sk3', '#7cc8ff'], ['4', 'Teletransp.', 'sk4', '#c07cff'], ['R', 'Espada Vacío', 'ult', '#ff5cf0']],
  archer: [['Space', 'Esquiva', 'dodge', '#6cf'], ['U', 'Contra', 'counter', '#b79cff'], ['1', 'Flecha mág.', 'sk1', '#c9b3ff'], ['2', 'Lluvia flech.', 'sk2', '#9ad0ff'], ['3', 'Teletransp.', 'sk3', '#c07cff'], ['4', 'Arco divino', 'sk4', '#fff'], ['R', 'Flecha Destino', 'ult', '#ff5cf0']],
};

const cdReady = {};

// ---- Red ----
function send(o) { if (connected && ws) ws.send(JSON.stringify(o)); }
function netFx(o) { send(Object.assign({ t: 'fx' }, o)); }

function mkPlayer(id, name, cls) {
  return { id, name, cls: cls || 'sword', x: 0, y: 0, tx: 0, ty: 0, z: 0, f: 1, anim: 'idle', animT: 0, animD: 0, n: -1, hp: 100, max: 100, score: 0, dead: false, inv: false, hurt: 0, say: null, sayT: 0 };
}

// ---- Efectos visuales (networked) ----
function slashFx(a, r, col) { const o = { k: 'slash', x: me.x + a.ax * 16, y: me.y - 18 + a.ay * 10, ax: a.ax, ay: a.ay, r, c: col }; spawnFx(o); netFx(o); }
function ringFx(x, y, r, col, life, big) { const o = { k: 'ring', x, y, r, c: col, l: life || 0.5, b: big ? 1 : 0 }; spawnFx(o); netFx(o); }
function crossFx(x, y) { const o = { k: 'cross', x, y }; spawnFx(o); netFx(o); }
function beamFx(a, len, w, col, life) { const o = { k: 'beam', x: me.x, y: me.y - 16, ax: a.ax, ay: a.ay, len, w, c: col, l: life || 0.45 }; spawnFx(o); netFx(o); }
function burst(x, y, col, n) { const o = { k: 'burst', x, y, c: col, n: n || 12 }; spawnFx(o); netFx(o); }

function spawnFx(o) {
  switch (o.k) {
    case 'slash': effects.slashes.push({ k: 'slash', x: o.x, y: o.y, ax: o.ax, ay: o.ay, r: o.r, c: o.c, t: 0, l: 0.22 }); break;
    case 'ring': effects.rings.push({ k: 'ring', x: o.x, y: o.y, r: o.r, c: o.c, t: 0, l: o.l || 0.5, b: o.b }); if (o.b) for (let i = 0; i < 30; i++) { const a = Math.random() * 6.283; effects.particles.push({ x: o.x + Math.cos(a) * o.r * 0.7, y: o.y + Math.sin(a) * o.r * 0.5, vx: 0, vy: -rnd(30, 90), l: rnd(0.5, 1.1), t: 0, c: '#b79cff', s: 3 }); } break;
    case 'cross': effects.slashes.push({ k: 'cross', x: o.x, y: o.y, t: 0, l: 0.35 }); break;
    case 'beam': effects.beams.push({ k: 'beam', x: o.x, y: o.y, ax: o.ax, ay: o.ay, len: o.len, w: o.w, c: o.c, t: 0, l: o.l || 0.45 }); break;
    case 'burst': for (let i = 0; i < (o.n || 12); i++) { const a = Math.random() * 6.283, s = rnd(30, 110); effects.particles.push({ x: o.x, y: o.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: rnd(0.25, 0.6), t: 0, c: o.c, s: 2 }); } break;
    case 'rain': effects.floaters.push({ x: o.x, y: o.y, r: o.r, t: 0, l: 1.7 }); break;
    case 'proj': projs.push({ kind: o.kind, x: o.x, y: o.y, vx: o.vx, vy: o.vy, t: 0, l: o.l, r: o.r, mine: false, hit: null }); break;
    case 'tele': burst(o.x, o.y - 14, '#c07cff', 26); effects.rings.push({ k: 'ring', x: o.x, y: o.y, r: 30, c: '#c07cff', t: 0, l: 0.4 }); break;
  }
}

// ---- Detección de golpes ----
function enemies() {
  const L = [];
  mobs.forEach((m, id) => L.push({ k: 'm', id, x: m.x, y: m.y }));
  players.forEach((p, id) => { if (id !== me.id && !p.dead && !p.inv) L.push({ k: 'p', id, x: p.x, y: p.y }); });
  return L;
}

function sendHits(list, dmg) { if (!list.length || !connected) return; ws.send(JSON.stringify({ t: 'hit', h: list.map(e => [e.k, e.id, dmg]) })); }

function hitArc(a, range, cosMin, dmg) {
  const ox = me.x, oy = me.y - 8, L = [];
  for (const e of enemies()) {
    const dx = e.x - ox, dy = e.y - 8 - oy, d = Math.hypot(dx, dy);
    if (d > range + 10) continue;
    if (d > 18 && (dx * a.ax + dy * a.ay) / d < cosMin) continue;
    L.push(e);
  }
  sendHits(L, dmg);
}

function hitCircle(x, y, r, dmg) { sendHits(enemies().filter(e => Math.hypot(e.x - x, e.y - y) <= r + 10), dmg); }

function hitBeam(a, len, w, dmg) {
  const ox = me.x, oy = me.y - 10, L = [];
  for (const e of enemies()) {
    const dx = e.x - ox, dy = e.y - 10 - oy, t = dx * a.ax + dy * a.ay, s = Math.abs(-dx * a.ay + dy * a.ax);
    if (t > -8 && t < len && s < w / 2 + 8) L.push(e);
  }
  sendHits(L, dmg);
}

function lunge(a, dist) { for (let i = 0; i < dist; i += 4) { const ox = me.x, oy = me.y; moveEnt(me, a.ax * 4, a.ay * 4); if (ox === me.x && oy === me.y) break; } }

function teleport(a, dist) {
  const sx = me.x, sy = me.y;
  netFx({ k: 'tele', x: sx, y: sy }); spawnFx({ k: 'tele', x: sx, y: sy });
  for (let i = 0; i < dist; i += 4) { const ox = me.x, oy = me.y; moveEnt(me, a.ax * 4, a.ay * 4); if (ox === me.x && oy === me.y) break; }
  netFx({ k: 'tele', x: me.x, y: me.y }); spawnFx({ k: 'tele', x: me.x, y: me.y }); SFX.tele(); me.snap = true;
}

function shoot(kind, a, speed, life, dmg, r, pierce) {
  const o = { kind, x: me.x + a.ax * 14, y: me.y - 16 + a.ay * 8, vx: a.ax * speed, vy: a.ay * speed, l: life, r };
  projs.push({ kind, x: o.x, y: o.y, vx: o.vx, vy: o.vy, t: 0, l: life, r, dmg, pierce, mine: true, hit: new Set() });
  netFx(Object.assign({ k: 'proj' }, o));
}

function startRain(x, y, r) {
  effects.floaters.push({ x, y, r, t: 0, next: 0.1, n: 0 });
  spawnFx({ k: 'rain', x, y, r }); netFx({ k: 'rain', x, y, r });
}

// ---- Jugador local ----
function newMe(cls, name) {
  return { id: 0, cls, name, x: 0, y: 0, z: 0, vz: 0, jt: 0, f: 1, fx: 1, fy: 0, hp: 100, max: 100, mp: 100, anim: 'idle', animT: 0, animN: 0, animD: 0, act: null, chain: 0, chainT: 0, dead: false, score: 0, hurt: 0, inv: false, snap: false, deadAt: 0 };
}

function aimDir() {
  if (MOUSE_STATE.down || now() - MOUSE_STATE.clickTime < 0.3) {
    const wx = MOUSE_STATE.x / Z + cam.x, wy = MOUSE_STATE.y / Z + cam.y, dx = wx - me.x, dy = wy - (me.y - 14), d = Math.hypot(dx, dy);
    if (d > 4) return { ax: dx / d, ay: dy / d };
  }
  const d = Math.hypot(me.fx, me.fy) || 1;
  return { ax: me.fx / d, ay: me.fy / d };
}

function setAnim(a, d) { if (me.anim !== a || (d && d !== me.animD)) { me.anim = a; me.animT = 0; me.animN++; me.animD = d || 0; } }

function tryAct(name) {
  if (!me || me.dead) return false;
  const A = ACTS[me.cls][name]; if (!A) return false;
  const t = now();
  if (me.act && !(name === 'dodge' && me.act.name !== 'ult')) return false;
  if ((cdReady[name] || 0) > t) return false;
  if (A.cost && me.mp < A.cost) { flashSlot(name); return false; }
  if (me.z > 0 && A.lock && name !== 'dodge') return false;
  if (A.cost) me.mp -= A.cost;
  if (A.cd) cdReady[name] = t + A.cd;
  const a = aimDir();
  if (Math.abs(a.ax) > 0.2) me.f = a.ax < 0 ? -1 : 1;
  me.act = { name, A, t: 0, ax: a.ax, ay: a.ay, hits: 0 };
  setAnim(A.anim, A.dur);
  if (name === 'dodge') SFX.jump();
  return true;
}

function doAttack() {
  if (!me || me.dead) return;
  if (me.z > 0) { if (!me.act) tryAct('air'); return; }
  const t = now();
  if (me.act) return;
  const idx = (t - me.chainT < 0.65) ? me.chain : 0;
  if (tryAct(idx % 2 === 0 ? 'attack' : 'combo')) { me.chain = idx + 1; }
}

function updateMe(dt) {
  const A = me.act;
  const mx = (ctl.down('right') ? 1 : 0) - (ctl.down('left') ? 1 : 0);
  const my = (ctl.down('down') ? 1 : 0) - (ctl.down('up') ? 1 : 0);
  const moving = (mx || my) && !chatOpen;
  if (moving) { const d = Math.hypot(mx, my); me.fx = mx / d; me.fy = my / d; }
  me.inv = false;
  if (me.dead) { me.act = null; return; }

  // Saltar
  if (me.z > 0 || me.vz > 0) {
    me.vz -= 520 * dt; me.z += me.vz * dt; me.jt += dt;
    if (me.z <= 0) { me.z = 0; me.vz = 0; me.jt = 0; }
  }

  if (A) {
    const prev = A.t; A.t += dt;
    const P = A.A;
    if (P.inv && A.t >= P.inv[0] && A.t <= P.inv[1]) me.inv = true;
    if (P.move && A.t >= P.move[0] && A.t <= P.move[1]) { const sp = P.move[2] * dt; const n = Math.ceil(sp / 4); for (let i = 0; i < n; i++) moveEnt(me, A.ax * sp / n, A.ay * sp / n); }
    for (let i = 0; i < P.hit.length; i++) if (prev < P.hit[i] && A.t >= P.hit[i]) P.fn(A);
    if (!P.lock && moving) moveEnt(me, me.fx * CLASSES[me.cls].speed * dt, me.fy * CLASSES[me.cls].speed * dt);
    if (A.t >= P.dur) { me.act = null; if (A.name === 'attack' || A.name === 'combo') me.chainT = now(); }
  } else if (moving) {
    const run = ctl.down('run');
    let sp = run ? CLASSES[me.cls].run : CLASSES[me.cls].speed;
    if (tileAt(Math.floor(me.x / 32), Math.floor(me.y / 32)) === MG.T.SHALLOW) sp *= 0.6;
    moveEnt(me, me.fx * sp * dt, 0); moveEnt(me, 0, me.fy * sp * dt);
    if (Math.abs(me.fx) > 0.15) me.f = me.fx < 0 ? -1 : 1;
  }

  if (!me.act && (ctl.down('attack') || (MOUSE_STATE.down && !chatOpen))) doAttack();

  if (!me.act) {
    if (me.z > 0) setAnim('jump');
    else if (moving) setAnim(ctl.down('run') ? 'run' : 'walk');
    else setAnim('idle');
  }
  me.animT += dt;
  me.mp = Math.min(CLASSES[me.cls].mpMax, me.mp + 7 * dt);
  me.hurt = Math.max(0, me.hurt - dt);

  // Lluvia de flechas
  for (let i = effects.floaters.length - 1; i >= 0; i--) {
    const R = effects.floaters[i];
    if (R.next !== undefined) {
      R.t += dt;
      if (R.t >= R.next && R.n < 5) { R.n++; R.next += 0.3; hitCircle(R.x, R.y, R.r, 9); SFX.magic(); }
      if (R.t > 1.7) effects.floaters.splice(i, 1);
    }
  }
}

// ---- Proyectiles / Efectos update ----
function updateWorld(dt) {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (Math.random() < 0.7) effects.particles.push({ x: p.x, y: p.y, vx: rnd(-10, 10), vy: rnd(-10, 10), l: 0.25, t: 0, c: p.kind === 'ki' ? '#9ad0ff' : '#c9b3ff', s: 2 });
    let dead = p.t >= p.l || blockedAt(p.x, p.y + 12);
    if (p.mine && !dead) {
      for (const e of enemies()) {
        if (p.hit.has(e.k + e.id)) continue;
        if (Math.hypot(e.x - p.x, e.y - 10 - p.y) < p.r + 10) {
          p.hit.add(e.k + e.id); sendHits([e], p.dmg);
          if (!p.pierce) { dead = true; break; }
        }
      }
    }
    if (dead) { burst(p.x, p.y, p.kind === 'ki' ? '#9ad0ff' : '#c9b3ff', 8); projs.splice(i, 1); }
  }
  for (const L of [effects.rings, effects.slashes, effects.beams, effects.floaters]) for (let i = L.length - 1; i >= 0; i--) { L[i].t += dt; if (L[i].t >= L[i].l) L.splice(i, 1); }
  for (let i = effects.particles.length - 1; i >= 0; i--) { const p = effects.particles[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t >= p.l) effects.particles.splice(i, 1); }
  shake = Math.max(0, shake - dt * 18);

  // Jugadores remotos y mobs: interpolación
  players.forEach(p => {
    const k = Math.min(1, dt * 14);
    if (Math.hypot(p.tx - p.x, p.ty - p.y) > 160) { p.x = p.tx; p.y = p.ty; } else { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
    p.animT += dt; p.hurt = Math.max(0, p.hurt - dt); if (p.say) { p.sayT -= dt; if (p.sayT <= 0) p.say = null; }
  });
  mobs.forEach(m => { const k = Math.min(1, dt * 10); m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k; m.hurt = Math.max(0, m.hurt - dt); });
}

// ---- Dibujo ----
function frameFor(cls, anim, t, d, jt) {
  const n = getFrameCount(cls, anim) || 1;
  if (anim === 'jump') return Math.min(n - 1, Math.floor((jt || t) / 0.65 * n));
  const loop = anim === 'idle' || anim === 'walk' || anim === 'run';
  if (loop) return Math.floor(t * (CLASSES[cls].fps[anim] || 8)) % n;
  const dd = d || 0.5;
  return Math.min(n - 1, Math.floor(t / dd * n));
}

function drawShadow(x, y, w) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(rpx(x), rpx(y + 1), w, w * 0.4, 0, 0, 6.283); g.fill(); }

function txt(s, x, y, col, size, align) {
  g.font = (size || 6) + 'px "Press Start 2P", monospace'; g.textAlign = align || 'center'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#000'; g.fillText(s, rpx(x) + 0.7, rpx(y) + 0.7); g.fillStyle = col || '#fff'; g.fillText(s, rpx(x), rpx(y));
}

function drawChar(e, isMe) {
  const flash = e.hurt > 0 ? 'brightness(2.6) sepia(1) hue-rotate(-40deg) saturate(6)' : null;
  drawShadow(e.x, e.y, 11);
  if (e.dead) { drawSprite(g, e.cls, 'dodge', getFrameCount(e.cls, 'dodge') - 1, e.x, e.y, e.f, 0.45, 'grayscale(1)'); return; }
  const idx = frameFor(e.cls, e.anim, e.animT, e.animD, e.jt != null ? e.jt : e.animT);
  const alpha = (e.inv && e.anim !== 'ultimate') ? 0.55 : 1;
  drawSprite(g, e.cls, e.anim, idx, e.x, e.y - e.z, e.f, alpha, flash);
}

function drawProj(p) {
  g.save(); g.globalCompositeOperation = 'lighter';
  const x = rpx(p.x), y = rpx(p.y);
  if (p.kind === 'ki') {
    const gr = g.createRadialGradient(x, y, 1, x, y, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, '#9ad0ff'); gr.addColorStop(1, 'rgba(110,80,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 16, 0, 6.283); g.fill();
  } else {
    const a = Math.atan2(p.vy, p.vx), big = p.kind === 'marrow', L = big ? 34 : 18;
    g.translate(x, y); g.rotate(a);
    const gr = g.createLinearGradient(-L, 0, 4, 0); gr.addColorStop(0, 'rgba(150,100,255,0)'); gr.addColorStop(1, big ? '#d9c8ff' : '#fff');
    g.strokeStyle = gr; g.lineWidth = big ? 5 : 2; g.beginPath(); g.moveTo(-L, 0); g.lineTo(0, 0); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(6, 0); g.lineTo(-2, -(big ? 5 : 3)); g.lineTo(-2, big ? 5 : 3); g.closePath(); g.fill();
    if (big) { g.fillStyle = 'rgba(160,110,255,.35)'; g.beginPath(); g.arc(0, 0, 14, 0, 6.283); g.fill(); }
  }
  g.restore();
}

function drawWorld(time) {
  const vx0 = Math.floor(cam.x / (CH * 32)), vy0 = Math.floor(cam.y / (CH * 32));
  const vx1 = Math.floor((cam.x + VW) / (CH * 32)), vy1 = Math.floor((cam.y + VH) / (CH * 32));
  g.fillStyle = '#10265a'; g.fillRect(0, 0, VW, VH);
  for (let cy = vy0; cy <= vy1; cy++) for (let cx = vx0; cx <= vx1; cx++) g.drawImage(getChunk(cx, cy), rpx(cx * CH * 32 - cam.x), rpx(cy * CH * 32 - cam.y));

  // Destellos agua
  const tx0 = Math.floor(cam.x / 32), ty0 = Math.floor(cam.y / 32), tx1 = tx0 + Math.ceil(VW / 32) + 1, ty1 = ty0 + Math.ceil(VH / 32) + 1;
  const ft = Math.floor(time * 2.2);
  g.fillStyle = 'rgba(220,240,255,.8)';
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (!isWater(tileAt(tx, ty))) continue;
    const h = MG.hash2(tx, ty, ft);
    if (h < 0.07) g.fillRect(rpx(tx * 32 - cam.x + h * 400 % 26), rpx(ty * 32 - cam.y + (h * 977) % 26), 4, 2);
  }

  // Entidades ordenadas por y
  const L = [];
  for (let ty = ty0 - 1; ty <= ty1 + 2; ty++) for (let tx = tx0 - 1; tx <= tx1 + 1; tx++) {
    if (tx < 0 || ty < 0 || tx >= map.W || ty >= map.H) continue;
    const o = map.obj[ty * map.W + tx];
    if (o === MG.O.TREE) { const v = (tx * 3 + ty * 7) % 3; L.push({ y: ty * 32 + 26, d() { g.drawImage(window.TEXTURES.trees[v], rpx(tx * 32 - cam.x - 8), rpx(ty * 32 - cam.y - 38)); } }); }
    else if (o === MG.O.ROCK) { const v = (tx + ty * 5) % 3; L.push({ y: ty * 32 + 24, d() { g.drawImage(window.TEXTURES.rocks[v], rpx(tx * 32 - cam.x), rpx(ty * 32 - cam.y + 6)); } }); }
  }
  mobs.forEach(m => L.push({ y: m.y, d() {
    drawShadow(m.x, m.y, 9);
    const f = Math.floor(time * 3 + m.id) & 1, img = window.TEXTURES.slime[m.kind || 0][f];
    g.save(); g.translate(rpx(m.x - cam.x), rpx(m.y - cam.y));
    if (m.hurt > 0) g.filter = 'brightness(3)';
    g.drawImage(img, -16, -22); g.restore();
    if (m.hp < 30) { g.fillStyle = '#000'; g.fillRect(rpx(m.x - cam.x - 10), rpx(m.y - cam.y - 28), 20, 3); g.fillStyle = '#e0405a'; g.fillRect(rpx(m.x - cam.x - 10) + 0.5, rpx(m.y - cam.y - 28) + 0.5, 19 * Math.max(0, m.hp / 30), 2); }
  } }));
  players.forEach(p => { if (p.id !== me.id) L.push({ y: p.y, d() { g.save(); g.translate(-cam.x, -cam.y); drawChar(p, false); g.restore(); } }); });
  L.push({ y: me.y, d() { g.save(); g.translate(-cam.x, -cam.y); drawChar(me, true); g.restore(); } });
  L.sort((a, b) => a.y - b.y);
  for (const o of L) { g.save(); o.d(); g.restore(); }
}

function drawOverlay(time) {
  g.save(); g.translate(-cam.x, -cam.y);
  for (const p of projs) drawProj(p);
  // Efectos dibujados por drawEffects
  g.restore();
}

const cam = { x: 0, y: 0 };

// ---- HUD ----
function buildHotbar() {
  if (!hotbar || !me) return;
  hotbar.innerHTML = ''; hotEls = [];
  for (const [k, name, act, col] of HOTBAR_CFG[me.cls]) {
    const d = document.createElement('div'); d.className = 'slot';
    d.innerHTML = '<span class="k">' + ctl.label(act) + '</span><div class="ic" style="background:radial-gradient(circle,#fff 0,' + col + ' 45%,#0000 72%)"></div><div class="n">' + name + '</div><div class="cd"></div><div class="cdt"></div>';
    hotbar.appendChild(d); hotEls.push({ d, act, cd: d.querySelector('.cd'), t: d.querySelector('.cdt') });
  }
}

function flashSlot(act) { const e = hotEls.find(h => h.act === act); if (e) { e.d.classList.add('nomp'); setTimeout(() => e.d.classList.remove('nomp'), 250); } }

let hudT = 0;
function updateHud(dt) {
  hudT -= dt;
  const t = now();
  for (const h of hotEls) {
    const A = ACTS[me.cls][h.act], rem = Math.max(0, (cdReady[h.act] || 0) - t), cd = A.cd || 1;
    h.cd.style.height = (rem > 0 ? 100 * rem / cd : 0) + '%'; h.t.textContent = rem > 0.05 ? (rem >= 1 ? Math.ceil(rem) : rem.toFixed(1)) : '';
    h.d.style.opacity = (A.cost && me.mp < A.cost) ? 0.55 : 1;
  }
  const hp = document.getElementById('hpb'), mp = document.getElementById('mpb');
  if (hp && mp) {
    hp.firstChild.style.width = (100 * clamp(me.hp / me.max, 0, 1)) + '%'; hp.lastChild.textContent = Math.ceil(me.hp) + '/' + me.max;
    mp.firstChild.style.width = (100 * me.mp / CLASSES[me.cls].mpMax) + '%'; mp.lastChild.textContent = Math.floor(me.mp) + '/' + CLASSES[me.cls].mpMax;
  }
  const deadEl = document.getElementById('dead');
  if (deadEl) { deadEl.classList.toggle('hidden', !me.dead); if (me.dead) document.getElementById('deadt').textContent = 'Reapareciendo en ' + Math.max(0, Math.ceil(4 - (now() - me.deadAt))) + '…'; }
  if (hudT <= 0) {
    hudT = 0.25;
    const list = [...players.values()].sort((a, b) => b.score - a.score).slice(0, 8);
    const boardl = document.getElementById('boardl');
    if (boardl) boardl.innerHTML = list.map(p => '<div class="r' + (p.id === me.id ? ' me' : '') + '"><span>' + esc(p.name).slice(0, 10) + '</span><span>' + p.score + '</span></div>').join('');
    const netEl = document.getElementById('net');
    if (netEl) netEl.textContent = connected ? ('● en línea · ' + players.size + ' jug. · ' + ping + ' ms') : '○ sin conexión';
    drawMinimap();
  }
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function drawMinimap() {
  const mmc = document.getElementById('mm');
  if (!mmc || !miniBase) return;
  const mmg = mmc.getContext('2d');
  mmg.imageSmoothingEnabled = false; mmg.clearRect(0, 0, 168, 168);
  mmg.drawImage(miniBase, 0, 0, 168, 168);
  const k = 168 / (map.W * 32);
  mobs.forEach(m => { mmg.fillStyle = '#ff4060'; mmg.fillRect(m.x * k - 1, m.y * k - 1, 2, 2); });
  players.forEach(p => { mmg.fillStyle = p.id === me.id ? '#fff' : '#ffd86b'; mmg.fillRect(p.x * k - 2, p.y * k - 2, 4, 4); });
  mmg.strokeStyle = '#ffffff99'; mmg.lineWidth = 1; mmg.strokeRect(cam.x * k, cam.y * k, VW * k, VH * k);
}

// ---- Red ----
function connect(url, name, cls) {
  return new Promise((res, rej) => {
    try { ws = new WebSocket(url); } catch (e) { return rej(new Error('Dirección de servidor no válida')); }
    const to = setTimeout(() => { try { ws.close(); } catch (e) {} rej(new Error('No se pudo conectar (tiempo agotado)')); }, 7000);
    ws.onopen = () => { ws.send(JSON.stringify({ t: 'join', name, cls })); };
    ws.onerror = () => { clearTimeout(to); rej(new Error('No se pudo conectar con el servidor')); };
    ws.onclose = () => { if (connected) { connected = false; showToast('Conexión perdida — recarga la página', 5, 'error'); } };
    ws.onmessage = ev => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === 'welcome') { clearTimeout(to); connected = true; res(m); return; }
      if (m.t === 'full') { clearTimeout(to); rej(new Error('Servidor lleno')); return; }
      onNet(m);
    };
  });
}

function onNet(m) {
  switch (m.t) {
    case 's': {
      const seen = new Set();
      for (const a of m.p) {
        const [id, x, y, z, f, an, n, d, hp, inv, score, name, cls, dead] = a;
        seen.add(id);
        if (id === me.id) { me.hp = hp; me.score = score; if (dead && !me.dead) { me.dead = true; me.deadAt = now(); me.act = null; } if (!dead && me.dead) me.dead = false; const P = players.get(id); if (P) { P.score = score; P.hp = hp; P.dead = !!dead; } continue; }
        let p = players.get(id); if (!p) { p = mkPlayer(id, name, cls); p.x = x; p.y = y; players.set(id, p); }
        p.name = name; p.cls = cls; p.tx = x; p.ty = y; p.z = z; p.f = f; p.hp = hp; p.inv = !!inv; p.score = score; p.dead = !!dead;
        if (p.n !== n || p.anim !== an) { p.anim = an; p.n = n; p.animT = 0; p.animD = d; }
      }
      players.forEach((p, id) => { if (!seen.has(id) && id !== me.id) players.delete(id); });
      const ms = new Set();
      for (const a of m.m) {
        const [id, x, y, hp, f, kind] = a; ms.add(id);
        let o = mobs.get(id); if (!o) { o = { id, x, y, tx: x, ty: y, hp, f, kind, hurt: 0 }; mobs.set(id, o); }
        o.tx = x; o.ty = y; o.hp = hp; o.f = f; o.kind = kind;
      }
      mobs.forEach((o, id) => { if (!ms.has(id)) mobs.delete(id); });
      break;
    }
    case 'fx': { if (m.o !== me.id) spawnFx(m); break; }
    case 'dmg': {
      const col = m.k === 'p' ? '#ff6b86' : '#ffffff';
      effects.damageNumbers.push({ x: m.x + rnd(-6, 6), y: m.y - 36, s: '' + m.dmg, c: col, t: 0, big: m.dmg >= 30 }); // legacy floaters
      // Nuevo sistema de números de daño
      if (window.GAME_SETTINGS?.hud?.showDamageNumbers !== false) {
        effects.damageNumbers.push(spawnDamageNumber(m.x, m.y, m.dmg, m.k === 'p' ? 'normal' : 'magic'));
      }
      burst(m.x, m.y - 14, m.k === 'p' ? '#ff6b86' : '#c8ffd0', 7);
      if (m.k === 'm') { const o = mobs.get(m.id); if (o) { o.hurt = 0.15; o.hp = m.hp; } SFX.hit(); }
      else {
        const P = m.id === me.id ? me : players.get(m.id); if (P) P.hurt = 0.2;
        if (m.id === me.id) { shake = Math.max(shake, 4); SFX.hurt(); me.hp = m.hp; }
      }
      break;
    }
    case 'kill': {
      const feed = document.getElementById('feed');
      if (feed) { const d = document.createElement('div'); d.innerHTML = '<b style="color:#ffd86b">' + esc(m.name) + '</b> ✦ ' + esc(m.what); feed.appendChild(d); while (feed.children.length > 5) feed.removeChild(feed.firstChild); setTimeout(() => d.remove(), 6000); }
      break;
    }
    case 'resp': if (m.id === me.id) { me.x = m.x; me.y = m.y; me.hp = m.hp; me.dead = false; me.mp = CLASSES[me.cls].mpMax; me.snap = true; showToast('¡De vuelta al combate!', 3, 'success'); } break;
    case 'join': { const chatlog = document.getElementById('chatlog'); if (chatlog) { const d = document.createElement('div'); d.innerHTML = '<b>★ ' + esc(m.name) + '</b> se unió'; chatlog.appendChild(d); while (chatlog.children.length > 7) chatlog.removeChild(chatlog.firstChild); } showToast(m.name + ' se unió', 2, 'info'); break; }
    case 'leave': { const chatlog = document.getElementById('chatlog'); if (chatlog) { const d = document.createElement('div'); d.innerHTML = '<b>☆ ' + esc(m.name) + '</b> salió'; chatlog.appendChild(d); } break; }
    case 'chat': { const chatlog = document.getElementById('chatlog'); if (chatlog) { const d = document.createElement('div'); d.innerHTML = '<b>' + esc(m.name) + ':</b> ' + esc(m.m); chatlog.appendChild(d); while (chatlog.children.length > 7) chatlog.removeChild(chatlog.firstChild); } const p = players.get(m.id); if (p) { p.say = m.m; p.sayT = 4; } break; }
    case 'pong': ping = Math.round(performance.now() - m.c); break;
  }
}

let sendT = 0;
function netUpdate(dt) {
  if (!connected) return;
  sendT -= dt;
  if (sendT <= 0) {
    sendT = 1 / 15;
    const s = JSON.stringify({ t: 'st', x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, z: Math.round(me.z), f: me.f, a: me.anim, n: me.animN, d: me.animD, i: me.inv ? 1 : 0 });
    ws.send(s);
  }
}

// ---- Input ----
function refreshKeyLabels() {
  const h = document.getElementById('keyshelp');
  if (h) {
    const L = a => '<b>' + ctl.label(a) + '</b>';
    h.innerHTML = L('up') + ' ' + L('left') + ' ' + L('down') + ' ' + L('right') + ' mover · ' + L('run') + ' correr · ' + L('dodge') + ' esquivar · ' + L('jump') + ' saltar<br>' +
      L('attack') + ' o <b>CLIC</b> atacar (combo) · ' + L('kick') + ' patada (espadachín) · ' + L('counter') + ' contraataque<br>' +
      L('sk1') + ' ' + L('sk2') + ' ' + L('sk3') + ' ' + L('sk4') + ' habilidades · ' + L('ult') + ' definitiva · ' + L('chat') + ' chat · ' + L('help') + ' ayuda · ' + L('mute') + ' sonido · ' + L('controls') + ' controles';
  }
  if (typeof buildHotbar === 'function' && hotbar) buildHotbar();
}

addEventListener('keydown', e => {
  if (!me || ctl.isOpen()) return;
  if (chatOpen) {
    if (e.key === 'Enter') { const v = document.getElementById('chatin').value.trim(); if (v) send({ t: 'chat', m: v }); document.getElementById('chatin').value = ''; document.getElementById('chatin').classList.add('hidden'); document.getElementById('chatin').blur(); chatOpen = false; }
    else if (e.key === 'Escape') { document.getElementById('chatin').classList.add('hidden'); document.getElementById('chatin').blur(); chatOpen = false; }
    return;
  }
  const c = e.code, acts = ctl.actionsOf(c);
  if (acts.length || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(c)) e.preventDefault();
  if (e.repeat && !acts.includes('attack')) return;
  if (acts.includes('chat')) { chatOpen = true; Object.keys(KEY_STATE).forEach(x => KEY_STATE[x] = false); const ci = document.getElementById('chatin'); ci.classList.remove('hidden'); ci.focus(); return; }
  KEY_STATE[c] = true;
  for (const a of acts) {
    if (a === 'dodge') tryAct('dodge');
    else if (a === 'jump') { if (me.z === 0 && !me.act && !me.dead) { me.vz = 190; me.z = 0.01; me.jt = 0; SFX.jump(); } }
    else if (a === 'attack') doAttack();
    else if (a === 'kick') tryAct('kick');
    else if (a === 'counter') tryAct('counter');
    else if (a === 'sk1' || a === 'sk2' || a === 'sk3' || a === 'sk4' || a === 'ult') tryAct(a);
    else if (a === 'mute') { const muted = AUDIO_CTRL.toggleMute(); showToast(muted ? 'Sonido apagado' : 'Sonido activado', 2, muted ? 'warning' : 'success'); }
    else if (a === 'help') document.getElementById('menu').classList.toggle('hidden');
    else if (a === 'controls') ctl.open();
  }
});
addEventListener('keyup', e => { KEY_STATE[e.code] = false; });
addEventListener('blur', () => Object.keys(KEY_STATE).forEach(k => KEY_STATE[k] = false));
cv.addEventListener('mousedown', e => { if (e.button === 0) { MOUSE_STATE.down = true; MOUSE_STATE.click = 1; MOUSE_STATE.clickTime = now(); MOUSE_STATE.x = e.offsetX * (cv.width / cv.clientWidth); MOUSE_STATE.y = e.offsetY * (cv.height / cv.clientHeight); if (me && !chatOpen) doAttack(); } MOUSE_STATE.x = e.offsetX * (cv.width / cv.clientWidth); MOUSE_STATE.y = e.offsetY * (cv.height / cv.clientHeight); });
addEventListener('mouseup', () => { MOUSE_STATE.down = false; });
cv.addEventListener('mousemove', e => { MOUSE_STATE.x = e.offsetX * (cv.width / cv.clientWidth); MOUSE_STATE.y = e.offsetY * (cv.height / cv.clientHeight); });
cv.addEventListener('contextmenu', e => e.preventDefault());

// ---- Main Loop ----
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.floor(innerWidth * dpr); cv.height = Math.floor(innerHeight * dpr);
  Z = Math.max(1, Math.round(Math.min(cv.width / 640, cv.height / 360)));
  VW = cv.width / Z; VH = cv.height / Z;
}
addEventListener('resize', resize);

function frame(ts) {
  requestAnimationFrame(frame);
  if (!running) return;
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016); lastT = ts;

  const effectiveDt = screenEffects.update(dt);
  if (effectiveDt > 0) {
    updateMe(effectiveDt);
    updateWorld(effectiveDt);
    netUpdate(effectiveDt);
  }

  // Sincronizar jugador local
  const P = players.get(me.id); if (P) { Object.assign(P, { x: me.x, y: me.y, z: me.z, f: me.f, cls: me.cls, name: me.name, hp: me.hp, max: me.max, dead: me.dead, inv: me.inv, hurt: me.hurt }); }

  // Cámara
  const tx = clamp(me.x - VW / 2, 0, map.W * 32 - VW), ty = clamp(me.y - 20 - VH / 2, 0, map.H * 32 - VH);
  if (me.snap) { cam.x = tx; cam.y = ty; me.snap = false; } else { cam.x += (tx - cam.x) * Math.min(1, effectiveDt * 8); cam.y += (ty - cam.y) * Math.min(1, effectiveDt * 8); }

  const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0;
  const shakeOffset = screenEffects.getShakeOffset();
  cam.x = clamp(cam.x + shakeOffset.x, 0, Math.max(0, map.W * 32 - VW));
  cam.y = clamp(cam.y + shakeOffset.y, 0, Math.max(0, map.H * 32 - VH));

  g.setTransform(Z, 0, 0, Z, 0, 0); g.imageSmoothingEnabled = false;
  drawWorld(ts / 1000); drawOverlay(ts / 1000);

  // Vignette
  g.setTransform(1, 0, 0, 1, 0, 0);
  const vg = g.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.45, cv.width / 2, cv.height / 2, cv.height * 0.95);
  vg.addColorStop(0, 'rgba(10,0,30,0)'); vg.addColorStop(1, 'rgba(10,0,30,.55)'); g.fillStyle = vg; g.fillRect(0, 0, cv.width, cv.height);

  // Efectos de pantalla (shake, flash, damage numbers)
  drawEffects(g, effects, cam.x, cam.y, Z);

  updateHud(effectiveDt);
}

// ---- Menú ----
let selCls = 'sword';
async function initMenu() {
  // Cargar assets
  await loadAtlases(['sword', 'archer'], false);
  drawPortrait(document.getElementById('pv-sword'), 'sword', 144, 192);
  drawPortrait(document.getElementById('pv-archer'), 'archer', 144, 192);

  document.querySelectorAll('.card').forEach(c => {
    c.onclick = () => { document.querySelectorAll('.card').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); selCls = c.dataset.cls; };
  });

  document.getElementById('play').onclick = async () => {
    const name = document.getElementById('name').value.trim() || 'Jugador';
    const srv = document.getElementById('srv').value.trim() || (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
    document.getElementById('play').disabled = true; document.getElementById('play').textContent = 'CONECTANDO…';
    const status = document.getElementById('status'); status.textContent = '';
    try {
      const welcome = await connect(srv, name, selCls);
      map = MapGen.generate(welcome.seed, welcome.w, welcome.h);
      window.TEXTURES = buildMapTextures(MG);
      buildMini();
      me = newMe(selCls, name); Object.assign(me, { id: welcome.id, x: welcome.x, y: welcome.y });
      players.set(me.id, { ...me, tx: me.x, ty: me.y });
      cam.x = clamp(me.x - VW / 2, 0, map.W * 32 - VW); cam.y = clamp(me.y - 20 - VH / 2, 0, map.H * 32 - VH);
      document.getElementById('menu').classList.add('hidden'); document.getElementById('hud').classList.remove('hidden');
      buildHotbar(); refreshKeyLabels(); resize(); running = true; lastT = performance.now(); requestAnimationFrame(frame);
      MUSIC.play('explore');
      // Tutorial
      if (shouldShowTutorial('rpg')) { setTimeout(() => startTutorial('rpg'), 1000); }
    } catch (e) { status.textContent = e.message; document.getElementById('play').disabled = false; document.getElementById('play').textContent = 'JUGAR ▶'; SFX.uiError(); }
  };

  document.getElementById('ctlbtn').onclick = () => ctl.open();
  refreshKeyLabels();
  loadSettings();

  // Settings button en HUD
  const ctlhud = document.getElementById('ctlhud');
  if (ctlhud) ctlhud.onclick = () => createSettingsPanel();

  // Botón settings en menú principal
  const settingsBtn = document.createElement('button');
  settingsBtn.className = 'big';
  settingsBtn.style.cssText = 'background:#78d8ff;box-shadow:0 5px 0 #2a7fa8;font-size:10px;margin-top:10px';
  settingsBtn.textContent = '⚙ AJUSTES';
  settingsBtn.onclick = () => createSettingsPanel();
  document.querySelector('#menu .wrap').appendChild(settingsBtn);
}

function drawPortrait(canvas, cls, w, h) {
  const x = canvas.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, canvas.width, canvas.height);
  const fr = getFrame(cls, 'idle', 0); if (!fr) return;
  const S = 2; x.drawImage(ATLAS[cls].img, fr.x, fr.y, fr.w, fr.h, (w - fr.w * S) / 2, (h - fr.h * S) / 2, fr.w * S, fr.h * S);
}

// Iniciar
initMenu();