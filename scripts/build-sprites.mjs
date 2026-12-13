import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync, statSync } from 'fs';
import { join, basename } from 'path';
import { PNG } from 'pngjs';

const ROOT = '/home/ruix/Proyectos/reino-del-vacio';
const RAW = join(ROOT, 'public/sprites/raw');
const OUT = join(ROOT, 'public/sprites');

// Configuración de personajes y sus animaciones
const CHARACTERS = {
  sword: {
    name: 'Samurái (FREE_Samurai 2D Pixel Art v1.2)',
    srcDir: 'FREE_Samurai 2D Pixel Art v1.2/Sprites',
    frameSize: { w: 96, h: 96 },
    anims: {
      idle: { file: 'IDLE.png', frames: 10 },
      walk: { file: 'RUN.png', frames: 16 }, // usar run para walk y run
      run: { file: 'RUN.png', frames: 16 },
      attack: { file: 'ATTACK 1.png', frames: 7 },
      hurt: { file: 'HURT.png', frames: 4 },
      // Animaciones derivadas
      jump: { reuse: 'walk', frames: 4, indices: [1, 3, 5, 7] }, // frames de zancada
      dash: { reuse: 'run', frames: 8, indices: [0, 2, 4, 6, 8, 10, 12, 14] },
      block: { reuse: 'idle', frames: 4 },
      getup: { reuse: 'idle', frames: 4 },
      down: { reuse: 'hurt', frames: 4 },
      air: { reuse: 'jump', frames: 1 },
      combo: { reuse: 'attack', frames: 1 },
      counter: { reuse: 'attack', frames: 1 },
      ultimate: { reuse: 'attack', frames: 1 },
    },
    anchor: { x: 0.5, y: 1.0 }, // pies centrados
  },
  archer: {
    name: 'Arquera (Huntress 2)',
    srcDir: 'Huntress 2/Sprites/Character',
    frameSize: { w: 100, h: 100 },
    anims: {
      idle: { file: 'Idle.png', frames: 10 },
      walk: { file: 'Run.png', frames: 8 },
      run: { file: 'Run.png', frames: 8 },
      attack: { file: 'Attack.png', frames: 6 },
      hurt: { file: 'Get Hit.png', frames: 3 },
      death: { file: 'Death.png', frames: 10 },
      fall: { file: 'Fall.png', frames: 2 },
      jump: { file: 'Jump.png', frames: 2 },
      // Animaciones derivadas
      dash: { reuse: 'run', frames: 8 },
      block: { reuse: 'idle', frames: 4 },
      getup: { reuse: 'idle', frames: 4 },
      down: { reuse: 'hurt', frames: 3 },
      air: { reuse: 'jump', frames: 2 },
      combo: { reuse: 'attack', frames: 1 },
      counter: { reuse: 'attack', frames: 1 },
      ultimate: { reuse: 'attack', frames: 1 },
    },
    anchor: { x: 0.5, y: 1.0 },
    // Flecha separada
    arrow: {
      srcDir: 'Huntress 2/Sprites/Arrow',
      static: { file: 'Static.png', frames: 1, size: { w: 24, h: 5 } },
      move: { file: 'Move.png', frames: 1, size: { w: 48, h: 5 } }, // se anima por código
    },
  },
  fan: {
    name: 'Danzante (Martial Hero 2)',
    srcDir: 'Martial Hero 2/Sprites',
    frameSize: { w: 200, h: 200 },
    anims: {
      idle: { file: 'Idle.png', frames: 4 },
      walk: { file: 'Run.png', frames: 8 },
      run: { file: 'Run.png', frames: 8 },
      attack: { file: 'Attack1.png', frames: 4 },
      attack2: { file: 'Attack2.png', frames: 4 },
      hurt: { file: 'Take hit.png', frames: 3 },
      death: { file: 'Death.png', frames: 7 },
      fall: { file: 'Fall.png', frames: 2 },
      jump: { file: 'Jump.png', frames: 2 },
      // Animaciones derivadas
      dash: { reuse: 'run', frames: 8 },
      block: { reuse: 'idle', frames: 4 },
      getup: { reuse: 'idle', frames: 4 },
      down: { reuse: 'hurt', frames: 3 },
      air: { reuse: 'jump', frames: 2 },
      combo: { reuse: 'attack2', frames: 4 },
      counter: { reuse: 'attack', frames: 1 },
      ultimate: { reuse: 'attack2', frames: 4 },
      dance: { reuse: 'attack2', frames: 4 }, // para ultimate
    },
    anchor: { x: 0.5, y: 1.0 },
  },
  chain: {
    name: 'Flagelante (EVil Wizard 2)',
    srcDir: 'EVil Wizard 2/Sprites',
    frameSize: { w: 250, h: 250 },
    anims: {
      idle: { file: 'Idle.png', frames: 8 },
      walk: { file: 'Run.png', frames: 8 },
      run: { file: 'Run.png', frames: 8 },
      attack: { file: 'Attack1.png', frames: 8 },
      attack2: { file: 'Attack2.png', frames: 8 },
      hurt: { file: 'Take hit.png', frames: 3 },
      death: { file: 'Death.png', frames: 7 },
      fall: { file: 'Fall.png', frames: 2 },
      jump: { file: 'Jump.png', frames: 2 },
      // Animaciones derivadas
      dash: { reuse: 'run', frames: 8 },
      block: { reuse: 'idle', frames: 4 },
      getup: { reuse: 'idle', frames: 4 },
      down: { reuse: 'hurt', frames: 3 },
      air: { reuse: 'jump', frames: 2 },
      combo: { reuse: 'attack2', frames: 4 },
      counter: { reuse: 'attack', frames: 1 },
      ultimate: { reuse: 'attack2', frames: 8 },
      chainsp: { reuse: 'attack2', frames: 4 }, // special chain lash
      storm: { reuse: 'attack2', frames: 8 }, // ultimate storm
    },
    anchor: { x: 0.5, y: 1.0 },
  },
};

