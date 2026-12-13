/** Efectos pixel-art (cuadrados 2px), partículas, post-imágenes y sonido */
import { W, H, FLOOR_Y, PX, clamp, rnd, g } from './constants.js';
import { PAL, HITP, FD, STAGE_REACT, AT, CL } from './data.js';
import { triggerStageReaction } from './stage.js';
import { net, EV, shake, flash, setShake, setFlash } from './state.js';

// ---- Audio (usa WebAudio interno, respeta ajustes compartidos) ----
import { audio } from '../shared/audio.js';

let ac, NB;
const ctxA = () => { if (!ac) ac = audio.ensure() || new (window.AudioContext || window.webkitAudioContext)(); return ac; };

export function beep(f, f2, d, t, v) {
  if (net && net.host && net.go) EV.push(['b', f, f2, d, t, v]);
  try {
    if (audio.muted) return;
    const A = ctxA(); if (!A) return;
    const o = A.createOscillator(), n = A.createGain(), T = A.currentTime;
    o.type = t; o.frequency.setValueAtTime(f, T); o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), T + d);
    n.gain.setValueAtTime(v * (audio.sfxVolume ?? 0.8), T); n.gain.exponentialRampToValueAtTime(.001, T + d);
    o.connect(n).connect(A.destination); o.start(); o.stop(T + d);
  } catch (e) {}
}

