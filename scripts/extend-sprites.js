#!/usr/bin/env node
/**
 * Extiende los atlases de sprites con nuevas animaciones:
 * hurt_light, hurt_medium, hurt_heavy, block_start, block_hold, block_break, getup_fast, getup_slow, dash
 * Usa pngjs (sin dependencias nativas), ESM, atlas único extendido con segunda fila si supera 2048px.
 */

import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from 'fs';
import { PNG } from 'pngjs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const ASSETS_DIR = join(ROOT, 'public/assets');
const BACKUP_DIR = join(ROOT, '.backup-sprites', Date.now().toString());

const CHARACTERS = ['sword', 'archer', 'fan', 'chain'];
const MAX_ATLAS_WIDTH = 2048;

// Fallbacks por personaje para animaciones base faltantes
const FALLBACKS = {
  sword: {}, // sword tiene todo
  archer: {
    hurt: { anim: 'idle', frame: 0, squash: [1.05, 0.95], offsets: [[-3, 0], [-5, -1], [-3, 0], [0, 0]] },
    crouch: { anim: 'idle', frame: 0, squash: [1.0, 0.7], offsets: [[0, 6], [0, 6]] },
    down1: { anim: 'idle', frame: 0, squash: [1.1, 0.5], offsets: [[-2, 12], [-2, 12]] },
    down2: { anim: 'idle', frame: 0, squash: [1.15, 0.45], offsets: [[-4, 14], [-4, 14]] },
  },
  fan: {
    hurt: { anim: 'idle', frame: 0, squash: [1.05, 0.95], offsets: [[-3, 0], [-5, -1], [-3, 0], [0, 0]] },
    crouch: { anim: 'idle', frame: 0, squash: [1.0, 0.7], offsets: [[0, 6], [0, 6]] },
    down1: { anim: 'idle', frame: 0, squash: [1.1, 0.5], offsets: [[-2, 12], [-2, 12]] },
    down2: { anim: 'idle', frame: 0, squash: [1.15, 0.45], offsets: [[-4, 14], [-4, 14]] },
  },
  chain: {
    hurt: { anim: 'idle', frame: 0, squash: [1.05, 0.95], offsets: [[-3, 0], [-5, -1], [-3, 0], [0, 0]] },
    crouch: { anim: 'idle', frame: 0, squash: [1.0, 0.7], offsets: [[0, 6], [0, 6]] },
    down1: { anim: 'idle', frame: 0, squash: [1.1, 0.5], offsets: [[-2, 12], [-2, 12]] },
    down2: { anim: 'idle', frame: 0, squash: [1.15, 0.45], offsets: [[-4, 14], [-4, 14]] },
  },
};

// Configuración de animaciones a generar
const ANIM_PRESETS = {
  hurt_light: {
    baseAnim: 'idle',
    baseFrame: 0,
    frames: 3,
    offsets: [[-2, 0], [-4, -1], [-2, 0]],
    squash: [1.05, 0.95],
    duration: 0.1,
  },
  hurt_medium: {
    baseAnim: 'hurt',
    baseFrame: 0,
    frames: 4,
    offsets: [[-6, -2], [-8, -4], [-6, -3], [-3, -1]],
    squash: [1.1, 0.9],
    duration: 0.12,
  },
  hurt_heavy: {
    baseAnim: 'down1',
    baseFrame: 0,
    frames: 5,
    offsets: [[-10, -5], [-14, -8], [-12, -6], [-8, -3], [-4, -1]],
    squash: [1.15, 0.85],
    duration: 0.15,
  },
  block_start: {
    baseAnim: 'crouch',
    baseFrame: 0,
    frames: 2,
    offsets: [[0, 0], [2, -2]],
    squash: [1.0, 1.0],
    duration: 0.08,
  },
  block_hold: {
    baseAnim: 'crouch',
    baseFrame: 0,
    frames: 4,
    offsets: [[0, 0], [1, -1], [0, 0], [-1, -1]],
    squash: [1.02, 0.98],
    duration: 0.15,
    loop: true,
  },
  block_break: {
    baseAnim: 'hurt_heavy',
    baseFrame: 0,
    frames: 4,
    offsets: [[0, 0], [-4, -2], [-6, -3], [-8, -4]],
    squash: [1.1, 0.9],
    duration: 0.1,
  },
  getup_fast: {
    baseAnim: 'down2',
    baseFrame: 0,
    frames: 3,
    offsets: [[0, 0], [4, 2], [8, 4]],
    squash: [1.0, 1.0],
    duration: 0.1,
  },
  getup_slow: {
    baseAnim: 'down2',
    baseFrame: 0,
    frames: 5,
    offsets: [[0, 0], [2, 1], [4, 2], [6, 3], [8, 4]],
    squash: [1.0, 1.0],
    duration: 0.15,
  },
  dash: {
    baseAnim: 'run',
    baseFrame: 0,
    frames: 4,
    offsets: [[0, 0], [0, 0], [0, 0], [0, 0]],
    squash: [1.15, 0.9],
    duration: 0.06,
    motionBlur: true,
  },
};

