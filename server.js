// Servidor del juego: HTTP estático + WebSocket (sin dependencias, solo Node 16+).
// Uso:  node server.js        (puerto 8080, o PORT=3000 node server.js)
// Sirve dist/ si existe (build de Vite) o el código fuente como respaldo.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { MG } from './mapgen.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PORT = parseInt(process.env.PORT, 10) || 8080;
const SEED = parseInt(process.env.SEED, 10) || ((Math.random() * 1e9) | 0);
const MAP_W = 256, MAP_H = 256, TS = 32;
const map = MG.generate(SEED, MAP_W, MAP_H);
const MAX_PLAYERS = 16;

// ---------- HTTP estático ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.webmanifest': 'application/manifest+json'
};
const PRIVATE = new Set(['server.js', 'package.json', 'package-lock.json', 'README.md']);
const DIST = path.join(__dirname, 'dist');
const PUBLIC = path.join(__dirname, 'public');
// Si hay build compilado lo servimos; si no, el código fuente (con public/ como respaldo).
const ROOT = fs.existsSync(path.join(DIST, 'index.html')) ? DIST : __dirname;
function resolveFile(rel) {
  const bases = ROOT === DIST ? [DIST] : [ROOT, PUBLIC];
  for (const base of bases) {
    const file = path.resolve(base, rel);
    if (!file.startsWith(base + path.sep)) continue;
    try { if (fs.statSync(file).isFile()) return file; } catch (e) { /* no existe */ }
  }
  return null;
}
// Rutas explícitas para las páginas principales (con y sin .html)
const ROUTE_MAP = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/pelea': 'pelea.html',
  '/pelea.html': 'pelea.html',
  '/rpg': 'rpg.html',
  '/rpg.html': 'rpg.html',
};

const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/health') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('OK'); }

  // Mapear rutas explícitas
  const mapped = ROUTE_MAP[url];
  if (mapped) url = '/' + mapped;

  if (url === '/') url = '/index.html';
  const rel = path.normalize(url).replace(/^([/\\])+/, '');
  if (PRIVATE.has(rel)) { res.writeHead(404); return res.end('404'); }
  const file = resolveFile(rel);
  if (!file || !MIME[path.extname(file).toLowerCase()]) { res.writeHead(404); return res.end('404'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    const ext = path.extname(file).toLowerCase();
    const isStaticMedia = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico', '.mp3', '.ogg', '.wav', '.woff2', '.woff'].includes(ext) || file.includes(`${path.sep}assets${path.sep}`);
    const cacheControl = isStaticMedia ? 'public, max-age=604800' : 'no-cache';
    res.writeHead(200, { 'Content-Type': MIME[ext], 'Cache-Control': cacheControl });
    res.end(data);
  });
});

// ---------- WebSocket mínimo ----------
const clients = new Map(); // id -> client
let nextId = 1;

