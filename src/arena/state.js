/** Estado global del arena y flujo de partida */
import { W, FLOOR_Y, $, TOUCH } from './constants.js';
import { CL, PAL } from './data.js';
import { audio, MUSIC, SFX } from '../shared/audio.js';
import { makeControls } from '../../controls.js';
import { stageAuto, stageIdx, stageRoundBump, setStage } from './stage.js';
import { fxe, beep, spark, FX, SP, GH, IFL } from './fx.js';
import { aiIn, initAi } from './ai.js';
import { netLeave, lbReady, lbPick, netAgain } from './online.js';

// ---- Estado global ----
export let scene = 'menu';
export let sel = ['sword', 'archer'];
export let cpu = true;
export let pl = [];
export let PR = [];
export let w = {};
export let rn = 1;
export let hs = 0;
export let shake = 0;
export let flash = 0;
export let ts = 1;
export let tsT = 0;
export let fl = 0;
export let net = null;
export let EV = [];
export let sn = 0;

export const CN = { up: 0, p: 0, k: 0, x: 0, dd: 0, s1: 0, s2: 0, th: 0 };
export let lastIn = '';
export let lastInT = 0;

export const HK = {};
export const EK = {};
export const KM = [{}, {}];

// Partículas / efectos / post-imágenes viven en fx.js; se re-exportan aquí por comodidad.
export { FX, SP, GH, IFL };

// ---- Setters (los imports de ESM son de solo lectura) ----
export function setCpu(v) { cpu = v; }
export let cpuDifficulty = 'normal';
export function setCpuDifficulty(v) { cpuDifficulty = v; }
export function getCpuDifficulty() { return cpuDifficulty; }
export function getCpu() { return cpu; }
export function setSel(v) { sel = v; }
export function setRn(v) { rn = v; }
export function setScene(v) { scene = v; }
export function setW(v) { w = v; }
export function setPl(v) { pl = v; }
export function setNet(v) { net = v; }
export function setShake(v) { shake = v; }
export function setFlash(v) { flash = v; }
export function setHs(v) { hs = v; }
export function setTs(v) { ts = v; }
export function setTsT(v) { tsT = v; }
export function addFl(dt) { fl += dt; }
export function nextSn() { sn++; return sn; }
export function setLastIn(v, t) { lastIn = v; lastInT = t; }

const ACT = [
  ['l', 'Mover izquierda'], ['r', 'Mover derecha'], ['up', 'Saltar'], ['dn', 'Bloquear'],
  ['p', 'Puño (encadena F-F-F)'], ['k', 'Patada (lanzador)'], ['x', 'Súper (100 energía)'],
  ['dd', 'Dash / esquive atrás'], ['s1', 'Especial 1 (atajo de ↓↘→ + puño)'], ['s2', 'Especial 2 (atajo de →↓↘ + puño)'], ['th', 'Agarre (o puño + patada juntos)']
];

const DEF = [
  { l: 'KeyA', r: 'KeyD', up: 'KeyW', dn: 'KeyS', p: 'KeyF', k: 'KeyG', x: 'KeyT', dd: 'KeyR', s1: 'KeyH', s2: 'KeyY', th: 'KeyV' },
  { l: 'ArrowLeft', r: 'ArrowRight', up: 'ArrowUp', dn: 'ArrowDown', p: 'KeyK', k: 'KeyL', x: 'KeyP', dd: 'KeyI', s1: 'KeyO', s2: 'KeyU', th: 'KeyN' }
];

export const ctl = makeControls({
  id: 'pelea',
  title: 'CONTROLES — ARENA 1 vs 1',
  slots: 1,
  reserved: ['Escape', 'Enter'],
  actions: [0, 1].flatMap(i => ACT.map(([a, l]) => ({ id: 'p' + i + '.' + a, label: l, group: 'JUGADOR ' + (i + 1) }))),
  defaults: Object.fromEntries([0, 1].flatMap(i => ACT.map(([a]) => ['p' + i + '.' + a, [DEF[i][a]]]))),
  onOpen() { for (const k in HK) HK[k] = 0; clrE(); },
  onClose() { for (const k in HK) HK[k] = 0; clrE(); syncKM(); },
  onChange: () => syncKM()
});

