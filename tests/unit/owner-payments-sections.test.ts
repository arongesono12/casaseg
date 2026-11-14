import { describe, expect, test } from 'bun:test';

import { OWNER_PAYMENTS_SECTIONS, isPaymentsSectionVisible } from '../../src/features/payments/owner-payments-sections';

// Igual que la web: el módulo de pagos del propietario se divide en tres pestañas.
describe('secciones de pagos del propietario', () => {
  test('mantiene el mismo orden que la web', () => {
    expect(OWNER_PAYMENTS_SECTIONS).toEqual(['payout-methods', 'rental-payments', 'account-movements']);
  });

  test('el propietario solo ve la sección elegida', () => {
    expect(isPaymentsSectionVisible('rental-payments', { isOwner: true, active: 'rental-payments' })).toBe(true);
    expect(isPaymentsSectionVisible('payout-methods', { isOwner: true, active: 'rental-payments' })).toBe(false);
    expect(isPaymentsSectionVisible('account-movements', { isOwner: true, active: 'rental-payments' })).toBe(false);
  });

  test('el inquilino ve monedero y pagos, pero no los movimientos de la cuenta del propietario', () => {
    expect(isPaymentsSectionVisible('payout-methods', { isOwner: false, active: 'payout-methods' })).toBe(true);
    expect(isPaymentsSectionVisible('rental-payments', { isOwner: false, active: 'payout-methods' })).toBe(true);
    expect(isPaymentsSectionVisible('account-movements', { isOwner: false, active: 'account-movements' })).toBe(false);
  });
});
