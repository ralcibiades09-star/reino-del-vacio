import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

test('Menú principal carga sin errores', async ({ page }) => {
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 15000 });
  await expect(page.locator('h1')).toBeVisible({ timeout: 5000 });

  const criticalErrors = errors.filter(
    e => !e.includes('favicon') && !e.includes('404') && !e.includes('manifest')
  );
  expect(criticalErrors).toEqual([]);
});

test('Arena de pelea carga y 4 personajes están disponibles en cada columna', async ({ page }) => {
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto(`${BASE_URL}/pelea.html`, { waitUntil: 'networkidle', timeout: 15000 });

  const canvas = page.locator('canvas#c');
  await expect(canvas).toBeVisible({ timeout: 10000 });

  // Verificar 2 columnas de personaje (Jugador 1 y Jugador 2/CPU)
  const cols = page.locator('#cols .col');
  await expect(cols).toHaveCount(2);

  // Cada columna tiene 4 tarjetas = 8 total
  const cards = page.locator('#cols .card');
  await expect(cards).toHaveCount(8);

  // Verificar nombres de personajes (data.js CL.n) - tomar solo primera columna
  const firstColCards = page.locator('#cols .col').first().locator('.card');
  const names = await firstColCards.locator('p').allTextContents();
  // nombres están en <p> (el primero es nombre, segundo es arma)
  const charNames = names.filter((_, i) => i % 2 === 0);
  expect(charNames).toContain('SAMURÁI DEL VACÍO');
  expect(charNames).toContain('ARQUERA PENITENTE');
  expect(charNames).toContain('DANZANTE DE SEDAS');
  expect(charNames).toContain('FLAGELANTE DE CADENAS');

  const criticalErrors = errors.filter(
    e => !e.includes('favicon') && !e.includes('404') && !e.includes('manifest') &&
      !e.includes('websocket') && !e.includes('ERR_CONNECTION_REFUSED')
  );
  expect(criticalErrors).toEqual([]);
});

test('Selección de personaje y inicio de partida local', async ({ page }) => {
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto(`${BASE_URL}/pelea.html`, { waitUntil: 'networkidle', timeout: 15000 });

  await page.waitForSelector('#cols .card', { timeout: 5000 });

  // Click en la primera tarjeta de la primera columna (SAMURÁI DEL VACÍO)
  const firstColFirstCard = page.locator('#cols .col').first().locator('.card').first();
  await firstColFirstCard.click({ force: true });

  // Verificar que se selecciona (clase .sel)
  await expect(firstColFirstCard).toHaveClass(/sel/, { timeout: 2000 });

  // Click en botón "JUGAR" / "EMPEZAR" (id="go")
  const playBtn = page.locator('#go');
  await playBtn.click({ force: true, timeout: 5000 });

  // Esperar a que cargue la partida
  await page.waitForTimeout(3000);

  const criticalErrors = errors.filter(
    e => !e.includes('favicon') && !e.includes('404') && !e.includes('manifest') &&
      !e.includes('websocket') && !e.includes('ERR_CONNECTION_REFUSED')
  );
  expect(criticalErrors.length).toBeLessThan(5);
});

test('Verificar carga de assets de los 4 personajes', async ({ page }) => {
  const failedRequests = [];
  page.on('requestfailed', req => failedRequests.push(req.url()));
  page.on('response', resp => {
    if (resp.status() >= 400 && resp.url().includes('_px')) {
      failedRequests.push(`${resp.url()} [${resp.status()}]`);
    }
  });

  await page.goto(`${BASE_URL}/pelea.html`, { waitUntil: 'networkidle', timeout: 15000 });
  await page.waitForTimeout(2000);

  const pxFailures = failedRequests.filter(u => u.includes('_px'));
  expect(pxFailures).toEqual([]);
});
