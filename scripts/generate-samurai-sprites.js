#!/usr/bin/env node
/**
 * Generador del SPRITESHEET del SAMURÁI DEL VACÍO (estilo Blasphemous)
 * ===================================================================
 * Dibuja pixel-perfect con pngjs (sin assets externos) al personaje:
 * armadura gótica oscura, máscara demoníaca hannya, katana de filo carmesí,
 * capa gótica, estela carmesí/blanco hueso.
 *
 * Produce: public/assets/sword_px.png + public/assets/sword_px.json
 * Backup automático en .backup-sprites/samurai-<timestamp>/
 *
 * Todas las claves de animación coinciden con engine/data.js:
 * idle, walk, run, jump, dodge, attack, combo, counter, kick, air,
 * sp_circle, sp_cross, sp_ki, sp_tele, ultimate, fx, hurt, hurt_light,
 * hurt_medium, hurt_heavy, crouch, down1, down2, block_start, block_hold,
 * block_break, getup_fast, getup_slow, dash, aura, view8
 */

import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from 'fs';
import { PNG } from 'pngjs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ASSETS_DIR = join(ROOT, 'public/assets');
const BACKUP_DIR = join(ROOT, '.backup-sprites', `samurai-${Date.now()}`);

// ---------------------------------------------------------------------------
// PALETA BLASPHEMOUS — espada (carne, armadura, carmesí, hueso, sombra)
// ---------------------------------------------------------------------------
const C = {
  // Colores base (Blasphemous)
  boneWhite:   [255, 243, 160, 255],   // #fff3a0 — estelas / arcos hueso
  crimson:     [212, 20, 30, 255],     // #d4141e — filo / acentos carmesí
  crimsonDark: [139, 10, 18, 255],     // #8b0a12 — carmesí oscuro
  bloodBlack:  [58, 5, 8, 255],        // #3a0508 — negro sangre
  armorDark:   [26, 10, 21, 255],      // #1a0a15 — armadura gótica oscura
  armorMid:    [61, 26, 46, 255],      // #3d1a2e — armadura medio
  armorLight:  [90, 42, 66, 255],      // #5a2a42 — armadura clara
  skinPale:    [240, 220, 224, 255],   // #f0dce0 — piel pálida
  skinShadow:  [170, 140, 150, 255],   // #aa8c96 — sombra piel
  maskDark:    [10, 5, 21, 255],       // #0a0515 — máscara hannya
  maskMid:     [26, 15, 42, 255],      // #1a0f2a — máscara medio
  cloakDark:   [13, 5, 18, 255],       // #0d0512 — capa gótica
  cloakMid:    [26, 10, 32, 255],      // #1a0a20 — capa medio
  rimCrimson:  [255, 60, 70, 220],     // #ff3c46 — rim light carmesí
  rimBone:     [255, 255, 224, 160],   // #ffffe0 — rim hueso (especiales)
  shadow:      [5, 2, 8, 255],         // #050208 — sombra profunda
  metal:       [160, 140, 160, 255],   // #a08ca0 — metal katana tsuba
  metalEdge:   [210, 200, 210, 255],   // #d2c8d2 — filo metalico
};

const BASE_H = 48;   // alto base del sprite
const SCALE = 1;     // 1 pixel art nativo

// ---------------------------------------------------------------------------
// Utilidades de dibujo
// ---------------------------------------------------------------------------
function setPixel(png, x, y, c) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (y * png.width + x) * 4;
  png.data[i] = c[0];
  png.data[i + 1] = c[1];
  png.data[i + 2] = c[2];
  png.data[i + 3] = c[3];
}

function alphaBlend(dst, src) {
  // dst, src: [r,g,b,a]
  const sa = src[3] / 255;
  if (sa <= 0) return dst;
  if (sa >= 1) return [...src];
  const da = dst[3] / 255;
  const outA = sa + da * (1 - sa);
  const out = [];
  for (let c = 0; c < 3; c++) {
    out[c] = Math.round(((src[c] * sa + dst[c] * da * (1 - sa)) / outA) || 0);
  }
  return [out[0], out[1], out[2], Math.round(outA * 255)];
}

function drawPixel(png, x, y, c) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (y * png.width + x) * 4;
  const cur = [png.data[i], png.data[i + 1], png.data[i + 2], png.data[i + 3]];
  const blended = alphaBlend(cur, c);
  png.data[i] = blended[0];
  png.data[i + 1] = blended[1];
  png.data[i + 2] = blended[2];
  png.data[i + 3] = blended[3];
}

function drawRect(png, x, y, w, h, c) {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++)
      drawPixel(png, xx, yy, c);
}

