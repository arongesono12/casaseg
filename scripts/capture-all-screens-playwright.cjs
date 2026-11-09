const fs = require('node:fs');
const path = require('node:path');

const { chromium } = require(process.env.CODEX_PLAYWRIGHT_PATH || 'playwright');
const baseUrl = process.env.CASASEG_CAPTURE_URL || 'http://127.0.0.1:19031';
const outputDir = path.resolve(process.cwd(), process.env.CASASEG_CAPTURE_DIR || 'docs/app-captures-2026-11-06');
const viewport = { width: 390, height: 844 };
const captureNames = process.env.CASASEG_CAPTURE_NAMES?.split(',').map((name) => name.trim()).filter(Boolean);

const routes = [
  ['guest', 'explore', '/explore'],
  ['guest', 'map', '/map'],
  ['guest', 'property', '/property/malabo-modern-1'],
  ['guest', 'property-valuation', '/property/valuation/malabo-modern-1'],
  ['guest', 'contact', '/contact'],
  ['guest', 'legal-help', '/legal/help'],
  ['guest', 'legal-privacy', '/legal/privacy'],
  ['guest', 'legal-terms', '/legal/terms'],
  ['guest', 'login', '/login'],
  ['guest', 'register', '/register'],
  ['guest', 'forgot-password', '/forgot-password'],
  ['guest', 'verify', '/verify'],
  ['guest', 'reset-password', '/reset-password'],
  ['guest', 'auth-callback', '/auth/callback'],
  ['guest', 'not-found', '/ruta-inexistente'],
  ['client', 'saved', '/saved'],
  ['client', 'messages', '/messages'],
  ['client', 'profile', '/profile'],
  ['client', 'profile-activity', '/profile?tab=activity'],
  ['client', 'profile-contracts', '/profile?tab=contracts'],
  ['client', 'profile-payments', '/profile?tab=payments'],
  ['client', 'profile-settings', '/profile?tab=settings'],
  ['client', 'settings', '/settings'],
  ['client', 'notifications', '/notifications'],
  ['client', 'visits', '/visits'],
  ['client', 'visit-property', '/visit/malabo-modern-1'],
  ['client', 'become-owner', '/become-owner'],
  ['client', 'wallet-link', '/wallet-link'],
  ['client', 'payment-success', '/payment/success'],
  ['client', 'payment-failed', '/payment/failed'],
  ['client', 'chat', '/chat/demo-conversation'],
  ['client', 'encounters', '/encounters/demo-conversation'],
  ['client', 'public-user', '/users/owner-elena'],
  ['owner', 'profile-owner', '/profile'],
  ['owner', 'owner-home', '/owner'],
  ['owner', 'owner-properties', '/owner/properties'],
  ['owner', 'owner-property-create', '/owner/property/create'],
  ['owner', 'owner-property-edit', '/owner/property/malabo-modern-1'],
  ['owner', 'owner-property-ownership', '/owner/property/ownership/malabo-modern-1'],
  ['owner', 'owner-contract-template', '/owner/contract-template/malabo-modern-1'],
  ['owner', 'owner-requests', '/owner/requests'],
  ['owner', 'owner-contracts', '/owner/contracts'],
  ['owner', 'owner-payments', '/owner/payments'],
  ['owner', 'owner-subscription', '/owner/subscription'],
  ['owner', 'owner-traveler-report', '/owner/traveler-report/demo-contract'],
  ['admin', 'profile-admin', '/profile'],
  ['admin', 'admin-home', '/admin'],
  ['admin', 'admin-bank-transfers', '/admin/bank-transfers'],
  ['admin', 'admin-owner-requests', '/admin/owner-requests'],
  ['admin', 'admin-ownership', '/admin/ownership'],
  ['admin', 'admin-properties', '/admin/properties'],
  ['admin', 'admin-users', '/admin/users'],
];

function demoUser(role) {
  return {
    id: role === 'owner' ? 'owner-elena' : `demo-${role}`,
    name: role === 'owner' ? 'Elena' : 'Aron',
    email: `${role}@casaseg.app`,
    role,
  };
}

async function createContext(browser, role) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'light' });
  await context.addInitScript((user) => {
    localStorage.setItem('casaseg.onboarding.seen', 'true');
    if (user) localStorage.setItem('casaseg.demo-session', JSON.stringify(user));
    else localStorage.removeItem('casaseg.demo-session');
  }, role === 'guest' ? null : demoUser(role));
  return context;
}

async function captureOnboarding(browser, results) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'light' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  try {
    await page.goto(new URL('/onboarding', baseUrl).href, { waitUntil: 'commit', timeout: 60000 });
    await page.waitForFunction(() => document.body.innerText.includes('Conectando hogares en Guinea Ecuatorial'), undefined, { timeout: 30000 });
    await page.screenshot({ path: path.join(outputDir, '00-splash.png') });
    results.push({ role: 'guest', name: 'splash', route: '/onboarding', finalUrl: page.url(), screenshot: '00-splash.png', errors: errors.slice(0, 3) });
    await page.waitForTimeout(1800);
    for (let slide = 1; slide <= 3; slide++) {
      const filename = `0${slide}-onboarding-${slide}.png`;
      await page.screenshot({ path: path.join(outputDir, filename) });
      results.push({ role: 'guest', name: `onboarding-${slide}`, route: '/onboarding', finalUrl: page.url(), screenshot: filename, errors: errors.slice(0, 3) });
      if (slide < 3) {
        const next = page.getByRole('button', { name: /siguiente|continuar|next/i }).first();
        if (await next.count()) await next.click();
        else await page.mouse.wheel(400, 0);
        await page.waitForTimeout(1200);
      }
    }
  } catch (error) {
    results.push({ role: 'guest', name: 'onboarding', route: '/onboarding', error: String(error) });
  } finally {
    await context.close();
  }
}

