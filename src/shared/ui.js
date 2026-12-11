/** Componentes UI reutilizables: toast, settings, tutorial, modales */
import { CONFIG, getClassColor } from './config.js';
import { AUDIO_CTRL, SFX } from './audio.js';

// ---- Toast System ----
const toastQueue = [];
let currentToast = null;
const TOAST_CONTAINER_ID = 'rdv-toast-container';

export function initToastContainer() {
  if (document.getElementById(TOAST_CONTAINER_ID)) return;
  const container = document.createElement('div');
  container.id = TOAST_CONTAINER_ID;
  container.style.cssText = `
    position: fixed; left: 50%; bottom: 120px; transform: translateX(-50%);
    z-index: ${CONFIG.LAYERS.TOAST}; pointer-events: none; display: flex;
    flex-direction: column; gap: 8px; align-items: center;
  `;
  document.body.appendChild(container);
}

export function showToast(message, duration = CONFIG.UI.TOAST_DURATION, type = 'info') {
  initToastContainer();
  const colors = {
    info: { bg: '#120c22', border: '#7c5cf0', text: '#e8e0ff', icon: 'ℹ' },
    success: { bg: '#0a1f0a', border: '#59ff8a', text: '#a8ffa8', icon: '✓' },
    warning: { bg: '#2a1a00', border: '#ffd86b', text: '#ffd86b', icon: '⚠' },
    error: { bg: '#2a0a0a', border: '#ff6b86', text: '#ff6b86', icon: '✕' },
    combat: { bg: '#1a0a2a', border: '#b79cff', text: '#d9c8ff', icon: '⚔' },
  };
  const c = colors[type] || colors.info;

  const el = document.createElement('div');
  el.style.cssText = `
    background: ${c.bg}; border: 3px solid ${c.border};
    box-shadow: 0 0 0 3px #000, 0 0 18px ${c.border}55;
    color: ${c.text}; font: 9px 'Press Start 2P', monospace;
    padding: 10px 16px; white-space: nowrap; max-width: 90vw;
    opacity: 0; transform: translateX(-50%) translateY(20px);
    transition: opacity 0.2s, transform 0.2s;
    display: flex; align-items: center; gap: 8px;
  `;
  el.innerHTML = `<span>${c.icon}</span><span>${message}</span>`;
  document.getElementById(TOAST_CONTAINER_ID).appendChild(el);

  requestAnimationFrame(() => {
    el.style.opacity = '1';
    el.style.transform = 'translateX(-50%) translateY(0)';
  });

  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(-50%) translateY(-20px)';
    setTimeout(() => el.remove(), 200);
  }, duration * 1000);

  SFX.toast();
  return el;
}

// ---- Settings Panel ----
const SETTINGS_KEY = 'rdv-settings';
const DEFAULT_SETTINGS = {
  volume: { master: 0.5, sfx: 0.6, music: 0.35 },
  graphics: { quality: 'high', particles: true, screenShake: true, hitPause: true, vignette: true, dpr: 'auto' },
  hud: { showDamageNumbers: true, showComboCounter: true, showMinimap: true, showFeed: true, showChat: true, hpBarStyle: 'modern' },
  gameplay: { autoTarget: true, showHitboxes: false, cameraSmoothing: 0.8, combatTextSize: 'normal' },
  controls: { scheme: 'default' },
};

let currentSettings = { ...DEFAULT_SETTINGS };

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    currentSettings = deepMerge(DEFAULT_SETTINGS, saved);
    applySettings(currentSettings);
  } catch (e) {
    currentSettings = { ...DEFAULT_SETTINGS };
  }
  return currentSettings;
}

export function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(currentSettings));
}

export function getSettings() { return currentSettings; }

export function updateSetting(path, value) {
  setNested(currentSettings, path, value);
  saveSettings();
  applySettings(currentSettings);
}

function setNested(obj, path, value) {
  const keys = path.split('.');
  for (let i = 0; i < keys.length - 1; i++) {
    obj = obj[keys[i]];
  }
  obj[keys[keys.length - 1]] = value;
}

