const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.CODEX_PLAYWRIGHT_PATH || 'playwright');

function contrast(foreground, background) {
  const channel = (value) => {
    const unit = value / 255;
    return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (color) => {
    const values = color.match(/\d+/g).slice(0, 3).map(Number).map(channel);
    return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
  };
  const [high, low] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const outputDir = path.resolve(process.cwd(), 'docs/app-captures-redesign-2026-11-06');
  fs.mkdirSync(outputDir, { recursive: true });
  try {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: theme, isMobile: true, hasTouch: true });
      await context.addInitScript((mode) => {
        localStorage.setItem('casaseg.onboarding.seen', 'true');
        localStorage.setItem('casaseg.theme', mode);
      }, theme);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('http://127.0.0.1:19031/explore', { waitUntil: 'domcontentloaded', timeout: 60000 });
      const card = page.getByRole('button', { name: /Apartamento moderno en Malabo/ }).last();
      await card.waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForTimeout(500);
      const colors = await card.evaluate((element) => {
        const title = [...element.querySelectorAll('*')].find((child) => child.textContent?.trim() === 'Apartamento moderno en Malabo' && child.children.length === 0);
        return { text: title ? getComputedStyle(title).color : null, surface: getComputedStyle(element.parentElement).backgroundColor };
      });
      const ratio = colors.text && contrast(colors.text, colors.surface);
      if (errors.length || !ratio || ratio < 4.5) throw new Error(`${theme}: ${JSON.stringify({ colors, ratio, errors })}`);
      await page.screenshot({ path: path.join(outputDir, `explore-${theme}-theme.png`), timeout: 20000 });
      await card.evaluate((element) => element.scrollIntoView({ block: 'start' }));
      await page.waitForTimeout(150);
      await card.screenshot({ path: path.join(outputDir, `property-card-${theme}-theme.png`), timeout: 20000 });
      console.log(JSON.stringify({ theme, colors, contrast: Number(ratio.toFixed(2)), errors }));
      await context.close();
    }
  } finally { await browser.close(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
