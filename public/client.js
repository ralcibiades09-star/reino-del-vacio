'use strict';
// ---------- datos de personajes (solo presentacion; la logica vive en el servidor) ----------
const CH = {
  vacio:    { name: 'Espadachín del Vacío', col: '#b78cff', glow: '#7a4dff', desc: 'Katana oscura. Especial: Onda de Ki.' },
  kunoichi: { name: 'Kunoichi Carmesí',     col: '#ff4f8b', glow: '#ff2e7a', desc: 'Veloz. Especial: Corte Carmesí (embestida).' },
  arquera:  { name: 'Arquera Mágica',       col: '#d9ccff', glow: '#9a7bff', desc: 'A distancia. Especial: Flecha Mágica.' },
};
const W = 1280, H = 720, GY = 640; // suelo (y de pantalla)
const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

// ---------- carga de assets ----------
const img = {}; let manifest = null;
function loadImg(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; }); }
async function loadAssets() {
  manifest = await (await fetch('assets/manifest.json')).json();
  const jobs = [];
  for (const [c, m] of Object.entries(manifest)) for (const a of Object.keys(m.anims)) jobs.push(loadImg(`assets/${c}_${a}.png`).then(i => img[`${c}_${a}`] = i));
  jobs.push(loadImg('assets/arrow_move.png').then(i => img.arrow = i));
  await Promise.all(jobs);
}

// ---------- menu ----------
let sel = store.get('char'); if (!CH[sel]) sel = 'vacio';
const cards = $('cards');
for (const [k, c] of Object.entries(CH)) {
  const b = document.createElement('button'); b.className = 'card'; b.setAttribute('role', 'radio'); b.dataset.k = k; b.style.setProperty('--c', c.col);
  b.innerHTML = `<div class="pic" style="background-image:url(assets/portrait_${k}.png)"></div><div class="nm">${c.name}</div><div class="ds">${c.desc}</div>`;
  b.onclick = () => { sel = k; store.set('char', k); paint(); };
  cards.appendChild(b);
}
function paint() { for (const b of cards.children) b.setAttribute('aria-checked', b.dataset.k === sel); }
paint();
const show = id => { for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id); };
const say = t => { $('msg').textContent = t || ''; };

// ---------- red ----------
let ws = null, seat = 0, roomCode = '', pending = null;
function connect(cb) {
  if (ws && ws.readyState === 1) return cb();
  say('Conectando…');
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  ws.onopen = () => { say(''); cb(); startPing(); };
  ws.onmessage = e => onMsg(JSON.parse(e.data));
  ws.onclose = () => { if (mode !== 'menu') { toMenu(); say('Conexión perdida con el servidor'); } else say('Sin conexión con el servidor'); };
}
const tx = o => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
let pingMs = 0, pingT = null;
function startPing() { clearInterval(pingT); pingT = setInterval(() => tx({ t: 'ping', c: performance.now() }), 2000); }

let mode = 'menu', chars = ['vacio', 'kunoichi'], cpu = false;
let buf = [], snapNow = null, fx = [], shake = 0, banner = null, lastEv = 0;

function onMsg(m) {
  switch (m.t) {
    case 'pong': pingMs = Math.round(performance.now() - m.c); $('ping').textContent = pingMs + ' ms'; break;
    case 'err': say(m.msg); show('menu'); mode = 'menu'; break;
    case 'room': seat = m.seat; roomCode = m.code; break;
    case 'wait': mode = 'wait'; $('roomcode').textContent = m.code; show('wait'); break;
    case 'start': startGame(m); break;
    case 'snap': case 's': buf.push({ at: performance.now(), s: m }); if (buf.length > 40) buf.shift(); snapNow = m; break;
    case 'ev': onEvent(m); break;
    case 'over': showResult(m.w); break;
    case 'rematch': $('bRematch').textContent = m.r[seat] ? 'Esperando rival…' : 'Revancha'; break;
    case 'left': toMenu(); say('Tu rival abandonó la partida'); break;
  }
}