function deepMerge(target, source) {
  const out = { ...target };
  for (const k of Object.keys(source)) {
    if (source[k] && typeof source[k] === 'object' && !Array.isArray(source[k])) {
      out[k] = deepMerge(target[k] || {}, source[k]);
    } else {
      out[k] = source[k];
    }
  }
  return out;
}

function applySettings(s) {
  // Audio
  AUDIO_CTRL.setMaster(s.volume.master);
  AUDIO_CTRL.setSfx(s.volume.sfx);
  AUDIO_CTRL.setMusic(s.volume.music);

  // Graphics - CSS variables para calidad
  document.documentElement.style.setProperty('--particle-density', s.graphics.particles ? '1' : '0');
  document.documentElement.style.setProperty('--screen-shake', s.graphics.screenShake ? '1' : '0');
  document.documentElement.style.setProperty('--hit-pause', s.graphics.hitPause ? '1' : '0');
  document.documentElement.style.setProperty('--vignette', s.graphics.vignette ? '1' : '0');

  // DPR
  if (s.graphics.dpr !== 'auto') {
    document.documentElement.style.setProperty('--forced-dpr', s.graphics.dpr);
  }
}

export function createSettingsPanel(onClose) {
  const panel = document.createElement('div');
  panel.id = 'rdv-settings-panel';
  panel.style.cssText = `
    position: fixed; inset: 0; z-index: ${CONFIG.LAYERS.MODAL};
    background: rgba(0,0,0,0.85); display: flex; align-items: center; justify-content: center;
    font: 9px 'Press Start 2P', monospace; color: #e8e0ff;
  `;

  const box = document.createElement('div');
  box.style.cssText = `
    width: min(520px, 95vw); max-height: 90vh; overflow: auto;
    background: #120c22; border: 3px solid #7c5cf0;
    box-shadow: 0 0 0 3px #000, 0 0 24px #7c5cf077;
  `;

  const tabs = ['audio', 'graphics', 'hud', 'gameplay'];
  const tabLabels = { audio: '🔊 AUDIO', graphics: '🎨 GRÁFICOS', hud: '📊 HUD', gameplay: '⚙ JUEGO' };

  let html = '<div style="display:flex; border-bottom:3px solid #2d2150; padding:0 12px;">';
  tabs.forEach((t, i) => {
    html += `<button data-tab="${t}" style="flex:1; padding:12px; background:${i===0?'#1a1230':'transparent'}; border:none; color:${i===0?'#ffd86b':'#8c80b8'}; font:inherit; cursor:pointer; border-bottom:3px solid ${i===0?'#ffd86b':'transparent'};">${tabLabels[t]}</button>`;
  });
  html += '</div><div id="settings-content" style="padding:16px;"></div>';

  box.innerHTML = html;
  panel.appendChild(box);
  document.body.appendChild(panel);

  // Tab switching
  box.querySelectorAll('[data-tab]').forEach(btn => {
    btn.onclick = () => {
      box.querySelectorAll('[data-tab]').forEach(b => {
        b.style.background = 'transparent'; b.style.color = '#8c80b8'; b.style.borderBottomColor = 'transparent';
      });
      btn.style.background = '#1a1230'; btn.style.color = '#ffd86b'; btn.style.borderBottomColor = '#ffd86b';
      renderTabContent(btn.dataset.tab, box.querySelector('#settings-content'));
    };
  });

  // Close on backdrop click
  panel.onclick = e => { if (e.target === panel) close(); };

  // ESC to close
  const escHandler = e => { if (e.code === 'Escape') close(); };
  document.addEventListener('keydown', escHandler);

  function close() {
    document.removeEventListener('keydown', escHandler);
    panel.remove();
    if (onClose) onClose();
  }

  // Initial render
  renderTabContent('audio', box.querySelector('#settings-content'));

  return panel;
}