export function noise(d, v, fq) {
  if (net && net.host && net.go) EV.push(['n', d, v, fq]);
  try {
    if (audio.muted) return;
    const A = ctxA(); if (!A) return;
    if (!NB) { NB = A.createBuffer(1, A.sampleRate, A.sampleRate); const a = NB.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const s = A.createBufferSource(), f = A.createBiquadFilter(), n = A.createGain(), T = A.currentTime;
    s.buffer = NB; f.type = 'lowpass'; f.frequency.setValueAtTime(fq, T); f.frequency.exponentialRampToValueAtTime(80, T + d);
    n.gain.setValueAtTime(v * (audio.sfxVolume ?? 0.8), T); n.gain.exponentialRampToValueAtTime(.001, T + d);
    s.connect(f).connect(n).connect(A.destination); s.start(); s.stop(T + d);
  } catch (e) {}
}

// ---- Efectos visuales ----
// Límites máximos para evitar saturación de memoria/renderizado
export const MAX_FX = 200;
export const MAX_SP = 500;
export const MAX_GH = 100;
export const MAX_IFL = 50;
export const MAX_SIL = 200;

export const FX = [];
export const SP = [];
export const GH = [];
export const IFL = [];  // Impact Flash effects

// Paletas góticas para nuevos efectos
const GOREP = ['#ffffff', '#ff5a5a', '#c81e1e', '#8a0a12', '#4a050a'];      // daño: blanco → carmesí → oscuro
const BLOODP = ['#4a2230', '#8a0a12', '#c8300a', '#5a0a1a', '#2a0508'];     // salpicaduras sangre oscura/carmesí
const SPARKP = ['#fff3a0', '#ffffff', '#ffd23a', '#e09a00', '#8a6a00'];     // chispas metálicas doradas/blancas

// Partículas temáticas por personaje (estilo Blasphemous)
const CHAR_PARTICLES = {
  sword: {
    // Ceniza carmesí, pétalos de rosa negra, filo
    dash: () => [{ c: '#d4141e', a: rnd(0, 6.28), v: rnd(40, 100), l: rnd(.15, .3) }],
    land: () => [{ c: '#fff3a0', a: rnd(-2, -.5), v: rnd(60, 140), l: rnd(.2, .4) },
                 { c: '#d4141e', a: rnd(-2.5, -.5), v: rnd(40, 100), l: rnd(.15, .3) }],
    hit: () => [{ c: '#ffffff', a: rnd(0, 6.28), v: rnd(80, 180), l: rnd(.1, .2) },
                { c: '#d4141e', a: rnd(0, 6.28), v: rnd(60, 140), l: rnd(.15, .3) }],
    walk: () => [{ c: '#3a0508', a: rnd(-1.5, -.5), v: rnd(20, 50), l: rnd(.1, .2) }], // ceniza
  },
  archer: {
    // Hueso/dorado, plumas, luz divina
    dash: () => [{ c: '#fff3a0', a: rnd(0, 6.28), v: rnd(60, 140), l: rnd(.15, .3) },
                 { c: '#ff6b3a', a: rnd(0, 6.28), v: rnd(40, 100), l: rnd(.1, .2) }],
    land: () => [{ c: '#ffe8d0', a: rnd(-2, -.5), v: rnd(80, 160), l: rnd(.2, .4) },
                 { c: '#c8330a', a: rnd(-2.5, -.5), v: rnd(50, 120), l: rnd(.15, .3) }],
    hit: () => [{ c: '#ffffff', a: rnd(0, 6.28), v: rnd(100, 200), l: rnd(.1, .2) },
                { c: '#fff3a0', a: rnd(0, 6.28), v: rnd(80, 160), l: rnd(.15, .3) }],
    walk: () => [{ c: '#5a1205', a: rnd(-1.5, -.5), v: rnd(15, 40), l: rnd(.1, .2) }], // polvo
  },
  fan: {
    // Pétalos de seda, rosa, movimiento fluido
    dash: () => [{ c: '#d4141e', a: rnd(-1, 1), v: rnd(50, 120), l: rnd(.2, .4) },
                 { c: '#ffe8f0', a: rnd(-1, 1), v: rnd(30, 80), l: rnd(.15, .3) }],
    land: () => [{ c: '#fff3a0', a: rnd(-2, -.2), v: rnd(60, 140), l: rnd(.2, .4) },
                 { c: '#c81e6a', a: rnd(-2.5, -.2), v: rnd(40, 100), l: rnd(.15, .3) }],
    hit: () => [{ c: '#ffffff', a: rnd(0, 6.28), v: rnd(80, 160), l: rnd(.1, .2) },
                { c: '#d4141e', a: rnd(0, 6.28), v: rnd(60, 140), l: rnd(.15, .3) },
                { c: '#ffe8f0', a: rnd(0, 6.28), v: rnd(40, 100), l: rnd(.1, .2) }],
    walk: () => [{ c: '#3a0508', a: rnd(-1, 1), v: rnd(10, 30), l: rnd(.1, .2) }], // seda
  },
  chain: {
    // Eslabones, oro viejo, chispas de hierro
    dash: () => [{ c: '#e09a00', a: rnd(0, 6.28), v: rnd(50, 120), l: rnd(.15, .3) },
                 { c: '#8b5a00', a: rnd(0, 6.28), v: rnd(30, 80), l: rnd(.1, .2) }],
    land: () => [{ c: '#fff3a0', a: rnd(-2, -.5), v: rnd(100, 200), l: rnd(.2, .5) },
                 { c: '#e09a00', a: rnd(-2.5, -.5), v: rnd(80, 160), l: rnd(.2, .4) }],
    hit: () => [{ c: '#ffffff', a: rnd(0, 6.28), v: rnd(120, 220), l: rnd(.1, .2) },
                { c: '#e09a00', a: rnd(0, 6.28), v: rnd(100, 200), l: rnd(.15, .3) },
                { c: '#8b5a00', a: rnd(0, 6.28), v: rnd(60, 140), l: rnd(.1, .2) }],
    walk: () => [{ c: '#3a1a00', a: rnd(-1.5, -.5), v: rnd(25, 60), l: rnd(.1, .2) }], // hierro
  },
};

// Helper para emitir partículas temáticas
export function emitCharParticles(cls, type, x, y, face = 1) {
  const config = CHAR_PARTICLES[cls];
  if (!config || !config[type]) return;
  
  const particles = config[type]();
  for (const p of particles) {
    if (SP.length >= MAX_SP) SP.shift();
    const vx = Math.cos(p.a) * p.v * (type === 'land' || type === 'walk' ? face : 1);
    const vy = Math.sin(p.a) * p.v;
    SP.push({ 
      x, y, 
      vx, vy, 
      l: p.l, 
      c: p.c, 
      g: type === 'land' ? 800 : type === 'walk' ? 200 : 500 
    });
  }
}

const hr = (s, i) => { const v = Math.sin(s * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };

function disc(x, y, r, c, dith, hole) {
  if (r < 1) return;
  g.fillStyle = c;
  const R = r / PX, Ri = Math.ceil(R), cx = Math.round(x / PX), cy = Math.round(y / PX);
  for (let j = -Ri; j <= Ri; j++) for (let i = -Ri; i <= Ri; i++) {
    const d2 = i * i + j * j;
    if (d2 > R * R || (hole && d2 < hole * hole * R * R)) continue;
    if (dith && ((i + j + cx + cy) & 1)) continue;
    g.fillRect((cx + i) * PX, (cy + j) * PX, PX, PX);
  }
}

function dot(x, y, c, n) { g.fillStyle = c; const s = (n || 1) * PX; g.fillRect(Math.round(x / PX) * PX, Math.round(y / PX) * PX, s, s); }

export function addFX(k, x, y, s, col, d) {
  // Limitar FX para evitar saturación
  if (FX.length >= MAX_FX) FX.shift();
  
  const f = { k, x, y, s: s || 1, c: col, d: d || 0, t: 0, sd: Math.random() * 1000 | 0 };
  FX.push(f);
  const sr = STAGE_REACT[k];
  if (sr) triggerStageReaction({ type: sr[0], x, y, color: col && PAL[col] ? PAL[col][2] : null, intensity: sr[1] * (sr[2] ? (s || 1) : 1) });
  if (k === 'boom') { const pal = col && PAL[col] || HITP; for (let i = 0; i < 10 + f.s * 6; i++) { const a = rnd(-3.6, .4), v = rnd(80, 200 + f.s * 60); 
    // Limitar SP
    if (SP.length >= MAX_SP) SP.shift();
    SP.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: rnd(.25, .5), c: pal[1 + (Math.random() * 3 | 0)], g: 420 }); 
  } }
}

