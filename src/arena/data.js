/** Datos de personajes, paletas, assets y tablas de combate */
import { CONFIG, getPalette } from '../shared/config.js';

// ---------- Personajes ----------
// Estilo Blasphemous: cada clase tiene peso, ritmo y anticipación únicos
// spd = velocidad de suelo, weight = 'heavy'|'light' afecta animaciones y feel
// su = startup (anticipación), ac = active, rc = recovery
export const CL = {
  sword: {
    n: 'SAMURÁI DEL VACÍO', col: '#d4141e', sc: 1, spd: 130, weight: 'heavy', hp: 1000, ult: 'IAI: CORTE DEL ABISMO',
    // Lento y deliberado: gran anticipación, cortes precisos y pesados
    // Daño de corte: ALTO · Alcance: MEDIO · Velocidad: MEDIA · Vida: 1000
    P: [
      { a: 'attack', su: .08, ac: .08, rc: .18, d: 8, r: 80, lg: 180, st: .3, pb: 70 },
      { a: 'combo', su: .08, ac: .08, rc: .18, d: 5, r: 82, lg: 180, st: .3, pb: 70 },
      { a: 'counter', su: .18, ac: .1, rc: .35, d: 12, r: 90, lg: 250, st: .55, pb: 180, lau: 1, parry: true }
    ],
    K: { a: 'kick', su: .14, ac: .1, rc: .3, d: 8, r: 80, lg: 220, st: .45, pb: 120, lau: 1 },
    A: { a: 'air', su: .07, ac: .22, rc: .12, d: 8, r: 70, st: .5, pb: 85, spike: 1 },
    U: { a: 'ultimate', su: .8, ac: .5, rc: .6, hd: 5.4, r: 190 }
  },
  archer: {
    n: 'ARQUERA PENITENTE', col: '#c8330a', sc: 2, spd: 138, weight: 'light', ult: 'FLECHA DEL DESTINO',
    // Ágil y a distancia: startup rápido, recovery moderado, esquiva constante
    P: [
      { a: 'arrow', ar: 1, su: .09, ac: .02, rc: .24, d: 3, r: 430, sp: 580, w: 40, h: 5, tl: 6, st: .32, pb: 45 },
      { a: 'attack', ar: 1, su: .08, ac: .02, rc: .24, d: 4, r: 430, sp: 620, w: 40, h: 5, tl: 6, st: .32, pb: 45 },
      { a: 'arrow', ar: 1, n: 3, su: .14, ac: .02, rc: .4, d: 9, r: 430, sp: 640, w: 44, h: 6, tl: 8, st: .5, pb: 150, lau: 1 }
    ],
    K: { a: 'counter', ar: 1, su: .13, ac: .02, rc: .36, d: 8, r: 430, sp: 760, w: 60, h: 7, tl: 12, st: .5, pb: 120, lau: 1 },
    A: { a: 'air', ar: 1, su: .05, ac: .02, rc: .18, d: 6, r: 430, sp: 480, vy: 270, w: 40, h: 5, tl: 7, st: .5, pb: 70, spike: 1 },
    U: { a: 'ultimate', su: .7, ac: .5, rc: .55, hd: 4.2, r: 640 }
  },
  fan: {
    n: 'DANZANTE DE SEDAS', col: '#c81e6a', sc: 2, spd: 150, weight: 'light', ult: 'TORMENTA DE ABANICOS',
    // Rápida y fluida: poco startup, muchos golpes, movimiento ágil
    P: [
      { a: 'attack', su: .04, ac: .07, rc: .16, d: 4, r: 72, lg: 150, st: .3, pb: 55 },
      { a: 'combo', su: .04, ac: .07, rc: .16, d: 4, r: 76, lg: 150, st: .3, pb: 55 },
      { a: 'dance', su: .07, ac: .09, rc: .3, d: 8, r: 94, lg: 230, st: .45, pb: 150, lau: 1 }
    ],
    K: { a: 'corte', su: .09, ac: .1, rc: .28, d: 8, r: 100, lg: 270, st: .45, pb: 130, lau: 1 },
    A: { a: 'air', su: .03, ac: .22, rc: .1, d: 6, r: 70, st: .45, pb: 75, spike: 1 },
    U: { a: 'ultimate', su: .6, ac: .45, rc: .5, hd: 4.8, r: 250 }
  },
  chain: {
    n: 'FLAGELANTE DE CADENAS', col: '#e09a00', sc: 2, spd: 115, weight: 'heavy', ult: 'JUICIO DORADO',
    // Pesado y poderoso: gran startup, mucho alcance, derribos fuertes
    P: [
      { a: 'attack', su: .14, ac: .1, rc: .26, d: 5, r: 92, lg: 120, st: .35, pb: 50 },
      { a: 'combo', su: .14, ac: .1, rc: .26, d: 5, r: 100, lg: 120, st: .35, pb: 50 },
      { a: 'counter', su: .2, ac: .12, rc: .4, d: 9, r: 112, lg: 200, st: .5, pb: 150, lau: 1 }
    ],
    K: { a: 'combo', su: .2, ac: .12, rc: .36, d: 9, r: 116, lg: 230, st: .5, pb: 130, lau: 1 },
    A: { a: 'air', su: .08, ac: .24, rc: .12, d: 7, r: 84, st: .5, pb: 80, spike: 1 },
    U: { a: 'ultimate', su: .8, ac: .5, rc: .6, hd: 5, r: 270 }
  }
};