function renderTabContent(tab, container) {
  const s = currentSettings;
  let html = '';

  if (tab === 'audio') {
    html = `
      <div class="setting-group">
        <label>Volumen General <span id="vol-master-val">${Math.round(s.volume.master * 100)}%</span></label>
        <input type="range" min="0" max="100" value="${s.volume.master * 100}" data-path="volume.master" class="setting-slider">
      </div>
      <div class="setting-group">
        <label>Efectos (SFX) <span id="vol-sfx-val">${Math.round(s.volume.sfx * 100)}%</span></label>
        <input type="range" min="0" max="100" value="${s.volume.sfx * 100}" data-path="volume.sfx" class="setting-slider">
      </div>
      <div class="setting-group">
        <label>Música <span id="vol-music-val">${Math.round(s.volume.music * 100)}%</span></label>
        <input type="range" min="0" max="100" value="${s.volume.music * 100}" data-path="volume.music" class="setting-slider">
      </div>
      <div class="setting-group">
        <label><input type="checkbox" data-path="volume.muted" ${AUDIO_CTRL.isMuted() ? 'checked' : ''}> Silenciar todo</label>
      </div>
    `;
  } else if (tab === 'graphics') {
    html = `
      <div class="setting-group">
        <label>Calidad</label>
        <select data-path="graphics.quality" class="setting-select">
          <option value="low" ${s.graphics.quality === 'low' ? 'selected' : ''}>Baja (más FPS)</option>
          <option value="medium" ${s.graphics.quality === 'medium' ? 'selected' : ''}>Media</option>
          <option value="high" ${s.graphics.quality === 'high' ? 'selected' : ''}>Alta (más bonito)</option>
        </select>
      </div>
      <div class="setting-group">
        <label>DPR (resolución de render)</label>
        <select data-path="graphics.dpr" class="setting-select">
          <option value="auto" ${s.graphics.dpr === 'auto' ? 'selected' : ''}>Automático</option>
          <option value="1" ${s.graphics.dpr === '1' ? 'selected' : ''}>1x (rendimiento)</option>
          <option value="1.5" ${s.graphics.dpr === '1.5' ? 'selected' : ''}>1.5x</option>
          <option value="2" ${s.graphics.dpr === '2' ? 'selected' : ''}>2x (calidad)</option>
        </select>
      </div>
      <div class="setting-group checkbox-row">
        <label><input type="checkbox" data-path="graphics.particles" ${s.graphics.particles ? 'checked' : ''}> Partículas</label>
        <label><input type="checkbox" data-path="graphics.screenShake" ${s.graphics.screenShake ? 'checked' : ''}> Screen Shake</label>
        <label><input type="checkbox" data-path="graphics.hitPause" ${s.graphics.hitPause ? 'checked' : ''}> Hit Pause</label>
        <label><input type="checkbox" data-path="graphics.vignette" ${s.graphics.vignette ? 'checked' : ''}> Vignette</label>
      </div>
    `;
  } else if (tab === 'hud') {
    html = `
      <div class="setting-group checkbox-row">
        <label><input type="checkbox" data-path="hud.showDamageNumbers" ${s.hud.showDamageNumbers ? 'checked' : ''}> Números de daño</label>
        <label><input type="checkbox" data-path="hud.showComboCounter" ${s.hud.showComboCounter ? 'checked' : ''}> Contador de combos</label>
        <label><input type="checkbox" data-path="hud.showMinimap" ${s.hud.showMinimap ? 'checked' : ''}> Minimapa</label>
        <label><input type="checkbox" data-path="hud.showFeed" ${s.hud.showFeed ? 'checked' : ''}> Feed de eventos</label>
        <label><input type="checkbox" data-path="hud.showChat" ${s.hud.showChat ? 'checked' : ''}> Chat</label>
      </div>
      <div class="setting-group">
        <label>Estilo barra HP</label>
        <select data-path="hud.hpBarStyle" class="setting-select">
          <option value="modern" ${s.hud.hpBarStyle === 'modern' ? 'selected' : ''}>Moderna (gradiente)</option>
          <option value="retro" ${s.hud.hpBarStyle === 'retro' ? 'selected' : ''}>Retro (pixelada)</option>
          <option value="minimal" ${s.hud.hpBarStyle === 'minimal' ? 'selected' : ''}>Minimalista</option>
        </select>
      </div>
      <div class="setting-group">
        <label>Tamaño textos de combate</label>
        <select data-path="gameplay.combatTextSize" class="setting-select">
          <option value="small" ${s.gameplay.combatTextSize === 'small' ? 'selected' : ''}>Pequeño</option>
          <option value="normal" ${s.gameplay.combatTextSize === 'normal' ? 'selected' : ''}>Normal</option>
          <option value="large" ${s.gameplay.combatTextSize === 'large' ? 'selected' : ''}>Grande</option>
        </select>
      </div>
    `;
  } else if (tab === 'gameplay') {
    html = `
      <div class="setting-group checkbox-row">
        <label><input type="checkbox" data-path="gameplay.autoTarget" ${s.gameplay.autoTarget ? 'checked' : ''}> Auto-target (clic ataca al más cercano)</label>
        <label><input type="checkbox" data-path="gameplay.showHitboxes" ${s.gameplay.showHitboxes ? 'checked' : ''}> Mostrar hitboxes (debug)</label>
      </div>
      <div class="setting-group">
        <label>Suavizado cámara <span id="cam-smooth-val">${Math.round(s.gameplay.cameraSmoothing * 100)}%</span></label>
        <input type="range" min="0" max="100" value="${s.gameplay.cameraSmoothing * 100}" data-path="gameplay.cameraSmoothing" class="setting-slider">
      </div>
      <div class="setting-group">
        <button id="reset-settings" style="width:100%; margin-top:8px; padding:10px; background:#a02a46; border:2px solid #000; color:#ffd86b; font:inherit; cursor:pointer;">RESTAURAR DEFAULTS</button>
      </div>
    `;
  }

  container.innerHTML = html;
  addSettingStyles();
  bindSettingInputs(container);
}

