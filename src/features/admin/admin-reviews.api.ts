import * as WebBrowser from 'expo-web-browser';

import {
  mapAdminBankTransferProof,
  mapAdminBenefitRequest,
  mapOwnerUpgradeApplication,
  sortAdminBenefitRequests,
  withUserAvatars,
  type AdminBankTransferProof,
  type AdminBenefitRequest,
  type AdminBenefitStatusChange,
  type OwnerRequestStatus,
  type OwnerUpgradeApplication,
  type ReviewDecision,
} from '@/features/admin/admin-reviews';
import { createReceiptUrl } from '@/features/payments/bank-transfer.api';
import { invokePaymentFunction } from '@/features/payments/payments.api';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

// Colas de revisión de administración, con las mismas funciones del servidor
// que usa el panel web. La aprobación de un comprobante pasa siempre por la Edge
// Function bank-transfer-review, que además concilia, notifica y liquida.

const SERVER_REQUIRED = 'La revisión requiere conexión con el servidor de CasasEG.';
const QUEUE_LIMIT = 200;

const OWNER_REQUEST_COLUMNS = 'id,user_id,user_name,user_email,full_name,phone_number,residence_location,nationality,document_type,document_number,identity_document_expires_at,identity_document_front_path,identity_document_back_path,property_title_document_url,plan_type,is_yearly,payment_method,payment_status,payment_reference,payment_provider_reference,payment_completed_at,payment_metadata,status,admin_notes,created_at';

export const adminReviewKeys = {
  all: ['admin', 'reviews'] as const,
  ownerRequests: (status: OwnerRequestStatus | 'all') => [...adminReviewKeys.all, 'owner-requests', status] as const,
  bankProofs: () => [...adminReviewKeys.all, 'bank-proofs'] as const,
  benefits: () => [...adminReviewKeys.all, 'benefits'] as const,
  pendingCounts: () => [...adminReviewKeys.all, 'pending-counts'] as const,
};

export async function fetchOwnerUpgradeApplications(status: OwnerRequestStatus | 'all'): Promise<OwnerUpgradeApplication[]> {
  if (!isSupabaseConfigured) return [];
  const base = supabase.from('owner_upgrade_requests').select(OWNER_REQUEST_COLUMNS);
  const filtered = status === 'all' ? base : base.eq('status', status);
  const { data, error } = await filtered.order('created_at', { ascending: false }).limit(QUEUE_LIMIT);
  if (error) throw error;
  const requests = (data as unknown as Record<string, unknown>[]).map(mapOwnerUpgradeApplication);
  return attachRequesterAvatars(requests);
}

// Consulta aparte (como la web): la foto es secundaria y, si falla, la cola se
// muestra igual con iniciales.
async function attachRequesterAvatars(requests: OwnerUpgradeApplication[]): Promise<OwnerUpgradeApplication[]> {
  const userIds = [...new Set(requests.map((request) => request.userId).filter(Boolean))];
  if (!userIds.length) return requests;
  const { data, error } = await supabase.from('users').select('id,avatar').in('id', userIds);
  if (error) {
    console.warn('No se pudieron cargar las fotos de los solicitantes:', error.message);
    return requests;
  }
  return withUserAvatars(requests, (data ?? []) as Record<string, unknown>[]);
}

/** Solo el superadmin: el servidor rechaza a cualquier otro rol. false = ya no estaba pendiente. */
export async function resolveOwnerUpgradeRequest(input: { requestId: string; adminId: string; decision: ReviewDecision; notes: string }): Promise<void> {
  if (!isSupabaseConfigured) throw new Error(SERVER_REQUIRED);
  const { data, error } = await supabase.rpc(input.decision === 'approved' ? 'approve_owner_upgrade_request' : 'reject_owner_upgrade_request', {
    p_request_id: input.requestId,
    p_admin_id: input.adminId,
    p_notes: input.notes.trim() || null,
  });
  if (error) throw error;
  if (data !== true) throw new Error('La solicitud ya no está pendiente.');
}

export async function fetchPendingBankTransferProofs(): Promise<AdminBankTransferProof[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('bank_transfer_proofs')
    .select(`
      id,payment_order_id,receipt_path,original_file_name,sender_name,bank_reference,transferred_at,created_at,
      payment_order:rental_payment_orders!bank_transfer_proofs_payment_order_id_fkey(amount,currency,payment_reference),
      property:properties!bank_transfer_proofs_property_id_fkey(title),
      tenant:users!bank_transfer_proofs_tenant_id_fkey(name,email),
      owner:users!bank_transfer_proofs_owner_id_fkey(name)
    `)
    .eq('status', 'submitted')
    .order('created_at', { ascending: true })
    .limit(QUEUE_LIMIT);
  if (error) throw error;
  return (data as unknown as Record<string, unknown>[]).map(mapAdminBankTransferProof);
}

export async function openBankTransferReceipt(receiptPath: string): Promise<void> {
  await WebBrowser.openBrowserAsync(await createReceiptUrl(receiptPath));
}

export async function reviewBankTransferProof(input: { proofId: string; decision: ReviewDecision; notes: string }): Promise<void> {
  if (!isSupabaseConfigured) throw new Error(SERVER_REQUIRED);
  const fallback = 'No se pudo revisar el comprobante.';
  const result = await invokePaymentFunction('bank-transfer-review', {
    proofId: input.proofId,
    decision: input.decision,
    reviewNotes: input.notes.trim() || undefined,
  }, fallback);
  if (!result.proof || !result.order) throw new Error(typeof result.error === 'string' ? result.error : fallback);
}

export async function fetchAdminBenefitRequests(): Promise<AdminBenefitRequest[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('owner_benefit_requests')
    .select('id,benefit_type,subject,message,priority,status,created_at')
    .in('status', ['open', 'in_progress'])
    .order('created_at', { ascending: true })
    .limit(QUEUE_LIMIT);
  if (error) throw error;
  return sortAdminBenefitRequests((data as Record<string, unknown>[]).map(mapAdminBenefitRequest));
}

export async function updateAdminBenefitRequest(input: { requestId: string; status: AdminBenefitStatusChange; adminId: string }): Promise<void> {
  if (!isSupabaseConfigured) throw new Error(SERVER_REQUIRED);
  const { data, error } = await supabase.rpc('admin_update_owner_benefit_request', {
    p_request_id: input.requestId,
    p_status: input.status,
    p_admin_id: input.adminId,
  });
  if (error) throw error;
  if (data !== true) throw new Error('La solicitud ya no está disponible.');
}

export type AdminPendingCounts = { ownerRequests: number; bankProofs: number };

export async function fetchAdminPendingCounts(): Promise<AdminPendingCounts> {
  if (!isSupabaseConfigured) return { ownerRequests: 0, bankProofs: 0 };
  const [ownerRequests, bankProofs] = await Promise.all([
    supabase.from('owner_upgrade_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    supabase.from('bank_transfer_proofs').select('id', { count: 'exact', head: true }).eq('status', 'submitted'),
  ]);
  if (ownerRequests.error) throw ownerRequests.error;
  if (bankProofs.error) throw bankProofs.error;
  return { ownerRequests: ownerRequests.count ?? 0, bankProofs: bankProofs.count ?? 0 };
}
