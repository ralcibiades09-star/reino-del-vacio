/** Sistema de daño: hitboxes, guard break, knockback, combo scaling */
import { W, FLOOR_Y, clamp, rnd } from '../constants.js';
import { PAL, HITP, SUPH, SUPL, CMB_MAX } from '../data.js';
import { triggerStageReaction } from '../stage.js';
import { fxe, spark, noise, beep, addImpactFlash, emitCharParticles } from '../fx.js';
import { w, hs, shake, flash, setHs, setShake, setFlash, setTs, setTsT } from '../state.js';

// ---- Hitbox check ----
export function inR(p, o, r, both) {
  const d = o.x - p.x;
  return (both || d * p.face > -8) && Math.abs(d) <= r && Math.abs(o.y - p.y) < (both ? 90 : 60);
}

// ---- Guard Break ----
export function gbreak(o, dir, own) {
  o.gd = 40; o.gdT = 1.3; o.st = 'block_break';
  o.t = 0; o.stun = 1.15; o.atk = null; o.vx = dir * 170;
  o.hurtType = 'heavy';
  if (o.y > 0) { o.vy = 120; o.bounced = 0; o.st = 'launch'; }
  o.spn = 'GUARD BREAK'; o.spT = 1.3; o.spc = '#ff6a6a';
  const hy = FLOOR_Y - o.y - 46;
  fxe('hit', o.x, hy, 3, 0, -dir); fxe('ring', o.x, FLOOR_Y + 2, 120, own.cls);
  // Guard break: efecto parry intenso + daño
  fxe('parrySpark', o.x - dir * 16, hy, 2, 0, -dir);
  spark(o.x, hy, '#7fc8ff', 14); spark(o.x, hy, '#ffffff', 8);
  setHs(Math.max(hs, .16)); setShake(Math.max(shake, 8)); setFlash(Math.max(flash, .35));
  beep(700, 60, .3, 'sawtooth', .1); noise(.3, .12, 3500);
  own.cmb++; own.cmbT = 1;
}

