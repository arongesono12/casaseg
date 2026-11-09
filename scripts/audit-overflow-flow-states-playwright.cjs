const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.CODEX_PLAYWRIGHT_PATH || 'playwright');
const { applyFontScale, inspect } = require('./audit-overflow-playwright.cjs');

const outputDir = path.resolve(process.cwd(), 'docs/overflow-audit-2026-11-09');
const baseUrl = process.env.CASASEG_CAPTURE_URL || 'http://127.0.0.1:19031';
const only = process.env.CASASEG_FLOW_ONLY?.split(',').map((name) => name.trim()).filter(Boolean);
const fontScale = Number(process.env.CASASEG_AUDIT_FONT_SCALE || '1');
const outputSuffix = fontScale === 1 ? '' : `-font${Math.round(fontScale * 100)}`;
const variants = [
  { name: 'small-light-es', locale: 'es', theme: 'light' },
  { name: 'small-dark-fr', locale: 'fr', theme: 'dark' },
];

function draft(step) {
  return { version: 0, state: {
    step, title: 'Apartamento de prueba en Malabo', description: 'Vivienda luminosa con dos habitaciones y servicios cercanos.',
    location: 'Malabo II · Malabo', coordinates: { latitude: 3.7504, longitude: 8.7371 },
    price: '1200000', priceType: 'per_month', serviceFeeAmount: '0', cleaningFeeAmount: '0', taxAmount: '0',
    securityDepositAmount: '0', electricityFeeAmount: '0', waterFeeAmount: '0', bedrooms: '2', bathrooms: '2', amenities: [], images: [],
  } };
}

async function contextFor(browser, variant, role, step) {
  const context = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, colorScheme: variant.theme });
  await context.addInitScript(({ locale, theme, role, initialDraft }) => {
    localStorage.setItem('casaseg.locale', locale);
    localStorage.setItem('casaseg.theme', theme);
    localStorage.setItem('casaseg.onboarding.seen', 'true');
    if (role !== 'guest') localStorage.setItem('casaseg.demo-session', JSON.stringify({ id: role === 'owner' ? 'owner-elena' : `demo-${role}`, name: role === 'owner' ? 'Elena' : 'Aron', email: `${role}@casaseg.app`, role }));
    if (initialDraft) localStorage.setItem('casaseg.property-draft', JSON.stringify(initialDraft));
  }, { locale: variant.locale, theme: variant.theme, role, initialDraft: Number.isInteger(step) ? draft(step) : null });
  return context;
}

async function record(page, name, variant, results) {
  const result = { name, variant: variant.name };
  try {
    await page.waitForTimeout(650);
    await applyFontScale(page, fontScale);
    Object.assign(result, await inspect(page));
    result.screenshot = `${name}-${variant.name}${outputSuffix}.png`;
    await page.screenshot({ path: path.join(outputDir, result.screenshot), timeout: 20000 });
  } catch (error) { result.error = String(error); }
  results.push(result);
  if (result.error || result.issues?.length || result.documentWidth > 323) console.log(JSON.stringify(result));
}

async function main() {
  fs.mkdirSync(outputDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const results = [];
  try {
    for (const variant of variants) {
      if (!only || only.some((name) => name.startsWith('onboarding-'))) {
        const onboardingContext = await contextFor(browser, variant, 'guest');
        const onboarding = await onboardingContext.newPage();
        try {
          await onboarding.goto(new URL('/onboarding', baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 60000 });
          await onboarding.waitForTimeout(1900);
          for (let slide = 1; slide <= 3; slide++) {
            if (!only || only.includes(`onboarding-${slide}`)) await record(onboarding, `onboarding-${slide}`, variant, results);
            if (slide < 3) {
              const button = onboarding.getByRole('button', { name: /siguiente|continuer|next|suivant/i }).first();
              if (await button.count()) await button.click();
            }
          }
        } finally { await onboardingContext.close(); }
      }

      for (let step = 0; step < 8; step++) {
        if (only && !only.includes(`wizard-step-${step + 1}`)) continue;
        const context = await contextFor(browser, variant, 'owner', step);
        const page = await context.newPage();
        try {
          await page.goto(new URL('/owner/property/create', baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 60000 });
          await record(page, `wizard-step-${step + 1}`, variant, results);
        } finally { await context.close(); }
      }

      if (!only || only.includes('profile-edit')) {
        const context = await contextFor(browser, variant, 'client');
        const page = await context.newPage();
        try {
          await page.goto(new URL('/profile', baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 60000 });
          const button = page.getByRole('button', { name: /editar perfil|modifier le profil|edit profile/i }).first();
          await button.waitFor({ state: 'visible', timeout: 15000 });
          await button.click();
          await record(page, 'profile-edit', variant, results);
        } catch (error) { results.push({ name: 'profile-edit', variant: variant.name, error: String(error) }); }
        finally { await context.close(); }
      }
      console.log(`${variant.name}: ${results.filter((result) => result.variant === variant.name).length} flow states`);
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(outputDir, `flow-results${outputSuffix}${only ? '-selected' : ''}.json`), JSON.stringify(results, null, 2));
  console.log(`Audited ${results.length} flow states; issues=${results.filter((result) => result.issues?.length).length}; errors=${results.filter((result) => result.error).length}`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