// Calcular bounding box de píxeles no transparentes
function bbox(png) {
  const { data, width, height } = png;
  let minX = width, minY = height, maxX = -1, maxY = -1;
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

// Clonar PNG
function clonePNG(png) {
  const copy = new PNG({ width: png.width, height: png.height });
  png.data.copy(copy.data);
  return copy;
}

// Recortar un frame individual y centrarlo según anchor
function cropAndCenter(framePng, charConfig, animName, frameIndex) {
  const b = bbox(framePng);
  const cropped = new PNG({ width: b.w, height: b.h });
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const si = ((b.y + y) * framePng.width + (b.x + x)) * 4;
      const di = (y * b.w + x) * 4;
      cropped.data[di] = framePng.data[si];
      cropped.data[di + 1] = framePng.data[si + 1];
      cropped.data[di + 2] = framePng.data[si + 2];
      cropped.data[di + 3] = framePng.data[si + 3];
    }
  }
  return { png: cropped, bbox: b };
}

// Leer una tira de sprites y extraer frames individuales
function extractFrames(sheetPath, frameW, frameH, count) {
  const buf = readFileSync(sheetPath);
  const sheet = PNG.sync.read(buf);
  const frames = [];
  const cols = Math.floor(sheet.width / frameW);
  for (let i = 0; i < count; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * frameW;
    const y = row * frameH;
    const frame = new PNG({ width: frameW, height: frameH });
    for (let fy = 0; fy < frameH; fy++) {
      for (let fx = 0; fx < frameW; fx++) {
        const si = ((y + fy) * sheet.width + (x + fx)) * 4;
        const di = (fy * frameW + fx) * 4;
        frame.data[di] = sheet.data[si];
        frame.data[di + 1] = sheet.data[si + 1];
        frame.data[di + 2] = sheet.data[si + 2];
        frame.data[di + 3] = sheet.data[si + 3];
      }
    }
    frames.push(frame);
  }
  return frames;
}