function addSettingStyles() {
  if (document.getElementById('rdv-settings-styles')) return;
  const style = document.createElement('style');
  style.id = 'rdv-settings-styles';
  style.textContent = `
    .setting-group { margin-bottom: 14px; }
    .setting-group label { display: block; margin-bottom: 6px; color: #b79cff; font-size: 8px; }
    .setting-group label span { color: #ffd86b; float: right; }
    .setting-slider { width: 100%; accent-color: #ffd86b; }
    .setting-select { width: 100%; padding: 8px; background: #0b0716; color: #e8e0ff; border: 2px solid #4a3a90; font: inherit; font-size: 8px; }
    .setting-select:focus { border-color: #ffd86b; outline: none; }
    .checkbox-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
    .checkbox-row label { display: flex; align-items: center; gap: 6px; cursor: pointer; font-size: 8px; }
    .checkbox-row input[type=checkbox] { width: 14px; height: 14px; accent-color: #ffd86b; }
    #reset-settings:hover { background: #c03050; }
  `;
  document.head.appendChild(style);
}

function bindSettingInputs(container) {
  container.querySelectorAll('input[data-path], select[data-path]').forEach(el => {
    el.onchange = e => {
      const path = e.target.dataset.path;
      let value = e.target.type === 'checkbox' ? e.target.checked :
        e.target.type === 'range' ? parseInt(e.target.value) / 100 : e.target.value;
      if (e.target.type === 'range') {
        // Update label
        const label = container.querySelector(`#${e.target.id}-val`) || container.querySelector(`[id*="${path.split('.').pop()}-val"]`);
        if (label) label.textContent = Math.round(value * 100) + '%';
      }
      updateSetting(path, value);
      SFX.uiSelect();
    };
  });
  const resetBtn = container.querySelector('#reset-settings');
  if (resetBtn) {
    resetBtn.onclick = () => {
      if (confirm('¿Restaurar todos los ajustes a valores por defecto?')) {
        currentSettings = { ...DEFAULT_SETTINGS };
        saveSettings();
        applySettings(currentSettings);
        renderTabContent(container.closest('[data-tab]')?.dataset.tab || 'audio', container);
        SFX.uiConfirm();
        showToast('Ajustes restaurados', 2, 'success');
      }
    };
  }
}

// ---- Tutorial System ----
const TUTORIAL_KEY = 'rdv-tutorial-completed';
const TUTORIAL_STEPS_RPG = [
  { id: 'move', text: 'Usa <b>WASD / Flechas</b> para moverte. <b>SHIFT</b> para correr.', target: '#game', pos: 'center' },
  { id: 'attack', text: '<b>J / Clic</b> ataca (combo de 2 golpes). <b>K</b> salta, <b>J</b> en el aire = ataque aéreo.', target: '#game', pos: 'center' },
  { id: 'skills', text: '<b>1-4</b> habilidades, <b>R</b> definitiva. <b>U</b> contraataque, <b>Espacio</b> esquiva.', target: '#hotbar', pos: 'left' },
  { id: 'map', text: 'Explora el mundo. Minimapa (esquina sup. der.) muestra jugadores y slimes.', target: '#minimap', pos: 'left' },
  { id: 'chat', text: '<b>ENTER</b> abre chat. <b>H</b> ayuda, <b>M</b> sonido, <b>⌨</b> controles.', target: '#chat', pos: 'right' },
];

