/** Helpers de renderizado (separados para evitar ciclos) */
import { W, H, FLOOR_Y, DPR, Z, OX, OY, cv, g, PX, clamp, rnd, TOUCH } from './constants.js';
import { CL, PAL, HITP, AT, AMMAX, AMCD } from './data.js';
import { pl, PR, w, shake, flash, hs, fl, net } from './state.js';
import { silh } from './fx.js';

// ---- Text helpers ----
export function T(s, x, y, sz, col, al) { g.font = sz + "px 'Press Start 2P',monospace"; g.textAlign = al || 'center'; g.fillStyle = '#000'; g.fillText(s, x + 2, y + 2); g.fillStyle = col || '#fff'; g.fillText(s, x, y); }

export function TXB(s, x, y, sz, fill, out, al) {
  g.font = sz + "px 'Press Start 2P',monospace"; g.textAlign = al || 'center'; g.fillStyle = out || '#6a0f0f';
  const o = Math.max(2, sz / 8 | 0);
  for (const [ax, ay] of [[-o, 0], [o, 0], [0, -o], [0, o], [-o, -o], [o, o], [-o, o], [o, -o]]) g.fillText(s, x + ax, y + ay);
  g.fillStyle = fill || '#ffb21a'; g.fillText(s, x, y);
}

export function wrap(t, n) { const o = []; let l = ''; t.split(' ').forEach(wd => { if ((l + ' ' + wd).trim().length > n) { o.push(l); l = wd; } else l = (l + ' ' + wd).trim(); }); if (l) o.push(l); return o; }

export function quoteOf() { const q = w.q; if (!q || !pl[q.i]) return null; const V = CL[pl[q.i].cls].V; return (q.m ? V.qm : V.q)[q.k] || null; }

// ---- Draw functions ----
export function drawAura(p) {
  const k = p.atk; if (!k || k.type !== 'U' || k.t >= k.m.su + .1) return; const pal = PAL[p.cls], t = k.t;
  for (let i = 0; i < 14; i++) { const bx = p.x - 24 + i * 3.7 + Math.sin(t * 14 + i) * 3, len = 26 + 22 * Math.abs(Math.sin(t * 17 + i * 1.3)), bot = FLOOR_Y - p.y - (i % 3) * 3; for (let y = 0; y < len; y += PX) { const q = y / len; g.fillStyle = pal[Math.min(4, (q * 4.4) | 0)]; g.fillRect(Math.round(bx / PX) * PX, Math.round((bot - y) / PX) * PX, PX * (q < .6 ? 2 : 1), PX); } }
}

