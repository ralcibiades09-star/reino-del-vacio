/** Carga y gestión de assets (imágenes, JSON, atlas) */
import { CONFIG } from './config.js';

export const ATLAS = {};
export const TEXTURES = {};
export const FRAME_CACHE = new Map();

/** Carga una imagen y su meta JSON */
export async function loadAtlas(key, pxVariant = false) {
  const suffix = pxVariant ? '_px' : '';
  const [img, meta] = await Promise.all([
    loadImage(`assets/${key}${suffix}.png`),
    loadJSON(`assets/${key}${suffix}.json`),
  ]);
  ATLAS[key] = { img, meta };
  return ATLAS[key];
}

/** Carga múltiples atlas en paralelo */
export async function loadAtlases(keys, pxVariant = false) {
  await Promise.all(keys.map(k => loadAtlas(k, pxVariant)));
}

/** Carga una imagen */
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

/** Carga JSON */
function loadJSON(src) {
  return fetch(src).then(r => {
    if (!r.ok) throw new Error(`Failed to load JSON: ${src}`);
    return r.json();
  });
}

/** Obtiene un frame del atlas */
export function getFrame(cls, anim, index) {
  const atlas = ATLAS[cls];
  if (!atlas) return null;
  const frames = atlas.meta[anim];
  if (!frames || !frames.length) return null;
  const i = ((index % frames.length) + frames.length) % frames.length;
  return frames[i];
}

/** Número de frames de una animación */
export function getFrameCount(cls, anim) {
  const atlas = ATLAS[cls];
  if (!atlas) return 0;
  const frames = atlas.meta[anim];
  return frames ? frames.length : 0;
}

/** Dibuja un sprite con transformaciones pixel-perfect */
export function drawSprite(ctx, cls, anim, frameIndex, x, y, flipX = 1, scale = 1, alpha = 1, filter = null, rotation = 0) {
  const frame = getFrame(cls, anim, frameIndex);
  if (!frame) return;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (rotation !== 0) ctx.rotate(rotation);
  if (flipX < 0) ctx.scale(-1, 1);
  if (scale !== 1) ctx.scale(scale, scale);
  if (alpha !== 1) ctx.globalAlpha = alpha;
  if (filter) ctx.filter = filter;

  const ax = frame.ax || 0;
  const ay = frame.ay || 0;
  ctx.drawImage(
    atlas.img,
    frame.x, frame.y, frame.w, frame.h,
    -ax * (frame.sx || 1), -ay * (frame.sy || 1),
    frame.w * (frame.sx || 1), frame.h * (frame.sy || 1)
  );
  ctx.restore();
}

/** Calcula el frame de animación basado en tiempo */
export function getAnimFrame(cls, anim, time, duration, loop = true) {
  const count = getFrameCount(cls, anim);
  if (!count) return 0;
  if (loop) {
    const fps = count / duration;
    return Math.floor(time * fps) % count;
  }
  return Math.min(count - 1, Math.floor((time / duration) * count));
}