function drawLine(png, x1, y1, x2, y2, c, thick = 1) {
  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);
  const sx = x1 < x2 ? 1 : -1;
  const sy = y1 < y2 ? 1 : -1;
  let err = dx - dy;
  let x = x1, y = y1;
  while (true) {
    for (let oy = 0; oy < thick; oy++)
      for (let ox = 0; ox < thick; ox++)
        drawPixel(png, x + ox, y + oy, c);
    if (x === x2 && y === y2) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}

function drawCircle(png, cx, cy, r, c, filled = false) {
  for (let yy = -r; yy <= r; yy++) {
    for (let xx = -r; xx <= r; xx++) {
      if (xx * xx + yy * yy <= r * r) {
        drawPixel(png, cx + xx, cy + yy, c);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Cuerpo base del Samurái (dibujado en un canvas local)
//   Se asume un frame de w x h donde:
//     pies en y ≈ h-2 (ay)
//     katana sale hacia la derecha (orientación derecha)
// ---------------------------------------------------------------------------
function newCanvas(w, h) {
  return new PNG({ width: w, height: h });
}

function cloneCanvas(src) {
  const dst = new PNG({ width: src.width, height: src.height });
  dst.data = Buffer.from(src.data);
  return dst;
}

/**
 * Dibuja el cuerpo base del samurái (sin animación específica).
 * devuelve { png, cx, cy } con centro y suelo.
 * Katana a la derecha.
 */
function drawSamuraiBase(png, opts = {}) {
  const w = png.width;
  const h = png.height;
  const {
    stance = 'idle',      // idle|walk|run|jump|dodge|attack|combo|counter|kick|air|dash
    bladeOut = false,     // katana desenfundada
    parry = false,        // pose de parry (katana horizontal frente)
    crouch = false,
    hurt = false,
    dash = false,
    mirror = false,       // voltear horizontalmente
    frameIdx = 0,
    special = false       // aura especial
  } = opts;

  // Capas: dibujamos todo en un buffer temporal luego aplicamos sombreado
  const body = new PNG({ width: w, height: h });
  const cx = Math.floor(w / 2);
  const ground = h - 2; // pies en el suelo

  // --- Dibujo de capas en `body` ---
  // 1) Sombra al suelo (debajo de los pies)
  if (!hurt) {
    drawRect(body, cx - 6, ground + 1, 12, 2, C.shadow);
  }

  // 2) Piernas (armadura gótica oscura)
  const legW = 6;
  const legH = crouch ? 10 : 16;
  const legY = crouch ? ground - legH : ground - legH;
  // pierna izquierda
  drawRect(body, cx - legW - 2, legY, legW, legH, C.armorDark);
  drawRect(body, cx - legW - 2, legY, 2, legH, C.armorMid);        // borde
  drawRect(body, cx - 2, legY, 2, legH, C.armorLight);             // highlight interno
  // pierna derecha
  drawRect(body, cx + 2, legY, legW, legH, C.armorDark);
  drawRect(body, cx + legW, legY, 2, legH, C.armorMid);
  drawRect(body, cx + legW - 2, legY, 2, legH, C.armorLight);

  // 3) Torso (armadura gótica)
  const torsoW = 14, torsoH = 14;
  const torsoY = crouch ? legY - 4 : ground - legH - torsoH;
  drawRect(body, cx - Math.floor(torsoW/2), torsoY, torsoW, torsoH, C.armorDark);
  // pechera (más clara)
  drawRect(body, cx - Math.floor(torsoW/2) + 2, torsoY + 2, torsoW - 4, torsoH - 4, C.armorMid);
  // detalle central carmesí
  drawRect(body, cx - 1, torsoY + 4, 2, 4, C.crimson);
  // hombros
  drawRect(body, cx - Math.floor(torsoW/2) - 2, torsoY - 2, 4, 6, C.armorMid);
  drawRect(body, cx + Math.floor(torsoW/2) - 2, torsoY - 2, 4, 6, C.armorMid);

  // 4) Brazos
  const armW = 5, armH = 10;
  const armY = torsoY + 2;
  // brazo izquierdo (izquierda)
  drawRect(body, cx - Math.floor(torsoW/2) - armW, armY, armW, armH, C.armorDark);
  drawRect(body, cx - Math.floor(torsoW/2) - armW, armY + armH - 2, armW, 2, C.armorLight); // puño
  // brazo derecho
  drawRect(body, cx + Math.floor(torsoW/2), armY, armW, armH, C.armorDark);
  drawRect(body, cx + Math.floor(torsoW/2) + armW - 2, armY + armH - 2, 2, 2, C.armorLight);

  // 5) Cabeza + máscara hannya
  const headW = 10, headH = 9;
  const headY = torsoY - headH + 2;
  const headX = cx - Math.floor(headW/2);
  drawRect(body, headX, headY, headW, headH, C.maskDark);
  // máscara (mitad clara)
  drawRect(body, headX + 1, headY + 1, headW - 2, headH - 2, C.maskMid);
  // ojos (carmesí)
  drawPixel(body, headX + 3, headY + 3, C.crimson);
  drawPixel(body, headX + 7, headY + 3, C.crimson);
  // bocina hannya (arriba)
  drawRect(body, headX + 4, headY - 3, 2, 3, C.maskDark);

  // 6) Sombrero kasa (opcional, si no hay máscara visible completa)
  // (dejado como detalle pequeño en la cabeza)
  drawRect(body, headX - 1, headY - 2, headW + 2, 2, C.armorMid);

  // 7) Capa gótica (detrás del cuerpo)
  const cloakW = 18, cloakH = 16;
  const cloakX = cx - Math.floor(cloakW/2);
  const cloakY = torsoY + torsoH - 2;
  drawRect(body, cloakX, cloakY, cloakW, cloakH, C.cloakDark);
  drawRect(body, cloakX + 2, cloakY + 2, cloakW - 4, cloakH - 4, C.cloakMid);
  // borde carmesí de la capa
  drawRect(body, cloakX, cloakY, cloakW, 2, C.crimsonDark);

  // 8) Katana (en vaina o desenfundada)
  if (bladeOut || parry) {
    // Katana desenfundada: línea larga hacia la derecha
    const bladeY = torsoY + torsoH / 2;
    const bladeLen = parry ? 22 : 26;
    // funda (saya) base
    drawRect(body, cx + 2, bladeY - 2, bladeLen, 4, C.bloodBlack);
    // filo carmesí
    drawRect(body, cx + 2, bladeY - 1, bladeLen - 2, 2, C.crimson);
    // brillo del filo
    drawRect(body, cx + 2, bladeY - 1, 2, 2, C.rimCrimson);
    // empuñadura (tsuka)
    drawRect(body, cx - 4, bladeY - 2, 6, 4, C.armorMid);
    drawRect(body, cx - 4, bladeY - 1, 4, 2, C.metal);
    // tsuba (guarda)
    drawRect(body, cx - 5, bladeY - 3, 8, 2, C.metal);
    drawPixel(body, cx - 5, bladeY - 2, C.metalEdge);
    drawPixel(body, cx + 2, bladeY - 3, C.metalEdge);
  } else {
    // Katana en vaina a la cadera
    drawRect(body, cx + 6, torsoY + 6, 4, 10, C.bloodBlack);
    drawRect(body, cx + 6, torsoY + 6, 2, 10, C.armorMid);
    drawRect(body, cx + 9, torsoY + 6, 1, 10, C.metal);
  }

  // 9) Aura especial (si es ultimate o especial)
  if (special) {
    drawCircle(body, cx, torsoY - 4, 14, [212, 20, 30, 60]);
    drawCircle(body, cx, torsoY - 4, 10, [255, 60, 70, 40]);
  }

  // --- Aplicar espejo si es necesario ---
  if (mirror) {
    const mirrored = new PNG({ width: w, height: h });
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const mi = (y * w + (w - 1 - x)) * 4;
        mirrored.data[i] = body.data[mi];
        mirrored.data[i+1] = body.data[mi+1];
        mirrored.data[i+2] = body.data[mi+2];
        mirrored.data[i+3] = body.data[mi+3];
      }
    return { png: mirrored, cx, ground };
  }

  return { png: body, cx, ground };
}

/**
 * Aplica sombreado estilo Blasphemous a un frame:
 * - Rim light carmesí en los bordes superiores/derechos
 * - Sombras internas profundas
 * - Highlights metálicos en el filo
 * - Vignette en esquinas
 */
function applyBlasphemousShading(png, opts = {}) {
  const { rim = true, vignette = true, shadowIntensity = 1.0 } = opts;
  const w = png.width;
  const h = png.height;
  const out = cloneCanvas(png);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = png.data[i], g = png.data[i+1], b = png.data[i+2], a = png.data[i+3];
      if (a === 0) continue;

      // Rim light carmesí en bordes superiores y derechos (donde hay opacidad vecina vacía)
      if (rim) {
        let rimAmt = 0;
        // arriba
        if (y > 0 && png.data[((y-1)*w + x)*4 + 3] === 0) rimAmt += 0.5;
        // derecha
        if (x < w-1 && png.data[(y*w + (x+1))*4 + 3] === 0) rimAmt += 0.5;
        // esquina arriba-derecha
        if (y > 0 && x < w-1 && png.data[((y-1)*w + (x+1))*4 + 3] === 0) rimAmt += 0.3;
        if (rimAmt > 0) {
          const strength = Math.min(1, rimAmt) * 0.6;
          out.data[i]     = Math.min(255, r + (C.rimCrimson[0] - r) * strength);
          out.data[i+1]   = Math.min(255, g + (C.rimCrimson[1] - g) * strength);
          out.data[i+2]   = Math.min(255, b + (C.rimCrimson[2] - b) * strength);
        }
      }

      // Sombra interna en esquinas inferiores-izquierdas (volumen)
      if (x < w * 0.35 && y > h * 0.55 && a > 100) {
        const s = 0.35 * shadowIntensity;
        out.data[i]     = Math.max(0, r - 40 * s);
        out.data[i+1]   = Math.max(0, g - 30 * s);
        out.data[i+2]   = Math.max(0, b - 50 * s);
      }
    }
  }

  // Vignette en esquinas
  if (vignette) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const dx = Math.abs(x - w/2) / (w/2);
        const dy = Math.abs(y - h/2) / (h/2);
        const v = Math.min(1, (dx + dy) / 1.6);
        if (v > 0.5) {
          const s = (v - 0.5) * 0.5;
          out.data[i]     = Math.max(0, out.data[i] - 60 * s);
          out.data[i+1]   = Math.max(0, out.data[i+1] - 40 * s);
          out.data[i+2]   = Math.max(0, out.data[i+2] - 70 * s);
        }
      }
    }
  }

  return out;
}