export function drawP(p) {
  const c = CL[p.cls], A = AT[p.cls], fa = A.meta[p.anim] || A.meta.idle, fi = p.fi % fa.length, f = fa[fi], s = c.sc;
  let jx = 0, jy = 0; if (hs > 0 && (p.st === 'hurt' || p.st === 'launch')) { jx = (rnd(-1, 1) | 0) * 2; jy = (rnd(-1, 1) | 0) * 2; }
  const dxm = p.lx == null ? 0 : (p.x - p.lx) * 60; p.vs = (p.vs || 0) + (dxm - (p.vs || 0)) * .3; p.lx = p.x;

  // Procedural breathing / idle sway
  const idle = p.st === 'idle' || p.st === 'getup';
  if (idle) { p.breathT = (p.breathT || 0) + fl; }
  else { p.breathT = 0; }
  const br = Math.sin(p.breathT * 4) * 0.01;           // respiración ±1% escala (más sutil, pesado)
  const brY = Math.sin(p.breathT * 4) * 0.5;           // desplazamiento vertical respiración

  // Lean / inclinación al moverse (±15° máximo)
  const lean = Math.max(-0.26, Math.min(0.26, p.vs / 900)) * (p.st === 'idle' || p.st === 'run' || p.st === 'walk' ? 1 : 0.4);

  // Squash & stretch: rango firme y pesado 0.85–1.15 (estilo Blasphemous, sin rebote caricaturesco)
  let sy = p.sy || 1, sx = p.sx || 1;
  // Clamp base squash/stretch al rango gótico
  sy = Math.max(0.85, Math.min(1.15, sy));
  sx = Math.max(0.85, Math.min(1.15, sx));
  const landing = p.landT > 0;
  if (landing) {
    const k = Math.min(1, p.landT / 0.14);
    sy = (0.78 + 0.22 * k) * sy;   // de 0.78 a 1, aterrizaje pesado
    sx = (1.25 - 0.25 * k) * sx;   // de 1.25 a 1, expansive horizontal contenida
    // Re-clamp tras landing
    sy = Math.max(0.85, Math.min(1.15, sy));
    sx = Math.max(0.85, Math.min(1.15, sx));
    p.landT = Math.max(0, p.landT - (fl || 0.016));
  }

  // Sombra suave dinámica según altura
  const shadowAlpha = p.y > 0 ? Math.max(0.08, 0.35 - p.y * 0.0012) : 0.35;
  const shadowScale = p.y > 0 ? Math.max(0.25, 1 - p.y * 0.001) : 1;
  const shadowWidth = Math.round(f.w * s * 0.6 * shadowScale * sx);
  const shadowHeight = Math.round(f.h * s * 0.15 * shadowScale);
  g.save(); g.globalAlpha = shadowAlpha; g.fillStyle = '#000000'; g.beginPath(); g.ellipse(Math.round(p.x / 2) * 2 + jx, FLOOR_Y + 2 + jy, shadowWidth, shadowHeight, 0, 0, Math.PI * 2); g.fill(); g.restore();

  // Tinte ambiental oscuro sutil para integrar al personaje con el fondo del Vacío
  const voidTint = g.createLinearGradient(0, -f.h * s, 0, f.h * s);
  voidTint.addColorStop(0, 'rgba(10,5,21,0)');
  voidTint.addColorStop(1, 'rgba(10,5,21,0.22)');

  g.save();
  g.imageSmoothingEnabled = false;
  g.translate(Math.round(p.x / 2) * 2 + jx, Math.round((FLOOR_Y - p.y + brY) / 2) * 2 + jy);
  g.scale(p.face * sx * (1 + br), sy * (1 + br));
  if (lean) g.rotate(lean);
  if (Math.abs(p.rot) > .7) g.rotate(-Math.PI / 2);
  if ((p.st === 'getup' || p.st === 'rcv') && ((p.t * 20 | 0) & 1)) g.globalAlpha = .55;

  // Rim light cálido/carmesí al cargar ataques especiales (fase startup 'su')
  const isChargingSpecial = p.atk && p.atk.type === 'U' && p.atk.t < p.atk.m.su;
  if (isChargingSpecial) {
    // Dibujar borde de luz alrededor del sprite (silhouette offset)
    const rimCol = '#d4141e';
    const rimW = 2 * PX;
    g.save();
    g.globalAlpha = 0.7 + 0.3 * Math.sin(p.atk.t * 40); // pulso
    g.strokeStyle = rimCol;
    g.lineWidth = rimW;
    // Aproximación: rectángulo alrededor del hitbox visual
    const hw = f.w * s * 0.5, hh = f.h * s * 0.5;
    g.strokeRect(-hw - 2, -hh - 2, hw * 2 + 4, hh * 2 + 4);
    g.restore();
  }

  if (p.hf > 0) g.drawImage(silh(p.cls, p.anim, fi, '#ffffff'), -f.ax * s, -f.ay * s, f.w * s, f.h * s);
  else {
    const ol = silh(p.cls, p.anim, fi, p.cls === 'sword' ? '#6a4bd8' : p.cls === 'fan' ? '#2a0a22' : p.cls === 'chain' ? '#a07800' : '#0d0720');
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) g.drawImage(ol, -f.ax * s + dx, -f.ay * s + dy, f.w * s, f.h * s);
    g.drawImage(A.img, f.x, f.y, f.w, f.h, -f.ax * s, -f.ay * s, f.w * s, f.h * s);
  }

  // Aplicar tinte ambiental sobre el personaje ya dibujado
  g.globalAlpha = 0.18;
  g.fillStyle = voidTint;
  g.fillRect(-f.ax * s, -f.ay * s, f.w * s, f.h * s);
  g.globalAlpha = 1;

  g.restore();

  if (p.st === 'block' || p.st === 'ablock') { g.save(); g.globalAlpha = .45; g.fillStyle = '#7fc8ff'; g.strokeStyle = '#fff'; g.beginPath(); g.ellipse(p.x + p.face * 26, FLOOR_Y - p.y - 40, 10, 34, 0, 0, 6.3); g.fill(); g.stroke(); g.restore(); }
  drawAura(p);
}

export function drawGH(q) {
  const A = AT[q.cls], fa = A.meta[q.anim], f = fa[q.fi % fa.length], s = CL[q.cls].sc;
  g.save(); g.globalAlpha = .55 * (1 - q.t / .24); g.translate(Math.round(q.x / 2) * 2, Math.round((FLOOR_Y - q.y) / 2) * 2); g.scale(q.face, 1);
  g.drawImage(silh(q.cls, q.anim, q.fi % fa.length, PAL[q.cls][2]), -f.ax * s, -f.ay * s, f.w * s, f.h * s); g.restore();
}

