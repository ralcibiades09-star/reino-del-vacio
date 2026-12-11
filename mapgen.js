// Generador de mapa compartido (navegador + servidor). Misma semilla => mismo mundo.
(function (root) {
  const T = { DEEP: 0, SHALLOW: 1, SAND: 2, GRASS: 3, FOREST: 4, STONE: 5, MOUNT: 6 };
  const O = { NONE: 0, TREE: 1, ROCK: 2, FLOWER: 3, BUSH: 4 };

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash2(x, y, s) {
    let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, s, o) {
    o = o || 4;
    let a = 0.5, f = 1, sum = 0, n = 0;
    for (let i = 0; i < o; i++) { sum += a * vnoise(x * f, y * f, s + i * 101); n += a; a *= 0.5; f *= 2; }
    return sum / n;
  }

  function generate(seed, W, H) {
    const tile = new Uint8Array(W * H);
    const obj = new Uint8Array(W * H);
    const blocked = new Uint8Array(W * H);
    const variant = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const nx = (x / W - 0.5) * 2, ny = (y / H - 0.5) * 2;
        const d = Math.sqrt(nx * nx + ny * ny);
        const e = fbm(x / 34, y / 34, seed) * 1.12 - Math.pow(d, 2.3) * 0.62 + 0.14;
        const m = fbm(x / 26 + 90, y / 26 - 40, seed + 7);
        const peak = fbm(x / 20 - 300, y / 20 + 120, seed + 13);
        let t;
        if (e < 0.30) t = T.DEEP;
        else if (e < 0.36) t = T.SHALLOW;
        else if (e < 0.40) t = T.SAND;
        else if (peak > 0.64 && e > 0.46) t = T.MOUNT;
        else if (peak > 0.58 && e > 0.46) t = T.STONE;
        else t = m > 0.52 ? T.FOREST : T.GRASS;
        tile[i] = t;
        variant[i] = (hash2(x, y, seed + 3) * 4) | 0;
      }
    }
    // objetos
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const t = tile[i];
        const r = hash2(x, y, seed + 55);
        let o = O.NONE;
        if (t === T.FOREST) { if (r < 0.26) o = O.TREE; else if (r < 0.31) o = O.BUSH; else if (r < 0.34) o = O.ROCK; }
        else if (t === T.GRASS) { if (r < 0.035) o = O.TREE; else if (r < 0.045) o = O.ROCK; else if (r < 0.14) o = O.FLOWER; else if (r < 0.16) o = O.BUSH; }
        else if (t === T.STONE) { if (r < 0.09) o = O.ROCK; }
        else if (t === T.SAND) { if (r < 0.01) o = O.ROCK; }
        obj[i] = o;
      }
    }
    // zona de inicio despejada
    let sx = W >> 1, sy = H >> 1, best = 1e9;
    for (let y = 8; y < H - 8; y++) for (let x = 8; x < W - 8; x++) {
      const t = tile[y * W + x];
      if (t !== T.GRASS) continue;
      let ok = true;
      for (let dy = -4; dy <= 4 && ok; dy++) for (let dx = -4; dx <= 4; dx++) {
        const tt = tile[(y + dy) * W + (x + dx)];
        if (tt === T.DEEP || tt === T.MOUNT) { ok = false; break; }
      }
      if (!ok) continue;
      const dd = (x - W / 2) * (x - W / 2) + (y - H / 2) * (y - H / 2);
      if (dd < best) { best = dd; sx = x; sy = y; }
    }
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const i = (sy + dy) * W + (sx + dx);
      if (obj[i] === O.TREE || obj[i] === O.ROCK) obj[i] = O.NONE;
      if (tile[i] === T.FOREST) tile[i] = T.GRASS;
    }
    for (let i = 0; i < W * H; i++) {
      const t = tile[i];
      blocked[i] = (t === T.DEEP || t === T.MOUNT || obj[i] === O.TREE || obj[i] === O.ROCK) ? 1 : 0;
    }
    return { W: W, H: H, tile: tile, obj: obj, blocked: blocked, variant: variant, spawn: { x: (sx + 0.5) * 32, y: (sy + 0.5) * 32 } };
  }

  const api = { T: T, O: O, generate: generate, mulberry32: mulberry32, hash2: hash2, TS: 32 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MapGen = api;
})(typeof self !== 'undefined' ? self : this);

const MapGen = (typeof self !== 'undefined' ? self : this).MapGen;
const MG = MapGen; // alias used by RPG module
export { MapGen, MG };
export default MapGen;