server.on('upgrade', (req, socket) => {
  const key = req.headers['sec-websocket-key'];
  if (!key || (req.headers.upgrade || '').toLowerCase() !== 'websocket') { socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  socket.setNoDelay(true);
  const c = { sock: socket, buf: Buffer.alloc(0), frag: [], id: 0, joined: false };
  socket.on('data', d => { c.buf = Buffer.concat([c.buf, d]); try { parseFrames(c); } catch (e) { socket.destroy(); } });
  socket.on('close', () => dropClient(c));
  socket.on('error', () => dropClient(c));
});

function encode(str) {
  const p = Buffer.from(str);
  let h;
  if (p.length < 126) h = Buffer.from([0x81, p.length]);
  else if (p.length < 65536) { h = Buffer.alloc(4); h[0] = 0x81; h[1] = 126; h.writeUInt16BE(p.length, 2); }
  else { h = Buffer.alloc(10); h[0] = 0x81; h[1] = 127; h.writeBigUInt64BE(BigInt(p.length), 2); }
  return Buffer.concat([h, p]);
}
function send(c, obj) { if (c.sock && !c.sock.destroyed) c.sock.write(encode(JSON.stringify(obj))); }
function broadcast(obj, except) {
  const f = encode(JSON.stringify(obj));
  for (const c of clients.values()) if (c !== except && !c.sock.destroyed) c.sock.write(f);
}
function parseFrames(c) {
  let buf = c.buf;
  while (buf.length >= 2) {
    const fin = buf[0] & 0x80, op = buf[0] & 15, masked = buf[1] & 0x80;
    let len = buf[1] & 127, off = 2;
    if (len === 126) { if (buf.length < 4) break; len = buf.readUInt16BE(2); off = 4; }
    else if (len === 127) { if (buf.length < 10) break; len = Number(buf.readBigUInt64BE(2)); off = 10; }
    if (len > 65536) { c.sock.destroy(); return; }
    let mask;
    if (masked) { if (buf.length < off + 4) break; mask = buf.subarray(off, off + 4); off += 4; }
    if (buf.length < off + len) break;
    const payload = Buffer.from(buf.subarray(off, off + len));
    if (masked) for (let i = 0; i < len; i++) payload[i] ^= mask[i & 3];
    buf = buf.subarray(off + len);
    if (op === 8) { c.sock.end(); c.buf = Buffer.alloc(0); return; }
    if (op === 9) { c.sock.write(Buffer.concat([Buffer.from([0x8A, payload.length]), payload])); continue; }
    if (op === 1 || op === 0) {
      c.frag.push(payload);
      if (fin) { const text = Buffer.concat(c.frag).toString('utf8'); c.frag = []; onMessage(c, text); }
    }
  }
  c.buf = buf;
}

// ---------- Estado del juego ----------
const mobs = [];
function walkable(x, y) {
  const tx = Math.floor(x / TS), ty = Math.floor(y / TS);
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return false;
  return !map.blocked[ty * MAP_W + tx];
}
(function spawnMobs() {
  const rnd = MG.mulberry32(SEED ^ 0x9e3779b9);
  let tries = 0;
  while (mobs.length < 70 && tries++ < 20000) {
    const tx = (rnd() * MAP_W) | 0, ty = (rnd() * MAP_H) | 0;
    const t = map.tile[ty * MAP_W + tx];
    if (t !== MG.T.GRASS && t !== MG.T.FOREST && t !== MG.T.SAND) continue;
    if (map.blocked[ty * MAP_W + tx]) continue;
    const x = (tx + 0.5) * TS, y = (ty + 0.5) * TS;
    if (Math.hypot(x - map.spawn.x, y - map.spawn.y) < 260) continue;
    mobs.push({ id: mobs.length, hx: x, hy: y, x: x, y: y, hp: 30, max: 30, f: 1, dead: false, respawn: 0, dx: 0, dy: 0, wt: rnd() * 2, cd: 0, kind: t === MG.T.SAND ? 1 : 0 });
  }
})();

function spawnPoint() {
  for (let i = 0; i < 20; i++) {
    const a = Math.random() * 6.283, r = 20 + Math.random() * 70;
    const x = map.spawn.x + Math.cos(a) * r, y = map.spawn.y + Math.sin(a) * r;
    if (walkable(x, y)) return { x: x, y: y };
  }
  return { x: map.spawn.x, y: map.spawn.y };
}

// ---------- Salas de PELEA 1 vs 1 (pelea.html) ----------
// El anfitrión (slot 0) simula el combate; el servidor solo empareja y reenvía mensajes.
const rooms = new Map(); // código -> { code, a, b, pub }
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
function newCode() {
  for (let t = 0; t < 50; t++) {
    let s = ''; for (let i = 0; i < 4; i++) s += CODE_CH[(Math.random() * CODE_CH.length) | 0];
    if (!rooms.has(s)) return s;
  }
  return null;
}
function fightLeave(c) {
  const r = c.room; if (!r) return;
  c.room = null; rooms.delete(r.code); clearTimeout(r.timer);
  const o = r.a === c ? r.b : r.a;
  if (o) { o.room = null; send(o, { t: 'f_left' }); }
}
// Selección previa: cada jugador elige personaje (el rival lo ve en vivo) y confirma; con los dos listos hay 5 s y empieza sola.
const CD_MS = 5000;
function lobbyInfo(r) {
  const i = c => ({ name: c.fname, cls: c.fcls, ready: !!c.fready });
  return { a: i(r.a), b: i(r.b), cd: r.cdAt ? Math.max(0, r.cdAt - Date.now()) : null };
}
function lobbySend(r) {
  const l = lobbyInfo(r);
  send(r.a, { t: 'f_lobby', slot: 0, a: l.a, b: l.b, cd: l.cd });
  send(r.b, { t: 'f_lobby', slot: 1, a: l.a, b: l.b, cd: l.cd });
}
function lobbyOpen(r) {
  clearTimeout(r.timer); r.cdAt = 0; r.phase = 'select';
  r.a.fready = r.b.fready = false;
  lobbySend(r);
}
function lobbyCheck(r) {
  clearTimeout(r.timer); r.cdAt = 0;
  if (r.a.fready && r.b.fready) {
    r.cdAt = Date.now() + CD_MS;
    r.timer = setTimeout(() => { if (r.a.room === r && r.b && r.b.room === r) { r.phase = 'fight'; r.cdAt = 0; fightStart(r); } }, CD_MS);
  }
  lobbySend(r);
}
function fightStart(r) {
  const i = c => ({ name: c.fname, cls: c.fcls });
  send(r.a, { t: 'f_start', slot: 0, a: i(r.a), b: i(r.b) });
  send(r.b, { t: 'f_start', slot: 1, a: i(r.a), b: i(r.b) });
}
function fightMsg(c, m) {
  if (m.t === 'f_ping') { send(c, { t: 'f_pong' }); return; }
  if (m.t === 'f_pick') { // { cls, ready }: no se puede cambiar de personaje estando listo
    const r = c.room; if (!r || !r.b || r.phase !== 'select') return;
    if (!c.fready && (m.cls === 'sword' || m.cls === 'archer' || m.cls === 'fan' || m.cls === 'chain')) c.fcls = m.cls;
    if (typeof m.ready === 'boolean') c.fready = m.ready;
    lobbyCheck(r); return;
  }
  if (m.t === 'f_again') { // revancha: ambos vuelven a la selección
    const r = c.room; if (!r || !r.b || r.phase !== 'fight') return;
    lobbyOpen(r); return;
  }
  if (m.t === 'f_msg') {
    const r = c.room; if (!r || !r.b) return;
    const o = r.a === c ? r.b : r.a;
    if (m.d && typeof m.d === 'object' && JSON.stringify(m.d).length < 4000) send(o, { t: 'f_msg', d: m.d });
    return;
  }
  if (m.t !== 'f_create' && m.t !== 'f_quick' && m.t !== 'f_join') return;
  fightLeave(c);
  c.fname = String(m.name || 'Jugador').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 12) || 'Jugador';
  c.fcls = (m.cls === 'archer' || m.cls === 'fan' || m.cls === 'chain') ? m.cls : 'sword';
  if (m.t === 'f_join') {
    const r = rooms.get(String(m.code || '').toUpperCase().slice(0, 4));
    if (!r) { send(c, { t: 'f_err', m: 'Sala no encontrada' }); return; }
    if (r.b) { send(c, { t: 'f_err', m: 'La sala ya está llena' }); return; }
    r.b = c; c.room = r; lobbyOpen(r); return;
  }
  if (m.t === 'f_quick') {
    for (const r of rooms.values()) if (r.pub && !r.b && r.a !== c) { r.b = c; c.room = r; lobbyOpen(r); return; }
  }
  const code = newCode();
  if (!code) { send(c, { t: 'f_err', m: 'Servidor lleno, intenta de nuevo' }); return; }
  const r = { code, a: c, b: null, pub: m.t === 'f_quick' };
  rooms.set(code, r); c.room = r;
  send(c, { t: 'f_room', code, pub: r.pub });
}

