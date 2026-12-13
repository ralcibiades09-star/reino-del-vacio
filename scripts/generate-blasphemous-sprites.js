#!/usr/bin/env node
/**
 * Generador de SPRITESHEETS estilo Blasphemous para los 4 personajes
 * ========================================================================
 * Genera pixel art articulado con frames reales (sin deformación artificial):
 * - idle: 6 frames (respiración torso, cabeza, brazos, ondeo capa)
 * - walk: 8 frames (ciclo completo piernas, brazos, capa)
 * - run: 8 frames (ciclo rápido)
 * - jump/fall: 4 frames (subida, apex, caída, aterrizaje)
 * - attack (P): 8 frames (anticipación 3, impacto 2, recuperación 3)
 * - combo (P2): 8 frames
 * - counter/special (K): 8 frames
 * - air (A): 6 frames
 * - ultimate (U): 10 frames (carga 4, release 3, recovery 3)
 * - dash/dodge: 4 frames
 * - hurt_light/medium/heavy: 3/4/5 frames
 * - block_start/hold/break: 2/4/4 frames
 * - getup_fast/slow: 3/5 frames
 * - crouch/down1/down2: 2/2/2 frames
 * - aura: 4 frames
 * - view8: 8 frames
 *
 * Cada personaje tiene silueta, paleta y proporciones únicas.
 * Backup automático en .backup-sprites/blasfemic-<timestamp>/
 */

import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from 'fs';
import { PNG } from 'pngjs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ASSETS_DIR = join(ROOT, 'public/assets');
const BACKUP_DIR = join(ROOT, '.backup-sprites', `blasfemic-${Date.now()}`);

const CHARACTERS = ['sword', 'archer', 'fan', 'chain'];
const MAX_ATLAS_WIDTH = 2048;
const BASE_H = 48;
const SCALE = 1;

// ============================================================================
// PALETAS BLASPHEMOUS POR PERSONAJE
// ============================================================================
const PALETTES = {
  sword: {
    // Samurái del Vacío: armadura gótica, máscara hannya, katana carmesí, capa oscura
    boneWhite:   [255, 243, 160, 255],   // #fff3a0
    crimson:     [212, 20, 30, 255],     // #d4141e
    crimsonDark: [139, 10, 18, 255],     // #8b0a12
    bloodBlack:  [58, 5, 8, 255],        // #3a0508
    armorDark:   [26, 10, 21, 255],      // #1a0a15
    armorMid:    [61, 26, 46, 255],      // #3d1a2e
    armorLight:  [90, 42, 66, 255],      // #5a2a42
    skinPale:    [240, 220, 224, 255],   // #f0dce0
    skinShadow:  [170, 140, 150, 255],   // #aa8c96
    maskDark:    [10, 5, 21, 255],       // #0a0515
    maskMid:     [26, 15, 42, 255],      // #1a0f2a
    cloakDark:   [13, 5, 18, 255],       // #0d0512
    cloakMid:    [26, 10, 32, 255],      // #1a0a20
    rimCrimson:  [255, 60, 70, 220],     // #ff3c46
    rimBone:     [255, 255, 224, 160],   // #ffffe0
    shadow:      [5, 2, 8, 255],         // #050208
    metal:       [160, 140, 160, 255],   // #a08ca0
    metalEdge:   [210, 200, 210, 255],   // #d2c8d2
  },
  archer: {
    // Arquera Penitente: tonos óseos, naranja quemado, hueso, cuero oscuro
    boneWhite:   [255, 243, 160, 255],
    crimson:     [255, 107, 58, 255],    // #ff6b3a
    crimsonDark: [200, 51, 10, 255],     // #c8330a
    bloodBlack:  [90, 18, 5, 255],       // #5a1205
    armorDark:   [30, 15, 10, 255],      // cuero oscuro
    armorMid:    [80, 40, 25, 255],      // cuero medio
    armorLight:  [140, 80, 50, 255],     // cuero claro
    skinPale:    [255, 232, 208, 255],   // #ffe8d0
    skinShadow:  [200, 160, 140, 255],
    maskDark:    [40, 20, 10, 255],
    maskMid:     [80, 40, 20, 255],
    cloakDark:   [20, 10, 5, 255],
    cloakMid:    [50, 25, 15, 255],
    rimCrimson:  [255, 140, 80, 220],
    rimBone:     [255, 255, 224, 160],
    shadow:      [5, 2, 1, 255],
    metal:       [180, 120, 80, 255],
    metalEdge:   [255, 200, 160, 255],
  },
  fan: {
    // Danzante de Sedas: rosa carmesí, blanco hueso, púrpura oscuro, seda
    boneWhite:   [255, 243, 160, 255],
    crimson:     [212, 20, 30, 255],     // #d4141e
    crimsonDark: [139, 10, 18, 255],     // #8b0a12
    bloodBlack:  [58, 5, 8, 255],        // #3a0508
    armorDark:   [30, 5, 25, 255],       // púrpura muy oscuro
    armorMid:    [80, 20, 60, 255],      // púrpura medio
    armorLight:  [140, 50, 100, 255],    // púrpura claro
    skinPale:    [255, 232, 240, 255],   // #ffe8f0
    skinShadow:  [200, 160, 180, 255],
    maskDark:    [15, 5, 20, 255],
    maskMid:     [40, 15, 50, 255],
    cloakDark:   [20, 5, 30, 255],
    cloakMid:    [50, 15, 60, 255],
    rimCrimson:  [255, 80, 120, 220],
    rimBone:     [255, 255, 224, 160],
    shadow:      [5, 1, 8, 255],
    metal:       [180, 100, 160, 255],
    metalEdge:   [255, 200, 230, 255],
  },
  chain: {
    // Flagelante de Cadenas: dorado viejo, ocre, marrón cuero, hierro oxidado
    boneWhite:   [255, 243, 160, 255],
    crimson:     [224, 154, 0, 255],     // #e09a00
    crimsonDark: [139, 90, 0, 255],      // #8b5a00
    bloodBlack:  [58, 26, 0, 255],       // #3a1a00
    armorDark:   [40, 30, 10, 255],      // cuero viejo
    armorMid:    [100, 75, 30, 255],     // cuero medio
    armorLight:  [160, 120, 50, 255],    // cuero claro
    skinPale:    [255, 235, 200, 255],
    skinShadow:  [200, 170, 140, 255],
    maskDark:    [30, 20, 5, 255],
    maskMid:     [60, 40, 15, 255],
    cloakDark:   [25, 15, 5, 255],
    cloakMid:    [55, 35, 15, 255],
    rimCrimson:  [255, 200, 60, 220],
    rimBone:     [255, 255, 224, 160],
    shadow:      [8, 4, 1, 255],
    metal:       [140, 110, 60, 255],
    metalEdge:   [220, 180, 100, 255],
  }
};

