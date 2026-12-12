#!/usr/bin/env node
/**
 * apply-blasphemous-shading.js
 * ============================
 * Aplica un pase de sombreado oscuro estilo Blasphemous a los sprites
 * existentes de archer, fan y chain (sus _px.png).
 *
 * - Respalda los archivos originales en .backup-sprites/blasfemic-<timestamp>/
 * - Rim light carmesí en bordes superiores/derechos
 * - Sombras internas profundas (contraste gótico)
 * - Vignette suave en esquinas
 * - Respetando la paleta Blasphemous de cada personaje (definida en config.js)
 *
 * Uso: node scripts/apply-blasphemous-shading.js
 */

import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from 'fs';
import { PNG } from 'pngjs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ASSETS_DIR = join(ROOT, 'public/assets');
const BACKUP_DIR = join(ROOT, '.backup-sprites', `blasphemous-${Date.now()}`);

const CHARACTERS = ['archer', 'fan', 'chain'];

// Paletas Blasphemous por personaje (coinciden con config.js)
const PAL = {
  archer: ['#ffffff', '#ffe8d0', '#ff6b3a', '#c8330a', '#5a1205'],
  fan:    ['#ffffff', '#ffe8f0', '#d4141e', '#8b0a12', '#3a0508'],
  chain:  ['#ffffff', '#fff3a0', '#e09a00', '#8b5a00', '#3a1a00'],
};

function hexToRgb(hex) {
  const c = hex.replace('#', '');
  return [parseInt(c.substr(0, 2), 16), parseInt(c.substr(2, 2), 16), parseInt(c.substr(4, 2), 16), 255];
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

/**
 * Aplica sombreado Blasphemous a un PNG existente:
 * 1. Rim light (color de acento de la paleta) en bordes superiores/derechos
 * 2. Sombra interna en esquinas inferiores-izquierdas (volumen gótico)
 * 3. Vignette en esquinas
 */
function applyBlasphemousShading(png, palette) {
  const w = png.width;
  const h = png.height;
  const out = new PNG({ width: w, height: h });
  out.data = Buffer.from(png.data);

  const rimColor = hexToRgb(palette[2]);      // carmesí / acento
  const shadowColor = hexToRgb(palette[4]);   // negro sangre / más oscuro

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

      // Sombra interna en esquina inferior-izquierda (volumen)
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

async function main() {
  console.log('🌑 Aplicando pase de sombreado Blasphemous a archer, fan, chain...');

  mkdirSync(BACKUP_DIR, { recursive: true });

  for (const cls of CHARACTERS) {
    const pngPath = join(ASSETS_DIR, `${cls}_px.png`);
    const jsonPath = join(ASSETS_DIR, `${cls}_px.json`);
    if (!existsSync(pngPath)) {
      console.log(`⚠️  ${cls}_px.png no existe, saltando.`);
      continue;
    }

    // Backup
    cpSync(pngPath, join(BACKUP_DIR, `${cls}_px.png`));
    if (existsSync(jsonPath)) cpSync(jsonPath, join(BACKUP_DIR, `${cls}_px.json`));

    const png = PNG.sync.read(readFileSync(pngPath));
    const shaded = applyBlasphemousShading(png, PAL[cls]);
    writeFileSync(pngPath, PNG.sync.write(shaded));
    console.log(`✅ ${cls}_px.png sombreado (${shaded.width}x${shaded.height})`);
  }

  console.log(`📦 Backups guardados en: ${BACKUP_DIR}`);
  console.log('✅ Pase Blasphemous completado para archer, fan, chain');
}

main().catch(err => {
  console.error('❌ Error:', err);
  process.exit(1);
});