function startGame(m) {
  chars = m.chars; cpu = m.cpu; mode = 'game'; sent = -1; buf = []; snapNow = null; fx = []; banner = null;
  $('result').classList.add('hidden'); $('bRematch').textContent = 'Revancha';
  $('bRematch').disabled = false; show('game');
  $('touch').classList.toggle('hidden', !('ontouchstart' in window));
  if (!raf) raf = requestAnimationFrame(loop);
  audioInit();
}
function toMenu() { tx({ t: 'leave' }); mode = 'menu'; show('menu'); say(''); }
function showResult(w) {
  const me = w === seat, draw = w < 0;
  $('resTitle').textContent = draw ? 'Empate' : me ? '¡Victoria!' : 'Derrota';
  $('resSub').textContent = draw ? 'Nadie se impuso' : `${CH[chars[w]].name} gana el duelo`;
  setTimeout(() => $('result').classList.remove('hidden'), 1200);
}

$('bQuick').onclick = () => connect(() => tx({ t: 'quick', c: sel }));
$('bCreate').onclick = () => connect(() => tx({ t: 'create', c: sel }));
$('bJoin').onclick = () => { const c = $('code').value.trim(); if (c.length < 4) return say('Escribe el código de 4 letras'); connect(() => tx({ t: 'join', c: sel, code: c })); };
$('code').onkeydown = e => { if (e.key === 'Enter') $('bJoin').click(); };
$('bCpu').onclick = () => connect(() => tx({ t: 'cpu', c: sel }));
$('bCancel').onclick = toMenu; $('bMenu').onclick = toMenu;
$('bRematch').onclick = () => { tx({ t: 'rematch' }); };
$('bCopy').onclick = () => { const u = `${location.origin}/?sala=${roomCode}`; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => { $('bCopy').textContent = '¡Copiado!'; }, () => prompt('Copia el enlace:', u)); setTimeout(() => $('bCopy').textContent = 'Copiar enlace', 1500); };
loadAssets().then(() => {
  const q = new URLSearchParams(location.search).get('sala');
  if (q) { $('code').value = q.slice(0, 4).toUpperCase(); history.replaceState(null, '', '/'); say('Elige personaje y pulsa Unirse'); }
});

// ---------- entrada ----------
const KEYS = { KeyA: 1, ArrowLeft: 1, KeyD: 2, ArrowRight: 2, KeyW: 4, ArrowUp: 4, Space: 4, KeyJ: 8, KeyK: 16, KeyL: 32, KeyS: 32, ArrowDown: 32 };
const down = new Set(); let mask = 0, sent = -1, touchMask = 0;
function recalc() {
  let m = touchMask; for (const c of down) m |= KEYS[c];
  if ((m & 3) === 3) m &= ~3;
  mask = m; if (mask !== sent && mode === 'game') { sent = mask; tx({ t: 'in', k: mask }); }
}
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || !KEYS[e.code]) return; e.preventDefault(); down.add(e.code); recalc(); });
addEventListener('keyup', e => { down.delete(e.code); recalc(); });
addEventListener('blur', () => { down.clear(); touchMask = 0; recalc(); });
for (const b of document.querySelectorAll('#touch button')) {
  const k = +b.dataset.k;
  const on = e => { e.preventDefault(); touchMask |= k; b.classList.add('on'); recalc(); };
  const off = e => { e.preventDefault(); touchMask &= ~k; b.classList.remove('on'); recalc(); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
}

// ---------- audio ----------
let AC = null;
function audioInit() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch {} } if (AC && AC.state === 'suspended') AC.resume(); }
function beep(f, d, type = 'square', v = 0.05, slide = 0) {
  if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d);
}
const sfx = { swing: () => beep(420, .12, 'sawtooth', .04, -250), hit: () => { beep(160, .12, 'square', .08, -90); beep(900, .05, 'triangle', .04); },
  block: () => beep(700, .08, 'triangle', .06, -200), ko: () => beep(200, .6, 'sawtooth', .08, -150), go: () => beep(520, .3, 'square', .06, 300) };