// ============================================================================
// CONFIGURACIÓN DE SILUETAS POR PERSONAJE
// ============================================================================
const SILHOUETTES = {
  sword: {
    // Samurái: armadura pesada, katana, capa larga, máscara hannya
    bodyWidth: 14, bodyHeight: 16,
    legWidth: 6, legHeight: 16,
    armWidth: 5, armHeight: 12,
    headWidth: 10, headHeight: 9,
    cloakWidth: 20, cloakHeight: 18,
    weapon: 'katana', // katana larga
    weaponLength: 28,
    stance: 'wide', // postura ancha, peso bajo
    cloakFlow: 1.0, // mucha tela
  },
  archer: {
    // Arquera: esbelta, arco largo, capa media, capucha
    bodyWidth: 12, bodyHeight: 15,
    legWidth: 5, legHeight: 17,
    armWidth: 4, armHeight: 13,
    headWidth: 9, headHeight: 8,
    cloakWidth: 16, cloakHeight: 15,
    weapon: 'bow', // arco
    weaponLength: 24,
    stance: 'narrow', // postura estrecha, ágil
    cloakFlow: 0.6,
  },
  fan: {
    // Danzante: muy esbelta, abanicos, mucha tela (sedas), movimiento fluido
    bodyWidth: 10, bodyHeight: 14,
    legWidth: 4, legHeight: 15,
    armWidth: 4, armHeight: 14,
    headWidth: 8, headHeight: 8,
    cloakWidth: 22, cloakHeight: 20, // mucha tela
    weapon: 'fan', // abanico
    weaponLength: 18,
    stance: 'dance', // postura de baile
    cloakFlow: 1.5, // máxima tela
  },
  chain: {
    // Flagelante: ancho, pesado, cadenas, armadura de cuero/planchas
    bodyWidth: 16, bodyHeight: 17,
    legWidth: 7, legHeight: 15,
    armWidth: 6, armHeight: 12,
    headWidth: 11, headHeight: 9,
    cloakWidth: 14, cloakHeight: 14, // menos tela, más cadenas
    weapon: 'chain', // cadena con peso
    weaponLength: 30,
    stance: 'heavy', // muy pesado
    cloakFlow: 0.3,
  }
};

// ============================================================================
// UTILIDADES DE DIBUJO
// ============================================================================
function newCanvas(w, h) {
  return new PNG({ width: w, height: h });
}

function cloneCanvas(src) {
  const dst = new PNG({ width: src.width, height: src.height });
  dst.data = Buffer.from(src.data);
  return dst;
}

function setPixel(png, x, y, c) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (y * png.width + x) * 4;
  png.data[i] = c[0];
  png.data[i + 1] = c[1];
  png.data[i + 2] = c[2];
  png.data[i + 3] = c[3];
}

function alphaBlend(dst, src) {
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

function drawEllipse(png, cx, cy, rx, ry, c, filled = true) {
  for (let yy = -ry; yy <= ry; yy++) {
    for (let xx = -rx; xx <= rx; xx++) {
      if (xx * xx / (rx * rx) + yy * yy / (ry * ry) <= 1) {
        drawPixel(png, cx + xx, cy + yy, c);
      }
    }
  }
}

// ============================================================================
// SOMBREADO ESTILO BLASPHEMOUS
// ============================================================================
function applyBlasphemousShading(png, palette) {
  const w = png.width;
  const h = png.height;
  const out = cloneCanvas(png);

  const rimColor = palette.rimCrimson;
  const shadowColor = palette.shadow;

  // Paso 1: rim light + sombra interna
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const a = png.data[i + 3];
      if (a === 0) continue;

      let rimAmt = 0;
      // borde superior
      if (y > 0 && png.data[((y - 1) * w + x) * 4 + 3] === 0) rimAmt += 0.5;
      // borde derecho
      if (x < w - 1 && png.data[(y * w + (x + 1)) * 4 + 3] === 0) rimAmt += 0.5;
      // esquina arriba-derecha
      if (y > 0 && x < w - 1 && png.data[((y - 1) * w + (x + 1)) * 4 + 3] === 0) rimAmt += 0.3;

      if (rimAmt > 0) {
        const strength = Math.min(1, rimAmt) * 0.55;
        out.data[i] = Math.min(255, png.data[i] + (rimColor[0] - png.data[i]) * strength);
        out.data[i + 1] = Math.min(255, png.data[i + 1] + (rimColor[1] - png.data[i + 1]) * strength);
        out.data[i + 2] = Math.min(255, png.data[i + 2] + (rimColor[2] - png.data[i + 2]) * strength);
      }

      // Sombra interna en esquina inferior-izquierda (volumen gótico)
      if (x < w * 0.35 && y > h * 0.55 && a > 100) {
        const s = 0.35;
        out.data[i] = Math.max(0, png.data[i] - 45 * s);
        out.data[i + 1] = Math.max(0, png.data[i + 1] - 35 * s);
        out.data[i + 2] = Math.max(0, png.data[i + 2] - 55 * s);
      }
    }
  }

  // Paso 2: vignette en esquinas
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const dx = Math.abs(x - w / 2) / (w / 2);
      const dy = Math.abs(y - h / 2) / (h / 2);
      const v = Math.min(1, (dx + dy) / 1.6);
      if (v > 0.5) {
        const s = (v - 0.5) * 0.45;
        out.data[i] = Math.max(0, out.data[i] - 60 * s);
        out.data[i + 1] = Math.max(0, out.data[i + 1] - 40 * s);
        out.data[i + 2] = Math.max(0, out.data[i + 2] - 70 * s);
      }
    }
  }

  return out;
}

