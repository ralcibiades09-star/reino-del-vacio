/** Sistema de entrada unificado (teclado, ratón, gamepad, touch) */
import { makeControls } from '../../controls.js';

export const KEY_STATE = {};
export const MOUSE_STATE = { x: 0, y: 0, down: false, click: 0, clickTime: 0 };
export const GAMEPADS = [];

// Inicialización
export function initInput(canvas) {
  window.addEventListener('keydown', e => { KEY_STATE[e.code] = true; });
  window.addEventListener('keyup', e => { KEY_STATE[e.code] = false; });
  window.addEventListener('blur', () => { Object.keys(KEY_STATE).forEach(k => KEY_STATE[k] = false); });

  canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    MOUSE_STATE.x = e.clientX - rect.left;
    MOUSE_STATE.y = e.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', e => { if (e.button === 0) { MOUSE_STATE.down = true; MOUSE_STATE.click = 1; MOUSE_STATE.clickTime = performance.now(); } });
  canvas.addEventListener('mouseup', e => { if (e.button === 0) MOUSE_STATE.down = false; });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // Touch
  canvas.addEventListener('touchstart', e => {
    if (e.touches[0]) {
      const rect = canvas.getBoundingClientRect();
      MOUSE_STATE.x = e.touches[0].clientX - rect.left;
      MOUSE_STATE.y = e.touches[0].clientY - rect.top;
      MOUSE_STATE.down = true;
      MOUSE_STATE.click = 1;
      MOUSE_STATE.clickTime = performance.now();
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', e => {
    if (e.touches[0]) {
      const rect = canvas.getBoundingClientRect();
      MOUSE_STATE.x = e.touches[0].clientX - rect.left;
      MOUSE_STATE.y = e.touches[0].clientY - rect.top;
    }
  }, { passive: false });
  canvas.addEventListener('touchend', () => { MOUSE_STATE.down = false; });

  // Gamepad polling
  setInterval(pollGamepads, 100);
}

function pollGamepads() {
  const gp = navigator.getGamepads();
  for (let i = 0; i < gp.length; i++) {
    if (gp[i]) GAMEPADS[i] = gp[i];
  }
}

// Helpers
export function isKeyDown(code) { return !!KEY_STATE[code]; }
export function wasKeyPressed(code) { return KEY_STATE[code] === 1; } // Para edge detection
export function consumeKey(code) { const v = KEY_STATE[code]; KEY_STATE[code] = false; return v; }
export function getMousePos() { return { x: MOUSE_STATE.x, y: MOUSE_STATE.y }; }
export function isMouseDown() { return MOUSE_STATE.down; }
export function consumeMouseClick() { const v = MOUSE_STATE.click; MOUSE_STATE.click = 0; return v; }

// Gamepad helpers
export function getGamepad(index = 0) { return GAMEPADS[index]; }
export function isGamepadButtonDown(index, button) { const gp = GAMEPADS[index]; return gp && gp.buttons[button]?.pressed; }
export function getGamepadAxis(index, axis) { const gp = GAMEPADS[index]; return gp ? gp.axes[axis] || 0 : 0; }

// ---- Controles reasignables (wrapper sobre controls.js) ----
export function createControlScheme(id, title, actions, defaults, options = {}) {
  return makeControls({
    id,
    title,
    actions,
    defaults,
    slots: options.slots || 2,
    reserved: options.reserved || ['Escape'],
    onOpen: options.onOpen,
    onClose: options.onClose,
    onChange: options.onChange,
  });
}

// Acciones estándar RPG
export const RPG_ACTIONS = [
  { id: 'up', label: 'Mover arriba', group: 'MOVIMIENTO' },
  { id: 'down', label: 'Mover abajo', group: 'MOVIMIENTO' },
  { id: 'left', label: 'Mover izquierda', group: 'MOVIMIENTO' },
  { id: 'right', label: 'Mover derecha', group: 'MOVIMIENTO' },
  { id: 'run', label: 'Correr', group: 'MOVIMIENTO' },
  { id: 'jump', label: 'Saltar', group: 'MOVIMIENTO' },
  { id: 'dodge', label: 'Esquivar', group: 'MOVIMIENTO' },
  { id: 'attack', label: 'Atacar (combo)', group: 'COMBATE' },
  { id: 'kick', label: 'Patada (espadachín)', group: 'COMBATE' },
  { id: 'counter', label: 'Contraataque', group: 'COMBATE' },
  { id: 'sk1', label: 'Habilidad 1', group: 'HABILIDADES' },
  { id: 'sk2', label: 'Habilidad 2', group: 'HABILIDADES' },
  { id: 'sk3', label: 'Habilidad 3', group: 'HABILIDADES' },
  { id: 'sk4', label: 'Habilidad 4', group: 'HABILIDADES' },
  { id: 'ult', label: 'Habilidad definitiva', group: 'HABILIDADES' },
  { id: 'chat', label: 'Abrir chat', group: 'INTERFAZ' },
  { id: 'help', label: 'Mostrar / ocultar ayuda', group: 'INTERFAZ' },
  { id: 'mute', label: 'Sonido on / off', group: 'INTERFAZ' },
  { id: 'controls', label: 'Menú de controles', group: 'INTERFAZ' },
];

export const RPG_DEFAULTS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'], jump: ['KeyK'], dodge: ['Space'], attack: ['KeyJ'], kick: ['KeyL'], counter: ['KeyU'],
  sk1: ['Digit1', 'Numpad1'], sk2: ['Digit2', 'Numpad2'], sk3: ['Digit3', 'Numpad3'], sk4: ['Digit4', 'Numpad4'], ult: ['KeyR'],
  chat: ['Enter'], help: ['KeyH'], mute: ['KeyM'], controls: ['KeyC'],
};