// Orden de generación: primero bases, luego dependientes
const GENERATION_ORDER = [
  'hurt_light',  // base: idle
  'hurt_medium', // base: hurt (o fallback)
  'hurt_heavy',  // base: down1 (o fallback)
  'block_start', // base: crouch (o fallback)
  'block_hold',  // base: crouch (o fallback)
  'block_break', // base: hurt_heavy (generada arriba)
  'getup_fast',  // base: down2 (o fallback)
  'getup_slow',  // base: down2 (o fallback)
  'dash',        // base: run
];

// Colores estilo Blasphemous (rgba)
const BLASPHEMOUS = {
  rimColor: [0xd4, 0x14, 0x1e, 255],      // carmesí #d4141e
  shadowColor: [0x0a, 0x05, 0x15, 102],   // #0a0515 @ 40%
  highlightColor: [0xff, 0xf3, 0xa0, 77], // #fff3a0 @ 30%
  vignetteColor: [0, 0, 0, 77],           // negro @ 30%
};

// Utilidades
function lerp(a, b, t) {
  return Math.round(a + (b - a) * t);
}

// Aplica sombreado estilo Blasphemous a un frame
function applyBlasphemousShading(png, x, y, w, h) {
  const data = png.data;
  const width = png.width;

  // 1. Rim light en bordes (1-2px)
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const idx = (yy * width + xx) * 4;
      const a = data[idx + 3];
      if (a === 0) continue;

      let isEdge = false;
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nx = xx + dx, ny = yy + dy;
        if (nx < x || nx >= x + w || ny < y || ny >= y + h) continue;
        const nIdx = (ny * width + nx) * 4;
        if (data[nIdx + 3] === 0) { isEdge = true; break; }
      }
      if (isEdge) {
        const rim = BLASPHEMOUS.rimColor;
        data[idx] = Math.min(255, data[idx] + (255 - data[idx]) * rim[0] / 255 * 0.6);
        data[idx + 1] = Math.min(255, data[idx + 1] + (255 - data[idx + 1]) * rim[1] / 255 * 0.6);
        data[idx + 2] = Math.min(255, data[idx + 2] + (255 - data[idx + 2]) * rim[2] / 255 * 0.6);
      }
    }
  }

  // 2. Sombra interna (multiply) - zona inferior
  for (let yy = y + Math.floor(h * 0.6); yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const idx = (yy * width + xx) * 4;
      const a = data[idx + 3];
      if (a === 0) continue;
      const t = (yy - (y + h * 0.6)) / (h * 0.4);
      data[idx] = Math.round(data[idx] * (1 - t * 0.4));
      data[idx + 1] = Math.round(data[idx + 1] * (1 - t * 0.4));
      data[idx + 2] = Math.round(data[idx + 2] * (1 - t * 0.4));
    }
  }

  // 3. Highlights metálicos en zona superior
  for (let yy = y; yy < y + Math.floor(h * 0.35); yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const idx = (yy * width + xx) * 4;
      const a = data[idx + 3];
      if (a < 128) continue;
      const brightness = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      if (brightness > 180) {
        const hl = BLASPHEMOUS.highlightColor;
        data[idx] = Math.min(255, data[idx] + (255 - data[idx]) * hl[0] / 255 * 0.3);
        data[idx + 1] = Math.min(255, data[idx + 1] + (255 - data[idx + 1]) * hl[1] / 255 * 0.3);
        data[idx + 2] = Math.min(255, data[idx + 2] + (255 - data[idx + 2]) * hl[2] / 255 * 0.3);
      }
    }
  }

  // 4. Vignette sutil en esquinas
  const cx = x + w / 2, cy = y + h / 2;
  const maxDist = Math.hypot(w / 2, h / 2);
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const idx = (yy * width + xx) * 4;
      const a = data[idx + 3];
      if (a === 0) continue;
      const dist = Math.hypot(xx - cx, yy - cy) / maxDist;
      if (dist > 0.7) {
        const t = (dist - 0.7) / 0.3;
        data[idx] = Math.round(data[idx] * (1 - t * 0.3));
        data[idx + 1] = Math.round(data[idx + 1] * (1 - t * 0.3));
        data[idx + 2] = Math.round(data[idx + 2] * (1 - t * 0.3));
      }
    }
  }
}

