/** Arena 1v1 - Entry point (refactorizado: usa submódulos) */
import { CONFIG, getPalette } from '../shared/config.js';
import { audio, SFX, MUSIC } from '../shared/audio.js';
import { screenEffects } from '../shared/fx.js';
import { loadSettings, showToast, startTutorial, shouldShowTutorial, createSettingsPanel } from '../shared/ui.js';
import { makeControls } from '../../controls.js';

// ---- Submódulos del arena ----
import { W, H, FLOOR_Y, GR, cv, g, DPR, Z, OX, OY, SUPF, clamp, rnd, $, TOUCH, setDPR, setZ, setOX, setOY } from './constants.js';
import { CL, PAL, AT, loaded, BASH, AMMAX, AMCD, QCF, DPM, SUPH, SUPL, FD, STAGE_REACT, TECHK, BUFK, winPose, atkFrame, mot, LBK } from './data.js';
import { stageDef, setStageBg, updateStageBg, resetAmbient, setStage, buildStageUI, pushAmbient, triggerStageReaction, updateStage, drawStageOverlay, drawAmbient, drawStageTitle, stageIdx, stageAuto, stageFocus, stageToast, stageRounds, AMB, stageFx } from './stage.js';
import { STAGES } from './stageData.js';
import { beep, noise, addFX, fxe, spark, fxUpd, projFx, SIL, silh, ghostTick, floaters, winFx, FX, SP, GH, IFL, drawFX } from './fx.js';
import { scene, sel, cpu, pl, PR, w, rn, hs, shake, flash, ts, tsT, fl, net, EV, sn, CN, HK, EK, KM, ctl, rst, mk, startMatch, startRound, showMenu, getIn, clrE, stat, setCpu, setSel, setRn, setScene, setW, setShake, setFlash, setHs, setTs, setTsT, setPl, setNet, addFl, nextSn, setCpuDifficulty, getCpuDifficulty, getCpu } from './state.js';
import { cam, camUpd } from './camera.js';
import { draw } from './render.js';
import { step } from './combat.js';
import { goOnline, lbTick, lbRender, lbUpdate, onNet, onMsg, mkOnline, osend, netLeave, netAgain, lbReady, lbPick, snap, applySnap, gstep } from './online.js';

// ---- Resto del código original: táctil, menú, boot ----
// (Mantenido tal cual para no romper nada en esta fase)

const tc = $('tc');
const TB = [
  ['PUÑO', 'p', '#ff4d5e', 74], ['PATADA', 'k', '#ff9f43', 66], ['SÚPER', 'x', '#ffd13b', 68, 1],
  ['SALTO', 'up', '#4cd964', 70, 1], ['ESCUDO', 'dn', '#59d8ff', 62, 1], ['DASH', 'dd', '#d08bff', 58, 1],
  ['ESP 1', 's1', '#c78bff', 56, 1], ['ESP 2', 's2', '#7ee0ff', 56, 1], ['AGARRE', 'th', '#ffb0b0', 60, 1]
];
TB.forEach(([t, code, col, sz, dk]) => {
  const b = document.createElement('div'); b.className = 'b'; b.textContent = t; b.dataset.sz = sz; b.dataset.id = code;
  b.style.cssText += `width:${sz}px;height:${sz}px;background:${col}cc;` + (dk ? 'color:#10222a;text-shadow:none;' : '');
  const dn = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (x) {} b.classList.add('on'); press(code, 1); if (navigator.vibrate) navigator.vibrate(8); };
  const up = e => { e.preventDefault(); b.classList.remove('on'); press(code, 0); };
  b.addEventListener('pointerdown', dn); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  tc.appendChild(b);
});

const joy = document.createElement('div'); joy.id = 'joy'; joy.dataset.id = 'joy'; joy.dataset.sz = 132;
const knob = document.createElement('i'); joy.appendChild(knob); tc.appendChild(joy);
let jid = null;

function joyMove(e) { const r = joy.getBoundingClientRect(), R = r.width / 2 - 8; let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2); const L = Math.hypot(dx, dy); if (L > R) { dx *= R / L; dy *= R / L; } knob.style.transform = `translate(${dx}px,${dy}px)`; press('r', dx > R * .3); press('l', dx < -R * .3); }
function joyEnd() { jid = null; knob.style.transform = ''; press('l', 0); press('r', 0); }
joy.addEventListener('pointerdown', e => { e.preventDefault(); jid = e.pointerId; try { joy.setPointerCapture(jid); } catch (x) {} joyMove(e); });
joy.addEventListener('pointermove', e => { if (e.pointerId === jid) { e.preventDefault(); joyMove(e); } });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => joy.addEventListener(n, e => { if (e.pointerId === jid) joyEnd(); }));
tc.addEventListener('contextmenu', e => e.preventDefault());