// Acciones estándar Arena
export const ARENA_ACTIONS = [
  { id: 'l', label: 'Mover izquierda', group: 'MOVIMIENTO' },
  { id: 'r', label: 'Mover derecha', group: 'MOVIMIENTO' },
  { id: 'up', label: 'Saltar', group: 'MOVIMIENTO' },
  { id: 'dn', label: 'Bloquear', group: 'MOVIMIENTO' },
  { id: 'p', label: 'Puño (encadena)', group: 'COMBATE' },
  { id: 'k', label: 'Patada (lanzador)', group: 'COMBATE' },
  { id: 'x', label: 'Súper (100 energía)', group: 'COMBATE' },
  { id: 'dd', label: 'Dash / esquive atrás', group: 'MOVIMIENTO' },
  { id: 's1', label: 'Especial 1 (↓↘→ + puño)', group: 'ESPECIALES' },
  { id: 's2', label: 'Especial 2 (→↓↘ + puño)', group: 'ESPECIALES' },
  { id: 'th', label: 'Agarre (puño + patada)', group: 'COMBATE' },
];

export const ARENA_DEFAULTS_P1 = {
  l: 'KeyA', r: 'KeyD', up: 'KeyW', dn: 'KeyS', p: 'KeyF', k: 'KeyG', x: 'KeyT', dd: 'KeyR', s1: 'KeyH', s2: 'KeyY', th: 'KeyV',
};
export const ARENA_DEFAULTS_P2 = {
  l: 'ArrowLeft', r: 'ArrowRight', up: 'ArrowUp', dn: 'ArrowDown', p: 'KeyK', k: 'KeyL', x: 'KeyP', dd: 'KeyI', s1: 'KeyO', s2: 'KeyU', th: 'KeyN',
};

// Helper para leer input de jugador (teclado + gamepad)
export function getPlayerInput(ctl, playerIndex = 0, useBothKeyboards = true) {
  const gp = getGamepad(playerIndex);
  const codes = ctl.bindings;
  const input = {};

  for (const [action, keys] of Object.entries(codes)) {
    const keyCodes = keys.filter(Boolean);
    let down = false;

    // Teclado
    if (useBothKeyboards || playerIndex === 0) {
      for (const code of keyCodes) {
        if (KEY_STATE[code]) { down = true; break; }
      }
    }

    // Gamepad mapping básico
    if (gp) {
      const gpMap = {
        l: 14, r: 15, up: 12, dn: 13, // D-pad
        p: 0, k: 1, x: 2, dd: 3, // Face buttons
        s1: 4, s2: 5, th: 6, // Shoulders
      };
      if (gpMap[action] !== undefined && gp.buttons[gpMap[action]]?.pressed) down = true;
      // Stick izquierdo para movimiento
      if ((action === 'l' || action === 'r') && Math.abs(gp.axes[0]) > 0.3) {
        down = action === 'l' ? gp.axes[0] < -0.3 : gp.axes[0] > 0.3;
      }
      if ((action === 'up' || action === 'dn') && Math.abs(gp.axes[1]) > 0.3) {
        down = action === 'up' ? gp.axes[1] < -0.3 : gp.axes[1] > 0.3;
      }
    }

    input[action] = down;
  }
  return input;
}