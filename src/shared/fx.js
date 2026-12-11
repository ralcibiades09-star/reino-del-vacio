/** Sistema de efectos visuales: partículas, números de daño, screen shake, hit pause */
import { CONFIG, getPalette } from './config.js';

const PX = 2; // Pixel size for retro effects

// Pools para evitar GC
const pools = {
  particles: [],
  damageNumbers: [],
  screenFlash: [],
  rings: [],
  slashes: [],
  beams: [],
  explosions: [],
  dust: [],
  sparks: [],
  floaters: [],
};

function getFromPool(pool, factory) {
  if (pool.length) return pool.pop();
  return factory();
}

function returnToPool(pool, obj, resetFn) {
  if (resetFn) resetFn(obj);
  if (pool.length < 200) pool.push(obj); // Límite para no crecer infinito
}

// ---- Partículas genéricas ----
export function spawnParticle(x, y, vx, vy, life, color, size = 2, gravity = 0, fade = true) {
  const p = getFromPool(pools.particles, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0, color: '#fff', size: 2, gravity: 0, fade: true, active: true }));
  p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.maxLife = life;
  p.color = color; p.size = size; p.gravity = gravity; p.fade = fade; p.active = true;
  return p;
}

export function spawnBurst(x, y, color, count, speedRange = [30, 120], lifeRange = [0.3, 0.8], size = 2) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = speedRange[0] + Math.random() * (speedRange[1] - speedRange[0]);
    const life = lifeRange[0] + Math.random() * (lifeRange[1] - lifeRange[0]);
    particles.push(spawnParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, life, color, size, 200));
  }
  return particles;
}

// ---- Números de daño ----
export function spawnDamageNumber(x, y, damage, type = 'normal') {
  const colors = {
    normal: '#ffffff',
    crit: '#ffd86b',
    magic: '#9ad0ff',
    heal: '#6cff6c',
    super: '#ff6fb5',
    guard: '#7fc8ff',
    void: '#b79cff',
  };
  const sizes = { normal: 7, crit: 10, magic: 8, heal: 8, super: 11, guard: 7, void: 9 };
  const dn = getFromPool(pools.damageNumbers, () => ({
    x: 0, y: 0, vy: -60, life: 0.9, maxLife: 0.9, value: 0, color: '#fff', size: 7, type: 'normal', scale: 1, rotation: 0
  }));
  dn.x = x + (Math.random() - 0.5) * 10;
  dn.y = y;
  dn.vy = -50 - Math.random() * 30;
  dn.life = 0.9;
  dn.maxLife = 0.9;
  dn.value = damage;
  dn.color = colors[type] || colors.normal;
  dn.size = sizes[type] || sizes.normal;
  dn.type = type;
  dn.scale = type === 'crit' ? 1.3 : 1;
  dn.rotation = (Math.random() - 0.5) * 0.2;
  return dn;
}

// ---- Screen shake / hit pause ----
export class ScreenEffects {
  constructor() {
    this.shakeTrauma = 0;
    this.shakeDecay = 2.5; // trauma decay per second
    this.hitPauseTimer = 0;
    this.hitPauseDuration = 0;
    this.flashIntensity = 0;
    this.flashColor = '#ffffff';
    this.freezeFrames = 0;
    this.timeScale = 1;
  }

