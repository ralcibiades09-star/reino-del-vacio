/** Cámara con zoom estilo KOF */
import { pl, w } from './state.js';
import { W, H, clamp } from './constants.js';

export const cam = { z: 1, x: W / 2 };

export function camUpd(dt) {
  const a = pl[0], b = pl[1]; if (!a || !b) return;
  let tz, tx;
  if (w.sup && pl[w.sup.i]) { tz = 1.6; tx = pl[w.sup.i].x; }
  else { tz = 1 + clamp((320 - Math.abs(a.x - b.x)) / 320, 0, 1) * .32 - Math.min(.1, Math.max(a.y, b.y) / 900); tx = (a.x + b.x) / 2; }
  const k = 1 - Math.exp(-dt * (w.sup ? 18 : 7));
  cam.z += (tz - cam.z) * k; cam.x += (tx - cam.x) * k;
}