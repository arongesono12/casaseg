import { describe, expect, test } from 'bun:test';
import {
  buildSubscriptionTicketHtml,
  canDownloadSubscriptionTicket,
  mapSubscriptionPayment,
  resolveSubscriptionAmount,
  subscriptionTicketLabels,
} from '../../src/features/owner/owner-upgrade-ticket';

const payment = mapSubscriptionPayment({
  id: '5b0d2f7e-8c41-4a7a-9f43-2e1c0a9d7c11',
  plan_type: 'advanced',
  is_yearly: true,
  payment_method: 'fondoseg',
  payment_reference: 'CEG-OWN-20261031-ABCD1234',
  payment_provider_reference: 'pr_123',
  payment_status: 'completed',
  payment_completed_at: '2026-10-31T09:30:00Z',
  payment_metadata: { fondosegAmount: 250000, fondosegCurrency: 'XAF' },
  full_name: 'Propietaria Ejemplo',
  user_email: 'propietaria@example.com',
  phone_number: '240222000111',
  created_at: '2026-10-31T09:00:00Z',
});

describe('ticket de la suscripción de propietario', () => {
  test('solo se puede descargar con el pago confirmado', () => {
    expect(canDownloadSubscriptionTicket(payment)).toBe(true);
    expect(canDownloadSubscriptionTicket({ paymentStatus: 'pending' })).toBe(false);
  });

  test('toma el importe que guardó cada proveedor y, si falta, el precio del plan', () => {
    expect(resolveSubscriptionAmount(payment, null)).toEqual({ amount: 250000, currency: 'XAF' });
    expect(resolveSubscriptionAmount({ metadata: { paypalAmount: 76.5, paypalCurrency: 'USD' } }, null)).toEqual({ amount: 76.5, currency: 'USD' });
    expect(resolveSubscriptionAmount({ metadata: { amount: 45000, currency: 'XAF' } }, null)).toEqual({ amount: 45000, currency: 'XAF' });
    expect(resolveSubscriptionAmount({ metadata: { provider: 'ecobank' } }, { amount: 25000, currency: 'FCFA' })).toEqual({ amount: 25000, currency: 'XAF' });
    expect(resolveSubscriptionAmount({ metadata: {} }, null)).toBeNull();
  });

  test('el HTML lleva el logo, el titular, el plan y el código de verificación', () => {
    const html = buildSubscriptionTicketHtml(payment, { amount: 250000, currency: 'XAF' }, subscriptionTicketLabels.es, {
      methodLabel: 'FondosEG',
      locale: 'es-ES',
      issuedAt: new Date('2026-10-31T10:00:00Z'),
    });
    expect(html).toContain('data:image/png;base64,');
    for (const text of [
      'Comprobante de suscripción de propietario',
      'CEG-OWN-20261031-ABCD1234',
      'Propietaria Ejemplo',
      'Plan Avanzado  ·  Anual',
      'Alta como propietario',
      'Pago confirmado por FondosEG',
      'XAF',
      'S5B0D2F7E8C414A7A9F432E1C0A9D7C11',
    ]) {
      expect(html).toContain(text);
    }
  });

  test('el cambio de plan indica el plan anterior', () => {
    const change = mapSubscriptionPayment({
      id: 'req-2',
      plan_type: 'premium',
      payment_status: 'completed',
      payment_metadata: { requestType: 'plan_change', currentPlanType: 'normal', amount: 45000, currency: 'XAF' },
    });
    const html = buildSubscriptionTicketHtml(change, { amount: 45000, currency: 'XAF' }, subscriptionTicketLabels.es, { methodLabel: 'Stripe', locale: 'es-ES' });
    expect(html).toContain('Cambio de plan');
    expect(html).toContain('Antes: plan Normal');
  });
});
