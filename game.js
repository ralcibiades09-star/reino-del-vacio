// Simulacion autoritativa del duelo 1v1 (se ejecuta en el servidor a 60 Hz).
'use strict';

const W = 1280, GROUND = 0, MIN_X = 70, MAX_X = W - 70;
const DT = 1 / 60, GRAV = 2300, JUMP_V = 880;
const BODY_W = 56, BODY_H = 140;
const ROUND_TIME = 60, WINS_NEEDED = 2;

const IN = { L: 1, R: 2, U: 4, ATK: 8, SPC: 16, BLK: 32 };

// startup/active/total en segundos. kind: melee | shot | dash
const CHARS = {
  vacio: {
    name: 'Espadachín del Vacío', hp: 110, speed: 290,
    atk: { kind: 'melee', start: 0.14, active: 0.12, total: 0.42, dmg: 9, range: 125, cd: 0.1, kb: 260 },
    spc: { kind: 'shot', start: 0.30, total: 0.62, dmg: 15, speed: 640, cd: 3.2, proj: 'ki', kb: 320, life: 1.8 },
  },
  kunoichi: {
    name: 'Kunoichi Carmesí', hp: 95, speed: 350,
    atk: { kind: 'melee', start: 0.07, active: 0.10, total: 0.28, dmg: 6, range: 95, cd: 0.0, kb: 180 },
    spc: { kind: 'dash', start: 0.12, total: 0.55, dur: 0.26, speed: 900, dmg: 14, range: 105, cd: 3.6, kb: 380 },
  },
  arquera: {
    name: 'Arquera Mágica', hp: 90, speed: 300,
    atk: { kind: 'shot', start: 0.22, total: 0.46, dmg: 7, speed: 880, cd: 0.05, proj: 'arrow', kb: 170, life: 1.6 },
    spc: { kind: 'shot', start: 0.45, total: 0.80, dmg: 19, speed: 1050, cd: 4.2, proj: 'magic', kb: 420, life: 1.6 },
  },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function newPlayer(idx, ch) {
  const c = CHARS[ch];
  return {
    idx, ch, x: idx === 0 ? 380 : W - 380, y: 0, vx: 0, vy: 0, fc: idx === 0 ? 1 : -1,
    hp: c.hp, maxhp: c.hp, st: 'idle', t: 0, dur: 0, cd1: 0, cd2: 0,
    act: null, hit: false, stun: 0, inp: 0, prev: 0, blk: false, dead: false, wins: 0, fired: false,
  };
}

class Duel {
  constructor(chars, emit) {
    this.emit = emit; // emit(event)
    this.chars = chars;
    this.p = [newPlayer(0, chars[0]), newPlayer(1, chars[1])];
    this.proj = []; this.pid = 1; this.round = 1;
    this.phase = 'cd'; this.ph = 3.2; // cuenta atras
    this.time = ROUND_TIME; this.over = false; this.winner = -1;
    this.tick = 0;
  }

  resetRound() {
    for (const q of this.p) {
      const w = q.wins, c = CHARS[q.ch];
      Object.assign(q, newPlayer(q.idx, q.ch), { wins: w, inp: q.inp });
      q.hp = q.maxhp = c.hp;
    }
    this.proj = []; this.time = ROUND_TIME; this.phase = 'cd'; this.ph = 2.6;
  }

  setInput(i, mask) { this.p[i].inp = mask; }

  step() {
    this.tick++;
    if (this.phase === 'cd') {
      this.ph -= DT; this.physics(false);
      if (this.ph <= 0) { this.phase = 'fight'; this.emit({ k: 'fight' }); }
    } else if (this.phase === 'fight') {
      this.time -= DT;
      this.physics(true);
      this.projectiles();
      if (this.time <= 0) this.endRound(this.timeoutWinner());
      else for (const q of this.p) if (q.hp <= 0 && !q.dead) { q.dead = true; q.st = 'dead'; q.t = 0; q.vx = -q.fc * 200; q.vy = 300; }
      if (this.phase === 'fight' && this.p.some(q => q.dead)) {
        const d0 = this.p[0].dead, d1 = this.p[1].dead;
        this.endRound(d0 && d1 ? -1 : d0 ? 1 : 0, true);
      }
    } else if (this.phase === 'ko') {
      this.ph -= DT; this.physics(false); this.projectiles();
      if (this.ph <= 0) {
        if (this.over) { this.phase = 'over'; }
        else { this.round++; this.resetRound(); this.emit({ k: 'round', n: this.round }); }
      }
    }
  }

  timeoutWinner() {
    const a = this.p[0].hp / this.p[0].maxhp, b = this.p[1].hp / this.p[1].maxhp;
    return Math.abs(a - b) < 1e-6 ? -1 : (a > b ? 0 : 1);
  }

  endRound(w, ko) {
    this.phase = 'ko'; this.ph = 3;
    if (w >= 0) this.p[w].wins++;
    this.emit({ k: 'roundEnd', w, ko: !!ko });
    if (w >= 0 && this.p[w].wins >= WINS_NEEDED) { this.over = true; this.winner = w; this.ph = 3.2; this.emit({ k: 'matchEnd', w }); }
    else if (this.round >= 5) { // tope de rondas
      this.over = true; this.winner = this.p[0].wins === this.p[1].wins ? -1 : (this.p[0].wins > this.p[1].wins ? 0 : 1);
      this.emit({ k: 'matchEnd', w: this.winner });
    }
  }

  physics(canAct) {
    for (let i = 0; i < 2; i++) {
      const q = this.p[i], o = this.p[1 - i], c = CHARS[q.ch];
      const inp = canAct && !q.dead ? q.inp : 0;
      const pressed = inp & ~q.prev; q.prev = inp;
      q.cd1 = Math.max(0, q.cd1 - DT); q.cd2 = Math.max(0, q.cd2 - DT);
      q.t += DT;
      const grounded = q.y <= 0 && q.vy <= 0;

      if (q.st === 'hit') { if (q.t >= q.stun) { q.st = 'idle'; q.t = 0; } }
      const busy = q.st === 'atk' || q.st === 'spc' || q.st === 'hit' || q.st === 'dead';

      // orientar hacia el rival cuando se puede
      if (!busy && !q.dead && canAct) q.fc = o.x >= q.x ? 1 : -1;

      q.blk = false;
      if (!busy && canAct && !q.dead) {
        const dir = ((inp & IN.R) ? 1 : 0) - ((inp & IN.L) ? 1 : 0);
        if ((inp & IN.BLK) && grounded) {
          q.blk = true; q.st = 'block'; q.vx = 0;
        } else {
          q.vx = dir * c.speed;
          if (grounded) q.st = dir ? 'run' : 'idle';
          if ((pressed & IN.U) && grounded) { q.vy = JUMP_V; }
        }
        if ((pressed & IN.ATK) && q.cd1 <= 0) this.startAct(q, 'atk');
        else if ((pressed & IN.SPC) && q.cd2 <= 0) this.startAct(q, 'spc');
      }
      if (!grounded && !busy && q.st !== 'dead') q.st = q.vy > 0 ? 'jump' : 'fall';

      if (q.st === 'atk' || q.st === 'spc') this.runAct(q, o);

      // fisica
      q.vy -= GRAV * DT;
      q.y += q.vy * DT; q.x += q.vx * DT;
      if (q.y <= 0) { q.y = 0; if (q.vy < 0) q.vy = 0; }
      if (q.st === 'hit' || q.st === 'dead') q.vx *= (q.y > 0 ? 0.995 : 0.9);
      q.x = clamp(q.x, MIN_X, MAX_X);
    }
    // evitar solaparse totalmente en el suelo
    const a = this.p[0], b = this.p[1];
    if (!a.dead && !b.dead && Math.abs(a.x - b.x) < BODY_W && Math.abs(a.y - b.y) < BODY_H * 0.6) {
      const push = (BODY_W - Math.abs(a.x - b.x)) / 2 + 0.5, s = a.x <= b.x ? 1 : -1;
      a.x = clamp(a.x - push * s, MIN_X, MAX_X); b.x = clamp(b.x + push * s, MIN_X, MAX_X);
    }
  }

  startAct(q, which) {
    const c = CHARS[q.ch][which];
    q.st = which; q.t = 0; q.dur = c.total; q.hit = false; q.fired = false;
    if (which === 'atk') q.cd1 = c.total + c.cd; else q.cd2 = c.cd + c.total;
    if (q.y <= 0) q.vx = 0;
    this.emit({ k: 'swing', i: q.idx, w: which });
  }

  runAct(q, o) {
    const def = CHARS[q.ch][q.st === 'atk' ? 'atk' : 'spc'];
    if (def.kind === 'dash') {
      if (q.t >= def.start && q.t < def.start + def.dur) {
        q.vx = q.fc * def.speed;
        if (!q.hit && this.hitCheck(q, o, def.range, def.dmg, def.kb)) q.hit = true;
      } else q.vx = 0;
    } else if (def.kind === 'melee') {
      if (q.y <= 0) q.vx = q.fc * 30;
      if (!q.hit && q.t >= def.start && q.t < def.start + def.active) {
        if (this.hitCheck(q, o, def.range, def.dmg, def.kb)) q.hit = true;
      }
    } else if (def.kind === 'shot') {
      if (q.y <= 0) q.vx = 0;
      if (!q.fired && q.t >= def.start) {
        q.fired = true;
        this.proj.push({ id: this.pid++, o: q.idx, kind: def.proj, x: q.x + q.fc * 50, y: q.y + 78, vx: q.fc * def.speed,
          dmg: def.dmg, kb: def.kb, life: def.life, fc: q.fc });
      }
    }
    if (q.t >= def.total) { q.st = q.y > 0 ? 'fall' : 'idle'; q.t = 0; q.vx = 0; }
  }

  // Aplica dano si el hitbox toca al rival. Devuelve true si impacto.
  hitCheck(q, o, range, dmg, kb) {
    if (o.dead) return false;
    const reach = q.x + q.fc * range / 2, half = range / 2 + BODY_W / 2;
    if (Math.abs(reach - o.x) > half) return false;
    if (Math.abs(q.y - o.y) > BODY_H * 0.8) return false;
    this.damage(o, q.idx, dmg, q.fc * kb, q.x + q.fc * range * 0.6, q.y + 80);
    return true;
  }

  damage(o, from, dmg, kbx, hx, hy) {
    const facingAttacker = (o.fc === (kbx >= 0 ? -1 : 1));
    if (o.blk && facingAttacker) {
      o.hp = Math.max(1, o.hp - Math.ceil(dmg * 0.15)); o.vx = kbx * 0.25;
      this.emit({ k: 'hit', x: hx, y: hy, blk: true, d: Math.ceil(dmg * 0.15), to: o.idx });
      return;
    }
    o.hp = Math.max(0, o.hp - dmg);
    o.st = o.hp > 0 ? 'hit' : 'dead'; o.t = 0; o.stun = 0.38; o.vx = kbx; o.fired = true; o.hit = true;
    if (o.y > 0 || Math.abs(kbx) > 300) o.vy = Math.max(o.vy, 260);
    this.emit({ k: 'hit', x: hx, y: hy, blk: false, d: dmg, to: o.idx });
  }

  projectiles() {
    for (const pr of this.proj) {
      pr.x += pr.vx * DT; pr.life -= DT;
      const o = this.p[1 - pr.o];
      if (!pr.dead && !o.dead && Math.abs(pr.x - o.x) < BODY_W / 2 + 14 && pr.y > o.y - 10 && pr.y < o.y + BODY_H) {
        pr.dead = true; this.damage(o, pr.o, pr.dmg, pr.fc * pr.kb, pr.x, pr.y);
      }
      if (pr.x < -60 || pr.x > W + 60 || pr.life <= 0) pr.dead = true;
    }
    this.proj = this.proj.filter(p => !p.dead);
  }

  snapshot() {
    const r = n => Math.round(n * 10) / 10;
    return {
      t: 's', f: this.tick, ph: this.phase, pt: r(this.ph), tm: Math.ceil(this.time), rd: this.round,
      p: this.p.map(q => ({ x: r(q.x), y: r(q.y), vy: r(q.vy), fc: q.fc, hp: q.hp, st: q.st, tt: r(q.t * 1000) / 1000, dur: q.dur,
        c1: r(q.cd1), c2: r(q.cd2), w: q.wins })),
      pr: this.proj.map(a => ({ id: a.id, k: a.kind, x: r(a.x), y: r(a.y), fc: a.fc })),
    };
  }
}

// IA sencilla para "Practicar vs CPU"
function botInput(g, i, memo) {
  const q = g.p[i], o = g.p[1 - i], c = CHARS[q.ch];
  if (g.phase !== 'fight') return 0;
  memo.t = (memo.t || 0) - 1;
  const dx = o.x - q.x, ad = Math.abs(dx), dir = dx > 0 ? IN.R : IN.L, back = dx > 0 ? IN.L : IN.R;
  if (memo.t > 0) return memo.cur;
  memo.t = 8 + Math.floor(Math.random() * 14);
  const ranged = q.ch === 'arquera';
  const ideal = ranged ? 520 : (q.ch === 'kunoichi' ? 70 : 100);
  let m = 0;
  if (o.st === 'atk' || o.st === 'spc') { if (ad < 170 && Math.random() < 0.45) m |= IN.BLK; }
  if (!(m & IN.BLK)) {
    if (ad > ideal + 40) m |= dir; else if (ad < ideal - 60 && ranged) m |= back;
    if (!ranged && ad < ideal + 55 && Math.random() < 0.7) m |= IN.ATK;
    if (ranged && Math.abs(q.y - o.y) < 80 && Math.random() < 0.5) m |= IN.ATK;
    if (q.cd2 <= 0 && Math.random() < 0.35 && (ranged ? ad > 250 : (q.ch === 'kunoichi' ? ad < 320 && ad > 120 : ad > 200))) m |= IN.SPC;
    if (Math.random() < 0.06) m |= IN.U;
  }
  memo.cur = m; return m;
}

module.exports = { Duel, CHARS, IN, botInput, WINS_NEEDED };
