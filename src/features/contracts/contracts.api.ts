import { Platform } from 'react-native';

import {
  buildLeaseContractHtml,
  CANCELLATION_REQUEST_COLUMNS,
  cancellationReasonError,
  DEFAULT_LEASE_TERMS,
  LEASE_CONTRACT_COLUMNS,
  mapCancellationRequest,
  mapLeaseContract,
  normalizeSignerName,
  type LeaseContract,
  type LeaseContractCancellationRequest,
  type LeaseContractRow,
  type LeaseContractTerms,
} from '@/features/contracts/lease-contract.model';
import { exportPdf, pdfFileName, type PdfAction } from '@/lib/pdf-export';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type { LeaseContract, LeaseContractCancellationRequest, LeaseContractStatus } from '@/features/contracts/lease-contract.model';

export const contractKeys = { all: ['lease-contracts'] as const, cancellations: ['lease-contracts', 'cancellations'] as const };

/** Identifica el cliente en la firma, igual que la web guarda navigator.userAgent. */
const MOBILE_USER_AGENT = `CasasEG Expo (${Platform.OS} ${String(Platform.Version)})`;
/** Mismo nivel de garantía que registra la web para una sesión iniciada. */
const ASSURANCE_LEVEL = 'authenticated_session';

/** Contratos donde el perfil es arrendador o arrendatario; RLS filtra el resto. */
export async function fetchContracts(): Promise<LeaseContract[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('lease_contracts')
    .select(LEASE_CONTRACT_COLUMNS)
    .order('updated_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data as unknown as LeaseContractRow[]).map(mapLeaseContract);
}

/**
 * Firma la parte que corresponde al llamante. sign_lease_contract decide en el
 * servidor si es arrendador o arrendatario, guarda la firma, pasa el contrato a
 * partially_signed/signed y escribe el evento de auditoría.
 */
export async function signContract(contractId: string, signerName: string | undefined): Promise<LeaseContract> {
  if (!isSupabaseConfigured) throw new Error('La firma requiere conexión con el servidor de CasasEG.');
  const { data, error } = await supabase.rpc('sign_lease_contract', {
    p_contract_id: contractId,
    p_signer_name: normalizeSignerName(signerName),
    p_user_agent: MOBILE_USER_AGENT,
    p_assurance_level: ASSURANCE_LEVEL,
  });
  if (error) throw error;
  return mapLeaseContract(data as LeaseContractRow);
}

/**
 * Fecha de entrada (set_lease_contract_move_in_date), igual que la web: solo el
 * propietario y antes de cualquier firma. Queda en el snapshot y el hash se
 * recalcula. CasasEG retiene el primer pago hasta 48 h después de esta fecha.
 */
export async function setContractMoveInDate(contractId: string, moveInDate: string): Promise<LeaseContract> {
  if (!isSupabaseConfigured) throw new Error('Los contratos requieren conexión con el servidor de CasasEG.');
  const { data, error } = await supabase.rpc('set_lease_contract_move_in_date', {
    p_contract_id: contractId,
    p_move_in_date: moveInDate,
  });
  if (error) throw error;
  return mapLeaseContract(data as LeaseContractRow);
}

/**
 * Abre el documento para imprimir o guardar como PDF, como el botón de la web,
 * y deja constancia en contract_audit_events. El registro de auditoría no debe
 * impedir ver el contrato: si falla, se informa al llamante después de abrirlo.
 */
export async function openContractDocument(contract: LeaseContract, actorId: string | undefined, action: PdfAction = 'view'): Promise<void> {
  await exportPdf(buildLeaseContractHtml(contract), action, pdfFileName('contrato', contract.contractNumber || contract.id.slice(0, 8)), contract.propertyTitle);
  if (!isSupabaseConfigured || !actorId) return;
  const { error } = await supabase.from('contract_audit_events').insert({
    contract_id: contract.id,
    actor_id: actorId,
    event_type: 'downloaded',
    metadata: { client: MOBILE_USER_AGENT },
  });
  if (error) throw error;
}

/** Solicitudes de anulación pendientes de los contratos visibles. */
export async function fetchPendingCancellationRequests(contractIds: string[]): Promise<LeaseContractCancellationRequest[]> {
  if (!isSupabaseConfigured || contractIds.length === 0) return [];
  const { data, error } = await supabase
    .from('lease_contract_cancellation_requests')
    .select(CANCELLATION_REQUEST_COLUMNS)
    .in('contract_id', contractIds)
    .eq('status', 'pending');
  if (error) throw error;
  return (data as unknown as Record<string, unknown>[]).map(mapCancellationRequest);
}

/**
 * Pide anular el contrato. request_lease_contract_cancellation comprueba que el
 * llamante es parte, que el contrato no está anulado y que no hay otra pendiente.
 */
export async function requestContractCancellation(contractId: string, reason: string): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('La anulación requiere conexión con el servidor de CasasEG.');
  const reasonError = cancellationReasonError(reason);
  if (reasonError) throw new Error(reasonError);
  const { error } = await supabase.rpc('request_lease_contract_cancellation', { p_contract_id: contractId, p_reason: reason.trim() });
  if (error) throw error;
}

