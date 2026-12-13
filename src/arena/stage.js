/** Sistema de escenarios procedurales estilo Blasphemous - sin imágenes externas, 100% canvas */
import { W, H, FLOOR_Y, clamp, rnd, g } from './constants.js';
import { STAGES } from './stageData.js';
import { PAL } from './data.js';
import { fxe, noise, beep, spark, addFX, SP } from './fx.js';
import { w, fl, pl } from './state.js';
import { camShake } from './camera.js';

// ---- Estado del escenario ----
export let stageIdx = 0;
export let stageAuto = true;
export let stageFocus = W / 2;
export let stageToast = 0;
export let stageRounds = 0;
export let AMB = [];

// Capas de fondo generadas proceduralmente (far, mid, ground)
export let bgLayers = [];

// Partículas de atmósfera gótica (máx 30 total para móviles)
export let ASH = [];   // ceniza/polvo flotando
export let FOG = [];   // neblina baja en el suelo

export const stageFx = {
  kx: 0, ky: 0, kvx: 0, kvy: 0,
  flash: 0, glow: 0, pulse: 0,
  pulseX: W / 2, pulseY: H * .3,
  bolt: 0, boltSegs: null,
  wave: 0, waveX: W / 2, waveY: FLOOR_Y,
  gust: 0, gustX: W / 2, gustDir: 1,
  flick: 0, fog: 0, fogX: W / 2, fogY: H * .5,
  autoT: 4,
  // Tinte ambiental para ataques especiales (Blasphemous style)
  tint: { r: 255, g: 0, b: 0, a: 0, t: 0 }
};

const stageBtns = [];

export function stageDef() { return STAGES[stageIdx]; }

export function stageRoundBump() { return stageRounds++; }

/** Genera las capas de fondo proceduralmente (sin cargar imágenes) */
export function generateBgLayers(def) {
  // ---- Capa FAR: cielo oscuro con luna/eclipse y arquitectura distante ----
  const farCanvas = document.createElement('canvas');
  farCanvas.width = W;
  farCanvas.height = H;
  const farCtx = farCanvas.getContext('2d');
  farCtx.imageSmoothingEnabled = false;
  drawFarLayer(farCtx, def);

  // ---- Capa MID: arquitectura gótica media (torres, arcos, campanarios) ----
  const midCanvas = document.createElement('canvas');
  midCanvas.width = W;
  midCanvas.height = H;
  const midCtx = midCanvas.getContext('2d');
  midCtx.imageSmoothingEnabled = false;
  drawMidLayer(midCtx, def);

  // ---- Capa FOG/GROUND: suelo de piedra + neblina baja ----
  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = W;
  fogCanvas.height = H;
  const fogCtx = fogCanvas.getContext('2d');
  fogCtx.imageSmoothingEnabled = false;
  drawFogLayer(fogCtx, def);

  bgLayers = [
    { img: farCanvas, key: 'far', speed: 0.18, offsetX: 0, offsetY: 0, visible: true },
    { img: midCanvas, key: 'mid', speed: 0.55, offsetX: 0, offsetY: 0, visible: true },
    { img: fogCanvas, key: 'fog', speed: 0.02, offsetX: 0, offsetY: 0, visible: true }
  ];
}

function drawFarLayer(ctx, def) {
  // Cielo degradado oscuro
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.7);
  const baseR = parseInt(def.col.slice(1, 3), 16);
  const baseG = parseInt(def.col.slice(3, 5), 16);
  const baseB = parseInt(def.col.slice(5, 7), 16);
  skyGrad.addColorStop(0, `rgba(${Math.max(0, baseR - 80)},${Math.max(0, baseG - 80)},${Math.max(0, baseB - 60)},1)`);
  skyGrad.addColorStop(0.4, `rgba(${Math.max(0, baseR - 40)},${Math.max(0, baseG - 40)},${Math.max(0, baseB - 30)},1)`);
  skyGrad.addColorStop(1, '#05030c');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H * 0.7);

  // Luna / Eclipse central
  const cx = def.focus[0] * W;
  const cy = def.focus[1] * H;
  const moonR = 38;
  
  if (def.key === 'eclipse-volcan') {
    // Eclipse: luna negra con corona carmesí
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, moonR + 12);
    grad.addColorStop(0, '#1a0810');
    grad.addColorStop(0.6, '#0a0408');
    grad.addColorStop(0.85, '#2a0a12');
    grad.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - moonR - 12, cy - moonR - 12, (moonR + 12) * 2, (moonR + 12) * 2);
    // Corona del eclipse
    ctx.strokeStyle = '#ff5a1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, moonR + 4, moonR + 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // Luna normal pálida
    const grad = ctx.createRadialGradient(cx - 8, cy - 8, 0, cx - 8, cy - 8, moonR);
    grad.addColorStop(0, '#fff8e8');
    grad.addColorStop(0.4, '#e8d8b8');
    grad.addColorStop(1, '#a89878');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, moonR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Siluetas de arquitectura lejana (múltiples capas para profundidad)
  drawDistantArchitecture(ctx, def, 3);
}