// ---------- Especiales y Agarre ----------
Object.assign(CL.sword, {
  w: 'KATANA MALDITA', pt: [0, 0, 88, 88], pc: [0, 0, 88, 88],
  S: [
    { nm: 'ONDA CARMESÍ', cd: 5, a: 'combo', ar: 1, spc: 1, orb: 1, su: .14, ac: .02, rc: .3, d: 9, r: 640, sp: 360, w: 36, h: 10, st: .35, pb: 120 },
    { nm: 'ARCO BLANCO HUESO', cd: 7, a: 'air', up: 420, vx: 50, inv: .25, su: .05, ac: .3, rc: .3, d: 12, r: 80, st: .4, pb: 100, lau: 1 }
  ],
  T: { nm: 'IAI: SENKA', a: 'counter', su: .1, ac: .04, rc: .38, d: 14, r: 60, st: .55, pb: 300, lau: 1 }
});

Object.assign(CL.archer, {
  w: 'ARCO DE HUESO', pt: [6, 0, 22, 22], pc: [2, 0, 28, 32],
  S: [
    { nm: 'FLECHA CARMESÍ', cd: 8, a: 'arrow', ar: 1, su: .22, ac: .02, rc: .34, d: 12, r: 640, sp: 950, w: 90, h: 8, tl: 20, st: .42, pb: 230, lau: 1 },
    { nm: 'SALTO DEL ABISMO', cd: 7, a: 'air', ar: 1, up: 350, vx: -120, inv: .28, su: .06, ac: .02, rc: .36, d: 9, r: 640, sp: 560, vy: -300, w: 50, h: 6, tl: 10, st: .4, pb: 120, lau: 1 }
  ],
  T: { nm: 'PENITENCIA CERCANA', a: 'counter', su: .14, ac: .05, rc: .4, d: 11, r: 56, st: .5, pb: 260, lau: 1 }
});

Object.assign(CL.chain, {
  w: 'CADENA DEL PECADO', pt: [3, 0, 22, 22], pc: [0, 0, 27, 48],
  S: [
    { nm: 'LATIGO CARMESÍ', cd: 6, a: 'chainsp', lash: 1, su: .2, ac: .1, rc: .34, d: 8, r: 250, st: .45, pb: -330 },
    { nm: 'TORMENTA DE HIERRO', cd: 8, a: 'storm', up: 380, vx: 50, inv: .24, su: .06, ac: .3, rc: .34, d: 10, r: 110, st: .4, pb: 100, lau: 1 }
  ],
  T: { nm: 'CADENA ATRAPADORA', a: 'counter', su: .14, ac: .05, rc: .42, d: 12, r: 78, st: .5, pb: 280, lau: 1 }
});

Object.assign(CL.fan, {
  w: 'ABANICOS DE LUTO', pt: [8, 0, 28, 28], pc: [4, 0, 34, 34],
  S: [
    { nm: 'PÉTALO CARMESÍ', cd: 5, a: 'attack', ar: 1, spc: 1, orb: 1, su: .14, ac: .02, rc: .3, d: 7, r: 640, sp: 470, w: 30, h: 7, st: .3, pb: 90 },
    { nm: 'DANZA DEL VACÍO', cd: 7, a: 'dance', up: 380, vx: 50, inv: .24, su: .06, ac: .3, rc: .34, d: 10, r: 96, st: .4, pb: 100, lau: 1 }
  ],
  T: { nm: 'GIRO DE PENITENCIA', a: 'dance', su: .12, ac: .05, rc: .42, d: 11, r: 62, st: .5, pb: 270, lau: 1 }
});

// ---------- Poses y frases de victoria ----------
Object.assign(CL.sword, {
  V: {
    seq: [['attack', 0, .1], ['attack', 4, .1], ['attack', 6, .14]],
    hold: ['attack', 6],
    fx: 'void',
    q: ['La hoja no perdona.', 'Tu pecado... cortado.', 'El vacío exige penitencia.', 'Ni la muerte escapa a mi filo.'],
    qm: ['El Iai es absoluta verdad.', 'Mi katana bebe del abismo.']
  }
});

Object.assign(CL.archer, {
  V: {
    seq: [['attack', 0, .12], ['counter', 0, .12], ['sp_divine', 0, .16]],
    hold: ['sp_divine', 0],
    fx: 'stars',
    q: ['Tu destino ya estaba escrito.', 'No fallo. Nunca fallo.', 'Cada flecha halla su blanco.', 'Mira al cielo. Fue tu último error.'],
    qm: ['La luna fue mi testigo.', 'Mi puntería es la única verdad.']
  }
});

