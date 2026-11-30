import { LEASE_CONTRACT_COLUMNS, mapLeaseContract, type LeaseContractRow } from '@/features/contracts/lease-contract.model';

import { invokePaymentFunction } from '@/features/payments/payments.api';
import { supabase } from '@/lib/supabase';

export const operationsPageSize = 20;

export async function fetchRevenueAccount(signal: AbortSignal) {
  const { data, error } = await supabase.from('platform_revenue_account')
    .select('account_name,wallet_phone,is_active').eq('id', true).abortSignal(signal).maybeSingle();
  if (error) throw error;
  return data as RevenueAccount | null;
}

export type RevenueAccount = { account_name: string; wallet_phone: string; is_active: boolean };

export async function saveRevenueAccount(account: RevenueAccount) {
  const { error } = await supabase.rpc('save_platform_revenue_account', {
    p_account_name: account.account_name.trim(),
    p_wallet_phone: account.wallet_phone.trim(),
    p_is_active: account.is_active,
  });
  if (error) throw error;
}

type RevenueTransfer = { status: string; amount: number; currency: string; attempts: number; completed_at: string | null; last_error: string | null };
type RevenueItem = {
  id: string; user_name: string | null; user_email: string | null; plan_type: string;
  payment_reference: string | null; payment_completed_at: string | null;
  payment_metadata: Record<string, unknown> | null;
  platform_revenue_transfers: RevenueTransfer | RevenueTransfer[] | null;
};

export async function fetchRevenue(page: number, signal: AbortSignal) {
  const from = page * operationsPageSize;
  const { data, error } = await supabase.from('owner_upgrade_requests')
    .select('id,user_name,user_email,plan_type,payment_reference,payment_completed_at,payment_metadata,platform_revenue_transfers(status,amount,currency,attempts,completed_at,last_error)')
    .eq('payment_method', 'fondoseg').eq('payment_status', 'completed')
    .order('payment_completed_at', { ascending: false, nullsFirst: false }).order('id')
    .range(from, from + operationsPageSize).abortSignal(signal);
  if (error) throw error;
  return (data ?? []) as unknown as RevenueItem[];
}

export async function transferRevenue(requestId: string, phone: string, amount: number, currency: string, fallback: string) {
  const result = await invokePaymentFunction('platform-revenue-transfer', { requestId, expected: { phone, amount, currency } }, fallback);
  if (!result.transfer) throw new Error(fallback);
}

type Payout = {
  id: string; status: string; provider: string; currency: string; payout_reference: string; gross_amount: number; fee_amount: number;
  net_amount: number; created_at: string; release_at: string | null; last_error: string | null; attempts: number;
  owner: { name: string } | null; property: { title: string } | null;
};

export async function fetchAdminPayouts(page: number, status: string, signal: AbortSignal) {
  const from = page * operationsPageSize;
  let request = supabase.from('rental_owner_payouts')
    .select('id,status,provider,currency,payout_reference,gross_amount,fee_amount,net_amount,created_at,release_at,last_error,attempts,owner:users!rental_owner_payouts_owner_id_fkey(name),property:properties!rental_owner_payouts_property_id_fkey(title)');
  if (status) request = request.eq('status', status);
  const { data, error } = await request.order('created_at', { ascending: false }).order('id')
    .range(from, from + operationsPageSize).abortSignal(signal);
  if (error) throw error;
  return (data ?? []) as unknown as Payout[];
}

export type PayoutAccount = {
  id: string; owner_id: string; provider: string; status: string; account_name: string; wallet_phone: string;
  account_number: string | null; destination_city: string | null; rejection_reason: string | null; owner: { name: string } | null;
};

export async function fetchPayoutAccounts(page: number, status: string, signal: AbortSignal) {
  const from = page * operationsPageSize;
  let request = supabase.from('owner_payment_accounts')
    .select('id,owner_id,provider,status,account_name,wallet_phone,account_number,destination_city,rejection_reason,owner:users!owner_payment_accounts_owner_id_fkey(name)');
  if (status) request = request.eq('status', status);
  const { data, error } = await request.order('updated_at', { ascending: false }).order('id')
    .range(from, from + operationsPageSize).abortSignal(signal);
  if (error) throw error;
  return (data ?? []) as unknown as PayoutAccount[];
}

export async function reviewPayoutAccount(accountId: string, status: 'verified' | 'rejected' | 'disabled', reason?: string) {
  const { error } = await supabase.rpc('review_owner_payment_account', {
    p_account_id: accountId, p_status: status, p_rejection_reason: reason?.trim() || null,
  });
  if (error) throw error;
}

export async function retryPayout(payoutId: string, fallback: string) {
  const result = await invokePaymentFunction('fondoseg-owner-payout', { payoutId }, fallback);
  if (!result.payout) throw new Error(fallback);
}

export async function settlePayouts(account: PayoutAccount, fallback: string) {
  const result = await invokePaymentFunction('fondoseg-owner-payout', { ownerId: account.owner_id, provider: account.provider }, fallback);
  if (!Array.isArray(result.payouts)) throw new Error(fallback);
  return { processed: result.payouts.length, errors: Array.isArray(result.errors) ? result.errors.length : 0 };
}

export async function fetchAuditEvents(page: number, operation: string, source: string, period: string, signal: AbortSignal) {
  const from = page * operationsPageSize;
  let request = supabase.from('superadmin_audit_events')
    .select('id,source_table,record_id,operation,actor_user_id,actor_role,created_at');
  if (operation) request = request.eq('operation', operation);
  if (source.trim()) request = request.eq('source_table', source.trim());
  if (period) request = request.gte('created_at', new Date(Date.now() - Number(period) * 86_400_000).toISOString());
  const { data, error } = await request.order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(from, from + operationsPageSize).abortSignal(signal);
  if (error) throw error;
  const actorIds = [...new Set((data ?? []).flatMap((item) => item.actor_user_id ? [item.actor_user_id as string] : []))];
  const actors = actorIds.length ? await supabase.from('users').select('id,name').in('id', actorIds).abortSignal(signal) : null;
  const names = new Map(actors?.data?.map((actor) => [actor.id, actor.name]));
  return (data ?? []).map((event) => ({ ...event, actorName: names.get(event.actor_user_id) as string | undefined }));
}

export async function fetchContractAuditPage(page: number, status: string, signal: AbortSignal) {
  const from = page * operationsPageSize;
  let request = supabase.from('lease_contracts').select(LEASE_CONTRACT_COLUMNS);
  if (status) request = request.eq('status', status);
  const { data, error } = await request.order('updated_at', { ascending: false }).order('id')
    .range(from, from + operationsPageSize).abortSignal(signal);
  if (error) throw error;
  return ((data ?? []) as unknown as LeaseContractRow[]).map(mapLeaseContract);
}

export async function fetchContractAuditEvents(contractId: string, signal: AbortSignal) {
  const { data, error } = await supabase.from('contract_audit_events')
    .select('id,event_type,actor_id,created_at').eq('contract_id', contractId)
    .order('created_at', { ascending: false }).limit(25).abortSignal(signal);
  if (error) throw error;
  return data ?? [];
}