function drawMidLayer(ctx, def) {
  // Arquitectura gótica media (más detallada)
  drawDistantArchitecture(ctx, def, 2);
  
  // Detalles: gárgolas, cruces, ventanas
  drawGothicDetails(ctx, def);
}

function drawFogLayer(ctx, def) {
  // Suelo de piedra
  const groundGrad = ctx.createLinearGradient(0, FLOOR_Y - 20, 0, H);
  groundGrad.addColorStop(0, '#1a1218');
  groundGrad.addColorStop(0.3, '#120a10');
  groundGrad.addColorStop(1, '#080406');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, FLOOR_Y - 20, W, H - FLOOR_Y + 20);

  // Textura de losas de piedra (líneas sutiles)
  ctx.strokeStyle = 'rgba(80,50,60,0.15)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_Y - 20);
    ctx.lineTo(x + rnd(-4, 4), H);
    ctx.stroke();
  }
  for (let y = FLOOR_Y; y < H; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y + rnd(-3, 3));
    ctx.stroke();
  }

  // Neblina baja (gradiente desde el suelo)
  const fogColor = hexToRgb(def.col2 || def.col);
  const fogGrad = ctx.createLinearGradient(0, H * 0.6, 0, H);
  fogGrad.addColorStop(0, `rgba(${fogColor.r},${fogColor.g},${fogColor.b},0)`);
  fogGrad.addColorStop(0.3, `rgba(${fogColor.r},${fogColor.g},${fogColor.b},0.06)`);
  fogGrad.addColorStop(0.6, `rgba(${fogColor.r},${fogColor.g},${fogColor.b},0.12)`);
  fogGrad.addColorStop(1, `rgba(${fogColor.r},${fogColor.g},${fogColor.b},0.22)`);
  ctx.fillStyle = fogGrad;
  ctx.fillRect(0, H * 0.6, W, H * 0.4);
}

function drawDistantArchitecture(ctx, def, layer) {
  // layer 3 = far (más simple), 2 = mid (más detalle)
  const baseY = layer === 3 ? H * 0.55 : FLOOR_Y - 10;
  const color = layer === 3 ? '#0d0610' : '#150a12';
  const accentColor = def.key === 'eclipse-volcan' ? '#3a1014' : 
                     def.key === 'rios-lava' ? '#3a1408' :
                     def.key === 'canon-atardecer' ? '#3a2408' : '#1a0a2a';
  
  // Torres principales
  const towerCount = layer === 3 ? 4 : 6;
  for (let i = 0; i < towerCount; i++) {
    const x = (i + 0.5) * (W / towerCount) + (layer === 3 ? 0 : rnd(-20, 20));
    const h = layer === 3 ? rnd(80, 140) : rnd(100, 180);
    const w = layer === 3 ? rnd(28, 40) : rnd(32, 48);
    const towerX = Math.round(x - w / 2);
    const towerY = Math.round(baseY - h);
    
    // Cuerpo de la torre
    ctx.fillStyle = color;
    ctx.fillRect(towerX, towerY, w, h);
    
    // Techo puntiagudo
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(towerX - 4, towerY);
    ctx.lineTo(towerX + w / 2, towerY - rnd(18, 30));
    ctx.lineTo(towerX + w + 4, towerY);
    ctx.fill();
    
    // Ventanas/ventanales
    ctx.fillStyle = '#080408';
    const winCount = layer === 3 ? 2 : 3;
    for (let j = 0; j < winCount; j++) {
      const wx = towerX + 4 + (j % 2) * (w - 16);
      const wy = towerY + 12 + j * 30;
      if (wy < towerY + h - 20) {
        ctx.fillRect(wx, wy, 6, 10);
        // Marco de ventana
        ctx.strokeStyle = '#2a1a2a';
        ctx.lineWidth = 1;
        ctx.strokeRect(wx - 1, wy - 1, 8, 12);
      }
    }
    
    // Detalles extra en capa media
    if (layer === 2) {
      // Almenas
      ctx.fillStyle = accentColor;
      for (let k = 0; k < 4; k++) {
        const bx = towerX + k * (w / 4);
        ctx.fillRect(Math.round(bx), towerY - 2, 4, 8);
      }
      // Cruz en la torre más alta
      if (i === Math.floor(towerCount / 2)) {
        ctx.strokeStyle = '#4a2a3a';
        ctx.lineWidth = 2;
        const crossX = towerX + w / 2;
        const crossY = towerY - 10;
        ctx.beginPath();
        ctx.moveTo(crossX, crossY - 14);
        ctx.lineTo(crossX, crossY + 2);
        ctx.moveTo(crossX - 8, crossY - 6);
        ctx.lineTo(crossX + 8, crossY - 6);
        ctx.stroke();
      }
    }
  }
  
  // Arcos y puentes conectando (solo capa media)
  if (layer === 2) {
    ctx.strokeStyle = '#2a1a2a';
    ctx.lineWidth = 3;
    for (let i = 0; i < towerCount - 1; i++) {
      const x1 = (i + 0.5) * (W / towerCount) + rnd(-20, 20);
      const x2 = (i + 1.5) * (W / towerCount) + rnd(-20, 20);
      const y = baseY - rnd(30, 60);
      ctx.beginPath();
      ctx.moveTo(Math.round(x1), Math.round(y));
      ctx.quadraticCurveTo(Math.round((x1 + x2) / 2), Math.round(y - rnd(15, 30)), Math.round(x2), Math.round(y));
      ctx.stroke();
      
      // Columna central del arco
      ctx.fillStyle = '#1a0a12';
      ctx.fillRect(Math.round((x1 + x2) / 2) - 3, Math.round(y), 6, FLOOR_Y - y);
    }
  }
}