export function drawOrb(q) {
  const pal = PAL[q.cls] || HITP, r = q.h, d = Math.sign(q.vx);
  for (let i = 1; i <= 7; i++) disc(q.x - d * i * 7, q.y + Math.sin(fl * 30 + i) * 1.5, Math.max(2, r * .8 - i * 1.1), pal[Math.min(4, (i / 2) | 0) + 1], i > 3);
  disc(q.x, q.y, r + 4, pal[3], 1); disc(q.x, q.y, r + 1, pal[2]); disc(q.x, q.y, r * .62, pal[1]); disc(q.x, q.y, r * .3, '#fff');
  if (q.cls === 'fan') for (let i = 0; i < 4; i++) { const a = fl * 20 + i * 1.571; for (let rr = 3; rr <= r + 9; rr += PX) dot(q.x + Math.cos(a) * rr, q.y + Math.sin(a) * rr, rr > r + 4 ? pal[0] : pal[i % 2 ? 1 : 2]); }
}

export function drawPR(q) {
  if (q.orb) return drawOrb(q);
  const d = Math.sign(q.vx), pal = PAL[q.cls] || HITP, ang = Math.atan2(q.vy || 0, Math.abs(q.vx)) * 0;
  for (let i = q.tl || 11; i >= 1; i--) { const tx = q.x - d * (10 + i * 5), wob = Math.sin(fl * 38 + i * 1.7) * (1 + i * .3), sz = Math.max(2, (q.h * .5) - i * .5); disc(tx, q.y + wob - (q.vy || 0) * (i * 5) / Math.abs(q.vx), sz, pal[Math.min(4, (i / 2) | 0)], i > 4); }
  const sl = q.vy ? q.vy / Math.abs(q.vx) : 0;
  for (let i = 0; i < 16; i += PX) dot(q.x - d * i, q.y - sl * i * d * d, i < 5 ? '#ffffff' : pal[1]);
  for (let i = 0; i < 6; i += PX) { dot(q.x + d * (2 + i), q.y, '#fff'); dot(q.x + d * (2 - i + 6), q.y - i * .8 - 1, pal[2]); dot(q.x + d * (2 - i + 6), q.y + i * .8 + 1, pal[2]); }
  dot(q.x - d * 14, q.y - 3, pal[3]); dot(q.x - d * 14, q.y + 3, pal[3]); dot(q.x - d * 16, q.y - 4, pal[3]); dot(q.x - d * 16, q.y + 4, pal[3]);
}

export function portrait(p, x, y, sz) {
  const c = CL[p.cls], A = AT[p.cls], f = A.meta.idle[0], q = c.pt, low = p.hp < 30 && p.hp > 0 && ((fl * 6 | 0) & 1);
  g.fillStyle = '#000'; g.fillRect(x - 3, y - 3, sz + 6, sz + 6); g.fillStyle = low ? '#ff5a5a' : c.col; g.fillRect(x - 1, y - 1, sz + 2, sz + 2); g.fillStyle = '#120c22'; g.fillRect(x, y, sz, sz);
  g.save(); g.beginPath(); g.rect(x, y, sz, sz); g.clip(); g.imageSmoothingEnabled = false;
  if (p.hp <= 0) g.filter = 'grayscale(1) brightness(.6)';
  g.drawImage(A.img, f.x + q[0], f.y + q[1], q[2], q[3], x, y, sz, sz); g.filter = 'none';
  if (p.hf > 0) { g.fillStyle = '#fff8'; g.fillRect(x, y, sz, sz); } g.restore();
}