// ---------------------------------------------------------------------------
// Generadores de animaciones (devuelven array de {png, ax, ay})
// ---------------------------------------------------------------------------

function genIdle() {
  const frames = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const w = 30 + (i % 2), h = BASE_H;
    const png = newCanvas(w, h);
    const breathe = Math.sin(i * 0.8) * 1;
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'idle', frameIdx: i, bladeOut: false
    });
    // copiar al frame centrado
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    for (let yy = 0; yy < b.height; yy++)
      for (let xx = 0; xx < b.width; xx++) {
        const si = (yy * b.width + xx) * 4;
        const ai = ((oy + yy) * w + (ox + xx)) * 4;
        png.data[ai] = b.data[si];
        png.data[ai+1] = b.data[si+1];
        png.data[ai+2] = b.data[si+2];
        png.data[ai+3] = b.data[si+3];
      }
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2) + 2, ay: ground - oy - 2 });
  }
  return frames;
}

function genWalk() {
  const frames = [];
  const n = 4;
  for (let i = 0; i < n; i++) {
    const w = 30, h = BASE_H;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, { stance: 'walk', frameIdx: i, bladeOut: false });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    blit(png, b, ox, oy);
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genRun() {
  const frames = [];
  const n = 4;
  for (let i = 0; i < n; i++) {
    const w = 34, h = BASE_H;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, { stance: 'run', frameIdx: i, bladeOut: true });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    blit(png, b, ox, oy);
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genJump() {
  const frames = [];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const w = 34, h = BASE_H;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, { stance: 'jump', frameIdx: i, bladeOut: true });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height - (i < 3 ? 4 : 0); // sube y baja
    blit(png, b, ox, oy);
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genDodge() {
  const frames = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const w = 40, h = BASE_H;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, { stance: 'dodge', frameIdx: i, bladeOut: true, dash: true });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height - 2;
    blit(png, b, ox, oy);
    // estela de desenvaine
    drawRect(png, 0, h - 10, 6, 8, [212, 20, 30, 120]);
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genAttack() {
  // iai_nuki: corte horizontal instantáneo, frame clave extensión total
  const frames = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    const w = 48, h = BASE_H;
    const png = newCanvas(w, h);
    const bladeOut = i >= 2; // desenfaina en frame 2
    const parry = false;
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'attack', frameIdx: i, bladeOut, parry
    });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    blit(png, b, ox, oy);
    // estela de corte en frame clave (i=3)
    if (i === 3) {
      drawRect(png, cx + 2, Math.floor(h/2) - 1, 20, 2, [255, 255, 224, 180]);
      drawRect(png, cx + 2, Math.floor(h/2) - 1, 20, 2, [212, 20, 30, 100]);
    }
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2) + 4, ay: ground - oy - 2 });
  }
  return frames;
}

