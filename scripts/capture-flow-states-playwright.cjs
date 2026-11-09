const fs = require('node:fs');
const path = require('node:path');

const { chromium } = require(process.env.CODEX_PLAYWRIGHT_PATH || 'playwright');
const baseUrl = process.env.CASASEG_CAPTURE_URL || 'http://127.0.0.1:19031';
const outputDir = path.resolve(process.cwd(), process.env.CASASEG_CAPTURE_DIR || 'docs/app-captures-2026-11-06');
const viewport = { width: 390, height: 844 };

function account(role) {
  return { id: role === 'owner' ? 'owner-elena' : `demo-${role}`, name: role === 'owner' ? 'Elena' : 'Aron', email: `${role}@casaseg.app`, role };
}

async function contextFor(browser, role, draftStep) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: 'light' });
  await context.addInitScript(({ user, step }) => {
    localStorage.setItem('casaseg.onboarding.seen', 'true');
    if (user) localStorage.setItem('casaseg.demo-session', JSON.stringify(user));
    if (Number.isInteger(step)) {
      localStorage.setItem('casaseg.property-draft', JSON.stringify({ version: 0, state: {
        step,
        title: 'Apartamento de prueba en Malabo',
        description: 'Vivienda luminosa con dos habitaciones y servicios cercanos.',
        location: 'Malabo II · Malabo',
        coordinates: { latitude: 3.7504, longitude: 8.7371 },
        price: '1200000', priceType: 'per_month',
        serviceFeeAmount: '0', cleaningFeeAmount: '0', taxAmount: '0', securityDepositAmount: '0', electricityFeeAmount: '0', waterFeeAmount: '0',
        bedrooms: '2', bathrooms: '2', amenities: [], images: [],
      } }));
    }
  }, { user: role === 'guest' ? null : account(role), step: draftStep });
  return context;
}

async function captureWizard(browser, results) {
  const names = ['basic', 'location', 'price', 'features', 'amenities', 'photos', 'preview', 'publication'];
  for (let step = 0; step < names.length; step++) {
    const context = await contextFor(browser, 'owner', step);
    const page = await context.newPage();
    const name = `wizard-step-${String(step + 1).padStart(2, '0')}-${names[step]}`;
    const result = { role: 'owner', name, route: '/owner/property/create', state: `step ${step + 1} of 8` };
    try {
      await page.goto(new URL(result.route, baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.getByText(`Paso ${step + 1} de 8`).waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForTimeout(1700);
      result.finalUrl = page.url();
      result.screenshot = `${name}.png`;
      await page.screenshot({ path: path.join(outputDir, result.screenshot), fullPage: true });
      const unexpected = await page.getByText(/Unexpected text node/).count();
      if (unexpected) result.error = 'React Native Web text node warning';
    } catch (error) {
      result.error = String(error);
    } finally {
      results.push(result);
      await context.close();
    }
    console.log(JSON.stringify({ name, screenshot: result.screenshot, error: result.error }));
  }
}

async function captureProfileEdit(browser, results) {
  const context = await contextFor(browser, 'client');
  const page = await context.newPage();
  const result = { role: 'client', name: 'profile-edit', route: '/profile', state: 'edit personal information' };
  try {
    await page.goto(new URL('/profile', baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.getByRole('button', { name: 'Editar perfil' }).waitFor({ state: 'visible', timeout: 20000 });
    await page.getByRole('button', { name: 'Editar perfil' }).click();
    await page.waitForTimeout(800);
    result.finalUrl = page.url();
    result.screenshot = 'profile-edit.png';
    await page.screenshot({ path: path.join(outputDir, result.screenshot), fullPage: true });
  } catch (error) {
    result.error = String(error);
  } finally {
    results.push(result);
    await context.close();
  }
  console.log(JSON.stringify({ name: result.name, screenshot: result.screenshot, error: result.error }));
}

async function capturePromos(browser, results) {
  for (const [role, title, index] of [
    ['guest', 'Publica tu vivienda', 2],
    ['owner', 'Destaca tu vivienda', 2],
    ['guest', 'Busca en el mapa', 4],
    ['guest', '¿Tienes dudas?', 5],
  ]) {
    const context = await contextFor(browser, role);
    const page = await context.newPage();
    const name = `promo-${title === 'Publica tu vivienda' ? 'publish' : title === 'Destaca tu vivienda' ? 'feature' : title === 'Busca en el mapa' ? 'map' : 'help'}`;
    const result = { role, name, route: '/explore', state: title };
    try {
      await page.goto(new URL('/explore', baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.getByText('Ofertas y novedades').waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForTimeout(1200);
      await page.evaluate((position) => {
        const candidates = [...document.querySelectorAll('*')].filter((element) => element.scrollWidth - element.clientWidth > 500 && element.clientHeight >= 140 && element.clientHeight <= 300);
        candidates.sort((a, b) => (b.scrollWidth - b.clientWidth) - (a.scrollWidth - a.clientWidth));
        if (candidates[0]) candidates[0].scrollLeft = position * 334;
      }, index);
      await page.waitForTimeout(750);
      const card = page.getByRole('button', { name: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }).first();
      await card.scrollIntoViewIfNeeded({ timeout: 5000 });
      await page.waitForTimeout(450);
      result.finalUrl = page.url();
      result.screenshot = `${name}.png`;
      await card.screenshot({ path: path.join(outputDir, result.screenshot), timeout: 10000 });
    } catch (error) {
      result.error = String(error);
    } finally {
      results.push(result);
      await context.close();
    }
    console.log(JSON.stringify({ name, screenshot: result.screenshot, error: result.error }));
  }
}

async function main() {
  fs.mkdirSync(outputDir, { recursive: true });
  const manifestPath = path.join(outputDir, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const previous = manifest.results.filter((item) => !item.name.startsWith('wizard-step-') && item.name !== 'profile-edit' && !item.name.startsWith('promo-'));
  const extras = [];
  const browser = await chromium.launch({ headless: true, timeout: 30000 });
  try {
    await captureWizard(browser, extras);
    await captureProfileEdit(browser, extras);
    await capturePromos(browser, extras);
  } finally {
    await browser.close();
  }
  manifest.results = [...previous, ...extras];
  manifest.generatedAt = new Date().toISOString();
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  const readmePath = path.join(outputDir, 'README.md');
  const baseReadme = fs.readFileSync(readmePath, 'utf8').split('\n## Estados adicionales')[0];
  const lines = [baseReadme, '', '## Estados adicionales', '', '| Rol | Estado | Captura | Resultado |', '| --- | --- | --- | --- |', ...extras.map((item) => `| ${item.role} | ${item.name} | ${item.screenshot ? `[${item.screenshot}](./${item.screenshot})` : '—'} | ${item.error ? item.error.split('\n')[0].replaceAll('|', '/') : 'OK'} |`), ''];
  fs.writeFileSync(readmePath, lines.join('\n'));
  console.log(`Saved ${extras.filter((item) => item.screenshot).length} additional states to ${outputDir}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