const TKEY = 'rdv-touch-pelea'; let TS = { a: .82, L: {}, P: {} }, tmode = 'L', tedit = 0, tsel = null, tdrag = null;
try { const q = JSON.parse(localStorage.getItem(TKEY) || 'null'); if (q && typeof q === 'object') TS = Object.assign(TS, q); } catch (e) {}
const tsave = () => { try { localStorage.setItem(TKEY, JSON.stringify(TS)); } catch (e) {} };

function layoutTC(portrait) { const vw = innerWidth, vh = innerHeight, m = 12; tmode = portrait ? 'P' : 'L'; const jx = m + 72, jy = vh - m - 72, ax = vw - m - 44, ay = vh - m - 44; const D = { joy: [jx, jy], dn: [jx + 10, jy - 132], dd: [jx + 96, jy - 112], p: [ax, ay], k: [ax - 82, ay + 8], x: [ax - 72, ay - 84], up: [ax - 4, ay - 172], s1: [ax - 158, ay - 30], s2: [ax - 150, ay - 100], th: [ax - 84, ay - 168] }; tc.style.setProperty('--op', TS.a); [...tc.children].forEach(el => { const id = el.dataset.id; if (!id || !D[id]) return; let [x, y] = D[id], sc = 1; const sv = TS[tmode][id]; if (sv) { x = sv[0] * vw; y = sv[1] * vh; sc = sv[2] || 1; } const sz = (+el.dataset.sz) * sc; el.style.width = el.style.height = sz + 'px'; el.style.left = (x - sz / 2) + 'px'; el.style.top = (y - sz / 2) + 'px'; if (id === 'joy') { knob.style.width = knob.style.height = 56 * sc + 'px'; knob.style.margin = (-28 * sc) + 'px 0 0 ' + (-28 * sc) + 'px'; } else el.style.fontSize = Math.max(6, 8 * Math.sqrt(sc)) + 'px'; }); document.body.classList.toggle('portrait', portrait); }

function selT(el) { tsel = el; [...tc.children].forEach(c => c.classList.toggle('sel', c === el)); const sv = el && TS[tmode][el.dataset.id]; $('tn').textContent = el ? (el.dataset.id === 'joy' ? 'JOYSTICK' : el.textContent) : 'TODOS'; $('tsz').value = Math.round(((sv && sv[2]) || 1) * 100); }
function tset(el, x, y, sc) { const vw = innerWidth, vh = innerHeight, id = el.dataset.id, old = TS[tmode][id]; TS[tmode][id] = [x / vw, y / vh, sc != null ? sc : (old && old[2]) || 1]; layoutTC(tmode === 'P'); tsave(); }
tc.addEventListener('pointerdown', e => { if (!tedit) return; const el = e.target.closest('.b,#joy'); if (!el) return; e.stopPropagation(); e.preventDefault(); selT(el); const r = el.getBoundingClientRect(); tdrag = { el, ox: e.clientX - (r.left + r.width / 2), oy: e.clientY - (r.top + r.height / 2), pid: e.pointerId }; }, true);
addEventListener('pointermove', e => { if (!tdrag || e.pointerId !== tdrag.pid) return; e.preventDefault(); tset(tdrag.el, clamp(e.clientX - tdrag.ox, 20, innerWidth - 20), clamp(e.clientY - tdrag.oy, 20, innerHeight - 20)); }, { passive: false });
['pointerup', 'pointercancel'].forEach(n => addEventListener(n, e => { if (tdrag && e.pointerId === tdrag.pid) tdrag = null; }));
$('tsz').oninput = e => { const v = e.target.value / 100, list = tsel ? [tsel] : [...tc.children].filter(c => c.dataset.id); list.forEach(el => { const r = el.getBoundingClientRect(); const sv = TS[tmode][el.dataset.id]; tset(el, sv ? sv[0] * innerWidth : r.left + r.width / 2, sv ? sv[1] * innerHeight : r.top + r.height / 2, v); }); };
$('top').oninput = e => { TS.a = e.target.value / 100; layoutTC(tmode === 'P'); tsave(); };
$('trs').onclick = () => { TS.L = {}; TS.P = {}; TS.a = .82; $('top').value = 82; layoutTC(tmode === 'P'); tsave(); selT(null); };
function openTE() { tedit = 1; document.body.classList.add('tedit'); $('menu').classList.add('hidden'); $('te').classList.remove('hidden'); $('top').value = Math.round(TS.a * 100); for (const k in HK) HK[k] = 0; syncUI(); layoutTC(tmode === 'P'); selT(null); }
function closeTE() { tedit = 0; tdrag = null; document.body.classList.remove('tedit'); $('te').classList.add('hidden'); if (scene !== 'fight') $('menu').classList.remove('hidden'); syncUI(); }
$('tok').onclick = closeTE;