function dropClient(c) {
  fightLeave(c);
  if (!c.joined) return;
  c.joined = false;
  clients.delete(c.id);
  broadcast({ t: 'leave', id: c.id, name: c.name });
}

function onMessage(c, text) {
  let m;
  try { m = JSON.parse(text); } catch (e) { return; }
  if (!m || typeof m.t !== 'string') return;
  if (m.t.startsWith('f_')) { fightMsg(c, m); return; }
  if (m.t === 'join') {
    if (c.joined) return;
    if (clients.size >= MAX_PLAYERS) { send(c, { t: 'full' }); c.sock.end(); return; }
    c.id = nextId++;
    c.name = String(m.name || 'Jugador').replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 14) || 'Jugador';
    c.cls = m.cls === 'archer' ? 'archer' : 'sword';
    const sp = spawnPoint();
    Object.assign(c, { x: sp.x, y: sp.y, z: 0, f: 1, a: 'idle', n: 0, d: 0, inv: 0, hp: 100, max: 100, dead: false, respawnAt: 0, score: 0, deaths: 0, lastHit: 0, joined: true });
    clients.set(c.id, c);
    send(c, { t: 'welcome', id: c.id, seed: SEED, w: MAP_W, h: MAP_H, x: c.x, y: c.y });
    broadcast({ t: 'join', id: c.id, name: c.name, cls: c.cls }, c);
    return;
  }
  if (!c.joined) return;
  switch (m.t) {
    case 'st':
      if (c.dead) return;
      if (isFinite(m.x) && isFinite(m.y)) {
        c.x = Math.max(0, Math.min(MAP_W * TS, +m.x)); c.y = Math.max(0, Math.min(MAP_H * TS, +m.y));
      }
      c.z = +m.z || 0; c.f = m.f < 0 ? -1 : 1; c.a = String(m.a || 'idle').slice(0, 12);
      c.n = m.n | 0; c.d = +m.d || 0; c.inv = m.i ? 1 : 0;
      break;
    case 'fx':
      if (c.dead) return;
      m.o = c.id;
      broadcast(m, c);
      break;
    case 'hit':
      if (c.dead || !Array.isArray(m.h)) return;
      for (const h of m.h.slice(0, 12)) {
        const k = h[0], id = h[1], dmg = Math.max(1, Math.min(120, +h[2] || 0));
        if (k === 'm') {
          const mob = mobs[id];
          if (!mob || mob.dead) continue;
          mob.hp -= dmg; mob.agro = c.id;
          if (mob.hp <= 0) {
            mob.dead = true; mob.respawn = 12; c.score++;
            broadcast({ t: 'dmg', k: 'm', id: id, dmg: dmg, hp: 0, x: mob.x, y: mob.y, by: c.id });
            broadcast({ t: 'kill', by: c.id, name: c.name, what: 'slime' });
          } else broadcast({ t: 'dmg', k: 'm', id: id, dmg: dmg, hp: mob.hp, x: mob.x, y: mob.y, by: c.id });
        } else if (k === 'p') {
          const v = clients.get(id);
          if (!v || v.dead || v.inv || v === c) continue;
          hurtPlayer(v, dmg, c);
        }
      }
      break;
    case 'chat': {
      const msg = String(m.m || '').slice(0, 120);
      if (msg) broadcast({ t: 'chat', id: c.id, name: c.name, m: msg });
      break;
    }
    case 'ping': send(c, { t: 'pong', c: m.c }); break;
  }
}

