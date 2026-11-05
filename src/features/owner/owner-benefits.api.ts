import { type OwnerBenefitType } from '@/features/owner/owner-benefits';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type OwnerBenefitRequestStatus = 'open' | 'in_progress' | 'completed' | 'rejected';

export type OwnerBenefitRequest = {
  id: string;
  benefitType: OwnerBenefitType;
  subject: string;
  status: OwnerBenefitRequestStatus;
  createdAt: string;
};

export const ownerBenefitKeys = {
  requests: (profileId: string) => ['owner-benefit-requests', profileId] as const,
};

type BenefitRequestRow = { id: string; benefit_type: OwnerBenefitType; subject: string; status: OwnerBenefitRequestStatus; created_at: string };

function mapRequest(row: BenefitRequestRow): OwnerBenefitRequest {
  return { id: row.id, benefitType: row.benefit_type, subject: row.subject, status: row.status, createdAt: row.created_at };
}

/** El cupo se comprueba en el servidor, también si otra sesión acaba de gastarlo. */
export async function setPropertyFeatured(propertyId: string, featured: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_property_featured', { p_property_id: propertyId, p_featured: featured });
  if (error) throw error;
}

export async function fetchOwnerBenefitRequests(ownerId: string): Promise<OwnerBenefitRequest[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.from('owner_benefit_requests')
    .select('id,benefit_type,subject,status,created_at')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data as BenefitRequestRow[]).map(mapRequest);
}

export async function submitOwnerBenefitRequest(input: { benefitType: OwnerBenefitType; subject: string; message: string }): Promise<void> {
  const { error } = await supabase.rpc('submit_owner_benefit_request', {
    p_benefit_type: input.benefitType,
    p_subject: input.subject.trim(),
    p_message: input.message.trim(),
  });
  if (error) throw error;
}
