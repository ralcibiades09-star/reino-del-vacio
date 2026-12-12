/** Renderizado completo del arena */
import { W, H, FLOOR_Y, PX, g, clamp, rnd, TOUCH } from './constants.js';
import { CL, PAL } from './data.js';
import { drawStageOverlay, drawAmbient, drawStageTitle, drawBgParallax, drawAsh, drawFog, drawAmbientTint, updateBgParallax } from './stage.js';
import { cam } from './camera.js';
import { pl, PR, FX, GH, SP, IFL, w, shake, flash, net } from './state.js';
import { T, TXB, quoteOf, drawP, drawGH, drawPR, drawFX, portrait, hud, drawSup, drawBanner, drawQuote, drawFill } from './renderHelpers.js';

// ---- Draw loop principal ----
export function draw() {
  drawFill();

  // Dibujar fondo parallax ANTES del transform de cámara
  updateBgParallax(cam);
  drawBgParallax();

  g.save();
  if (shake > 0) g.translate(rnd(-shake, shake) | 0, rnd(-shake, shake) | 0);

  // Overlays de escenario y partículas traseras (detrás de luchadores)
  if (!w.sup) {
    drawStageOverlay();
    drawAmbient(false);
    drawAsh(false);  // ceniza trasera
    drawFog();       // neblina baja
  }

  g.save();
  const z = cam.z, left = clamp(cam.x - W / (2 * z), 0, W - W / z), top = H - H / z;
  // Aplicar shake direccional de cámara dentro del transform
  g.scale(z, z);
  g.translate(-left + (cam.shakeX || 0), -top + (cam.shakeY || 0));

  if (w.sup) drawSup();

  if (!w.sup) pl.forEach(p => {
    const hw = Math.round((26 + Math.min(10, Math.abs(p.vs || 0) / 30)) * (1 - Math.min(.5, p.y / 200)) / 2) * 2,
      cx = Math.round((p.x - Math.sign(p.vs || 0) * Math.min(8, Math.abs(p.vs || 0) / 40)) / 2) * 2;
    g.fillStyle = '#000'; g.globalAlpha = .45;
    for (let j = -2; j <= 2; j++) { const w2 = Math.round(hw * Math.sqrt(1 - (j * j) / 7.5) / 2) * 2; g.fillRect(cx - w2, FLOOR_Y + 2 + j * 2, w2 * 2, 2); } g.globalAlpha = 1;
  });

  GH.forEach(drawGH);

  const o = pl.slice().sort((a, b) => (a.st === 'ko' ? -1 : 0) - (b.st === 'ko' ? -1 : 0) || (a.st === 'atk') - (b.st === 'atk'));
  o.forEach(drawP);

  PR.forEach(drawPR); FX.forEach(drawFX); IFL.forEach(drawFX);

  pl.forEach(p => {
    if (p.spT > 0 && p.spn) {
      const y = FLOOR_Y - p.y - 118 - (1 - Math.min(1, p.spT)) * 16;
      g.globalAlpha = Math.min(1, p.spT * 4);
      T(p.spn, clamp(p.x, 62, W - 62), y, 8, p.spc || '#fff');
      g.globalAlpha = 1;
    }
  });

  SP.forEach(s => { g.fillStyle = s.c; const n = s.l > .1 ? PX : 1; g.fillRect(Math.round(s.x / PX) * PX, Math.round(s.y / PX) * PX, n, n); });

  drawQuote();

  g.restore();

  // Partículas frontales y tinte ambiental
  if (!w.sup) {
    drawAmbient(true);
    drawAsh(true);   // ceniza delantera
    drawAmbientTint(); // tinte estilo Blasphemous
  }
  drawStageTitle();

  g.restore();

  if (flash > 0) { g.save(); g.globalAlpha = Math.min(1, flash); g.fillStyle = '#fff'; g.fillRect(-W, -H, W * 3, H * 3); g.restore(); }
  if (w.sup) drawBanner();
  hud();

  if (w.ph === 'intro') { if (w.t < 1.1) TXB('READY', W / 2, 175, 34, '#ffb21a', '#6a0f0f'); else { const k = Math.min(1, (w.t - 1.1) * 7); TXB('GO!', W / 2, 175, 26 + k * 18 | 0, '#ffe23a', '#b0140f'); } }
  if (w.ph === 'rend') { const k = Math.min(1, w.t * 5); TXB(w.msg, W / 2, 128, Math.round(70 - 36 * k), '#ffffff', '#c81e1e'); }
  if (w.ph === 'mend') {
    const k = pl[0].wins > pl[1].wins ? 0 : 1;
    g.fillStyle = '#0008'; g.fillRect(0, 120, W, 110);
    T('¡GANA ' + (pl[k].name || CL[pl[k].cls].n) + '!', W / 2, 160, 18, '#ffd86b');
    T(pl[k].ai ? '(CPU)' : net ? CL[pl[k].cls].n : 'JUGADOR ' + (k + 1), W / 2, 181, 10, '#fff');
    const qq = quoteOf(); if (qq) T('"' + qq + '"', W / 2, 200, 8, '#ffb36b');
    T(TOUCH ? 'TOCA: REVANCHA   ✕: MENÚ' : 'ENTER: REVANCHA   ESC: MENÚ', W / 2, 220, 9, '#d9c8ff');
  }
}