// ============================================================================
// DIBUJO DE PERSONAJES BASE (un frame "modelo")
// ============================================================================
function drawCharacterBase(cls, opts = {}) {
  const P = PALETTES[cls];
  const S = SILHOUETTES[cls];
  const frameW = 48;
  const frameH = 48;
  
  const {
    stance = 'idle',
    frameIdx = 0,
    totalFrames = 1,
    breathing = 0,      // 0-1 ciclo de respiración
    walkCycle = 0,      // 0-1 ciclo de caminar
    attackPhase = 0,    // 0=anticipation, 1=active, 2=recovery
    jumpPhase = 0,      // 0=up, 1=apex, 2=fall, 3=land
    hurtType = 'none',  // none, light, medium, heavy
    blockPhase = 0,     // 0=start, 1=hold
    dashPhase = 0,      // 0-1 dash
    crouch = false,
    faceRight = true,
    weaponOut = false,
    special = false,
  } = opts;

  const body = new PNG({ width: frameW, height: frameH });
  const cx = Math.floor(frameW / 2);
  const ground = frameH - 2;

  // ============================================================
  // ANIMACIONES PROCEDURALES POR ESTADO
  // ============================================================
  
  // --- CÁLCULOS DE OFFSETS DINÁMICOS ---
  const breathOffset = Math.sin(breathing * Math.PI * 2) * 0.5; // torso sube/baja 0.5px
  const breathHead = Math.sin(breathing * Math.PI * 2 + 0.5) * 0.3; // cabeza desfase
  const breathArms = Math.sin(breathing * Math.PI * 2 + 1.0) * 0.4; // brazos
  
  const walkLeg = Math.sin(walkCycle * Math.PI * 2);
  const walkArm = -Math.sin(walkCycle * Math.PI * 2); // brazos opuestos a piernas
  const walkBody = Math.sin(walkCycle * Math.PI * 2 + 0.3) * 0.3; // balanceo torso
  const walkHead = Math.sin(walkCycle * Math.PI * 2 + 0.8) * 0.2;
  const walkCloak = Math.sin(walkCycle * Math.PI * 2 + 1.2) * S.cloakFlow * 1.5;

  const attackAnticipation = attackPhase === 0 ? 1 : 0;
  const attackActive = attackPhase === 1 ? 1 : 0;
  const attackRecovery = attackPhase === 2 ? 1 : 0;

  const jumpUp = jumpPhase === 0 ? 1 : 0;
  const jumpApex = jumpPhase === 1 ? 1 : 0;
  const jumpFall = jumpPhase === 2 ? 1 : 0;
  const jumpLand = jumpPhase === 3 ? 1 : 0;

  const dashSpeed = dashPhase;

  // ============================================================
  // 1. SOMBRA AL SUELO
  // ============================================================
  if (hurtType === 'none') {
    const shadowW = Math.round(S.bodyWidth * 0.8);
    drawEllipse(body, cx, ground + 1, shadowW, 1.5, P.shadow, true);
  }

  // ============================================================
  // 2. CAPA (dibujada ANTES del cuerpo para que quede detrás)
  // ============================================================
  const cloakBaseX = cx - Math.floor(S.cloakWidth / 2);
  const cloakBaseY = ground - S.legHeight - S.bodyHeight + 4;
  
  // Offset de capa por animación
  let cloakOffsetX = 0;
  let cloakOffsetY = 0;
  let cloakFlare = 0;
  
  if (stance === 'walk' || stance === 'run') {
    cloakOffsetX = -walkCloak * (faceRight ? 1 : -1) * 0.5;
    cloakOffsetY = Math.abs(walkCloak) * 0.3;
    cloakFlare = Math.abs(walkCloak) * 0.5;
  } else if (stance === 'idle') {
    cloakOffsetX = Math.sin(breathing * Math.PI * 2 + 2) * S.cloakFlow * 0.8;
    cloakOffsetY = Math.cos(breathing * Math.PI * 2 + 2) * 0.3;
  } else if (attackPhase === 0) { // anticipación
    cloakOffsetX = -attackAnticipation * 2 * (faceRight ? 1 : -1);
    cloakOffsetY = -1;
  } else if (attackPhase === 1) { // impacto
    cloakOffsetX = attackActive * 4 * (faceRight ? 1 : -1);
    cloakOffsetY = 1;
    cloakFlare = 2;
  } else if (dashPhase > 0) {
    cloakOffsetX = -dashSpeed * 6 * (faceRight ? 1 : -1);
    cloakOffsetY = dashSpeed * 1;
    cloakFlare = dashSpeed * 2;
  } else if (jumpPhase > 0) {
    cloakOffsetY = -jumpUp * 3 - jumpApex * 2 + jumpFall * 1;
    cloakFlare = jumpUp ? 2 : jumpFall ? 1 : 0;
  } else if (hurtType !== 'none') {
    cloakOffsetX = (hurtType === 'heavy' ? 4 : hurtType === 'medium' ? 2 : 1) * (faceRight ? -1 : 1);
    cloakOffsetY = hurtType === 'heavy' ? 2 : 1;
    cloakFlare = hurtType === 'heavy' ? 3 : hurtType === 'medium' ? 1 : 0;
  }

  // Dibujar capa con forma dinámica
  const cloakW = S.cloakWidth + Math.round(cloakFlare);
  const cloakH = S.cloakHeight;
  const cloakX = cloakBaseX + Math.round(cloakOffsetX);
  const cloakY = cloakBaseY + Math.round(cloakOffsetY);
  
  // Capa base oscura
  drawEllipse(body, cloakX + cloakW/2, cloakY + cloakH/2, cloakW/2, cloakH/2, P.cloakDark, true);
  // Capa media
  drawEllipse(body, cloakX + cloakW/2, cloakY + cloakH/2, cloakW/2 - 1, cloakH/2 - 1, P.cloakMid, true);
  // Borde carmesí/acento
  if (cloakFlare > 0.5) {
    drawEllipse(body, cloakX + cloakW/2, cloakY, cloakW/2, 1, P.crimson, false);
  }

  // ============================================================
  // 3. PIERNAS
  // ============================================================
  const legW = S.legWidth;
  const legH = S.legHeight;
  const legY = crouch ? ground - legH + 4 : ground - legH;
  
  // Offsets de piernas por animación
  let leftLegX = 0, rightLegX = 0;
  let leftLegY = 0, rightLegY = 0;
  let leftLegRot = 0, rightLegRot = 0;

  if (stance === 'walk' || stance === 'run') {
    const speed = stance === 'run' ? 1.5 : 1.0;
    leftLegX = Math.round(walkLeg * 3 * speed);
    rightLegX = Math.round(-walkLeg * 3 * speed);
    leftLegY = Math.round(Math.max(0, walkLeg) * 2);
    rightLegY = Math.round(Math.max(0, -walkLeg) * 2);
  } else if (stance === 'idle') {
    leftLegX = Math.round(Math.sin(breathing * Math.PI * 2) * 0.3);
    rightLegX = Math.round(-Math.sin(breathing * Math.PI * 2) * 0.3);
  } else if (jumpUp) {
    leftLegX = -2; rightLegX = 2;
    leftLegY = -3; rightLegY = -3;
  } else if (jumpApex) {
    leftLegX = -1; rightLegX = 1;
    leftLegY = -2; rightLegY = -2;
  } else if (jumpFall) {
    leftLegX = 1; rightLegX = -1;
    leftLegY = 1; rightLegY = 1;
  } else if (jumpLand) {
    leftLegX = -3; rightLegX = 3;
    leftLegY = 4; rightLegY = 4; // squash
  } else if (dashPhase > 0) {
    leftLegX = Math.round(-dashSpeed * 4 * (faceRight ? 1 : -1));
    rightLegX = Math.round(dashSpeed * 4 * (faceRight ? 1 : -1));
    leftLegY = Math.round(dashSpeed * 1);
    rightLegY = Math.round(dashSpeed * 1);
  } else if (attackPhase === 0) { // anticipación - peso atrás
    leftLegX = faceRight ? -1 : 1;
    rightLegX = faceRight ? 1 : -1;
  } else if (attackPhase === 1) { // impacto - paso adelante
    leftLegX = faceRight ? 2 : -2;
    rightLegX = faceRight ? -2 : 2;
  } else if (crouch) {
    leftLegX = -2; rightLegX = 2;
    leftLegY = 3; rightLegY = 3;
  } else if (hurtType === 'heavy') {
    leftLegX = 4; rightLegX = -4;
    leftLegY = 2; rightLegY = 2;
  } else if (hurtType === 'medium') {
    leftLegX = 2; rightLegX = -2;
    leftLegY = 1; rightLegY = 1;
  }

  // Pierna izquierda (más atrás en perspectiva)
  const leftLegCx = cx - legW - 1 + leftLegX;
  const leftLegCy = legY + leftLegY;
  drawRect(body, leftLegCx - Math.floor(legW/2), leftLegCy, legW, legH, P.armorDark);
  drawRect(body, leftLegCx - Math.floor(legW/2), leftLegCy, 2, legH, P.armorMid);
  drawRect(body, leftLegCx + Math.floor(legW/2) - 2, leftLegCy, 2, legH, P.armorLight);
  // Pie
  drawRect(body, leftLegCx - Math.floor(legW/2) - 1, leftLegCy + legH - 2, legW + 2, 2, P.armorMid);

  // Pierna derecha (más adelante)
  const rightLegCx = cx + legW + 1 + rightLegX;
  const rightLegCy = legY + rightLegY;
  drawRect(body, rightLegCx - Math.floor(legW/2), rightLegCy, legW, legH, P.armorDark);
  drawRect(body, rightLegCx - Math.floor(legW/2), rightLegCy, 2, legH, P.armorMid);
  drawRect(body, rightLegCx + Math.floor(legW/2) - 2, rightLegCy, 2, legH, P.armorLight);
  drawRect(body, rightLegCx - Math.floor(legW/2) - 1, rightLegCy + legH - 2, legW + 2, 2, P.armorMid);

  // ============================================================
  // 4. TORSO
  // ============================================================
  const bodyW = S.bodyWidth;
  const bodyH = S.bodyHeight;
  const bodyY = crouch ? legY - 2 : ground - legH - bodyH + Math.round(breathOffset);
  const bodyX = cx + Math.round(walkBody * 2);
  
  drawRect(body, bodyX - Math.floor(bodyW/2), bodyY, bodyW, bodyH, P.armorDark);
  // Pechera
  drawRect(body, bodyX - Math.floor(bodyW/2) + 2, bodyY + 2, bodyW - 4, bodyH - 4, P.armorMid);
  // Detalle central (carmesí/acento)
  drawRect(body, bodyX - 1, bodyY + 4, 2, 4, P.crimson);
  // Hombros
  const shoulderY = bodyY - 2;
  drawRect(body, bodyX - Math.floor(bodyW/2) - 3, shoulderY, 5, 6, P.armorMid);
  drawRect(body, bodyX + Math.floor(bodyW/2) - 2, shoulderY, 5, 6, P.armorMid);

  // ============================================================
  // 5. BRAZOS
  // ============================================================
  const armW = S.armWidth;
  const armH = S.armHeight;
  const armBaseY = bodyY + 3 + Math.round(breathArms * 0.5);
  
  let leftArmX = 0, leftArmY = 0, leftArmRot = 0;
  let rightArmX = 0, rightArmY = 0, rightArmRot = 0;
  let weaponAngle = 0;

  // Cálculo de brazos por estado
  if (stance === 'walk' || stance === 'run') {
    const speed = stance === 'run' ? 1.5 : 1.0;
    leftArmX = Math.round(walkArm * 4 * speed);
    leftArmY = Math.round(Math.max(0, walkArm) * 1);
    rightArmX = Math.round(-walkArm * 4 * speed);
    rightArmY = Math.round(Math.max(0, -walkArm) * 1);
  } else if (stance === 'idle') {
    leftArmX = Math.round(Math.sin(breathing * Math.PI * 2 + 1) * 0.5);
    leftArmY = Math.round(Math.cos(breathing * Math.PI * 2 + 1) * 0.3);
    rightArmX = Math.round(-Math.sin(breathing * Math.PI * 2 + 1) * 0.5);
    rightArmY = Math.round(-Math.cos(breathing * Math.PI * 2 + 1) * 0.3);
  } else if (attackPhase === 0) { // anticipación - carga atrás
    if (S.weapon === 'katana' || S.weapon === 'chain') {
      rightArmX = faceRight ? -6 : 6;
      rightArmY = -4;
      rightArmRot = faceRight ? -0.8 : 0.8;
      weaponAngle = faceRight ? -0.5 : Math.PI + 0.5;
    } else if (S.weapon === 'bow') {
      leftArmX = faceRight ? -4 : 4;
      leftArmY = -2;
      rightArmX = faceRight ? 4 : -4;
      rightArmY = -2;
    } else if (S.weapon === 'fan') {
      rightArmX = faceRight ? -4 : 4;
      rightArmY = -3;
      leftArmX = faceRight ? 3 : -3;
      leftArmY = -1;
    }
  } else if (attackPhase === 1) { // impacto - extendido
    if (S.weapon === 'katana') {
      rightArmX = faceRight ? 10 : -10;
      rightArmY = 0;
      rightArmRot = 0;
      weaponAngle = faceRight ? 0 : Math.PI;
    } else if (S.weapon === 'bow') {
      leftArmX = faceRight ? -6 : 6;
      leftArmY = -3;
      rightArmX = faceRight ? 8 : -8;
      rightArmY = -1;
    } else if (S.weapon === 'fan') {
      rightArmX = faceRight ? 8 : -8;
      rightArmY = -1;
      leftArmX = faceRight ? -2 : 2;
      leftArmY = 1;
    } else if (S.weapon === 'chain') {
      rightArmX = faceRight ? 12 : -12;
      rightArmY = 2;
      weaponAngle = faceRight ? 0.3 : Math.PI - 0.3;
    }
  } else if (attackPhase === 2) { // recuperación
    rightArmX = faceRight ? 4 : -4;
    rightArmY = -2;
    leftArmX = faceRight ? -2 : 2;
    leftArmY = 0;
  } else if (jumpUp) {
    leftArmX = -3; leftArmY = -5;
    rightArmX = 3; rightArmY = -5;
  } else if (jumpApex) {
    leftArmX = -2; leftArmY = -3;
    rightArmX = 2; rightArmY = -3;
  } else if (jumpFall) {
    leftArmX = 2; leftArmY = 1;
    rightArmX = -2; rightArmY = 1;
  } else if (jumpLand) {
    leftArmX = -4; leftArmY = 3;
    rightArmX = 4; rightArmY = 3;
  } else if (dashPhase > 0) {
    leftArmX = Math.round(-dashSpeed * 3 * (faceRight ? 1 : -1));
    leftArmY = Math.round(dashSpeed * 1);
    rightArmX = Math.round(dashSpeed * 3 * (faceRight ? 1 : -1));
    rightArmY = Math.round(dashSpeed * 1);
  } else if (hurtType === 'heavy') {
    leftArmX = 6; leftArmY = 2;
    rightArmX = -6; rightArmY = 2;
  } else if (hurtType === 'medium') {
    leftArmX = 3; leftArmY = 1;
    rightArmX = -3; rightArmY = 1;
  } else if (blockPhase === 0 || blockPhase === 1) {
    leftArmX = faceRight ? -4 : 4;
    leftArmY = -2;
    rightArmX = faceRight ? -2 : 2;
    rightArmY = -3;
  } else if (crouch) {
    leftArmX = -3; leftArmY = 2;
    rightArmX = 3; rightArmY = 2;
  }

  // Brazo izquierdo
  const leftArmCx = bodyX - Math.floor(bodyW/2) - armW + leftArmX;
  const leftArmCy = armBaseY + leftArmY;
  drawRect(body, leftArmCx - Math.floor(armW/2), leftArmCy, armW, armH, P.armorDark);
  drawRect(body, leftArmCx - Math.floor(armW/2), leftArmCy + armH - 2, armW, 2, P.armorLight); // puño

  // Brazo derecho
  const rightArmCx = bodyX + Math.floor(bodyW/2) + rightArmX;
  const rightArmCy = armBaseY + rightArmY;
  drawRect(body, rightArmCx - Math.floor(armW/2), rightArmCy, armW, armH, P.armorDark);
  drawRect(body, rightArmCx + Math.floor(armW/2) - 2, rightArmCy + armH - 2, 2, 2, P.armorLight);

  // ============================================================
  // 6. CABEZA / MÁSCARA
  // ============================================================
  const headW = S.headWidth;
  const headH = S.headHeight;
  const headY = bodyY - headH + 2 + Math.round(breathHead * 0.5) + Math.round(walkHead * 1);
  const headX = cx - Math.floor(headW/2) + Math.round(walkBody);
  
  drawRect(body, headX, headY, headW, headH, P.maskDark);
  drawRect(body, headX + 1, headY + 1, headW - 2, headH - 2, P.maskMid);
  // Ojos carmesí
  drawPixel(body, headX + 2, headY + 2, P.crimson);
  drawPixel(body, headX + headW - 3, headY + 2, P.crimson);
  // Detalle superior (cuernos/hannya/kasa)
  if (cls === 'sword') {
    drawRect(body, headX + Math.floor(headW/2) - 1, headY - 3, 2, 3, P.maskDark);
    drawPixel(body, headX + Math.floor(headW/2) - 1, headY - 3, P.crimson);
    drawPixel(body, headX + Math.floor(headW/2), headY - 3, P.crimson);
  } else if (cls === 'archer') {
    drawRect(body, headX - 1, headY - 2, headW + 2, 2, P.armorMid); // capucha
  } else if (cls === 'fan') {
    drawRect(body, headX - 1, headY - 2, headW + 2, 2, P.armorMid); // adorno
    drawPixel(body, headX + Math.floor(headW/2), headY - 2, P.crimson);
  } else if (cls === 'chain') {
    drawRect(body, headX, headY - 2, headW, 2, P.metal); // banda/casco
  }

  // ============================================================
  // 7. ARMA
  // ============================================================
  if (weaponOut || attackPhase > 0 || stance === 'dash') {
    const weaponCx = rightArmCx + Math.floor(armW/2);
    const weaponCy = rightArmCy + Math.floor(armH/2);
    const bladeLen = S.weaponLength;
    
    if (S.weapon === 'katana') {
      // Katana
      const angle = weaponAngle || (faceRight ? 0 : Math.PI);
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      // Funda/hoja
      for (let i = 0; i < bladeLen; i++) {
        const xx = Math.round(weaponCx + dx * i);
        const yy = Math.round(weaponCy + dy * i);
        if (i < 4) {
          // Empuñadura
          drawRect(body, xx - 2, yy - 1, 4, 2, P.armorMid);
          drawRect(body, xx - 1, yy, 2, 1, P.metal);
        } else if (i < 6) {
          // Tsuba
          drawRect(body, xx - 3, yy - 2, 6, 2, P.metal);
        } else {
          // Hoja
          drawPixel(body, xx, yy, P.bloodBlack);
          drawPixel(body, xx, yy - 1, P.crimson);
          if (i < 8) drawPixel(body, xx, yy - 1, P.rimCrimson); // brillo punta
        }
      }
    } else if (S.weapon === 'bow') {
      // Arco curvado
      for (let i = 0; i < bladeLen; i++) {
        const t = i / bladeLen;
        const curve = Math.sin(t * Math.PI) * 6;
        const xx = Math.round(weaponCx + (faceRight ? 1 : -1) * i * 0.8);
        const yy = Math.round(weaponCy - curve);
        drawPixel(body, xx, yy, P.armorDark);
        drawPixel(body, xx, yy - 1, P.armorMid);
      }
      // Cuerda
      if (attackPhase === 0) {
        for (let i = 0; i < bladeLen * 0.8; i++) {
          const xx = Math.round(weaponCx + (faceRight ? 1 : -1) * i * 0.9);
          const yy = Math.round(weaponCy);
          drawPixel(body, xx, yy, P.boneWhite);
        }
      }
    } else if (S.weapon === 'fan') {
      // Abanico abierto en impacto, cerrado en anticipación
      const open = attackPhase === 1 || attackPhase === 2;
      if (open) {
        for (let f = -3; f <= 3; f++) {
          const angle = f * 0.3;
          const dx = Math.cos(angle) * 10;
          const dy = Math.sin(angle) * 10;
          drawLine(body, weaponCx, weaponCy, 
            Math.round(weaponCx + dx * (faceRight ? 1 : -1)), 
            Math.round(weaponCy + dy), P.armorMid);
        }
        // Tela del abanico
        for (let f = -2; f <= 2; f++) {
          const angle = f * 0.3;
          const dx = Math.cos(angle) * 8;
          const dy = Math.sin(angle) * 8;
          for (let i = 0; i < 8; i++) {
            const xx = Math.round(weaponCx + dx * i / 8 * (faceRight ? 1 : -1));
            const yy = Math.round(weaponCy + dy * i / 8);
            drawPixel(body, xx, yy, P.crimson);
            drawPixel(body, xx, yy - 1, P.rimCrimson);
          }
        }
      } else {
        // Cerrado
        drawRect(body, weaponCx - 1, weaponCy - 8, 2, 16, P.armorDark);
        drawRect(body, weaponCx, weaponCy - 8, 1, 16, P.crimson);
      }
    } else if (S.weapon === 'chain') {
      // Cadena con peso al final
      const segments = 8;
      for (let i = 0; i < segments; i++) {
        const t = i / segments;
        const swing = Math.sin(attackPhase * Math.PI + t * Math.PI) * 4 * (1 - t);
        const xx = Math.round(weaponCx + (faceRight ? 1 : -1) * i * 3 + swing);
        const yy = Math.round(weaponCy + t * 6);
        // Eslabón
        drawRect(body, xx - 2, yy - 1, 4, 2, P.metal);
        drawPixel(body, xx, yy, P.metalEdge);
      }
      // Peso final
      const lastX = Math.round(weaponCx + (faceRight ? 1 : -1) * segments * 3);
      const lastY = Math.round(weaponCy + 6);
      drawRect(body, lastX - 3, lastY - 3, 6, 6, P.bloodBlack);
      drawRect(body, lastX - 2, lastY - 2, 4, 4, P.crimsonDark);
    }
  } else if (cls === 'sword') {
    // Katana en vaina
    const scabbardX = bodyX + Math.floor(bodyW/2) + 3;
    const scabbardY = bodyY + 6;
    drawRect(body, scabbardX, scabbardY, 4, 12, P.bloodBlack);
    drawRect(body, scabbardX, scabbardY, 2, 12, P.armorMid);
    drawRect(body, scabbardX + 3, scabbardY, 1, 12, P.metal);
  } else if (cls === 'archer') {
    // Arco en espalda
    const bowX = bodyX - Math.floor(bodyW/2) - 5;
    const bowY = bodyY + 2;
    for (let i = 0; i < 12; i++) {
      const curve = Math.sin(i / 12 * Math.PI) * 3;
      drawPixel(body, Math.round(bowX - curve), bowY + i, P.armorDark);
    }
  } else if (cls === 'fan') {
    // Abanico en cintura
    drawRect(body, bodyX + Math.floor(bodyW/2) + 1, bodyY + 8, 2, 10, P.armorDark);
    drawRect(body, bodyX + Math.floor(bodyW/2) + 2, bodyY + 8, 1, 10, P.crimson);
  } else if (cls === 'chain') {
    // Cadena enrollada en cintura
    for (let i = 0; i < 3; i++) {
      drawEllipse(body, bodyX + Math.floor(bodyW/2) + 4, bodyY + 10 + i * 3, 3, 1.5, P.metal, false);
    }
  }

  // ============================================================
  // 8. AURA ESPECIAL
  // ============================================================
  if (special) {
    drawEllipse(body, cx, bodyY - 4, 14, 10, [P.crimson[0], P.crimson[1], P.crimson[2], 60], true);
    drawEllipse(body, cx, bodyY - 4, 10, 7, [P.rimCrimson[0], P.rimCrimson[1], P.rimCrimson[2], 40], true);
  }

  // ============================================================
  // ESPEJO HORIZONTAL SI MIRAR A IZQUIERDA
  // ============================================================
  if (!faceRight) {
    const mirrored = new PNG({ width: frameW, height: frameH });
    for (let y = 0; y < frameH; y++)
      for (let x = 0; x < frameW; x++) {
        const i = (y * frameW + x) * 4;
        const mi = (y * frameW + (frameW - 1 - x)) * 4;
        mirrored.data[i] = body.data[mi];
        mirrored.data[i+1] = body.data[mi+1];
        mirrored.data[i+2] = body.data[mi+2];
        mirrored.data[i+3] = body.data[mi+3];
      }
    return mirrored;
  }

  return body;
}