export function hud() {
  const [a, b] = pl;
  [[a, 64, 0], [b, 364, 1]].forEach(([p, x, r]) => {
    const wd = 212, L = p.lag / 100 * wd, V = p.hp / 100 * wd;
    g.fillStyle = '#000'; g.fillRect(x - 3, 15, wd + 6, 20); g.fillStyle = '#4a1010'; g.fillRect(x, 17, wd, 16);
    g.fillStyle = '#fff'; g.fillRect(r ? x : x + wd - L, 17, L, 16);
    const bx = r ? x : x + wd - V, col = p.hp < 30 ? ['#ff5a5a', '#c81e1e', '#ff9a9a'] : ['#ffee3a', '#e0a800', '#fffbb0'];
    g.fillStyle = col[1]; g.fillRect(bx, 17, V, 16); g.fillStyle = col[0]; g.fillRect(bx, 17, V, 11); g.fillStyle = col[2]; g.fillRect(bx, 17, V, 3);
    g.fillStyle = '#0006'; for (let i = 1; i < 10; i++) g.fillRect(x + i * wd / 10, 17, 1, 16);
    const mv = p.m / 100 * 196, mx = r ? W - 20 - 196 - 34 : 20 + 34; g.fillStyle = '#000'; g.fillRect(mx - 2, H - 22, 200, 12); g.fillStyle = '#1a1030'; g.fillRect(mx, H - 20, 196, 8);
    const full = p.m >= 100 && ((fl * 8 | 0) % 2); g.fillStyle = full ? '#fff' : p.m >= 100 ? '#ffb21a' : '#ff6a2a'; g.fillRect(r ? mx + 196 - mv : mx, H - 20, mv, 8); g.fillStyle = '#fff6'; g.fillRect(r ? mx + 196 - mv : mx, H - 20, mv, 2);
    if (p.cls === 'archer') { const py = H - 34; for (let j = 0; j < AMMAX; j++) { g.fillStyle = '#000'; g.fillRect(mx + j * 16 - 1, py - 1, 14, 8); g.fillStyle = j < AMMAX - p.am ? '#ffd86b' : '#3a2a14'; g.fillRect(mx + j * 16, py, 12, 6); } if (p.amCd > 0) { g.fillStyle = '#000'; g.fillRect(mx + 51, py - 1, 100, 8); g.fillStyle = '#5a3d12'; g.fillRect(mx + 52, py, 98, 6); g.fillStyle = '#ffb36b'; g.fillRect(mx + 52, py, 98 * (1 - p.amCd / AMCD), 6); T('RECARGA ' + p.amCd.toFixed(1), mx + 158, py + 7, 7, '#ffb36b', 'left'); } }
    if (p.cls && CL[p.cls].S) for (let j = 0; j < 2; j++) { const m = CL[p.cls].S[j], cd = p.scd[j] || 0, bx = mx + j * 76, by = H - 46, rdy = cd <= 0, fr = 1 - cd / (m.cd || 6); g.fillStyle = '#000'; g.fillRect(bx + 27, by - 1, 42, 8); g.fillStyle = '#1a1030'; g.fillRect(bx + 28, by, 40, 6); g.fillStyle = rdy ? '#ffd86b' : '#5a7ad8'; g.fillRect(bx + 28, by, 40 * fr, 6); if (rdy && ((fl * 3 | 0) % 4 === 0)) { g.fillStyle = '#fff8'; g.fillRect(bx + 28, by, 40, 2); } T('ESP' + (j + 1), bx, by + 6, 6, rdy ? '#ffd86b' : '#8c9ad8', 'left'); if (!rdy) T(cd.toFixed(1), bx + 48, by + 6, 6, '#fff'); }
    T(p.m >= 100 ? 'MAX' : 'POW', r ? W - 20 : 20, H - 12, 8, p.m >= 100 ? '#ffd86b' : '#ff9a5a', r ? 'right' : 'left');
    const gx = r ? x : x + wd - p.gd / 100 * wd; g.fillStyle = '#000'; g.fillRect(x - 1, 36, wd + 2, 6); g.fillStyle = '#10223a'; g.fillRect(x, 37, wd, 4); g.fillStyle = p.gd < 30 ? '#ff6a6a' : '#59d8ff'; g.fillRect(gx, 37, p.gd / 100 * wd, 4); g.fillStyle = '#fff5'; g.fillRect(gx, 37, p.gd / 100 * wd, 1);
    portrait(p, r ? W - 20 - 36 : 20, 14, 36);
    T((p.name || CL[p.cls].n) + (p.ai ? ' (CPU)' : ''), r ? x + wd : x, 54, 7, '#d9c8ff', r ? 'right' : 'left');
    for (let j = 0; j < 2; j++) { g.fillStyle = j < p.wins ? '#ffd86b' : '#2d2150'; g.beginPath(); g.arc(W / 2 + (r ? 1 : -1) * (32 + j * 14), 56, 4, 0, 6.3); g.fill(); }
    if (p.cmb >= 2) { if (p._lc !== p.cmb) { p._lc = p.cmb; p.cbA = fl; } const pop = Math.max(0, 1 - (fl - p.cbA) * 6), sz = 14 + pop * 8 | 0, xx = r ? W - 20 : 20; TXB(p.cmb + ' HITS', xx, 100, sz, '#ffee3a', '#7a1a0a', r ? 'right' : 'left'); } else p._lc = 0;
  });
  g.fillStyle = '#000'; g.fillRect(W / 2 - 24, 12, 48, 32); g.fillStyle = '#1a1030'; g.fillRect(W / 2 - 22, 14, 44, 28); T(Math.max(0, Math.ceil(w.tm)), W / 2, 38, 20, w.tm < 10 && (fl * 4 | 0) % 2 ? '#ff5a5a' : '#ffee3a');
}

