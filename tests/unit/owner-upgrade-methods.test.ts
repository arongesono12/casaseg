import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, mock, test } from 'bun:test';

// Métodos de pago de la conversión a propietario: los mismos que ofrece la web,
// con Stripe y PayPal detrás de su opción pública y Ecobank siempre disponible.

type Result = { data: unknown; error: unknown };
const authSessions: { url: string; redirect: string }[] = [];
const invokes: { name: string; body: Record<string, unknown> }[] = [];
const inserts: string[] = [];
const removed: string[][] = [];
const invokeResults: Record<string, Result | Result[]> = {};
let requestRow: Record<string, unknown> | null = null;

const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]).buffer;

mock.module('react-native', () => ({ Platform: { OS: 'android', Version: 34 } }));
mock.module('expo-crypto', () => ({ randomUUID: () => '11111111-1111-4111-8111-111111111111' }));
mock.module('expo-linking', () => ({ createURL: (route: string) => `casaseg://${route.replace(/^\//, '')}` }));
mock.module('expo-web-browser', () => ({
  openBrowserAsync: async () => ({ type: 'dismiss' }),
  openAuthSessionAsync: async (url: string, redirect: string) => {
    authSessions.push({ url, redirect });
    return { type: 'dismiss' };
  },
}));
mock.module('expo', () => ({ requireOptionalNativeModule: () => ({}) }));
mock.module('expo-print', () => ({ printAsync: async () => undefined }));
mock.module('@/lib/read-local-file', () => ({ readLocalFile: async () => PDF_BYTES }));
mock.module('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  refreshClerkToken: async () => undefined,
  supabase: {
    rpc: async () => ({ data: true, error: null }),
    functions: {
      invoke: async (name: string, options: { body: Record<string, unknown> }) => {
        invokes.push({ name, body: options.body });
        const result = invokeResults[name];
        if (Array.isArray(result)) return result.shift() ?? { data: null, error: null };
        return result ?? { data: null, error: null };
      },
    },
    from: (table: string) => {
      const builder: Record<string, unknown> = {
        select: () => builder,
        eq: () => builder,
        in: () => builder,
        limit: () => builder,
        insert: () => { inserts.push(table); return builder; },
        maybeSingle: async () => ({ data: requestRow, error: null }),
        single: async () => ({ data: requestRow, error: null }),
      };
      return builder;
    },
    storage: {
      from: () => ({
        upload: async () => ({ error: null }),
        remove: async (paths: string[]) => { removed.push(paths); return { error: null }; },
      }),
    },
  },
}));

const ownerUpgrade = await import('../../src/features/owner/owner-upgrade.api');

const SOURCE_ROOT = join(import.meta.dir, '..', '..', 'src');
const REQUEST_ID = '22222222-2222-4222-8222-222222222222';
const CHECKOUT_URL = 'https://checkout.example.com/pay';
const RETURN_URL = 'https://casaseg.com/upgrade-request/success';
const STRIPE_FUNCTION = 'owner-upgrade-stripe-checkout';
const PAYPAL_FUNCTION = 'owner-upgrade-paypal-checkout';
const ECOBANK_FUNCTION = 'ecobank-billpay';

const user = { id: 'user-1', name: 'Luis Obiang', email: 'luis@example.com' };
const titlePdf = { uri: 'file://t.pdf', name: 't.pdf', mimeType: 'application/pdf' };
const input = {
  planType: 'normal' as const,
  isYearly: false,
  ownerType: 'individual' as const,
  paymentMethod: 'ecobank' as const,
  phoneNumber: '222 123 456',
  fullName: 'Luis Obiang',
  residenceLocation: 'Malabo',
  nationality: 'GQ',
  documentType: 'dni' as const,
  documentNumber: 'AB-1234',
  documentExpiresAt: `${new Date().getFullYear() + 2}-01-01`,
};
const pendingRequest = { id: REQUEST_ID, planType: 'normal', paymentMethod: 'stripe', status: 'pending', paymentStatus: 'pending', createdAt: '' };

beforeEach(() => {
  authSessions.length = 0;
  invokes.length = 0;
  inserts.length = 0;
  removed.length = 0;
  requestRow = null;
  for (const key of Object.keys(invokeResults)) delete invokeResults[key];
});

describe('métodos ofrecidos', () => {
  test('sin opciones activadas ofrece los mismos métodos que la web', () => {
    expect(ownerUpgrade.resolveOwnerUpgradeMethods({ stripe: false, visa: false, paypal: false }))
      .toEqual(['fondoseg', 'muni_dinero', 'bank_transfer', 'ecobank']);
  });

  test('añade cada proveedor solo con su opción, en el orden de la web', () => {
    expect(ownerUpgrade.resolveOwnerUpgradeMethods({ stripe: true, visa: true, paypal: true }))
      .toEqual(['fondoseg', 'muni_dinero', 'stripe', 'visa', 'paypal', 'bank_transfer', 'ecobank']);
    expect(ownerUpgrade.resolveOwnerUpgradeMethods({ stripe: false, visa: false, paypal: true }))
      .toEqual(['fondoseg', 'muni_dinero', 'paypal', 'bank_transfer', 'ecobank']);
  });

  test('Stripe solo se activa con true, igual que VITE_STRIPE_PAYMENTS_ENABLED', () => {
    const source = readFileSync(join(SOURCE_ROOT, 'features/owner/owner-plan-change.api.ts'), 'utf8');
    expect(source).toContain("process.env.EXPO_PUBLIC_STRIPE_PAYMENTS_ENABLED === 'true'");
    const screen = readFileSync(join(SOURCE_ROOT, 'app/owner/subscription.tsx'), 'utf8');
    expect(screen).not.toContain("EXPO_PUBLIC_STRIPE_PAYMENTS_ENABLED !== 'false'");
  });
});