// Motion blur horizontal para dash
function applyMotionBlur(png, x, y, w, h, frameIndex, totalFrames) {
  const data = png.data;
  const width = png.width;
  const intensity = frameIndex / (totalFrames - 1) * 0.5;

  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const idx = (yy * width + xx) * 4;
      const a = data[idx + 3];
      if (a === 0) continue;

      for (let trail = 1; trail <= 3; trail++) {
        const tx = xx - trail * 4;
        if (tx < x) break;
        const tIdx = (yy * width + tx) * 4;
        const trailAlpha = a * intensity * (1 - trail * 0.3);
        if (trailAlpha < 10) continue;
        data[tIdx] = Math.min(255, data[tIdx] + data[idx] * trailAlpha / 255 * 0.3);
        data[tIdx + 1] = Math.min(255, data[tIdx + 1] + data[idx + 1] * trailAlpha / 255 * 0.3);
        data[tIdx + 2] = Math.min(255, data[tIdx + 2] + data[idx + 2] * trailAlpha / 255 * 0.3);
        data[tIdx + 3] = Math.min(255, data[tIdx + 3] + trailAlpha * 0.3);
      }
    }
  }
}

// Extrae un frame del atlas
function extractFrame(png, frame) {
  const { x, y, w, h } = frame;
  const out = new PNG({ width: w, height: h });
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const srcIdx = ((y + yy) * png.width + (x + xx)) * 4;
      const dstIdx = (yy * w + xx) * 4;
      out.data[dstIdx] = png.data[srcIdx];
      out.data[dstIdx + 1] = png.data[srcIdx + 1];
      out.data[dstIdx + 2] = png.data[srcIdx + 2];
      out.data[dstIdx + 3] = png.data[srcIdx + 3];
    }
  }
  return out;
}

// Aplica transformaciones a un frame
function transformFrame(framePng, offsetX, offsetY, squashX, squashY) {
  const w = framePng.width;
  const h = framePng.height;
  const newW = Math.round(w * squashX);
  const newH = Math.round(h * squashY);
  const out = new PNG({ width: newW, height: newH });

  for (let yy = 0; yy < newH; yy++) {
    for (let xx = 0; xx < newW; xx++) {
      const srcX = Math.min(w - 1, Math.round(xx / squashX));
      const srcY = Math.min(h - 1, Math.round(yy / squashY));
      const srcIdx = (srcY * w + srcX) * 4;
      const dstIdx = (yy * newW + xx) * 4;
      out.data[dstIdx] = framePng.data[srcIdx];
      out.data[dstIdx + 1] = framePng.data[srcIdx + 1];
      out.data[dstIdx + 2] = framePng.data[srcIdx + 2];
      out.data[dstIdx + 3] = framePng.data[srcIdx + 3];
    }
  }

  if (offsetX !== 0 || offsetY !== 0) {
    const shifted = new PNG({ width: newW, height: newH });
    for (let yy = 0; yy < newH; yy++) {
      for (let xx = 0; xx < newW; xx++) {
        const srcX = xx - offsetX;
        const srcY = yy - offsetY;
        const dstIdx = (yy * newW + xx) * 4;
        if (srcX >= 0 && srcX < newW && srcY >= 0 && srcY < newH) {
          const srcIdx = (srcY * newW + srcX) * 4;
          shifted.data[dstIdx] = out.data[srcIdx];
          shifted.data[dstIdx + 1] = out.data[srcIdx + 1];
          shifted.data[dstIdx + 2] = out.data[srcIdx + 2];
          shifted.data[dstIdx + 3] = out.data[srcIdx + 3];
        } else {
          shifted.data[dstIdx + 3] = 0;
        }
      }
    }
    return shifted;
  }
  return out;
}