function syncKM() {
  [0, 1].forEach(i => ACT.forEach(([a]) => { KM[i][a] = ctl.bindings['p' + i + '.' + a][0] || 'None'; }));
  const L = (i, a) => '<b>' + ctl.label('p' + i + '.' + a) + '</b>', h = document.getElementById('help');
  if (h) h.innerHTML = '<b>JUGADOR 1:</b> ' + L(0, 'l') + '/' + L(0, 'r') + ' mover (doble toque = dash) · ' + L(0, 'up') + ' saltar · ' + L(0, 'dn') + ' bloquear · ' + L(0, 'p') + ' puño · ' + L(0, 'k') + ' patada · ' + L(0, 'x') + ' súper (100) · ' + L(0, 'dd') + ' dash · ' + L(0, 's1') + '/' + L(0, 's2') + ' especiales · ' + L(0, 'th') + ' agarre<br>' +
    '<b>JUGADOR 2:</b> ' + L(1, 'l') + '/' + L(1, 'r') + ' mover · ' + L(1, 'up') + ' saltar · ' + L(1, 'dn') + ' bloquear · ' + L(1, 'p') + ' puño · ' + L(1, 'k') + ' patada · ' + L(1, 'x') + ' súper · ' + L(1, 'dd') + ' dash · ' + L(1, 's1') + '/' + L(1, 's2') + ' especiales · ' + L(1, 'th') + ' agarre<br>' +
    '<b>ESPADACHÍN:</b> golpes cuerpo a cuerpo (puño×3 encadena, patada lanza al aire) · súper = tajo de área<br>&nbsp; ↓↘→+puño <b>ONDA DE KI</b> · →↓↘+puño <b>CORTE ASCENDENTE</b> (anti-salto) · puño+patada <b>LANZAMIENTO</b><br><b>ABANICO:</b> golpes con abanicos de alcance medio (puño×3 encadena, patada = corte carmesí que lanza al aire) · súper = tormenta de abanicos alrededor<br>&nbsp; ↓↘→+puño <b>ABANICO VOLADOR</b> · →↓↘+puño <b>DANZA ASCENDENTE</b> (anti-salto) · puño+patada <b>GIRO DE SEDA</b><br><b>ARQUERA:</b> puño y patada disparan flechas (puño×3 = ráfaga de 3, patada = flecha pesada) · súper = lluvia de flechas que cruza toda la pantalla · 3 disparos y 6 s de recarga<br>&nbsp; ↓↘→+puño <b>FLECHA PERFORANTE</b> · →↓↘+puño <b>SALTO DE LUNA</b> (anti-salto, gastan 1 disparo) · puño+patada <b>A QUEMARROPA</b><br><b>GUARDIA:</b> la barra azul bajo la vida baja al bloquear; si se vacía, GUARD BREAK. El agarre rompe el bloqueo<br>' +
    '<b>ONLINE:</b> juegas con el personaje de la columna JUGADOR 1 y sirven ambos esquemas de teclas<br>Mejor de 3 rondas · ENTER revancha · ESC menú';
}
syncKM();

// Event listeners para input
addEventListener('keydown', e => {
  if (scene === 'lobby' && net && net.lob) {
    if (e.code === 'Escape') netLeave('');
    else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); lbReady(); }
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') lbPick(-1);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') lbPick(1);
    return;
  }
  if (ctl.isOpen()) return;
  if (!HK[e.code]) EK[e.code] = 1;
  HK[e.code] = 1;
  if (scene === 'fight' && (e.code.startsWith('Arrow') || e.code === 'Space')) e.preventDefault();
  if (scene === 'fight') {
    if (e.code === 'Escape') { net ? netLeave('') : showMenu(); }
    if (e.code === 'Enter' && w.ph === 'mend') { if (!net) startMatch(); else netAgain(); }
  }
});
addEventListener('keyup', e => { if (!ctl.isOpen()) HK[e.code] = 0; });
addEventListener('blur', () => { for (const k in HK) HK[k] = 0; });