const TUTORIAL_STEPS_ARENA = [
  { id: 'move', text: '<b>J1: A/D</b> mover, <b>W</b> saltar, <b>S</b> bloquear. <b>J2: ←/→</b> mover, <b>↑</b> saltar, <b>↓</b> bloquear.', target: '#c', pos: 'center' },
  { id: 'attack', text: '<b>J1: F</b> puño (F-F-F combo), <b>G</b> patada, <b>T</b> súper (100 POW). <b>J2: K/L/P</b>.', target: '#c', pos: 'center' },
  { id: 'special', text: '<b>↓↘→ + Puño</b> = Especial 1. <b>→↓↘ + Puño</b> = Especial 2. <b>Puño+Patada</b> = Agarre.', target: '#c', pos: 'center' },
  { id: 'guard', text: 'Barra azul bajo la vida = Guardia. Bloquear la gasta. Si llega a 0: <b>GUARD BREAK</b>.', target: '#c', pos: 'center' },
  { id: 'tech', text: 'Al ser lanzado: pulsa <b>cualquier botón</b> para recuperación aérea. En suelo: <b>levantarse rápido</b>.', target: '#c', pos: 'center' },
];

export function shouldShowTutorial(mode) {
  const completed = JSON.parse(localStorage.getItem(TUTORIAL_KEY) || '{}');
  return !completed[mode];
}

export function markTutorialComplete(mode) {
  const completed = JSON.parse(localStorage.getItem(TUTORIAL_KEY) || '{}');
  completed[mode] = true;
  localStorage.setItem(TUTORIAL_KEY, JSON.stringify(completed));
}