// Pega un frame en el atlas destino
function pasteFrame(atlas, framePng, x, y) {
  const w = framePng.width;
  const h = framePng.height;
  for (let yy = 0; yy < h; yy++) {
    for (let xx = 0; xx < w; xx++) {
      const srcIdx = (yy * w + xx) * 4;
      const dstIdx = ((y + yy) * atlas.width + (x + xx)) * 4;
      const a = framePng.data[srcIdx + 3];
      if (a === 0) continue;
      const dstA = atlas.data[dstIdx + 3];
      const outA = a + dstA * (255 - a) / 255;
      if (outA === 0) continue;
      const aRatio = a / outA;
      const dstRatio = dstA * (255 - a) / 255 / outA;
      atlas.data[dstIdx] = Math.round(framePng.data[srcIdx] * aRatio + atlas.data[dstIdx] * dstRatio);
      atlas.data[dstIdx + 1] = Math.round(framePng.data[srcIdx + 1] * aRatio + atlas.data[dstIdx + 1] * dstRatio);
      atlas.data[dstIdx + 2] = Math.round(framePng.data[srcIdx + 2] * aRatio + atlas.data[dstIdx + 2] * dstRatio);
      atlas.data[dstIdx + 3] = outA;
    }
  }
}

function calculateAnchor(frame, baseFrame) {
  return {
    ax: Math.round(frame.width / 2),
    ay: frame.height - 2,
  };
}

// Obtiene frame base (con fallback si no existe)
function getBaseFrame(meta, cls, animName, preset) {
  // Primero intentar animación directa
  if (meta[animName] && meta[animName][preset.baseFrame]) {
    return { frame: meta[animName][preset.baseFrame], isFallback: false };
  }

  // Fallback por personaje
  const fb = FALLBACKS[cls]?.[animName];
  if (fb && meta[fb.anim] && meta[fb.anim][fb.frame]) {
    const baseFrame = meta[fb.anim][fb.frame];
    // Crear frame virtual con squash/offsets del fallback
    return {
      frame: {
        ...baseFrame,
        w: Math.round(baseFrame.w * fb.squash[0]),
        h: Math.round(baseFrame.h * fb.squash[1]),
      },
      isFallback: true,
      fallbackOffsets: fb.offsets,
      fallbackSquash: fb.squash,
    };
  }

  return null;
}