// ---- Daño principal ----
export function hurt(o, ax, own, m, type) {
  if (['ko', 'down', 'getup'].includes(o.st) || w.ph !== 'fight' || o.inv > 0) return 0;

  const front = (ax - o.x) * o.face > 0,
    blk = ((o.st === 'block' && o.y <= 0) || (o.st === 'ablock' && o.y > 0)) && front && type !== 'T',
    sup = type === 'U';

  let d = m.d;
  if (blk) d *= sup ? .2 : .12;
  else if (!sup) d *= Math.max(.4, 1 - own.cmb * .1);

  o.hp = Math.max(0, o.hp - d);
  if (!blk && !sup) own.m = Math.min(100, own.m + d * 2.5);

  const dir = Math.sign(o.x - ax) || own.face,
    hy = FLOOR_Y - o.y - 46 + rnd(-8, 8), hx = o.x - dir * 12,
    big = m.lau || m.big ? 1 : 0;

  if (blk) {
    o.gd -= m.d * (m.lau ? 2.4 : sup ? 2 : 1.7); o.gdT = 1.1;
    if (o.gd <= 0) { gbreak(o, dir, own); return 1; }
    o.vx = dir * (o.y > 0 ? (sup ? 110 : 55) : (sup ? 160 : 90));
    // Parry: chispas metálicas doradas/blancas en lugar del efecto 'blk' antiguo
    fxe('parrySpark', o.x - dir * 16, hy, 1.5, 0, -dir);
    spark(o.x - dir * 14, hy, '#fff3a0', 6); spark(o.x - dir * 14, hy, '#ffffff', 4);
    beep(620, 800, .05, 'square', .04); noise(.05, .04, 3000); setHs(Math.max(hs, .05)); setShake(Math.max(shake, 2));
    return 2;
  }

  const wasL = o.st === 'launch';
  o.hf = .09; o.atk = null;

  // Límite de combos (CMB_MAX): el golpe #6 fuerza derribo con invulnerabilidad al levantarse
  if (own.cmb === CMB_MAX - 1) {
    own.cmb = 0; own.cmbT = 1;
    o.st = 'down'; o.t = 0; o.vx = dir * (m.pb || 100) * .5; o.vy = 0;
    o.y = 0; o.aired = 0; o.hurtType = 'heavy';
    o.spn = 'LÍMITE'; o.spT = 1; o.spc = '#ffd86b';
    fxe('hit', hx, hy, 2, 0, -dir); spark(hx, hy, '#ffd86b', 8);
    beep(150, 300, .2, 'square', .08); setShake(Math.max(shake, 6));
    if (o.hp <= 0) { o.st = 'ko'; o.t = 0; o.vy = 300; o.vx = dir * (sup ? 330 : 250); o.y = Math.max(o.y, .1); o.bounced = 0; setHs(.32); setShake(13); setFlash(.85); setTs(.3); setTsT(1); fxe('boom', o.x, FLOOR_Y - o.y - 40, 2, own.cls); fxe('ring', o.x, FLOOR_Y + 2, 130, own.cls); beep(110, 30, .7, 'sawtooth', .12); noise(.7, .14, 2500); }
    return 1;
  }
  own.cmb++; own.cmbT = 1;

  const air = o.y > 0 || m.lau || wasL || o.hp <= 0;

  if (air && o.hp > 0) {
    o.st = 'launch'; o.t = 0; o.bounced = 0; o.vx = dir * (m.pb || 130);
    if (m.spike && o.y > 0) o.vy = -320;
    else { o.js = wasL ? o.js + 1 : 1; o.vy = o.js > 4 ? Math.min(o.vy, 60) : (m.lau ? 330 : wasL ? 250 : 210); }
    o.y = Math.max(o.y, .1);
  } else if (o.hp > 0) {
    const isHeavy = m.lau || m.big || m.d >= 9;
    const isMedium = m.d >= 6;
    o.st = 'hurt'; o.t = 0;
    o.hurtType = isHeavy ? 'heavy' : isMedium ? 'medium' : 'light';
    o.stun = isHeavy ? 0.5 : isMedium ? 0.35 : (m.st || 0.26);
    o.vx = dir * (m.pb || 100);
  }

  const sz = sup ? (m.big ? 3 : 1) : big ? 2 : 1;
  const isHeavy = m.lau || m.big || m.d >= 9; // cortes fuertes / lanzadores

  if (sup || m.big) triggerStageReaction({ type: sup ? 'ultimate' : 'impact', x: hx, y: hy, color: PAL[own.cls][2], intensity: sup ? 2.2 : 1.5 });

  // Efecto de daño: destello blanco-carmesí de 2 frames (estilo Blasphemous)
  fxe('damageFlash', hx, hy, sz, 0, -dir);
  // Efecto hit original (chispa en estrella)
  fxe('hit', hx, hy, sz, 0, -dir);
  spark(hx, hy, sup ? PAL[own.cls][2] : '#ffe9a0', sup ? 8 : 6 + sz * 3);
  addImpactFlash(hx, hy, dir, sz, own.cls);

  // Salpicaduras oscuras/carmesí con gravedad en cortes fuertes
  if (isHeavy && !sup) {
    fxe('goreSplash', hx, hy, sz, own.cls, -dir);
  }
  // Partículas temáticas de impacto
  emitCharParticles(own.cls, 'hit', hx, hy, -dir);

  beep(sup ? 120 : 170 - sz * 20, 45, .1, 'square', .07); noise(.08 + sz * .03, .08 + sz * .03, 2200);

  setHs(Math.max(hs, m.big ? .2 : sup ? .035 : big ? .11 : .07)); setShake(Math.max(shake, sup ? (m.big ? 10 : 3) : big ? 6 : 3));

  if ((o.x <= 30 || o.x >= W - 30) && own.y <= 0) own.vx = -dir * (m.pb || 100) * .7;

  if (o.hp <= 0) {
    o.st = 'ko'; o.t = 0; o.vy = 300; o.vx = dir * (sup ? 330 : 250); o.y = Math.max(o.y, .1); o.bounced = 0;
    setHs(.32); setShake(13); setFlash(.85); setTs(.3); setTsT(1);
    fxe('boom', o.x, FLOOR_Y - o.y - 40, 2, own.cls); fxe('ring', o.x, FLOOR_Y + 2, 130, own.cls);
    beep(110, 30, .7, 'sawtooth', .12); noise(.7, .14, 2500);
  }
  return 1;
}