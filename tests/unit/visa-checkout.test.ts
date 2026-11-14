import { beforeEach, describe, expect, mock, test } from 'bun:test';

// Visa en la app: se abre la misma página de pago que en la web y es el servidor
// quien confirma el cobro al volver. La app solo elige el método y abre el enlace.

type Result = { data: unknown; error: unknown };
const authSessions: { url: string; redirect: string }[] = [];
const browserUrls: string[] = [];
const invokes: { name: string; body: Record<string, unknown> }[] = [];
const invokeResults: Record<string, Result | Result[]> = {};
const storage = new Map<string, string>();

mock.module('react-native', () => ({ Platform: { OS: 'android', Version: 34 } }));
mock.module('expo-crypto', () => ({ randomUUID: () => '11111111-1111-4111-8111-111111111111' }));
mock.module('expo-linking', () => ({ createURL: (path: string) => `casaseg://${path.replace(/^\//, '')}` }));
mock.module('expo-web-browser', () => ({
  openBrowserAsync: async (url: string) => { browserUrls.push(url); return { type: 'dismiss' }; },
  openAuthSessionAsync: async (url: string, redirect: string) => {
    authSessions.push({ url, redirect });
    return { type: 'dismiss' };
  },
}));
mock.module('expo', () => ({ requireOptionalNativeModule: () => ({}) }));
mock.module('expo-print', () => ({ printAsync: async () => undefined }));
mock.module('@/lib/read-local-file', () => ({ readLocalFile: async () => new ArrayBuffer(2048) }));
mock.module('@/lib/local-storage', () => ({
  appStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value); },
    removeItem: (key: string) => { storage.delete(key); },
  },
}));
mock.module('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  refreshClerkToken: async () => undefined,
  supabase: {
    rpc: async () => ({ data: null, error: null }),
    functions: {
      invoke: async (name: string, options: { body: Record<string, unknown> }) => {
        invokes.push({ name, body: options.body });
        const result = invokeResults[name];
        if (Array.isArray(result)) return result.shift() ?? { data: null, error: null };
        return result ?? { data: null, error: null };
      },
    },
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: { payment_method: 'visa' }, error: null }) }),
      }),
    }),
  },
}));

const visa = await import('../../src/features/payments/visa-checkout');
const payments = await import('../../src/features/payments/payments.api');
const ownerUpgrade = await import('../../src/features/owner/owner-upgrade.api');
const planChange = await import('../../src/features/owner/owner-plan-change.api');
const adminReviews = await import('../../src/features/admin/admin-reviews');

const REQUEST_ID = '22222222-2222-4222-8222-222222222222';
const PAGE_URL = 'https://casaseg.com/pay/visa#t=abc.def';
const APP_URL = `${PAGE_URL}&return=app`;
const OWNER_FUNCTION = 'owner-upgrade-visa-checkout';

const orderRow = {
  id: 'o1', contract_id: 'c1', amount: '1000', total_due: '1200', payment_method: 'visa',
  status: 'processing', checkout_url: PAGE_URL,
};

const actionsCalled = () => invokes.map((call) => call.body.action);

beforeEach(() => {
  authSessions.length = 0;
  browserUrls.length = 0;
  invokes.length = 0;
  for (const key of Object.keys(invokeResults)) delete invokeResults[key];
});

describe('método Visa en la app', () => {
  test('solo se ofrece con la opción pública activada', () => {
    expect(visa.withVisa(['fondoseg'], false)).toEqual(['fondoseg']);
    expect(visa.withVisa(['fondoseg'], true)).toEqual(['fondoseg', 'visa']);
  });

  test('lleva la vuelta a la app en el fragmento, sin enviarla al servidor', () => {
    expect(visa.visaCheckoutUrlForApp(PAGE_URL)).toBe(APP_URL);
    expect(visa.visaCheckoutUrlForApp(APP_URL)).toBe(APP_URL);
  });

  test('rechaza un enlace que no es la página de pago', () => {
    expect(() => visa.visaCheckoutUrlForApp('https://casaseg.com/pay/visa')).toThrow();
    expect(() => visa.visaCheckoutUrlForApp('http://casaseg.com/pay/visa#t=abc')).toThrow();
  });

  test('tiene etiqueta y no pide teléfono en el alquiler', () => {
    expect(payments.paymentProviderLabels.visa).toBe('Visa');
    expect(payments.providerRequiresPhone('visa')).toBe(false);
  });
});

describe('pago de alquiler con Visa', () => {
  test('abre la página con la vuelta a la app y confirma al volver', async () => {
    invokeResults['rental-payment-confirm'] = { data: { order: { ...orderRow, status: 'completed' }, confirmed: true }, error: null };

    const result = await payments.openPaymentCheckout(payments.mapPaymentOrder(orderRow));

    expect(authSessions).toEqual([{ url: APP_URL, redirect: 'casaseg://payment/success' }]);
    expect(result.confirmed).toBe(true);
  });
});

describe('pago de alquiler con tarjeta', () => {
  test('abre Stripe en el navegador y consulta la confirmación en el servidor', async () => {
    invokeResults['rental-payment-confirm'] = { data: { order: { ...orderRow, payment_method: 'stripe', status: 'completed' }, confirmed: true }, error: null };

    const result = await payments.openPaymentCheckout(payments.mapPaymentOrder({ ...orderRow, payment_method: 'stripe' }));

    expect(browserUrls).toEqual([PAGE_URL]);
    expect(authSessions).toEqual([]);
    expect(result.confirmed).toBe(true);
  });
});

