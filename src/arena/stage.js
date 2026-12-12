/** Sistema de escenarios multicapa con fondos animados, parallax y atmósfera gótica */
import { W, H, FLOOR_Y, clamp, rnd, $ } from './constants.js';
import { STAGES } from './stageData.js';
import { PAL } from './data.js';
import { fxe, noise, beep, spark, addFX, SP } from './fx.js';
import { w, fl, pl } from './state.js';
import { camShake } from './camera.js';
import { g, PX, Z } from './constants.js';

// ---- Estado del escenario ----
export let stageIdx = 0;
export let stageAuto = true;
export let stageFocus = W / 2;
export let stageToast = 0;
export let stageRounds = 0;
export let AMB = [];

// Capas de fondo generadas en memoria (far, mid, fog)
export let bgLayers = [];

// Partículas de atmósfera gótica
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
const stageBg = document.getElementById('stage-bg');

export function stageDef() { return STAGES[stageIdx]; }

export function stageRoundBump() { return stageRounds++; }

/** Genera las 3 capas de fondo (far, mid, fog) a partir de la imagen base usando Canvas API */
function generateBgLayers(def) {
  const img = new Image();
  img.src = def.file;
  // Si ya está cargada, procesar inmediatamente
  if (img.complete) {
    processImage(img, def);
  } else {
    img.onload = () => processImage(img, def);
    img.onerror = () => {
      console.warn('[stage] Error cargando fondo, usando fallback:', def.file);
      createFallbackLayers(def);
    };
  }
}

function processImage(srcImg, def) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  // Dibujar imagen base escalada
  ctx.drawImage(srcImg, 0, 0, W, H);
  const baseData = ctx.getImageData(0, 0, W, H);

  // ---- Capa FAR: elementos lejanos (cielo, montañas distantes) ----
  // Tomar la mitad superior, desaturar, oscurecer, blur ligero
  const farCanvas = document.createElement('canvas');
  farCanvas.width = W;
  farCanvas.height = H;
  const farCtx = farCanvas.getContext('2d');
  farCtx.imageSmoothingEnabled = false;
  // Dibujar solo la parte superior con escala vertical
  farCtx.drawImage(srcImg, 0, 0, srcImg.width, srcImg.height * 0.6, 0, 0, W, H * 0.7);
  // Aplicar tintado frío/oscuro para profundidad
  const farData = farCtx.getImageData(0, 0, W, H);
  for (let i = 0; i < farData.data.length; i += 4) {
    const r = farData.data[i], g_ = farData.data[i+1], b = farData.data[i+2], a = farData.data[i+3];
    // Desaturar y empujar a tonos fríos/oscuros
    const lum = (r + g_ + b) / 3;
    farData.data[i]   = Math.min(255, lum * 0.5 + 20);     // R
    farData.data[i+1] = Math.min(255, lum * 0.45 + 15);    // G
    farData.data[i+2] = Math.min(255, lum * 0.6 + 30);     // B (más azul)
    farData.data[i+3] = a;
  }
  farCtx.putImageData(farData, 0, 0);

  // ---- Capa MID: la imagen original (arquitectura, suelo) ----
  const midCanvas = document.createElement('canvas');
  midCanvas.width = W;
  midCanvas.height = H;
  const midCtx = midCanvas.getContext('2d');
  midCtx.imageSmoothingEnabled = false;
  midCtx.drawImage(srcImg, 0, 0, W, H);

  // ---- Capa FOG: neblina baja (gradiente desde suelo) ----
  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = W;
  fogCanvas.height = H;
  const fogCtx = fogCanvas.getContext('2d');
  fogCtx.imageSmoothingEnabled = false;
  // Solo la banda inferior ~40% con gradiente de neblina
  const grad = fogCtx.createLinearGradient(0, H * 0.6, 0, H);
  // Color de niebla basado en la paleta del escenario
  const fogColor = hexToRgb(def.col2 || def.col);
  grad.addColorStop(0, `rgba(${fogColor.r},${fogColor.g},${fogColor.b},0)`);
  grad.addColorStop(0.3, `rgba(${fogColor.r},${fogColor.g},${fogColor.b},0.08)`);
  grad.addColorStop(0.6, `rgba(${fogColor.r},${fogColor.g},${fogColor.b},0.18)`);
  grad.addColorStop(1, `rgba(${fogColor.r},${fogColor.g},${fogColor.b},0.35)`);
  fogCtx.fillStyle = grad;
  fogCtx.fillRect(0, H * 0.6, W, H * 0.4);

  // Guardar capas
  bgLayers = [
    { img: farCanvas, key: 'far', speed: 0.18, offsetX: 0, offsetY: 0, visible: true },
    { img: midCanvas, key: 'mid', speed: 0.55, offsetX: 0, offsetY: 0, visible: true },
    { img: fogCanvas, key: 'fog', speed: 0.02, offsetX: 0, offsetY: 0, visible: true }
  ];
}