// ============================================================================
// GENERAR TODAS LAS ANIMACIONES PARA UN PERSONAJE
// ============================================================================
function generateCharacterAnimations(cls) {
  const frames = {};
  const meta = {};
  
  // Configuración de animaciones: { nombre: { frames, params[] } }
  const animConfigs = {
    // IDLE - 6 frames con respiración real
    idle: {
      frames: 6,
      getParams: (i, total) => ({
        stance: 'idle',
        frameIdx: i,
        totalFrames: total,
        breathing: i / total,
        faceRight: true,
      })
    },
    // WALK - 8 frames ciclo completo
    walk: {
      frames: 8,
      getParams: (i, total) => ({
        stance: 'walk',
        frameIdx: i,
        totalFrames: total,
        walkCycle: i / total,
        breathing: (i / total) * 0.5,
        faceRight: true,
      })
    },
    // RUN - 8 frames ciclo rápido
    run: {
      frames: 8,
      getParams: (i, total) => ({
        stance: 'run',
        frameIdx: i,
        totalFrames: total,
        walkCycle: (i / total) * 2, // doble velocidad
        breathing: (i / total) * 0.5,
        faceRight: true,
      })
    },
    // JUMP - 4 frames (up, apex, fall, land)
    jump: {
      frames: 4,
      getParams: (i, total) => {
        const phases = ['up', 'apex', 'fall', 'land'];
        return {
          stance: 'jump',
          frameIdx: i,
          totalFrames: total,
          jumpPhase: i,
          faceRight: true,
          weaponOut: true,
        };
      }
    },
    // DODGE - 3 frames
    dodge: {
      frames: 3,
      getParams: (i, total) => ({
        stance: 'dash',
        frameIdx: i,
        totalFrames: total,
        dashPhase: i / (total - 1),
        faceRight: true,
      })
    },
    // DASH - 4 frames
    dash: {
      frames: 4,
      getParams: (i, total) => ({
        stance: 'dash',
        frameIdx: i,
        totalFrames: total,
        dashPhase: i / (total - 1),
        faceRight: true,
      })
    },
    // ATTACK (P) - 8 frames: anticipación 3, activo 2, recuperación 3
    attack: {
      frames: 8,
      getParams: (i, total) => {
        let attackPhase = 0;
        if (i < 3) attackPhase = 0;      // anticipación
        else if (i < 5) attackPhase = 1; // activo
        else attackPhase = 2;            // recuperación
        return {
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase,
          faceRight: true,
          weaponOut: true,
        };
      }
    },
    // COMBO (P2) - 8 frames
    combo: {
      frames: 8,
      getParams: (i, total) => {
        let attackPhase = 0;
        if (i < 2) attackPhase = 0;
        else if (i < 4) attackPhase = 1;
        else attackPhase = 2;
        return {
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase,
          faceRight: true,
          weaponOut: true,
        };
      }
    },
    // COUNTER/KICK/SPECIAL (K) - 8 frames
    counter: {
      frames: 8,
      getParams: (i, total) => {
        let attackPhase = 0;
        if (i < 4) attackPhase = 0;      // anticipación larga (parry)
        else if (i < 6) attackPhase = 1; // activo
        else attackPhase = 2;
        return {
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase,
          faceRight: true,
          weaponOut: true,
        };
      }
    },
    // KICK (para sword) / CORTE (fan) / CHAINSP (chain) / COUNTER (archer)
    kick: {
      frames: 8,
      getParams: (i, total) => {
        let attackPhase = 0;
        if (i < 3) attackPhase = 0;
        else if (i < 5) attackPhase = 1;
        else attackPhase = 2;
        return {
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase,
          faceRight: true,
          weaponOut: true,
        };
      }
    },
    // AIR (A) - 6 frames
    air: {
      frames: 6,
      getParams: (i, total) => {
        let attackPhase = 0;
        if (i < 2) attackPhase = 0;
        else if (i < 4) attackPhase = 1;
        else attackPhase = 2;
        return {
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase,
          faceRight: true,
          weaponOut: true,
        };
      }
    },
    // ULTIMATE (U) - 10 frames: carga 4, release 3, recovery 3
    ultimate: {
      frames: 10,
      getParams: (i, total) => {
        let attackPhase = 0;
        let special = false;
        if (i < 4) { attackPhase = 0; special = true; } // carga con aura
        else if (i < 7) { attackPhase = 1; special = true; } // release
        else { attackPhase = 2; }
        return {
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase,
          faceRight: true,
          weaponOut: true,
          special,
        };
      }
    },
    // HURT LIGHT - 3 frames
    hurt_light: {
      frames: 3,
      getParams: (i, total) => ({
        stance: 'hurt',
        frameIdx: i,
        totalFrames: total,
        hurtType: 'light',
        faceRight: true,
      })
    },
    // HURT MEDIUM - 4 frames
    hurt_medium: {
      frames: 4,
      getParams: (i, total) => ({
        stance: 'hurt',
        frameIdx: i,
        totalFrames: total,
        hurtType: 'medium',
        faceRight: true,
      })
    },
    // HURT HEAVY - 5 frames
    hurt_heavy: {
      frames: 5,
      getParams: (i, total) => ({
        stance: 'hurt',
        frameIdx: i,
        totalFrames: total,
        hurtType: 'heavy',
        faceRight: true,
      })
    },
    // BLOCK START - 2 frames
    block_start: {
      frames: 2,
      getParams: (i, total) => ({
        stance: 'block',
        frameIdx: i,
        totalFrames: total,
        blockPhase: 0,
        faceRight: true,
      })
    },
    // BLOCK HOLD - 4 frames (loop)
    block_hold: {
      frames: 4,
      getParams: (i, total) => ({
        stance: 'block',
        frameIdx: i,
        totalFrames: total,
        blockPhase: 1,
        breathing: i / total * 0.5,
        faceRight: true,
      })
    },
    // BLOCK BREAK - 4 frames
    block_break: {
      frames: 4,
      getParams: (i, total) => ({
        stance: 'hurt',
        frameIdx: i,
        totalFrames: total,
        hurtType: 'heavy',
        faceRight: true,
      })
    },
    // GETUP FAST - 3 frames
    getup_fast: {
      frames: 3,
      getParams: (i, total) => ({
        stance: 'getup',
        frameIdx: i,
        totalFrames: total,
        faceRight: true,
      })
    },
    // GETUP SLOW - 5 frames
    getup_slow: {
      frames: 5,
      getParams: (i, total) => ({
        stance: 'getup',
        frameIdx: i,
        totalFrames: total,
        faceRight: true,
      })
    },
    // CROUCH - 2 frames
    crouch: {
      frames: 2,
      getParams: (i, total) => ({
        stance: 'idle',
        frameIdx: i,
        totalFrames: total,
        crouch: true,
        faceRight: true,
      })
    },
    // DOWN1 - 2 frames
    down1: {
      frames: 2,
      getParams: (i, total) => ({
        stance: 'down',
        frameIdx: i,
        totalFrames: total,
        faceRight: true,
      })
    },
    // DOWN2 - 2 frames
    down2: {
      frames: 2,
      getParams: (i, total) => ({
        stance: 'down',
        frameIdx: i,
        totalFrames: total,
        faceRight: true,
      })
    },
    // AURA - 4 frames (para carga de ultimate)
    aura: {
      frames: 4,
      getParams: (i, total) => ({
        stance: 'idle',
        frameIdx: i,
        totalFrames: total,
        breathing: i / total,
        special: true,
        faceRight: true,
      })
    },
    // VIEW8 - 8 frames (rotación 360)
    view8: {
      frames: 8,
      getParams: (i, total) => {
        const angle = (i / total) * Math.PI * 2;
        return {
          stance: 'idle',
          frameIdx: i,
          totalFrames: total,
          breathing: 0,
          faceRight: Math.cos(angle) > 0,
        };
      }
    },
  };

  // Animaciones específicas por personaje
  const charSpecific = {
    sword: {
      counter: { ...animConfigs.counter, frames: 8 },
      kick: { ...animConfigs.kick, frames: 8 },
    },
    archer: {
      arrow: {
        frames: 4,
        getParams: (i, total) => ({
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase: i < 2 ? 0 : (i < 3 ? 1 : 2),
          faceRight: true,
          weaponOut: true,
        })
      },
      rain: {
        frames: 2,
        getParams: (i, total) => ({
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase: 1,
          faceRight: true,
          weaponOut: true,
          special: true,
        })
      },
      sp_divine: {
        frames: 2,
        getParams: (i, total) => ({
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase: 1,
          faceRight: true,
          weaponOut: true,
          special: true,
        })
      },
      sp_tele: {
        frames: 2,
        getParams: (i, total) => ({
          stance: 'dash',
          frameIdx: i,
          totalFrames: total,
          dashPhase: i / (total - 1),
          faceRight: true,
        })
      },
    },
    fan: {
      dance: {
        frames: 4,
        getParams: (i, total) => ({
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase: i < 1 ? 0 : (i < 3 ? 1 : 2),
          faceRight: true,
          weaponOut: true,
        })
      },
      corte: {
        frames: 2,
        getParams: (i, total) => ({
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase: i < 1 ? 0 : 1,
          faceRight: true,
          weaponOut: true,
        })
      },
      tele: {
        frames: 3,
        getParams: (i, total) => ({
          stance: 'dash',
          frameIdx: i,
          totalFrames: total,
          dashPhase: i / (total - 1),
          faceRight: true,
        })
      },
    },
    chain: {
      chainsp: {
        frames: 3,
        getParams: (i, total) => ({
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase: i < 1 ? 0 : (i < 2 ? 1 : 2),
          faceRight: true,
          weaponOut: true,
        })
      },
      storm: {
        frames: 1,
        getParams: (i, total) => ({
          stance: 'attack',
          frameIdx: i,
          totalFrames: total,
          attackPhase: 1,
          faceRight: true,
          weaponOut: true,
          special: true,
        })
      },
      tele: {
        frames: 3,
        getParams: (i, total) => ({
          stance: 'dash',
          frameIdx: i,
          totalFrames: total,
          dashPhase: i / (total - 1),
          faceRight: true,
        })
      },
      pose: {
        frames: 3,
        getParams: (i, total) => ({
          stance: 'idle',
          frameIdx: i,
          totalFrames: total,
          breathing: i / total,
          faceRight: true,
        })
      },
    }
  };

  // Combinar animaciones base + específicas
  const allAnims = { ...animConfigs, ...(charSpecific[cls] || {}) };

  // Generar cada animación
  for (const [animName, config] of Object.entries(allAnims)) {
    const animFrames = [];
    for (let i = 0; i < config.frames; i++) {
      const params = config.getParams(i, config.frames);
      const framePng = drawCharacterBase(cls, params);
      const shaded = applyBlasphemousShading(framePng, PALETTES[cls]);
      animFrames.push(shaded);
    }
    frames[animName] = animFrames;
  }

  return frames;
}

