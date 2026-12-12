/** Acciones de combate: iniciar ataques, especiales, súper, dash, agarre */
import { CL, PAL, BASH, AMMAX, AMCD, QCF, DPM, mot, SUPH, SUPL, TECHK } from '../data.js';
import { triggerStageReaction } from '../stage.js';
import { fxe, noise, beep, spark } from '../fx.js';
import { PR, w, setHs, setFlash, setShake, setTs } from '../state.js';
import { FLOOR_Y, SUPF } from '../constants.js';

// ---- Iniciar ataque normal ----
export function startAtk(p, m, type, ci) {
  if (m.ar && p.amCd > 0) m = BASH[type] || BASH.P;
  p.st = 'atk'; p.t = 0;
  if (p.y <= 0) p.vx *= .25; else p.vx *= .5;
  p.bf.p = p.bf.k = p.bf.x = 0;
  p.atk = { m, type, ci: ci || 0, t: 0, tot: m.su + m.ac + m.rc, hit: 0, lg: 0, n: 0 };
  noise(.1, .05 + (ci || 0) * .02, 1800 + (ci || 0) * 500);
  beep(type === 'K' ? 220 : 320 + (ci || 0) * 40, 110, .09, 'triangle', .04);
}

// ---- Iniciar súper ----
export function startSuper(p, o) {
  const c = CL[p.cls];
  p.m = 0; p.bf.x = 0; p.st = 'atk'; p.t = 0; p.vx = 0;
  p.atk = { m: c.U, type: 'U', ci: 0, t: 0, tot: c.U.su + c.U.ac + c.U.rc, hit: 0, n: 0 };
  w.sup = { i: p.i, t: 0 }; setHs(SUPF); setFlash(.9); setShake(6); setTs(1);
  triggerStageReaction({ type: 'ultimate', x: p.x, y: FLOOR_Y - p.y - 46, color: PAL[p.cls][2], intensity: 2.6 });
  fxe('ring', p.x, FLOOR_Y + 2, 150, p.cls);
  beep(90, 700, .6, 'sawtooth', .09); noise(.5, .09, 3000);
}

// ---- Disparar proyectil ----
export function shoot(p, m, k) {
  if (p.cls === 'archer' && ++p.am >= AMMAX) p.amCd = AMCD;
  const n = m.n || 1, y0 = FLOOR_Y - p.y - (p.y > 0 ? 34 : 46);
  for (let i = 0; i < n; i++) {
    const sp = (i - (n - 1) / 2) * 70;
    // Limitar PR
    if (PR.length >= 50) PR.shift();
    PR.push({
      x: p.x + p.face * 34, y: y0, vx: p.face * m.sp, vy: (m.vy || 0) + sp,
      o: p, m: { d: m.d / n, st: m.st, pb: m.pb, lau: m.lau, spike: m.spike }, t: k.type, k, w: m.w, h: m.h, tl: m.tl, cls: p.cls, orb: m.orb, spc: m.spc
    });
  }
  fxe('hit', p.x + p.face * 38, y0, 1, 0, p.face);
  triggerStageReaction({ type: 'projectile', x: p.x + p.face * 38, y: y0, color: PAL[p.cls][1], intensity: 1 });
  noise(.1, .05, 2600); beep(520, 950, .08, 'sawtooth', .035);
  if (p.y <= 0) p.vx = -p.face * 35;
}

// ---- Dash ----
export function startDash(p) {
  const dir = p.dq, fw = dir === p.face;
  p.dq = 0; p.dqT = 0; p.t = 0; p.bf.dd = 0; p.dd = dir;
  if (fw) { p.st = 'dash'; p.vx = dir * CL[p.cls].spd * 2.7; beep(300, 520, .1, 'triangle', .04); }
  else { p.st = 'bdash'; p.vx = dir * CL[p.cls].spd * 2.3; p.vy = 160; p.y = .1; p.inv = .16; beep(400, 160, .12, 'triangle', .04); }
  noise(.12, .05, 1500); fxe('dust', p.x - dir * 8, FLOOR_Y, 1.3, 0, -dir);
}

