import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';
import { PNG } from 'pngjs';

const ROOT = '/home/ruix/Proyectos/reino-del-vacio';
const SRC = join(ROOT, 'public/sprites/sword');

// Animaciones y sus frames
const ANIMS = [
  { name: 'idle', dir: 'east', frames: 4, srcDir: 'breathing_idle' },
  { name: 'walk', dir: 'south', frames: 8 },
  { name: 'run', dir: 'south', frames: 8 },
  { name: 'jump', dir: 'south', frames: 4 }, // 4 frames generados
  { name: 'attack', dir: 'south', frames: 6 }, // 6 frames generados
  { name: 'dash', dir: 'south', frames: 8, reuse: 'walk' },
  { name: 'dodge', dir: 'south', frames: 8, reuse: 'walk' },
  { name: 'block_start', dir: 'south', frames: 4, reuse: 'idle' },
  { name: 'block_hold', dir: 'south', frames: 4, reuse: 'idle' },
  { name: 'block_break', dir: 'south', frames: 1, reuse: 'attack' },
  { name: 'hurt_light', dir: 'south', frames: 4, reuse: 'idle' },
  { name: 'hurt_medium', dir: 'south', frames: 4, reuse: 'idle' },
  { name: 'hurt_heavy', dir: 'south', frames: 1, reuse: 'attack' },
  { name: 'hurt', dir: 'south', frames: 4, reuse: 'idle' },
  { name: 'down1', dir: 'south', frames: 4, reuse: 'idle' },
  { name: 'down2', dir: 'south', frames: 1, reuse: 'attack' },
  { name: 'getup_fast', dir: 'south', frames: 4, reuse: 'idle' },
  { name: 'getup_slow', dir: 'south', frames: 4, reuse: 'idle' },
  { name: 'crouch', dir: 'south', frames: 4, reuse: 'idle' },
  { name: 'aura', dir: 'south', frames: 4, reuse: 'idle' },
  { name: 'combo', dir: 'south', frames: 1, reuse: 'attack' },
  { name: 'counter', dir: 'south', frames: 1, reuse: 'attack' },
  { name: 'air', dir: 'south', frames: 1, reuse: 'jump' },
  { name: 'ultimate', dir: 'south', frames: 1, reuse: 'attack' },
];

function bbox(png) {
  const { data, width, height } = png;
  let minX = width, minY = height, maxX = 0, maxY = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4 + 3;
      if (data[i] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) return { x: 0, y: 0, w: width, h: height };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

// Dibujar línea con Bresenham
function drawLine(png, x0, y0, x1, y1, color, alpha = 255) {
  const { data, width, height } = png;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0, y = y0;

  while (true) {
    if (x >= 0 && x < width && y >= 0 && y < height) {
      const i = (y * width + x) * 4;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = alpha;
    }
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
  }
}

// Dibujar elipse
function drawEllipse(png, cx, cy, rx, ry, color, alpha = 255, fill = true) {
  const { data, width, height } = png;
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      const px = cx + x;
      const py = cy + y;
      if (px < 0 || px >= width || py < 0 || py >= height) continue;
      const dist = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if ((fill && dist <= 1) || (!fill && dist <= 1 && dist > 0.7)) {
        const i = (py * width + px) * 4;
        data[i] = color[0];
        data[i + 1] = color[1];
        data[i + 2] = color[2];
        data[i + 3] = alpha;
      }
    }
  }
}

// Clonar PNG
function clonePNG(png) {
  const copy = new PNG({ width: png.width, height: png.height });
  png.data.copy(copy.data);
  return copy;
}

// Combinar PNGs (src sobre dst)
function composite(dst, src, dx, dy) {
  const { data: dd, width: dw } = dst;
  const { data: sd, width: sw } = src;
  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const si = (y * sw + x) * 4;
      const sa = sd[si + 3];
      if (sa === 0) continue;
      const dxi = dx + x;
      const dyi = dy + y;
      if (dxi < 0 || dxi >= dw || dyi < 0 || dyi >= dst.height) continue;
      const di = (dyi * dw + dxi) * 4;
      const da = dd[di + 3];
      const a = sa + da * (255 - sa) / 255;
      if (a === 0) continue;
      const saNorm = sa / 255;
      const daNorm = da / 255;
      dd[di] = Math.round((sd[si] * saNorm + dd[di] * daNorm * (1 - saNorm)) * 255 / a);
      dd[di + 1] = Math.round((sd[si + 1] * saNorm + dd[di + 1] * daNorm * (1 - saNorm)) * 255 / a);
      dd[di + 2] = Math.round((sd[si + 2] * saNorm + dd[di + 2] * daNorm * (1 - saNorm)) * 255 / a);
      dd[di + 3] = a;
    }
  }
}

