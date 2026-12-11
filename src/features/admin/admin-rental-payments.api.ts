import { resolveSubscriptionAmount } from '@/features/owner/owner-upgrade-ticket';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { PaymentOrderStatus } from '@/features/payments/payment-order-state';
import { mapAdminRentalPayment, mapAdminRentalPaymentsSummary, type AdminRentalPayment, type AdminRentalPaymentsSummary } from '@/features/admin/admin-rental-payments.model';

type Row = Record<string, unknown>;
const PAGE_SIZE = 25;
const number = (value: unknown): number => Number(value ?? 0) || 0;

/** Mismo RPC y alcance por rol que Vite. La autorización final vive en PostgreSQL. */
export async function fetchAdminRentalPayments(input: { page: number; search?: string; status?: PaymentOrderStatus | 'all' }): Promise<{ items: AdminRentalPayment[]; total: number }> {
  if (!isSupabaseConfigured) return { items: [], total: 0 };
  const page = Math.max(0, Math.floor(input.page));
  const search = input.search?.trim().replace(/[%_,()]/g, ' ').slice(0, 80) || null;
  const { data, error } = await supabase.rpc('list_rental_payments_admin', {
    p_page: page,
    p_page_size: PAGE_SIZE,
    p_search: search,
    p_status: input.status && input.status !== 'all' ? input.status : null,
    p_owner_id: null,
  });
  if (error) throw error;
  const rows = (data ?? []) as Row[];
  return { items: rows.map(mapAdminRentalPayment), total: number(rows[0]?.total_count) };
}

export async function fetchAdminRentalPaymentsSummary(): Promise<AdminRentalPaymentsSummary> {
  if (!isSupabaseConfigured) return mapAdminRentalPaymentsSummary(null);
  const { data, error } = await supabase.rpc('get_rental_payments_admin_summary', { p_owner_id: null });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as Row | null;
  return mapAdminRentalPaymentsSummary(row);
}

type PaymentTicketRow = {
  code: string;
  payment_type: 'rental' | 'subscription';
  payment_id: string;
  payer_name: string | null;
  payer_email: string | null;
  concept: string | null;
  status: string;
  payment_method: string | null;
  payment_reference: string | null;
  provider_reference: string | null;
  paid_at: string | null;
  amount: number | null;
  currency: string | null;
  payment_metadata: Parameters<typeof resolveSubscriptionAmount>[0]['metadata'] | null;
};

export async function findAdminPaymentTickets(code: string, signal: AbortSignal) {
  if (!isSupabaseConfigured) throw new Error('Supabase is not configured');
  const { data, error } = await supabase.rpc('search_payment_tickets', { p_code: code }).abortSignal(signal);
  if (error) throw error;
  return ((data ?? []) as PaymentTicketRow[]).map(({ payment_metadata, ...ticket }) => {
    const stored = payment_metadata ? resolveSubscriptionAmount({ metadata: payment_metadata }, null) : null;
    return stored ? { ...ticket, ...stored } : ticket;
  });
}