function hurtPlayer(v, dmg, by) {
  v.hp -= dmg; v.lastHit = Date.now();
  if (v.hp <= 0) {
    v.hp = 0; v.dead = true; v.respawnAt = Date.now() + 4000; v.deaths++;
    if (by && by.id) by.score += 3;
    broadcast({ t: 'dmg', k: 'p', id: v.id, dmg: dmg, hp: 0, x: v.x, y: v.y, by: by ? by.id : 0 });
    broadcast({ t: 'kill', by: by ? by.id : 0, name: by ? by.name : 'un slime', what: v.name });
  } else broadcast({ t: 'dmg', k: 'p', id: v.id, dmg: dmg, hp: v.hp, x: v.x, y: v.y, by: by ? by.id : 0 });
}

// ---------- Bucle ----------
const TICK = 1000 / 15;
let last = Date.now();
setInterval(() => {
  const now = Date.now(), dt = Math.min(0.2, (now - last) / 1000);
  last = now;
  const alive = [];
  for (const c of clients.values()) {
    if (c.dead && now >= c.respawnAt) {
      const sp = spawnPoint();
      c.dead = false; c.hp = c.max; c.x = sp.x; c.y = sp.y; c.z = 0; c.a = 'idle';
      broadcast({ t: 'resp', id: c.id, x: c.x, y: c.y, hp: c.hp });
    } else if (!c.dead && c.hp < c.max && now - c.lastHit > 5000) c.hp = Math.min(c.max, c.hp + 2 * dt * 3);
    if (!c.dead) alive.push(c);
  }
  for (const m of mobs) {
    if (m.dead) { m.respawn -= dt; if (m.respawn <= 0) { m.dead = false; m.hp = m.max; m.x = m.hx; m.y = m.hy; } continue; }
    let target = null, bd = 150;
    for (const p of alive) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < bd) { bd = d; target = p; } }
    let sp = 0;
    if (target) {
      const dx = target.x - m.x, dy = target.y - m.y, d = Math.hypot(dx, dy) || 1;
      m.dx = dx / d; m.dy = dy / d; sp = 55;
      m.cd -= dt;
      if (d < 20 && m.cd <= 0) { m.cd = 1.2; if (!target.inv) hurtPlayer(target, 5, null); }
    } else {
      m.wt -= dt;
      if (m.wt <= 0) {
        m.wt = 1 + Math.random() * 2.5;
        if (Math.random() < 0.4) { m.dx = 0; m.dy = 0; }
        else { const a = Math.random() * 6.283; m.dx = Math.cos(a); m.dy = Math.sin(a); }
        if (Math.hypot(m.x - m.hx, m.y - m.hy) > 160) { const dx = m.hx - m.x, dy = m.hy - m.y, d = Math.hypot(dx, dy) || 1; m.dx = dx / d; m.dy = dy / d; }
      }
      sp = 22;
    }
    const nx = m.x + m.dx * sp * dt, ny = m.y + m.dy * sp * dt;
    if (walkable(nx, m.y)) m.x = nx;
    if (walkable(m.x, ny)) m.y = ny;
    if (Math.abs(m.dx) > 0.2) m.f = m.dx < 0 ? -1 : 1;
  }
  if (clients.size === 0) return;
  const snap = {
    t: 's',
    p: [...clients.values()].map(c => [c.id, Math.round(c.x * 10) / 10, Math.round(c.y * 10) / 10, Math.round(c.z), c.f, c.a, c.n, Math.round(c.d * 100) / 100, Math.round(c.hp), c.inv, c.score, c.name, c.cls, c.dead ? 1 : 0]),
    m: mobs.filter(m => !m.dead).map(m => [m.id, Math.round(m.x), Math.round(m.y), m.hp, m.f, m.kind])
  };
  broadcast(snap);
}, TICK);

server.listen(PORT, '0.0.0.0', () => {
  console.log('Servidor listo en http://localhost:' + PORT + '  (semilla ' + SEED + ')');
  console.log('Contenido: ' + (ROOT === DIST ? 'dist/ (build compilado)' : 'código fuente (ejecuta "npm run build" para compilar)'));
  const ifs = os.networkInterfaces();
  for (const k of Object.keys(ifs)) for (const i of ifs[k]) if (i.family === 'IPv4' && !i.internal) console.log('Amigos en tu red local:  http://' + i.address + ':' + PORT);
});
