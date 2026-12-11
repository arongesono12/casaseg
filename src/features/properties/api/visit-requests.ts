import {
  fromMeetingDateTime,
  visitStatusFromAgreement,
  type VisitRequestStatus,
} from '@/features/visits/visit-schedule';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

// Las visitas se guardan en public.agreements, el acuerdo de reunión que usa la
// web (agreementService). Un acuerdo confirmado por las dos partes es el que
// habilita generar el contrato de arrendamiento, así que el mismo registro
// sirve para la visita y para el resto del alquiler en ambas apps.

export type VisitRequest = {
  id: string;
  propertyId: string;
  propertyTitle: string;
  proposedAt: string;
  status: VisitRequestStatus;
  note: string;
  clientId: string;
  ownerId: string;
  /** Foto y ubicación de la vivienda para la tarjeta de «Mis visitas». */
  propertyImage?: string;
  propertyLocation?: string;
};

export const visitRequestKeys = {
  all: ['visit-requests'] as const,
  owner: (profileId: string) => ['visit-requests', 'owner', profileId] as const,
  mine: (profileId: string) => ['visit-requests', 'mine', profileId] as const,
};

const AGREEMENT_COLUMNS = 'id,property_id,client_id,owner_id,meeting_date,meeting_time,notes,status,client_confirmed,owner_confirmed,client_confirmed_at,owner_confirmed_at,updated_at,properties(title,location,image_urls)';

type AgreementProperty = { title?: unknown; location?: unknown; image_urls?: unknown };

export type AgreementRow = {
  id: unknown;
  property_id: unknown;
  client_id: unknown;
  owner_id: unknown;
  meeting_date: unknown;
  meeting_time: unknown;
  notes: unknown;
  status: unknown;
  client_confirmed?: unknown;
  owner_confirmed?: unknown;
  client_confirmed_at?: unknown;
  owner_confirmed_at?: unknown;
  updated_at?: unknown;
  properties?: AgreementProperty | AgreementProperty[] | null;
};

export function mapAgreementToVisit(row: AgreementRow): VisitRequest {
  const property = Array.isArray(row.properties) ? row.properties[0] : row.properties;
  const meeting = fromMeetingDateTime(row.meeting_date, row.meeting_time);

  return {
    id: String(row.id),
    propertyId: String(row.property_id),
    propertyTitle: typeof property?.title === 'string' && property.title ? property.title : 'Propiedad',
    proposedAt: (meeting ?? new Date(String(row.updated_at ?? Date.now()))).toISOString(),
    status: visitStatusFromAgreement(row.status),
    note: typeof row.notes === 'string' ? row.notes : '',
    clientId: String(row.client_id),
    ownerId: String(row.owner_id),
    ...(Array.isArray(property?.image_urls) && typeof property.image_urls[0] === 'string' ? { propertyImage: property.image_urls[0] } : {}),
    ...(typeof property?.location === 'string' && property.location ? { propertyLocation: property.location } : {}),
  };
}

function requireBackend() {
  // Sin servidor no hay a quién enviar la solicitud: fingir el envío dejaba al
  // usuario creyendo que el propietario la había recibido.
  if (!isSupabaseConfigured) throw new Error('Las visitas necesitan conexión con el servidor de CasasEG.');
}

/** Solicitudes recibidas por el propietario. */
export async function fetchOwnerVisitRequests(profileId: string): Promise<VisitRequest[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('agreements')
    .select(AGREEMENT_COLUMNS)
    .eq('owner_id', profileId)
    .order('meeting_date', { ascending: true });
  if (error) throw error;
  return (data as unknown as AgreementRow[]).map(mapAgreementToVisit);
}

/** Solicitudes enviadas por el usuario actual. */
export async function fetchMyVisitRequests(profileId: string): Promise<VisitRequest[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('agreements')
    .select(AGREEMENT_COLUMNS)
    .eq('client_id', profileId)
    .order('meeting_date', { ascending: true });
  if (error) throw error;
  return (data as unknown as AgreementRow[]).map(mapAgreementToVisit);
}

/** RPC que aplica cada intención; cancelar y rechazar guardan `rejected`, como la web. */
export function agreementRpcFor(status: VisitRequestStatus): 'confirm_meeting_agreement' | 'reject_meeting_agreement' {
  if (status === 'accepted') return 'confirm_meeting_agreement';
  if (status === 'rejected' || status === 'cancelled') return 'reject_meeting_agreement';
  throw new Error('Cambio de estado no admitido.');
}

/**
 * Confirma o rechaza en el servidor, que comprueba que quien actúa es parte del
 * acuerdo y calcula el estado. Las transiciones que ofrece la interfaz están en
 * visit-schedule.ts.
 */
export async function updateVisitRequestStatus(id: string, status: VisitRequestStatus): Promise<void> {
  requireBackend();
  const { error } = await supabase.rpc(agreementRpcFor(status), { p_agreement_id: id });
  if (error) throw error;
}
