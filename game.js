/* REINO DEL VACÍO — cliente del juego (canvas 2D, pixel art) */
(() => {
'use strict';
const MG = window.MapGen, T = MG.T, O = MG.O, TS = 32;
const $ = id => document.getElementById(id);
const S = 0.5;                       // escala de los sprites de personaje
const cv = $('game'), g = cv.getContext('2d');
let Z = 3, VW = 640, VH = 360;       // zoom entero y tamaño de vista lógica

// ============================================================ utilidades
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const now = () => performance.now() / 1000;
const rpx = v => Math.round(v * Z) / Z;

// ============================================================ audio 8-bit
let muted = false, actx = null;
function beep(f0, f1, dur, type, vol) {
  if (muted) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), gn = actx.createGain();
    o.type = type || 'square'; o.frequency.setValueAtTime(f0, actx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), actx.currentTime + dur);
    gn.gain.setValueAtTime(vol || 0.05, actx.currentTime); gn.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
    o.connect(gn); gn.connect(actx.destination); o.start(); o.stop(actx.currentTime + dur);
  } catch (e) {}
}
const SFX = {
  swing: () => beep(420, 140, 0.12, 'sawtooth', 0.04), hit: () => beep(200, 60, 0.1, 'square', 0.06),
  magic: () => beep(300, 900, 0.22, 'triangle', 0.06), hurt: () => beep(160, 50, 0.22, 'sawtooth', 0.07),
  tele: () => beep(900, 200, 0.25, 'triangle', 0.06), ult: () => { beep(80, 700, 0.8, 'sawtooth', 0.07); },
  jump: () => beep(250, 520, 0.1, 'square', 0.03), arrow: () => beep(700, 300, 0.1, 'triangle', 0.05)
};

// ============================================================ assets
const CLASSES = {
  sword: { label: 'Espadachín del Vacío', speed: 92, run: 150, color: '#a78bfa', mpMax: 100, fps: { idle: 6, walk: 9, run: 12 } },
  archer: { label: 'Arquera Mágica', speed: 88, run: 145, color: '#e9ddff', mpMax: 100, fps: { idle: 6, walk: 10, run: 13 } }
};
const ATLAS = {};
function loadAssets() {
  return Promise.all(Object.keys(CLASSES).map(k => new Promise((res, rej) => {
    const img = new Image(); img.onload = () => {
      fetch('assets/' + k + '.json').then(r => r.json()).then(meta => { ATLAS[k] = { img, meta }; res(); }).catch(rej);
    }; img.onerror = rej; img.src = 'assets/' + k + '.png';
  })));
}
const getFrame = (cls, anim, i) => { const a = ATLAS[cls].meta[anim]; return a ? a[((i % a.length) + a.length) % a.length] : null; };
const frameCount = (cls, anim) => { const a = ATLAS[cls].meta[anim]; return a ? a.length : 0; };
function drawSprite(ctx, cls, anim, idx, x, y, f, alpha, filter) {
  const fr = getFrame(cls, anim, idx); if (!fr) return;
  ctx.save();
  ctx.translate(rpx(x), rpx(y));
  if (f < 0) ctx.scale(-1, 1);
  if (alpha != null) ctx.globalAlpha = alpha;
  if (filter) ctx.filter = filter;
  ctx.drawImage(ATLAS[cls].img, fr.x, fr.y, fr.w, fr.h, -fr.ax * S, -fr.ay * S, fr.w * S, fr.h * S);
  ctx.restore();
}

