/** Configuración centralizada del juego */
export const CONFIG = {
  // Canvas y render
  CANVAS: {
    LOGICAL_W: 640,
    LOGICAL_H: 360,
    ARENA_W: 640,
    ARENA_H: 360,
    MAX_DPR: 2,
    ZOOM_BASE: 3,
  },

  // Física
  PHYSICS: {
    GRAVITY: 1050,
    GROUND_Y: 322,
    TILE_SIZE: 32,
  },

  // Jugador
  PLAYER: {
    MAX_HP: 100,
    MAX_MP: 100,
    MP_REGEN: 7, // por segundo
    BASE_SPEED: 92,
    RUN_MULT: 1.6,
    JUMP_VELOCITY: 190,
    INVULN_DODGE: 0.3,
    DODGE_SPEED: 250,
    DODGE_DURATION: 0.36,
  },

  // Combate
  COMBAT: {
    HIT_PAUSE_BASE: 0.06,
    HIT_PAUSE_STRONG: 0.12,
    HIT_PAUSE_SUPER: 0.25,
    SCREEN_SHAKE_LIGHT: 3,
    SCREEN_SHAKE_MEDIUM: 6,
    SCREEN_SHAKE_HEAVY: 12,
    COMBO_WINDOW: 0.65,
    MAX_COMBO_DISPLAY: 99,
  },

  // Red
  NET: {
    TICK_RATE: 15, // Hz
    SNAPSHOT_INTERVAL: 1000 / 15,
    PING_INTERVAL: 1000,
    RECONNECT_DELAY: 2000,
    MAX_PLAYERS: 16,
  },

  // Arena
  ARENA: {
    ROUND_TIME: 60,
    WIN_ROUNDS: 2,
    READY_GO_DELAY: 3,
    SELECTION_COUNTDOWN: 5,
    POW_MAX: 100,
    GUARD_MAX: 100,
    GUARD_REGEN: 20, // por segundo
  },

  // UI
  UI: {
    TOAST_DURATION: 3,
    CHAT_MAX_LINES: 7,
    CHAT_FADE_TIME: 14,
    FEED_MAX_LINES: 5,
    FEED_FADE_TIME: 6,
    MINIMAP_SIZE: 168,
    HOTBAR_SLOT_SIZE: 58,
  },

  // Audio
  AUDIO: {
    MASTER_VOLUME: 0.5,
    SFX_VOLUME: 0.6,
    MUSIC_VOLUME: 0.35,
    FADE_TIME: 0.5,
  },

  // Colores por clase
  CLASS_COLORS: {
    sword: { primary: '#d4141e', secondary: '#8b0a12', accent: '#ffebe8', name: 'SAMURÁI DEL VACÍO' },
    archer: { primary: '#c8330a', secondary: '#8b0a12', accent: '#ffe8d0', name: 'ARQUERA PENITENTE' },
    fan: { primary: '#c81e6a', secondary: '#8b0a12', accent: '#ffe8f0', name: 'DANZANTE DE SEDAS' },
    chain: { primary: '#e09a00', secondary: '#8b5a00', accent: '#fff3a0', name: 'FLAGELANTE DE CADENAS' },
    staff: { primary: '#34d399', secondary: '#10b981', accent: '#a7f3d0', name: 'MONJE' },
  },

  // Paletas para efectos (estilo Blasphemous: blanco hueso → carmesí → granate → negro sangre)
  PALETTES: {
    sword: ['#ffffff', '#ffebe8', '#d4141e', '#8b0a12', '#3a0508'],
    archer: ['#ffffff', '#ffe8d0', '#ff6b3a', '#c8330a', '#5a1205'],
    fan: ['#ffffff', '#ffe8f0', '#d4141e', '#8b0a12', '#3a0508'],
    chain: ['#ffffff', '#fff3a0', '#e09a00', '#8b5a00', '#3a1a00'],
    staff: ['#ffffff', '#a7f3d0', '#34d399', '#059669', '#022c22'],
    hit: ['#ffffff', '#fff3a0', '#ffc83d', '#ff7a1a', '#c8300a'],
    guard: ['#7fc8ff', '#4a86ff', '#2d5fe0'],
    void: ['#6a3cff', '#b79cff', '#d9c8ff'],
  },

  // Z-index layers
  LAYERS: {
    BG: 0,
    BG_PARALLAX: 10,
    MAP: 20,
    MAP_OBJECTS: 30,
    PROJECTILES: 40,
    PARTICLES: 50,
    PLAYERS: 60,
    EFFECTS: 70,
    UI_BACK: 100,
    UI: 200,
    UI_OVERLAY: 300,
    MODAL: 400,
    TOAST: 500,
  },
};

// Helper para obtener color de clase
export function getClassColor(cls, variant = 'primary') {
  return CONFIG.CLASS_COLORS[cls]?.[variant] || CONFIG.CLASS_COLORS.sword[variant];
}

// Helper para obtener paleta
export function getPalette(cls) {
  return CONFIG.PALETTES[cls] || CONFIG.PALETTES.sword;
}