describe('Stripe y PayPal', () => {
  test('Stripe crea la sesión, abre el navegador y deja la confirmación al webhook', async () => {
    invokeResults[STRIPE_FUNCTION] = { data: { checkoutUrl: CHECKOUT_URL, requestId: REQUEST_ID }, error: null };

    const confirmed = await ownerUpgrade.resumeOwnerUpgradeCheckout(pendingRequest);

    expect(confirmed).toBe(false);
    expect(invokes).toEqual([{ name: STRIPE_FUNCTION, body: { requestId: REQUEST_ID, returnUrl: RETURN_URL } }]);
    expect(authSessions).toEqual([{ url: CHECKOUT_URL, redirect: 'casaseg://become-owner' }]);
  });

  test('PayPal captura la orden al volver', async () => {
    invokeResults[PAYPAL_FUNCTION] = [
      { data: { checkoutUrl: CHECKOUT_URL, requestId: REQUEST_ID, orderId: 'order-1' }, error: null },
      { data: { captured: true }, error: null },
    ];

    await ownerUpgrade.resumeOwnerUpgradeCheckout({ ...pendingRequest, paymentMethod: 'paypal' });

    expect(invokes[0].body).toEqual({ action: 'create', requestId: REQUEST_ID, returnUrl: RETURN_URL });
    expect(invokes[1].body).toEqual({ action: 'capture', requestId: REQUEST_ID, orderId: 'order-1' });
  });

  test('un fallo al capturar no es un error: el webhook confirma el pago', async () => {
    invokeResults[PAYPAL_FUNCTION] = [
      { data: { checkoutUrl: CHECKOUT_URL, requestId: REQUEST_ID, orderId: 'order-1' }, error: null },
      { data: null, error: new Error('sin aprobar') },
    ];

    expect(await ownerUpgrade.resumeOwnerUpgradeCheckout({ ...pendingRequest, paymentMethod: 'paypal' })).toBe(false);
  });

  test('cancelan en su función, que comprueba el pago', async () => {
    requestRow = { payment_method: 'stripe' };
    invokeResults[STRIPE_FUNCTION] = { data: { cancelled: true }, error: null };

    await ownerUpgrade.cancelOwnerUpgradeRequest(REQUEST_ID);

    expect(invokes).toEqual([{ name: STRIPE_FUNCTION, body: { action: 'cancel', requestId: REQUEST_ID } }]);
  });

  test('solo permiten continuar un pago pendiente y sin cobrar', () => {
    expect(ownerUpgrade.canResumeOwnerCheckout(pendingRequest)).toBe(true);
    expect(ownerUpgrade.canResumeOwnerCheckout({ ...pendingRequest, paymentMethod: 'paypal' })).toBe(true);
    expect(ownerUpgrade.canResumeOwnerCheckout({ ...pendingRequest, paymentStatus: 'completed' })).toBe(false);
    expect(ownerUpgrade.canResumeOwnerCheckout({ ...pendingRequest, status: 'approved_pending_verification' })).toBe(false);
    expect(ownerUpgrade.canResumeOwnerCheckout({ ...pendingRequest, paymentMethod: 'ecobank' })).toBe(false);
  });
});

describe('Ecobank', () => {
  test('lo tramita el servidor: crea la solicitud y no se inserta ninguna fila desde la app', async () => {
    invokeResults[ECOBANK_FUNCTION] = {
      data: {
        application: { id: REQUEST_ID, planType: 'normal', paymentMethod: 'ecobank', status: 'pending', paymentStatus: 'completed', createdAt: '2026-11-05T10:00:00Z' },
        payment: { amount: 25000, currency: 'XAF', paymentReference: 'ECO-1' },
      },
      error: null,
    };

    const result = await ownerUpgrade.submitOwnerUpgradeRequest({ user, input, titlePdf });

    expect(result).toEqual({ id: REQUEST_ID, planType: 'normal', paymentMethod: 'ecobank', status: 'pending', paymentStatus: 'completed', createdAt: '2026-11-05T10:00:00Z' });
    expect(inserts).toEqual([]);
    expect(authSessions).toEqual([]);
    expect(invokes[0].name).toBe(ECOBANK_FUNCTION);
    const { propertyTitleDocumentUrl, ...body } = invokes[0].body;
    expect(body).toEqual({
      ownerType: 'individual',
      planType: 'normal',
      isYearly: false,
      fullName: 'Luis Obiang',
      phoneNumber: '222123456',
      residenceLocation: 'Malabo',
      nationality: 'GQ',
      documentNumber: 'AB-1234',
      documentType: 'dni',
      identityDocumentExpiresAt: input.documentExpiresAt,
    });
    expect(String(propertyTitleDocumentUrl)).toContain('user-1/property-titles/');
    expect(removed).toEqual([]);
  });

  test('si el pago falla borra el PDF subido y muestra el error', async () => {
    invokeResults[ECOBANK_FUNCTION] = { data: { error: 'Saldo insuficiente' }, error: null };

    await expect(ownerUpgrade.submitOwnerUpgradeRequest({ user, input, titlePdf })).rejects.toMatchObject({ message: 'Saldo insuficiente' });
    expect(removed.length).toBe(1);
  });

  test('una solicitud ya cobrada no ofrece cancelar, igual que la web', () => {
    const screen = readFileSync(join(SOURCE_ROOT, 'app/become-owner.tsx'), 'utf8');
    expect(screen).toContain("pending.data.status === 'pending' && pending.data.paymentStatus !== 'completed' ? pendingText.cancel");
  });
});
