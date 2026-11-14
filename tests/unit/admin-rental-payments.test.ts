import { describe, expect, test } from 'bun:test';

import { mapAdminRentalPayment, mapAdminRentalPaymentsSummary } from '../../src/features/admin/admin-rental-payments.model';

describe('pagos administrativos compartidos con Vite', () => {
  test('muestra el total cobrado y conserva la referencia y el estado del comprobante', () => {
    const payment = mapAdminRentalPayment({
      id: 'order-1', property_title: 'Casa Centro', tenant_name: 'Ana', owner_name: 'Luis',
      amount: 100_000, total_due: 117_000, currency: 'XAF', status: 'awaiting_review',
      payment_method: 'bank_transfer', payment_reference: 'CASA-123', proof_status: 'submitted',
      created_at: '2026-11-14T10:00:00Z',
    });
    expect(payment.totalDue).toBe(117_000);
    expect(payment.status).toBe('awaiting_review');
    expect(payment.paymentReference).toBe('CASA-123');
    expect(payment.proofStatus).toBe('submitted');
  });

  test('el resumen acepta números serializados por PostgREST', () => {
    expect(mapAdminRentalPaymentsSummary({ total_orders: '4', completed_orders: '2', collected_amount: '250000' })).toEqual({
      totalOrders: 4, completedOrders: 2, pendingOrders: 0, failedOrders: 0,
      collectedAmount: 250_000, pendingAmount: 0, payingTenants: 0,
    });
  });
});