Object.assign(CL.chain, {
  V: {
    seq: [['pose', 0, .32], ['pose', 1, .3]],
    hold: ['pose', 2],
    fx: 'stars',
    q: ['El fin también es un comienzo.', 'Tus cadenas ya estaban forjadas.', 'Nadie escapa de la cadena eterna.', 'Cada eslabón cuenta una condena.'],
    qm: ['Juicio dictado. Sentencia cumplida.', 'Las cadenas nunca olvidan.']
  }
});

Object.assign(CL.fan, {
  V: {
    seq: [['dance', 0, .1], ['dance', 1, .1], ['dance', 2, .1], ['dance', 3, .14], ['tele', 2, .1]],
    hold: ['tele', 2],
    fx: 'petals',
    q: ['¿Eso fue todo? Qué lástima.', 'La seda corta más profundo.', 'Baila conmigo... una vez más.', 'Ni un pétalo fuera de lugar.'],
    qm: ['El último baile es mío.', 'Caíste como un pétalo en otoño.']
  }
});

// ---------- Constantes de combate ----------
export const AMMAX = 2;
export const AMCD = 8;
export const CMB_MAX = 6;

export const BASH = {
  P: { a: 'attack', su: .08, ac: .07, rc: .2, d: 3, r: 62, lg: 60, st: .22, pb: 50 },
  K: { a: 'counter', su: .12, ac: .08, rc: .26, d: 5, r: 68, st: .34, pb: 110 },
  A: { a: 'air', su: .05, ac: .22, rc: .1, d: 4, r: 60, st: .3, pb: 60, spike: 1 }
};

export const SUPH = { st: .36, pb: 35 };
export const SUPL = { st: .4, pb: 300, lau: 1, big: 1 };

export const PAL = {
  // Paletas Blasphemous: blanco hueso → carmesí → granate → negro sangre
  sword: ['#ffffff', '#ffebe8', '#d4141e', '#8b0a12', '#3a0508'],
  archer: ['#ffffff', '#ffe8d0', '#ff6b3a', '#c8330a', '#5a1205'],
  fan: ['#ffffff', '#ffe8f0', '#d4141e', '#8b0a12', '#3a0508'],
  chain: ['#ffffff', '#fff3a0', '#e09a00', '#8b5a00', '#3a1a00']
};

export const HITP = ['#ffffff', '#fff3a0', '#ffc83d', '#ff7a1a', '#c8300a'];

export const QCF = [['D'], ['F']];
export const DPM = [['F'], ['D'], ['DF']];

export const FD = { lash: .3, beam: .6, slash: .2, hit: .34, blk: .28, dust: .32, boom: .75, ring: .55, twist: .8, damageFlash: .15, parrySpark: .22, goreSplash: .6, impact: .3, explosion: .6 };

export const STAGE_REACT = {
  slash: ['attack', 1.1, 0],
  lash: ['attack', 1, 0],
  beam: ['projectile', 1.2, 0],
  twist: ['attack', 1.5, 0],
  hit: ['impact', .55, 1],
  blk: ['impact', .3, 1],
  boom: ['impact', 2.1, 1],
  ring: ['ability', .35, 0]
};

export const TECHK = ['p', 'k', 'dd', 'up'];

export const BUFK = ['p', 'k', 'x', 'up', 'dd', 's1', 's2', 'th'];

export const LBK = Object.keys(CL);

// ---------- Carga de assets ----------
export const AT = {};

export const ASSET_PATH = {
  sword: 'sprites/sword',
  archer: 'sprites/archer',
  fan: 'sprites/fan',
  chain: 'sprites/chain'
};

export const loaded = Promise.all(Object.keys(CL).map(k => new Promise((ok, ko) => {
  const base = ASSET_PATH[k] || ('assets/' + k + '_px');
  const im = new Image();
  im.onload = () => fetch(base + '.json')
    .then(r => r.json())
    .then(m => { AT[k] = { img: im, meta: m }; ok(); })
    .catch(ko);
  im.onerror = ko;
  im.src = base + '.png';
})));

// ---------- Helpers ----------
export function winPose(p, V) {
  let t = p.t, i = 0;
  for (; i < V.seq.length; i++) {
    if (t < V.seq[i][2]) return [V.seq[i][0], V.seq[i][1]];
    t -= V.seq[i][2];
  }
  return V.hold;
}

export function atkFrame(k, n) {
  const m = k.m, t = k.t;
  let q;
  if (t < m.su) q = t / m.su * .4;
  else if (t < m.su + m.ac) q = .4 + (t - m.su) / Math.max(m.ac, .001) * .25;
  else q = .65 + Math.min(1, (t - m.su - m.ac) / m.rc) * .35;
  return Math.min(n - 1, Math.floor(q * n));
}

export function mot(p, seq, win, rec) {
  const h = p.hist;
  let j = seq.length - 1, lt = -9, ft = -9;
  for (let i = h.length - 1; i >= 0 && j >= 0; i--) {
    if (seq[j].includes(h[i].k)) {
      if (j === seq.length - 1) lt = h[i].t;
      if (j === 0) ft = h[i].t;
      j--;
    }
  }
  return j < 0 && p.at - ft <= win && p.at - lt <= rec;
}