// ============================================================ texturas procedurales (pixel art)
const TEX = {}, TREES = [], ROCKS = [], BUSHES = [], FLOWERS = [], SLIME = [[], []];
function pxc(w, h, fn) { const c = mk(w, h), x = c.getContext('2d'); fn(x, (a, b, col, ww, hh) => { x.fillStyle = col; x.fillRect(a, b, ww || 1, hh || 1); }); return c; }
function up(c, k) { const o = mk(c.width * k, c.height * k), x = o.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, o.width, o.height); return o; }
function buildTextures() {
  const pal = {
    [T.GRASS]: ['#4f9a3e', '#44872f', '#63ad4a', '#86cc5f'],
    [T.FOREST]: ['#2f6e34', '#265c2b', '#3a8040', '#5a4a2a'],
    [T.SAND]: ['#dcc58a', '#c9b074', '#ecd9a2', '#b89d5f'],
    [T.STONE]: ['#8a8a92', '#76767e', '#9c9ca4', '#5d5d66'],
    [T.MOUNT]: ['#5a5a6a', '#4a4a58', '#74748a', '#2f2f3a'],
    [T.SHALLOW]: ['#2f78c8', '#2a6bb5', '#5aa0e0', '#8cc8f5'],
    [T.DEEP]: ['#1c3f8a', '#173570', '#2b55a8', '#3b6cc4']
  };
  for (const t in pal) {
    TEX[t] = [];
    for (let v = 0; v < 4; v++) {
      const r = MG.mulberry32(t * 977 + v * 131 + 7), p = pal[t];
      TEX[t].push(pxc(32, 32, (x, P) => {
        P(0, 0, p[0], 32, 32);
        for (let i = 0; i < 26; i++) P(((r() * 16) | 0) * 2, ((r() * 16) | 0) * 2, r() < 0.5 ? p[1] : p[2], 2, 2);
        const tt = +t;
        if (tt === T.GRASS) for (let i = 0; i < 4; i++) { const a = ((r() * 15) | 0) * 2, b = ((r() * 14) | 0) * 2 + 2; P(a, b, p[3], 2, 2); P(a, b - 2, p[3], 2, 2); }
        if (tt === T.FOREST) for (let i = 0; i < 3; i++) P(((r() * 16) | 0) * 2, ((r() * 16) | 0) * 2, p[3], 2, 2);
        if (tt === T.SAND) for (let i = 0; i < 3; i++) P(((r() * 16) | 0) * 2, ((r() * 16) | 0) * 2, p[3], 2, 2);
        if (tt === T.STONE) { const a = ((r() * 10) | 0) * 2, b = ((r() * 12) | 0) * 2; P(a, b, p[3], 8, 2); P(a + 6, b + 2, p[3], 2, 4); }
        if (tt === T.MOUNT) { P(0, 0, p[2], 32, 2); P(0, 6, p[1], 32, 2); P(0, 16, p[1], 32, 2); P(0, 26, p[1], 32, 2); P(8 + v * 4, 0, p[3], 2, 6); P(22 - v * 3, 8, p[3], 2, 8); P(12, 18, p[3], 2, 8); }
        if (tt === T.SHALLOW || tt === T.DEEP) for (let i = 0; i < 3; i++) { const a = ((r() * 11) | 0) * 2, b = ((r() * 15) | 0) * 2; P(a, b, p[3], 6, 2); }
      }));
    }
  }
  // árboles
  for (let v = 0; v < 3; v++) {
    const r = MG.mulberry32(500 + v), gr = [['#1b4a24', '#2d7a34', '#3f9a44', '#63bd58'], ['#17402a', '#276e3a', '#38924f', '#58b86c'], ['#264a1c', '#3d7a2a', '#55a23a', '#7fc953']][v];
    const c = pxc(24, 32, (x, P) => {
      const inside = (X, Y) => (((X - 12) / 10) ** 2 + ((Y - 11) / 8.5) ** 2 <= 1) || (((X - 7) / 6) ** 2 + ((Y - 14) / 6) ** 2 <= 1) || (((X - 17) / 6) ** 2 + ((Y - 14) / 6) ** 2 <= 1) || (((X - 12) / 6) ** 2 + ((Y - 5) / 5) ** 2 <= 1);
      P(10, 20, '#4a2f1a', 4, 11); P(10, 20, '#6b4426', 2, 11); P(8, 30, '#3a2412', 8, 2);
      for (let Y = 0; Y < 24; Y++) for (let X = 0; X < 24; X++) {
        if (!inside(X, Y)) continue;
        const edge = !inside(X - 1, Y) || !inside(X + 1, Y) || !inside(X, Y - 1) || !inside(X, Y + 1);
        if (edge) { P(X, Y, gr[0]); continue; }
        const lit = (-(X - 12) * 0.45 - (Y - 11) * 0.7) + (r() - 0.5) * 5;
        P(X, Y, lit > 6 ? gr[3] : lit > 0 ? gr[2] : lit > -6 ? gr[1] : gr[0]);
      }
    });
    TREES.push(up(c, 2));
  }
  for (let v = 0; v < 3; v++) {
    const r = MG.mulberry32(700 + v);
    ROCKS.push(up(pxc(16, 12, (x, P) => {
      for (let Y = 0; Y < 12; Y++) for (let X = 0; X < 16; X++) {
        const d = ((X - 8) / 7.5) ** 2 + ((Y - 7) / 5) ** 2; if (d > 1) continue;
        const edge = d > 0.7;
        const lit = -(X - 8) * 0.5 - (Y - 7) * 0.8 + (r() - 0.5) * 2;
        P(X, Y, edge ? '#3a3a46' : lit > 2 ? '#b4b4c0' : lit > -1 ? '#8e8e9c' : '#6c6c7a');
      }
      P(3, 11, '#0003', 10, 1);
    }), 2));
  }
  for (let v = 0; v < 2; v++) {
    const r = MG.mulberry32(900 + v);
    BUSHES.push(up(pxc(12, 8, (x, P) => {
      for (let Y = 0; Y < 8; Y++) for (let X = 0; X < 12; X++) {
        const d = ((X - 6) / 5.5) ** 2 + ((Y - 4.5) / 3.5) ** 2; if (d > 1) continue;
        P(X, Y, d > 0.72 ? '#1f5a2a' : r() < 0.3 ? '#4fa044' : '#357f35');
      }
      if (v) { P(3, 3, '#ff6b86'); P(7, 2, '#ff6b86'); P(8, 5, '#ffd86b'); }
    }), 2));
  }
  const fc = ['#ffd86b', '#ff7aa8', '#9ad0ff', '#ffffff'];
  for (let v = 0; v < 4; v++) FLOWERS.push(pxc(6, 6, (x, P) => { P(2, 3, '#2f7a30', 1, 3); P(2, 2, fc[v], 1, 1); P(1, 2, fc[v]); P(3, 2, fc[v]); P(2, 1, fc[v]); P(2, 2, '#fff7c0'); }));
  const sl = [['#5bd16a', '#3a9f4a', '#a5f5ad'], ['#e0b24a', '#b0822a', '#ffe08a']];
  for (let k = 0; k < 2; k++) for (let f = 0; f < 2; f++) {
    SLIME[k].push(up(pxc(16, 12, (x, P) => {
      const h = f ? 6 : 8, w = f ? 7.5 : 6.5, cy = 12 - h / 2 - 1;
      for (let Y = 0; Y < 12; Y++) for (let X = 0; X < 16; X++) {
        const d = ((X - 8) / w) ** 2 + ((Y - cy) / (h / 2)) ** 2; if (d > 1) continue;
        P(X, Y, d > 0.75 ? '#1d3a22' : (Y < cy - 1 && X < 8) ? sl[k][2] : (Y > cy + 1) ? sl[k][1] : sl[k][0]);
      }
      P(6, Math.round(cy), '#10161a', 1, 2); P(10, Math.round(cy), '#10161a', 1, 2);
    }), 2));
  }
}