export function fxe(k, x, y, s, col, d) {
  if (net && net.host && net.go) EV.push(['f', k, x | 0, y | 0, s, col || 0, d || 0]);
  addFX(k, x, y, s, col, d);
}

export function spark(x, y, col, n) {
  if (net && net.host && net.go) EV.push(['s', x, y, col, n]);
  for (let i = 0; i < n; i++) { 
    if (SP.length >= MAX_SP) SP.shift();
    const a = rnd(0, 6.28), s = rnd(60, 220); 
    SP.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, l: rnd(.12, .3), c: col, g: 500 }); 
  }
}

export function drawFX(f) {
  const u = Math.min(1, f.t / FD[f.k]), x = f.x, y = f.y, s = f.s, sd = f.sd;
  switch (f.k) {
    case 'hit': { // chispa en estrella + destello
      const n = 6 + s * 3, rr = (11 + 10 * s) * (1 - Math.pow(1 - Math.min(1, u * 1.5), 3)), c = HITP[Math.min(4, (u * 5) | 0)];
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 + hr(sd, i) * .5, L = rr * (.65 + .7 * hr(sd, i + 9)), r0 = L * u * .6; for (let r = r0; r <= L; r += PX) dot(x + Math.cos(a) * r, y + Math.sin(a) * r, c); }
      if (u < .32) disc(x, y, (5 + 3 * s) * (1 - u * 2.6), '#fff');
      if (s >= 2 && u < .6) { for (let r = 0; r < 22 * s * (1 - u); r += PX) { dot(x + f.d * r, y, c); dot(x + f.d * r, y + PX, c); } }
      break; }
    case 'damageFlash': { // destello blanco-carmesí de 2 frames al recibir daño (estilo Blasphemous)
      // Frame 0-1: destello central blanco puro
      if (u < 0.06) {
        disc(x, y, (10 + 8 * s) * (1 - u * 16), '#ffffff');
      }
      // Frame 1-2: anillo carmesí expandiéndose
      if (u < 0.12) {
        const r = (6 + 10 * s) * (1 - (u - 0.06) * 16);
        for (let a = 0; a < 6.283; a += 0.25) {
          dot(x + Math.cos(a) * r, y + Math.sin(a) * r, u < 0.08 ? '#ff5a5a' : '#c81e1e');
        }
      }
      // Partículas carmesí que se expanden y caen con gravedad ligera
      if (u < 0.2) {
        for (let i = 0; i < 4 + s * 2; i++) {
          const a = hr(sd, i) * 6.283;
          const L = (8 + 12 * s) * (1 - u * 5);
          for (let r = 0; r < L; r += PX) {
            dot(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6, i % 2 ? '#c81e1e' : '#8a0a12');
          }
        }
      }
      break; }
    case 'parrySpark': { // chispas metálicas doradas/blancas al bloquear (parry)
      const d = f.d || 1;
      // Destello central blanco intenso (1-2 frames)
      if (u < 0.08) {
        disc(x, y, (6 + 6 * s) * (1 - u * 12), '#ffffff');
      }
      // Chispas doradas/blancas en estrella con gravedad baja
      for (let i = 0; i < 6 + s * 2; i++) {
        const a = (i / (6 + s * 2)) * 6.283 + hr(sd, i) * 0.3;
        const L = (10 + 14 * s) * (1 - u * 1.5);
        for (let r = 0; r < L; r += PX) {
          const c = (r < L * 0.4) ? '#fff3a0' : (r < L * 0.7 ? '#ffffff' : '#ffd23a');
          dot(x + Math.cos(a) * r * d, y + Math.sin(a) * r * 0.7, c);
        }
      }
      // Anillo de luz dorada expandiéndose
      if (u < 0.3) {
        const r = (8 + 8 * s) * u * 3;
        for (let a = 0; a < 6.283; a += 0.3) {
          dot(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, u < 0.15 ? '#fff3a0' : '#e09a00');
        }
      }
      break; }
    case 'goreSplash': { // salpicaduras oscuras/carmesí con gravedad en cortes fuertes
      const d = f.d || 1;
      const n = 5 + s * 3;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 3.14 + d * 1.57 + hr(sd, i) * 0.6; // abanico en dirección del corte
        const L = (12 + 20 * s) * (1 - u * 0.8);
        const gravity = (f.g || 500) * u * 0.5; // gravedad progresiva
        for (let r = 0; r < L; r += PX) {
          const yy = y + Math.sin(a) * r * 0.8 + gravity * r * 0.01;
          const c = r < L * 0.3 ? '#4a2230' : r < L * 0.6 ? '#8a0a12' : '#c8300a';
          dot(x + Math.cos(a) * r * d, yy, c);
        }
      }
      // Gotas que caen al suelo (persistentes por más tiempo)
      if (u > 0.5) {
        for (let i = 0; i < 3; i++) {
          const dx = d * (8 + i * 6 + hr(sd, i + 9) * 10);
          const dropY = y + (u - 0.5) * 200;
          dot(x + dx, dropY, '#4a2230');
          dot(x + dx + PX, dropY, '#8a0a12');
        }
      }
      break; }
    case 'beam': { // lluvia de flechas (súper arquera)
      const d = f.d || 1, pal = PAL[f.c] || HITP, L = s * Math.min(1, u * 5), fade = u > .65 ? 1 - (u - .65) / .35 : 1, th = (9 + 3 * Math.sin(u * 40)) * fade;
      for (let r = 0; r < L; r += PX) { const hh = th * (.55 + .45 * hr(sd, (r / PX | 0) % 9)); for (let j = -hh; j <= hh; j += PX) dot(x + d * r, y + j, Math.abs(j) < th * .25 ? '#fff' : Math.abs(j) < th * .6 ? pal[1] : pal[2]); }
      for (let k = (f.t * 900) % 30; k < L; k += 30) for (let q = 0; q < 5; q++) { dot(x + d * (k - q * PX), y - q * PX, '#fff'); dot(x + d * (k - q * PX), y + q * PX, '#fff'); }
      if (u < .4) disc(x + d * 4, y, 10 * (1 - u * 2.2), '#fff');
      break; }
    case 'lash': { // cadena dorada que se estira
      const d = f.d || 1, pal = PAL[f.c] || HITP, L = s * Math.min(1, u * 4), fade = u > .6 ? 1 - (u - .6) / .4 : 1; g.globalAlpha = Math.max(0, fade);
      for (let r = 0; r < L; r += 6) { const k = (r / 6 | 0), yy = y + Math.sin(k * .9 - f.t * 30) * 3 * (1 - r / s * .6), c = k % 2 ? pal[2] : '#fff'; dot(x + d * r, yy, c); dot(x + d * r, yy + PX, c); if (k % 2) { dot(x + d * (r + 2), yy - PX, pal[3]); dot(x + d * (r + 2), yy + 2 * PX, pal[3]); } }
      if (u < .55) disc(x + d * L, y, 7 * (1 - u * 1.6), '#fff'); g.globalAlpha = 1; break; }
    case 'slash': { // estela del arma: media luna
      const v = Math.floor(s / 1000), r = (s % 1000) * (v === 2 ? 1.15 : 1), d = f.d || 1, cx = x - d * r * .45, pal = PAL[f.c] || HITP;
      const a0 = v === 1 ? 1.1 : v === 2 ? -1.9 : -1.2, a1 = v === 1 ? -1.0 : v === 2 ? 1.3 : .9, head = Math.min(1, u * 3.2), tail = Math.max(0, (u - .2) * 1.3);
      for (let t = tail; t <= head; t += .02) { const q = (t - tail) / Math.max(.05, head - tail), ang = a0 + (a1 - a0) * t, th = (v === 2 ? 13 : 9) * Math.sin(Math.min(1, q) * 2.8 + .2) * (1 - u * .5); for (let j = 0; j < th; j += PX) { const rr = r - j; dot(cx + d * Math.cos(ang) * rr, y + Math.sin(ang) * rr * .9, j < th * .35 ? '#ffffff' : j < th * .7 ? pal[1] : pal[2]); } }
      break; }
    case 'blk': { const r = (8 + 6 * s) * (.35 + u * .8), c = u < .4 ? '#ffffff' : u < .7 ? '#9fdcff' : '#4a86ff'; for (let a = -1.3; a <= 1.3; a += .12) dot(x + f.d * Math.cos(a) * r * .6, y + Math.sin(a) * r * 1.5, c); if (u < .3) disc(x, y, 5 * (1 - u * 3), '#fff'); break; }
    case 'dust': { // polvo corto
      const n = 4 + (s > 1 ? 3 : 0), k = Math.min(1, u * 1.6);
      for (let i = 0; i < n; i++) { const dir = (i / (n - 1) - .5) * 2, dx = dir * (6 + 16 * s) * k * (1 - .3 * u), r = (3 + 3 * s) * (.5 + .7 * Math.min(1, u * 2)) * (1 - u * .5), yy = y - r * .7 - Math.sin(Math.min(1, u * 2.2) * 3.14) * 4 * s; disc(x + dx, yy, r, i % 2 ? '#8a7bb8' : '#a89bd0', u > .45); } break; }
    case 'boom': { // explosión: bola de fuego por capas + onda
      const r = (12 + 17 * s) * (1 - Math.pow(1 - Math.min(1, u * 1.7), 3)), inn = 1 - u;
      if (u < .85) disc(x, y, r, '#4a2230', u > .35);
      if (u < .75) disc(x, y, r * .88, '#c8300a', u > .55);
      if (u < .6) disc(x, y, r * .68, '#ff7a1a');
      if (u < .45) disc(x, y, r * .46 * inn * 1.6, '#ffc83d');
      if (u < .3) disc(x, y, r * .28 * (1 - u * 3), '#ffffff');
      if (u < .45) disc(x, y + 2, r * 1.35, '#fff3a0', true, .92); break; }
    case 'ring': { const c = f.c && PAL[f.c] ? PAL[f.c][u < .4 ? 1 : 2] : '#fff3a0', rx = s * (.2 + Math.min(1, u * 1.4) * .8), ry = rx * .22; for (let a = 0; a < 6.283; a += .07) if (u < .8 || ((a * 7 | 0) & 1)) dot(x + Math.cos(a) * rx, y + Math.sin(a) * ry, c); break; }
    case 'twist': { // tornado de fuego en espiral
      const pal = PAL[f.c] || HITP, H = s, grow = Math.min(1, u * 3.2), fade = u > .7 ? 1 - (u - .7) / .3 : 1;
      for (let r = 0; r < H * grow; r += PX) { const q = r / H, wd = (8 + q * 26) * fade; for (let b = 0; b < 3; b++) { const ph = q * 9 - f.t * 22 + b * 2.09, cx = x + Math.sin(ph) * wd, dp = Math.cos(ph), bw = (6 + 8 * q) * (.6 + .4 * dp) * fade; if (q > .82 && ((r / PX + b) & 1)) continue; g.fillStyle = pal[dp > .35 ? 1 : dp > -.3 ? 2 : 3]; g.fillRect(Math.round((cx - bw / 2) / PX) * PX, Math.round((y - r) / PX) * PX, Math.max(PX, Math.round(bw / PX) * PX), PX); } } break; }
    case 'impactFlash': { // destello direccional al recibir golpe
      const d = f.d || 1, pal = f.c && PAL[f.c] ? PAL[f.c] : HITP;
      if (u < 0.4) {
        // Flash central blanco
        disc(x, y, (8 + 12 * s) * (1 - u * 2.5), '#fff');
        // Partículas en dirección del golpe
        for (let i = 0; i < 4 + s * 2; i++) {
          const a = d * 1.57 + hr(sd, i) * 0.8; // ~90° ± 45° en dirección del golpe
          const L = (12 + 20 * s) * (1 - u * 1.5);
          for (let r = 0; r < L; r += PX) {
            dot(x + Math.cos(a) * r, y + Math.sin(a) * r, i % 2 ? pal[1] : '#fff');
          }
        }
      }
      // Onda de choque
      if (u < 0.5) {
        const r = (10 + 15 * s) * u * 2;
        for (let a = -1.3; a <= 1.3; a += 0.15) {
          dot(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 1.4, pal[u < 0.2 ? 1 : 2]);
        }
      }
      break; }
    case 'impact': { // sprite-based impacto
      const vfx = AT.vfx?.meta?.impact;
      if (vfx) {
        const frames = vfx.default || vfx;
        const fi = Math.min(frames.length - 1, Math.floor(u * frames.length));
        const frame = frames[fi];
        g.save();
        g.translate(Math.round(x), Math.round(y));
        g.scale(f.s || 1, f.s || 1);
        g.globalAlpha = 1 - u * 0.5;
        g.drawImage(AT.vfx.img, frame.x, frame.y, frame.w, frame.h, -frame.ax, -frame.ay, frame.w, frame.h);
        g.restore();
      } else {
        // fallback procedural
        disc(x, y, (8 + 12 * s) * (1 - u * 2), '#fff');
      }
      break; }
    case 'explosion': { // sprite-based explosión
      const vfx = AT.vfx?.meta?.explosion;
      if (vfx) {
        const frames = vfx.default || vfx;
        const fi = Math.min(frames.length - 1, Math.floor(u * frames.length));
        const frame = frames[fi];
        g.save();
        g.translate(Math.round(x), Math.round(y));
        g.scale(f.s || 1, f.s || 1);
        g.globalAlpha = 1 - u * 0.3;
        g.drawImage(AT.vfx.img, frame.x, frame.y, frame.w, frame.h, -frame.ax, -frame.ay, frame.w, frame.h);
        g.restore();
      } else {
        // fallback procedural (boom)
        const r = (12 + 17 * s) * (1 - Math.pow(1 - Math.min(1, u * 1.7), 3)), inn = 1 - u;
        if (u < .85) disc(x, y, r, '#4a2230', u > .35);
        if (u < .75) disc(x, y, r * .88, '#c8300a', u > .55);
        if (u < .6) disc(x, y, r * .68, '#ff7a1a');
        if (u < .45) disc(x, y, r * .46 * inn * 1.6, '#ffc83d');
        if (u < .3) disc(x, y, r * .28 * (1 - u * 3), '#ffffff');
      }
      break; }
  }
}

