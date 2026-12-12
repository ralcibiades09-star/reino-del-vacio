/** Inteligencia artificial del CPU */
import { CL } from './data.js';
import { rnd } from './constants.js';
import { inR } from './combat/damage.js';
import { w, PR } from './state.js';

export function aiIn(p, o, dt) {
  const a = p.ai, I = a.in;
  a.t -= dt;
  I.up = I.p = I.k = I.x = I.dd = I.s1 = I.s2 = I.th = 0;

  const d = o.x - p.x, ad = Math.abs(d), r = d > 0 ? 'r' : 'l', b = d > 0 ? 'l' : 'r', c = CL[p.cls];

  if (w.ph !== 'fight') return I;

  if (p.st === 'launch' || p.st === 'down') {
    if (p.t > .15 && Math.random() < dt * 2.2) I.dd = 1;
    return I;
  }

  if (p.y > 0 && p.st !== 'atk') {
    I.dn = ((o.st === 'atk' && Math.abs(o.x - p.x) < 200) || PR.some(q => q.o !== p && Math.abs(q.x - p.x) < 260)) && Math.random() < .8 ? 1 : 0;
    return I;
  }

  if (p.st === 'atk' && p.atk) {
    if (a.atk !== p.atk) { a.atk = p.atk; a.cd = 0; }
    if (p.atk.hit && !a.cd && p.atk.type !== 'U') {
      a.cd = 1; const q = Math.random();
      if (p.m >= 100 && q < .4) I.x = 1;
      else if (p.atk.type === 'P' && p.atk.ci < 2 && q < .6) I.p = 1;
      else if (q > .85) I.k = 1;
    }
    return I;
  }

  if (a.t <= 0) {
    a.t = rnd(.12, .28); I.l = I.r = I.dn = 0;
    const busy = !['idle', 'walk', 'block', 'dash'].includes(p.st);
    if (!busy) {
      if (p.m >= 100 && ad < 240 && Math.random() < .5) I.x = 1;
      else if (o.st === 'atk' && ad < 115 && Math.random() < .4) {
        if (Math.random() < .3) { I.dd = 1; I[b] = 1; }
        else { I.dn = 1; a.t = .35; }
      }
      else if (ad > (p.amCd > 0 ? 55 : c.P[0].r) + 15 && !(ad < 520 && ad > 170 && c.S && Math.random() < .12)) {
        if (ad > 120 && Math.random() < .15) { I.dd = 1; I[r] = 1; }
        else if (Math.random() < .05) { I.up = 1; I[r] = 1; }
        else I[r] = 1;
      }
      else if (o.st === 'block' && ad < (c.T ? c.T.r : 55) && Math.random() < .35) I.th = 1;
      else if (o.y > 0 && ad < 120 && Math.random() < .4 && c.S && !(p.scd[1] > 0) && !(c.S[1].ar && p.amCd > 0)) I.s2 = 1;
      else if (ad > 170 && ad < Math.min(520, c.S ? c.S[0].r : 0) && Math.random() < .16 && c.S && !(p.scd[0] > 0) && !(c.S[0].ar && p.amCd > 0) && !PR.some(q => q.o === p && q.spc)) I.s1 = 1;
      else {
        const q = Math.random();
        if (q < .45) I.p = 1;
        else if (q < .65) I.k = 1;
        else if (q < .78) { I.dn = 1; a.t = .4; }
        else I[b] = 1;
      }
    }
  }
  return I;
}

// Helpers exportables para testing
export function evaluateDistance(p, o) { return Math.abs(o.x - p.x); }
export function shouldBlock(p, o) { return o.st === 'atk' && Math.abs(o.x - p.x) < 115 && Math.random() < .4; }
export function shouldSpecial(p, o) { return o.y > 0 && Math.abs(o.x - p.x) < 120 && Math.random() < .4; }
export function shouldThrow(p, o) { return o.st === 'block' && Math.abs(o.x - p.x) < (CL[p.cls].T?.r || 55) && Math.random() < .35; }