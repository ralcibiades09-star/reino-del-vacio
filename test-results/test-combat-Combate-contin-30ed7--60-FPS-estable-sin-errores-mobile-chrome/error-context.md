# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: test-combat.spec.js >> Combate continuo 20s a 60 FPS estable sin errores
- Location: test-combat.spec.js:5:1

# Error details

```
Error: locator.click: Element is outside of the viewport
Call log:
  - waiting for locator('#cols .col').first().locator('.card').first()
    - locator resolved to <div class="card sel">…</div>
  - attempting click action
    - scrolling into view if needed
    - done scrolling

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - generic [ref=e2]:
    - heading "REINO DEL VACÍO ARENA DE PELEA 1 vs 1" [level=1] [ref=e3]:
      - text: REINO DEL VACÍO
      - generic [ref=e4]: ARENA DE PELEA 1 vs 1
    - generic [ref=e5]:
      - generic [ref=e6]:
        - heading "JUGADOR 1" [level=3] [ref=e7]
        - generic [ref=e8]:
          - generic [ref=e9] [cursor=pointer]:
            - paragraph [ref=e11]: SAMURÁI DEL VACÍO
            - paragraph [ref=e12]: KATANA MALDITA
          - generic [ref=e13] [cursor=pointer]:
            - paragraph [ref=e15]: ARQUERA PENITENTE
            - paragraph [ref=e16]: ARCO DE HUESO
          - generic [ref=e17] [cursor=pointer]:
            - paragraph [ref=e19]: DANZANTE DE SEDAS
            - paragraph [ref=e20]: ABANICOS DE LUTO
          - generic [ref=e21] [cursor=pointer]:
            - paragraph [ref=e23]: FLAGELANTE DE CADENAS
            - paragraph [ref=e24]: CADENA DEL PECADO
      - generic [ref=e25]:
        - heading "CPU" [level=3] [ref=e26]
        - generic [ref=e27]:
          - generic [ref=e28] [cursor=pointer]:
            - paragraph [ref=e30]: SAMURÁI DEL VACÍO
            - paragraph [ref=e31]: KATANA MALDITA
          - generic [ref=e32] [cursor=pointer]:
            - paragraph [ref=e34]: ARQUERA PENITENTE
            - paragraph [ref=e35]: ARCO DE HUESO
          - generic [ref=e36] [cursor=pointer]:
            - paragraph [ref=e38]: DANZANTE DE SEDAS
            - paragraph [ref=e39]: ABANICOS DE LUTO
          - generic [ref=e40] [cursor=pointer]:
            - paragraph [ref=e42]: FLAGELANTE DE CADENAS
            - paragraph [ref=e43]: CADENA DEL PECADO
    - generic [ref=e44]:
      - generic [ref=e45]: "ESCENARIO:"
      - button "ECLIPSE DE VOLCÁN" [ref=e46] [cursor=pointer]
      - button "RÍOS DE LAVA" [ref=e47] [cursor=pointer]
      - button "CAÑÓN DEL ATARDECER" [ref=e48] [cursor=pointer]
      - button "CASTILLO PÚRPURA" [ref=e49] [cursor=pointer]
      - 'button "ROTAR: SÍ" [ref=e50] [cursor=pointer]'
    - generic [ref=e51]:
      - 'button "MODO: 1 JUGADOR vs CPU" [ref=e52] [cursor=pointer]'
      - button "¡PELEAR!" [ref=e53] [cursor=pointer]
      - button "🎮 BOTONES" [ref=e54] [cursor=pointer]
      - button "⚙ AJUSTES" [ref=e55] [cursor=pointer]
      - button "← MENÚ" [ref=e56] [cursor=pointer]
    - generic [ref=e57]:
      - generic [ref=e58]: DIFICULTAD CPU
      - button "FÁCIL" [ref=e59] [cursor=pointer]
      - button "NORMAL" [ref=e60] [cursor=pointer]
      - button "DIFÍCIL" [ref=e61] [cursor=pointer]
    - generic [ref=e62]:
      - textbox "Tu apodo" [ref=e63]
      - button "PARTIDA RÁPIDA" [ref=e64] [cursor=pointer]
      - button "CREAR SALA" [ref=e65] [cursor=pointer]
      - textbox "CÓDIGO" [ref=e66]
      - button "UNIRSE" [ref=e67] [cursor=pointer]
    - generic [ref=e68]: "JUGADOR 1: A/D mover (doble toque = dash) · W saltar · S bloquear · F puño · G patada · T súper (100) · R dash · H/Y especiales · V agarreJUGADOR 2: ←/→ mover · ↑ saltar · ↓ bloquear · K puño · L patada · P súper · I dash · O/U especiales · N agarreESPADACHÍN: golpes cuerpo a cuerpo (puño×3 encadena, patada lanza al aire) · súper = tajo de área ↓↘→+puño ONDA DE KI · →↓↘+puño CORTE ASCENDENTE (anti-salto) · puño+patada LANZAMIENTOABANICO: golpes con abanicos de alcance medio (puño×3 encadena, patada = corte carmesí que lanza al aire) · súper = tormenta de abanicos alrededor ↓↘→+puño ABANICO VOLADOR · →↓↘+puño DANZA ASCENDENTE (anti-salto) · puño+patada GIRO DE SEDAARQUERA: puño y patada disparan flechas (puño×3 = ráfaga de 3, patada = flecha pesada) · súper = lluvia de flechas que cruza toda la pantalla · 3 disparos y 6 s de recarga ↓↘→+puño FLECHA PERFORANTE · →↓↘+puño SALTO DE LUNA (anti-salto, gastan 1 disparo) · puño+patada A QUEMARROPAGUARDIA: la barra azul bajo la vida baja al bloquear; si se vacía, GUARD BREAK. El agarre rompe el bloqueoONLINE: juegas con el personaje de la columna JUGADOR 1 y sirven ambos esquemas de teclasMejor de 3 rondas · ENTER revancha · ESC menú"
  - generic [ref=e70]:
    - generic [ref=e71]: PASO 1 / 5
    - generic [ref=e72]: "J1: A/D mover, W saltar, S bloquear. J2: ←/→ mover, ↑ saltar, ↓ bloquear."
    - generic [ref=e73]:
      - button "SIGUIENTE" [ref=e74] [cursor=pointer]
      - button "OMITIR" [ref=e75] [cursor=pointer]
```