export function fxUpd(dt) {
  for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.t += dt; if (f.t >= FD[f.k]) FX.splice(i, 1); }
  for (let i = IFL.length - 1; i >= 0; i--) { const f = IFL[i]; f.t += dt; if (f.t >= 0.22) IFL.splice(i, 1); }
  for (let i = SP.length - 1; i >= 0; i--) { const s = SP[i]; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += (s.g || 500) * dt; s.l -= dt; if (s.y > FLOOR_Y + 4) { s.y = FLOOR_Y + 4; s.vy = 0; s.vx *= .5; } if (s.l <= 0) SP.splice(i, 1); }
  for (let i = GH.length - 1; i >= 0; i--) { GH[i].t += dt; if (GH[i].t > .24) GH.splice(i, 1); }
  setShake(Math.max(0, shake - 34 * dt));
  setFlash(Math.max(0, flash - 3.2 * dt));
}

// ---- Proyectiles ----
export function projFx(q, dt) { 
  if (Math.random() < dt * 50) { 
    if (SP.length >= MAX_SP) SP.shift();
    const d = Math.sign(q.vx), pal = PAL[q.cls] || HITP; 
    SP.push({ x: q.x - d * 8, y: q.y + rnd(-5, 5), vx: -d * rnd(20, 70), vy: rnd(-40, 10), l: rnd(.12, .26), c: pal[1 + (Math.random() * 3 | 0)], g: 80 }); 
  } 
}