// ---- Funciones de estado ----
export function rst(p, i) {
  Object.assign(p, {
    x: i ? W / 2 + 110 : W / 2 - 110, y: 0, vx: 0, vy: 0, face: i ? -1 : 1,
    hp: 100, lag: 100, m: 0, am: 0, amCd: 0, gd: 100, gdT: 0,
    hist: [], spn: '', spT: 0, spc: '#fff', st: 'idle', t: 0, at: 0,
    anim: 'idle', fi: 0, atk: null, aired: 0, bounced: 0,
    sx: 1, sy: 1, rot: 0, hf: 0, inv: 0, tcd: 0, wfx: 0, scd: [0, 0],
    sqT: 0, cmb: 0, cmbT: 0, js: 0, stun: .3, gt: 0, wt: 0, hurtType: null,
    dq: 0, dqT: 0, bf: {}, pv: {}, tp: {},
    // Procedural animation fields (client-side only, not synced)
    landT: 0,       // landing squash timer
    lastY: 0,       // previous frame Y for landing detection
    breathT: 0,     // breathing phase accumulator
  });
}

export function startMatch() {
  try { audio.ensure(); MUSIC.stop(); MUSIC.play('battle'); } catch (e) {}
  setPl([mk(sel[0], 0), mk(sel[1], 1)]);
  if (cpu) pl[1].ai = initAi(cpuDifficulty);
  setRn(1); setScene('fight'); $('menu').classList.add('hidden'); startRound();
  if (TOUCH && !document.fullscreenElement) {
    const d = document, e = d.documentElement;
    const f = e.requestFullscreen || e.webkitRequestFullscreen;
    if (f) try { const r = f.call(e, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } catch (x) {}
    try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (x) {}
  }
}

export function startRound() {
  if (stageAuto && stageRoundBump() > 0) setStage(stageIdx + 1);
  pl.forEach((p, i) => rst(p, i));
  PR.length = SP.length = FX.length = GH.length = 0;
  setTs(1); setTsT(0); setHs(0); setFlash(0);
  setW({ ph: 'intro', t: 0, tm: 60, win: -1, msg: '', sup: null, q: null });
}

export function showMenu() {
  setScene('menu'); $('menu').classList.remove('hidden'); $('lobby').classList.add('hidden');
  try { MUSIC.play('menu'); } catch (e) {}
}

export function stat(s) { const el = $('stat'); if (el) el.textContent = s || ''; $('cancel').classList.toggle('hidden', !net); }

// ---- Fábrica de jugadores ----
export function mk(cls, i) {
  const p = { cls, i, wins: 0, ai: null, bf: {}, pv: {}, tp: {} };
  rst(p, i);
  return p;
}

// ---- Fin de ronda ----
export function endRound(win) {
  try { if (win !== 2) SFX.hitHeavy(); } catch (e) {}
  w.ph = 'rend'; w.t = 0; w.win = win;
  if (win === 2) { pl[0].wins++; pl[1].wins++; } else pl[win].wins++;
  w.msg = pl.some(p => p.hp <= 0) ? 'K.O.' : win === 2 ? 'EMPATE' : 'TIEMPO';
  const over = Math.max(pl[0].wins, pl[1].wins) >= 2 && pl[0].wins !== pl[1].wins;
  w.q = null;
  if (win !== 2) {
    const V = CL[pl[win].cls].V, L = over ? V.qm : V.q;
    w.q = { i: win, k: (Math.random() * L.length) | 0, m: over ? 1 : 0 };
  }
  pl.forEach((p, i) => {
    if (p.hp > 0 && win !== 2 && i === win && p.st !== 'atk') {
      p.st = 'win'; p.vx = 0; p.t = 0; p.wfx = 0;
      if (p.y <= 0) { p.vy = 230; p.y = .1; }
      fxe('ring', p.x, FLOOR_Y + 2, 110, p.cls);
      spark(p.x, FLOOR_Y - p.y - 40, PAL[p.cls][2], 10);
      beep(440, 880, .25, 'triangle', .06);
    }
  });
}

export const clrE = () => { for (const k in EK) delete EK[k]; };

export function getIn(i, dt) {
  const p = pl[i];
  if (p.ai) return aiIn(p, pl[0], dt);
  if (p.net) return p.net;
  const ks = a => p.loc ? [KM[0][a], KM[1][a]] : [KM[i][a]],
    h = a => ks(a).some(c => HK[c]),
    e = a => ks(a).some(c => EK[c]);
  return { l: h('l'), r: h('r'), dn: h('dn'), up: e('up'), p: e('p'), k: e('k'), x: e('x'), dd: e('dd'), s1: e('s1'), s2: e('s2'), th: e('th') };
}