// Procesar un personaje completo
function processCharacter(key, config) {
  console.log(`\n=== Procesando ${config.name} (${key}) ===`);
  
  const srcBase = join(RAW, config.srcDir);
  const animData = {};
  let cellW = 0, cellH = 0;
  const allFrames = []; // para calcular tamaño de celda global
  
  // Primera pasada: extraer y recortar todos los frames
  for (const [animName, animConfig] of Object.entries(config.anims)) {
    if (animConfig.reuse) continue; // se procesa después
    
    const sheetPath = join(srcBase, animConfig.file);
    if (!existsSync(sheetPath)) {
      console.log(`  ⚠️  Archivo no encontrado: ${sheetPath}`);
      continue;
    }
    
    const frameW = config.frameSize.w;
    const frameH = config.frameSize.h;
    const frames = extractFrames(sheetPath, frameW, frameH, animConfig.frames);
    
    const processedFrames = [];
    for (let i = 0; i < frames.length; i++) {
      const { png, bbox: b } = cropAndCenter(frames[i], config, animName, i);
      
      // Calcular anchor point (centro de pies)
      // anchor.x = 0.5 significa centro horizontal
      // anchor.y = 1.0 significa pies en la base
      const ax = Math.round(png.width * config.anchor.x);
      const ay = Math.round(png.height * config.anchor.y);
      
      processedFrames.push({
        png,
        bbox: { w: png.width, h: png.height },
        ax,
        ay,
      });
      
      cellW = Math.max(cellW, png.width);
      cellH = Math.max(cellH, png.height);
      allFrames.push({ w: png.width, h: png.height, ax, ay });
    }
    
    animData[animName] = { frames: processedFrames, n: processedFrames.length, dir: 'south' };
    console.log(`  ${animName}: ${processedFrames.length} frames`);
  }
  
  // Segunda pasada: animaciones derivadas (reuse)
  for (const [animName, animConfig] of Object.entries(config.anims)) {
    if (!animConfig.reuse) continue;
    
    const src = animData[animConfig.reuse];
    if (!src) {
      console.log(`  ⚠️  Fuente para reuse no encontrada: ${animConfig.reuse} -> ${animName}`);
      continue;
    }
    
    let frames;
    if (animConfig.indices) {
      frames = animConfig.indices.map(i => src.frames[i % src.frames.length]);
    } else {
      frames = src.frames.slice(0, animConfig.frames);
    }
    
    // Clonar frames para evitar referencias compartidas
    const clonedFrames = frames.map(f => ({
      png: clonePNG(f.png),
      bbox: { ...f.bbox },
      ax: f.ax,
      ay: f.ay,
    }));
    
    for (const f of clonedFrames) {
      cellW = Math.max(cellW, f.bbox.w);
      cellH = Math.max(cellH, f.bbox.h);
      allFrames.push({ w: f.bbox.w, h: f.bbox.h, ax: f.ax, ay: f.ay });
    }
    
    animData[animName] = { frames: clonedFrames, n: clonedFrames.length, dir: 'south' };
    console.log(`  ${animName} (reuse ${animConfig.reuse}): ${clonedFrames.length} frames`);
  }
  
  // Ajustar tamaño de celda a múltiplo de 2 para pixel art crisp
  cellW = Math.ceil(cellW / 2) * 2;
  cellH = Math.ceil(cellH / 2) * 2;
  
  console.log(`  Cell size: ${cellW}x${cellH}`);
  
  // Construir spritesheet horizontal
  const animOrder = Object.keys(config.anims);
  const totalFrames = animOrder.reduce((s, a) => s + (animData[a]?.n || 0), 0);
  const sheetW = cellW * totalFrames;
  const sheetH = cellH;
  
  console.log(`  Sheet: ${sheetW}x${sheetH}, total frames: ${totalFrames}`);
  
  const sheet = new PNG({ width: sheetW, height: sheetH });
  let offsetX = 0;
  const meta = {};
  
  for (const animName of animOrder) {
    const ad = animData[animName];
    if (!ad) continue;
    
    const framesMeta = [];
    for (const fr of ad.frames) {
      const { png, bbox: b, ax, ay } = fr;
      const cropW = png.width;
      const cropH = png.height;
      
      // Centrar en la celda
      const dx = Math.floor((cellW - cropW) / 2);
      // Alinear pies: bottom de la celda = bottom del frame + (ay - cropH)
      const dy = cellH - cropH - (ay - cropH); // = cellH - ay
      
      // Copiar píxeles
      for (let y = 0; y < cropH; y++) {
        for (let x = 0; x < cropW; x++) {
          const si = (y * cropW + x) * 4;
          const di = ((dy + y) * sheetW + (offsetX + dx + x)) * 4;
          const alpha = png.data[si + 3];
          if (alpha === 0) continue;
          sheet.data[di] = png.data[si];
          sheet.data[di + 1] = png.data[si + 1];
          sheet.data[di + 2] = png.data[si + 2];
          sheet.data[di + 3] = alpha;
        }
      }
      
      // Anchor point en coordenadas de la hoja
      const sheetAx = offsetX + dx + ax;
      const sheetAy = dy + ay;
      
      framesMeta.push({
        x: offsetX + dx,
        y: dy,
        w: cropW,
        h: cropH,
        ax: sheetAx,
        ay: sheetAy,
      });
      
      offsetX += cellW;
    }
    meta[animName] = framesMeta;
  }
  
  // Guardar spritesheet y JSON
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `${key}.png`), PNG.sync.write(sheet));
  writeFileSync(join(OUT, `${key}.json`), JSON.stringify(meta, null, 2));
  console.log(`  ✅ Guardado: ${key}.png + ${key}.json`);
  
  return { key, meta, cellW, cellH, totalFrames };
}