async function captureRoute(context, role, name, route) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const result = { role, name, route };
  try {
    const response = await page.goto(new URL(route, baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForFunction(() => document.body.innerText.trim().length > 15, undefined, { timeout: 20000 }).catch(() => undefined);
    await page.waitForTimeout(900);
    await page.evaluate(() => document.fonts?.ready).catch(() => undefined);
    result.httpStatus = response?.status();
    result.finalUrl = page.url();
    result.title = await page.title();
    const top = `${name}.png`;
    await page.screenshot({ path: path.join(outputDir, top), fullPage: true, timeout: 20000 });
    result.screenshot = top;
    const scroll = await page.evaluate(() => {
      const candidates = [document.scrollingElement, ...document.querySelectorAll('*')].filter(Boolean);
      const target = candidates.reduce((best, element) => {
        const distance = element.scrollHeight - element.clientHeight;
        return distance > best.distance && element.clientWidth >= 250 ? { element, distance } : best;
      }, { element: null, distance: 0 });
      if (target.element && target.distance > 180) {
        target.element.scrollTop = target.distance;
        return target.distance;
      }
      return 0;
    });
    if (scroll > 180) {
      await page.waitForTimeout(200);
      const bottom = `${name}-bottom.png`;
      await page.screenshot({ path: path.join(outputDir, bottom), timeout: 20000 });
      result.bottomScreenshot = bottom;
    }
    result.documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    result.viewportWidth = viewport.width;
    result.errors = errors.slice(0, 3);
  } catch (error) {
    result.error = String(error);
    try {
      const filename = `${name}-error.png`;
      await page.screenshot({ path: path.join(outputDir, filename), timeout: 10000 });
      result.screenshot = filename;
    } catch { /* Browser may already have closed. */ }
  } finally {
    await page.close();
  }
  return result;
}

async function main() {
  fs.mkdirSync(outputDir, { recursive: true });
  const manifestPath = path.join(outputDir, 'manifest.json');
  const retainedResults = captureNames && fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')).results
    : [];
  const browser = await chromium.launch({ headless: true, timeout: 30000 });
  const results = [];
  const onboardingOnly = process.argv.includes('--onboarding-only');
  try {
    await captureOnboarding(browser, results);
    if (onboardingOnly) {
      const previous = JSON.parse(fs.readFileSync(path.join(outputDir, 'manifest.json'), 'utf8')).results;
      results.push(...previous.filter((item) => item.name !== 'splash' && item.name !== 'onboarding' && !item.name.startsWith('onboarding-')));
    }
    for (const role of onboardingOnly ? [] : ['guest', 'client', 'owner', 'admin']) {
      const context = await createContext(browser, role);
      for (const [, name, route] of routes.filter(([candidate, name]) => candidate === role && (!captureNames || captureNames.includes(name)))) {
        const result = await captureRoute(context, role, name, route);
        results.push(result);
        console.log(JSON.stringify({ name, finalUrl: result.finalUrl, error: result.error, errors: result.errors }));
        fs.writeFileSync(path.join(outputDir, 'manifest.json'), JSON.stringify({ baseUrl, viewport, generatedAt: new Date().toISOString(), results }, null, 2));
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
  if (retainedResults.length) {
    const captured = new Set(results.map((item) => `${item.role}:${item.name}`));
    results.push(...retainedResults.filter((item) => item.name !== 'onboarding' && !captured.has(`${item.role}:${item.name}`)));
  }
  fs.writeFileSync(manifestPath, JSON.stringify({ baseUrl, viewport, generatedAt: new Date().toISOString(), results }, null, 2));
  const lines = [
    '# Capturas de pantallas con Playwright',
    '',
    `Fecha: ${new Date().toISOString()}. Viewport: ${viewport.width} × ${viewport.height}.`,
    '',
    'Se capturó la versión web de Expo en Chromium. El splash mostrado es el splash React del onboarding; el splash nativo del sistema operativo no está disponible en Playwright.',
    'Los roles usan las cuentas demo incorporadas en la aplicación. Las rutas con datos de servidor ausentes muestran su estado real de carga, vacío o error.',
    'Las fotografías remotas de viviendas pueden aparecer como fondos de reserva porque el entorno de captura no tuvo acceso a sus servidores de imágenes. Las cuatro imágenes locales del carrusel están capturadas por separado.',
    '',
    '| Rol | Pantalla | Ruta | URL final | Capturas | Errores |',
    '| --- | --- | --- | --- | --- | --- |',
    ...results.map((item) => `| ${item.role} | ${item.name} | \`${item.route}\` | \`${item.finalUrl ? new URL(item.finalUrl).pathname : '—'}\` | ${[item.screenshot, item.bottomScreenshot].filter(Boolean).map((file) => `[${file}](./${file})`).join(', ') || '—'} | ${item.error ? item.error.split('\n')[0].replaceAll('|', '/') : (item.errors || []).length} |`),
    '',
    'El detalle de respuestas, desbordes horizontales y errores de JavaScript está en [manifest.json](./manifest.json).',
  ];
  fs.writeFileSync(path.join(outputDir, 'README.md'), lines.join('\n'));
  console.log(`Saved ${results.filter((item) => item.screenshot).length} screen captures to ${outputDir}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