// ============================================================ mapa / chunks
let map = null, miniBase = null;
const CH = 8, chunks = new Map();
function tileAt(tx, ty) { return (tx < 0 || ty < 0 || tx >= map.W || ty >= map.H) ? T.DEEP : map.tile[ty * map.W + tx]; }
const isWater = t => t === T.DEEP || t === T.SHALLOW;
function renderChunk(cx, cy) {
  const c = mk(CH * TS, CH * TS), x = c.getContext('2d');
  for (let j = 0; j < CH; j++) for (let i = 0; i < CH; i++) {
    const tx = cx * CH + i, ty = cy * CH + j, px = i * TS, py = j * TS;
    const t = tileAt(tx, ty), v = (tx >= 0 && ty >= 0 && tx < map.W && ty < map.H) ? map.variant[ty * map.W + tx] : 0;
    x.drawImage(TEX[t][v], px, py);
    const nb = [tileAt(tx, ty - 1), tileAt(tx + 1, ty), tileAt(tx, ty + 1), tileAt(tx - 1, ty)];
    if (isWater(t)) {
      x.fillStyle = '#e8f6ff';
      for (let s = 0; s < 4; s++) if (!isWater(nb[s])) {
        for (let k = 0; k < 16; k += 2) if (((k + tx * 3 + ty * 5) % 6) !== 0) {
          if (s === 0) x.fillRect(px + k * 2, py, 2, 2); else if (s === 2) x.fillRect(px + k * 2, py + 30, 2, 2);
          else if (s === 1) x.fillRect(px + 30, py + k * 2, 2, 2); else x.fillRect(px, py + k * 2, 2, 2);
        }
      }
      if (t === T.DEEP) for (let s = 0; s < 4; s++) if (nb[s] === T.SHALLOW) { x.fillStyle = '#2b55a866'; if (s === 0) x.fillRect(px, py, 32, 4); else if (s === 2) x.fillRect(px, py + 28, 32, 4); else if (s === 1) x.fillRect(px + 28, py, 4, 32); else x.fillRect(px, py, 4, 32); }
    } else if (t === T.GRASS || t === T.FOREST || t === T.STONE) {
      x.fillStyle = t === T.STONE ? '#5d5d66' : '#2f6a2a';
      for (let s = 0; s < 4; s++) if (nb[s] === T.SAND || nb[s] === T.SHALLOW) { if (s === 0) x.fillRect(px, py, 32, 2); else if (s === 2) x.fillRect(px, py + 30, 32, 2); else if (s === 1) x.fillRect(px + 30, py, 2, 32); else x.fillRect(px, py, 2, 32); }
    } else if (t === T.MOUNT && nb[2] !== T.MOUNT) {
      x.fillStyle = '#2a2a36'; x.fillRect(px, py + 20, 32, 12);
      x.fillStyle = '#3c3c4c'; for (let k = 0; k < 8; k++) x.fillRect(px + k * 4 + ((tx + k) % 2) * 2, py + 20, 2, 12);
      x.fillStyle = '#1a1a22'; x.fillRect(px, py + 30, 32, 2);
    }
    if (tx >= 0 && ty >= 0 && tx < map.W && ty < map.H) {
      const o = map.obj[ty * map.W + tx];
      if (o === O.FLOWER) x.drawImage(FLOWERS[(tx * 7 + ty * 3) & 3], px + 6 + ((tx * 5) % 14), py + 6 + ((ty * 11) % 14), 12, 12);
      else if (o === O.BUSH) x.drawImage(BUSHES[(tx + ty) & 1], px + 4, py + 10);
    }
  }
  return c;
}
function getChunk(cx, cy) {
  const k = cx + cy * 4096; let c = chunks.get(k);
  if (c) { chunks.delete(k); chunks.set(k, c); return c; }
  c = renderChunk(cx, cy); chunks.set(k, c);
  if (chunks.size > 140) chunks.delete(chunks.keys().next().value);
  return c;
}
function buildMini() {
  miniBase = mk(map.W, map.H);
  const x = miniBase.getContext('2d'), im = x.createImageData(map.W, map.H);
  const col = [[20, 40, 110], [47, 120, 200], [220, 197, 138], [79, 154, 62], [47, 110, 52], [138, 138, 146], [74, 74, 88]];
  for (let i = 0; i < map.W * map.H; i++) { let k = col[map.tile[i]]; if (map.obj[i] === O.TREE) k = [30, 80, 38]; im.data[i * 4] = k[0]; im.data[i * 4 + 1] = k[1]; im.data[i * 4 + 2] = k[2]; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0);
}
function blockedAt(x, y) {
  const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
  if (tx < 0 || ty < 0 || tx >= map.W || ty >= map.H) return true;
  return map.blocked[ty * map.W + tx] === 1;
}
const hitbox = (x, y) => blockedAt(x - 7, y - 3) || blockedAt(x + 7, y - 3) || blockedAt(x - 7, y + 3) || blockedAt(x + 7, y + 3);
function moveEnt(e, dx, dy) {
  if (!hitbox(e.x + dx, e.y)) e.x += dx;
  if (!hitbox(e.x, e.y + dy)) e.y += dy;
}

// ============================================================ estado
const players = new Map();   // id -> jugador remoto
const mobs = new Map();
const projs = [], fxs = [], parts = [], floaters = [], rains = [];
let me = null, ws = null, connected = false, ping = 0, shake = 0, toastT = 0;
const keys = {}, mouse = { x: 0, y: 0, down: false, click: 0 };
// ---- controles reasignables (ver controls.js) ----
const ACTION_LIST = [
  { id: 'up', label: 'Mover arriba', group: 'MOVIMIENTO' }, { id: 'down', label: 'Mover abajo', group: 'MOVIMIENTO' },
  { id: 'left', label: 'Mover izquierda', group: 'MOVIMIENTO' }, { id: 'right', label: 'Mover derecha', group: 'MOVIMIENTO' },
  { id: 'run', label: 'Correr', group: 'MOVIMIENTO' }, { id: 'jump', label: 'Saltar', group: 'MOVIMIENTO' }, { id: 'dodge', label: 'Esquivar', group: 'MOVIMIENTO' },
  { id: 'attack', label: 'Atacar (combo)', group: 'COMBATE' }, { id: 'kick', label: 'Patada (espadachín)', group: 'COMBATE' }, { id: 'counter', label: 'Contraataque', group: 'COMBATE' },
  { id: 'sk1', label: 'Habilidad 1', group: 'HABILIDADES' }, { id: 'sk2', label: 'Habilidad 2', group: 'HABILIDADES' },
  { id: 'sk3', label: 'Habilidad 3', group: 'HABILIDADES' }, { id: 'sk4', label: 'Habilidad 4', group: 'HABILIDADES' }, { id: 'ult', label: 'Habilidad definitiva', group: 'HABILIDADES' },
  { id: 'chat', label: 'Abrir chat', group: 'INTERFAZ' }, { id: 'help', label: 'Mostrar / ocultar ayuda', group: 'INTERFAZ' },
  { id: 'mute', label: 'Sonido on / off', group: 'INTERFAZ' }, { id: 'controls', label: 'Menú de controles', group: 'INTERFAZ' }
];
const ctl = makeControls({
  id: 'rpg', title: 'CONTROLES — RPG', slots: 2, actions: ACTION_LIST, reserved: ['Escape'],
  defaults: {
    up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
    run: ['ShiftLeft', 'ShiftRight'], jump: ['KeyK'], dodge: ['Space'], attack: ['KeyJ'], kick: ['KeyL'], counter: ['KeyU'],
    sk1: ['Digit1', 'Numpad1'], sk2: ['Digit2', 'Numpad2'], sk3: ['Digit3', 'Numpad3'], sk4: ['Digit4', 'Numpad4'], ult: ['KeyR'],
    chat: ['Enter'], help: ['KeyH'], mute: ['KeyM'], controls: ['KeyC']
  },
  onOpen() { Object.keys(keys).forEach(k => keys[k] = false); },
  onClose() { Object.keys(keys).forEach(k => keys[k] = false); refreshKeyLabels(); },
  onChange() { refreshKeyLabels(); }
});
const kd = a => ctl.down(a, keys);
function refreshKeyLabels() {
  const h = document.getElementById('keyshelp');
  if (h) {
    const L = a => '<b>' + ctl.label(a) + '</b>';
    h.innerHTML = L('up') + ' ' + L('left') + ' ' + L('down') + ' ' + L('right') + ' mover · ' + L('run') + ' correr · ' + L('dodge') + ' esquivar · ' + L('jump') + ' saltar<br>' +
      L('attack') + ' o <b>CLIC</b> atacar (combo) · ' + L('kick') + ' patada (espadachín) · ' + L('counter') + ' contraataque<br>' +
      L('sk1') + ' ' + L('sk2') + ' ' + L('sk3') + ' ' + L('sk4') + ' habilidades · ' + L('ult') + ' definitiva · ' + L('chat') + ' chat · ' + L('help') + ' ayuda · ' + L('mute') + ' sonido · ' + L('controls') + ' controles';
  }
  if (typeof me !== 'undefined' && me && typeof buildHotbar === 'function' && $('hotbar')) buildHotbar();
}
let chatOpen = false;
const cam = { x: 0, y: 0 };

