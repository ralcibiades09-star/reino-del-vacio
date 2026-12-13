'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { Duel, CHARS, botInput } = require('./game');

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png',
  '.json': 'application/json', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/') u = '/index.html';
  const f = path.normalize(path.join(PUB, u));
  if (!f.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(d);
  });
});

const wss = new WebSocketServer({ server, maxPayload: 2048 });
const rooms = new Map();   // code -> Room
let queue = null;          // jugador esperando partida rapida

const code = () => { let c; do { c = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random() * 24 | 0]).join(''); } while (rooms.has(c)); return c; };
const send = (ws, o) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); };
const okChar = c => Object.prototype.hasOwnProperty.call(CHARS, c);

class Room {
  constructor(code) { this.code = code; this.seats = [null, null]; this.chars = [null, null]; this.duel = null; this.timer = null; this.cpu = false; this.memo = {}; this.rematch = [false, false]; }
  add(ws, ch) {
    const i = this.seats[0] ? 1 : 0; this.seats[i] = ws; this.chars[i] = ch; ws.room = this; ws.seat = i; return i;
  }
  full() { return this.seats[0] && (this.seats[1] || this.cpu); }
  broadcast(o) { for (const s of this.seats) send(s, o); }
  start() {
    clearInterval(this.timer);
    this.rematch = [false, false];
    this.duel = new Duel(this.chars, ev => this.broadcast({ t: 'ev', ...ev }));
    this.broadcast({ t: 'start', chars: this.chars, code: this.code, cpu: this.cpu });
    let last = Date.now(), acc = 0;
    this.timer = setInterval(() => {
      const now = Date.now(); acc += Math.min(now - last, 100); last = now;
      while (acc >= 1000 / 60) {
        acc -= 1000 / 60;
        if (this.cpu) this.duel.setInput(1, botInput(this.duel, 1, this.memo));
        this.duel.step();
        this.broadcast(this.duel.snapshot());
        if (this.duel.phase === 'over') { this.broadcast({ t: 'over', w: this.duel.winner }); clearInterval(this.timer); this.timer = null; break; }
      }
    }, 8);
  }
  remove(ws) {
    const i = this.seats.indexOf(ws); if (i < 0) return;
    this.seats[i] = null; ws.room = null;
    clearInterval(this.timer); this.timer = null;
    const other = this.seats[1 - i];
    if (other) { send(other, { t: 'left' }); other.room = null; }
    rooms.delete(this.code);
  }
}

function enter(ws, room, ch) {
  const i = room.add(ws, ch);
  send(ws, { t: 'room', code: room.code, seat: i });
  if (room.full()) room.start();
  else send(ws, { t: 'wait', code: room.code });
}

function leave(ws) {
  if (queue === ws) queue = null;
  if (ws.room) ws.room.remove(ws);
}

wss.on('connection', ws => {
  ws.room = null; ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    switch (m.t) {
      case 'in': {
        if (ws.room && ws.room.duel) ws.room.duel.setInput(ws.seat, m.k & 63);
        break;
      }
      case 'ping': send(ws, { t: 'pong', c: m.c }); break;
      case 'create': case 'join': case 'quick': case 'cpu': {
        if (ws.room || queue === ws) leave(ws);
        if (!okChar(m.c)) return send(ws, { t: 'err', msg: 'Personaje inválido' });
        if (m.t === 'create') { const r = new Room(code()); rooms.set(r.code, r); enter(ws, r, m.c); }
        else if (m.t === 'join') {
          const r = rooms.get(String(m.code || '').toUpperCase().trim());
          if (!r) return send(ws, { t: 'err', msg: 'Sala no encontrada' });
          if (r.full()) return send(ws, { t: 'err', msg: 'La sala está llena' });
          enter(ws, r, m.c);
        } else if (m.t === 'cpu') {
          const r = new Room(code()); r.cpu = true; r.chars[1] = Object.keys(CHARS).filter(c => c !== m.c)[Math.random() * 2 | 0];
          rooms.set(r.code, r); const i = r.add(ws, m.c); send(ws, { t: 'room', code: r.code, seat: i }); r.start();
        } else { // quick
          if (queue && queue.readyState === 1 && queue.room) { const r = queue.room; queue = null; enter(ws, r, m.c); }
          else { const r = new Room(code()); rooms.set(r.code, r); queue = ws; enter(ws, r, m.c); }
        }
        break;
      }
      case 'rematch': {
        const r = ws.room; if (!r || !r.duel || r.duel.phase !== 'over') break;
        r.rematch[ws.seat] = true;
        if (r.cpu) r.rematch[1] = true;
        r.broadcast({ t: 'rematch', r: r.rematch });
        if (r.rematch[0] && r.rematch[1]) r.start();
        break;
      }
      case 'leave': leave(ws); break;
    }
  });
  ws.on('close', () => leave(ws));
  ws.on('error', () => {});
});

setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 15000);

server.listen(PORT, '0.0.0.0', () => console.log(`Duelo de Sombras en http://localhost:${PORT}`));