  /** Añade trauma de shake (0-1) */
  addShake(intensity, directional = null) {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + intensity);
    this.shakeDirection = directional || { x: 1, y: 1 };
  }

  /** Hit pause - congela todo por duración */
  hitPause(duration) {
    this.hitPauseTimer = duration;
    this.hitPauseDuration = duration;
    this.timeScale = 0;
  }

  /** Flash de pantalla */
  flash(intensity, color = '#ffffff', duration = 0.1) {
    this.flashIntensity = Math.max(this.flashIntensity, intensity);
    this.flashColor = color;
    this.flashDuration = duration;
    this.flashTimer = duration;
  }

  /** Congelación de frames (para súper) */
  freeze(frames) {
    this.freezeFrames = Math.max(this.freezeFrames, frames);
  }

  update(dt) {
    // Shake trauma decay
    this.shakeTrauma = Math.max(0, this.shakeTrauma - this.shakeDecay * dt);

    // Hit pause
    if (this.hitPauseTimer > 0) {
      this.hitPauseTimer -= dt;
      if (this.hitPauseTimer <= 0) {
        this.hitPauseTimer = 0;
        this.timeScale = 1;
      }
    }

    // Flash
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      this.flashIntensity = Math.max(0, this.flashIntensity - dt / (this.flashDuration || 0.1));
    }

    // Freeze frames
    if (this.freezeFrames > 0) {
      this.freezeFrames--;
      if (this.freezeFrames === 0) this.timeScale = 1;
    }

    return this.getEffectiveDt(dt);
  }

  getEffectiveDt(dt) {
    if (this.timeScale === 0) return 0;
    return dt * this.timeScale;
  }

  /** Obtiene offset de shake para aplicar a cámara */
  getShakeOffset() {
    if (this.shakeTrauma <= 0) return { x: 0, y: 0 };
    const t = this.shakeTrauma ** 2 * 15; // quadratic falloff
    return {
      x: (Math.random() - 0.5) * t * (this.shakeDirection?.x || 1),
      y: (Math.random() - 0.5) * t * (this.shakeDirection?.y || 1),
    };
  }

  /** Obtiene alpha de flash para overlay */
  getFlashAlpha() {
    return this.flashIntensity * 0.5;
  }

  getFlashColor() {
    return this.flashColor;
  }

  isPaused() {
    return this.hitPauseTimer > 0 || this.freezeFrames > 0;
  }
}

// ---- Efectos específicos de combate ----
export function spawnHitEffect(x, y, damage, attackerClass, isCrit = false, isSuper = false, hitDirection = 0) {
  const palette = getPalette(attackerClass);
  const effects = [];

  // Flash y shake basado en daño
  if (isSuper) {
    screenEffects.hitPause(CONFIG.COMBAT.HIT_PAUSE_SUPER);
    screenEffects.addShake(CONFIG.COMBAT.SCREEN_SHAKE_HEAVY / 10);
    screenEffects.flash(0.9, '#ffffff', 0.25); // Flash blanco intenso
    screenEffects.freeze(8);
  } else if (isCrit || damage >= 20) {
    screenEffects.hitPause(CONFIG.COMBAT.HIT_PAUSE_STRONG);
    screenEffects.addShake(CONFIG.COMBAT.SCREEN_SHAKE_MEDIUM / 10);
    screenEffects.flash(0.6, '#ffffff', 0.12); // Flash blanco
  } else {
    screenEffects.hitPause(CONFIG.COMBAT.HIT_PAUSE_BASE);
    screenEffects.addShake(CONFIG.COMBAT.SCREEN_SHAKE_LIGHT / 10);
    screenEffects.flash(0.3, '#ffffff', 0.08); // Flash blanco sutil
  }

  // Partículas de impacto
  const color = isCrit ? '#ffd86b' : isSuper ? palette[1] : '#ffffff';
  effects.push(...spawnBurst(x, y, color, isSuper ? 20 : isCrit ? 12 : 6, [50, 180], [0.2, 0.6], 2));

  // Chispas direccionales (hacia la dirección del golpe)
  const sparkCount = isSuper ? 20 : isCrit ? 14 : 10;
  for (let i = 0; i < sparkCount; i++) {
    // Distribución direccional: más chispas en la dirección del golpe
    const baseAngle = hitDirection || Math.random() * Math.PI * 2;
    const spread = isSuper ? Math.PI * 1.5 : Math.PI;
    const angle = baseAngle + (Math.random() - 0.5) * spread;
    const speed = 150 + Math.random() * (isSuper ? 400 : 250);
    const life = 0.1 + Math.random() * 0.2;
    const sparkColor = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#ffffaa' : palette[2];
    effects.push(spawnParticle(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, life, sparkColor, 2, 500));
  }

  // Ring effect expansivo
  effects.push(spawnRing(x, y, isSuper ? 140 : isCrit ? 80 : 50, '#ffffff', isSuper ? 0.5 : 0.3));

  // Flash blanco adicional en pantalla (overlay)
  if (isSuper || isCrit) {
    screenEffects.flash(isSuper ? 0.7 : 0.4, '#ffffff', isSuper ? 0.2 : 0.1);
  }

  return effects;
}