// ---- acciones del personaje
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
const HOTBAR = {
  sword: [['Space', 'Esquiva', 'dodge', '#6cf'], ['U', 'Contra', 'counter', '#b79cff'], ['1', 'Corte circ.', 'sk1', '#fff'], ['2', 'Corte cruz', 'sk2', '#a87cff'], ['3', 'Onda de ki', 'sk3', '#7cc8ff'], ['4', 'Teletransp.', 'sk4', '#c07cff'], ['R', 'Espada Vacío', 'ult', '#ff5cf0']],
  archer: [['Space', 'Esquiva', 'dodge', '#6cf'], ['U', 'Contra', 'counter', '#b79cff'], ['1', 'Flecha mág.', 'sk1', '#c9b3ff'], ['2', 'Lluvia flech.', 'sk2', '#9ad0ff'], ['3', 'Teletransp.', 'sk3', '#c07cff'], ['4', 'Arco divino', 'sk4', '#fff'], ['R', 'Flecha Destino', 'ult', '#ff5cf0']]
};
const cdReady = {};

// ---- efectos visuales (se replican por red)
function netFx(o) { if (connected) ws.send(JSON.stringify(Object.assign({ t: 'fx' }, o))); }
function slashFx(a, r, col) { const o = { k: 'slash', x: me.x + a.ax * 16, y: me.y - 18 + a.ay * 10, ax: a.ax, ay: a.ay, r, c: col }; spawnFx(o); netFx(o); }
function ringFx(x, y, r, col, life, big) { const o = { k: 'ring', x, y, r, c: col, l: life || 0.5, b: big ? 1 : 0 }; spawnFx(o); netFx(o); }
function crossFx(x, y) { const o = { k: 'cross', x, y }; spawnFx(o); netFx(o); }
function beamFx(a, len, w, col, life) { const o = { k: 'beam', x: me.x, y: me.y - 16, ax: a.ax, ay: a.ay, len, w, c: col, l: life || 0.45 }; spawnFx(o); netFx(o); }
function burst(x, y, col, n) { const o = { k: 'burst', x, y, c: col, n: n || 12 }; spawnFx(o); netFx(o); }
function spawnFx(o) {
  switch (o.k) {
    case 'slash': fxs.push({ k: 'slash', x: o.x, y: o.y, ax: o.ax, ay: o.ay, r: o.r, c: o.c, t: 0, l: 0.22 }); break;
    case 'ring': fxs.push({ k: 'ring', x: o.x, y: o.y, r: o.r, c: o.c, t: 0, l: o.l || 0.5, b: o.b }); if (o.b) for (let i = 0; i < 30; i++) { const a = Math.random() * 6.283; parts.push({ x: o.x + Math.cos(a) * o.r * 0.7, y: o.y + Math.sin(a) * o.r * 0.5, vx: 0, vy: -rnd(30, 90), l: rnd(0.5, 1.1), t: 0, c: '#b79cff', s: 3 }); } break;
    case 'cross': fxs.push({ k: 'cross', x: o.x, y: o.y, t: 0, l: 0.35 }); break;
    case 'beam': fxs.push({ k: 'beam', x: o.x, y: o.y, ax: o.ax, ay: o.ay, len: o.len, w: o.w, c: o.c, t: 0, l: o.l || 0.45 }); break;
    case 'burst': for (let i = 0; i < (o.n || 12); i++) { const a = Math.random() * 6.283, s = rnd(30, 110); parts.push({ x: o.x, y: o.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: rnd(0.25, 0.6), t: 0, c: o.c, s: 2 }); } break;
    case 'rain': rainFx.push({ x: o.x, y: o.y, r: o.r, t: 0, l: 1.7 }); break;
    case 'proj': projs.push({ kind: o.kind, x: o.x, y: o.y, vx: o.vx, vy: o.vy, t: 0, l: o.l, r: o.r, mine: false, hit: null }); break;
    case 'tele': burst(o.x, o.y - 14, '#c07cff', 26); fxs.push({ k: 'ring', x: o.x, y: o.y, r: 30, c: '#c07cff', t: 0, l: 0.4 }); break;
  }
}
const rainFx = [];

// ---- detección de golpes (solo el atacante calcula)
function enemies() {
  const L = [];
  mobs.forEach((m, id) => L.push({ k: 'm', id, x: m.x, y: m.y }));
  players.forEach((p, id) => { if (id !== me.id && !p.dead && !p.inv) L.push({ k: 'p', id, x: p.x, y: p.y }); });
  return L;
}
function sendHits(list, dmg) {
  if (!list.length || !connected) return;
  ws.send(JSON.stringify({ t: 'hit', h: list.map(e => [e.k, e.id, dmg]) }));
}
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
  rains.push({ x, y, r, t: 0, next: 0.1, n: 0 });
  spawnFx({ k: 'rain', x, y, r }); netFx({ k: 'rain', x, y, r });
}

// ============================================================ jugador local
function newMe(cls, name) {
  return { id: 0, cls, name, x: 0, y: 0, z: 0, vz: 0, jt: 0, f: 1, fx: 1, fy: 0, hp: 100, max: 100, mp: 100, anim: 'idle', animT: 0, animN: 0, animD: 0,
    act: null, chain: 0, chainT: 0, dead: false, score: 0, hurt: 0, inv: false, snap: false };
}
function aimDir() {
  if (mouse.down || now() - mouse.click < 0.3) {
    const wx = mouse.x / Z + cam.x, wy = mouse.y / Z + cam.y, dx = wx - me.x, dy = wy - (me.y - 14), d = Math.hypot(dx, dy);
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
  if (me.act && !(name === 'dodge' && me.act.name !== 'ult') ) return false;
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
  const mx = (kd('right') ? 1 : 0) - (kd('left') ? 1 : 0);
  const my = (kd('down') ? 1 : 0) - (kd('up') ? 1 : 0);
  const moving = (mx || my) && !chatOpen;
  if (moving) { const d = Math.hypot(mx, my); me.fx = mx / d; me.fy = my / d; }
  me.inv = false;
  if (me.dead) { me.act = null; return; }
  // saltar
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
    const run = kd('run');
    let sp = run ? CLASSES[me.cls].run : CLASSES[me.cls].speed;
    if (tileAt(Math.floor(me.x / TS), Math.floor(me.y / TS)) === T.SHALLOW) sp *= 0.6;
    moveEnt(me, me.fx * sp * dt, 0 * dt); moveEnt(me, 0, me.fy * sp * dt);
    if (Math.abs(me.fx) > 0.15) me.f = me.fx < 0 ? -1 : 1;
  }
  if (!me.act && (kd('attack') || (mouse.down && !chatOpen))) doAttack();
  if (!me.act) {
    if (me.z > 0) setAnim('jump');
    else if (moving) setAnim(kd('run') ? 'run' : 'walk');
    else setAnim('idle');
  }
  me.animT += dt;
  me.mp = Math.min(CLASSES[me.cls].mpMax, me.mp + 7 * dt);
  me.hurt = Math.max(0, me.hurt - dt);
  // lluvia de flechas
  for (let i = rains.length - 1; i >= 0; i--) {
    const R = rains[i]; R.t += dt;
    if (R.t >= R.next && R.n < 5) { R.n++; R.next += 0.3; hitCircle(R.x, R.y, R.r, 9); beepRain(); }
    if (R.t > 1.7) rains.splice(i, 1);
  }
}
const beepRain = () => beep(500 + Math.random() * 200, 200, 0.05, 'triangle', 0.025);