function drawGothicDetails(ctx, def) {
  // Gárgolas en esquinas
  ctx.fillStyle = '#0a0408';
  for (let i = 0; i < 8; i++) {
    const x = rnd(20, W - 20);
    const y = rnd(H * 0.3, FLOOR_Y - 40);
    const size = rnd(4, 8);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - size, y + size * 1.5);
    ctx.lineTo(x + size, y + size * 1.5);
    ctx.fill();
  }
  
  // Cruces dispersas
  ctx.strokeStyle = '#2a1a2a';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    const x = rnd(40, W - 40);
    const y = rnd(H * 0.25, FLOOR_Y - 60);
    ctx.beginPath();
    ctx.moveTo(x, y - 8);
    ctx.lineTo(x, y + 4);
    ctx.moveTo(x - 6, y - 2);
    ctx.lineTo(x + 6, y - 2);
    ctx.stroke();
  }
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const bigint = parseInt(h, 16);
  return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
}

// loadStageBg ahora solo genera las capas procedurales (ya no carga imagen DOM)
export function loadStageBg(def) {
  generateBgLayers(def);
}

// Compatibilidad: no-op (ya no usamos <img> en pelea.html)
export function updateStageBg() {}

export function setStageBg(def) { loadStageBg(def); }

/** Actualiza offsets de parallax basados en posición de cámara */
export function updateBgParallax(cam) {
  for (const layer of bgLayers) {
    if (!layer.visible) continue;
    const targetX = -cam.x * layer.speed;
    const targetY = -cam.y * layer.speed * 0.5;
    layer.offsetX += (targetX - layer.offsetX) * 0.12;
    layer.offsetY += (targetY - layer.offsetY) * 0.12;
  }
}

/** Dibuja las capas de fondo parallax (sin transform de cámara) */
export function drawBgParallax() {
  g.save();
  g.imageSmoothingEnabled = false;
  for (const layer of bgLayers) {
    if (!layer.visible || !layer.img) continue;
    const x = Math.floor(layer.offsetX);
    const y = Math.floor(layer.offsetY);
    g.drawImage(layer.img, x - W, y, W, H);
    g.drawImage(layer.img, x, y, W, H);
    g.drawImage(layer.img, x + W, y, W, H);
  }
  g.restore();
}

function makeAmb(def) {
  const p = {
    x: rnd(-10, W + 10), y: rnd(0, H),
    vx: rnd(def.ambVx[0], def.ambVx[1]), vy: rnd(def.ambVy[0], def.ambVy[1]),
    size: rnd(def.ambSize[0], def.ambSize[1]),
    c: def.ambCols[(Math.random() * def.ambCols.length) | 0],
    ph: rnd(0, 6.283), a: rnd(.25, .8), depth: rnd(.15, 1), sp: rnd(.5, 1.6)
  };
  p.bvx = p.vx; p.bvy = p.vy;
  return p;
}

export function resetAmbient(def) {
  AMB = [];
  // Reducido a ambCount (máx 30) para móviles
  for (let i = 0; i < (def.ambCount || 30); i++) AMB.push(makeAmb(def));
  
  // Ceniza (ASH) - máx 20 partículas
  ASH = [];
  for (let i = 0; i < Math.min(20, (def.ambCount || 30) * 0.6); i++) {
    ASH.push({
      x: rnd(0, W), y: rnd(FLOOR_Y, H),
      vx: rnd(-8, 8), vy: rnd(-15, -4),
      size: rnd(1, 2),
      c: def.ambCols[(Math.random() * def.ambCols.length) | 0],
      a: rnd(0.15, 0.45),
      ph: rnd(0, 6.283),
      sp: rnd(0.3, 0.8)
    });
  }
  
  // Neblina baja (FOG) - máx 15 partículas
  FOG = [];
  for (let i = 0; i < 15; i++) {
    FOG.push({
      x: rnd(0, W), y: rnd(FLOOR_Y - 20, FLOOR_Y + 40),
      vx: rnd(-12, 12), vy: rnd(-2, 2),
      size: rnd(8, 24),
      c: def.col2 || def.col,
      a: rnd(0.08, 0.22),
      ph: rnd(0, 6.283),
      sp: rnd(0.15, 0.4)
    });
  }
}

