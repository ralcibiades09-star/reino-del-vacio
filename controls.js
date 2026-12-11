// Menú de controles reutilizable: reasignar teclas, guardado en localStorage.
// Uso: const ctl = makeControls({ id, title, actions:[{id,label,group}], defaults:{id:[cod1,cod2]}, slots, reserved, onChange })
let makeControls;
(function () {
  const PRETTY = {
    Space: 'ESPACIO', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    ShiftLeft: 'SHIFT IZQ', ShiftRight: 'SHIFT DER', ControlLeft: 'CTRL IZQ', ControlRight: 'CTRL DER',
    AltLeft: 'ALT IZQ', AltRight: 'ALT DER', Enter: 'ENTER', NumpadEnter: 'NUM ENTER', Tab: 'TAB', Backspace: 'RETROCESO',
    Escape: 'ESC', CapsLock: 'BLOQ MAYÚS', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
    Semicolon: ';', Quote: "'", Backslash: '\\', Comma: ',', Period: '.', Slash: '/', IntlBackslash: '<',
    NumpadAdd: 'NUM +', NumpadSubtract: 'NUM -', NumpadMultiply: 'NUM *', NumpadDivide: 'NUM /', NumpadDecimal: 'NUM .',
    Insert: 'INSERT', Home: 'INICIO', End: 'FIN', PageUp: 'RE PÁG', PageDown: 'AV PÁG', Delete: 'SUPR'
  };
  const MODS = new Set(['MetaLeft', 'MetaRight', 'ContextMenu']);
  function pretty(c) {
    if (!c) return '—';
    if (PRETTY[c]) return PRETTY[c];
    let m;
    if ((m = /^Key([A-Z])$/.exec(c))) return m[1];
    if ((m = /^Digit(\d)$/.exec(c))) return m[1];
    if ((m = /^Numpad(\d)$/.exec(c))) return 'NUM ' + m[1];
    return c.toUpperCase();
  }

  const CSS = `
#ctl-ov{position:fixed;inset:0;z-index:2000;background:#000c;display:flex;align-items:center;justify-content:center;padding:10px;
 font:9px 'Press Start 2P',ui-monospace,monospace;color:#e8e0ff;user-select:none}
#ctl-ov *{box-sizing:border-box}
#ctl-box{width:min(760px,100%);max-height:100%;display:flex;flex-direction:column;background:#120c22;border:3px solid #7c5cf0;box-shadow:0 0 0 3px #000,0 0 24px #7c5cf077}
#ctl-box h2{margin:0;padding:12px 14px;font-size:12px;color:#ffd86b;font-weight:normal;border-bottom:3px solid #2d2150}
#ctl-hint{padding:8px 14px;color:#8c80b8;font-size:7px;line-height:1.9;min-height:34px}
#ctl-hint b{color:#ffd86b;font-weight:normal}
#ctl-list{overflow:auto;padding:0 14px 8px;flex:1;display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:0 22px;align-content:start}
#ctl-list h3{grid-column:1/-1;margin:12px 0 4px;font-size:9px;color:#b79cff;font-weight:normal;border-bottom:2px solid #2d2150;padding-bottom:4px}
.ctl-row{display:flex;align-items:center;gap:6px;padding:3px 0}
.ctl-row .l{flex:1;min-width:0;font-size:8px;line-height:1.5}
.ctl-k{font:inherit;font-size:8px;min-width:86px;padding:8px 6px;color:#fff;background:#0b0716;border:2px solid #4a3a90;cursor:pointer;text-align:center;white-space:nowrap}
.ctl-k:hover,.ctl-k:focus{border-color:#ffd86b;outline:none}
.ctl-k.empty{color:#6a5f95}
.ctl-k.listen{background:#ffd86b;color:#1a0f3a;border-color:#fff;animation:ctlb .6s steps(2) infinite}
@keyframes ctlb{50%{opacity:.55}}
#ctl-foot{display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap;padding:12px 14px;border-top:3px solid #2d2150}
#ctl-foot button{font:inherit;font-size:10px;padding:11px 14px;color:#1a0f3a;background:#b79cff;border:3px solid #000;box-shadow:0 4px 0 #5b3fb0;cursor:pointer}
#ctl-foot button.ok{background:#ffd86b;box-shadow:0 4px 0 #a8801f}
#ctl-foot button:active{transform:translateY(3px);box-shadow:none}
`;

  makeControls = function (o) {
    const slots = o.slots || 1, reserved = new Set(o.reserved || []);
    const KEY = 'rdv-controls-' + o.id;
    const ids = o.actions.map(a => a.id);
    let B = {}, open = false, listen = null, hintMsg = '';
    const dflt = () => { const d = {}; ids.forEach(i => { const v = (o.defaults[i] || []).slice(0, slots); while (v.length < slots) v.push(''); d[i] = v; }); return d; };
    function load() {
      B = dflt();
      try {
        const s = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (s && typeof s === 'object') ids.forEach(i => { if (Array.isArray(s[i])) for (let n = 0; n < slots; n++) if (typeof s[i][n] === 'string') B[i][n] = s[i][n]; });
      } catch (e) { }
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(B)); } catch (e) { } }
    function changed() { save(); if (o.onChange) o.onChange(); }
    load();

    const api = {
      pretty,
      codes: id => B[id].filter(Boolean),
      down: (id, held) => B[id].some(c => c && held[c]),
      actionsOf: c => ids.filter(i => B[i].includes(c)),
      label: id => { const k = B[id].filter(Boolean); return k.length ? pretty(k[0]) : '—'; },
      labels: id => { const k = B[id].filter(Boolean); return k.length ? k.map(pretty).join(' / ') : '—'; },
      bindings: B,
      isOpen: () => open,
      reset() { const d = dflt(); ids.forEach(i => { B[i] = d[i]; }); api.bindings = B; changed(); render(); },
      open: openUI, close: closeUI
    };

    // ---------- interfaz ----------
    let ov, list, hint;
    function build() {
      if (!document.getElementById('ctl-css')) { const st = document.createElement('style'); st.id = 'ctl-css'; st.textContent = CSS; document.head.appendChild(st); }
      ov = document.createElement('div'); ov.id = 'ctl-ov';
      ov.innerHTML = '<div id="ctl-box"><h2></h2><div id="ctl-hint"></div><div id="ctl-list"></div><div id="ctl-foot"><button id="ctl-reset">RESTAURAR</button><button id="ctl-close" class="ok">LISTO ✓</button></div></div>';
      ov.querySelector('h2').textContent = '⌨ ' + (o.title || 'CONTROLES');
      list = ov.querySelector('#ctl-list'); hint = ov.querySelector('#ctl-hint');
      ov.querySelector('#ctl-reset').onclick = () => api.reset();
      ov.querySelector('#ctl-close').onclick = closeUI;
      ov.addEventListener('mousedown', e => { if (e.target === ov) closeUI(); });
      ov.addEventListener('contextmenu', e => e.preventDefault());
    }
    function setHint(h) { hintMsg = h; if (hint) hint.innerHTML = h; }
    const DEF_HINT = 'Haz clic en una tecla y pulsa la nueva. <b>ESC</b> cancela · <b>SUPR</b> deja la casilla vacía. Si repites una tecla, se le quita a la otra acción.';
    function render() {
      if (!ov) return;
      list.innerHTML = '';
      let g = null;
      o.actions.forEach(a => {
        if (a.group !== g) { g = a.group; if (g) { const h = document.createElement('h3'); h.textContent = g; list.appendChild(h); } }
        const r = document.createElement('div'); r.className = 'ctl-row';
        const l = document.createElement('div'); l.className = 'l'; l.textContent = a.label; r.appendChild(l);
        for (let s = 0; s < slots; s++) {
          const b = document.createElement('button'); b.className = 'ctl-k'; b.type = 'button';
          const on = listen && listen.id === a.id && listen.slot === s;
          b.textContent = on ? 'PULSA TECLA…' : pretty(B[a.id][s]);
          if (!B[a.id][s]) b.classList.add('empty'); if (on) b.classList.add('listen');
          b.onclick = () => { listen = { id: a.id, slot: s }; setHint('Pulsa la nueva tecla para <b>' + a.label.toUpperCase() + '</b>… (ESC cancela, SUPR vacía)'); render(); };
          r.appendChild(b);
        }
        list.appendChild(r);
      });
    }
    function assign(code) {
      const { id, slot } = listen; listen = null;
      let msg = DEF_HINT;
      if (code === 'Delete') { B[id][slot] = ''; }
      else {
        const clash = [];
        ids.forEach(i => B[i].forEach((c, s) => { if (c === code && !(i === id && s === slot)) { B[i][s] = ''; if (!clash.includes(i)) clash.push(i); } }));
        B[id][slot] = code;
        if (clash.length) msg = '<b>' + pretty(code) + '</b> se quitó de: ' + clash.map(i => o.actions.find(a => a.id === i).label).join(', ');
      }
      setHint(msg); changed(); render();
    }
    function onKey(e) {
      if (!open) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (e.type === 'keyup') return;
      if (listen) {
        if (e.code === 'Escape') { listen = null; setHint(DEF_HINT); render(); return; }
        if (MODS.has(e.code)) { setHint('Esa tecla no se puede usar.'); return; }
        if (reserved.has(e.code)) { setHint('<b>' + pretty(e.code) + '</b> está reservada, elige otra.'); return; }
        assign(e.code);
      } else if (e.code === 'Escape') closeUI();
    }
    function openUI() {
      if (open) return;
      if (!ov) build();
      load(); api.bindings = B;
      open = true; listen = null; document.body.appendChild(ov); setHint(DEF_HINT); render();
      if (o.onOpen) o.onOpen();
    }
    function closeUI() {
      if (!open) return;
      open = false; listen = null; if (ov.parentNode) ov.parentNode.removeChild(ov);
      if (o.onClose) o.onClose();
    }
    addEventListener('keydown', onKey, true);
    addEventListener('keyup', onKey, true);
    return api;
  };
  window.makeControls = makeControls;
})();


export { makeControls };
export default makeControls;