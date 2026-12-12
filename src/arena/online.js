/** Sistema online: WebSocket, lobby, snapshots (el anfitrión simula, el invitado interpola) */
import { W, H, FLOOR_Y, clamp, rnd, $ } from './constants.js';
import { CL, AT, LBK } from './data.js';
import { STAGES } from './stageData.js';
import { stageIdx, setStage } from './stage.js';
import { ghostTick, projFx, fxUpd, fxe, noise, beep, spark, addFX, SP } from './fx.js';
import {
  pl, PR, w, rn, EV, shake, flash, hs, scene, fl, lastIn, lastInT, CN, KM, HK, EK,
  clrE, startRound, mk, showMenu, stat, sel, setSel, setRn, setScene, setW,
  setShake, setFlash, setHs, setPl, net, setNet, setLastIn
} from './state.js';

// ---- Envío al servidor ----
export function osend(d) { if (net && net.ws.readyState === 1) net.ws.send(JSON.stringify({ t: 'f_msg', d })); }

const SRV = new URLSearchParams(location.search).get('server');
function wsUrl() { const sc = location.protocol === 'https:' ? 'wss://' : 'ws://'; return SRV ? (/^wss?:/.test(SRV) ? SRV : sc + SRV) : sc + location.host; }

export function netLeave(msg) {
  if (net) { clearInterval(net.hb); try { net.ws.close(); } catch (e) {} setNet(null); }
  EV.length = 0;
  if (scene === 'fight' || scene === 'lobby') showMenu();
  stat(msg);
}

export function goOnline(first) {
  netLeave(''); stat('Conectando…'); let ws;
  try { ws = new WebSocket(wsUrl()); } catch (e) { stat('No se pudo conectar'); return; }
  const n = { ws, host: false, guest: false, go: false, info: null, rin: null, rc: { up: 0, p: 0, k: 0, x: 0, dd: 0, s1: 0, s2: 0, th: 0 } };
  setNet(n);
  first.name = $('nick').value.trim() || 'Jugador'; first.cls = sel[0];
  ws.onopen = () => { ws.send(JSON.stringify(first)); n.hb = setInterval(() => { try { ws.send('{"t":"f_ping"}'); } catch (e) {} }, 20000); };
  ws.onmessage = e => { try { onNet(n, JSON.parse(e.data)); } catch (x) {} };
  ws.onclose = () => { if (net === n) netLeave('Conexión cerrada'); };
  stat('Conectando…');
}

export function onNet(n, m) {
  switch (m.t) {
    case 'f_room': {
      const l = location.origin + location.pathname + '?sala=' + m.code + (SRV ? '&server=' + SRV : '');
      stat(m.pub ? 'Buscando rival… (sala ' + m.code + ')' : 'SALA ' + m.code + ' — esperando rival. Enlace: ' + l); break;
    }
    case 'f_err': netLeave(m.m); break;
    case 'f_left': netLeave('El rival se desconectó'); break;
    case 'f_lobby': lbUpdate(n, m); break;
    case 'f_start': n.info = m; n.host = m.slot === 0; n.guest = !n.host; setSel([m.a.cls, m.b.cls]); mkOnline(); break;
    case 'f_msg': onMsg(n, m.d);
  }
}

// ---- Lobby online ----
const lbMe = $('lb-me'), lbOp = $('lb-op'), lbCards = $('lb-cards');
LBK.forEach(k => {
  const d = document.createElement('div'); d.className = 'card';
  d.innerHTML = '<canvas width="96" height="120"></canvas><p>' + CL[k].n + '</p><p class="sm">' + CL[k].w + '</p>';
  d.onclick = () => lbPick(k); lbCards.appendChild(d); d._k = k;
});

function lbSend(d) { if (net && net.ws.readyState === 1) net.ws.send(JSON.stringify(Object.assign({ t: 'f_pick' }, d))); }

export function lbPick(k) {
  const L = net && net.lob; if (!L || L.me.ready) return;
  if (typeof k === 'number') k = LBK[(LBK.indexOf(L.me.cls) + k + LBK.length) % LBK.length];
  L.me.cls = k; lbSend({ cls: k }); lbRender(); beep(400, 700, .05, 'square', .04);
}

export function lbReady() {
  const L = net && net.lob; if (!L) return;
  lbSend({ cls: L.me.cls, ready: !L.me.ready });
  beep(L.me.ready ? 300 : 600, L.me.ready ? 200 : 900, .1, 'square', .05);
}

export function lbUpdate(n, m) {
  const wasLob = scene === 'lobby';
  if (scene === 'fight') { n.go = false; EV.length = 0; }
  const me = m.slot === 0 ? m.a : m.b, op = m.slot === 0 ? m.b : m.a;
  if (!n.lob) n.lob = {}; Object.assign(n.lob, { slot: m.slot, me, op, end: m.cd == null ? 0 : performance.now() + m.cd });
  if (!wasLob) { setScene('lobby'); $('menu').classList.add('hidden'); $('lobby').classList.remove('hidden'); stat(''); n.lob.lastN = 0; beep(300, 600, .1, 'square', .05); }
  lbRender();
}