function refreshStageUI() {
  stageBtns.forEach((b, i) => b.classList.toggle('sel', i === stageIdx && !stageAuto));
  const ab = document.getElementById('auto-stage');
  if (ab) { ab.classList.toggle('on', stageAuto); ab.textContent = 'ROTAR: ' + (stageAuto ? 'SÍ' : 'NO'); }
}

export function setStage(i) {
  stageIdx = ((i % STAGES.length) + STAGES.length) % STAGES.length;
  const def = stageDef();
  stageFocus = W / 2;
  Object.assign(stageFx, {
    kx: 0, ky: 0, kvx: 0, kvy: 0, flash: 0, glow: 0, pulse: 0,
    pulseX: def.focus[0] * W, pulseY: def.focus[1] * H,
    bolt: 0, boltSegs: null, wave: 0, waveX: W / 2, waveY: FLOOR_Y,
    gust: 0, gustX: W / 2, gustDir: 1, flick: 0, fog: 0,
    fogX: W / 2, fogY: H * .5, autoT: rnd(3.5, 7),
    tint: { r: 255, g: 0, b: 0, a: 0, t: 0 }
  });
  stageToast = 2.2;
  resetAmbient(def);
  refreshStageUI();
  loadStageBg(def);
}

export function buildStageUI() {
  const host = document.getElementById('stages'); if (!host) return;
  const lab = document.createElement('span'); lab.textContent = 'ESCENARIO:'; host.appendChild(lab);
  STAGES.forEach((s, i) => {
    const b = document.createElement('button');
    b.textContent = s.name; b.title = s.name;
    b.onclick = () => { stageAuto = false; setStage(i); try { beep(520, 780, .06, 'square', .04); } catch (e) { } };
    host.appendChild(b);
    stageBtns.push(b);
  });
  const ab = document.createElement('button');
  ab.id = 'auto-stage'; ab.className = 'auto';
  ab.onclick = () => { stageAuto = !stageAuto; if (stageAuto) setStage(stageIdx + 1); else refreshStageUI(); try { beep(stageAuto ? 640 : 360, stageAuto ? 920 : 220, .08, 'square', .05); } catch (e) { } };
  host.appendChild(ab);
  refreshStageUI();
}

function makeBoltSegs(x0, y0, x1, y1) {
  const segs = []; const N = 10; let x = x0, y = y0;
  for (let i = 1; i <= N; i++) {
    const t = i / N, nx = x0 + (x1 - x0) * t + rnd(-18, 18), ny = y0 + (y1 - y0) * t;
    segs.push([x, y, nx, ny]); x = nx; y = ny;
    if (i === 4 || i === 7) {
      let bx = nx, by = ny;
      for (let j = 0; j < 3; j++) {
        const bx2 = bx + rnd(-32, 32), by2 = by + rnd(10, 30);
        segs.push([bx, by, bx2, by2]); bx = bx2; by = by2;
      }
    }
  }
  return segs;
}

function autoLightning(def) {
  stageFx.bolt = 1; stageFx.flash = Math.max(stageFx.flash, .24); stageFx.pulse = Math.max(stageFx.pulse, .34);
  const cx = def.focus[0] * W;
  stageFx.boltSegs = makeBoltSegs(cx + rnd(-60, 60), 0, cx + rnd(-40, 40), H * .55);
}

function autoStageFx(def) {
  if (def.key === 'eclipse-volcan') autoLightning(def);
  else if (def.key === 'rios-lava') { stageFx.glow = Math.min(1.2, stageFx.glow + .4); stageFx.wave = Math.max(stageFx.wave, .4); stageFx.waveX = rnd(W * .2, W * .8); stageFx.waveY = FLOOR_Y; }
  else if (def.key === 'canon-atardecer') { stageFx.gust = Math.min(1.2, stageFx.gust + .45); stageFx.gustX = rnd(W * .2, W * .8); stageFx.gustDir = Math.random() < .5 ? -1 : 1; }
  else { stageFx.flick = Math.min(1, stageFx.flick + .55); stageFx.fog = Math.min(1, stageFx.fog + .4); stageFx.fogX = rnd(W * .2, W * .8); stageFx.fogY = rnd(H * .35, H * .7); }
}