function fsToggle() { const d = document, e = d.documentElement; if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); } else { const f = e.requestFullscreen || e.webkitRequestFullscreen; if (f) try { const r = f.call(e, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } catch (x) {} try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}); } catch (x) {} } }
$('fsb').onclick = fsToggle; $('kbb').onclick = e => { e.target.blur(); TOUCH ? openTE() : ctl.open(); };
cv.addEventListener('pointerdown', () => { if (scene === 'fight' && w.ph === 'mend') { if (!net) startMatch(); else netAgain(); } });
$('exb').onclick = () => { if (scene === 'fight') { net ? netLeave('') : showMenu(); } };

function syncUI() { const f = scene === 'fight'; document.body.classList.toggle('nofight', !f); document.body.classList.toggle('touch', TOUCH); tc.classList.toggle('hidden', !((f && TOUCH) || tedit)); }
setInterval(syncUI, 150); syncUI();

addEventListener('resize', rs); addEventListener('orientationchange', () => setTimeout(rs, 200)); rs();

// ---- Menú ----
const cols = $('cols'), portraits = [];
[0, 1].forEach(pi => { const col = document.createElement('div'); col.className = 'col'; col.innerHTML = '<h3></h3><div class="row"></div>'; Object.keys(CL).forEach(k => { const d = document.createElement('div'); d.className = 'card'; d.innerHTML = '<canvas width="96" height="120"></canvas><p>' + CL[k].n + '</p><p class="sm">' + CL[k].w + '</p>'; d.onclick = () => { sel[pi] = k; ref(); }; col.lastChild.appendChild(d); portraits.push({ d, k, pi, c: d.firstChild }); }); cols.appendChild(col); });
function ref() { portraits.forEach(q => q.d.classList.toggle('sel', sel[q.pi] === q.k)); cols.children[0].firstChild.textContent = 'JUGADOR 1'; cols.children[1].firstChild.textContent = cpu ? 'CPU' : 'JUGADOR 2'; $('mode').textContent = cpu ? 'MODO: 1 JUGADOR vs CPU' : 'MODO: 2 JUGADORES'; }
const code = () => $('code').value.trim().toUpperCase();
$('qk').onclick = () => goOnline({ t: 'f_quick' }); $('mkroom').onclick = () => goOnline({ t: 'f_create' });
$('join').onclick = () => code().length === 4 ? goOnline({ t: 'f_join', code: code() }) : stat('Escribe el código de 4 letras');
$('cancel').onclick = () => netLeave('');
$('mode').onclick = () => { setCpu(!cpu); ref(); }; $('go').onclick = () => { beep(300, 600, .1, 'square', .05); try { startMatch(); } catch (e) { console.error('startMatch error:', e); stat('ERROR: ' + e.message); } }; ref(); setupDifficulty();
buildStageUI(); setStage(0);
loaded.then(() => { portraits.forEach(q => { const A = AT[q.k], f = A.meta.idle[0], pc = CL[q.k].pc, s = Math.max(1, Math.floor(Math.min(90 / pc[2], 116 / pc[3]))), x = q.c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(A.img, f.x + pc[0], f.y + pc[1], pc[2], pc[3], (96 - pc[2] * s) / 2, 118 - pc[3] * s, pc[2] * s, pc[3] * s); }); $('go').disabled = false; $('go').textContent = '¡PELEAR!'; ['qk', 'mkroom', 'join'].forEach(k => $(k).disabled = false); const sala = new URLSearchParams(location.search).get('sala'); if (sala) { $('code').value = sala.toUpperCase().slice(0, 4); $('join').click(); } }).catch(() => { $('go').textContent = 'ERROR: abre con node server.js'; });

// ---- Ajustes / tutorial / calidad de vida ----
function addSettingsButton() { const ub = document.getElementById('ub'); if (!ub || document.getElementById('settingsBtn')) return; const b = document.createElement('button'); b.id = 'settingsBtn'; b.title = 'Ajustes'; b.textContent = '⚙'; b.onclick = () => { try { audio.ensure(); } catch (e) {}; try { createSettingsPanel(); } catch (e) { console.error(e); } }; ub.appendChild(b); }
function addMenuSettingsButton() { const b = document.getElementById('settings-menu'); if (b) b.onclick = () => { try { audio.ensure(); } catch (e) {}; try { createSettingsPanel(); } catch (e) { console.error(e); } }; }
function showArenaHint() { try { if (shouldShowTutorial('arena')) { startTutorial('arena'); } } catch (e) {} }
['go', 'mode', 'kbm', 'qk', 'mkroom', 'join', 'lb-ready'].forEach(id => { const el = $(id); if (!el) return; el.addEventListener('click', () => { try { audio.ensure(); } catch (e) {} }, { capture: true }); });

