import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:8081';

test('Combate continuo 20s a 60 FPS estable sin errores', async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  const fpsSamples = [];
  let combatStarted = false;
  
  page.on('console', msg => {
    const text = msg.text();
    if (msg.type() === 'error') errors.push(text);
    else if (msg.type() === 'log' && text.includes('startMatch')) console.log('LOG:', text);
  });
  page.on('pageerror', err => errors.push(err.message));
  
  // Interceptar requestAnimationFrame para medir FPS
  await page.goto(`${BASE_URL}/pelea.html`, { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForSelector('#cols .card', { timeout: 5000 });
  
  // Seleccionar personaje en ambas columnas (Jugador 1: Samurái, Jugador 2: Arquera)
  const firstColFirstCard = page.locator('#cols .col').first().locator('.card').first();
  await firstColFirstCard.scrollIntoViewIfNeeded();
  await firstColFirstCard.click({ force: true });
  await expect(firstColFirstCard).toHaveClass(/sel/, { timeout: 2000 });
  
  // Segunda columna: seleccionar Arquera (segunda tarjeta, índice 1)
  const secondColArcherCard = page.locator('#cols .col').nth(1).locator('.card').nth(1);
  await secondColArcherCard.scrollIntoViewIfNeeded();
  await secondColArcherCard.click({ force: true });
  await expect(secondColArcherCard).toHaveClass(/sel/, { timeout: 2000 });
  
  // Click en JUGAR
  const playBtn = page.locator('#go');
  console.log('Botón JUGAR encontrado:', await playBtn.isVisible());
  console.log('Botón JUGAR enabled:', await playBtn.isEnabled());
  console.log('Botón JUGAR text:', await playBtn.textContent());
  
  await playBtn.click({ force: true, timeout: 5000 });
  
  // Verificar que se llamó startMatch
  await page.waitForTimeout(1000);
  const clicked = await page.evaluate(() => {
    const btn = document.getElementById('go');
    btn.click();
    return true;
  });
  console.log('Click programático ejecutado');
  
  // Esperar un poco para que se procese
  await page.waitForTimeout(2000);
  
  // Debug: verificar estado
  const state = await page.evaluate(() => ({
    scene: window.__arenaState?.scene,
    bodyClass: document.body.className,
    menuHidden: document.getElementById('menu')?.classList.contains('hidden'),
    w: window.__arenaState?.w
  }));
  console.log('Estado después de click JUGAR:', JSON.stringify(state, null, 2));
  
  // Esperar a que el menú desaparezca (body pierde clase 'nofight')
  await page.waitForFunction(() => !document.body.classList.contains('nofight'), { timeout: 10000 });
  
  // Esperar a que la fase de combate empezó (después de intro)
  await page.waitForFunction(() => window.__arenaState?.w?.ph === 'fight', { timeout: 15000 });
  
  // Simular inputs continuos de combate por 20 segundos
  // Medir FPS usando performance.now()
  const fpsResult = await page.evaluate(async () => {
    return new Promise((resolve) => {
      const frames = [];
      let lastTime = performance.now();
      let frameCount = 0;
      const startTime = lastTime;
      const duration = 20000; // 20 segundos
      
      // Simular inputs de combate (ataques, movimiento)
      const keys = {
        KeyA: false, // Player 1: izquierda
        KeyD: false, // Player 1: derecha
        KeyW: false, // Player 1: arriba/salto
        KeyS: false, // Player 1: abajo/bloqueo
        KeyJ: false, // Player 1: ataque
        KeyK: false, // Player 1: especial
        ArrowLeft: false, // Player 2: izquierda
        ArrowRight: false, // Player 2: derecha
        ArrowUp: false, // Player 2: arriba
        ArrowDown: false, // Player 2: abajo
        Numpad1: false, // Player 2: ataque
        Numpad2: false, // Player 2: especial
      };
      
      // Función para simular teclas aleatorias de combate
      function simulateCombatInput() {
        const actions = [
          ['KeyJ', 100],      // Ataque P1
          ['KeyK', 300],      // Especial P1
          ['KeyW', 50],       // Salto P1
          ['KeyA', 200],      // Izq P1
          ['KeyD', 200],      // Der P1
          ['Numpad1', 100],   // Ataque P2
          ['Numpad2', 300],   // Especial P2
          ['ArrowUp', 50],    // Salto P2
          ['ArrowLeft', 200], // Izq P2
          ['ArrowRight', 200], // Der P2
        ];
        
        for (const [key, duration] of actions) {
          if (Math.random() < 0.3) { // 30% chance por frame
            keys[key] = true;
            setTimeout(() => { keys[key] = false; }, duration);
          }
        }
      }
      
      // Enviar eventos de teclado al canvas
      function sendKeyEvents() {
        const canvas = document.getElementById('c');
        if (!canvas) return;
        
        for (const [key, pressed] of Object.entries(keys)) {
          const event = new KeyboardEvent(pressed ? 'keydown' : 'keyup', { 
            code: key, 
            key: key.replace('Key', '').replace('Arrow', '').replace('Numpad', ''),
            bubbles: true 
          });
          canvas.dispatchEvent(event);
        }
      }
      
      function tick(now) {
        frameCount++;
        const delta = now - lastTime;
        lastTime = now;
        
        if (delta > 0) {
          const fps = 1000 / delta;
          frames.push(fps);
        }
        
        // Simular inputs de combate cada ~100ms
        if (frameCount % 6 === 0) {
          simulateCombatInput();
        }
        sendKeyEvents();
        
        if (now - startTime < duration) {
          requestAnimationFrame(tick);
        } else {
          // Calcular estadísticas
          const avgFps = frames.reduce((a, b) => a + b, 0) / frames.length;
          const minFps = Math.min(...frames);
          const maxFps = Math.max(...frames);
          const fps60Count = frames.filter(f => f >= 55).length;
          const stability = fps60Count / frames.length;
          
          resolve({
            avgFps,
            minFps,
            maxFps,
            stability,
            frameCount: frames.length,
            duration: now - startTime
          });
        }
      }
      
      requestAnimationFrame(tick);
    });
  });
  
  console.log('=== RESULTADOS FPS ===');
  console.log(`FPS promedio: ${fpsResult.avgFps.toFixed(1)}`);
  console.log(`FPS mínimo: ${fpsResult.minFps.toFixed(1)}`);
  console.log(`FPS máximo: ${fpsResult.maxFps.toFixed(1)}`);
  console.log(`Estabilidad (>=55 FPS): ${(fpsResult.stability * 100).toFixed(1)}%`);
  console.log(`Frames medidos: ${fpsResult.frameCount}`);
  console.log(`Duración: ${(fpsResult.duration / 1000).toFixed(1)}s`);
  
  // Verificaciones
  expect(fpsResult.avgFps).toBeGreaterThanOrEqual(55); // Promedio >= 55 FPS
  expect(fpsResult.minFps).toBeGreaterThanOrEqual(25); // Mínimo no debe bajar de 25 (primer frame puede ser irregular)
  expect(fpsResult.stability).toBeGreaterThanOrEqual(0.8); // 80% del tiempo >= 55 FPS
  expect(fpsResult.duration).toBeGreaterThanOrEqual(19000); // Al menos 19s
  
  // Verificar que no hay errores críticos
  const criticalErrors = errors.filter(
    e => !e.includes('favicon') && !e.includes('404') && !e.includes('manifest') &&
      !e.includes('websocket') && !e.includes('ERR_CONNECTION_REFUSED') &&
      !e.includes('WebSocket') && !e.includes('connection')
  );
  
  console.log('=== ERRORES CRÍTICOS ===', criticalErrors.length);
  criticalErrors.forEach(e => console.log('ERROR:', e));
  
  expect(criticalErrors).toEqual([]);
  
  // Verificar que ambos personajes están vivos y combatiendo
  const combatState = await page.evaluate(() => {
    const pl = window.__arenaState?.pl;
    return pl ? pl.map(p => ({ hp: p.hp, st: p.st, cls: p.cls, cmb: p.cmb })) : null;
  });
  
  console.log('=== ESTADO COMBATE FINAL ===', combatState);
  expect(combatState).not.toBeNull();
  expect(combatState.length).toBe(2);
  expect(combatState[0].hp).toBeGreaterThan(0);
  expect(combatState[1].hp).toBeGreaterThan(0);
});