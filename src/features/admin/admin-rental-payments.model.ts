import type { PaymentOrderStatus } from '@/features/payments/payment-order-state';

export type AdminRentalPayment = {
  id: string;
  contractNumber: string | null;
  propertyTitle: string | null;
  propertyLocation: string | null;
  ownerName: string | null;
  tenantName: string | null;
  paymentMethod: string;
  status: PaymentOrderStatus;
  totalDue: number;
  currency: string;
  paymentReference: string | null;
  proofStatus: string | null;
  completedAt: string | null;
  createdAt: string;
};

export type AdminRentalPaymentsSummary = {
  totalOrders: number;
  completedOrders: number;
  pendingOrders: number;
  failedOrders: number;
  collectedAmount: number;
  pendingAmount: number;
  payingTenants: number;
};

type Row = Record<string, unknown>;
const text = (value: unknown): string | null => typeof value === 'string' && value.trim() ? value.trim() : null;
const number = (value: unknown): number => Number(value ?? 0) || 0;

export function mapAdminRentalPayment(row: Row): AdminRentalPayment {
  return {
    id: String(row.id),
    contractNumber: text(row.contract_number),
    propertyTitle: text(row.property_title),
    propertyLocation: text(row.property_location),
    ownerName: text(row.owner_name),
    tenantName: text(row.tenant_name),
    paymentMethod: text(row.payment_method) ?? '—',
    status: (text(row.status) ?? 'pending') as PaymentOrderStatus,
    totalDue: number(row.total_due ?? row.amount),
    currency: text(row.currency) ?? 'XAF',
    paymentReference: text(row.payment_reference),
    proofStatus: text(row.proof_status),
    completedAt: text(row.completed_at),
    createdAt: String(row.created_at ?? ''),
  };
}

export function mapAdminRentalPaymentsSummary(row: Row | null): AdminRentalPaymentsSummary {
  return {
    totalOrders: number(row?.total_orders),
    completedOrders: number(row?.completed_orders),
    pendingOrders: number(row?.pending_orders),
    failedOrders: number(row?.failed_orders),
    collectedAmount: number(row?.collected_amount),
    pendingAmount: number(row?.pending_amount),
    payingTenants: number(row?.paying_tenants),
  };
}
