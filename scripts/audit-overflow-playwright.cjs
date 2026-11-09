const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.CODEX_PLAYWRIGHT_PATH || 'playwright');

const baseUrl = process.env.CASASEG_CAPTURE_URL || 'http://127.0.0.1:19031';
const captureDir = path.resolve(process.cwd(), 'docs/app-captures-redesign-2026-11-06');
const outputDir = path.resolve(process.cwd(), 'docs/overflow-audit-2026-11-09');
const manifest = JSON.parse(fs.readFileSync(path.join(captureDir, 'manifest.json'), 'utf8'));
const excluded = (name) => name === 'splash' || name.startsWith('onboarding-') || name.startsWith('wizard-step-') || name.startsWith('promo-') || name === 'profile-edit';
const routes = manifest.results.filter((item) => item.screenshot && !excluded(item.name));
const selectedNames = process.env.CASASEG_AUDIT_NAMES?.split(',').map((name) => name.trim()).filter(Boolean);
const variants = process.env.CASASEG_AUDIT_VARIANTS?.split(',').map((name) => name.trim()).filter(Boolean) || ['small-light-es', 'small-dark-fr'];
const fontScale = Number(process.env.CASASEG_AUDIT_FONT_SCALE || '1');
const outputSuffix = fontScale === 1 ? '' : `-font${Math.round(fontScale * 100)}`;
const captureAll = process.env.CASASEG_AUDIT_CAPTURE_ALL === '1';
const scrollLabel = process.env.CASASEG_AUDIT_SCROLL_LABEL;
const settings = {
  'small-light-es': { width: 320, height: 568, theme: 'light', locale: 'es' },
  'small-dark-fr': { width: 320, height: 568, theme: 'dark', locale: 'fr' },
  'regular-light-es': { width: 390, height: 844, theme: 'light', locale: 'es' },
};

async function inspect(page) {
  return page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const issues = [];
    const escape = (element) => {
      const label = element.getAttribute('aria-label') || element.textContent?.trim() || '';
      return `${element.tagName.toLowerCase()}${element.getAttribute('role') ? `[${element.getAttribute('role')}]` : ''}: ${label.replace(/\s+/g, ' ').slice(0, 75)}`;
    };
    const intentionalHorizontalScroll = (element) => {
      for (let ancestor = element.parentElement; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
        const style = getComputedStyle(ancestor);
        if (['auto', 'scroll'].includes(style.overflowX) && ancestor.scrollWidth > ancestor.clientWidth + 8) return true;
      }
      return false;
    };
    for (const element of document.querySelectorAll('body *')) {
      const rect = element.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      const style = getComputedStyle(element);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      if ((rect.right > viewport + 3 || rect.left < -3) && !intentionalHorizontalScroll(element)) {
        issues.push({ type: 'outside-viewport', element: escape(element), owner: element.closest('button,[role="button"]') ? escape(element.closest('button,[role="button"]')) : undefined, parent: element.tagName.toLowerCase() === 'path' && element.parentElement?.parentElement?.parentElement ? escape(element.parentElement.parentElement.parentElement) : undefined, left: Math.round(rect.left), right: Math.round(rect.right) });
      }
      if (element.children.length === 0 && element.textContent?.trim() && style.overflowX === 'hidden' && style.textOverflow !== 'ellipsis' && style.webkitLineClamp === 'none' && element.scrollWidth > element.clientWidth + 4) {
        issues.push({ type: 'clipped-text-x', element: escape(element), width: Math.round(element.clientWidth), required: Math.round(element.scrollWidth) });
      }
      if (element.children.length === 0 && element.textContent?.trim() && style.overflowY === 'hidden' && style.webkitLineClamp === 'none' && element.scrollHeight > element.clientHeight + 4) {
        issues.push({ type: 'clipped-text-y', element: escape(element), height: Math.round(element.clientHeight), required: Math.round(element.scrollHeight) });
      }
    }
    return { documentWidth: document.documentElement.scrollWidth, viewport, issues: issues.slice(0, 30) };
  });
}

async function applyFontScale(page, scale) {
  if (scale === 1) return;
  await page.evaluate((value) => {
    const textElements = [...document.querySelectorAll('body *')].filter((element) => element.children.length === 0 && element.textContent?.trim());
    const sizes = textElements.map((element) => ({ element, size: parseFloat(getComputedStyle(element).fontSize), lineHeight: parseFloat(getComputedStyle(element).lineHeight) }));
    for (const { element, size, lineHeight } of sizes) {
      if (Number.isFinite(size)) element.style.setProperty('font-size', `${size * value}px`, 'important');
      // React Native escala lineHeight junto al tamaño de fuente en Android.
      if (Number.isFinite(lineHeight)) element.style.setProperty('line-height', `${lineHeight * value}px`, 'important');
    }
  }, scale);
  await page.waitForTimeout(100);
}

async function main() {
  fs.mkdirSync(outputDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const results = [];
  try {
    for (const variant of variants) {
      const config = settings[variant];
      if (!config) throw new Error(`Unknown variant: ${variant}`);
      for (const item of routes.filter((route) => !selectedNames || selectedNames.includes(route.name))) {
        const context = await browser.newContext({ viewport: { width: config.width, height: config.height }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme: config.theme });
        await context.addInitScript(({ role, theme, locale }) => {
          localStorage.setItem('casaseg.onboarding.seen', 'true');
          localStorage.setItem('casaseg.theme', theme);
          localStorage.setItem('casaseg.locale', locale);
          if (role !== 'guest') localStorage.setItem('casaseg.demo-session', JSON.stringify({ id: role === 'owner' ? 'owner-elena' : `demo-${role}`, name: role === 'owner' ? 'Elena' : 'Aron', email: `${role}@casaseg.app`, role }));
        }, { role: item.role, theme: config.theme, locale: config.locale });
        const page = await context.newPage();
        const result = { name: item.name, role: item.role, route: item.route, variant };
        const pageErrors = [];
        page.on('pageerror', (error) => pageErrors.push(error.message));
        try {
          await page.goto(new URL(item.route, baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 60000 });
          await page.waitForFunction(() => document.body.innerText.trim().length > 15, undefined, { timeout: 15000 }).catch(() => undefined);
          await page.waitForTimeout(550);
          await page.evaluate(() => document.fonts?.ready).catch(() => undefined);
          await applyFontScale(page, fontScale);
          Object.assign(result, await inspect(page));
          result.pageErrors = pageErrors.slice(0, 3);
          if (result.documentWidth > config.width + 3 || result.issues.length || pageErrors.length || captureAll) {
            if (scrollLabel) await page.getByText(scrollLabel, { exact: true }).last().evaluate((element) => element.scrollIntoView({ block: 'center' })).catch(() => undefined);
            result.screenshot = `${item.name}-${variant}${outputSuffix}.png`;
            await page.screenshot({ path: path.join(outputDir, result.screenshot), timeout: 20000 });
          }
        } catch (error) { result.error = String(error); }
        results.push(result);
        if (result.error || result.issues?.length || result.documentWidth > config.width + 3) console.log(JSON.stringify(result));
        await context.close();
      }
      console.log(`${variant}: ${results.filter((result) => result.variant === variant).length} routes`);
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(outputDir, `results${outputSuffix}${selectedNames ? '-selected' : ''}.json`), JSON.stringify(results, null, 2));
  console.log(`Audited ${results.length}; issues=${results.filter((result) => result.issues?.length).length}; errors=${results.filter((result) => result.error || result.pageErrors?.length).length}`);
}

if (require.main === module) main().catch((error) => { console.error(error); process.exitCode = 1; });

module.exports = { inspect, applyFontScale };