export function updateAmbient(dt, def) {
  // Partículas ambientales originales
  for (const p of AMB) {
    const tx = p.bvx + (def.key === 'canon-atardecer' ? Math.sin(fl * .9 + p.ph) * 8 : 0);
    p.vx += (tx - p.vx) * Math.min(1, dt * 1.6);
    p.vy += (p.bvy - p.vy) * Math.min(1, dt * 1.2);
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.y < -14) { p.y = H + 12; p.x = rnd(0, W); }
    else if (p.y > H + 14) { p.y = -12; p.x = rnd(0, W); }
    if (p.x < -16) p.x = W + 14; else if (p.x > W + 16) p.x = -14;
  }

  // Ceniza (ASH) - sube y flota
  for (const p of ASH) {
    const wind = (def.key === 'canon-atardecer' ? Math.sin(fl * .7 + p.ph) * 12 : 0) + (stageFx.gust * 30 * (stageFx.gustDir || 1));
    p.vx += (wind - p.vx) * Math.min(1, dt * 0.8);
    p.vy += (-6 - p.vy) * Math.min(1, dt * 0.5);
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.x += Math.sin(fl * p.sp + p.ph) * 0.5;
    if (p.y < -10) { p.y = H + 10; p.x = rnd(0, W); p.a = rnd(0.15, 0.45); }
    if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
  }

  // Neblina baja (FOG) - se arrastra por el suelo
  for (const p of FOG) {
    const wind = (def.key === 'canon-atardecer' ? Math.sin(fl * .5 + p.ph) * 8 : 0) + (stageFx.gust * 20 * (stageFx.gustDir || 1));
    p.vx += (wind - p.vx) * Math.min(1, dt * 0.6);
    p.vy += (Math.sin(fl * 0.8 + p.ph) * 1.5 - p.vy) * Math.min(1, dt * 0.4);
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.y += Math.sin(fl * p.sp * 0.5 + p.ph) * 0.3;
    if (p.y < FLOOR_Y - 30) p.y = FLOOR_Y - 30;
    if (p.y > FLOOR_Y + 50) p.y = FLOOR_Y + 50;
    if (p.x < -p.size) p.x = W + p.size; else if (p.x > W + p.size) p.x = -p.size;
  }
}

export function pushAmbient(x, y, force, radius) {
  for (const p of AMB) {
    const dx = p.x - x, dy = p.y - y, d2 = dx * dx + dy * dy;
    if (d2 > radius * radius) continue;
    const d = Math.sqrt(d2) || 1, f = force * (1 - d / radius);
    p.vx += dx / d * f; p.vy += dy / d * f;
  }
  for (const p of ASH) {
    const dx = p.x - x, dy = p.y - y, d2 = dx * dx + dy * dy;
    if (d2 > radius * radius * 1.5) continue;
    const d = Math.sqrt(d2) || 1, f = force * 0.8 * (1 - d / (radius * 1.2));
    p.vx += dx / d * f; p.vy += dy / d * f;
  }
  for (const p of FOG) {
    const dx = p.x - x, dy = p.y - y, d2 = dx * dx + dy * dy;
    if (d2 > radius * radius * 2) continue;
    const d = Math.sqrt(d2) || 1, f = force * 0.5 * (1 - d / (radius * 1.5));
    p.vx += dx / d * f; p.vy += dy / d * f;
  }
}

