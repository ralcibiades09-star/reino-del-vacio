/** Movimiento y máquinas de estado del jugador */
import { W, FLOOR_Y, GR, clamp } from '../constants.js';
import { CL, BUFK, TECHK, AT, SUPH, SUPL, CMB_MAX, winPose, atkFrame } from '../data.js';
import { winFx, ghostTick, fxe, noise, beep, emitCharParticles } from '../fx.js';
import { triggerStageReaction } from '../stage.js';
import { inR, hurt } from './damage.js';
import { startAtk, startSuper, shoot, startDash, trySpecial, tryThrow, techAir, techGround, techFx } from './actions.js';
import { w, shake, flash, setShake, setFlash } from '../state.js';

// ---- Aterrizaje ----
export function land(p) {
  const vy = p.vy; p.y = 0; p.vy = 0; p.aired = 0;
  // Activar squash de aterrizaje (solo para estados aéreos normales, no ko)
  if ((p.st === 'launch' || p.st === 'jump' || p.st === 'ablock' || p.st === 'atk' || p.st === 'bdash' || p.st === 'rcv') && !p.bounced) {
    p.landT = 0.14;  // 140ms de aterrizaje
  }
  if (p.st === 'launch') {
    if (!p.bounced && vy < -190) { p.bounced = 1; p.vy = -vy * .26; p.y = .1; p.vx *= .6; fxe('dust', p.x, FLOOR_Y, 2); setShake(Math.max(shake, 5)); noise(.2, .1, 700); beep(120, 40, .15, 'square', .07); }
    else if (p.hp > 0 && TECHK.some(a => p.bf[a] > 0)) { p.st = 'getup'; p.t = 0; p.inv = .5; p.vx *= .3; p.bounced = 0; p.tcd = .8; techFx(p, 0); }
    else { p.st = 'down'; p.t = 0; p.vx *= .4; p.bounced = 0; fxe('dust', p.x, FLOOR_Y, 1.4); setShake(Math.max(shake, 3)); }
  } else if (p.st === 'ko') {
    if (!p.bounced) { p.bounced = 1; p.vy = -vy * .3; p.y = .1; fxe('dust', p.x, FLOOR_Y, 2.4); emitCharParticles(p.cls, 'land', p.x, FLOOR_Y, p.face); setShake(8); noise(.3, .12, 600); } else fxe('dust', p.x, FLOOR_Y, 1.4);
  } else if (p.st === 'bdash' || p.st === 'rcv') { p.st = 'idle'; p.vx *= .2; emitCharParticles(p.cls, 'land', p.x, FLOOR_Y, p.face); }
  else { if (p.st === 'jump' || p.st === 'ablock') p.st = 'idle'; if (p.st === 'atk') p.vx = 0; p.sqT = .1; emitCharParticles(p.cls, 'land', p.x, FLOOR_Y, p.face); noise(.07, .03, 900); }
}