function createFallbackLayers(def) {
  // Fallback por si falla la carga de imagen: gradientes simples
  const keys = ['far', 'mid', 'fog'];
  const speeds = [0.18, 0.55, 0.02];
  const colors = [
    hexToRgb(def.col),       // far
    hexToRgb(def.col2),      // mid
    hexToRgb(def.col2)       // fog
  ];
  bgLayers = keys.map((key, i) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    if (key === 'far') {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, `rgba(${colors[i].r},${colors[i].g},${colors[i].b},0.15)`);
      grad.addColorStop(1, `rgba(0,0,0,0.4)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else if (key === 'mid') {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, `rgba(${colors[i].r},${colors[i].g},${colors[i].b},0.25)`);
      grad.addColorStop(0.5, `rgba(${colors[i].r},${colors[i].g},${colors[i].b},0.15)`);
      grad.addColorStop(1, `rgba(0,0,0,0.3)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else {
      const grad = ctx.createLinearGradient(0, H * 0.6, 0, H);
      grad.addColorStop(0, `rgba(${colors[i].r},${colors[i].g},${colors[i].b},0)`);
      grad.addColorStop(1, `rgba(${colors[i].r},${colors[i].g},${colors[i].b},0.35)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, H * 0.6, W, H * 0.4);
    }
    return { img: canvas, key, speed: speeds[i], offsetX: 0, offsetY: 0, visible: true };
  });
}

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const bigint = parseInt(h, 16);
  return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
}

export function setStageBg(def) { loadStageBg(def); }
export function loadStageBg(def) {
  if (!stageBg) return;
  if (stageBg.dataset.stage === def.key) return;
  stageBg.dataset.stage = def.key;
  stageBg.classList.remove('on');
  const show = () => stageBg.classList.add('on');
  stageBg.onload = show;
  stageBg.onerror = show;
  stageBg.src = def.file;
  if (stageBg.complete) show();
  // Generar capas parallax en memoria
  generateBgLayers(def);
}

export function updateStageBg() {
  // Mantener compatibilidad con el DOM img existente (por si se usa en menús)
  if (!stageBg) return;
  const off = clamp(stageFocus - W / 2, -W * .28, W * .28);
  const limX = innerWidth * .024, limY = innerHeight * .024;
  const panX = clamp((off * .10 + stageFx.kx * .95 + Math.sin(fl * .2 + 1.7) * 2.2) * Z, -limX, limX);
  const panY = clamp((stageFx.ky * .85 + Math.sin(fl * .14) * 1.5) * Z, -limY, limY);
  const zoom = 1.06 + Math.min(.05, (stageFx.flash || 0) * .06);
  stageBg.style.transform = `translate3d(${panX.toFixed(1)}px,${panY.toFixed(1)}px,0) scale(${zoom.toFixed(3)})`;
}

/** Actualiza offsets de parallax basados en posición de cámara */
export function updateBgParallax(cam) {
  for (const layer of bgLayers) {
    if (!layer.visible) continue;
    // Offset objetivo basado en cámara * velocidad de parallax
    const targetX = -cam.x * layer.speed;
    const targetY = -cam.y * layer.speed * 0.5;
    // Suavizado exponencial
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
    // Dibujar con offset, tileado horizontal para cubrir movimiento de cámara
    const x = Math.floor(layer.offsetX);
    const y = Math.floor(layer.offsetY);
    // Dibujar 3 veces para cubrir desplazamiento horizontal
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
  for (let i = 0; i < (def.ambCount || 50); i++) AMB.push(makeAmb(def));
  // Inicializar ceniza (ASH) - partículas más ligeras que suben
  ASH = [];
  for (let i = 0; i < (def.ambCount || 50) * 0.6; i++) {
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
  // Inicializar neblina baja (FOG) - partículas cerca del suelo
  FOG = [];
  for (let i = 0; i < 30; i++) {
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
    p.vy += (-6 - p.vy) * Math.min(1, dt * 0.5); // tendencia a subir
    p.x += p.vx * dt; p.y += p.vy * dt;
    // Oscilación lateral suave
    p.x += Math.sin(fl * p.sp + p.ph) * 0.5;
    // Reciclar si sale de pantalla
    if (p.y < -10) { p.y = H + 10; p.x = rnd(0, W); p.a = rnd(0.15, 0.45); }
    if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
  }

  // Neblina baja (FOG) - se arrastra por el suelo
  for (const p of FOG) {
    const wind = (def.key === 'canon-atardecer' ? Math.sin(fl * .5 + p.ph) * 8 : 0) + (stageFx.gust * 20 * (stageFx.gustDir || 1));
    p.vx += (wind - p.vx) * Math.min(1, dt * 0.6);
    p.vy += (Math.sin(fl * 0.8 + p.ph) * 1.5 - p.vy) * Math.min(1, dt * 0.4);
    p.x += p.vx * dt; p.y += p.vy * dt;
    // Oscilación vertical lenta
    p.y += Math.sin(fl * p.sp * 0.5 + p.ph) * 0.3;
    // Mantener cerca del suelo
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
  // También empujar ceniza y neblina con más fuerza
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

// Reacción de escenario: la usan ataques, proyectiles, golpes fuertes y ultimates.
export function triggerStageReaction({ type = 'hit', x = W / 2, y = H / 2, color = null, intensity = 1, dir = 0 } = {}) {
  if (!isFinite(x) || !isFinite(y)) return;
  const def = stageDef();
  intensity = clamp(intensity, 0, 4);
  pushAmbient(x, y, 30 + intensity * 55, 50 + intensity * 55);
  const n = Math.min(28, Math.round(2 + intensity * 5));
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 6.283), s = rnd(18, 50 + intensity * 45), pal = color ? [color] : def.ambCols;
    // Limitar SP para evitar saturación
    if (SP.length >= 500) SP.shift();
    SP.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 18, l: rnd(.22, .6), c: pal[(Math.random() * pal.length) | 0], g: 90 });
  }
  const strong = intensity >= 1 || ['impact', 'ultimate', 'heavy'].includes(type);
  if (strong) {
    const pw = intensity * (type === 'ultimate' ? 26 : type === 'impact' ? 15 : 10);
    stageFx.kvx += Math.cos(dir) * pw; stageFx.kvy += Math.sin(dir) * pw;
    stageFx.flash = Math.max(stageFx.flash, Math.min(.5, (type === 'ultimate' ? .5 : .2) * intensity));
    // Shake de cámara direccional
    camShake(pw * 0.8, dir, type === 'ultimate' ? 0.5 : 0.3);
  }
  // Tinte ambiental para ataques especiales/ultimates (estilo Blasphemous)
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
  // Desvanecer tinte ambiental
  if (stageFx.tint.t > 0) {
    stageFx.tint.t = Math.max(0, stageFx.tint.t - dt);
    stageFx.tint.a = Math.max(0, stageFx.tint.t) * 0.35; // proporcional al tiempo restante
  }
  if (stageFx.autoT <= 0) { stageFx.autoT = rnd(3.5, 8); autoStageFx(def); }
  if (def.key === 'rios-lava') stageFx.glow = Math.max(stageFx.glow, .06 + .04 * Math.sin(fl * 1.6));
  if (def.key === 'canon-atardecer') stageFx.gust = Math.max(stageFx.gust, .05 + .03 * Math.sin(fl * 1.1));
  if (def.key === 'castillo-purpura' && Math.random() < dt * .12) stageFx.flick = Math.max(stageFx.flick, .35);
  if (def.key === 'eclipse-volcan' && Math.random() < dt * .08) autoLightning(def);
  updateAmbient(dt, def);
  updateStageBg();
}

// ---- Dibujo de overlays de escenario ----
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
  if (stageFx.gust > 0) { g.globalAlpha = Math.min(.6, stageFx.gust * .5); g.fillStyle = def.col2; for (let i = 0; i < 22; i++) { const y = H * .48 + ((i * 53) % (H * .4)), x = ((fl * 140 * stageFx.gustDir + i * 67) % (W + 180)) - 90; g.fillRect(x, y, 18 + (i % 4) * 14, 1); } } g.restore();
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
    if ((p.y > FLOOR_Y) !== front) continue; // separar por delante/detrás del suelo
    const tw = 0.7 + 0.3 * Math.sin(fl * p.sp * 2 + p.ph);
    const s = Math.max(1, Math.round(p.size));
    g.globalAlpha = p.a * tw * (front ? 0.5 : 0.8);
    g.fillStyle = p.c;
    g.fillRect(Math.round(p.x / PX) * PX, Math.round(p.y / PX) * PX, s, s);
  }
  g.restore();
}

/** Dibuja neblina baja (FOG) */
export function drawFog() {
  g.save(); g.imageSmoothingEnabled = false;
  for (const p of FOG) {
    // Alpha basado en altura: más opaco cerca del suelo
    const heightFactor = 1 - Math.max(0, (p.y - (FLOOR_Y - 20)) / 70);
    const tw = 0.6 + 0.4 * Math.sin(fl * p.sp + p.ph);
    const s = Math.max(4, Math.round(p.size));
    g.globalAlpha = p.a * tw * heightFactor;
    g.fillStyle = p.c;
    // Dibujar como rectángulo horizontal alargado para efecto de niebla
    g.fillRect(Math.round(p.x / PX) * PX, Math.round(p.y / PX) * PX, s * 2, Math.max(1, s / 3));
  }
  g.restore();
}

export function drawAmbient(front) {
  g.save(); g.imageSmoothingEnabled = false;
  for (const p of AMB) {
    if ((p.depth >= .68) !== front) continue;
    const tw = .65 + .35 * Math.sin(fl * p.sp * 2 + p.ph), s = Math.max(1, Math.round(p.size));
    g.globalAlpha = p.a * tw * (front ? .6 : 1); g.fillStyle = p.c;
    g.fillRect(Math.round(p.x / PX) * PX, Math.round(p.y / PX) * PX, s, s);
  }
  g.restore();
}

/** Aplica tinte ambiental (screen/overlay) para ataques especiales */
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

// Helper para dibujo de partículas del escenario
function dot(x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x / PX) * PX, Math.round(y / PX) * PX, PX, PX); }

export function T(s, x, y, sz, col, al) { g.font = sz + "px 'Press Start 2P',monospace"; g.textAlign = al || 'center'; g.fillStyle = '#000'; g.fillText(s, x + 2, y + 2); g.fillStyle = col || '#fff'; g.fillText(s, x, y); }