// Procesar flecha de la arquera
function processArrow() {
  console.log('\n=== Procesando Flecha (Archer) ===');
  const config = CHARACTERS.archer.arrow;
  const srcBase = join(RAW, config.srcDir);
  
  // Static arrow
  const staticPath = join(srcBase, config.static.file);
  const staticBuf = readFileSync(staticPath);
  const staticPng = PNG.sync.read(staticBuf);
  const staticB = bbox(staticPng);
  
  // Move arrow (para animación de vuelo)
  const movePath = join(srcBase, config.move.file);
  const moveBuf = readFileSync(movePath);
  const movePng = PNG.sync.read(moveBuf);
  const moveB = bbox(movePng);
  
  // Crear sheet pequeño para flechas
  const cellW = Math.max(staticB.w, moveB.w);
  const cellH = Math.max(staticB.h, moveB.h);
  const sheetW = cellW * 2;
  const sheetH = cellH;
  
  const sheet = new PNG({ width: sheetW, height: sheetH });
  
  // Static en frame 0
  for (let y = 0; y < staticB.h; y++) {
    for (let x = 0; x < staticB.w; x++) {
      const si = ((staticB.y + y) * staticPng.width + (staticB.x + x)) * 4;
      const di = (y * sheetW + x) * 4;
      const alpha = staticPng.data[si + 3];
      if (alpha === 0) continue;
      sheet.data[di] = staticPng.data[si];
      sheet.data[di + 1] = staticPng.data[si + 1];
      sheet.data[di + 2] = staticPng.data[si + 2];
      sheet.data[di + 3] = alpha;
    }
  }
  
  // Move en frame 1
  for (let y = 0; y < moveB.h; y++) {
    for (let x = 0; x < moveB.w; x++) {
      const si = ((moveB.y + y) * movePng.width + (moveB.x + x)) * 4;
      const di = (y * sheetW + (cellW + x)) * 4;
      const alpha = movePng.data[si + 3];
      if (alpha === 0) continue;
      sheet.data[di] = movePng.data[si];
      sheet.data[di + 1] = movePng.data[si + 1];
      sheet.data[di + 2] = movePng.data[si + 2];
      sheet.data[di + 3] = alpha;
    }
  }
  
  const meta = {
    static: [{ x: 0, y: 0, w: staticB.w, h: staticB.h, ax: Math.floor(staticB.w/2), ay: Math.floor(staticB.h/2) }],
    move: [{ x: cellW, y: 0, w: moveB.w, h: moveB.h, ax: Math.floor(moveB.w/2), ay: Math.floor(moveB.h/2) }],
  };
  
  writeFileSync(join(OUT, 'arrow.png'), PNG.sync.write(sheet));
  writeFileSync(join(OUT, 'arrow.json'), JSON.stringify(meta, null, 2));
  console.log(`  ✅ Guardado: arrow.png + arrow.json`);
}

