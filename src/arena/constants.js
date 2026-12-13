/** Constantes globales del arena */
export const W = 640;
export const H = 360;
export const FLOOR_Y = 322;
export const GR = 1050;
export const PX = 2;
export const SUPF = .8; // duración del congelado del súper (100 de energía)

export let DPR = 1;
export let Z = 1;
export let OX = 0;
export let OY = 0;

// DPR máximo limitado a 1 para rendimiento móvil (evita renderizado costoso en pantallas de alta densidad)
export function setDPR(v) { DPR = Math.min(v, 1); }
export function setZ(v) { Z = v; }
export function setOX(v) { OX = v; }
export function setOY(v) { OY = v; }

export const cv = document.getElementById('c');
export const g = cv.getContext('2d');

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const rnd = (a, b) => a + Math.random() * (b - a);

export const $ = id => document.getElementById(id);

export const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window || /[?&]touch=1/.test(location.search);