export function spawnRing(x, y, maxRadius, color, life = 0.4) {
  const r = getFromPool(pools.rings, () => ({ x: 0, y: 0, radius: 0, maxRadius: 0, color: '#fff', life: 0, maxLife: 0, thickness: 4 }));
  r.x = x; r.y = y; r.radius = 0; r.maxRadius = maxRadius; r.color = color; r.life = life; r.maxLife = life; r.thickness = 4;
  return r;
}

export function spawnSlash(x, y, angle, length, color, life = 0.22, flip = 1) {
  const s = getFromPool(pools.slashes, () => ({ x: 0, y: 0, angle: 0, length: 0, maxLength: 0, color: '#fff', life: 0, maxLife: 0, progress: 0, flip: 1, trail: [] }));
  s.x = x; s.y = y; s.angle = angle; s.length = 0; s.maxLength = length; s.color = color; s.life = life; s.maxLife = life; s.progress = 0; s.flip = flip; s.trail = [];
  return s;
}

/** Estela curva de arma (weapon trail) - genera puntos de control para curva bezier */
export function spawnWeaponTrail(x, y, angle, length, color, life = 0.3, segments = 8) {
  const trail = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const curveOffset = Math.sin(t * Math.PI) * length * 0.15;
    const rx = Math.cos(angle) * length * t + Math.cos(angle + Math.PI/2) * curveOffset * (Math.random() - 0.5);
    const ry = Math.sin(angle) * length * t + Math.sin(angle + Math.PI/2) * curveOffset * (Math.random() - 0.5);
    trail.push({ x: x + rx, y: y + ry, alpha: 1 - t * 0.3 });
  }
  const s = getFromPool(pools.slashes, () => ({ x: 0, y: 0, angle: 0, length: 0, maxLength: 0, color: '#fff', life: 0, maxLife: 0, progress: 0, flip: 1, trail: [], isCurved: true }));
  s.x = x; s.y = y; s.angle = angle; s.length = 0; s.maxLength = length; s.color = color; s.life = life; s.maxLife = life; s.progress = 0; s.flip = 1; s.trail = trail; s.isCurved = true;
  return s;
}

export function spawnBeam(x, y, angle, length, width, color, life = 0.45) {
  const b = getFromPool(pools.beams, () => ({ x: 0, y: 0, angle: 0, length: 0, maxLength: 0, width: 0, color: '#fff', life: 0, maxLife: 0 }));
  b.x = x; b.y = y; b.angle = angle; b.length = 0; b.maxLength = length; b.width = width; b.color = color; b.life = life; b.maxLife = life;
  return b;
}

export function spawnExplosion(x, y, size, color, life = 0.75) {
  const e = getFromPool(pools.explosions, () => ({ x: 0, y: 0, radius: 0, maxRadius: 0, color: '#fff', life: 0, maxLife: 0, phase: 0 }));
  e.x = x; e.y = y; e.radius = 0; e.maxRadius = size; e.color = color; e.life = life; e.maxLife = life; e.phase = 0;
  return e;
}