# Test source

```ts
  1   | import { test, expect } from '@playwright/test';
  2   | 
  3   | const BASE_URL = 'http://localhost:8081';
  4   | 
  5   | test('Combate continuo 20s a 60 FPS estable sin errores', async ({ page }) => {
  6   |   test.setTimeout(120000);
  7   |   const errors = [];
  8   |   const fpsSamples = [];
  9   |   let combatStarted = false;
  10  |   
  11  |   page.on('console', msg => {
  12  |     const text = msg.text();
  13  |     if (msg.type() === 'error') errors.push(text);
  14  |     else if (msg.type() === 'log' && text.includes('startMatch')) console.log('LOG:', text);
  15  |   });
  16  |   page.on('pageerror', err => errors.push(err.message));
  17  |   
  18  |   // Interceptar requestAnimationFrame para medir FPS
  19  |   await page.goto(`${BASE_URL}/pelea.html`, { waitUntil: 'networkidle', timeout: 15000 });
  20  |   await page.waitForSelector('#cols .card', { timeout: 5000 });
  21  |   
  22  |   // Seleccionar personaje en ambas columnas (Jugador 1: Samurái, Jugador 2: Arquera)
  23  |   const firstColFirstCard = page.locator('#cols .col').first().locator('.card').first();
  24  |   await firstColFirstCard.scrollIntoViewIfNeeded();
> 25  |   await firstColFirstCard.click({ force: true });
      |                           ^ Error: locator.click: Element is outside of the viewport
  26  |   await expect(firstColFirstCard).toHaveClass(/sel/, { timeout: 2000 });
  27  |   
  28  |   // Segunda columna: seleccionar Arquera (segunda tarjeta, índice 1)
  29  |   const secondColArcherCard = page.locator('#cols .col').nth(1).locator('.card').nth(1);
  30  |   await secondColArcherCard.scrollIntoViewIfNeeded();
  31  |   await secondColArcherCard.click({ force: true });
  32  |   await expect(secondColArcherCard).toHaveClass(/sel/, { timeout: 2000 });
  33  |   
  34  |   // Click en JUGAR
  35  |   const playBtn = page.locator('#go');
  36  |   console.log('Botón JUGAR encontrado:', await playBtn.isVisible());
  37  |   console.log('Botón JUGAR enabled:', await playBtn.isEnabled());
  38  |   console.log('Botón JUGAR text:', await playBtn.textContent());
  39  |   
  40  |   await playBtn.click({ force: true, timeout: 5000 });
  41  |   
  42  |   // Verificar que se llamó startMatch
  43  |   await page.waitForTimeout(1000);
  44  |   const clicked = await page.evaluate(() => {
  45  |     const btn = document.getElementById('go');
  46  |     btn.click();
  47  |     return true;
  48  |   });
  49  |   console.log('Click programático ejecutado');
  50  |   
  51  |   // Esperar un poco para que se procese
  52  |   await page.waitForTimeout(2000);
  53  |   
  54  |   // Debug: verificar estado
  55  |   const state = await page.evaluate(() => ({
  56  |     scene: window.__arenaState?.scene,
  57  |     bodyClass: document.body.className,
  58  |     menuHidden: document.getElementById('menu')?.classList.contains('hidden'),
  59  |     w: window.__arenaState?.w
  60  |   }));
  61  |   console.log('Estado después de click JUGAR:', JSON.stringify(state, null, 2));
  62  |   
  63  |   // Esperar a que el menú desaparezca (body pierde clase 'nofight')
  64  |   await page.waitForFunction(() => !document.body.classList.contains('nofight'), { timeout: 10000 });
  65  |   
  66  |   // Esperar a que la fase de combate empezó (después de intro)
  67  |   await page.waitForFunction(() => window.__arenaState?.w?.ph === 'fight', { timeout: 15000 });
  68  |   
  69  |   // Simular inputs continuos de combate por 20 segundos
  70  |   // Medir FPS usando performance.now()
  71  |   const fpsResult = await page.evaluate(async () => {
  72  |     return new Promise((resolve) => {
  73  |       const frames = [];
  74  |       let lastTime = performance.now();
  75  |       let frameCount = 0;
  76  |       const startTime = lastTime;
  77  |       const duration = 20000; // 20 segundos
  78  |       
  79  |       // Simular inputs de combate (ataques, movimiento)
  80  |       const keys = {
  81  |         KeyA: false, // Player 1: izquierda
  82  |         KeyD: false, // Player 1: derecha
  83  |         KeyW: false, // Player 1: arriba/salto
  84  |         KeyS: false, // Player 1: abajo/bloqueo
  85  |         KeyJ: false, // Player 1: ataque
  86  |         KeyK: false, // Player 1: especial
  87  |         ArrowLeft: false, // Player 2: izquierda
  88  |         ArrowRight: false, // Player 2: derecha
  89  |         ArrowUp: false, // Player 2: arriba
  90  |         ArrowDown: false, // Player 2: abajo
  91  |         Numpad1: false, // Player 2: ataque
  92  |         Numpad2: false, // Player 2: especial
  93  |       };
  94  |       
  95  |       // Función para simular teclas aleatorias de combate
  96  |       function simulateCombatInput() {
  97  |         const actions = [
  98  |           ['KeyJ', 100],      // Ataque P1
  99  |           ['KeyK', 300],      // Especial P1
  100 |           ['KeyW', 50],       // Salto P1
  101 |           ['KeyA', 200],      // Izq P1
  102 |           ['KeyD', 200],      // Der P1
  103 |           ['Numpad1', 100],   // Ataque P2
  104 |           ['Numpad2', 300],   // Especial P2
  105 |           ['ArrowUp', 50],    // Salto P2
  106 |           ['ArrowLeft', 200], // Izq P2
  107 |           ['ArrowRight', 200], // Der P2
  108 |         ];
  109 |         
  110 |         for (const [key, duration] of actions) {
  111 |           if (Math.random() < 0.3) { // 30% chance por frame
  112 |             keys[key] = true;
  113 |             setTimeout(() => { keys[key] = false; }, duration);
  114 |           }
  115 |         }
  116 |       }
  117 |       
  118 |       // Enviar eventos de teclado al canvas
  119 |       function sendKeyEvents() {
  120 |         const canvas = document.getElementById('c');
  121 |         if (!canvas) return;
  122 |         
  123 |         for (const [key, pressed] of Object.entries(keys)) {
  124 |           const event = new KeyboardEvent(pressed ? 'keydown' : 'keyup', { 
  125 |             code: key, 
```