export function triggerStageReaction({ type = 'hit', x = W / 2, y = H / 2, color = null, intensity = 1, dir = 0 } = {}) {
  if (!isFinite(x) || !isFinite(y)) return;
  const def = stageDef();
  intensity = clamp(intensity, 0, 4);
  pushAmbient(x, y, 30 + intensity * 55, 50 + intensity * 55);
  const n = Math.min(28, Math.round(2 + intensity * 5));
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), s = rnd(18, 50 + intensity * 45), pal = color ? [color] : def.ambCols;
    if (SP.length >= 500) SP.shift();
    SP.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 18, l: rnd(.22, .6), c: pal[(Math.random() * pal.length) | 0], g: 90 });
  }
  const strong = intensity >= 1 || ['impact', 'ultimate', 'heavy'].includes(type);
  if (strong) {
    const pw = intensity * (type === 'ultimate' ? 26 : type === 'impact' ? 15 : 10);
    stageFx.kvx += Math.cos(dir) * pw; stageFx.kvy += Math.sin(dir) * pw;
    stageFx.flash = Math.max(stageFx.flash, Math.min(.5, (type === 'ultimate' ? .5 : .2) * intensity));
    camShake(pw * 0.8, dir, type === 'ultimate' ? 0.5 : 0.3);
  }
  if (type === 'ultimate' || type === 'special' || intensity >= 2) {
    const tintColor = color ? hexToRgb(color) : hexToRgb(def.col2);
    stageFx.tint = { r: tintColor.r, g: tintColor.g, b: tintColor.b, a: 0.35 * Math.min(1, intensity), t: type === 'ultimate' ? 0.8 : 0.4 };
  }

  if (def.key === 'eclipse-volcan') {
    stageFx.pulse = Math.max(stageFx.pulse, Math.min(1, .28 + intensity * .22));
    if (strong) { stageFx.bolt = 1; stageFx.boltSegs = makeBoltSegs(x + rnd(-40, 40), 0, x + rnd(-30, 30), H * .55); stageFx.flash = Math.max(stageFx.flash, .35 + intensity * .1); }
  } else if (def.key === 'rios-lava') {
    stageFx.wave = Math.max(stageFx.wave, Math.min(1, .5 + intensity * .2)); stageFx.waveX = x; stageFx.waveY = y;
    stageFx.glow = Math.min(1.5, stageFx.glow + .2 + intensity * .18);
    for (let i = 0; i < n; i++) { 
      if (SP.length >= 500) SP.shift();
      const a = rnd(-3.4, -.2); SP.push({ x, y, vx: Math.cos(a) * rnd(40, 150), vy: Math.sin(a) * rnd(70, 190), l: rnd(.5, 1.2), c: def.ambCols[(Math.random() * 3) | 0], g: 160 }); 
    }
  } else if (def.key === 'canon-atardecer') {
    stageFx.gust = Math.min(1.4, stageFx.gust + .35 + intensity * .25); stageFx.gustX = x; stageFx.gustDir = x < W / 2 ? 1 : -1;
    for (let i = 0; i < n; i++) { 
      if (SP.length >= 500) SP.shift();
      SP.push({ x, y, vx: rnd(-160, 160), vy: rnd(-70, 30), l: rnd(.35, .9), c: '#ffd86b', g: 20 }); 
    }
  } else {
    stageFx.flick = Math.min(1.2, stageFx.flick + .35 + intensity * .2);
    if (strong) { stageFx.fog = Math.min(1, stageFx.fog + .35 + intensity * .18); stageFx.fogX = x; stageFx.fogY = y; }
    for (let i = 0; i < n; i++) { 
      if (SP.length >= 500) SP.shift();
      SP.push({ x, y, vx: rnd(-50, 50), vy: rnd(-70, 10), l: rnd(.35, .9), c: i % 2 ? def.col2 : '#d9c8ff', g: 30 }); 
    }
  }
}

export function updateStage(dt) {
  const def = stageDef();
  let focus = W / 2;
  if (pl && pl[0] && pl[1]) focus = clamp((pl[0].x + pl[1].x) / 2, W * .22, W * .78);
  stageFocus += (focus - stageFocus) * Math.min(1, dt * 2.2);
  const K = 110, D = 12;
  stageFx.kvx += (-stageFx.kx * K - stageFx.kvx * D) * dt; stageFx.kvy += (-stageFx.ky * K - stageFx.kvy * D) * dt;
  stageFx.kx += stageFx.kvx * dt; stageFx.ky += stageFx.kvy * dt;
  stageFx.kx = clamp(stageFx.kx, -18, 18); stageFx.ky = clamp(stageFx.ky, -14, 14);
  stageFx.flash = Math.max(0, stageFx.flash - dt * 3); stageFx.glow = Math.max(0, stageFx.glow - dt * 1.7);
  stageFx.pulse = Math.max(0, stageFx.pulse - dt * 1.5); stageFx.bolt = Math.max(0, stageFx.bolt - dt * 2.6);
  stageFx.wave = Math.max(0, stageFx.wave - dt * 1.4); stageFx.gust = Math.max(0, stageFx.gust - dt * 1.2);
  stageFx.flick = Math.max(0, stageFx.flick - dt * 1.05); stageFx.fog = Math.max(0, stageFx.fog - dt * 1.1);
  stageToast = Math.max(0, stageToast - dt); stageFx.autoT -= dt;
  if (stageFx.tint.t > 0) {
    stageFx.tint.t = Math.max(0, stageFx.tint.t - dt);
    stageFx.tint.a = Math.max(0, stageFx.tint.t) * 0.35;
  }
  if (stageFx.autoT <= 0) { stageFx.autoT = rnd(3.5, 8); autoStageFx(def); }
  if (def.key === 'rios-lava') stageFx.glow = Math.max(stageFx.glow, .06 + .04 * Math.sin(fl * 1.6));
  if (def.key === 'canon-atardecer') stageFx.gust = Math.max(stageFx.gust, .05 + .03 * Math.sin(fl * 1.1));
  if (def.key === 'castillo-purpura' && Math.random() < dt * .12) stageFx.flick = Math.max(stageFx.flick, .35);
  if (def.key === 'eclipse-volcan' && Math.random() < dt * .08) autoLightning(def);
  updateAmbient(dt, def);
  updateStageBg();
}

