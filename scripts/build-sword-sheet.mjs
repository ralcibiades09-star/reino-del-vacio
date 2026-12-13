import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';
import { PNG } from 'pngjs';

const ROOT = '/home/ruix/Proyectos/reino-del-vacio';
const SRC = join(ROOT, 'public/sprites/sword');

// Animaciones y sus frames (ya descargados en public/sprites/sword/animations/<anim>/<dir>/frame_NNN.png)
const ANIMS = [
  { name: 'idle', dir: 'east', frames: 4, srcDir: 'breathing_idle' },   // breathing_idle
  { name: 'walk', dir: 'south', frames: 8 },
  { name: 'run', dir: 'south', frames: 8 },
  { name: 'jump', dir: 'south', frames: 1 }, // placeholder: usa rotación
  { name: 'attack', dir: 'south', frames: 1 }, // placeholder: usa rotación
  // Placeholders reusando frames existentes (sin créditos para generar nuevas animaciones)
  { name: 'dash', dir: 'south', frames: 1, reuse: 'walk' },
  { name: 'dodge', dir: 'south', frames: 1, reuse: 'walk' },
  { name: 'block_start', dir: 'south', frames: 1, reuse: 'idle' },
  { name: 'block_hold', dir: 'south', frames: 1, reuse: 'idle' },
  { name: 'block_break', dir: 'south', frames: 1, reuse: 'attack' },
  { name: 'hurt_light', dir: 'south', frames: 1, reuse: 'idle' },
  { name: 'hurt_medium', dir: 'south', frames: 1, reuse: 'idle' },
  { name: 'hurt_heavy', dir: 'south', frames: 1, reuse: 'attack' },
  { name: 'hurt', dir: 'south', frames: 1, reuse: 'idle' },
  { name: 'down1', dir: 'south', frames: 1, reuse: 'idle' },
  { name: 'down2', dir: 'south', frames: 1, reuse: 'attack' },
  { name: 'getup_fast', dir: 'south', frames: 1, reuse: 'idle' },
  { name: 'getup_slow', dir: 'south', frames: 1, reuse: 'idle' },
  { name: 'crouch', dir: 'south', frames: 1, reuse: 'idle' },
  { name: 'aura', dir: 'south', frames: 1, reuse: 'idle' },
  { name: 'combo', dir: 'south', frames: 1, reuse: 'attack' },
  { name: 'counter', dir: 'south', frames: 1, reuse: 'attack' },
  { name: 'air', dir: 'south', frames: 1, reuse: 'jump' },
  { name: 'ultimate', dir: 'south', frames: 1, reuse: 'attack' },
];

// Recortar cada frame al bounding box del contenido no transparente.
// Pivot: ax = centro x del recorte, ay = borde inferior del recorte.
// cellW/cellH = máximo entre todos los recortes para celdas uniformes.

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

// Primera pasada: leer todos los frames, calcular bboxes, determinar cell size
const animData = {};
let cellW = 0, cellH = 0;

for (const a of ANIMS) {
  const actualDir = a.srcDir || a.name;
  const dirPath = join(SRC, 'animations', actualDir, a.dir);
  if (a.reuse) {
    // Reusar frames de otra animación ya procesada
    const src = animData[a.reuse];
    if (!src) throw new Error(`reuse: fuente ${a.reuse} no encontrada para ${a.name}`);
    const frames = src.frames.map(f => ({ ...f })); // shallow copy
    animData[a.name] = { frames, n: frames.length, dir: a.dir, framesMeta: [] };
    for (const f of frames) {
      cellW = Math.max(cellW, f.bbox.w);
      cellH = Math.max(cellH, f.bbox.h);
    }
    continue;
  }
  if (!existsSync(dirPath)) {
    // Placeholder: copiar una rotación como frame único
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

// Total de frames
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
    // Recortar al bbox
    const cropW = b.w, cropH = b.h;
    // Posicionar en la celda: centrado en X, alineado al fondo en Y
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
    // Pivot: centro x del recorte, borde inferior del recorte (relativo a la celda)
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