// ---------- eventos ----------
function onEvent(e) {
  switch (e.k) {
    case 'swing': {
      const p = cur() && cur().p[e.i]; sfx.swing();
      if (p) { const c = CH[chars[e.i]]; fx.push({ type: 'arc', x: p.x, y: p.y, fc: p.fc, col: c.col, glow: c.glow, t: 0, life: e.w === 'spc' ? .35 : .22, big: e.w === 'spc', ch: chars[e.i] }); }
      break; }
    case 'hit':
      fx.push({ type: 'burst', x: e.x, y: e.y, t: 0, life: .35, blk: e.blk });
      fx.push({ type: 'num', x: e.x, y: e.y + 40, d: e.d, t: 0, life: .8 });
      shake = e.blk ? 3 : Math.min(14, 4 + e.d * .5); e.blk ? sfx.block() : sfx.hit(); break;
    case 'fight': banner = { txt: '¡LUCHA!', t: 0, life: 1 }; sfx.go(); break;
    case 'round': banner = { txt: 'RONDA ' + e.n, t: 0, life: 1.4 }; break;
    case 'roundEnd': banner = { txt: e.w < 0 ? 'EMPATE' : (e.ko ? 'K.O.' : '¡TIEMPO!'), t: 0, life: 2.4, big: true }; sfx.ko(); shake = 12; break;
  }
}