// ---- Dibujo de overlays de escenario (mismos efectos visuales, sin imagen base) ----
function drawEclipseOverlay(def) {
  const cx = def.focus[0] * W, cy = def.focus[1] * H, pu = .09 + .05 * Math.sin(fl * 1.3);
  const gr = g.createRadialGradient(cx, cy, 2, cx, cy, 120);
  gr.addColorStop(0, `rgba(255,120,40,${.15 + pu})`); gr.addColorStop(.45, `rgba(255,70,20,${.06 + pu * .4})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(cx - 140, cy - 140, 280, 280);
  g.save(); g.globalAlpha = .28; g.strokeStyle = def.col2; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, 44, 44, 0, 0, 6.283); g.stroke(); g.restore();
  if (stageFx.pulse > 0) { const u = 1 - stageFx.pulse, r = 20 + u * 220; g.save(); g.globalAlpha = stageFx.pulse * .85; for (let a = 0; a < 6.283; a += .16) dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .55, def.col2); g.restore(); }
  if (stageFx.bolt > 0 && stageFx.boltSegs) { g.save(); g.globalAlpha = Math.min(1, stageFx.bolt * 6); g.lineWidth = 2; g.strokeStyle = '#fff8d8'; g.beginPath(); for (const s of stageFx.boltSegs) { g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); } g.stroke(); g.globalAlpha *= .5; g.lineWidth = 4; g.strokeStyle = def.col2; g.stroke(); g.restore(); }
  g.save(); g.globalAlpha = .12 + .04 * Math.sin(fl * 3); for (let i = 0; i < 5; i++) { const y = H - 26 - i * 7; g.fillStyle = i % 2 ? def.col : def.col2; for (let x = 0; x < W; x += 10) g.fillRect(x, y + Math.sin(x * .06 + fl * 2 + i) * 2, 7, 1); } g.restore();
}

function drawLavaOverlay(def) {
  const y0 = H * .7, glow = .1 + stageFx.glow * .3;
  const gr = g.createLinearGradient(0, y0, 0, H); gr.addColorStop(0, 'rgba(255,90,10,0)'); gr.addColorStop(1, `rgba(255,70,8,${Math.min(.32, glow)})`);
  g.fillStyle = gr; g.fillRect(0, y0, W, H - y0);
  g.save(); for (let i = 0; i < 4; i++) { const y = H - 14 - i * 9; g.globalAlpha = .13 + stageFx.glow * .16; g.fillStyle = i % 2 ? def.col2 : def.col; for (let x = 0; x < W; x += 8) { const yy = y + Math.sin(x * .045 + fl * (1.8 + i * .25) + i) * 2.5; g.fillRect(x, yy, 6, 2); } } g.restore();
  if (stageFx.wave > 0) { const u = 1 - stageFx.wave; g.save(); g.globalAlpha = stageFx.wave * .8; g.strokeStyle = def.col2; g.lineWidth = 2; g.beginPath(); g.ellipse(stageFx.waveX, Math.min(FLOOR_Y, stageFx.waveY), 30 + u * 250, 8 + u * 34, 0, 0, 6.283); g.stroke(); g.restore(); }
  g.save(); g.globalAlpha = .06 + stageFx.glow * .08; g.fillStyle = def.col; for (let i = 0; i < 10; i++) { const x = i * 71 + Math.sin(fl * .7 + i) * 20; g.fillRect(x, H * .58 + ((i * 23) % 80), 2, 8 + (i % 3) * 4); } g.restore();
}

function drawCanonOverlay(def) {
  const cx = def.focus[0] * W, cy = def.focus[1] * H, sh = .14 + .06 * Math.sin(fl * 1.7);
  const gr = g.createRadialGradient(cx, cy, 6, cx, cy, 170);
  gr.addColorStop(0, `rgba(255,225,140,${sh + .18})`); gr.addColorStop(.35, `rgba(255,170,60,${sh * .6})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(cx - 180, cy - 180, 360, 360);
  g.save(); for (let i = 0; i < 8; i++) { g.globalAlpha = .08; g.fillStyle = def.col2; const x = ((fl * (12 + i * 3) + i * 97) % (W + 120)) - 60; g.fillRect(x, H * .35 + i * 18, 40 + i * 5, 1); }
  if (stageFx.gust > 0) { g.globalAlpha = Math.min(.6, stageFx.gust * .5); g.fillStyle = def.col2; for (let i = 0; i < 22; i++) { const y = H * .48 + ((i * 53) % (H * .4)), x = ((fl * 140 * stageFx.gustDir + i * 67) % (W + 180)) - 90; g.fillRect(x, y, 18 + (i % 4) * 14, 1); } }
  if (stageFx.gust > .2) { g.save(); g.globalAlpha = stageFx.gust * .22; g.strokeStyle = def.col2; g.lineWidth = 2; const u = 1 - stageFx.gust; g.beginPath(); g.ellipse(stageFx.gustX, H * .65, 120 + u * 200, 12 + u * 20, 0, 0, 6.283); g.stroke(); g.restore(); }
}

function drawCastleOverlay(def) {
  g.save(); for (let i = 0; i < 5; i++) { const y = H * .5 + i * 22 + Math.sin(fl * .45 + i * 1.7) * 5, x = ((fl * (9 + i * 4) + i * 150) % (W + 280)) - 140; g.globalAlpha = .05 + stageFx.fog * .09; g.fillStyle = i % 2 ? def.col2 : def.col; g.fillRect(x, y, 220 + i * 18, 7); }
  if (stageFx.fog > 0) { const u = 1 - stageFx.fog; g.globalAlpha = stageFx.fog * .45; g.strokeStyle = def.col2; g.lineWidth = 2; g.beginPath(); g.ellipse(stageFx.fogX, stageFx.fogY, 40 + u * 190, 10 + u * 28, 0, 0, 6.283); g.stroke(); }
  const wins = def.wins || [], base = Math.max(.18, stageFx.flick);
  wins.forEach((q, i) => {
    const on = stageFx.flick > 0 ? (.3 + .7 * Math.max(0, Math.sin(fl * 17 + i * 2.3))) : (.2 + .08 * Math.sin(fl * 1.4 + i));
    const wx = q[0] * W, wy = q[1] * H;
    g.globalAlpha = Math.min(.9, on * (.35 + base * .75)); g.fillStyle = i % 4 === 0 ? def.col2 : '#ffd86b';
    g.fillRect(Math.round(wx / 2) * 2, Math.round(wy / 2) * 2, q[2], q[3]);
    g.globalAlpha *= .35; g.fillRect(wx - 2, wy - 2, q[2] + 4, q[3] + 4);
  }); g.restore();
}

export function drawStageOverlay() {
  const def = stageDef();
  if (def.key === 'eclipse-volcan') drawEclipseOverlay(def);
  else if (def.key === 'rios-lava') drawLavaOverlay(def);
  else if (def.key === 'canon-atardecer') drawCanonOverlay(def);
  else drawCastleOverlay(def);
  if (stageFx.flash > 0) { g.save(); g.globalAlpha = Math.min(.5, stageFx.flash * .6); g.fillStyle = def.flash || def.col2; g.fillRect(0, 0, W, H); g.restore(); }
}

/** Dibuja partículas de ceniza (ASH) */
export function drawAsh(front) {
  g.save(); g.imageSmoothingEnabled = false;
  for (const p of ASH) {
    if ((p.y > FLOOR_Y) !== front) continue;
    const tw = 0.7 + 0.3 * Math.sin(fl * p.sp * 2 + p.ph);
    const s = Math.max(1, Math.round(p.size));
    g.globalAlpha = p.a * tw * (front ? 0.5 : 0.8);
    g.fillStyle = p.c;
    g.fillRect(Math.round(p.x / 2) * 2, Math.round(p.y / 2) * 2, s, s);
  }
  g.restore();
}

/** Dibuja neblina baja (FOG) */
export function drawFog() {
  g.save(); g.imageSmoothingEnabled = false;
  for (const p of FOG) {
    const heightFactor = 1 - Math.max(0, (p.y - (FLOOR_Y - 20)) / 70);
    const tw = 0.6 + 0.4 * Math.sin(fl * p.sp + p.ph);
    const s = Math.max(4, Math.round(p.size));
    g.globalAlpha = p.a * tw * heightFactor;
    g.fillStyle = p.c;
    g.fillRect(Math.round(p.x / 2) * 2, Math.round(p.y / 2) * 2, s * 2, Math.max(1, s / 3));
  }
  g.restore();
}

export function drawAmbient(front) {
  g.save(); g.imageSmoothingEnabled = false;
  for (const p of AMB) {
    if ((p.depth >= .68) !== front) continue;
    const tw = .65 + .35 * Math.sin(fl * p.sp * 2 + p.ph), s = Math.max(1, Math.round(p.size));
    g.globalAlpha = p.a * tw * (front ? .6 : 1); g.fillStyle = p.c;
    g.fillRect(Math.round(p.x / 2) * 2, Math.round(p.y / 2) * 2, s, s);
  }
  g.restore();
}

export function drawAmbientTint() {
  if (stageFx.tint.a > 0 && stageFx.tint.t > 0) {
    g.save();
    g.globalCompositeOperation = 'screen';
    g.globalAlpha = stageFx.tint.a;
    g.fillStyle = `rgb(${stageFx.tint.r}, ${stageFx.tint.g}, ${stageFx.tint.b})`;
    g.fillRect(0, 0, W, H);
    g.restore();
  }
}

export function drawStageTitle() {
  if (stageToast <= 0 || w.sup || w.ph !== 'intro') return;
  const def = stageDef(); g.save(); g.globalAlpha = Math.min(1, stageToast * 1.4);
  T(def.name, W / 2, 92, 9, def.col2); g.restore();
}

function dot(x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, 2, 2); }

export function T(s, x, y, sz, col, al) { g.font = sz + "px 'Press Start 2P',monospace"; g.textAlign = al || 'center'; g.fillStyle = '#000'; g.fillText(s, x + 2, y + 2); g.fillStyle = col || '#fff'; g.fillText(s, x, y); }