// ---- Update principal del jugador ----
export function upd(p, o, I, dt) {
  p.at += dt; p.t += dt; const c = CL[p.cls], M = AT[p.cls].meta, fight = w.ph === 'fight';
  if (p.inv > 0) p.inv -= dt; if (p.hf > 0) p.hf -= dt; if (p.sqT > 0) p.sqT -= dt; if (p.dqT > 0) p.dqT -= dt;

  // Buffer de inputs
  for (const a of BUFK) { if (I[a]) p.bf[a] = .17; else if (p.bf[a] > 0) p.bf[a] -= dt; }

  // Historial de inputs para comandos
  const fw = ((I.r ? 1 : 0) - (I.l ? 1 : 0)) * p.face,
    tk = I.dn ? (fw > 0 ? 'DF' : fw < 0 ? 'DB' : 'D') : (fw > 0 ? 'F' : fw < 0 ? 'B' : 'N'),
    hh = p.hist;
  if (!hh.length || hh[hh.length - 1].k !== tk) { hh.push({ t: p.at, k: tk }); if (hh.length > 10) hh.shift(); }

  // Double-tap para dash
  for (const d of ['l', 'r']) {
    const on = I[d] ? 1 : 0;
    if (on && !p.pv[d]) { if (p.tp[d] > 0) { p.dq = d === 'r' ? 1 : -1; p.dqT = .14; } p.tp[d] = .24; }
    else if (p.tp[d] > 0) p.tp[d] -= dt;
    p.pv[d] = on;
  }
  if (I.dd) { p.dq = I.r ? 1 : I.l ? -1 : -p.face; p.dqT = .14; }

  // Faceo en suelo
  if (p.y <= 0 && ['idle', 'walk', 'block', 'win'].includes(p.st)) p.face = o.x >= p.x ? 1 : -1;

  if (p.tcd > 0) p.tcd -= dt;

  // Tech / Ukemi
  if (fight && p.hp > 0 && TECHK.some(a => p.bf[a] > 0)) {
    if (p.st === 'launch' && p.t > .22 && p.tcd <= 0 && p.y > 10) techAir(p, I);
    else if (p.st === 'down' && p.t > .12) techGround(p, I);
  }

  const can = fight && !['ko', 'down', 'getup', 'hurt', 'launch', 'rcv'].includes(p.st);

  if (can) {
    const gnd = p.y <= 0, dsh = p.st === 'dash' && p.t > .1;

    if (p.st === 'block' && !I.dn) p.st = 'idle';

    // Bloqueo en aire
    if (!gnd) {
      if (p.st === 'ablock' && !I.dn) p.st = 'jump';
      else if (p.st === 'jump' && I.dn && !(p.bf.p > 0 || p.bf.k > 0)) p.st = 'ablock';
    }

    const fr = ['idle', 'walk', 'block', 'jump'].includes(p.st);

    // Cancels durante ataque (solo si conectó)
    if (p.st === 'atk' && p.atk) {
      const k = p.atk;
      // Hard combo limit: al llegar a CMB_MAX, forzar knockdown en el siguiente golpe
      const atMaxCombo = o.cmb >= CMB_MAX;
      if ((k.hit || k.m.ar) && k.type !== 'U' && k.type !== 'A' && k.type !== 'S' && k.type !== 'T' && gnd && k.t >= k.m.su + k.m.ac * .5 && !atMaxCombo) {
        if (p.bf.x > 0 && p.m >= 100 && k.hit) startSuper(p, o);
        else if (k.hit && trySpecial(p)) {}
        else if (k.type === 'P' && p.bf.p > 0 && k.ci < 2) startAtk(p, c.P[k.ci + 1], 'P', k.ci + 1);
        else if (k.type === 'P' && p.bf.k > 0) startAtk(p, c.K, 'K');
      }
    }
    // Acciones desde estado libre o dash
    else if (fr || dsh) {
      if (gnd) {
        if (p.bf.x > 0 && p.m >= 100) startSuper(p, o);
        else if (tryThrow(p, o)) {}
        else if (trySpecial(p)) {}
        else if (p.bf.p > 0) startAtk(p, c.P[0], 'P', 0);
        else if (p.bf.k > 0) startAtk(p, c.K, 'K');
        else if (fr && p.dqT > 0) startDash(p);
        else if (fr && p.bf.up > 0) { p.bf.up = 0; p.vy = 430; p.vx = ((I.r ? 1 : 0) - (I.l ? 1 : 0)) * c.spd * 1.2; p.y = .1; p.st = 'jump'; p.sx = 1.14; p.sy = .8; fxe('dust', p.x, FLOOR_Y, 1); beep(200, 520, .1, 'triangle', .04); }
        else if (fr && I.dn) { p.st = 'block'; p.vx = 0; }
        else if (fr) { 
          const d = (I.r ? 1 : 0) - (I.l ? 1 : 0); 
          p.vx += (d * c.spd - p.vx) * Math.min(1, dt * 18); 
          // Transición walk/run basada en velocidad y doble-tap
          if (d) {
            const isRunning = Math.abs(p.vx) > c.spd * 0.85 || p.dqT > 0;
            p.st = isRunning ? 'run' : 'walk';
          } else {
            p.st = 'idle';
          }
        }
      } else if (fr && (p.bf.p > 0 || p.bf.k > 0) && !p.aired) { p.aired = 1; startAtk(p, c.A, 'A'); }
    }
  }

  // Estados con movimiento propio
  if (p.st === 'dash') { 
    p.vx = p.dd * c.spd * 2.7 * Math.max(.3, 1 - p.t / .32); 
    // Emitir partículas de dash temáticas
    if (p.t < dt * 2) emitCharParticles(p.cls, 'dash', p.x, FLOOR_Y - p.y, p.face);
    if (p.t > .3) p.st = 'idle'; 
  }
  if (p.st === 'bdash') p.vx = p.dd * c.spd * 2.3 * Math.max(.3, 1 - p.t / .3);
  if ((p.st === 'walk' || p.st === 'run') && Math.abs(p.vx) > 50) { 
    p.wt -= dt; 
    if (p.wt <= 0) { 
      p.wt = p.st === 'run' ? .18 : .27; 
      emitCharParticles(p.cls, 'walk', p.x - Math.sign(p.vx) * 8, FLOOR_Y, p.face);
    } 
  }

  // Ataques
  if (p.st === 'atk') { const k = p.atk, m = k.m; k.t += dt;
    if (k.type === 'U') {
      if (k.t >= m.su) {
        const idx = Math.min(5, Math.floor((k.t - m.su) / .075));
        // Safety: limit iterations to prevent infinite loop
        let iter = 0;
        while (k.n <= idx && iter < 10) {
          const first = k.n === 0, last = k.n === 5; k.n++;
          if (first) {
            if (p.cls === 'archer') fxe('beam', p.x + p.face * 30, FLOOR_Y - p.y - 50, 560, p.cls, p.face);
            else fxe('twist', inR(p, o, m.r, true) ? o.x : p.x + p.face * 120, FLOOR_Y, 150, p.cls);
            setShake(Math.max(shake, 8)); beep(70, 500, .5, 'sawtooth', .08);
          }
          if (inR(p, o, m.r, true)) { hurt(o, p.x, p, last ? { ...SUPL, d: m.hd } : { ...SUPH, d: m.hd }, 'U'); if (last) { fxe('boom', o.x, FLOOR_Y - o.y - 40, 3, p.cls); fxe('ring', o.x, FLOOR_Y + 2, 200, p.cls); setFlash(.7); } }
          else if (last) { fxe('boom', p.x + p.face * (p.cls === 'archer' ? 400 : 130), FLOOR_Y - 40, 2, p.cls); }
          iter++;
        }
      }
    } else {
      if (m.up && !k.up && k.t >= m.su) { k.up = 1; p.vy = m.up; p.y = Math.max(p.y, .1); p.vx = p.face * (m.vx || 0); fxe('dust', p.x, FLOOR_Y, 1.2); }
      if (!k.lg && k.t >= m.su && m.ar) { k.lg = 1; shoot(p, m, k); }
      if (!k.lg && k.t >= m.su) { k.lg = 1; if (p.y <= 0 && m.lg) p.vx = p.face * m.lg; if (p.y <= 0) fxe('dust', p.x - p.face * 10, FLOOR_Y, .6); if (m.lash) fxe('lash', p.x + p.face * 18, FLOOR_Y - p.y - 32, m.r, p.cls, p.face); else fxe('slash', p.x + p.face * 10, FLOOR_Y - p.y - 44, Math.round(m.r * .8) + 1000 * ((k.type === 'P' && k.ci < 2) ? k.ci : k.type === 'A' ? 0 : 2), p.cls, p.face); }
      if (!m.ar && !k.hit && k.t >= m.su && k.t < m.su + m.ac && inR(p, o, m.r, false)) { const r = hurt(o, p.x, p, m, k.type); if (r) k.hit = 1; }
    }
    if (k.t >= k.tot) { p.st = p.y > 0 ? 'jump' : 'idle'; p.atk = null; }
  }

  // Recuperación estados
  if (p.st === 'hurt' && p.t > p.stun && p.y <= 0) { p.st = 'idle'; p.hurtType = null; }
  if (p.st === 'down' && p.t > .6) { p.st = 'getup'; p.t = 0; p.inv = .4; }
  if (p.st === 'getup' && p.t > .26) { p.st = 'idle'; }
  // Guard break recovery
  if (p.st === 'block_break' && p.t > 0.5) { p.st = 'hurt'; p.t = 0; p.hurtType = 'heavy'; }

  // Gravedad y suelo
  if (p.y > 0 || p.vy !== 0) { p.vy -= GR * dt; p.y += p.vy * dt; if (p.y <= 0) land(p); }

  // Fricción suelo
  if (p.y <= 0 && ['atk', 'hurt', 'block', 'ko', 'win', 'down', 'getup'].includes(p.st)) p.vx *= Math.max(0, 1 - dt * (p.st === 'hurt' ? 7 : 9));
  if (p.y <= 0 && p.st === 'idle') p.vx *= Math.max(0, 1 - dt * 14);
  if (p.st === 'ablock') p.vx *= Math.max(0, 1 - dt * 4);

  // Clamp posición
  p.x = clamp(p.x + p.vx * dt, 28, W - 28);

  // Cooldowns
  if (fight) { p.scd[0] = Math.max(0, p.scd[0] - dt); p.scd[1] = Math.max(0, p.scd[1] - dt); }
  if (fight && p.amCd > 0) { p.amCd -= dt; if (p.amCd <= 0) { p.amCd = 0; p.am = 0; } }

  // Special name timer
  if (p.spT > 0) p.spT -= dt;

  // Guard meter recovery
  if (p.gdT > 0) p.gdT -= dt; else if (p.st !== 'block' && p.st !== 'ablock' && p.gd < 100) p.gd = Math.min(100, p.gd + 20 * dt);

  // Lag HP
  p.lag = Math.max(p.hp, p.lag - (o.cmbT > 0 ? 0 : 40) * dt);

  // Animación - velocidad según peso del personaje
  const weight = c.weight || 'medium';
  const animSpeed = weight === 'heavy' ? 0.7 : weight === 'light' ? 1.3 : 1.0;
  const n = a => M[a].length;
  if (p.st === 'atk') { const k = p.atk; if (k.type === 'U' && k.t < k.m.su && M.aura) { p.anim = 'aura'; p.fi = 0; } else { p.anim = k.m.a; p.fi = atkFrame(k, n(p.anim)); } }
  else if (p.st === 'walk') { p.anim = 'walk'; p.fi = Math.floor(p.at * 9 * animSpeed); }
  // Animación de dash
  else if (p.st === 'dash') { p.anim = M.dash ? 'dash' : 'run'; p.fi = Math.floor(p.at * 16 * animSpeed) % n('dash'); }
  else if (p.st === 'bdash') { p.anim = 'dodge'; p.fi = clamp(Math.floor(p.t / .3 * n('dodge')), 0, n('dodge') - 1); }
  else if (p.st === 'run') { p.anim = 'run'; p.fi = Math.floor(p.at * 14 * animSpeed) % n('run'); }
  else if (p.st === 'jump') { p.anim = 'jump'; p.fi = clamp(Math.floor((1 - (p.vy + 430) / 860) * n('jump')), 0, n('jump') - 1); }
  // Animación de bloqueo (entrada + hold)
  else if (p.st === 'block' || p.st === 'ablock') {
    const bs = M.block_start;
    if (bs && p.t < bs.length * 0.08) { p.anim = 'block_start'; p.fi = Math.min(p.fi, bs.length - 1); }
    else { p.anim = M.block_hold ? 'block_hold' : (M.crouch ? 'crouch' : 'dodge'); p.fi = Math.floor(p.at * 4) % n(p.anim); }
  }
  else if (p.st === 'block_break') { p.anim = M.block_break ? 'block_break' : 'hurt'; p.fi = Math.min(Math.floor(p.at * 10), n('block_break') - 1); }
  else if (p.st === 'rcv') { p.anim = 'dodge'; p.fi = clamp(Math.floor(p.t / .4 * n('dodge')), 0, n('dodge') - 1); }
  else if (p.st === 'win') { [p.anim, p.fi] = winPose(p, c.V); winFx(p, dt); }
  // Animación de hurt diferenciada por tipo de daño
  else if (p.st === 'hurt') {
    const ht = p.hurtType || 'light';
    const animName = ht === 'heavy' && M.hurt_heavy ? 'hurt_heavy' : ht === 'medium' && M.hurt_medium ? 'hurt_medium' : (M.hurt_light ? 'hurt_light' : (M.hurt ? 'hurt' : 'idle'));
    p.anim = animName; p.fi = 0;
  }
  else if (p.st === 'launch') { p.anim = M.hurt_heavy ? 'hurt_heavy' : (M.hurt ? 'hurt' : 'jump'); p.fi = Math.min(Math.floor(p.t * 8), n(p.anim) - 1); }
  else if (p.st === 'down' || p.st === 'ko') { if (M.down1) { p.anim = p.y > 0 ? 'hurt' : p.t < .3 ? 'down1' : 'down2'; p.fi = 0; } else { p.anim = 'jump'; p.fi = n('jump') - 1; } }
  else if (p.st === 'getup') {
    const isFast = p.tcd > 0.4;
    p.anim = (isFast && M.getup_fast ? 'getup_fast' : isFast === false && M.getup_slow ? 'getup_slow' : (M.crouch ? 'crouch' : 'idle'));
    p.fi = Math.floor(p.at * (isFast ? 8 : 5)) % n(p.anim);
  }
  else { p.anim = 'idle'; p.fi = Math.floor(p.at * 6 * animSpeed); }

  // Squash & stretch - REDUCIDO AL MÍNIMO (0.95-1.05) para que el movimiento venga de frames reales
  let tx = 1, ty = 1;
  if (p.st === 'atk' && p.atk) { 
    const k = p.atk, m = k.m; 
    if (k.type === 'U') { tx = 1; ty = 1; } 
    else if (k.t < m.su) { const u = k.t / m.su; tx = 1 - .03 * u; ty = 1 + .02 * u; } 
    else if (k.t < m.su + m.ac) { tx = 1.05; ty = .97; } 
  }
  else if (p.st === 'hurt' && p.t < .12) { tx = .96; ty = 1.03; }
  else if (p.st === 'jump' && p.vy > 200) { tx = .98; ty = 1.02; }
  else if (p.sqT > 0) { tx = 1.05; ty = .95; }
  else if (p.st === 'block') { tx = 1.02; ty = .98; }
  const k2 = Math.min(1, dt * 30); p.sx += (tx - p.sx) * k2; p.sy += (ty - p.sy) * k2;
  // Clamp final para seguridad
  p.sx = Math.max(0.9, Math.min(1.1, p.sx));
  p.sy = Math.max(0.9, Math.min(1.1, p.sy));

  // Rotación al volar
  let rt = 0;
  if ((p.st === 'launch' || p.st === 'ko') && p.y > 0) rt = -Math.min(1.4, p.t * 7 + .35);
  else if ((p.st === 'down' || p.st === 'ko') && !M.down1) rt = -1.45;
  else if (p.st === 'hurt' && !M.hurt) rt = -.12;
  p.rot = rt;

  ghostTick(p, dt);
}