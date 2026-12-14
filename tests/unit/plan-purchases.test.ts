import { describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const platform = { OS: 'android', Version: 34 };
const opened: string[] = [];
mock.module('react-native', () => ({ Platform: platform }));
mock.module('expo-web-browser', () => ({ openBrowserAsync: async (url: string) => { opened.push(url); return { type: 'opened' }; } }));

const server: { reply: () => Promise<Record<string, unknown>> } = { reply: async () => ({}) };
mock.module('@/features/payments/payments.api', () => ({ invokePaymentFunction: () => server.reply() }));

type PlanPurchases = { planPurchasesEnabled: boolean; openPlanWebsite: (page: 'onboarding' | 'manage') => Promise<void> };
const read = (file: string) => readFileSync(join(import.meta.dir, '../../src', file), 'utf8');

async function loadOn(os: string): Promise<PlanPurchases> {
  platform.OS = os;
  const specifier = `../../src/features/owner/plan-purchases.ts?os=${os}`;
  const module = (await import(specifier)) as PlanPurchases;
  platform.OS = 'android';
  return module;
}

describe('planes de propietario', () => {
  test('el formulario de compra solo existe en la web', async () => {
    expect((await loadOn('web')).planPurchasesEnabled).toBe(true);
    expect((await loadOn('android')).planPurchasesEnabled).toBe(false);
    expect((await loadOn('ios')).planPurchasesEnabled).toBe(false);
  });

  test('la app entra en la web con el enlace de un solo uso', async () => {
    const { openPlanWebsite } = await loadOn('android');
    opened.length = 0;
    server.reply = async () => ({ url: 'https://casaseg.com/app-session#t=abc&page=onboarding' });
    await openPlanWebsite('onboarding');
    expect(opened).toEqual(['https://casaseg.com/app-session#t=abc&page=onboarding']);
  });

  test('sin enlace válido abre la página normal para no bloquear el pago', async () => {
    const { openPlanWebsite } = await loadOn('android');
    opened.length = 0;
    server.reply = async () => { throw new Error('sin servidor'); };
    await openPlanWebsite('onboarding');
    server.reply = async () => ({ url: 'https://otro-sitio.com/app-session#t=abc' });
    await openPlanWebsite('manage');
    expect(opened).toEqual(['https://casaseg.com/owner/onboarding', 'https://casaseg.com/owner']);
  });

  test('el alta en el móvil corta antes de los pasos de plan y pago', () => {
    const screen = read('app/become-owner.tsx');
    const guard = screen.indexOf('if (!planPurchasesEnabled) return <OwnerStarterPanel');
    expect(guard).toBeGreaterThan(0);
    expect(screen.indexOf("step === 'plan' ?")).toBeGreaterThan(guard);
  });

  test('la suscripción en el móvil no lista planes ni precios', () => {
    expect(read('app/owner/subscription.tsx')).toContain('{planPurchasesEnabled ? <View style={twoPanes ? styles.column : styles.group}>\n      <SectionTitle title={copy.plansTitle} />');
  });
});