describe('conversión a propietario con Visa', () => {
  test('crea el enlace, abre la página y confirma al volver', async () => {
    invokeResults[OWNER_FUNCTION] = [
      { data: { requestId: REQUEST_ID, checkoutUrl: PAGE_URL }, error: null },
      { data: { requestId: REQUEST_ID, confirmed: true }, error: null },
    ];

    const confirmed = await ownerUpgrade.startVisaOwnerUpgradeCheckout(REQUEST_ID);

    expect(confirmed).toBe(true);
    expect(actionsCalled()).toEqual(['create', 'confirm']);
    expect(authSessions).toEqual([{ url: APP_URL, redirect: 'casaseg://become-owner' }]);
  });

  test('no abre el navegador si el servidor ya tiene el cobro', async () => {
    invokeResults[OWNER_FUNCTION] = { data: { requestId: REQUEST_ID, confirmed: true }, error: null };

    expect(await ownerUpgrade.startVisaOwnerUpgradeCheckout(REQUEST_ID)).toBe(true);
    expect(authSessions).toEqual([]);
  });

  test('un fallo al confirmar no es un error: la conciliación lo resolverá', async () => {
    invokeResults[OWNER_FUNCTION] = [
      { data: { requestId: REQUEST_ID, checkoutUrl: PAGE_URL }, error: null },
      { data: null, error: new Error('sin red') },
    ];

    expect(await ownerUpgrade.startVisaOwnerUpgradeCheckout(REQUEST_ID)).toBe(false);
  });

  test('falla si el servidor no devuelve enlace ni cobro', async () => {
    invokeResults[OWNER_FUNCTION] = { data: { requestId: REQUEST_ID }, error: null };

    await expect(ownerUpgrade.startVisaOwnerUpgradeCheckout(REQUEST_ID)).rejects.toMatchObject({ message: 'Visa no devolvió un enlace de pago válido.' });
  });

  test('cancela en el servidor, que comprueba antes el cobro con Visa', async () => {
    invokeResults[OWNER_FUNCTION] = { data: { cancelled: true }, error: null };

    await ownerUpgrade.cancelOwnerUpgradeRequest(REQUEST_ID);

    expect(invokes).toEqual([{ name: OWNER_FUNCTION, body: { action: 'cancel', requestId: REQUEST_ID } }]);
  });

  test('no da por cancelada una solicitud ya cobrada', async () => {
    invokeResults[OWNER_FUNCTION] = { data: { requestId: REQUEST_ID, confirmed: true }, error: null };

    await expect(ownerUpgrade.cancelOwnerUpgradeRequest(REQUEST_ID)).rejects.toMatchObject({ message: 'Este pago con Visa ya está cobrado y no se puede cancelar.' });
  });

  test('solo permite continuar un pago Visa pendiente y sin cobrar', () => {
    const request = { id: REQUEST_ID, planType: 'normal', paymentMethod: 'visa', status: 'pending', paymentStatus: 'pending', createdAt: '' };

    expect(ownerUpgrade.canResumeOwnerCheckout(request)).toBe(true);
    expect(ownerUpgrade.canResumeOwnerCheckout({ ...request, paymentStatus: 'completed' })).toBe(false);
    expect(ownerUpgrade.canResumeOwnerCheckout({ ...request, status: 'approved_pending_verification' })).toBe(false);
    expect(ownerUpgrade.canResumeOwnerCheckout({ ...request, paymentMethod: 'fondoseg' })).toBe(true);
    expect(ownerUpgrade.canResumeOwnerCheckout({ ...request, paymentMethod: 'bank_transfer' })).toBe(false);
  });

  test('administración no puede aprobar antes de confirmarse el cobro', () => {
    const application = { paymentMethod: 'visa', paymentStatus: 'pending', identityDocumentExpiresAt: '2999-01-01' } as Parameters<typeof adminReviews.ownerApprovalBlock>[0];

    expect(adminReviews.ownerApprovalBlock(application)).toBe('provider_pending');
    expect(adminReviews.ownerApprovalBlock({ ...application, paymentStatus: 'completed' })).toBeNull();
  });
});

describe('cambio de plan con Visa', () => {
  test('usa la función de Visa para crear, confirmar y cancelar', async () => {
    invokeResults[OWNER_FUNCTION] = [
      { data: { requestId: REQUEST_ID, checkoutUrl: PAGE_URL }, error: null },
      { data: { requestId: REQUEST_ID, confirmed: true }, error: null },
      { data: { cancelled: true }, error: null },
    ];

    const checkout = await planChange.createOwnerPlanChangeCheckout('visa', REQUEST_ID);
    const confirmed = await planChange.confirmOwnerPlanChangeVisa(REQUEST_ID);
    await planChange.cancelOwnerPlanChangeCheckout('visa', REQUEST_ID);

    expect(checkout.checkoutUrl).toBe(PAGE_URL);
    expect(confirmed).toBe(true);
    expect(actionsCalled()).toEqual(['create', 'confirm', 'cancel']);
    expect(invokes.every((call) => call.name === OWNER_FUNCTION)).toBe(true);
  });
});