export function lbRender() {
  const L = net && net.lob; if (!L) return;
  [[lbMe, L.me, 'TÚ'], [lbOp, L.op, 'RIVAL']].forEach(([el, q, t]) => {
    el.classList.toggle('rdy', !!q.ready);
    el.querySelector('.nm').textContent = t + ' · ' + q.name;
    const c = el.querySelector('.cn'); c.textContent = CL[q.cls].n; c.style.color = CL[q.cls].col;
    el.querySelector('.st').textContent = q.ready ? '¡LISTO!' : 'ELIGIENDO…';
  });
  [...lbCards.children].forEach(d => { d.classList.toggle('sel', d._k === L.me.cls); d.style.opacity = L.me.ready ? .5 : 1; });
  const b = $('lb-ready'); b.textContent = L.me.ready ? 'CANCELAR' : '¡LISTO!';
  if (!L.end && !(L.me.ready && L.op.ready)) { $('lb-cd').innerHTML = L.me.ready ? 'Esperando que el rival esté listo…' : 'Elige personaje y pulsa ¡LISTO!'; }
}

export function lbTick(now) {
  const L = net && net.lob; if (!L) return;
  if (L.end) {
    const sec = Math.max(1, Math.ceil((L.end - now) / 1000));
    if (L.lastN !== sec) { L.lastN = sec; $('lb-cd').innerHTML = 'LA PELEA COMIENZA EN<b class="pop">' + sec + '</b>'; beep(sec === 1 ? 900 : 500, sec === 1 ? 1400 : 500, .14, 'square', .06); }
  } else L.lastN = 0;
  [[lbMe.firstChild, L.me.cls, 1], [lbOp.firstChild, L.op.cls, -1]].forEach(([cn, cls, fx]) => {
    const A = AT[cls]; if (!A) return;
    const x = cn.getContext('2d'), fa = A.meta.idle, f = fa[Math.floor(now / 160) % fa.length], s = 3;
    x.imageSmoothingEnabled = false; x.clearRect(0, 0, 140, 160);
    x.save(); x.translate(70, 152); x.scale(fx, 1); x.drawImage(A.img, f.x, f.y, f.w, f.h, -f.ax * s, -f.ay * s, f.w * s, f.h * s); x.restore();
  });
  if (!lbCards._d) {
    lbCards._d = 1;
    [...lbCards.children].forEach(d => {
      const A = AT[d._k], f = A.meta.idle[0], pc = CL[d._k].pc, sc = Math.max(1, Math.floor(Math.min(90 / pc[2], 116 / pc[3]))), x = d.firstChild.getContext('2d');
      x.imageSmoothingEnabled = false;
      x.drawImage(A.img, f.x + pc[0], f.y + pc[1], pc[2], pc[3], (96 - pc[2] * sc) / 2, 118 - pc[3] * sc, pc[2] * sc, pc[3] * sc);
    });
  }
}

$('lb-ready').onclick = lbReady; $('lb-exit').onclick = () => netLeave('');

export function netAgain() { if (net && net.ws.readyState === 1) net.ws.send('{"t":"f_again"}'); }

export function mkOnline() {
  const n = net, i = n.info;
  setPl([mk(i.a.cls, 0), mk(i.b.cls, 1)]);
  pl[0].name = i.a.name; pl[1].name = i.b.name;
  setRn(1); n.go = true; EV.length = 0;
  if (n.host) { pl[0].loc = 1; n.rin = pl[1].net = { l: 0, r: 0, dn: 0, up: 0, p: 0, k: 0, x: 0, dd: 0, s1: 0, s2: 0, th: 0 }; }
  setScene('fight'); n.lob = null; $('menu').classList.add('hidden'); $('lobby').classList.add('hidden'); stat('');
  if (n.host) startRound(); else setW({ ph: 'intro', t: 0, tm: 60, win: -1, msg: '' });
}

export function onMsg(n, d) {
  if (n.host) {
    if (d.i) { const r = n.rin, c = n.rc, q = d.i; r.l = q.l; r.r = q.r; r.dn = q.dn; for (const a in c) if (q[a] > c[a]) { c[a] = q[a]; r[a] = 1; } }
  }
  else if (d.s && scene === 'fight') applySnap(d.s);
}