// boot
loadSettings(); addSettingsButton(); addMenuSettingsButton(); try { MUSIC.play('menu'); } catch (e) {} showArenaHint();

// Exponer estado para debugging/testing
window.__arenaState = { get scene() { return scene; }, get cpu() { return cpu; }, get cpuDifficulty() { return cpuDifficulty; }, get sel() { return sel; }, get w() { return w; }, get pl() { return pl; } };

let last = 0;

// ---- Game loop ----
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; addFl(dt);
  if (scene === 'fight') {
    updateStage(dt);
    if (ctl.isOpen() && !net) { camUpd(dt); draw(); clrE(); }
    else if (net?.guest) { gstep(dt); camUpd(dt); clrE(); }
    else if (tedit && !net) { camUpd(dt); draw(); clrE(); }
    else {
      if (hs > 0) { setHs(hs - dt); if (w.sup) { w.sup.t += dt; fxUpd(dt); if (w.sup.t >= SUPF || hs <= 0) w.sup = null; } }
      else { if (w.sup) w.sup = null; if (tsT > 0) { setTsT(tsT - dt); if (tsT <= 0) setTs(1); } step(dt * ts); clrE(); if (net?.rin) { net.rin.up = net.rin.p = net.rin.k = net.rin.x = net.rin.dd = net.rin.s1 = net.rin.s2 = net.rin.th = 0; } }
      camUpd(dt);
      if (net?.host && (nextSn() & 1)) osend({ s: snap() });
      draw();
    }
  } else { clrE(); if (scene === 'lobby') lbTick(now); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

$('kbm').onclick = () => TOUCH ? openTE() : ctl.open(); if (TOUCH) $('kbm').textContent = '🎮 BOTONES';

// ---- Resize handler ----
function rs() {
  // DPR forzado a 1 para máximo rendimiento en móviles (evita renderizado costoso)
  const newDPR = 1;
  const vw = innerWidth, vh = innerHeight;
  cv.width = Math.ceil(vw * newDPR); cv.height = Math.ceil(vh * newDPR);
  const portrait = TOUCH && vh > vw * 1.1, ctl = portrait ? Math.min(230, vh * .38) : 0, top = portrait ? 34 : 0;
  const newZ = Math.min(vw / W, (vh - ctl - top) / H);
  const newOX = (vw - W * newZ) / 2;
  const newOY = top + Math.max(0, (vh - ctl - top - H * newZ) * (portrait ? .35 : .5));
  setDPR(newDPR); setZ(newZ); setOX(newOX); setOY(newOY);
  g.imageSmoothingEnabled = false; layoutTC(portrait);
}

// Helper para input táctil
function press(a, on) { const code = KM[0][a]; if (on) { if (!HK[code]) EK[code] = 1; HK[code] = 1; } else HK[code] = 0; }

// ---- Selector de dificultad CPU ----
function setupDifficulty() {
  const difEl = $('difficulty');
  const vals = { 'dif-easy': 'easy', 'dif-normal': 'normal', 'dif-hard': 'hard' };

  function updateDifficultyUI() {
    if (!difEl) return;
    const c = getCpu();
    difEl.classList.toggle('hidden', !c);
    if (!c) return;
    const current = getCpuDifficulty();
    Object.keys(vals).forEach(id => {
      const b = $(id);
      if (b) b.classList.toggle('dif-sel', vals[id] === current);
    });
    console.log('[DIFF] UI updated, current=', current);
  }

  // Listener global: robusto contra minificación y cambios de visibilidad
  document.addEventListener('click', e => {
    const btn = e.target.closest('button[id^="dif-"]');
    if (!btn || !vals[btn.id]) return;
    console.log('[DIFF] Click on', btn.id, '->', vals[btn.id]);
    setCpuDifficulty(vals[btn.id]);
    updateDifficultyUI();
  });

  // Actualiza visibilidad al cambiar modo
  const modeBtn = $('mode');
  if (modeBtn) {
    const orig = modeBtn.onclick;
    modeBtn.onclick = () => { if (orig) orig(); updateDifficultyUI(); };
  }

  updateDifficultyUI();
}