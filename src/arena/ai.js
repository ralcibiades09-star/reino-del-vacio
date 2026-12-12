/** Inteligencia artificial del CPU — 3 niveles de dificultad */
import { CL } from './data.js';
import { rnd, FLOOR_Y } from './constants.js';
import { inR } from './combat/damage.js';
import { w, PR } from './state.js';

// ---------- Configuración por dificultad ----------
const DIFF = {
  easy: {
    reactionDelay: { min: .35, max: .6 },    // reacción más lenta
    blockChance: .15,                         // bloquea poco
    antiAirChance: .05,                       // casi no antiaerea
    throwChance: .1,                          // pocos agarres
    comboChance: .3,                          // combos simples
    dashApproach: .1,                         // avanza menos
    ukemiChance: .1,                          // ukemi rara vez
    specialChance: .08,                       // especiales raros
    ultimateChance: .25,                      // super cuando tiene medidor
    walkBackChance: .2,                       // retrocede más
  },
  normal: {
    reactionDelay: { min: .18, max: .35 },
    blockChance: .35,
    antiAirChance: .25,
    throwChance: .25,
    comboChance: .55,
    dashApproach: .2,
    ukemiChance: .4,
    specialChance: .18,
    ultimateChance: .4,
    walkBackChance: .1,
  },
  hard: {
    reactionDelay: { min: .08, max: .18 },    // reacción muy rápida
    blockChance: .65,                         // bloquea mucho
    antiAirChance: .6,                        // antiaerea consistente
    throwChance: .4,                          // agarres en bloqueo
    comboChance: .8,                          // combos optimizados
    dashApproach: .35,                        // presión constante
    ukemiChance: .85,                         // ukemi casi siempre
    specialChance: .35,                       // especiales frecuentes
    ultimateChance: .6,                       // super agresivo
    walkBackChance: .02,                      // casi no retrocede
  }
};

// ---------- Estado IA ----------
export function initAi(difficulty = 'normal') {
  const d = DIFF[difficulty] || DIFF.normal;
  return {
    diff: difficulty,
    cfg: d,
    t: 0,
    cd: 0,
    atk: null,
    in: { l: 0, r: 0, dn: 0, up: 0, p: 0, k: 0, x: 0, dd: 0, s1: 0, s2: 0, th: 0 },
    lastDist: 0,
    jumpPredicted: false,
    blockStun: 0,
  };
}

// ---------- Helpers ----------
function canAct(p) {
  return ['idle', 'walk', 'block', 'dash'].includes(p.st) && p.y <= 0;
}
function isAirborne(p) { return p.y > 0; }
function dist(p, o) { return Math.abs(o.x - p.x); }
function facing(p, o) { return (o.x - p.x) * p.face > 0; }
function rndIn(min, max) { return min + Math.random() * (max - min); }