export function startTutorial(mode, onComplete) {
  const steps = mode === 'arena' ? TUTORIAL_STEPS_ARENA : TUTORIAL_STEPS_RPG;
  let currentStep = 0;

  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: ${CONFIG.LAYERS.MODAL};
    background: rgba(0,0,0,0.7); display: flex; flex-direction: column;
    align-items: center; justify-content: center; font: 9px 'Press Start 2P', monospace;
  `;

  const box = document.createElement('div');
  box.style.cssText = `
    background: #120c22; border: 3px solid #7c5cf0; box-shadow: 0 0 0 3px #000, 0 0 24px #7c5cf077;
    padding: 24px 32px; max-width: 480px; text-align: center; position: relative;
  `;

  const progress = document.createElement('div');
  progress.style.cssText = 'font-size: 7px; color: #8c80b8; margin-bottom: 12px;';
  const text = document.createElement('div');
  text.style.cssText = 'color: #e8e0ff; line-height: 2; margin-bottom: 20px;';
  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display: flex; gap: 10px; justify-content: center;';

  const prevBtn = document.createElement('button');
  prevBtn.textContent = 'ANTERIOR';
  prevBtn.style.cssText = 'padding: 10px 16px; background: #4a3a90; border: 2px solid #000; color: #e8e0ff; font: inherit; cursor: pointer;';
  const nextBtn = document.createElement('button');
  nextBtn.textContent = 'SIGUIENTE';
  nextBtn.style.cssText = 'padding: 10px 16px; background: #b79cff; border: 3px solid #000; box-shadow: 0 4px 0 #5b3fb0; color: #1a0f3a; font: inherit; cursor: pointer;';
  const skipBtn = document.createElement('button');
  skipBtn.textContent = 'OMITIR';
  skipBtn.style.cssText = 'padding: 10px 16px; background: #2d2150; border: 2px solid #000; color: #8c80b8; font: inherit; cursor: pointer;';

  btnRow.append(prevBtn, nextBtn, skipBtn);
  box.append(progress, text, btnRow);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  function renderStep() {
    const step = steps[currentStep];
    progress.textContent = `PASO ${currentStep + 1} / ${steps.length}`;
    text.innerHTML = step.text;

    prevBtn.style.display = currentStep === 0 ? 'none' : 'inline-block';
    nextBtn.textContent = currentStep === steps.length - 1 ? 'TERMINAR' : 'SIGUIENTE';
  }

  function highlightTarget(selector) {
    // Remove previous highlights
    document.querySelectorAll('.tutorial-highlight').forEach(el => el.classList.remove('tutorial-highlight'));
    if (selector) {
      const el = document.querySelector(selector);
      if (el) el.classList.add('tutorial-highlight');
    }
  }

  nextBtn.onclick = () => {
    SFX.uiConfirm();
    if (currentStep < steps.length - 1) {
      currentStep++;
      renderStep();
      highlightTarget(steps[currentStep].target);
    } else {
      finish();
    }
  };

  prevBtn.onclick = () => {
    SFX.uiSelect();
    if (currentStep > 0) {
      currentStep--;
      renderStep();
      highlightTarget(steps[currentStep].target);
    }
  };

  skipBtn.onclick = () => {
    SFX.uiCancel();
    finish(true);
  };

  function finish(skipped = false) {
    document.querySelectorAll('.tutorial-highlight').forEach(el => el.classList.remove('tutorial-highlight'));
    overlay.remove();
    if (!skipped) markTutorialComplete(mode);
    if (onComplete) onComplete();
  }

  // Highlight first target
  highlightTarget(steps[0].target);
  renderStep();

  // Add highlight styles
  if (!document.getElementById('tutorial-highlight-style')) {
    const style = document.createElement('style');
    style.id = 'tutorial-highlight-style';
    style.textContent = `
      .tutorial-highlight { outline: 3px solid #ffd86b !important; box-shadow: 0 0 0 3px #000, 0 0 20px #ffd86b88 !important; z-index: ${CONFIG.LAYERS.MODAL - 1} !important; position: relative; }
      @keyframes tutorial-pulse { 0%,100% { outline-color: #ffd86b; } 50% { outline-color: #b79cff; } }
      .tutorial-highlight { animation: tutorial-pulse 1.5s infinite; }
    `;
    document.head.appendChild(style);
  }

  return { overlay, finish };
}

// ---- Modal genérico ----
export function showModal(title, content, buttons = [{ text: 'OK', primary: true }]) {
  return new Promise(resolve => {
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed; inset: 0; z-index: ${CONFIG.LAYERS.MODAL};
      background: rgba(0,0,0,0.85); display: flex; align-items: center; justify-content: center;
      font: 9px 'Press Start 2P', monospace; color: #e8e0ff;
    `;
    const box = document.createElement('div');
    box.style.cssText = `
      width: min(440px, 90vw); background: #120c22; border: 3px solid #7c5cf0;
      box-shadow: 0 0 0 3px #000, 0 0 24px #7c5cf077; padding: 20px; text-align: center;
    `;
    box.innerHTML = `<h3 style="margin:0 0 16px; color:#ffd86b; font-size:12px;">${title}</h3><div style="text-align:left; line-height:2; margin-bottom:20px;">${content}</div>`;

    const btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex; gap:10px; justify-content:center;';
    buttons.forEach((btn, i) => {
      const b = document.createElement('button');
      b.textContent = btn.text;
      b.style.cssText = `padding:10px 18px; font:inherit; cursor:pointer; border:2px solid #000; ${
        btn.primary ? 'background:#ffd86b; color:#1a0f3a; box-shadow:0 4px 0 #a8801f;' :
        'background:#4a3a90; color:#e8e0ff;'
      }`;
      b.onclick = () => { overlay.remove(); resolve(btn.value ?? i); SFX.uiConfirm(); };
      btnRow.appendChild(b);
    });
    box.appendChild(btnRow);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    overlay.onclick = e => { if (e.target === overlay) { overlay.remove(); resolve(null); SFX.uiCancel(); } };
  });
}

// ---- Confirm dialog ----
export function confirmDialog(message, title = 'Confirmar') {
  return showModal(title, message, [
    { text: 'CANCELAR', value: false },
    { text: 'ACEPTAR', value: true, primary: true },
  ]);
}