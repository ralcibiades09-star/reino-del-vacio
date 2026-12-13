import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:8081';

test('Diagnosticar visibilidad de menú y fondo en pelea.html', async ({ page }) => {
  const consoleErrors = [];
  const consoleLogs = [];
  page.on('console', msg => {
    const text = msg.text();
    if (msg.type() === 'error') consoleErrors.push(text);
    if (msg.type() === 'log' || msg.type() === 'warn') consoleLogs.push(text);
  });
  page.on('pageerror', err => consoleErrors.push(err.message));

  await page.goto(`${BASE_URL}/pelea.html`, { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(2000);

  // Comprobar computed styles
  const menuStyle = await page.evaluate(() => {
    const m = document.getElementById('menu');
    const bg = document.getElementById('stage-bg');
    const c = document.getElementById('c');
    const tc = document.getElementById('tc');
    const ub = document.getElementById('ub');
    const get = (el) => el ? window.getComputedStyle(el) : null;
    const ms = get(m), bs = get(bg), cs = get(c), tss = get(tc), us = get(ub);
    return {
      menu: { display: ms?.display, visibility: ms?.visibility, zIndex: ms?.zIndex, position: ms?.position, opacity: ms?.opacity },
      stageBg: { display: bs?.display, visibility: bs?.visibility, zIndex: bs?.zIndex, opacity: bs?.opacity },
      canvas: { display: cs?.display, zIndex: cs?.zIndex, opacity: cs?.opacity },
      tc: { display: tss?.display, zIndex: tss?.zIndex },
      ub: { display: us?.display, zIndex: us?.zIndex },
      bodyClass: document.body.className,
      menuHidden: m?.classList.contains('hidden'),
    };
  });

  console.log('=== STYLES COMPUTADOS ===');
  console.log(JSON.stringify(menuStyle, null, 2));

  // Verificar que el canvas existe
  const canvas = page.locator('canvas#c');
  console.log('Canvas visible:', await canvas.isVisible());

  // Verificar elementos del menú
  const h1 = page.locator('#menu h1');
  console.log('h1 visible:', await h1.isVisible());

  // Reportar errores de consola
  console.log('=== ERRORES DE CONSOLA ===');
  consoleErrors.forEach(e => console.log('ERROR:', e));
  console.log('=== LOGS DE CONSOLA ===');
  consoleLogs.slice(0, 20).forEach(l => console.log('LOG:', l));

  // No fallar aún, solo diagnosticar
  expect(true).toBe(true);
});