// ---- Siluetas (post-imágenes, destello blanco al recibir golpe) ----
export const SIL = {};

export function silh(cls, anim, fi, col) {
  const key = cls + anim + fi + col;
  let c = SIL[key];
  if (!c) { 
    // Limitar cache SIL
    if (Object.keys(SIL).length >= MAX_SIL) {
      const firstKey = Object.keys(SIL)[0];
      delete SIL[firstKey];
    }
    const f = AT[cls].meta[anim][fi]; c = document.createElement('canvas'); c.width = f.w; c.height = f.h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(AT[cls].img, f.x, f.y, f.w, f.h, 0, 0, f.w, f.h); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, f.w, f.h); SIL[key] = c; 
  }
  return c;
}

// Impact Flash: destello direccional al recibir golpe
export function addImpactFlash(x, y, dir, s, col) {
  if (IFL.length >= MAX_IFL) IFL.shift();
  IFL.push({ k: 'impactFlash', x, y, d: dir, s: s || 1, c: col, t: 0 });
}

export function ghostTick(p, dt) {
  const on = p.st === 'dash' || p.st === 'bdash' || (p.st === 'atk' && p.atk && p.atk.type === 'U' && p.atk.t > .08) || (p.st === 'atk' && p.atk && (p.atk.type === 'P' || p.atk.type === 'K') && p.atk.t < .12);
  if (!on) { p.gt = 0; return; }
  p.gt -= dt; if (p.gt <= 0) { p.gt = .04; const fa = AT[p.cls].meta[p.anim]; 
    if (GH.length >= MAX_GH) GH.shift();
    GH.push({ x: p.x, y: p.y, face: p.face, cls: p.cls, anim: p.anim, fi: p.fi % fa.length, sx: p.sx, sy: p.sy, t: 0 }); 
  }
}

