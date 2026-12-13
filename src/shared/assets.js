/** Carga y gestión de assets (imágenes, JSON, atlas) */
import { CONFIG } from './config.js';

export const ATLAS = {};
export const TEXTURES = {};
export const FRAME_CACHE = new Map();

/** Carga una imagen y su meta JSON */
export async function loadAtlas(key, variant = 'sprites') {
  const path = variant === 'px' ? `assets/${key}_px` : `sprites/${key}`;
  const [img, meta] = await Promise.all([
    loadImage(`${path}.png`),
    loadJSON(`${path}.json`),
  ]);
  ATLAS[key] = { img, meta };
  return ATLAS[key];
}

/** Carga múltiples atlas en paralelo */
export async function loadAtlases(keys, variant = 'sprites') {
  await Promise.all(keys.map(k => loadAtlas(k, variant)));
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

/** Precarga assets críticos */
export async function preloadCritical() {
  // Fuentes
  await document.fonts.ready;
  // Atlas base para menús (nuevos spritesheets en public/sprites/)
  await loadAtlases(['sword', 'archer', 'fan', 'chain'], 'sprites');
  // VFX se cargan bajo demanda desde sprites/vfx/
}