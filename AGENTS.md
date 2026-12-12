# Reino del Vacío - Guía para OpenCode

## Stack y Estructura
- **Motor / Build:** Vite + Vanilla JS (ESM) + Node.js (`server.js`).
- **Páginas:** `index.html` (menú), `pelea.html` (`src/arena/main.js`), `rpg.html` (`src/rpg/main.js`).
- **Compartido (`src/shared/`):** `config.js`, `audio.js`, `assets.js`, `input.js`, `fx.js`, `ui.js`.
- **Assets activos:** `public/assets/` y `public/fondos/`.

## Reglas estrictas
1. **Nunca edites `dist/`** ni archivos de la raíz antiguos (`game.js`, `controls.js`, `mapgen.js`) si ya están migrados a `src/`.
2. **Divide archivos grandes:** `src/arena/main.js` (86 KB) y `src/rpg/main.js` (42 KB) deben dividirse en módulos pequeños (`combat.js`, `ai.js`, `render.js`, etc.).
3. **Usa tus skills:** Consulta `.agents/skills/` (`balance-check`, `bug-triage`, `code-review`) antes de modificar mecánicas o corregir errores.
