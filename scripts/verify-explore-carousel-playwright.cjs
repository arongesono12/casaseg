const { chromium } = require(process.env.CODEX_PLAYWRIGHT_PATH || 'playwright');

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await context.addInitScript(() => localStorage.setItem('casaseg.onboarding.seen', 'true'));
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('http://127.0.0.1:19031/explore', { waitUntil: 'domcontentloaded' });
    await page.getByText('Ofertas y novedades').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /Publica tu vivienda/ }).waitFor({ state: 'attached' });
    const readState = () => page.evaluate(() => {
      const heading = [...document.querySelectorAll('*')].find((element) => element.children.length === 0 && element.textContent?.trim() === 'Ofertas y novedades');
      const section = heading?.parentElement;
      return [...(section?.querySelectorAll('*') || [])]
        .filter((element) => element.scrollWidth - element.clientWidth > 100)
        .map((element) => ({ tag: element.tagName, scrollLeft: element.scrollLeft, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth, overflowX: getComputedStyle(element).overflowX }));
    });
    const browserState = await page.evaluate(() => ({ visibility: document.visibilityState, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches }));
    const before = await readState();
    await page.waitForTimeout(6200);
    const after = await readState();
    if (errors.length) throw new Error(`Errores de página: ${errors.join('; ')}`);
    if (!before.length || !after.length || after.every((item, index) => item.scrollLeft <= (before[index]?.scrollLeft ?? 0))) throw new Error(`El carrusel no avanzó automáticamente: ${JSON.stringify({ browserState, before, after })}`);
    console.log(JSON.stringify({ browserState, before, after, errors }));
  } finally { await browser.close(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
