import { beforeEach, describe, expect, mock, test } from 'bun:test';

// Igual que la web: un cambio de plan pagado con tarjeta se comprueba en Stripe
// (acción "sync") para no depender solo del webhook.

type Result = { data: unknown; error: unknown };
const invokes: { name: string; body: Record<string, unknown> }[] = [];
let invokeResult: Result = { data: null, error: null };

mock.module('react-native', () => ({ Platform: { OS: 'android', Version: 34 } }));
mock.module('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  refreshClerkToken: async () => undefined,
  supabase: {
    functions: {
      invoke: async (name: string, { body }: { body: Record<string, unknown> }) => {
        invokes.push({ name, body });
        return invokeResult;
      },
    },
  },
}));

const { syncStripeOwnerPlanChange } = await import('../../src/features/owner/owner-plan-change.api');

describe('syncStripeOwnerPlanChange', () => {
  beforeEach(() => {
    invokes.length = 0;
  });

  test('pide al servidor que compruebe la sesión en Stripe', async () => {
    invokeResult = { data: { requestId: 'r1', status: 'approved', paymentStatus: 'completed' }, error: null };

    expect(await syncStripeOwnerPlanChange('r1')).toBe('approved');
    expect(invokes).toEqual([{ name: 'owner-upgrade-stripe-checkout', body: { action: 'sync', requestId: 'r1' } }]);
  });

  test('sigue pendiente mientras Stripe no confirme el cobro', async () => {
    invokeResult = { data: { requestId: 'r1', status: 'pending', paymentStatus: 'pending' }, error: null };
    expect(await syncStripeOwnerPlanChange('r1')).toBe('pending');
  });

  test('falla si la respuesta no trae estado', async () => {
    invokeResult = { data: { error: 'No se encontro la solicitud Stripe.' }, error: null };
    const failure = await syncStripeOwnerPlanChange('r1').then(() => null, (error: Error) => error.message);
    expect(failure).toBe('No se encontro la solicitud Stripe.');
  });
});