function genCombo() {
  // zanzou: corte residual con estela blanca hueso
  const frames = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const w = 44, h = BASE_H;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'combo', frameIdx: i, bladeOut: true
    });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    blit(png, b, ox, oy);
    // estela residual blanca hueso detrás del corte
    if (i > 0) {
      drawRect(png, Math.max(0, cx - 10 - i*4), Math.floor(h/2) - 1, 10 + i*4, 2, [255, 243, 160, 160]);
      drawRect(png, Math.max(0, cx - 10 - i*4), Math.floor(h/2) - 1, 6, 2, [255, 255, 224, 220]);
    }
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2) + 2, ay: ground - oy - 2 });
  }
  return frames;
}

function genCounter() {
  // mikiri: pose de parry, katana horizontal frente, destello carmesí
  const frames = [];
  const n = 3;
  for (let i = 0; i < n; i++) {
    const w = 50, h = BASE_H;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'counter', frameIdx: i, bladeOut: true, parry: true
    });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    blit(png, b, ox, oy);
    // destello carmesí de parry en el frame medio
    if (i === 1) {
      drawCircle(png, cx + 14, Math.floor(h/2), 8, [212, 20, 30, 160]);
      drawCircle(png, cx + 14, Math.floor(h/2), 4, [255, 255, 224, 220]);
    }
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2) + 6, ay: ground - oy - 2 });
  }
  return frames;
}

