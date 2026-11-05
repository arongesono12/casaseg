// Filtros del historial de pagos, los mismos de RentalPaymentsPanel en la web.
// Además, la búsqueda encuentra el número corto que muestra cada tarjeta.

export type PaymentHistoryFilters = { search: string; status: string; method: string };

export type FilterablePayment = {
  id: string;
  provider: string;
  status: string;
  paymentReference?: string;
  providerReference?: string;
};

export const ALL_PAYMENTS = 'all';

export const paymentHistoryStatuses = ['completed', 'pending', 'processing', 'awaiting_review', 'failed', 'cancelled', 'expired'] as const;

export const emptyPaymentHistoryFilters: PaymentHistoryFilters = { search: '', status: ALL_PAYMENTS, method: ALL_PAYMENTS };

export function hasPaymentHistoryFilters(filters: PaymentHistoryFilters): boolean {
  return Boolean(filters.search.trim()) || filters.status !== ALL_PAYMENTS || filters.method !== ALL_PAYMENTS;
}

export function availablePaymentMethods(orders: readonly FilterablePayment[]): string[] {
  return Array.from(new Set(orders.map((order) => order.provider))).sort();
}

export function filterPaymentHistory<T extends FilterablePayment>(
  orders: readonly T[],
  filters: PaymentHistoryFilters,
  methodLabel: (method: string) => string,
): T[] {
  const search = filters.search.trim().replace(/^#/, '').toLocaleLowerCase();
  return orders.filter((order) =>
    (filters.status === ALL_PAYMENTS || order.status === filters.status)
    && (filters.method === ALL_PAYMENTS || order.provider === filters.method)
    && (!search || [order.id, order.paymentReference, order.providerReference, methodLabel(order.provider)]
      .some((value) => value?.toLocaleLowerCase().includes(search))),
  );
}