// Procesar VFX ligeros - crear placeholders si no hay vfx-raw
function processVfx() {
  console.log('\n=== Procesando VFX ligeros ===');
  const vfxRaw = join(RAW, '../vfx-raw');
  const vfxOut = join(OUT, 'vfx');
  mkdirSync(vfxOut, { recursive: true });
  
  if (!existsSync(vfxRaw)) {
    console.log('  ⚠️  vfx-raw no encontrado, creando VFX procedurales simples...');
    createProceduralVfx(vfxOut);
    return;
  }
  
  // Buscar efectos de impacto, corte y explosión
  // Usaremos los efectos "packed" que son más ligeros
  const effectsToExtract = [
    { name: 'impact', search: 'impact', subdir: 'packed' },
    { name: 'slash', search: 'slash', subdir: 'packed' },
    { name: 'explosion', search: 'explosion|boom', subdir: 'packed' },
  ];
  
  let totalSize = 0;
  
  for (const eff of effectsToExtract) {
    // Buscar directorios que coincidan
    const findEffect = (dir, search) => {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === eff.subdir) {
            // Buscar sprite-sheet.png aquí
            const sheetPath = join(full, 'sprite-sheet.png');
            if (existsSync(sheetPath)) {
              return sheetPath;
            }
          }
          const found = findEffect(full, search);
          if (found) return found;
        }
      }
      return null;
    };
    
    const sheetPath = findEffect(vfxRaw, eff.search);
    if (sheetPath) {
      const buf = readFileSync(sheetPath);
      const png = PNG.sync.read(buf);
      const size = buf.length;
      totalSize += size;
      
      // Recortar a una sola animación si es una grid grande
      // Para simplificar, usamos el sheet completo si es pequeño
      const outPath = join(vfxOut, `${eff.name}.png`);
      writeFileSync(outPath, buf);
      
      // Crear meta simple (asumimos grid uniforme)
      const meta = {
        default: [{
          x: 0, y: 0, w: png.width, h: png.height,
          ax: Math.floor(png.width/2), ay: Math.floor(png.height/2)
        }]
      };
      writeFileSync(join(vfxOut, `${eff.name}.json`), JSON.stringify(meta, null, 2));
      console.log(`  ${eff.name}: ${(size/1024).toFixed(1)} KB - ${png.width}x${png.height}`);
    } else {
      console.log(`  ⚠️  No encontrado: ${eff.name}`);
    }
  }
  
  console.log(`  Total VFX: ${(totalSize/1024).toFixed(1)} KB`);
  
  if (totalSize > 150 * 1024) {
    console.log('  ⚠️  ADVERTENCIA: VFX superan 150 KB');
  }
}

