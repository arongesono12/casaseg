const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.CODEX_PLAYWRIGHT_PATH || 'playwright');

async function main() {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const file = pathToFileURL(path.resolve(process.cwd(), 'docs/redesign-comparison-2026-11-07/index.html')).href;
    await page.goto(file);
    const first = await page.locator('#count').innerText();
    if (first !== '1 / 69 pantallas') throw new Error(`Contador inicial inesperado: ${first}`);
    const loaded = await page.locator('.screen img').evaluateAll((images) => images.every((image) => image.complete && image.naturalWidth > 0));
    if (!loaded) throw new Error('Las imágenes de la primera comparación no cargaron');
    await page.locator('#next').click();
    const second = await page.locator('#count').innerText();
    if (second !== '2 / 69 pantallas') throw new Error(`La navegación falló: ${second}`);
    await page.locator('#role').selectOption('owner');
    const owner = await page.locator('#count').innerText();
    if (!owner.includes('pantallas') || owner.startsWith('0 ')) throw new Error(`El filtro falló: ${owner}`);
    console.log(JSON.stringify({ first, second, owner, loaded }));
  } finally { await browser.close(); }
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