// ---- Partículas de victoria ----
export function floaters(x, y, c, n) {
  if (net && net.host && net.go) EV.push(['v', x, y, c, n]);
  for (let i = 0; i < n; i++) { 
    if (SP.length >= MAX_SP) SP.shift();
    SP.push({ x, y, vx: rnd(-14, 14), vy: rnd(-80, -35), l: rnd(.5, .9), c, g: -30 }); 
  }
}

export function winFx(p, dt) {
  const V = CL[p.cls].V, pal = PAL[p.cls];
  p.wfx = (p.wfx || 0) - dt; if (p.wfx > 0) return;
  p.wfx = V.fx === 'void' ? .07 : .09;
  const x = p.x + rnd(-22, 22), y = FLOOR_Y - p.y - rnd(4, 70);
  if (V.fx === 'void') floaters(p.x + rnd(-16, 16), FLOOR_Y - p.y - 2, pal[rnd(1, 3) | 0], 2);
  else if (V.fx === 'stars') floaters(x, y, Math.random() < .5 ? '#fff' : pal[2], 2);
  else {
    if (SP.length >= MAX_SP) SP.shift();
    const q = { x: p.x + rnd(-40, 40), y: FLOOR_Y - p.y - 110, vx: rnd(-30, 30), vy: rnd(20, 50), l: rnd(.7, 1.2), c: pal[1 + (Math.random() * 3 | 0)], g: -10 };
    SP.push(q);
    if (net && net.host && net.go) EV.push(['v', q.x, q.y, q.c, 0, q.vx, q.vy, q.g]);
  }
}