// Crear VFX procedurales simples (pixel art) para impacto, corte y explosión
function createProceduralVfx(outDir) {
  const effects = [
    { name: 'impact', w: 32, h: 32, frames: 4 },
    { name: 'slash', w: 64, h: 32, frames: 5 },
    { name: 'explosion', w: 48, h: 48, frames: 6 },
  ];
  
  for (const eff of effects) {
    const sheetW = eff.w * eff.frames;
    const sheetH = eff.h;
    const sheet = new PNG({ width: sheetW, height: sheetH });
    
    for (let f = 0; f < eff.frames; f++) {
      const progress = f / (eff.frames - 1);
      const cx = f * eff.w + Math.floor(eff.w / 2);
      const cy = Math.floor(eff.h / 2);
      
      if (eff.name === 'impact') {
        // Impacto: anillo expandiéndose + chispas
        const maxR = Math.min(eff.w, eff.h) * 0.4;
        const r = maxR * progress;
        const alpha = Math.floor(255 * (1 - progress));
        
        for (let y = 0; y < eff.h; y++) {
          for (let x = 0; x < eff.w; x++) {
            const dx = x - Math.floor(eff.w / 2);
            const dy = y - Math.floor(eff.h / 2);
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist >= r - 2 && dist <= r + 2) {
              const si = (f * eff.w + x) * 4 + sheetW * y * 4;
              const c = progress < 0.3 ? 255 : (progress < 0.6 ? 255 : 200);
              sheet.data[si] = c;     // R
              sheet.data[si + 1] = c > 200 ? 200 : 100; // G
              sheet.data[si + 2] = 50; // B
              sheet.data[si + 3] = alpha;
            }
            
            // Partículas centrales (frame 0-1)
            if (f < 2 && dist < 4) {
              const si = (f * eff.w + x) * 4 + sheetW * y * 4;
              sheet.data[si] = 255;
              sheet.data[si + 1] = 255;
              sheet.data[si + 2] = 200;
              sheet.data[si + 3] = 255;
            }
          }
        }
      } else if (eff.name === 'slash') {
        // Corte: línea diagonal que crece y desaparece
        const length = eff.w * 0.8 * progress;
        const alpha = Math.floor(255 * (1 - progress * 0.5));
        
        for (let y = 0; y < eff.h; y++) {
          for (let x = 0; x < eff.w; x++) {
            const dx = x - eff.w * 0.1;
            const dy = y - cy;
            const dist = Math.abs(dy - dx * 0.3); // línea diagonal
            
            if (dx >= 0 && dx <= length && dist < 3) {
              const si = (f * eff.w + x) * 4 + sheetW * y * 4;
              sheet.data[si] = 255;
              sheet.data[si + 1] = 200;
              sheet.data[si + 2] = 50;
              sheet.data[si + 3] = alpha;
            }
          }
        }
      } else if (eff.name === 'explosion') {
        // Explosión: círculos concéntricos expandiéndose
        const maxR = Math.min(eff.w, eff.h) * 0.45;
        const r = maxR * progress;
        const innerR = maxR * 0.3 * progress;
        
        for (let y = 0; y < eff.h; y++) {
          for (let x = 0; x < eff.w; x++) {
            const dx = x - cx + f * eff.w;
            const dy = y - cy;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            let color = null;
            let alpha = 0;
            
            if (dist <= innerR) {
              // Núcleo blanco
              color = [255, 255, 220];
              alpha = Math.floor(255 * (1 - progress));
            } else if (dist <= r) {
              // Anillo naranja/rojo
              color = [255, 150 - progress * 100, 30];
              alpha = Math.floor(200 * (1 - progress * 0.7));
            } else if (dist <= r + 4 && progress > 0.5) {
              // Humo exterior
              color = [80, 40, 20];
              alpha = Math.floor(100 * (1 - progress));
            }
            
            if (color) {
              const si = (f * eff.w + x) * 4 + sheetW * y * 4;
              sheet.data[si] = color[0];
              sheet.data[si + 1] = color[1];
              sheet.data[si + 2] = color[2];
              sheet.data[si + 3] = alpha;
            }
          }
        }
      }
    }
    
    const outPath = join(outDir, `${eff.name}.png`);
    writeFileSync(outPath, PNG.sync.write(sheet));
    
    const meta = {
      default: Array.from({ length: eff.frames }, (_, i) => ({
        x: i * eff.w,
        y: 0,
        w: eff.w,
        h: eff.h,
        ax: Math.floor(eff.w / 2),
        ay: Math.floor(eff.h / 2),
      }))
    };
    writeFileSync(join(outDir, `${eff.name}.json`), JSON.stringify(meta, null, 2));
    
    const stats = statSync(outPath);
    console.log(`  ${eff.name}: ${(stats.size/1024).toFixed(1)} KB - ${sheetW}x${sheetH} (${eff.frames} frames)`);
  }
  
  console.log('  ✅ VFX procedurales creados');
}

// MAIN
console.log('🚀 Iniciando build de sprites...');

// Procesar 4 personajes
const results = [];
for (const [key, config] of Object.entries(CHARACTERS)) {
  results.push(processCharacter(key, config));
}

// Procesar flecha
processArrow();

// Procesar VFX
processVfx();

// Limpiar raw y vfx-raw
console.log('\n=== Limpiando directorios raw ===');
rmSync(join(RAW), { recursive: true, force: true });
rmSync(join(ROOT, 'public/sprites/vfx-raw'), { recursive: true, force: true });
console.log('  ✅ Eliminados: public/sprites/raw/ y public/sprites/vfx-raw/');

console.log('\n🎉 Build completado!');
console.log('\nResumen:');
for (const r of results) {
  console.log(`  ${r.key}: ${r.totalFrames} frames, celda ${r.cellW}x${r.cellH}`);
}