function genKick() {
  // ashi_barai: barrido bajo con giro
  const frames = [];
  const n = 4;
  for (let i = 0; i < n; i++) {
    const w = 32, h = BASE_H;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'kick', frameIdx: i, bladeOut: false, crouch: i > 1
    });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    blit(png, b, ox, oy);
    // pierna extendida (barrido)
    if (i > 0) {
      drawRect(png, 2, ground - 6, 14, 4, C.armorDark);
      drawRect(png, 2, ground - 6, 2, 4, C.armorLight);
    }
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genAir() {
  // ten_ichi: corte descendente en caída
  const frames = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const w = 34, h = BASE_H;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'air', frameIdx: i, bladeOut: true
    });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height - (i * 6); // cae
    blit(png, b, ox, oy);
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genSpCircle() {
  // Onda carmesí (proyectil)
  const frames = [];
  const n = 2;
  for (let i = 0; i < n; i++) {
    const w = 40, h = 40;
    const png = newCanvas(w, h);
    const cx = Math.floor(w/2), cy = Math.floor(h/2);
    drawCircle(png, cx, cy, 12, C.crimson);
    drawCircle(png, cx, cy, 8, [212, 20, 30, 200]);
    drawCircle(png, cx, cy, 4, [255, 255, 224, 220]);
    // estela de movimiento
    drawRect(png, 0, cy - 2, 8, 4, [212, 20, 30, 140]);
    const shaded = applyBlasphemousShading(png, { vignette: false });
    frames.push({ png: shaded, ax: cx, ay: cy + 10 });
  }
  return frames;
}

function genSpCross() {
  // Arco blanco hueso ascendente
  const frames = [];
  const n = 2;
  for (let i = 0; i < n; i++) {
    const w = 46, h = 40;
    const png = newCanvas(w, h);
    const cx = Math.floor(w/2), cy = Math.floor(h/2);
    drawCircle(png, cx, cy, 10, C.boneWhite);
    drawCircle(png, cx, cy, 6, [255, 255, 224, 200]);
    // arco ascendente
    drawLine(png, cx - 8, cy + 4, cx, cy - 10, C.boneWhite, 2);
    drawLine(png, cx, cy - 10, cx + 8, cy + 4, C.boneWhite, 2);
    const shaded = applyBlasphemousShading(png, { vignette: false });
    frames.push({ png: shaded, ax: cx, ay: cy + 8 });
  }
  return frames;
}

function genUltimate() {
  // Pose IAI final (pantalla completa)
  const frames = [];
  const n = 1;
  const w = 160, h = 70;
  const png = newCanvas(w, h);
  const cx = Math.floor(w/2);
  // samurái grande desenfundado
  const big = newCanvas(60, h);
  const { png: b, ground } = drawSamuraiBase(big, {
    stance: 'attack', frameIdx: 3, bladeOut: true, special: true
  });
  const ox = Math.floor((60 - b.width) / 2);
  const oy = h - b.height;
  blit(big, b, ox, oy);
  // copiar al centro del frame grande
  const gx = Math.floor((w - 60) / 2);
  const gy = 0;
  blit(png, big, gx, gy);
  // texto visual de corte (estela cruzando pantalla)
  drawLine(png, 0, Math.floor(h/2), w, Math.floor(h/2), [212, 20, 30, 120], 2);
  drawLine(png, 0, Math.floor(h/2), w, Math.floor(h/2), [255, 255, 224, 80], 1);
  const shaded = applyBlasphemousShading(png, { vignette: false });
  frames.push({ png: shaded, ax: cx, ay: ground - oy - 2 });
  return frames;
}