// Generar frames de ATTACK (6 frames)
function generateAttackFrames(runFrames, idleFrames) {
  const frames = [];
  // Usar poses de run (frames 0, 2, 4, 6) + idle (0, 2) para 6 frames de ataque
  const baseIndices = [0, 1, 2, 3, 4, 5];
  
  for (let i = 0; i < 6; i++) {
    // Alternar entre run e idle como base
    const useRun = i % 2 === 0;
    const baseIdx = useRun ? Math.floor(i / 2) * 2 : Math.floor(i / 2) * 2;
    const basePNG = useRun ? runFrames[baseIdx % runFrames.length] : idleFrames[baseIdx % idleFrames.length];
    const frame = clonePNG(basePNG);
    const b = bbox(frame);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h * 0.35; // Zona del torso/cabeza
    
    // Parámetros de animación de ataque
    const progress = i / 5; // 0 a 1
    // Movimiento del brazo: de atrás hacia adelante
    const armSwing = Math.sin(progress * Math.PI) * 0.8; // -0.8 a 0.8
    const armExtension = Math.sin(progress * Math.PI) * 0.6; // Extensión hacia adelante
    
    // Posición del hombro (aprox)
    const shoulderX = cx - b.w * 0.15;
    const shoulderY = cy - b.h * 0.15;
    
    // Posición de la mano/cuerpo de la katana
    const handX = shoulderX + armSwing * b.w * 0.5 + armExtension * b.w * 0.4;
    const handY = shoulderY + armSwing * b.h * 0.2 + b.h * 0.1;
    
    // DIBUJAR KATANA (línea desde mano hacia adelante)
    const katanaLength = b.h * 0.9;
    const katanaAngle = -Math.PI / 4 + progress * Math.PI / 2; // -45° a +45°
    const tipX = handX + Math.cos(katanaAngle) * katanaLength;
    const tipY = handY + Math.sin(katanaAngle) * katanaLength;
    
    // Hoja de la katana (blanco brillante)
    drawLine(frame, Math.round(handX), Math.round(handY), Math.round(tipX), Math.round(tipY), [255, 255, 255], 255);
    // Filo (ligeramente más delgado)
    drawLine(frame, Math.round(handX), Math.round(handY), Math.round(tipX), Math.round(tipY), [220, 220, 255], 255);
    
    // CORTE LUMINOSO CARMESÍ (trail del ataque)
    if (progress > 0.2 && progress < 0.9) {
      const slashProgress = (progress - 0.2) / 0.7;
      const slashAlpha = Math.sin(slashProgress * Math.PI) * 200;
      const slashWidth = b.w * 0.6 * Math.sin(slashProgress * Math.PI);
      
      // Múltiples líneas para el efecto de corte
      for (let s = 0; s < 5; s++) {
        const offset = (s - 2) * 3;
        const slashAngle = katanaAngle + (s - 2) * 0.08;
        const slashLen = katanaLength * (0.7 + slashProgress * 0.5);
        const sx1 = handX + Math.cos(slashAngle) * katanaLength * 0.3;
        const sy1 = handY + Math.sin(slashAngle) * katanaLength * 0.3;
        const sx2 = handX + Math.cos(slashAngle) * slashLen;
        const sy2 = handY + Math.sin(slashAngle) * slashLen;
        
        // Color carmesí con gradiente
        const r = 220;
        const g = Math.round(20 + slashProgress * 40);
        const b = Math.round(60 + slashProgress * 30);
        
        drawLine(frame, Math.round(sx1 + offset), Math.round(sy1), Math.round(sx2 + offset), Math.round(sy2), [r, g, b], Math.round(slashAlpha * (1 - Math.abs(s - 2) * 0.15)));
      }
      
      // Partículas de luz carmesí alrededor del corte
      for (let p = 0; p < 8; p++) {
        const angle = katanaAngle + (Math.random() - 0.5) * 1.5;
        const dist = katanaLength * (0.3 + Math.random() * 0.7);
        const px = handX + Math.cos(angle) * dist;
        const py = handY + Math.sin(angle) * dist;
        const size = 1 + Math.random() * 2;
        drawEllipse(frame, Math.round(px), Math.round(py), size, size, [220, 40, 60], Math.round(150 * Math.sin(slashProgress * Math.PI)), true);
      }
    }
    
    // Resplandor en la punta de la katana
    if (progress > 0.3 && progress < 0.8) {
      const glowAlpha = Math.sin((progress - 0.3) / 0.5 * Math.PI) * 180;
      drawEllipse(frame, Math.round(tipX), Math.round(tipY), 4, 4, [255, 100, 120], Math.round(glowAlpha), true);
      drawEllipse(frame, Math.round(tipX), Math.round(tipY), 2, 2, [255, 200, 220], Math.round(glowAlpha), true);
    }
    
    frames.push(frame);
  }
  return frames;
}