// ---------- fondo procedural ----------
const bg = document.createElement('canvas'); bg.width = W; bg.height = H;
(function () {
  const g = bg.getContext('2d');
  let s = g.createLinearGradient(0, 0, 0, GY); s.addColorStop(0, '#07040f'); s.addColorStop(.55, '#1c0b33'); s.addColorStop(1, '#5a1448');
  g.fillStyle = s; g.fillRect(0, 0, W, H);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,240,255,${.2 + rnd() * .6})`; const sz = rnd() < .15 ? 3 : 2; g.fillRect(rnd() * W | 0, rnd() * 380 | 0, sz, sz); }
  const m = g.createRadialGradient(930, 170, 10, 930, 170, 150); m.addColorStop(0, 'rgba(255,230,245,.9)'); m.addColorStop(.35, 'rgba(255,170,220,.25)'); m.addColorStop(1, 'rgba(255,100,200,0)');
  g.fillStyle = m; g.fillRect(700, 0, 460, 360);
  g.fillStyle = '#ffeaf6'; g.beginPath(); g.arc(930, 170, 58, 0, 7); g.fill();
  g.fillStyle = '#e8c4dc'; for (const [x, y, r] of [[910, 150, 12], [950, 190, 9], [925, 195, 6], [955, 150, 7]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const ridge = (base, amp, col, step, ph) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + step; x += step) g.lineTo(x, base - amp * (Math.sin(x * .004 + ph) * .5 + .5) - amp * .5 * rnd()); g.lineTo(W, H); g.fill(); };
  ridge(470, 130, '#2a0f40', 40, 0); ridge(540, 110, '#1b0a2e', 32, 2); ridge(610, 70, '#10061c', 24, 4);
  // torii
  g.fillStyle = '#12061d'; g.fillRect(150, 400, 16, 250); g.fillRect(330, 400, 16, 250); g.fillRect(120, 390, 250, 16); g.fillRect(138, 428, 214, 10);
  g.beginPath(); g.moveTo(104, 392); g.lineTo(386, 392); g.lineTo(364, 372); g.lineTo(126, 372); g.fill();
  // suelo
  const f = g.createLinearGradient(0, GY, 0, H); f.addColorStop(0, '#2b1442'); f.addColorStop(1, '#0a0412'); g.fillStyle = f; g.fillRect(0, GY, W, H - GY);
  g.fillStyle = '#ff4f8b'; g.globalAlpha = .55; g.fillRect(0, GY, W, 3); g.globalAlpha = 1;
  g.strokeStyle = 'rgba(183,140,255,.12)'; g.lineWidth = 2;
  for (let i = 0; i < 14; i++) { g.beginPath(); g.moveTo(W / 2 + (i - 6.5) * 20, GY); g.lineTo(W / 2 + (i - 6.5) * 150, H); g.stroke(); }
})();
const petals = Array.from({ length: 28 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, v: 20 + Math.random() * 30, s: 2 + Math.random() * 3, ph: Math.random() * 6 }));

// ---------- render ----------
const cv = $('cv'), ctx = cv.getContext('2d');
let raf = 0, lastT = performance.now();
const anim = [{ st: '', t: 0 }, { st: '', t: 0 }];
const lerp = (a, b, t) => a + (b - a) * t;

function cur() {
  if (!buf.length) return null;
  const rt = performance.now() - 55; // retardo de interpolacion
  let a = buf[0], b = buf[buf.length - 1];
  if (rt >= b.at) return { ...b.s, p: b.s.p, pr: b.s.pr };
  for (let i = buf.length - 1; i > 0; i--) if (buf[i - 1].at <= rt) { a = buf[i - 1]; b = buf[i]; break; }
  const k = clamp01((rt - a.at) / Math.max(1, b.at - a.at));
  const s = { ...b.s };
  s.p = b.s.p.map((q, i) => { const o = a.s.p[i]; return { ...q, x: lerp(o.x, q.x, k), y: lerp(o.y, q.y, k) }; });
  s.pr = b.s.pr.map(q => { const o = a.s.pr.find(z => z.id === q.id); return o ? { ...q, x: lerp(o.x, q.x, k), y: lerp(o.y, q.y, k) } : q; });
  return s;
}
const clamp01 = v => Math.max(0, Math.min(1, v));

function loop(now) {
  raf = requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  if (mode !== 'game') return;
  const s = cur(); ctx.imageSmoothingEnabled = false;
  ctx.save();
  if (shake > .3) { ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake); shake *= .85; } else shake = 0;
  ctx.drawImage(bg, 0, 0);
  for (const p of petals) { p.y += p.v * dt; p.x += Math.sin(now / 900 + p.ph) * 20 * dt - 10 * dt; if (p.y > H) { p.y = -5; p.x = Math.random() * W; } if (p.x < -5) p.x = W;
    ctx.fillStyle = 'rgba(255,120,175,.7)'; ctx.fillRect(p.x, p.y, p.s * 1.6, p.s); }
  if (s) {
    // sombra + personajes (el que esta mas arriba se dibuja detras)
    for (let i = 0; i < 2; i++) shadow(s.p[i]);
    for (const i of [0, 1].sort((a, b) => s.p[b].y - s.p[a].y)) drawChar(i, s.p[i], dt, s.ph);
    for (const pr of s.pr) drawProj(pr, now);
    drawFx(dt);
    hud(s, now);
    banners(s, dt);
  }
  ctx.restore();
}

function shadow(p) { const k = 1 - Math.min(.6, p.y / 400); ctx.fillStyle = `rgba(0,0,0,${.4 * k})`; ctx.beginPath(); ctx.ellipse(p.x, GY + 6, 48 * k, 9 * k, 0, 0, 7); ctx.fill(); }

// elige hoja y fotograma segun personaje/estado
function pick(ch, p, an, dt) {
  const m = manifest[ch], A = m.anims; let key, f, rot = 0;
  const prog = p.dur > 0 ? clamp01(p.tt / p.dur) : 0;
  const loopF = (n, fps) => Math.floor(an.t * fps) % n;
  switch (p.st) {
    case 'run': key = 'run'; f = loopF(A.run, ch === 'kunoichi' ? 22 : 14); break;
    case 'jump': if (A.jump) { key = 'jump'; f = Math.min(A.jump - 1, Math.floor(an.t * 8)); } else { key = 'run'; f = 3; } break;
    case 'fall': if (A.fall) { key = 'fall'; f = Math.min(A.fall - 1, Math.floor(an.t * 8)); } else { key = 'run'; f = 9; } break;
    case 'atk': key = 'atk'; f = Math.min(A.atk - 1, Math.floor(prog * A.atk)); break;
    case 'spc': if (A.spc) { key = 'spc'; f = Math.min(A.spc - 1, Math.floor(prog * A.spc)); } else { key = 'atk'; f = Math.min(A.atk - 1, Math.floor(prog * A.atk)); } break;
    case 'hit': key = 'hit'; f = Math.min(A.hit - 1, Math.floor(an.t * 10)); break;
    case 'dead': if (A.dead) { key = 'dead'; f = Math.min(A.dead - 1, Math.floor(an.t * 9)); } else { key = 'hit'; f = A.hit - 1; rot = clamp01(an.t * 3) * 80; } break;
    case 'block': key = 'idle'; f = 0; break;
    default: key = 'idle'; f = loopF(A.idle, 9);
  }
  return { key, f, rot };
}

function drawChar(i, p, dt, phase) {
  const ch = chars[i], m = manifest[ch], an = anim[i];
  if (an.st !== p.st) { an.st = p.st; an.t = 0; } else an.t += dt;
  const { key, f, rot } = pick(ch, p, an, dt), im = img[`${ch}_${key}`]; if (!im) return;
  const sc = m.scale, sx = p.x, sy = GY - p.y;
  ctx.save(); ctx.translate(sx, sy);
  if (rot) ctx.rotate(-p.fc * rot * Math.PI / 180);
  ctx.scale(p.fc, 1);
  // postimagen de la embestida de la kunoichi
  if (ch === 'kunoichi' && p.st === 'spc' && p.tt > .12 && p.tt < .4) { ctx.globalAlpha = .3; for (let k = 1; k <= 3; k++) ctx.drawImage(im, f * m.fw, 0, m.fw, m.fh, -m.ax * sc - k * 38, -m.ay * sc, m.fw * sc, m.fh * sc); ctx.globalAlpha = 1; }
  // destello al ser golpeado
  const glow = `drop-shadow(0 0 1.5px ${CH[ch].col}) drop-shadow(0 0 9px ${CH[ch].glow}aa)`;
  ctx.filter = (p.st === 'hit' && an.t < .12) ? 'brightness(2.2) ' + glow : glow;
  ctx.drawImage(im, f * m.fw, 0, m.fw, m.fh, -m.ax * sc, -m.ay * sc, m.fw * sc, m.fh * sc);
  ctx.filter = 'none';
  // resplandor del especial de la arquera / ki
  if (p.st === 'spc') { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(40, -80, 4, 40, -80, 70); g.addColorStop(0, CH[ch].glow + 'cc'); g.addColorStop(1, CH[ch].glow + '00'); ctx.fillStyle = g; ctx.fillRect(-40, -170, 160, 160); ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore();
  if (p.st === 'block') { ctx.save(); ctx.strokeStyle = CH[ch].col; ctx.globalAlpha = .65; ctx.lineWidth = 4; ctx.shadowColor = CH[ch].glow; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.ellipse(sx + p.fc * 22, sy - 78, 38, 84, 0, p.fc > 0 ? -1.2 : Math.PI - 1.2 - 0.0, p.fc > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke(); ctx.restore(); }
  // marcador "TU" y etiqueta
  if (p.st !== 'dead') { ctx.fillStyle = i === seat ? '#fff' : '#ffffff88'; ctx.font = 'bold 14px ui-monospace,monospace'; ctx.textAlign = 'center';
    ctx.fillText(i === seat ? '▼ TÚ' : (cpu ? 'CPU' : 'RIVAL'), sx, sy - 168); }
}

function drawProj(pr, now) {
  const y = GY - pr.y; ctx.save(); ctx.translate(pr.x, y); ctx.scale(pr.fc, 1); ctx.globalCompositeOperation = 'lighter';
  if (pr.k === 'arrow') {
    ctx.globalCompositeOperation = 'source-over'; if (img.arrow) ctx.drawImage(img.arrow, -48, -10, 96, 20);
    const g = ctx.createLinearGradient(-90, 0, 0, 0); g.addColorStop(0, '#b78cff00'); g.addColorStop(1, '#b78cffaa'); ctx.fillStyle = g; ctx.fillRect(-90, -3, 90, 6);
  } else if (pr.k === 'magic') {
    const g = ctx.createLinearGradient(-260, 0, 40, 0); g.addColorStop(0, '#7a4dff00'); g.addColorStop(.7, '#9a7bffcc'); g.addColorStop(1, '#ffffff'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-260, 0); ctx.lineTo(-30, -16); ctx.lineTo(48, 0); ctx.lineTo(-30, 16); ctx.fill();
    const h = ctx.createRadialGradient(10, 0, 2, 10, 0, 50); h.addColorStop(0, '#fff'); h.addColorStop(1, '#9a7bff00'); ctx.fillStyle = h; ctx.fillRect(-40, -50, 100, 100);
    for (let k = 0; k < 5; k++) { ctx.fillStyle = '#fff'; ctx.fillRect(-20 - k * 40 + Math.sin(now / 60 + k) * 4, Math.sin(now / 90 + k * 2) * 16, 3, 3); }
  } else { // ki del espadachin: media luna violeta
    const h = ctx.createRadialGradient(0, 0, 4, 0, 0, 60); h.addColorStop(0, '#f0e6ffcc'); h.addColorStop(1, '#7a4dff00'); ctx.fillStyle = h; ctx.fillRect(-60, -60, 120, 120);
    ctx.strokeStyle = '#efe6ff'; ctx.lineWidth = 9; ctx.shadowColor = '#7a4dff'; ctx.shadowBlur = 20; ctx.beginPath(); ctx.arc(-26, 0, 50, -1.05, 1.05); ctx.stroke();
    ctx.strokeStyle = '#9a7bff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-46, 0, 56, -.9, .9); ctx.stroke();
  }
  ctx.restore();
}

function drawFx(dt) {
  for (const e of fx) e.t += dt;
  fx = fx.filter(e => e.t < e.life);
  for (const e of fx) {
    const k = e.t / e.life, x = e.x, y = GY - e.y;
    ctx.save();
    if (e.type === 'arc') {
      ctx.translate(x + e.fc * 40, y - 80); ctx.scale(e.fc, 1); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k) * .9;
      if (e.ch === 'arquera') { ctx.restore(); continue; }
      ctx.strokeStyle = e.col; ctx.shadowColor = e.glow; ctx.shadowBlur = 18; ctx.lineCap = 'round';
      const r = (e.big ? 120 : 84) * (.6 + k * .5); ctx.lineWidth = (e.big ? 16 : 10) * (1 - k * .6);
      ctx.beginPath(); ctx.arc(-r * .5, 0, r, -1.1 + k * .5, 1.1 + k * .5); ctx.stroke();
    } else if (e.type === 'burst') {
      ctx.translate(x, y); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = e.blk ? '#8cc8ff' : '#fff'; ctx.lineWidth = 3;
      for (let a = 0; a < 10; a++) { const an = a / 10 * 6.283 + .3, r1 = 8 + k * 30, r2 = r1 + 14 * (1 - k); ctx.beginPath(); ctx.moveTo(Math.cos(an) * r1, Math.sin(an) * r1); ctx.lineTo(Math.cos(an) * r2, Math.sin(an) * r2); ctx.stroke(); }
    } else if (e.type === 'num') {
      ctx.globalAlpha = 1 - k * k; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.font = 'bold 26px ui-monospace,monospace'; ctx.textAlign = 'center';
      ctx.strokeText(e.d, x, y - k * 50); ctx.fillText(e.d, x, y - k * 50);
    }
    ctx.restore();
  }
}

function hud(s, now) {
  const bw = 480, bh = 26, y = 34;
  for (let i = 0; i < 2; i++) {
    const p = s.p[i], c = CH[chars[i]], max = maxHp(chars[i]), r = clamp01(p.hp / max);
    const x = i === 0 ? 40 : W - 40 - bw, dir = i === 0 ? 1 : -1;
    ctx.fillStyle = '#000b'; ctx.fillRect(x - 4, y - 4, bw + 8, bh + 8);
    ctx.fillStyle = '#2a1230'; ctx.fillRect(x, y, bw, bh);
    // barra de dano retardado
    const w = bw * r; ctx.fillStyle = c.col; const gx = i === 0 ? x : x + bw - w; ctx.fillRect(gx, y, w, bh);
    ctx.fillStyle = '#ffffff30'; ctx.fillRect(gx, y, w, bh / 3);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px ui-monospace,monospace'; ctx.textAlign = i === 0 ? 'left' : 'right';
    ctx.fillText((i === seat ? '★ ' : '') + c.name.toUpperCase(), i === 0 ? x : x + bw, y + bh + 20);
    // victorias
    for (let k = 0; k < 2; k++) { ctx.fillStyle = k < p.w ? c.col : '#3a2a52'; const px = i === 0 ? x + k * 22 : x + bw - 14 - k * 22; ctx.beginPath(); ctx.arc(px + 7, y - 14, 6, 0, 7); ctx.fill(); }
    // enfriamientos (ataque y especial)
    const def = COOL[chars[i]]; const cw = 110;
    const cx = i === 0 ? x : x + bw - cw; const rdy = 1 - clamp01(p.c2 / def);
    ctx.fillStyle = '#000a'; ctx.fillRect(cx, y + bh + 32, cw, 6); ctx.fillStyle = rdy >= 1 ? '#fff' : c.glow; ctx.fillRect(cx, y + bh + 32, cw * rdy, 6);
    ctx.fillStyle = rdy >= 1 ? '#fff' : '#ffffff77'; ctx.font = '10px ui-monospace,monospace'; ctx.textAlign = i === 0 ? 'left' : 'right';
    ctx.fillText(rdy >= 1 ? 'ESPECIAL LISTO [K]' : 'ESPECIAL', i === 0 ? cx + cw + 8 : cx - 8, y + bh + 39);
  }
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = 'bold 44px ui-monospace,monospace';
  ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.strokeText(s.tm, W / 2, 62); ctx.fillText(s.tm, W / 2, 62);
}
const COOL = { vacio: 3.8, kunoichi: 4.2, arquera: 5 };
const MAXHP = { vacio: 110, kunoichi: 95, arquera: 90 }; const maxHp = c => MAXHP[c];

function banners(s, dt) {
  let txt = '', sub = '', sc = 1;
  if (s.ph === 'cd') { const n = Math.ceil(s.pt); txt = s.pt > 2.2 || n > 2 ? 'RONDA ' + s.rd : String(Math.max(1, n)); sub = ''; if (s.pt < 2.2) txt = String(Math.max(1, Math.ceil(s.pt))); }
  else if (banner) { banner.t += dt; if (banner.t > banner.life) banner = null; else { txt = banner.txt; sc = banner.big ? 1.4 : 1; } }
  if (!txt) return;
  ctx.save(); ctx.textAlign = 'center'; ctx.font = `bold ${90 * sc | 0}px ui-monospace,monospace`; ctx.lineWidth = 8; ctx.strokeStyle = '#000'; ctx.fillStyle = '#ff4f8b';
  ctx.shadowColor = '#ff4f8b'; ctx.shadowBlur = 30; ctx.strokeText(txt, W / 2, 330); ctx.fillText(txt, W / 2, 330); ctx.restore();
}