async function processCharacter(cls) {
  console.log(`\n=== Procesando ${cls} ===`);

  // Backup
  mkdirSync(BACKUP_DIR, { recursive: true });
  cpSync(join(ASSETS_DIR, `${cls}_px.png`), join(BACKUP_DIR, `${cls}_px.png`));
  cpSync(join(ASSETS_DIR, `${cls}_px.json`), join(BACKUP_DIR, `${cls}_px.json`));

  // Cargar atlas y meta
  const pngBuf = readFileSync(join(ASSETS_DIR, `${cls}_px.png`));
  let atlas = PNG.sync.read(pngBuf);
  let meta = JSON.parse(readFileSync(join(ASSETS_DIR, `${cls}_px.json`), 'utf8'));

  // Determinar layout actual
  let maxX = 0, maxY = 0, maxH = 0;
  for (const frames of Object.values(meta)) {
    for (const f of frames) {
      maxX = Math.max(maxX, f.x + f.w);
      maxY = Math.max(maxY, f.y + f.h);
      maxH = Math.max(maxH, f.h);
    }
  }

  console.log(`  Atlas actual: ${atlas.width}x${atlas.height}, usado: ${maxX}x${maxY}`);

  const padding = 2;
  let curX = maxX + padding;
  let curY = 0;
  const rowHeight = Math.max(maxY, 60) + padding; // estimar alto max nuevo frame

  if (curX > MAX_ATLAS_WIDTH - 200) { // espacio estimado
    curX = padding;
    curY = maxY + padding;
    console.log(`  → Nueva fila en Y=${curY}`);
    if (curY + rowHeight > atlas.height) {
      const newHeight = curY + rowHeight + padding;
      console.log(`  → Extendiendo alto de ${atlas.height} a ${newHeight}`);
      const newAtlas = new PNG({ width: atlas.width, height: newHeight });
      for (let yy = 0; yy < atlas.height; yy++) {
        for (let xx = 0; xx < atlas.width; xx++) {
          const srcIdx = (yy * atlas.width + xx) * 4;
          const dstIdx = (yy * newAtlas.width + xx) * 4;
          newAtlas.data[dstIdx] = atlas.data[srcIdx];
          newAtlas.data[dstIdx + 1] = atlas.data[srcIdx + 1];
          newAtlas.data[dstIdx + 2] = atlas.data[srcIdx + 2];
          newAtlas.data[dstIdx + 3] = atlas.data[srcIdx + 3];
        }
      }
      atlas = newAtlas;
    }
  }

  // Generar animaciones en orden
  for (const animName of GENERATION_ORDER) {
    const preset = ANIM_PRESETS[animName];
    const baseAnim = preset.baseAnim;

    const baseResult = getBaseFrame(meta, cls, baseAnim, preset);
    if (!baseResult) {
      console.warn(`  ⚠ ${cls}: no se pudo obtener base para '${animName}' (base: ${baseAnim}), saltando`);
      continue;
    }

    const { frame: baseFrame, isFallback, fallbackOffsets, fallbackSquash } = baseResult;
    const frameW = baseFrame.w;
    const frameH = baseFrame.h;

    console.log(`  Generando ${animName} (${preset.frames} frames, ${frameW}x${frameH})${isFallback ? ' [fallback]' : ''}...`);

    const frames = [];
    const baseFramePng = extractFrame(atlas, baseFrame);

    for (let i = 0; i < preset.frames; i++) {
      // Offset para este frame
      let offX, offY;
      if (isFallback && fallbackOffsets && fallbackOffsets[i]) {
        [offX, offY] = fallbackOffsets[i];
      } else {
        [offX, offY] = preset.offsets[i % preset.offsets.length];
      }

      // Squash
      const squashX = isFallback && fallbackSquash ? fallbackSquash[0] : preset.squash[0];
      const squashY = isFallback && fallbackSquash ? fallbackSquash[1] : preset.squash[1];

      // Transformar
      let framePng = transformFrame(baseFramePng, offX, offY, squashX, squashY);

      // Motion blur para dash
      if (preset.motionBlur) {
        applyMotionBlur(framePng, 0, 0, framePng.width, framePng.height, i, preset.frames);
      }

      // Sombreado Blasphemous
      applyBlasphemousShading(framePng, 0, 0, framePng.width, framePng.height);

      // Verificar espacio en atlas
      if (curX + framePng.width > MAX_ATLAS_WIDTH) {
        curX = padding;
        curY += rowHeight;
        if (curY + framePng.height > atlas.height) {
          const newHeight = curY + framePng.height + padding;
          const newAtlas = new PNG({ width: atlas.width, height: newHeight });
          for (let yy = 0; yy < atlas.height; yy++) {
            for (let xx = 0; xx < atlas.width; xx++) {
              const srcIdx = (yy * atlas.width + xx) * 4;
              const dstIdx = (yy * newAtlas.width + xx) * 4;
              newAtlas.data[dstIdx] = atlas.data[srcIdx];
              newAtlas.data[dstIdx + 1] = atlas.data[srcIdx + 1];
              newAtlas.data[dstIdx + 2] = atlas.data[srcIdx + 2];
              newAtlas.data[dstIdx + 3] = atlas.data[srcIdx + 3];
            }
          }
          atlas = newAtlas;
        }
      }

      // Pegar en atlas
      pasteFrame(atlas, framePng, curX, curY);

      // Anclaje
      const anchor = calculateAnchor(framePng, baseFrame);

      frames.push({
        x: curX,
        y: curY,
        w: framePng.width,
        h: framePng.height,
        ax: anchor.ax,
        ay: anchor.ay,
      });

      curX += framePng.width + padding;
    }

    meta[animName] = frames;
    console.log(`    ✓ ${animName}: ${frames.length} frames añadidos`);
  }

  // Guardar atlas extendido
  const outPng = PNG.sync.write(atlas);
  writeFileSync(join(ASSETS_DIR, `${cls}_px.png`), outPng);

  // Guardar meta actualizado
  writeFileSync(join(ASSETS_DIR, `${cls}_px.json`), JSON.stringify(meta, null, 0));

  console.log(`  ✓ ${cls} completado: atlas ${atlas.width}x${atlas.height}, ${GENERATION_ORDER.length} animaciones procesadas`);
}

async function main() {
  console.log('Iniciando generación de sprites extendidos...');
  console.log(`Backup en: ${BACKUP_DIR}`);

  for (const cls of CHARACTERS) {
    await processCharacter(cls);
  }

  console.log('\n✅ Todos los personajes procesados.');
  console.log(`Respaldos guardados en: ${BACKUP_DIR}`);
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});