// ---------- IA Principal ----------
export function aiIn(p, o, dt) {
  const a = p.ai;
  if (!a) return { l: 0, r: 0, dn: 0, up: 0, p: 0, k: 0, x: 0, dd: 0, s1: 0, s2: 0, th: 0 };

  const cfg = a.cfg;
  const I = a.in;
  a.t -= dt;
  I.up = I.p = I.k = I.x = I.dd = I.s1 = I.s2 = I.th = 0;

  const d = o.x - p.x;
  const ad = Math.abs(d);
  const r = d > 0 ? 'r' : 'l';
  const b = d > 0 ? 'l' : 'r';
  const c = CL[p.cls];

  if (w.ph !== 'fight') return I;

  // Ukemi / tech
  if (p.st === 'launch' || p.st === 'down') {
    if (p.t > .15 && Math.random() < dt * (cfg.ukemiChance * 8)) I.dd = 1;
    return I;
  }

  // Bloqueo en aire (antiaereo reactivo)
  if (p.y > 0 && p.st !== 'atk') {
    const projectileThreat = PR.some(q => q.o !== p && Math.abs(q.x - p.x) < 260);
    const antiAirThreat = o.st === 'atk' && Math.abs(o.x - p.x) < 200;
    if ((antiAirThreat || projectileThreat) && Math.random() < cfg.blockChance * 1.2) {
      I.dn = 1;
    }
    return I;
  }

  // Dentro de un ataque - continuar combos
  if (p.st === 'atk' && p.atk) {
    if (a.atk !== p.atk) { a.atk = p.atk; a.cd = 0; }
    if (p.atk.hit && !a.cd && p.atk.type !== 'U') {
      a.cd = 1; const q = Math.random();
      if (p.m >= 100 && q < cfg.ultimateChance) I.x = 1;
      else if (p.atk.type === 'P' && p.atk.ci < 2 && q < cfg.comboChance) I.p = 1;
      else if (q > (1 - cfg.specialChance)) { I.k = 1; } // especial o patada
    }
    return I;
  }

  // Toma de decisiones cada intervalo
  if (a.t <= 0) {
    a.t = rndIn(cfg.reactionDelay.min, cfg.reactionDelay.max);
    I.l = I.r = I.dn = 0;

    const busy = !['idle', 'walk', 'block', 'dash'].includes(p.st);
    if (!busy) {
      // SUPER
      if (p.m >= 100 && ad < 240 && Math.random() < cfg.ultimateChance) {
        I.x = 1;
      }
      // BLOQUEO REACTIVO vs ataques del rival
      else if (o.st === 'atk' && ad < 115 && Math.random() < cfg.blockChance) {
        if (Math.random() < .3) { I.dd = 1; I[b] = 1; } // dash atrás
        else { I.dn = 1; a.t = .35; }
      }
      // ANTI-AIR: si rival en el aire y cerca, usar especial 2 (anti-air) o patada
      else if (o.y > 0 && ad < 120 && Math.random() < cfg.antiAirChance && c.S && !(p.scd[1] > 0)) {
        if (!(c.S[1].ar && p.amCd > 0)) I.s2 = 1;
      }
      // AGARRE si rival bloquea
      else if (o.st === 'block' && ad < (c.T ? c.T.r : 55) && Math.random() < cfg.throwChance) {
        I.th = 1;
      }
      // ACERCAMIENTO
      else if (ad > (p.amCd > 0 ? 55 : c.P[0].r) + 15) {
        if (ad > 120 && Math.random() < cfg.dashApproach) { I.dd = 1; I[r] = 1; }
        else if (Math.random() < .05) { I.up = 1; I[r] = 1; }
        else if (Math.random() < cfg.walkBackChance) { I[b] = 1; } // retroceder (solo Easy)
        else I[r] = 1;
      }
      // ESPECIAL 1 a distancia media
      else if (ad > 170 && ad < Math.min(520, c.S ? c.S[0].r : 0) && Math.random() < cfg.specialChance && c.S && !(p.scd[0] > 0) && !(c.S[0].ar && p.amCd > 0) && !PR.some(q => q.o === p && q.spc)) {
        I.s1 = 1;
      }
      // ATAQUES BÁSICOS / COMBOS
      else {
        const q = Math.random();
        if (q < cfg.comboChance * .6) I.p = 1;
        else if (q < cfg.comboChance * .6 + .2) I.k = 1;
        else if (q < cfg.comboChance * .6 + .3) { I.dn = 1; a.t = .4; }
        else I[b] = 1;
      }
    }
  }
  return I;
}

// ---------- Export helpers para testing ----------
export function evaluateDistance(p, o) { return Math.abs(o.x - p.x); }
export function shouldBlock(p, o, diff = 'normal') {
  const cfg = DIFF[diff];
  return o.st === 'atk' && Math.abs(o.x - p.x) < 115 && Math.random() < cfg.blockChance;
}
export function shouldAntiAir(p, o, diff = 'normal') {
  const cfg = DIFF[diff];
  return o.y > 0 && Math.abs(o.x - p.x) < 120 && Math.random() < cfg.antiAirChance;
}
export function shouldThrow(p, o, diff = 'normal') {
  const cfg = DIFF[diff];
  return o.st === 'block' && Math.abs(o.x - p.x) < (CL[p.cls].T?.r || 55) && Math.random() < cfg.throwChance;
}