function genHurt(kind) {
  // kind: 'light'|'medium'|'heavy'| undefined (hurt normal)
  let n, wMult, hMod;
  if (kind === 'heavy') { n = 5; wMult = 40; hMod = 23; }
  else if (kind === 'medium') { n = 4; wMult = 28; hMod = 41; }
  else if (kind === 'light') { n = 3; wMult = 29; hMod = 46; }
  else { n = 1; wMult = 25; hMod = 45; }

  const frames = [];
  for (let i = 0; i < n; i++) {
    const w = wMult, h = hMod;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'idle', frameIdx: i, bladeOut: false, hurt: true
    });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    blit(png, b, ox, oy);
    // parpadeo carmesí de daño
    if (i % 2 === 0) {
      drawRect(png, 0, 0, w, h, [212, 20, 30, 90]);
    }
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genCrouch() {
  const frames = [];
  const n = 1;
  for (let i = 0; i < n; i++) {
    const w = 26, h = 29;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, { stance: 'idle', frameIdx: i, crouch: true, bladeOut: false });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    blit(png, b, ox, oy);
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genDown(kind) {
  // kind: 'down1'|'down2'
  const frames = [];
  const n = 2;
  const h = kind === 'down1' ? 27 : 27;
  const w = kind === 'down1' ? 39 : 40;
  for (let i = 0; i < n; i++) {
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'idle', frameIdx: i, hurt: true
    });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height - 6; // en el suelo
    blit(png, b, ox, oy);
    drawRect(png, 0, h - 3, w, 3, C.shadow);
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genBlock(kind) {
  // kind: 'block_start'|'block_hold'|'block_break'
  let n, w, h;
  if (kind === 'block_start') { n = 2; w = 26; h = 29; }
  else if (kind === 'block_hold') { n = 4; w = 27; h = 28; }
  else { n = 4; w = 50; h = 22; } // block_break

  const frames = [];
  for (let i = 0; i < n; i++) {
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'counter', frameIdx: i, bladeOut: true, parry: true
    });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    blit(png, b, ox, oy);
    if (kind === 'block_hold' && i % 2 === 0) {
      drawCircle(png, Math.floor(w/2), Math.floor(h/2) - 2, 6, [212, 20, 30, 140]);
    }
    if (kind === 'block_break') {
      drawRect(png, 0, 0, w, 4, [212, 20, 30, 160]); // ruptura
    }
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genGetup(kind) {
  // kind: 'getup_fast'|'getup_slow'
  let n, w, h;
  if (kind === 'getup_fast') { n = 3; w = 40; h = 28; }
  else { n = 5; w = 40; h = 28; }
  const frames = [];
  for (let i = 0; i < n; i++) {
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'idle', frameIdx: i, bladeOut: false
    });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height - 4 + i * 2; // levanta progresivamente
    blit(png, b, ox, oy);
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genDash() {
  const frames = [];
  const n = 4;
  for (let i = 0; i < n; i++) {
    const w = 34, h = 45;
    const png = newCanvas(w, h);
    const { png: b, cx, ground } = drawSamuraiBase(png, {
      stance: 'dash', frameIdx: i, bladeOut: true, dash: true
    });
    const ox = Math.floor((w - b.width) / 2);
    const oy = h - b.height;
    blit(png, b, ox, oy);
    // estela de movimiento (motion blur)
    drawRect(png, 0, ground - 6, 6, 6, [212, 20, 30, 100]);
    drawRect(png, 0, ground - 6, 3, 3, [255, 255, 224, 160]);
    const shaded = applyBlasphemousShading(png);
    frames.push({ png: shaded, ax: Math.floor(w/2), ay: ground - oy - 2 });
  }
  return frames;
}

function genAura() {
  const frames = [];
  const n = 1;
  const w = 42, h = 56;
  for (let i = 0; i < n; i++) {
    const png = newCanvas(w, h);
    const cx = Math.floor(w/2), cy = Math.floor(h/2);
    drawCircle(png, cx, cy, 16, [212, 20, 30, 80]);
    drawCircle(png, cx, cy, 12, [255, 60, 70, 50]);
    drawCircle(png, cx, cy, 8, [255, 255, 224, 40]);
    const shaded = applyBlasphemousShading(png, { vignette: false });
    frames.push({ png: shaded, ax: cx, ay: cy + 6 });
  }
  return frames;
}

function genView8() {
  // 8 direcciones para mirror/flip en red: duplicar idle con flips
  const frames = [];
  const base = genIdle();
  const baseFrame = base[0];
  const w = baseFrame.png.width;
  const h = baseFrame.png.height;
  // D0: derecha (idle normal)
  frames.push({ png: baseFrame.png, ax: baseFrame.ax, ay: baseFrame.ay });
  // D1: arriba-derecha (idle desplazado)
  frames.push({ png: cloneCanvas(baseFrame.png), ax: baseFrame.ax, ay: baseFrame.ay - 2 });
  // D2: arriba
  frames.push({ png: cloneCanvas(baseFrame.png), ax: baseFrame.ax, ay: baseFrame.ay - 4 });
  // D3: arriba-izquierda (mirror)
  frames.push({ png: mirrorCanvas(baseFrame.png), ax: w - baseFrame.ax - 2, ay: baseFrame.ay - 2 });
  // D4: izquierda (mirror)
  frames.push({ png: mirrorCanvas(baseFrame.png), ax: w - baseFrame.ax - 2, ay: baseFrame.ay });
  // D5: abajo-izquierda (mirror)
  frames.push({ png: mirrorCanvas(baseFrame.png), ax: w - baseFrame.ax - 2, ay: baseFrame.ay + 2 });
  // D6: abajo (mirror)
  frames.push({ png: mirrorCanvas(baseFrame.png), ax: w - baseFrame.ax - 2, ay: baseFrame.ay + 4 });
  // D7: abajo-derecha
  frames.push({ png: cloneCanvas(baseFrame.png), ax: baseFrame.ax, ay: baseFrame.ay + 2 });
  return frames;
}

function mirrorCanvas(src) {
  const dst = new PNG({ width: src.width, height: src.height });
  for (let y = 0; y < src.height; y++)
    for (let x = 0; x < src.width; x++) {
      const i = (y * src.width + x) * 4;
      const mi = (y * src.width + (src.width - 1 - x)) * 4;
      dst.data[i] = src.data[mi];
      dst.data[i+1] = src.data[mi+1];
      dst.data[i+2] = src.data[mi+2];
      dst.data[i+3] = src.data[mi+3];
    }
  return dst;
}

function blit(dst, src, ox, oy) {
  for (let yy = 0; yy < src.height; yy++)
    for (let xx = 0; xx < src.width; xx++) {
      const si = (yy * src.width + xx) * 4;
      const ai = ((oy + yy) * dst.width + (ox + xx)) * 4;
      if (src.data[si + 3] > 0) {
        dst.data[ai] = src.data[si];
        dst.data[ai+1] = src.data[si+1];
        dst.data[ai+2] = src.data[si+2];
        dst.data[ai+3] = src.data[si+3];
      }
    }
}

// ---------------------------------------------------------------------------
// Ensamblado en atlas + JSON meta
// ---------------------------------------------------------------------------
function packAtlas(anims) {
  const MAX_W = 2048;
  let cursorX = 0, cursorY = 0, rowH = 0;
  const meta = {};
  const framesMeta = {};

  // orden de inserción
  const order = [
    'view8', 'idle', 'walk', 'run', 'jump', 'dodge',
    'attack', 'combo', 'counter', 'kick', 'air',
    'sp_circle', 'sp_cross', 'sp_ki', 'sp_tele', 'ultimate',
    'fx', 'hurt', 'crouch', 'aura', 'down1', 'down2',
    'hurt_light', 'hurt_medium', 'hurt_heavy',
    'block_start', 'block_hold', 'block_break',
    'getup_fast', 'getup_slow', 'dash'
  ];

  // fx: generar frames de impacto carmesí
  const fxFrames = [];
  for (let i = 0; i < 8; i++) {
    const w = 16, h = 100;
    const png = newCanvas(w, h);
    const cx = Math.floor(w/2);
    drawRect(png, cx - 2, 40 + i*8, 4, 10, [212, 20, 30, 200]);
    drawRect(png, cx - 1, 40 + i*8, 2, 6, [255, 255, 224, 220]);
    fxFrames.push({ png: applyBlasphemousShading(png, { vignette: false }), ax: cx, ay: 99 });
  }

  // sp_ki, sp_tele: reutilizar sp_circle/sp_cross con tintes distintos
  const spKiFrames = genSpCircle().map(f => ({ ...f, png: tintCanvas(f.png, [160, 140, 160, 255]) }));
  const spTeleFrames = genSpCross().map(f => ({ ...f, png: tintCanvas(f.png, [200, 180, 220, 255]) }));

  const allAnims = { ...anims, fx: fxFrames, sp_ki: spKiFrames, sp_tele: spTeleFrames };

  let atlasH = 0;

  for (const key of order) {
    const frames = allAnims[key];
    if (!frames) continue;
    const arr = [];
    for (const f of frames) {
      const fw = f.png.width;
      const fh = f.png.height;
      // salto de fila si no cabe
      if (cursorX + fw > MAX_W) {
        cursorX = 0;
        cursorY += rowH;
        rowH = 0;
        atlasH = Math.max(atlasH, cursorY + fh);
      }
      if (fh > rowH) rowH = fh;
      // copiar frame al atlas
      // (se hará al final en una sola pasada sobre el atlas completo)
      arr.push({ x: cursorX, y: cursorY, w: fw, h: fh, ax: f.ax, ay: f.ay });
      cursorX += fw + 1; // 1px de separación
    }
    meta[key] = arr;
    atlasH = Math.max(atlasH, cursorY + rowH);
  }

  return { meta, atlasW: MAX_W, atlasH };
}

function tintCanvas(src, tint) {
  const dst = new PNG({ width: src.width, height: src.height });
  for (let i = 0; i < src.data.length; i += 4) {
    const a = src.data[i + 3];
    if (a === 0) continue;
    dst.data[i] = tint[0];
    dst.data[i+1] = tint[1];
    dst.data[i+2] = tint[2];
    dst.data[i+3] = a;
  }
  return dst;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  console.log('🗡️  Generando spritesheet del SAMURÁI DEL VACÍO (estilo Blasphemous)...');

  // 1) Backup de archivos actuales
  if (existsSync(ASSETS_DIR)) {
    mkdirSync(BACKUP_DIR, { recursive: true });
    const pngSrc = join(ASSETS_DIR, 'sword_px.png');
    const jsonSrc = join(ASSETS_DIR, 'sword_px.json');
    if (existsSync(pngSrc)) cpSync(pngSrc, join(BACKUP_DIR, 'sword_px.png'));
    if (existsSync(jsonSrc)) cpSync(jsonSrc, join(BACKUP_DIR, 'sword_px.json'));
    console.log(`📦 Backup guardado en: ${BACKUP_DIR}`);
  }

  // 2) Generar todas las animaciones (claves canónicas del engine)
  const allAnims = {
    view8: genView8(),
    idle: genIdle(),
    walk: genWalk(),
    run: genRun(),
    jump: genJump(),
    dodge: genDodge(),
    attack: genAttack(),
    combo: genCombo(),
    counter: genCounter(),
    kick: genKick(),
    air: genAir(),
    sp_circle: genSpCircle(),
    sp_cross: genSpCross(),
    sp_ki: genSpCircle().map(f => ({ ...f, png: tintCanvas(f.png, [160, 140, 160, 255]) })),
    sp_tele: genSpCross().map(f => ({ ...f, png: tintCanvas(f.png, [200, 180, 220, 255]) })),
    ultimate: genUltimate(),
    fx: [],
    hurt: genHurt(),
    crouch: genCrouch(),
    aura: genAura(),
    down1: genDown('down1'),
    down2: genDown('down2'),
    hurt_light: genHurt('light'),
    hurt_medium: genHurt('medium'),
    hurt_heavy: genHurt('heavy'),
    block_start: genBlock('block_start'),
    block_hold: genBlock('block_hold'),
    block_break: genBlock('block_break'),
    getup_fast: genGetup('getup_fast'),
    getup_slow: genGetup('getup_slow'),
    dash: genDash(),
  };
  // fx frames (impacto carmesí)
  for (let i = 0; i < 8; i++) {
    const w = 16, h = 100;
    const png = newCanvas(w, h);
    const cx = Math.floor(w / 2);
    drawRect(png, cx - 2, 40 + i * 8, 4, 10, [212, 20, 30, 200]);
    drawRect(png, cx - 1, 40 + i * 8, 2, 6, [255, 255, 224, 220]);
    allAnims.fx.push({ png: applyBlasphemousShading(png, { vignette: false }), ax: cx, ay: 99 });
  }

  // 3) Empaquetar en atlas (máx 2048px de ancho, filas múltiples)
  const MAX_W = 2048;
  const atlas = new PNG({ width: MAX_W, height: 4096 }); // altura suficiente, se recorta al final
  let cursorX = 0, cursorY = 0, rowH = 0, maxY = 0;
  const meta = {};
  const order = Object.keys(allAnims);

  for (const key of order) {
    const frames = allAnims[key];
    const arr = [];
    for (const f of frames) {
      const fw = f.png.width, fh = f.png.height;
      if (cursorX + fw > MAX_W) {
        cursorX = 0;
        cursorY += rowH;
        rowH = 0;
      }
      if (fh > rowH) rowH = fh;
      blit(atlas, f.png, cursorX, cursorY);
      arr.push({ x: cursorX, y: cursorY, w: fw, h: fh, ax: f.ax, ay: f.ay });
      cursorX += fw + 1;
    }
    meta[key] = arr;
    maxY = Math.max(maxY, cursorY + rowH);
  }

  // Recortar atlas a la altura real usada
  const finalAtlas = new PNG({ width: MAX_W, height: maxY });
  for (let y = 0; y < maxY; y++)
    for (let x = 0; x < MAX_W; x++) {
      const i = (y * MAX_W + x) * 4;
      const j = (y * MAX_W + x) * 4;
      finalAtlas.data[j] = atlas.data[i];
      finalAtlas.data[j + 1] = atlas.data[i + 1];
      finalAtlas.data[j + 2] = atlas.data[i + 2];
      finalAtlas.data[j + 3] = atlas.data[i + 3];
    }

  // 4) Escribir PNG y JSON
  const pngBuffer = PNG.sync.write(finalAtlas);
  mkdirSync(ASSETS_DIR, { recursive: true });
  writeFileSync(join(ASSETS_DIR, 'sword_px.png'), pngBuffer);
  writeFileSync(join(ASSETS_DIR, 'sword_px.json'), JSON.stringify(meta, null, 2));

  console.log(`✅ sword_px.png: ${MAX_W}x${maxY}`);
  console.log(`✅ sword_px.json: ${Object.keys(meta).length} animaciones`);
  console.log('   Claves:', Object.keys(meta).join(', '));
  console.log('🎨 Estilo Blasphemous aplicado (rim carmesí, sombras, vignette)');
}

main().catch(err => {
  console.error('❌ Error generando sprites:', err);
  process.exit(1);
});