export function snap() {
  const f = v => +v.toFixed(1);
  return {
    P: pl.map(p => [
      f(p.x), f(p.y), p.face, f(p.hp), Math.round(p.m), p.st, +p.t.toFixed(2), p.anim, p.fi, p.wins,
      p.atk && p.atk.type === 'U' ? [1, +p.atk.t.toFixed(2), p.atk.m.su, p.atk.m.r] : 0,
      +p.sx.toFixed(2), +p.sy.toFixed(2), +p.rot.toFixed(2), p.cmb,
      p.hf > 0 ? 1 : 0, p.inv > 0 ? 1 : 0, p.am, +p.amCd.toFixed(1), Math.round(p.gd),
      p.spT > 0 ? [p.spn, +p.spT.toFixed(2), p.spc] : 0,
      [+p.scd[0].toFixed(1), +p.scd[1].toFixed(1)]
    ]),
    W: [w.ph, +w.t.toFixed(2), f(w.tm), w.win, w.msg, rn],
    R: PR.map(q => [q.x | 0, q.y | 0, q.vx | 0, q.w, q.h, q.o.i, q.tl || 11, q.vy | 0, q.orb ? 1 : 0]),
    E: EV.splice(0),
    sh: f(shake),
    Q: w.q ? [w.q.i, w.q.k, w.q.m] : 0,
    Z: [w.sup ? w.sup.i : -1, w.sup ? +w.sup.t.toFixed(2) : 0, +flash.toFixed(2), hs > 0 ? 1 : 0],
    sg: stageIdx
  };
}

export function applySnap(s) {
  s.P.forEach((a, i) => {
    const p = pl[i], old = p.hp;
    p.tx = a[0]; p.ty = a[1];
    if (!p.init || Math.abs(p.tx - p.x) > 60) { p.x = p.tx; p.y = p.ty; p.init = 1; }
    p.face = a[2]; p.hp = a[3]; p.m = a[4]; p.st = a[5]; p.t = a[6]; p.anim = a[7]; p.fi = a[8]; p.wins = a[9];
    p.atk = a[10] ? { type: 'U', t: a[10][1], m: { su: a[10][2], r: a[10][3] } } : null;
    p.sx = a[11]; p.sy = a[12]; p.rot = a[13]; p.cmb = a[14];
    p.hf = a[15] ? .05 : 0; p.inv = a[16] ? .05 : 0;
    p.am = a[17] || 0; p.amCd = a[18] || 0; p.gd = a[19] == null ? 100 : a[19];
    if (a[20]) { p.spn = a[20][0]; p.spT = a[20][1]; p.spc = a[20][2]; } else p.spT = 0;
    if (a[21]) p.scd = a[21];
    if (p.hp < old) p.hpAt = fl; else if (p.hp > old) p.lag = p.hp;
  });
  w.ph = s.W[0]; w.t = s.W[1]; w.tm = s.W[2]; w.win = s.W[3]; w.msg = s.W[4]; setRn(s.W[5]);
  w.q = s.Q ? { i: s.Q[0], k: s.Q[1], m: s.Q[2] } : null;
  PR.length = 0;
  s.R.forEach(r => PR.push({ x: r[0], y: r[1], vx: r[2], w: r[3], h: r[4], cls: pl[r[5]].cls, tl: r[6], vy: r[7], orb: r[8] }));
  s.E.forEach(e => {
    if (e[0] === 'b') beep(e[1], e[2], e[3], e[4], e[5]);
    else if (e[0] === 'n') noise(e[1], e[2], e[3]);
    else if (e[0] === 'f') addFX(e[1], e[2], e[3], e[4], e[5], e[6]);
    else if (e[0] === 'v') {
      if (e[4] > 0) for (let i = 0; i < e[4]; i++) SP.push({ x: e[1], y: e[2], vx: rnd(-14, 14), vy: rnd(-80, -35), l: rnd(.5, .9), c: e[3], g: -30 });
      else SP.push({ x: e[1], y: e[2], vx: e[5], vy: e[6], l: rnd(.7, 1.2), c: e[3], g: e[7] });
    } else spark(e[1], e[2], e[3], e[4]);
  });
  setShake(Math.max(shake, s.sh));
  if (s.sg != null && s.sg !== stageIdx && STAGES[s.sg]) setStage(s.sg);
  if (s.Z) { w.sup = s.Z[0] >= 0 ? { i: s.Z[0], t: s.Z[1] } : null; setFlash(Math.max(flash, s.Z[2])); setHs(s.Z[3] ? .05 : 0); }
}

export function gstep(dt) {
  const k0 = KM[0], k1 = KM[1], hd = a => (HK[k0[a]] || HK[k1[a]]) ? 1 : 0;
  for (const a in CN) if (EK[k0[a]] || EK[k1[a]]) CN[a]++;
  const i = { l: hd('l'), r: hd('r'), dn: hd('dn'), up: CN.up, p: CN.p, k: CN.k, x: CN.x, dd: CN.dd, s1: CN.s1, s2: CN.s2, th: CN.th }, j = JSON.stringify(i);
  if (j !== lastIn || fl - lastInT > .1) { setLastIn(j, fl); osend({ i }); }
  const k = 1 - Math.exp(-dt * 25);
  pl.forEach(p => {
    if (p.tx != null) { p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k; }
    p.lag = Math.max(p.hp, p.lag - (fl - (p.hpAt || 0) > .4 ? 40 : 0) * dt);
    ghostTick(p, dt);
  });
  PR.forEach(q => { q.x += q.vx * dt; q.y += (q.vy || 0) * dt; projFx(q, dt); });
  fxUpd(dt);
}
