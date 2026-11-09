const fs = require('node:fs');
const path = require('node:path');

const { chromium } = require(process.env.CODEX_PLAYWRIGHT_PATH || 'playwright');
const baseUrl = process.env.CASASEG_CAPTURE_URL || 'http://127.0.0.1:19031';
const captureDir = path.resolve(process.cwd(), process.env.CASASEG_CAPTURE_DIR || 'docs/app-captures-redesign-2026-11-06');
const manifest = JSON.parse(fs.readFileSync(path.join(captureDir, 'manifest.json'), 'utf8'));
const auditNames = process.env.CASASEG_AUDIT_NAMES?.split(',').map((name) => name.trim()).filter(Boolean);
const routes = manifest.results.filter((item) => item.screenshot && item.name !== 'splash' && !item.name.startsWith('onboarding-') && !item.name.startsWith('wizard-step-') && !item.name.startsWith('promo-') && item.name !== 'profile-edit' && (!auditNames || auditNames.includes(item.name)));
const selected = new Set(['explore', 'login', 'profile', 'profile-owner', 'profile-admin', 'profile-payments', 'owner-home', 'owner-payments', 'become-owner', 'notifications']);

async function main() {
  const browser = await chromium.launch({ headless: true });
  const results = [];
  try {
    for (const item of routes) {
      const context = await browser.newContext({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
      await context.addInitScript((role) => {
        localStorage.setItem('casaseg.onboarding.seen', 'true');
        if (role !== 'guest') localStorage.setItem('casaseg.demo-session', JSON.stringify({ id: role === 'owner' ? 'owner-elena' : `demo-${role}`, name: role === 'owner' ? 'Elena' : 'Aron', email: `${role}@casaseg.app`, role }));
      }, item.role);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const result = { name: item.name, role: item.role, route: item.route };
      try {
        await page.goto(new URL(item.route, baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.waitForFunction(() => document.body.innerText.trim().length > 15, undefined, { timeout: 15000 }).catch(() => undefined);
        await page.waitForTimeout(1400);
        result.documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        result.viewportWidth = 320;
        result.errors = errors.slice(0, 3);
        if (selected.has(item.name) || result.documentWidth > 320 || errors.length) {
          result.screenshot = `${item.name}-320.png`;
          await page.screenshot({ path: path.join(captureDir, result.screenshot), timeout: 30000 });
        }
      } catch (error) { result.error = String(error); }
      results.push(result);
      console.log(JSON.stringify(result));
      await context.close();
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(captureDir, auditNames ? 'mobile-320-audit-selected.json' : 'mobile-320-audit.json'), JSON.stringify(results, null, 2));
  console.log(`Audited ${results.length} screens; overflow=${results.filter((item) => item.documentWidth > 320).length}; errors=${results.filter((item) => item.error || item.errors?.length).length}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