// Generar frames de JUMP (4 frames)
function generateJumpFrames(runFrames) {
  const frames = [];
  // Usar poses de zancada (run frames 1, 3, 5, 7 - las de pierna extendida)
  const baseIndices = [1, 3, 5, 7];
  
  for (let i = 0; i < 4; i++) {
    const basePNG = runFrames[baseIndices[i % runFrames.length]];
    const frame = clonePNG(basePNG);
    const b = bbox(frame);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    
    const progress = i / 3; // 0 a 1
    // Inclinación del cuerpo hacia adelante durante el salto
    const tilt = Math.sin(progress * Math.PI) * 0.25; // -0.25 a 0.25 rad
    const verticalOffset = -Math.sin(progress * Math.PI) * b.h * 0.15; // Subida
    
    // Aplicar inclinación (shear simple)
    const shear = tilt * 0.5;
    
    // ESTELA DE SALTO (motion blur hacia abajo)
    const trailFrames = 3;
    for (let t = 0; t < trailFrames; t++) {
      const trailProgress = (progress - t * 0.15);
      if (trailProgress < 0 || trailProgress > 1) continue;
      const trailAlpha = (1 - trailProgress) * 100 * (1 - t * 0.3);
      const trailY = verticalOffset + t * b.h * 0.08;
      
      // Dibujar silueta semitransparente desplazada
      // Simplificado: elipse difuminada
      const trailX = cx + Math.sin(tilt) * b.h * 0.2;
      const trailYPos = cy + trailY;
      drawEllipse(frame, Math.round(trailX), Math.round(trailYPos), 
        Math.round(b.w * 0.35), Math.round(b.h * 0.25), 
        [100, 180, 255], Math.round(trailAlpha), true);
    }
    
    // Partículas de aire/estela
    for (let p = 0; p < 6; p++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.8;
      const dist = b.h * (0.3 + Math.random() * 0.4) * progress;
      const px = cx + Math.cos(angle) * dist + Math.sin(tilt) * b.w * 0.1;
      const py = cy + Math.sin(angle) * dist + verticalOffset;
      const size = 1 + Math.random() * 2;
      drawEllipse(frame, Math.round(px), Math.round(py), size, size, 
        [150, 200, 255], Math.round(120 * (1 - progress)), true);
    }
    
    // Resplandor en los pies (impulso)
    if (progress < 0.5) {
      const boostAlpha = Math.sin(progress * 2 * Math.PI) * 150;
      const footY = b.y + b.h - 5;
      drawEllipse(frame, Math.round(cx - 8), Math.round(footY), 6, 3, [100, 200, 255], Math.round(boostAlpha), true);
      drawEllipse(frame, Math.round(cx + 8), Math.round(footY), 6, 3, [100, 200, 255], Math.round(boostAlpha), true);
    }
    
    frames.push(frame);
  }
  return frames;
}

// Primera pasada: leer frames base
const animData = {};
let cellW = 0, cellH = 0;

console.log('Leyendo frames base...');

// Leer run frames
const runFrames = [];
const runDir = join(SRC, 'animations', 'run', 'south');
const runFiles = readdirSync(runDir).filter(f => f.endsWith('.png')).sort();
for (const f of runFiles) {
  const buf = readFileSync(join(runDir, f));
  runFrames.push(PNG.sync.read(buf));
}
console.log(`Run frames: ${runFrames.length}`);

// Leer idle frames
const idleFrames = [];
const idleDir = join(SRC, 'animations', 'breathing_idle', 'east');
const idleFiles = readdirSync(idleDir).filter(f => f.endsWith('.png')).sort();
for (const f of idleFiles) {
  const buf = readFileSync(join(idleDir, f));
  idleFrames.push(PNG.sync.read(buf));
}
console.log(`Idle frames: ${idleFrames.length}`);

// Generar attack frames
console.log('Generando frames de ATTACK...');
const attackFrames = generateAttackFrames(runFrames, idleFrames);
for (const f of attackFrames) {
  const b = bbox(f);
  cellW = Math.max(cellW, b.w);
  cellH = Math.max(cellH, b.h);
}
animData['attack'] = { frames: attackFrames.map(f => ({ png: f, bbox: bbox(f) })), n: attackFrames.length, dir: 'south', framesMeta: [] };
console.log(`Attack frames generados: ${attackFrames.length}`);