/** Genera texturas procedurales para el mapa RPG */
export function buildMapTextures(MG) {
  const TS = CONFIG.PHYSICS.TILE_SIZE;
  const pal = {
    [MG.T.GRASS]: ['#4f9a3e', '#44872f', '#63ad4a', '#86cc5f'],
    [MG.T.FOREST]: ['#2f6e34', '#265c2b', '#3a8040', '#5a4a2a'],
    [MG.T.SAND]: ['#dcc58a', '#c9b074', '#ecd9a2', '#b89d5f'],
    [MG.T.STONE]: ['#8a8a92', '#76767e', '#9c9ca4', '#5d5d66'],
    [MG.T.MOUNT]: ['#5a5a6a', '#4a4a58', '#74748a', '#2f2f3a'],
    [MG.T.SHALLOW]: ['#2f78c8', '#2a6bb5', '#5aa0e0', '#8cc8f5'],
    [MG.T.DEEP]: ['#1c3f8a', '#173570', '#2b55a8', '#3b6cc4'],
  };

  function pxc(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    fn(x, (a, b, col, ww, hh) => { x.fillStyle = col; x.fillRect(a, b, ww || 1, hh || 1); });
    return c;
  }

  function up(c, k) {
    const o = document.createElement('canvas');
    o.width = c.width * k; o.height = c.height * k;
    const x = o.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.drawImage(c, 0, 0, o.width, o.height);
    return o;
  }

  // Tiles base
  for (const t in pal) {
    TEXTURES[t] = [];
    for (let v = 0; v < 4; v++) {
      const r = MG.mulberry32(t * 977 + v * 131 + 7);
      const p = pal[t];
      TEXTURES[t].push(pxc(TS, TS, (x, P) => {
        P(0, 0, p[0], TS, TS);
        for (let i = 0; i < 26; i++) P(((r() * 16) | 0) * 2, ((r() * 16) | 0) * 2, r() < 0.5 ? p[1] : p[2], 2, 2);
        const tt = +t;
        if (tt === MG.T.GRASS) for (let i = 0; i < 4; i++) { const a = ((r() * 15) | 0) * 2, b = ((r() * 14) | 0) * 2 + 2; P(a, b, p[3], 2, 2); P(a, b - 2, p[3], 2, 2); }
        if (tt === MG.T.FOREST) for (let i = 0; i < 3; i++) P(((r() * 16) | 0) * 2, ((r() * 16) | 0) * 2, p[3], 2, 2);
        if (tt === MG.T.SAND) for (let i = 0; i < 3; i++) P(((r() * 16) | 0) * 2, ((r() * 16) | 0) * 2, p[3], 2, 2);
        if (tt === MG.T.STONE) { const a = ((r() * 10) | 0) * 2, b = ((r() * 12) | 0) * 2; P(a, b, p[3], 8, 2); P(a + 6, b + 2, p[3], 2, 4); }
        if (tt === MG.T.MOUNT) { P(0, 0, p[2], TS, 2); P(0, 6, p[1], TS, 2); P(0, 16, p[1], TS, 2); P(0, 26, p[1], TS, 2); P(8 + v * 4, 0, p[3], 2, 6); P(22 - v * 3, 8, p[3], 2, 8); P(12, 18, p[3], 2, 8); }
        if (tt === MG.T.SHALLOW || tt === MG.T.DEEP) for (let i = 0; i < 3; i++) { const a = ((r() * 11) | 0) * 2, b = ((r() * 15) | 0) * 2; P(a, b, p[3], 6, 2); }
      }));
    }
  }

  // Árboles
  TEXTURES.trees = [];
  for (let v = 0; v < 3; v++) {
    const r = MG.mulberry32(500 + v);
    const gr = [
      ['#1b4a24', '#2d7a34', '#3f9a44', '#63bd58'],
      ['#17402a', '#276e3a', '#38924f', '#58b86c'],
      ['#264a1c', '#3d7a2a', '#55a23a', '#7fc953'],
    ][v];
    const c = pxc(24, 32, (x, P) => {
      const inside = (X, Y) => (((X - 12) / 10) ** 2 + ((Y - 11) / 8.5) ** 2 <= 1) ||
        (((X - 7) / 6) ** 2 + ((Y - 14) / 6) ** 2 <= 1) ||
        (((X - 17) / 6) ** 2 + ((Y - 14) / 6) ** 2 <= 1) ||
        (((X - 12) / 6) ** 2 + ((Y - 5) / 5) ** 2 <= 1);
      P(10, 20, '#4a2f1a', 4, 11); P(10, 20, '#6b4426', 2, 11); P(8, 30, '#3a2412', 8, 2);
      for (let Y = 0; Y < 24; Y++) for (let X = 0; X < 24; X++) {
        if (!inside(X, Y)) continue;
        const edge = !inside(X - 1, Y) || !inside(X + 1, Y) || !inside(X, Y - 1) || !inside(X, Y + 1);
        if (edge) { P(X, Y, gr[0]); continue; }
        const lit = (-(X - 12) * 0.45 - (Y - 11) * 0.7) + (r() - 0.5) * 5;
        P(X, Y, lit > 6 ? gr[3] : lit > 0 ? gr[2] : lit > -6 ? gr[1] : gr[0]);
      }
    });
    TEXTURES.trees.push(up(c, 2));
  }

  // Rocas
  TEXTURES.rocks = [];
  for (let v = 0; v < 3; v++) {
    const r = MG.mulberry32(700 + v);
    TEXTURES.rocks.push(up(pxc(16, 12, (x, P) => {
      for (let Y = 0; Y < 12; Y++) for (let X = 0; X < 16; X++) {
        const d = ((X - 8) / 7.5) ** 2 + ((Y - 7) / 5) ** 2; if (d > 1) continue;
        const edge = d > 0.7;
        const lit = -(X - 8) * 0.5 - (Y - 7) * 0.8 + (r() - 0.5) * 2;
        P(X, Y, edge ? '#3a3a46' : lit > 2 ? '#b4b4c0' : lit > -1 ? '#8e8e9c' : '#6c6c7a');
      }
      P(3, 11, '#0003', 10, 1);
    }), 2));
  }

  // Arbustos
  TEXTURES.bushes = [];
  for (let v = 0; v < 2; v++) {
    const r = MG.mulberry32(900 + v);
    TEXTURES.bushes.push(up(pxc(12, 8, (x, P) => {
      for (let Y = 0; Y < 8; Y++) for (let X = 0; X < 12; X++) {
        const d = ((X - 6) / 5.5) ** 2 + ((Y - 4.5) / 3.5) ** 2; if (d > 1) continue;
        P(X, Y, d > 0.72 ? '#1f5a2a' : r() < 0.3 ? '#4fa044' : '#357f35');
      }
      if (v) { P(3, 3, '#ff6b86'); P(7, 2, '#ff6b86'); P(8, 5, '#ffd86b'); }
    }), 2));
  }

  // Flores
  TEXTURES.flowers = [];
  const fc = ['#ffd86b', '#ff7aa8', '#9ad0ff', '#ffffff'];
  for (let v = 0; v < 4; v++) {
    TEXTURES.flowers.push(pxc(6, 6, (x, P) => {
      P(2, 3, '#2f7a30', 1, 3); P(2, 2, fc[v], 1, 1);
      P(1, 2, fc[v]); P(3, 2, fc[v]); P(2, 1, fc[v]); P(2, 2, '#fff7c0');
    }));
  }

  // Slimes
  TEXTURES.slime = [[], []];
  const sl = [['#5bd16a', '#3a9f4a', '#a5f5ad'], ['#e0b24a', '#b0822a', '#ffe08a']];
  for (let k = 0; k < 2; k++) for (let f = 0; f < 2; f++) {
    TEXTURES.slime[k].push(up(pxc(16, 12, (x, P) => {
      const h = f ? 6 : 8, w = f ? 7.5 : 6.5, cy = 12 - h / 2 - 1;
      for (let Y = 0; Y < 12; Y++) for (let X = 0; X < 16; X++) {
        const d = ((X - 8) / w) ** 2 + ((Y - cy) / (h / 2)) ** 2; if (d > 1) continue;
        P(X, Y, d > 0.75 ? '#1d3a22' : (Y < cy - 1 && X < 8) ? sl[k][2] : (Y > cy + 1) ? sl[k][1] : sl[k][0]);
      }
      P(6, Math.round(cy), '#10161a', 1, 2); P(10, Math.round(cy), '#10161a', 1, 2);
    }), 2));
  }

  // Minimap base colors
  TEXTURES.minimapColors = [
    [20, 40, 110],   // DEEP
    [47, 120, 200],  // SHALLOW
    [220, 197, 138], // SAND
    [79, 154, 62],   // GRASS
    [47, 110, 52],   // FOREST
    [138, 138, 146], // STONE
    [74, 74, 88],    // MOUNT
  ];

  return TEXTURES;
}

/** Precarga assets críticos */
export async function preloadCritical() {
  // Fuentes
  await document.fonts.ready;
  // Atlas base para menús
  await loadAtlases(['sword', 'archer', 'fan', 'chain', 'staff'], false);
  await loadAtlases(['sword', 'archer', 'fan', 'chain', 'staff'], true);
}