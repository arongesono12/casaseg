import { describe, expect, test } from 'bun:test';

import {
  availablePaymentMethods,
  emptyPaymentHistoryFilters,
  filterPaymentHistory,
  hasPaymentHistoryFilters,
} from '../../src/features/payments/payment-history-filter';

const labels: Record<string, string> = { fondoseg: 'FondosEG', bank_transfer: 'Transferencia bancaria' };
const label = (method: string) => labels[method] ?? method;

const orders = [
  { id: 'abcd1234-0000', provider: 'fondoseg', status: 'completed', paymentReference: 'CEG-001', providerReference: 'FG-77' },
  { id: 'efgh5678-0000', provider: 'bank_transfer', status: 'awaiting_review', paymentReference: 'CEG-002' },
  { id: 'ijkl9012-0000', provider: 'fondoseg', status: 'failed', paymentReference: 'CEG-003' },
];

const ids = (filters: typeof emptyPaymentHistoryFilters) => filterPaymentHistory(orders, filters, label).map((order) => order.paymentReference);

describe('filtros del historial de pagos', () => {
  test('sin filtros devuelve todo', () => {
    expect(ids(emptyPaymentHistoryFilters)).toEqual(['CEG-001', 'CEG-002', 'CEG-003']);
    expect(hasPaymentHistoryFilters(emptyPaymentHistoryFilters)).toBe(false);
  });

  test('filtra por estado y por método', () => {
    expect(ids({ ...emptyPaymentHistoryFilters, status: 'failed' })).toEqual(['CEG-003']);
    expect(ids({ ...emptyPaymentHistoryFilters, method: 'fondoseg' })).toEqual(['CEG-001', 'CEG-003']);
    expect(ids({ ...emptyPaymentHistoryFilters, status: 'completed', method: 'bank_transfer' })).toEqual([]);
  });

  test('busca por referencias y por el nombre del método, sin distinguir mayúsculas', () => {
    expect(ids({ ...emptyPaymentHistoryFilters, search: 'ceg-002' })).toEqual(['CEG-002']);
    expect(ids({ ...emptyPaymentHistoryFilters, search: '  fg-77 ' })).toEqual(['CEG-001']);
    expect(ids({ ...emptyPaymentHistoryFilters, search: 'transferencia' })).toEqual(['CEG-002']);
  });

  test('encuentra el número corto que muestra la tarjeta del pago', () => {
    expect(ids({ ...emptyPaymentHistoryFilters, search: '#EFGH5678' })).toEqual(['CEG-002']);
  });

  test('detecta cualquier filtro activo, ignorando una búsqueda en blanco', () => {
    expect(hasPaymentHistoryFilters({ ...emptyPaymentHistoryFilters, search: '   ' })).toBe(false);
    expect(hasPaymentHistoryFilters({ ...emptyPaymentHistoryFilters, method: 'fondoseg' })).toBe(true);
  });

  test('lista cada método una vez y ordenado', () => {
    expect(availablePaymentMethods(orders)).toEqual(['bank_transfer', 'fondoseg']);
  });
});