// ============================================================================
// CONSTRUIR ATLAS Y METADATA
// ============================================================================
function buildAtlas(cls, animFrames) {
  const padding = 2;
  let curX = padding;
  let curY = padding;
  let rowHeight = 0;
  const atlasWidth = MAX_ATLAS_WIDTH;
  let atlasHeight = 512; // inicial, crecerá si hace falta

  let atlas = new PNG({ width: atlasWidth, height: atlasHeight });
  const meta = {};

  for (const [animName, frames] of Object.entries(animFrames)) {
    meta[animName] = [];
    
    for (let i = 0; i < frames.length; i++) {
      const frame = frames[i];
      const fw = frame.width;
      const fh = frame.height;

      // Verificar espacio en fila actual
      if (curX + fw > atlasWidth - padding) {
        curX = padding;
        curY += rowHeight + padding;
        rowHeight = 0;
      }

      // Verificar alto del atlas
      if (curY + fh > atlasHeight - padding) {
        const newHeight = atlasHeight * 2;
        const newAtlas = new PNG({ width: atlasWidth, height: newHeight });
        for (let yy = 0; yy < atlasHeight; yy++) {
          for (let xx = 0; xx < atlasWidth; xx++) {
            const srcIdx = (yy * atlasWidth + xx) * 4;
            const dstIdx = (yy * newAtlas.width + xx) * 4;
            newAtlas.data[dstIdx] = atlas.data[srcIdx];
            newAtlas.data[dstIdx + 1] = atlas.data[srcIdx + 1];
            newAtlas.data[dstIdx + 2] = atlas.data[srcIdx + 2];
            newAtlas.data[dstIdx + 3] = atlas.data[srcIdx + 3];
          }
        }
        atlas = newAtlas;
        atlasHeight = newHeight;
      }

      // Pegar frame en atlas
      for (let yy = 0; yy < fh; yy++) {
        for (let xx = 0; xx < fw; xx++) {
          const srcIdx = (yy * fw + xx) * 4;
          const dstIdx = ((curY + yy) * atlasWidth + (curX + xx)) * 4;
          const a = frame.data[srcIdx + 3];
          if (a === 0) continue;
          const dstA = atlas.data[dstIdx + 3];
          const outA = a + dstA * (255 - a) / 255;
          if (outA === 0) continue;
          const aRatio = a / outA;
          const dstRatio = dstA * (255 - a) / 255 / outA;
          atlas.data[dstIdx] = Math.round(frame.data[srcIdx] * aRatio + atlas.data[dstIdx] * dstRatio);
          atlas.data[dstIdx + 1] = Math.round(frame.data[srcIdx + 1] * aRatio + atlas.data[dstIdx + 1] * dstRatio);
          atlas.data[dstIdx + 2] = Math.round(frame.data[srcIdx + 2] * aRatio + atlas.data[dstIdx + 2] * dstRatio);
          atlas.data[dstIdx + 3] = outA;
        }
      }

      // Calcular anclaje (centro abajo)
      const ax = Math.round(fw / 2);
      const ay = fh - 2;

      meta[animName].push({
        x: curX,
        y: curY,
        w: fw,
        h: fh,
        ax,
        ay,
      });

      curX += fw + padding;
      rowHeight = Math.max(rowHeight, fh);
    }
  }

  // Recortar atlas al tamaño usado
  let maxX = 0, maxY = 0;
  for (const animFrames of Object.values(meta)) {
    for (const f of animFrames) {
      maxX = Math.max(maxX, f.x + f.w);
      maxY = Math.max(maxY, f.y + f.h);
    }
  }

  const finalAtlas = new PNG({ width: maxX + padding, height: maxY + padding });
  for (let yy = 0; yy < finalAtlas.height; yy++) {
    for (let xx = 0; xx < finalAtlas.width; xx++) {
      const srcIdx = (yy * atlasWidth + xx) * 4;
      const dstIdx = (yy * finalAtlas.width + xx) * 4;
      finalAtlas.data[dstIdx] = atlas.data[srcIdx];
      finalAtlas.data[dstIdx + 1] = atlas.data[srcIdx + 1];
      finalAtlas.data[dstIdx + 2] = atlas.data[srcIdx + 2];
      finalAtlas.data[dstIdx + 3] = atlas.data[srcIdx + 3];
    }
  }

  return { atlas: finalAtlas, meta };
}