export function spawnDust(x, y, direction, intensity = 1) {
  const d = getFromPool(pools.dust, () => ({ x: 0, y: 0, particles: [], life: 0.32, maxLife: 0.32 }));
  d.x = x; d.y = y; d.life = 0.32; d.maxLife = 0.32; d.particles = [];
  const count = 4 + Math.floor(intensity * 3);
  for (let i = 0; i < count; i++) {
    const dir = (i / (count - 1) - 0.5) * 2;
    d.particles.push({
      dx: dir * (6 + 16 * intensity),
      r: (3 + 3 * intensity) * (0.5 + Math.random() * 0.5),
      color: i % 2 === 0 ? '#8a7bb8' : '#a89bd0',
    });
  }
  return d;
}

// Instancia global de screen effects
export const screenEffects = new ScreenEffects();

// ---- Update & Draw ----
export function updateEffects(effects, dt) {
  const { particles, damageNumbers, rings, slashes, beams, explosions, dust, sparks, floaters } = effects;

  // Partículas
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    if (!p.active) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt;
    p.life -= dt;
    if (p.life <= 0) { returnToPool(pools.particles, p); particles.splice(i, 1); }
  }

  // Números de daño
  for (let i = damageNumbers.length - 1; i >= 0; i--) {
    const dn = damageNumbers[i];
    dn.y += dn.vy * dt;
    dn.vy += 200 * dt; // gravedad
    dn.life -= dt;
    dn.scale = 1 + (1 - dn.life / dn.maxLife) * 0.5; // crece al aparecer, luego encoge
    if (dn.life <= 0) { returnToPool(pools.damageNumbers, dn); damageNumbers.splice(i, 1); }
  }

  // Rings
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.life -= dt;
    r.radius = r.maxRadius * (1 - r.life / r.maxLife);
    if (r.life <= 0) { returnToPool(pools.rings, r); rings.splice(i, 1); }
  }

  // Slashes
  for (let i = slashes.length - 1; i >= 0; i--) {
    const s = slashes[i];
    s.life -= dt;
    s.progress = 1 - s.life / s.maxLife;
    if (s.life <= 0) { returnToPool(pools.slashes, s); slashes.splice(i, 1); }
  }

  // Beams
  for (let i = beams.length - 1; i >= 0; i--) {
    const b = beams[i];
    b.life -= dt;
    b.length = b.maxLength * Math.min(1, (1 - b.life / b.maxLife) * 4);
    if (b.life <= 0) { returnToPool(pools.beams, b); beams.splice(i, 1); }
  }

  // Explosions
  for (let i = explosions.length - 1; i >= 0; i--) {
    const e = explosions[i];
    e.life -= dt;
    e.radius = e.maxRadius * (1 - Math.pow(1 - (1 - e.life / e.maxLife), 2));
    if (e.life <= 0) { returnToPool(pools.explosions, e); explosions.splice(i, 1); }
  }

  // Dust
  for (let i = dust.length - 1; i >= 0; i--) {
    const d = dust[i];
    d.life -= dt;
    if (d.life <= 0) { returnToPool(pools.dust, d); dust.splice(i, 1); }
  }

  // Floaters (textos flotantes genéricos)
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.y -= 22 * dt;
    f.life -= dt;
    if (f.life <= 0) floaters.splice(i, 1);
  }
}