// ============================================================ proyectiles / efectos update
function updateWorld(dt) {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (Math.random() < 0.7) parts.push({ x: p.x, y: p.y, vx: rnd(-10, 10), vy: rnd(-10, 10), l: 0.25, t: 0, c: p.kind === 'ki' ? '#9ad0ff' : '#c9b3ff', s: 2 });
    let dead = p.t >= p.l || blockedAt(p.x, p.y + 12 - 0);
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
  for (const L of [fxs, rainFx]) for (let i = L.length - 1; i >= 0; i--) { L[i].t += dt; if (L[i].t >= L[i].l) L.splice(i, 1); }
  for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.t >= p.l) parts.splice(i, 1); }
  for (let i = floaters.length - 1; i >= 0; i--) { const f = floaters[i]; f.t += dt; f.y -= 22 * dt; if (f.t > 0.9) floaters.splice(i, 1); }
  shake = Math.max(0, shake - dt * 18);
  // jugadores remotos y mobs: interpolación
  players.forEach(p => {
    const k = Math.min(1, dt * 14);
    if (Math.hypot(p.tx - p.x, p.ty - p.y) > 160) { p.x = p.tx; p.y = p.ty; } else { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
    p.animT += dt; p.hurt = Math.max(0, p.hurt - dt); if (p.say) { p.sayT -= dt; if (p.sayT <= 0) p.say = null; }
  });
  mobs.forEach(m => { const k = Math.min(1, dt * 10); m.x += (m.tx - m.x) * k; m.y += (m.ty - m.y) * k; m.hurt = Math.max(0, m.hurt - dt); });
}

