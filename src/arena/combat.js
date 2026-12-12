/** Índice de combate - re-exporta todos los submódulos y define el step principal */
export * from './combat/actions.js';
export * from './combat/damage.js';
export * from './combat/movement.js';
export { aiIn } from './ai.js';

import { W, FLOOR_Y, clamp } from './constants.js';
import { pl, PR, w, rn, setRn, getIn, startRound, endRound } from './state.js';
import { upd } from './combat/movement.js';
import { hurt } from './combat/damage.js';
import { fxUpd, projFx } from './fx.js';

// Límite máximo de proyectiles
const MAX_PR = 50;

// ---- Step principal del juego ----
export function step(dt) {
  const [a, b] = pl;
  upd(a, b, getIn(0, dt), dt);
  upd(b, a, getIn(1, dt), dt);

  const dx = b.x - a.x;
  if (Math.abs(dx) < 36 && Math.abs(a.y - b.y) < 45) {
    const q = (36 - Math.abs(dx)) / 2 * (Math.sign(dx) || 1);
    a.x = clamp(a.x - q, 28, W - 28);
    b.x = clamp(b.x + q, 28, W - 28);
  }

  for (let i = PR.length - 1; i >= 0; i--) {
    const q = PR[i], t = q.o === a ? b : a;
    q.x += q.vx * dt; q.y += (q.vy || 0) * dt; projFx(q, dt);
    if (!['ko', 'down', 'getup'].includes(t.st) && t.inv <= 0 && Math.abs(t.x - q.x) < 22 && Math.abs(q.y - (FLOOR_Y - t.y - 45)) < 48 && w.ph === 'fight') {
      const r = hurt(t, q.x - Math.sign(q.vx) * 20, q.o, q.m, q.t);
      if (r) { if (q.k && q.o.atk === q.k) q.k.hit = 1; PR.splice(i, 1); }
    } else if (q.x < -80 || q.x > W + 80 || q.y > FLOOR_Y + 10) PR.splice(i, 1);
  }

  // Limitar array de proyectiles
  if (PR.length > MAX_PR) PR.length = MAX_PR;

  // Contador de combos: termina cuando el rival se recupera o cae al suelo
  [a, b].forEach((p, i) => {
    const v = i ? a : b;
    if (['hurt', 'launch'].includes(v.st)) p.cmbT = 1;
    else if (p.cmbT > 0) p.cmbT -= dt;
    if (p.cmbT <= 0 && p.cmb) p.cmb = 0;
  });

  fxUpd(dt); w.t += dt;

  if (w.ph === 'intro') { if (w.t > 1.9) { w.ph = 'fight'; w.t = 0; } }
  else if (w.ph === 'fight') {
    w.tm -= dt; let r = -1;
    if (a.hp <= 0 && b.hp <= 0) r = 2;
    else if (a.hp <= 0) r = 1;
    else if (b.hp <= 0) r = 0;
    else if (w.tm <= 0) r = a.hp > b.hp ? 0 : b.hp > a.hp ? 1 : 2;
    if (r >= 0) endRound(r);
  }
  else if (w.ph === 'rend' && w.t > 3.8) {
    if (a.wins !== b.wins && Math.max(a.wins, b.wins) >= 2) { w.ph = 'mend'; w.t = 0; }
    else { setRn(rn + 1); startRound(); }
  }
}