// ============================================================================
// MAIN
// ============================================================================
async function main() {
  console.log('🌑 Generando spritesheets estilo Blasphemous para 4 personajes...');
  console.log(`📦 Backup en: ${BACKUP_DIR}`);

  mkdirSync(BACKUP_DIR, { recursive: true });

  for (const cls of CHARACTERS) {
    console.log(`\n=== ${cls.toUpperCase()} ===`);
    
    // Backup existentes si hay
    const pngPath = join(ASSETS_DIR, `${cls}_px.png`);
    const jsonPath = join(ASSETS_DIR, `${cls}_px.json`);
    if (existsSync(pngPath)) {
      cpSync(pngPath, join(BACKUP_DIR, `${cls}_px.png`));
      console.log(`  📋 Backup: ${cls}_px.png`);
    }
    if (existsSync(jsonPath)) {
      cpSync(jsonPath, join(BACKUP_DIR, `${cls}_px.json`));
      console.log(`  📋 Backup: ${cls}_px.json`);
    }

    // Generar animaciones
    console.log(`  🎨 Generando frames procedimentales...`);
    const animFrames = generateCharacterAnimations(cls);
    let totalFrames = 0;
    for (const [name, frames] of Object.entries(animFrames)) {
      totalFrames += frames.length;
      console.log(`    ${name}: ${frames.length} frames`);
    }
    console.log(`  Total: ${totalFrames} frames`);

    // Construir atlas
    console.log(`  📦 Construyendo atlas...`);
    const { atlas, meta } = buildAtlas(cls, animFrames);
    console.log(`    Atlas final: ${atlas.width}x${atlas.height}`);

    // Guardar
    writeFileSync(pngPath, PNG.sync.write(atlas));
    writeFileSync(jsonPath, JSON.stringify(meta, null, 0));
    console.log(`  ✅ ${cls} guardado`);
  }

  console.log(`\n✅ ¡Completado! Respaldos en: ${BACKUP_DIR}`);
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});