/** Solo responde la otra parte; aceptar falla si hay un pago en curso. */
export async function respondContractCancellation(requestId: string, accept: boolean, note?: string): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('La anulación requiere conexión con el servidor de CasasEG.');
  const { error } = await supabase.rpc('respond_lease_contract_cancellation', {
    p_request_id: requestId,
    p_accept: accept,
    p_note: note?.trim() || null,
  });
  if (error) throw error;
}

/** Solo quien la pidió puede retirarla. */
export async function withdrawContractCancellation(requestId: string): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('La anulación requiere conexión con el servidor de CasasEG.');
  const { error } = await supabase.rpc('withdraw_lease_contract_cancellation', { p_request_id: requestId });
  if (error) throw error;
}

export type LeaseTemplate = {
  id: string;
  propertyId: string;
  title: string;
  version: number;
  status: 'draft' | 'active' | 'archived';
  terms: LeaseContractTerms;
};

type LeaseTemplateRow = { id: string; property_id: string; title: string | null; version: number | null; status: LeaseTemplate['status']; terms: Partial<LeaseContractTerms> | null };

function mapTemplate(row: LeaseTemplateRow): LeaseTemplate {
  return {
    id: String(row.id),
    propertyId: String(row.property_id),
    title: row.title?.trim() || 'Contrato de arrendamiento',
    version: Number(row.version) || 1,
    status: row.status,
    terms: { ...DEFAULT_LEASE_TERMS, ...(row.terms ?? {}) },
  };
}

/** Plantilla contractual de una vivienda (una por propiedad). */
export async function fetchLeaseTemplate(propertyId: string): Promise<LeaseTemplate | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase
    .from('lease_contract_templates')
    .select('id,property_id,title,version,status,terms')
    .eq('property_id', propertyId)
    .maybeSingle();
  if (error) throw error;
  return data ? mapTemplate(data as LeaseTemplateRow) : null;
}

/**
 * Devuelve la plantilla activa de la vivienda y, si no hay ninguna, activa una
 * con los términos por defecto (los mismos DEFAULT_LEASE_TERMS de la web).
 */
export async function ensureActiveLeaseTemplate(propertyId: string, ownerId: string): Promise<LeaseTemplate> {
  const current = await fetchLeaseTemplate(propertyId);
  if (current?.status === 'active') return current;
  return saveLeaseTemplate({ propertyId, ownerId, title: current?.title ?? 'Contrato de arrendamiento', terms: current?.terms ?? DEFAULT_LEASE_TERMS, activate: true });
}

/**
 * Genera el contrato de un acuerdo confirmado por ambas partes. El servidor
 * construye el snapshot (incluidos nombre y email del arrendatario, que la RLS
 * no deja leer desde la app), calcula el hash y avisa al arrendatario. Repetir
 * la llamada devuelve el mismo contrato.
 */
export async function generateLeaseContract(agreementId: string): Promise<LeaseContract> {
  if (!isSupabaseConfigured) throw new Error('Los contratos requieren conexión con el servidor de CasasEG.');
  const { data, error } = await supabase.rpc('generate_lease_contract', { p_agreement_id: agreementId });
  if (error) throw error;
  return mapLeaseContract(data as LeaseContractRow);
}

/**
 * Guarda la plantilla incrementando la versión, igual que saveLeaseTemplate en
 * la web. Los contratos ya generados no cambian: guardan su propio snapshot.
 */
export async function saveLeaseTemplate(input: { propertyId: string; ownerId: string; title: string; terms: LeaseContractTerms; activate: boolean }): Promise<LeaseTemplate> {
  if (!isSupabaseConfigured) throw new Error('Las plantillas requieren conexión con el servidor de CasasEG.');
  const existing = await fetchLeaseTemplate(input.propertyId);
  const { data, error } = await supabase
    .from('lease_contract_templates')
    .upsert({
      property_id: input.propertyId,
      owner_id: input.ownerId,
      title: input.title.trim() || 'Contrato de arrendamiento',
      terms: input.terms,
      status: input.activate ? 'active' : 'draft',
      version: existing ? existing.version + 1 : 1,
    }, { onConflict: 'property_id' })
    .select('id,property_id,title,version,status,terms')
    .single();
  if (error) throw error;
  return mapTemplate(data as LeaseTemplateRow);
}