export function drawEffects(ctx, effects, camX, camY, Z) {
  const { particles, damageNumbers, rings, slashes, beams, explosions, dust, floaters } = effects;
  const PX = 2;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = false;

  // Partículas
  for (const p of particles) {
    const alpha = p.fade ? p.life / p.maxLife : 1;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    const sx = Math.round((p.x - camX) * Z / PX) * PX;
    const sy = Math.round((p.y - camY) * Z / PX) * PX;
    const ss = Math.max(PX, Math.round(p.size * Z / PX) * PX);
    ctx.fillRect(sx, sy, ss, ss);
  }

  // Rings
  for (const r of rings) {
    const alpha = Math.max(0, 1 - (1 - r.life / r.maxLife) ** 2);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = Math.max(1, Math.round(r.thickness * Z / PX) * PX);
    ctx.beginPath();
    const cx = Math.round((r.x - camX) * Z / PX) * PX;
    const cy = Math.round((r.y - camY) * Z / PX) * PX;
    const rad = Math.round(r.radius * Z / PX) * PX;
    ctx.ellipse(cx, cy, rad, rad * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Slashes (estela de arma) - soporte para estelas curvas (weapon trails)
  for (const s of slashes) {
    const u = s.progress;
    const head = Math.min(1, u * 3.5);
    const tail = Math.max(0, (u - 0.15) * 1.5);
    const len = s.maxLength;
    const color = s.color;
    
    if (s.isCurved && s.trail && s.trail.length > 2) {
      // Estela curva con glow (weapon trail)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const trailAlpha = 1 - u * 0.7;
      
      // Dibujar múltiples capas para efecto de glow
      for (let layer = 0; layer < 3; layer++) {
        const layerAlpha = trailAlpha * (0.3 + layer * 0.2);
        const layerWidth = (9 + layer * 4) * (1 - u * 0.4);
        ctx.globalAlpha = layerAlpha;
        ctx.strokeStyle = layer === 0 ? '#ffffff' : layer === 1 ? color : '#ffffff';
        ctx.lineWidth = Math.max(PX, Math.round(layerWidth * Z / PX) * PX);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        ctx.beginPath();
        for (let i = 0; i < s.trail.length; i++) {
          const pt = s.trail[i];
          const px = Math.round((s.x - camX + (pt.x - s.x)) * Z / PX) * PX;
          const py = Math.round((s.y - camY + (pt.y - s.y)) * Z / PX) * PX;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // Estela recta original (compatibilidad)
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      for (let t = tail; t <= head; t += 0.03) {
        const q = (t - tail) / Math.max(0.05, head - tail);
        const th = 9 * Math.sin(Math.min(1, q) * 2.8 + 0.2) * (1 - u * 0.5);
        const rx = Math.cos(s.angle) * len * t;
        const ry = Math.sin(s.angle) * len * t * 0.9;
        const sx = Math.round((s.x - camX + rx) * Z / PX) * PX;
        const sy = Math.round((s.y - camY + ry) * Z / PX) * PX;
        ctx.lineWidth = Math.max(PX, Math.round(th * Z / PX) * PX);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(s.angle) * 2, sy + Math.sin(s.angle) * 2);
        ctx.stroke();
      }
    }
  }

  // Beams (láseres, rayos) - con glow dinámico (lighter)
  for (const b of beams) {
    const u = 1 - b.life / b.maxLife;
    const fade = u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1;
    const baseAlpha = Math.min(1, fade * 1.6);
    
    ctx.save();
    ctx.translate(Math.round((b.x - camX) * Z), Math.round((b.y - camY) * Z));
    ctx.rotate(b.angle);
    const w = b.width * fade;
    const L = b.length;
    
    // Glow externo (múltiples capas con lighter)
    ctx.globalCompositeOperation = 'lighter';
    for (let layer = 0; layer < 4; layer++) {
      const layerW = w * (1 + layer * 0.8);
      const layerAlpha = baseAlpha * (0.15 - layer * 0.03);
      if (layerAlpha <= 0) continue;
      ctx.globalAlpha = layerAlpha;
      const gr = ctx.createLinearGradient(0, -layerW / 2, 0, layerW / 2);
      const color = b.color || '#7846ff';
      gr.addColorStop(0, color.replace(')', ',0)').replace('rgb', 'rgba'));
      gr.addColorStop(0.5, color.replace(')', ',0.8)').replace('rgb', 'rgba'));
      gr.addColorStop(1, color.replace(')', ',0)').replace('rgb', 'rgba'));
      ctx.fillStyle = gr;
      ctx.fillRect(8, -layerW / 2, L, layerW);
    }
    
    // Núcleo brillante
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = baseAlpha;
    const gr = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
    gr.addColorStop(0, 'rgba(120,70,255,0)');
    gr.addColorStop(0.5, '#fff');
    gr.addColorStop(1, 'rgba(120,70,255,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(8, -w / 2, L, w);
    ctx.restore();
  }

  // Explosions (capas)
  for (const e of explosions) {
    const u = 1 - e.life / e.maxLife;
    const pal = [e.color, '#ff7a1a', '#ffc83d', '#ffffff'];
    for (let layer = 0; layer < 4; layer++) {
      if (u > layer * 0.2) continue;
      ctx.globalAlpha = 1 - u * 2;
      ctx.fillStyle = pal[layer];
      const r = e.radius * (1 - layer * 0.15);
      const cx = Math.round((e.x - camX) * Z / PX) * PX;
      const cy = Math.round((e.y - camY) * Z / PX) * PX;
      const rad = Math.round(r * Z / PX) * PX;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Dust
  for (const d of dust) {
    const u = 1 - d.life / d.maxLife;
    for (const p of d.particles) {
      const k = Math.min(1, u * 1.6);
      const dx = p.dx * k * (1 - 0.3 * u);
      const r = p.r * (0.5 + 0.7 * Math.min(1, u * 2)) * (1 - u * 0.5);
      const cx = Math.round((d.x + dx - camX) * Z / PX) * PX;
      const cy = Math.round((d.y - r * 0.7 - camY) * Z / PX) * PX;
      const rad = Math.round(r * Z / PX) * PX;
      ctx.globalAlpha = u > 0.45 ? 0.5 : 1;
      ctx.fillStyle = p.color;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    }
  }

  ctx.restore();

  // Damage numbers (no lighter, encima de todo)
  for (const dn of damageNumbers) {
    const alpha = dn.life / dn.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round((dn.x - camX) * Z), Math.round((dn.y - camY) * Z));
    ctx.scale(dn.scale, dn.scale);
    ctx.rotate(dn.rotation || 0);
    ctx.font = `${dn.size}px "Press Start 2P", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Stroke
    ctx.fillStyle = '#000';
    ctx.fillText(dn.value, 1, 1);
    // Fill
    ctx.fillStyle = dn.color;
    ctx.fillText(dn.value, 0, 0);
    ctx.restore();
  }

  // Floaters
  for (const f of floaters) {
    const alpha = f.life / f.maxLife;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${f.size || 7}px "Press Start 2P", monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(f.text, Math.round((f.x - camX) * Z) + 1, Math.round((f.y - camY) * Z) + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, Math.round((f.x - camX) * Z), Math.round((f.y - camY) * Z));
    ctx.restore();
  }

  // Screen flash overlay
  if (screenEffects.flashIntensity > 0) {
    ctx.save();
    ctx.globalAlpha = screenEffects.getFlashAlpha();
    ctx.fillStyle = screenEffects.getFlashColor();
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }
}

// Helper para crear floater de texto
export function spawnFloater(x, y, text, color = '#ffd86b', size = 7, life = 0.9) {
  const f = { x, y, text, color, size, life, maxLife: life };
  return f;
}

// Efecto de "COMBO X HITS"
export function spawnComboText(x, y, hits, color = '#ffd86b') {
  return spawnFloater(x, y - 40, `${hits} HITS!`, color, hits > 10 ? 11 : 9, 1.2);
}

// Efecto de "PERFECT!" / "COUNTER!" / etc
export function spawnCallout(x, y, text, color = '#ff6fb5') {
  return spawnFloater(x, y - 60, text, color, 10, 1.5);
}

// Inicializar pool de efectos
export function createEffectsObject() {
  return {
    particles: [],
    damageNumbers: [],
    rings: [],
    slashes: [],
    beams: [],
    explosions: [],
    dust: [],
    sparks: [],
    floaters: [],
  };
}