// ============================================================ dibujo
function frameFor(cls, anim, t, d, jt) {
  const n = frameCount(cls, anim) || 1;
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
  if (e.dead) { drawSprite(g, e.cls, 'dodge', frameCount(e.cls, 'dodge') - 1, e.x, e.y, e.f, 0.45, 'grayscale(1)'); return; }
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
function drawFx(f) {
  const k = f.t / f.l;
  g.save(); g.globalCompositeOperation = 'lighter';
  if (f.k === 'slash') {
    const a = Math.atan2(f.ay, f.ax), w = 1.7;
    g.translate(rpx(f.x), rpx(f.y)); g.rotate(a);
    g.strokeStyle = f.c; g.globalAlpha = 1 - k; g.lineWidth = 7 * (1 - k) + 2; g.lineCap = 'round';
    g.beginPath(); g.arc(-4, 0, f.r * (0.7 + 0.3 * k), -w / 2 + k * 0.6, w / 2 + k * 0.6); g.stroke();
    g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(-4, 0, f.r * (0.7 + 0.3 * k) - 3, -w / 2 + k * 0.6, w / 2 + k * 0.6); g.stroke();
  } else if (f.k === 'ring') {
    g.translate(rpx(f.x), rpx(f.y)); g.scale(1, 0.55);
    g.globalAlpha = 1 - k * k; g.strokeStyle = f.c; g.lineWidth = f.b ? 6 : 4;
    g.beginPath(); g.arc(0, 0, f.r * (0.3 + 0.7 * Math.min(1, k * 2.2)), 0, 6.283); g.stroke();
    g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(0, 0, f.r * (0.3 + 0.7 * Math.min(1, k * 2.2)) - 4, 0, 6.283); g.stroke();
    if (f.b) { g.globalAlpha = (1 - k) * 0.2; g.fillStyle = '#6a3cff'; g.beginPath(); g.arc(0, 0, f.r * 0.9, 0, 6.283); g.fill(); }
  } else if (f.k === 'cross') {
    g.translate(rpx(f.x), rpx(f.y)); g.globalAlpha = 1 - k;
    g.strokeStyle = '#d9b8ff'; g.lineWidth = 6 * (1 - k) + 2; g.lineCap = 'round';
    const L = 14 + 50 * Math.min(1, k * 3);
    g.beginPath(); g.moveTo(-L, -L); g.lineTo(L, L); g.moveTo(L, -L); g.lineTo(-L, L); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
  } else if (f.k === 'beam') {
    g.translate(rpx(f.x), rpx(f.y)); g.rotate(Math.atan2(f.ay, f.ax)); g.globalAlpha = Math.min(1, (1 - k) * 1.6);
    const w = f.w * (1 - k * 0.6), L = f.len * Math.min(1, k * 4 + 0.2);
    const gr = g.createLinearGradient(0, -w / 2, 0, w / 2); gr.addColorStop(0, 'rgba(120,70,255,0)'); gr.addColorStop(0.5, '#fff'); gr.addColorStop(1, 'rgba(120,70,255,0)');
    g.fillStyle = gr; g.fillRect(8, -w / 2, L, w);
    const g2 = g.createLinearGradient(0, -w, 0, w); g2.addColorStop(0, 'rgba(140,90,255,0)'); g2.addColorStop(0.5, f.c); g2.addColorStop(1, 'rgba(140,90,255,0)');
    g.fillStyle = g2; g.globalAlpha *= 0.45; g.fillRect(8, -w, L, w * 2);
  }
  g.restore();
}
function drawRainFx(r) {
  const k = r.t / r.l;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.translate(rpx(r.x - cam.x), rpx(r.y - cam.y)); g.scale(1, 0.55); g.globalAlpha = 0.5 * (1 - k); g.strokeStyle = '#9a7cff'; g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, r.r, 0, 6.283); g.stroke(); g.setTransform(Z, 0, 0, Z, 0, 0);
  g.globalAlpha = 0.9 * (1 - k * 0.5); g.strokeStyle = '#e9ddff'; g.lineWidth = 1.5;
  const seed = Math.floor(r.t * 14);
  for (let i = 0; i < 22; i++) {
    const hh = MG.hash2(i, seed + (r.x | 0), 5), h2 = MG.hash2(i, seed + (r.y | 0), 9);
    const ax = r.x - cam.x + (hh * 2 - 1) * r.r * 0.9, ay = r.y - cam.y + (h2 * 2 - 1) * r.r * 0.5;
    const fall = ((r.t * 2.6 + hh) % 1);
    const yy = ay - 70 + fall * 70;
    g.beginPath(); g.moveTo(rpx(ax), rpx(yy - 16)); g.lineTo(rpx(ax), rpx(yy)); g.stroke();
  }
  g.restore();
}
function drawWorld(time) {
  const vx0 = Math.floor(cam.x / (CH * TS)), vy0 = Math.floor(cam.y / (CH * TS));
  const vx1 = Math.floor((cam.x + VW) / (CH * TS)), vy1 = Math.floor((cam.y + VH) / (CH * TS));
  g.fillStyle = '#10265a'; g.fillRect(0, 0, VW, VH);
  for (let cy = vy0; cy <= vy1; cy++) for (let cx = vx0; cx <= vx1; cx++) g.drawImage(getChunk(cx, cy), rpx(cx * CH * TS - cam.x), rpx(cy * CH * TS - cam.y));
  // destellos de agua
  const tx0 = Math.floor(cam.x / TS), ty0 = Math.floor(cam.y / TS), tx1 = tx0 + Math.ceil(VW / TS) + 1, ty1 = ty0 + Math.ceil(VH / TS) + 1;
  const ft = Math.floor(time * 2.2);
  g.fillStyle = 'rgba(220,240,255,.8)';
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (!isWater(tileAt(tx, ty))) continue;
    const h = MG.hash2(tx, ty, ft);
    if (h < 0.07) g.fillRect(rpx(tx * TS - cam.x + h * 400 % 26), rpx(ty * TS - cam.y + (h * 977) % 26), 4, 2);
  }
  // sombras de lluvia y anillos en suelo
  for (const r of rainFx) drawRainFx(r);
  // entidades ordenadas por y
  const L = [];
  for (let ty = ty0 - 1; ty <= ty1 + 2; ty++) for (let tx = tx0 - 1; tx <= tx1 + 1; tx++) {
    if (tx < 0 || ty < 0 || tx >= map.W || ty >= map.H) continue;
    const o = map.obj[ty * map.W + tx];
    if (o === O.TREE) { const v = (tx * 3 + ty * 7) % 3; L.push({ y: ty * TS + 26, d() { g.drawImage(TREES[v], rpx(tx * TS - cam.x - 8), rpx(ty * TS - cam.y - 38)); } }); }
    else if (o === O.ROCK) { const v = (tx + ty * 5) % 3; L.push({ y: ty * TS + 24, d() { g.drawImage(ROCKS[v], rpx(tx * TS - cam.x), rpx(ty * TS - cam.y + 6)); } }); }
  }
  mobs.forEach(m => L.push({ y: m.y, d() {
    drawShadow(m.x, m.y, 9);
    const f = Math.floor(time * 3 + m.id) & 1, img = SLIME[m.kind || 0][f];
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
// los árboles/rocas usan coordenadas de pantalla; los personajes usan traslación (ver arriba)
function drawOverlay(time) {
  g.save(); g.translate(-cam.x, -cam.y);
  for (const p of projs) drawProj(p);
  for (const f of fxs) drawFx(f);
  g.restore();
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const p of parts) { g.globalAlpha = 1 - p.t / p.l; g.fillStyle = p.c; g.fillRect(rpx(p.x - cam.x), rpx(p.y - cam.y), p.s, p.s); }
  g.restore();
  // etiquetas
  const tags = [...players.values()];
  for (const p of tags) {
    if (p.dead) continue;
    const sx = p.x - cam.x, sy = p.y - p.z - cam.y - 66;
    txt(p.name, sx, sy, p.id === me.id ? '#ffd86b' : '#ffffff', 5);
    g.fillStyle = '#000'; g.fillRect(rpx(sx - 15), rpx(sy + 3), 30, 4);
    g.fillStyle = '#3a1020'; g.fillRect(rpx(sx - 14), rpx(sy + 4), 28, 2);
    g.fillStyle = '#ff5a78'; g.fillRect(rpx(sx - 14), rpx(sy + 4), 28 * clamp(p.hp / p.max, 0, 1), 2);
    if (p.say) { const w = Math.min(120, p.say.length * 5 + 8); g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(rpx(sx - w / 2), rpx(sy - 18), w, 11); txt(p.say.slice(0, 22), sx, sy - 10, '#fff', 4.5); }
  }
  for (const f of floaters) { const a = 1 - f.t / 0.9; g.globalAlpha = a; txt(f.s, f.x - cam.x, f.y - cam.y, f.c, f.big ? 9 : 7); g.globalAlpha = 1; }
}

// ============================================================ HUD
let hotEls = [];
function buildHotbar() {
  const hb = $('hotbar'); hb.innerHTML = ''; hotEls = [];
  for (const [k, name, act, col] of HOTBAR[me.cls]) {
    const d = document.createElement('div'); d.className = 'slot';
    d.innerHTML = '<span class="k">' + ctl.label(act) + '</span><div class="ic" style="background:radial-gradient(circle,#fff 0,' + col + ' 45%,#0000 72%)"></div><div class="n">' + name + '</div><div class="cd"></div><div class="cdt"></div>';
    hb.appendChild(d); hotEls.push({ d, act, cd: d.querySelector('.cd'), t: d.querySelector('.cdt') });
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
  const hp = $('hpb'), mp = $('mpb');
  hp.firstChild.style.width = (100 * clamp(me.hp / me.max, 0, 1)) + '%'; hp.lastChild.textContent = Math.ceil(me.hp) + '/' + me.max;
  mp.firstChild.style.width = (100 * me.mp / CLASSES[me.cls].mpMax) + '%'; mp.lastChild.textContent = Math.floor(me.mp) + '/' + CLASSES[me.cls].mpMax;
  $('dead').classList.toggle('hidden', !me.dead);
  if (me.dead) $('deadt').textContent = 'Reapareciendo en ' + Math.max(0, Math.ceil(4 - (now() - me.deadAt))) + '…';
  if (hudT <= 0) {
    hudT = 0.25;
    const list = [...players.values()].sort((a, b) => b.score - a.score).slice(0, 8);
    $('boardl').innerHTML = list.map(p => '<div class="r' + (p.id === me.id ? ' me' : '') + '"><span>' + esc(p.name).slice(0, 10) + '</span><span>' + p.score + '</span></div>').join('');
    $('net').textContent = connected ? ('● en línea · ' + players.size + ' jug. · ' + ping + ' ms') : '○ sin conexión';
    drawMinimap();
  }
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').textContent = ''; }
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(s) { $('toast').textContent = s; toastT = 3; }
function chatLine(html) {
  const l = $('chatlog'), d = document.createElement('div'); d.innerHTML = html; l.appendChild(d);
  while (l.children.length > 7) l.removeChild(l.firstChild);
  setTimeout(() => { if (d.parentNode) d.style.opacity = 0.0; }, 14000);
}
function feedLine(s) {
  const f = $('feed'), d = document.createElement('div'); d.innerHTML = s; f.appendChild(d);
  while (f.children.length > 5) f.removeChild(f.firstChild);
  setTimeout(() => d.remove(), 6000);
}
const mmc = $('mm'), mmg = mmc.getContext('2d');
function drawMinimap() {
  mmg.imageSmoothingEnabled = false; mmg.clearRect(0, 0, 168, 168);
  mmg.drawImage(miniBase, 0, 0, 168, 168);
  const k = 168 / (map.W * TS);
  mobs.forEach(m => { mmg.fillStyle = '#ff4060'; mmg.fillRect(m.x * k - 1, m.y * k - 1, 2, 2); });
  players.forEach(p => { mmg.fillStyle = p.id === me.id ? '#fff' : '#ffd86b'; mmg.fillRect(p.x * k - 2, p.y * k - 2, 4, 4); });
  mmg.strokeStyle = '#ffffff99'; mmg.lineWidth = 1; mmg.strokeRect(cam.x * k, cam.y * k, VW * k, VH * k);
}

// ============================================================ red
function send(o) { if (connected) ws.send(JSON.stringify(o)); }
function mkPlayer(id, name, cls) {
  return { id, name, cls: cls || 'sword', x: 0, y: 0, tx: 0, ty: 0, z: 0, f: 1, anim: 'idle', animT: 0, animD: 0, n: -1, hp: 100, max: 100, score: 0, dead: false, inv: false, hurt: 0 };
}
function connect(url, name, cls) {
  return new Promise((res, rej) => {
    let sock; try { sock = new WebSocket(url); } catch (e) { return rej(new Error('Dirección de servidor no válida')); }
    const to = setTimeout(() => { try { sock.close(); } catch (e) {} rej(new Error('No se pudo conectar (tiempo agotado)')); }, 7000);
    sock.onopen = () => { ws = sock; sock.send(JSON.stringify({ t: 'join', name, cls })); };
    sock.onerror = () => { clearTimeout(to); rej(new Error('No se pudo conectar con el servidor')); };
    sock.onclose = () => { if (connected) { connected = false; toast('Conexión perdida — recarga la página'); } };
    sock.onmessage = ev => {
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
      floaters.push({ x: m.x + rnd(-6, 6), y: m.y - 36, s: '' + m.dmg, c: col, t: 0, big: m.dmg >= 30 });
      burst(m.x, m.y - 14, m.k === 'p' ? '#ff6b86' : '#c8ffd0', 7);
      if (m.k === 'm') { const o = mobs.get(m.id); if (o) { o.hurt = 0.15; o.hp = m.hp; } SFX.hit(); }
      else {
        const P = m.id === me.id ? me : players.get(m.id); if (P) P.hurt = 0.2;
        if (m.id === me.id) { shake = Math.max(shake, 4); SFX.hurt(); me.hp = m.hp; }
      }
      break;
    }
    case 'kill': feedLine('<b style="color:#ffd86b">' + esc(m.name) + '</b> ✦ ' + esc(m.what)); break;
    case 'resp': if (m.id === me.id) { me.x = m.x; me.y = m.y; me.hp = m.hp; me.dead = false; me.mp = CLASSES[me.cls].mpMax; me.snap = true; toast('¡De vuelta al combate!'); } break;
    case 'join': chatLine('<b>★ ' + esc(m.name) + '</b> se unió'); toast(m.name + ' se unió'); break;
    case 'leave': chatLine('<b>☆ ' + esc(m.name) + '</b> salió'); break;
    case 'chat': { chatLine('<b>' + esc(m.name) + ':</b> ' + esc(m.m)); const p = players.get(m.id); if (p) { p.say = m.m; p.sayT = 4; } break; }
    case 'pong': ping = Math.round(performance.now() - m.c); break;
  }
}
let sendT = 0, lastSent = '';
function netUpdate(dt) {
  if (!connected) return;
  sendT -= dt;
  if (sendT <= 0) {
    sendT = 1 / 15;
    const s = JSON.stringify({ t: 'st', x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10, z: Math.round(me.z), f: me.f, a: me.anim, n: me.animN, d: me.animD, i: me.inv ? 1 : 0 });
    ws.send(s);
  }
}

// ============================================================ entrada
addEventListener('keydown', e => {
  if (!me || ctl.isOpen()) return;
  if (chatOpen) {
    if (e.key === 'Enter') { const v = $('chatin').value.trim(); if (v) send({ t: 'chat', m: v }); $('chatin').value = ''; $('chatin').classList.add('hidden'); $('chatin').blur(); chatOpen = false; }
    else if (e.key === 'Escape') { $('chatin').classList.add('hidden'); $('chatin').blur(); chatOpen = false; }
    return;
  }
  const c = e.code, acts = ctl.actionsOf(c);
  if (acts.length || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(c)) e.preventDefault();
  if (e.repeat && !acts.includes('attack')) return;
  if (acts.includes('chat')) { chatOpen = true; Object.keys(keys).forEach(x => keys[x] = false); const ci = $('chatin'); ci.classList.remove('hidden'); ci.focus(); return; }
  keys[c] = true;
  for (const a of acts) {
    if (a === 'dodge') tryAct('dodge');
    else if (a === 'jump') { if (me.z === 0 && !me.act && !me.dead) { me.vz = 190; me.z = 0.01; me.jt = 0; SFX.jump(); } }
    else if (a === 'attack') doAttack();
    else if (a === 'kick') tryAct('kick');
    else if (a === 'counter') tryAct('counter');
    else if (a === 'sk1' || a === 'sk2' || a === 'sk3' || a === 'sk4' || a === 'ult') tryAct(a);
    else if (a === 'mute') { muted = !muted; toast(muted ? 'Sonido apagado' : 'Sonido activado'); }
    else if (a === 'help') $('menu').classList.toggle('hidden');
    else if (a === 'controls') ctl.open();
  }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => Object.keys(keys).forEach(k => keys[k] = false));
cv.addEventListener('mousedown', e => { if (e.button === 0) { mouse.down = true; mouse.click = now(); mouse.x = e.offsetX * (cv.width / cv.clientWidth); mouse.y = e.offsetY * (cv.height / cv.clientHeight); if (me && !chatOpen) doAttack(); } mouse.x = e.offsetX * (cv.width / cv.clientWidth); mouse.y = e.offsetY * (cv.height / cv.clientHeight); });
addEventListener('mouseup', () => { mouse.down = false; });
cv.addEventListener('mousemove', e => { mouse.x = e.offsetX * (cv.width / cv.clientWidth); mouse.y = e.offsetY * (cv.height / cv.clientHeight); });
cv.addEventListener('contextmenu', e => e.preventDefault());

// ============================================================ bucle principal
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = Math.floor(innerWidth * dpr); cv.height = Math.floor(innerHeight * dpr);
  Z = Math.max(1, Math.round(Math.min(cv.width / 640, cv.height / 360)));
  VW = cv.width / Z; VH = cv.height / Z;
}
addEventListener('resize', resize);
let lastT = 0, running = false;
function frame(ts) {
  requestAnimationFrame(frame);
  if (!running) return;
  const dt = Math.min(0.05, (ts - lastT) / 1000 || 0.016); lastT = ts;
  updateMe(dt); updateWorld(dt); netUpdate(dt);
  // sincronizar el objeto jugador local en el mapa de jugadores
  const P = players.get(me.id); if (P) { Object.assign(P, { x: me.x, y: me.y, z: me.z, f: me.f, cls: me.cls, name: me.name, hp: me.hp, max: me.max, dead: me.dead, inv: me.inv, hurt: me.hurt }); }
  // cámara
  const tx = clamp(me.x - VW / 2, 0, map.W * TS - VW), ty = clamp(me.y - 20 - VH / 2, 0, map.H * TS - VH);
  if (me.snap) { cam.x = tx; cam.y = ty; me.snap = false; } else { cam.x += (tx - cam.x) * Math.min(1, dt * 8); cam.y += (ty - cam.y) * Math.min(1, dt * 8); }
  const sx = shake ? (Math.random() - 0.5) * shake : 0, sy = shake ? (Math.random() - 0.5) * shake : 0;
  cam.x = clamp(cam.x, 0, Math.max(0, map.W * TS - VW)); cam.y = clamp(cam.y, 0, Math.max(0, map.H * TS - VH));
  const camSaved = { x: cam.x, y: cam.y }; cam.x = Math.round((cam.x + sx) * Z) / Z; cam.y = Math.round((cam.y + sy) * Z) / Z;
  g.setTransform(Z, 0, 0, Z, 0, 0); g.imageSmoothingEnabled = false;
  drawWorld(ts / 1000); drawOverlay(ts / 1000);
  // viñeta
  g.setTransform(1, 0, 0, 1, 0, 0);
  const vg = g.createRadialGradient(cv.width / 2, cv.height / 2, cv.height * 0.45, cv.width / 2, cv.height / 2, cv.height * 0.95);
  vg.addColorStop(0, 'rgba(10,0,30,0)'); vg.addColorStop(1, 'rgba(10,0,30,.55)'); g.fillStyle = vg; g.fillRect(0, 0, cv.width, cv.height);
  cam.x = camSaved.x; cam.y = camSaved.y;
  updateHud(dt);
}

// ============================================================ menú
let selCls = 'sword';
function drawPortrait(canvas, cls, w, h) {
  const x = canvas.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, canvas.width, canvas.height);
  const fr = getFrame(cls, 'idle', 0), sc = Math.min(w / fr.w, h / fr.h) * 0.95;
  x.drawImage(ATLAS[cls].img, fr.x, fr.y, fr.w, fr.h, (canvas.width - fr.w * sc) / 2, canvas.height - 6 - fr.h * sc, fr.w * sc, fr.h * sc);
}
function setStatus(s) { $('status').textContent = s || ''; }
async function start() {
  $('play').disabled = true; setStatus('Conectando…');
  const name = ($('name').value.trim() || 'Jugador').slice(0, 14);
  try { localStorage.setItem('rv_name', name); localStorage.setItem('rv_cls', selCls); } catch (e) {}
  let url = $('srv').value.trim() || new URLSearchParams(location.search).get('server') || '';
  if (url && !/^wss?:\/\//.test(url)) url = 'wss://' + url.replace(/^https?:\/\//, '');
  if (!url) url = location.protocol === 'file:' ? 'ws://localhost:8080' : ((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  try {
    me = newMe(selCls, name);
    const w = await connect(url, name, selCls);
    map = MG.generate(w.seed, w.w, w.h); buildMini();
    me.id = w.id; me.x = w.x; me.y = w.y; me.snap = true; me.max = 100; me.hp = 100; me.mp = CLASSES[selCls].mpMax;
    players.set(me.id, Object.assign(mkPlayer(me.id, name, selCls), { x: me.x, y: me.y }));
    $('menu').classList.add('hidden'); $('hud').classList.remove('hidden');
    $('pname').textContent = name; drawPortrait($('portrait'), selCls, 48, 64); buildHotbar();
    toast('¡Bienvenido! Pulsa ' + ctl.label('controls') + ' para cambiar los controles');
    chatLine('<b>★</b> Conectado. ' + ctl.label('chat') + ' para chatear.');
    setInterval(() => send({ t: 'ping', c: performance.now() }), 2000);
    running = true;
  } catch (e) { me = null; setStatus(e.message || 'Error de conexión'); $('play').disabled = false; }
}
async function boot() {
  resize();
  setStatus('Cargando gráficos…'); $('play').disabled = true;
  try { await loadAssets(); } catch (e) { setStatus('No se pudieron cargar los sprites'); return; }
  buildTextures();
  drawPortrait($('pv-sword'), 'sword', 144, 192); drawPortrait($('pv-archer'), 'archer', 144, 192);
  try { $('name').value = localStorage.getItem('rv_name') || ''; selCls = localStorage.getItem('rv_cls') || 'sword'; } catch (e) {}
  document.querySelectorAll('.card').forEach(c => { c.classList.toggle('sel', c.dataset.cls === selCls); c.onclick = () => { selCls = c.dataset.cls; document.querySelectorAll('.card').forEach(d => d.classList.toggle('sel', d === c)); }; });
  $('play').onclick = start; $('name').addEventListener('keydown', e => { if (e.key === 'Enter') start(); });
  $('play').disabled = false; setStatus('');
  requestAnimationFrame(frame);
}
document.addEventListener('DOMContentLoaded', refreshKeyLabels); refreshKeyLabels();
['ctlbtn', 'ctlhud'].forEach(id => { const b = $(id); if (b) b.addEventListener('click', () => { b.blur(); ctl.open(); }); });
window.__game = { get me() { return me; }, players, mobs, projs, tryAct, get map() { return map; }, keys };
boot();
})();