// ---- Tech / Ukemi ----
export function techFx(p, air) {
  fxe('ring', p.x, FLOOR_Y - p.y - (air ? 24 : 0) + 2, air ? 80 : 60, p.cls);
  spark(p.x, FLOOR_Y - p.y - 30, '#ffffff', 8); spark(p.x, FLOOR_Y - p.y - 30, PAL[p.cls][2], 6);
  beep(500, 1100, .12, 'triangle', .06); if (!air) fxe('dust', p.x, FLOOR_Y, 1.2);
}

export function techAir(p, I) {
  const dir = (I.r ? 1 : 0) - (I.l ? 1 : 0);
  p.st = 'rcv'; p.t = 0; p.tcd = 1.1; p.atk = null; p.inv = .5; p.js = 0;
  p.vx = (dir || -p.face) * 200; p.vy = Math.max(p.vy, 150);
  p.dq = 0; p.dqT = 0; TECHK.forEach(a => p.bf[a] = 0); techFx(p, 1);
}

export function techGround(p, I) {
  const dir = (I.r ? 1 : 0) - (I.l ? 1 : 0);
  p.st = 'getup'; p.t = 0; p.inv = .5; p.tcd = .8; p.vx = (dir || -p.face) * 150; p.bounced = 0;
  p.dq = 0; p.dqT = 0; TECHK.forEach(a => p.bf[a] = 0); techFx(p, 0);
}

// ---- Especial (QCF/DP) ----
export function startSpecial(p, m, type) {
  p.st = 'atk'; p.t = 0; if (p.y <= 0) p.vx *= .2; p.bf.p = p.bf.k = p.bf.x = p.bf.s1 = p.bf.s2 = p.bf.th = 0; p.hist.length = 0;
  p.atk = { m, type, ci: 0, t: 0, tot: m.su + m.ac + m.rc, hit: 0, lg: 0, n: 0 };
  if (m.inv) p.inv = Math.max(p.inv, m.inv);
  p.spn = m.nm; p.spT = 1; p.spc = CL[p.cls].col;
  noise(.14, .07, 2200); beep(260, 900, .14, 'sawtooth', .05); fxe('ring', p.x, FLOOR_Y + 2, 90, p.cls);
}

export function trySpecial(p) {
  const c = CL[p.cls]; if (!c.S) return 0; let n = -1;
  if (p.bf.s1 > 0 || (p.bf.p > 0 && mot(p, QCF, .45, .4))) n = 0;
  else if (p.bf.s2 > 0 || (p.bf.p > 0 && mot(p, DPM, .5, .4))) n = 1;
  if (n < 0) return 0;
  const m = c.S[n];
  if (p.scd[n] > 0) {
    if (p.bf.s1 > 0 || p.bf.s2 > 0) { p.bf.s1 = p.bf.s2 = 0; p.spn = 'RECARGANDO ' + p.scd[n].toFixed(1) + 's'; p.spT = .7; p.spc = '#9aa4c8'; beep(180, 120, .08, 'square', .04); }
    return 0;
  }
  if (m.ar && p.cls === 'archer' && p.amCd > 0) return 0;
  if (m.spc && PR.some(q => q.o === p && q.spc)) return 0;
  startSpecial(p, m, 'S'); p.scd[n] = m.cd || 6; return 1;
}

// ---- Agarre ----
export function tryThrow(p, o) {
  const c = CL[p.cls]; if (!c.T) return 0;
  if (!(p.bf.th > 0 || (p.bf.p > 0 && p.bf.k > 0))) return 0;
  if (Math.abs(o.x - p.x) > c.T.r + 4 || o.y > 0 || ['ko', 'down', 'getup', 'launch', 'hurt'].includes(o.st)) return 0;
  startSpecial(p, c.T, 'T'); return 1;
}