export function drawSup() {
  const s = w.sup, p = pl[s.i], cx = p.x, cy = FLOOR_Y - p.y - 50;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#d4141e'; g.fillRect(0, 0, cv.width, cv.height); g.restore();
  g.fillStyle = '#8a0a12'; for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283 + hr(i, 1) * .12, r0 = 40 + hr(i, 2) * 60; g.save(); g.translate(cx, cy); g.rotate(a); g.fillRect(r0, -1, 400, 2 + hr(i, 3) * 4 | 0); g.restore(); }
  g.fillStyle = '#ff5a3a'; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283 + .15; g.save(); g.translate(cx, cy); g.rotate(a); g.fillRect(70 + hr(i, 5) * 90, -1, 40 + hr(i, 6) * 120, 2); g.restore(); }
}

export function drawBanner() {
  const s = w.sup, p = pl[s.i], u = Math.min(1, s.t / .15); g.save(); g.translate(W / 2, H / 2 - 10); g.rotate(-.06);
  g.fillStyle = '#000c'; g.fillRect(-W, -18 * u, W * 2, 36 * u); g.fillStyle = '#ffb21a'; g.fillRect(-W, -18 * u - 3, W * 2, 3); g.fillRect(-W, 18 * u, W * 2, 3);
  if (u >= 1) TXB(CL[p.cls].ult, 0, 8, 18, '#ffffff', '#7a0a14'); g.restore();
}

export function drawQuote() {
  const t = quoteOf(); if (!t || w.t < .8) return; const p = pl[w.q.i], L = wrap(t, 22), bw = Math.max(...L.map(x => x.length)) * 8 + 16, bh = L.length * 13 + 10, u = Math.min(1, (w.t - .8) * 5);
  g.save(); g.globalAlpha = u; const x = clamp(p.x, bw / 2 + 4, W - bw / 2 - 4), y = FLOOR_Y - p.y - 132 - bh + (1 - u) * 8;
  const col = CL[p.cls].col; g.fillStyle = '#000'; g.fillRect(x - bw / 2 - 3, y - 3, bw + 6, bh + 6); g.fillStyle = col; g.fillRect(x - bw / 2 - 1, y - 1, bw + 2, bh + 2); g.fillStyle = '#120c22ee'; g.fillRect(x - bw / 2, y, bw, bh);
  g.fillStyle = col; g.fillRect(p.x - 3, y + bh + 1, 6, 3); g.fillStyle = '#000'; g.fillRect(p.x - 1, y + bh + 4, 2, 2);
  L.forEach((l, i) => { g.font = "8px 'Press Start 2P',monospace"; g.textAlign = 'center'; g.fillStyle = '#000'; g.fillText(l, x + 1, y + 15 + i * 13); g.fillStyle = '#fff'; g.fillText(l, x, y + 14 + i * 13); }); g.restore();
}

export function drawFill() {
  g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.clearRect(0, 0, cv.width, cv.height);
  const s = DPR * Z, x0 = Math.round(OX * DPR), y0 = Math.round(OY * DPR);
  g.setTransform(s, 0, 0, s, x0, y0);
}

// Helpers para dibujo de efectos
function dot(x, y, c, n) { g.fillStyle = c; const s = (n || 1) * PX; g.fillRect(Math.round(x / PX) * PX, Math.round(y / PX) * PX, s, s); }
function disc(x, y, r, c, dith, hole) { if (r < 1) return; g.fillStyle = c; const R = r / PX, Ri = Math.ceil(R), cx = Math.round(x / PX), cy = Math.round(y / PX); for (let j = -Ri; j <= Ri; j++) for (let i = -Ri; i <= Ri; i++) { const d2 = i * i + j * j; if (d2 > R * R || (hole && d2 < hole * hole * R * R)) continue; if (dith && ((i + j + cx + cy) & 1)) continue; g.fillRect((cx + i) * PX, (cy + j) * PX, PX, PX); } }
const hr = (s, i) => { const v = Math.sin(s * 12.9898 + i * 78.233) * 43758.5453; return v - Math.floor(v); };

// Re-export drawFX from fx.js
export { drawFX } from './fx.js';