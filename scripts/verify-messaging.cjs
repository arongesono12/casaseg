const fs = require('node:fs');
const path = require('node:path');
const transient = (process.env.PATH || '').split(path.delimiter).map((entry) => path.resolve(entry, '..', 'playwright')).find((entry) => fs.existsSync(path.join(entry, 'package.json')));
const { chromium } = require(transient || 'playwright');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  fs.mkdirSync('docs/messaging-preview', { recursive: true });
  try {
    for (const [width, colorScheme] of [[390, 'light'], [320, 'dark']]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, colorScheme });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('http://127.0.0.1:19031/messaging-preview', { waitUntil: 'domcontentloaded', timeout: 180000 });
      await page.getByRole('button', { name: 'Ver conversación de prueba' }).waitFor({ timeout: 60000 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `docs/messaging-preview/inbox-${width}.png` });
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error('Horizontal overflow in inbox');
      const row = page.getByRole('button', { name: /Elena Martínez/ }).first();
      const box = await row.boundingBox();
      await page.mouse.move(box.x + box.width - 12, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(50, box.y + box.height / 2, { steps: 15 });
      await page.mouse.up();
      await page.getByRole('button', { name: 'Archivar', exact: true }).first().waitFor({ timeout: 5000 });
      await page.waitForTimeout(350);
      await page.screenshot({ path: `docs/messaging-preview/actions-${width}.png` });
      await page.getByRole('button', { name: 'Archivar', exact: true }).first().click();
      await page.getByRole('button', { name: 'Archivados: 2', exact: true }).click();
      await page.getByRole('button', { name: /Elena Martínez/ }).first().waitFor();
      await page.getByRole('button', { name: 'Volver a recientes', exact: true }).click();
      await page.getByRole('button', { name: 'Ver conversación de prueba' }).click();
      const send = page.getByRole('button', { name: /enviar mensaje|send message/i });
      if (await send.isEnabled()) throw new Error('Empty message enabled');
      await page.getByRole('textbox').fill('¿Podemos visitar mañana?');
      await page.screenshot({ path: `docs/messaging-preview/chat-${width}.png` });
      await send.click();
      if (await page.getByRole('textbox').inputValue() !== '') throw new Error('Composer did not clear');
      if (await send.isEnabled()) throw new Error('Send stayed enabled after clearing');
      await page.getByRole('button', { name: 'Solicitar visita', exact: true }).click();
      await page.getByText('Visita seleccionada', { exact: true }).waitFor();
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error('Horizontal overflow in chat');
      if (errors.length) throw new Error(errors.join('\n'));
      console.log(`${width}px ${colorScheme}: archive/restore navigation, swipe actions, composer and visit shortcut passed; no overflow or runtime errors`);
      await context.close();
    }
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exitCode = 1; });