// Generar jump frames
console.log('Generando frames de JUMP...');
const jumpFrames = generateJumpFrames(runFrames);
for (const f of jumpFrames) {
  const b = bbox(f);
  cellW = Math.max(cellW, b.w);
  cellH = Math.max(cellH, b.h);
}
animData['jump'] = { frames: jumpFrames.map(f => ({ png: f, bbox: bbox(f) })), n: jumpFrames.length, dir: 'south', framesMeta: [] };
console.log(`Jump frames generados: ${jumpFrames.length}`);

// Procesar el resto de animaciones
for (const a of ANIMS) {
  if (a.name === 'attack' || a.name === 'jump') continue; // Ya procesados
  
  const actualDir = a.srcDir || a.name;
  const dirPath = join(SRC, 'animations', actualDir, a.dir);
  
  if (a.reuse) {
    const src = animData[a.reuse];
    if (!src) throw new Error(`reuse: fuente ${a.reuse} no encontrada para ${a.name}`);
    const frames = src.frames.map(f => ({ ...f }));
    animData[a.name] = { frames, n: frames.length, dir: a.dir, framesMeta: [] };
    for (const f of frames) {
      cellW = Math.max(cellW, f.bbox.w);
      cellH = Math.max(cellH, f.bbox.h);
    }
    continue;
  }
  
  if (!existsSync(dirPath)) {
    console.log(`Placeholder para ${a.name}: usando rotación south`);
    mkdirSync(dirPath, { recursive: true });
    const rotBuf = readFileSync(join(SRC, 'rotations', 'south.png'));
    writeFileSync(join(dirPath, 'frame_000.png'), rotBuf);
    const png = PNG.sync.read(rotBuf);
    const b = bbox(png);
    animData[a.name] = { frames: [{ png, bbox: b, file: 'frame_000.png' }], n: 1, dir: a.dir, framesMeta: [] };
    cellW = Math.max(cellW, b.w);
    cellH = Math.max(cellH, b.h);
    continue;
  }
  
  const files = readdirSync(dirPath).filter(f => f.endsWith('.png')).sort();
  const n = Math.min(a.frames, files.length);
  const frames = [];
  for (let i = 0; i < n; i++) {
    const buf = readFileSync(join(dirPath, files[i]));
    const png = PNG.sync.read(buf);
    const b = bbox(png);
    frames.push({ png, bbox: b, file: files[i] });
    cellW = Math.max(cellW, b.w);
    cellH = Math.max(cellH, b.h);
  }
  animData[a.name] = { frames, n, dir: a.dir, framesMeta: [] };
}

// Asegurar múltiplo de 2 para crisp pixel art
cellW = Math.ceil(cellW / 2) * 2;
cellH = Math.ceil(cellH / 2) * 2;

console.log(`Cell size: ${cellW}x${cellH}`);

const totalFrames = ANIMS.reduce((s, a) => animData[a.name] ? s + animData[a.name].n : s, 0);
const sheetW = cellW * totalFrames;
const sheetH = cellH;
console.log(`Sheet: ${sheetW}x${sheetH}, total frames: ${totalFrames}`);

const sheet = new PNG({ width: sheetW, height: sheetH });
let offsetX = 0;
const meta = {};

for (const a of ANIMS) {
  const ad = animData[a.name];
  if (!ad) { console.log(`SALTANDO ${a.name} (no descargado)`); continue; }
  const framesMeta = [];
  for (const fr of ad.frames) {
    const { png, bbox: b } = fr;
    const cropW = b.w, cropH = b.h;
    const dx = Math.floor((cellW - cropW) / 2);
    const dy = cellH - cropH;
    for (let y = 0; y < cropH; y++) {
      for (let x = 0; x < cropW; x++) {
        const si = ((b.y + y) * png.width + (b.x + x)) * 4;
        const di = ((dy + y) * sheetW + (offsetX + dx + x)) * 4;
        sheet.data[di] = png.data[si];
        sheet.data[di + 1] = png.data[si + 1];
        sheet.data[di + 2] = png.data[si + 2];
        sheet.data[di + 3] = png.data[si + 3];
      }
    }
    const ax = dx + Math.floor(cropW / 2);
    const ay = dy + cropH;
    framesMeta.push({ x: offsetX + dx, y: dy, w: cropW, h: cropH, ax, ay });
    offsetX += cellW;
  }
  meta[a.name] = framesMeta;
}

mkdirSync(SRC, { recursive: true });
writeFileSync(join(SRC, 'sword.png'), PNG.sync.write(sheet));
console.log(`Escrito ${join(SRC, 'sword.png')}`);

writeFileSync(join(SRC, 'sword.json'), JSON.stringify(meta, null, 2));
console.log(`Escrito ${join(SRC, 'sword.json')}`);

const missing = ANIMS.filter(a => !animData[a.name]);
console.log('Animaciones pendientes de descarga:', missing.map(a => a.name));