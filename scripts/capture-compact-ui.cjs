const fs = require('node:fs');
const path = require('node:path');
const transient = (process.env.PATH || '').split(path.delimiter)
  .map((entry) => path.resolve(entry, '..', 'playwright'))
  .find((entry) => fs.existsSync(path.join(entry, 'package.json')));
const { chromium } = require(process.env.CODEX_PLAYWRIGHT_PATH || transient || 'playwright');
const baseUrl = process.env.CASASEG_CAPTURE_URL || 'http://127.0.0.1:19031';
const output = path.resolve('docs/compact-ui-preview');
fs.mkdirSync(output, { recursive: true });

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const results = [];
  try {
    for (const [name, route, width, colorScheme] of [
      ['explore', '/explore', 390, 'light'],
      ['settings-small-dark', '/settings', 320, 'dark'],
      ['contact-small', '/contact', 320, 'light'],
      ['legal-help', '/legal/help', 390, 'light'],
    ]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, colorScheme });
      await context.addInitScript(() => localStorage.setItem('casaseg.onboarding.seen', 'true'));
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const record = { name, route, width, colorScheme, errors };
      try {
        console.log(`Opening ${name}`);
        await page.goto(new URL(route, baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 180000 });
        await page.waitForFunction(() => document.body.innerText.trim().length > 20, undefined, { timeout: 45000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(2000);
        await page.screenshot({ path: path.join(output, `${name}.png`) });
        record.horizontalOverflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) > innerWidth + 1);
        record.finalPath = new URL(page.url()).pathname;
        console.log(JSON.stringify(record));
        if (name === 'explore') {
          await page.getByRole('button', { name: /filtros|filters|filtres/i }).first().click();
          await page.waitForTimeout(500);
          await page.screenshot({ path: path.join(output, 'filters.png') });
          await page.getByRole('button', { name: /cancelar|cancel|annuler/i }).last().click();
          await page.getByRole('button', { name: /^(menú|menu)$/i }).first().click();
          await page.waitForTimeout(500);
          await page.screenshot({ path: path.join(output, 'menu.png') });
        }
      } catch (error) {
        record.failure = String(error);
        await page.screenshot({ path: path.join(output, `${name}-failure.png`) }).catch(() => {});
        console.log(JSON.stringify(record));
      }
      results.push(record);
      await context.close();
    }
  } finally {
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(results, null, 2));
    await browser.close();
  }
  if (results.some((result) => result.failure || result.horizontalOverflow || result.errors.length)) process.exitCode = 1;
})();
