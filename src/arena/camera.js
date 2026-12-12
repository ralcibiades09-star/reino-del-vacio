/** Cámara con zoom estilo KOF + shake direccional */
import { pl, w } from './state.js';
import { W, H, FLOOR_Y, clamp } from './constants.js';

export const cam = { z: 1, x: W / 2, y: H / 2, shakeX: 0, shakeY: 0, shakeT: 0 };

/** Dispara un screen shake direccional. power = fuerza, dir = ángulo en radianes, duration = segundos. */
export function camShake(power, dir = 0, duration = 0.25) {
  cam.shakeX = Math.cos(dir) * power;
  cam.shakeY = Math.sin(dir) * power;
  cam.shakeT = Math.max(cam.shakeT, duration);
}

export function camUpd(dt) {
  const a = pl[0], b = pl[1]; if (!a || !b) return;
  let tz, tx, ty;
  if (w.sup && pl[w.sup.i]) { tz = 1.6; tx = pl[w.sup.i].x; ty = pl[w.sup.i].y; }
  else {
    tz = 1 + clamp((320 - Math.abs(a.x - b.x)) / 320, 0, 1) * .32 - Math.min(.1, Math.max(a.y, b.y) / 900);
    tx = (a.x + b.x) / 2; ty = FLOOR_Y;
  }
  const k = 1 - Math.exp(-dt * (w.sup ? 18 : 7));
  cam.z += (tz - cam.z) * k;
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;

  // Decaimiento del shake direccional
  if (cam.shakeT > 0) {
    cam.shakeT = Math.max(0, cam.shakeT - dt * 3);
    const f = cam.shakeT;
    cam.x += cam.shakeX * f * dt * 12;
    cam.y += cam.shakeY * f * dt * 12;
    cam.shakeX *= Math.max(0, 1 - dt * 8);
    cam.shakeY *= Math.max(0, 1 - dt * 8);
  } else {
    cam.shakeX = 0; cam.shakeY = 0;
  }
}
