import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export type CleaningProvider = { id: string; name: string; description: string; serviceArea: string };
export type PropertyCleaningOffer = {
  propertyId: string; providerId: string; providerName: string;
  providerDescription: string; serviceArea: string; scope: string; timing: string;
};

export async function listCleaningProviders(): Promise<CleaningProvider[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.from('cleaning_providers')
    .select('id,name,description,service_area').eq('active', true).order('name');
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: row.id, name: row.name,
    description: row.description || '', serviceArea: row.service_area || '' }));
}

export async function fetchPropertyCleaningOffer(propertyId: string): Promise<PropertyCleaningOffer | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.from('property_cleaning_offers')
    .select('property_id,provider_id,scope,timing,cleaning_providers(name,description,service_area)')
    .eq('property_id', propertyId).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const provider = data.cleaning_providers as unknown as { name: string; description: string; service_area: string } | null;
  if (!provider) return null;
  return { propertyId: data.property_id, providerId: data.provider_id,
    providerName: provider.name, providerDescription: provider.description || '',
    serviceArea: provider.service_area || '', scope: data.scope, timing: data.timing };
}

export async function savePropertyCleaningOffer(input: {
  propertyId: string; providerId: string | null; scope: string; timing: string;
}): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('Configura Supabase para guardar la oferta de limpieza.');
  if (!input.providerId) {
    const { error } = await supabase.from('property_cleaning_offers').delete().eq('property_id', input.propertyId);
    if (error) throw error;
    return;
  }
  if (input.scope.trim().length < 10 || input.timing.trim().length < 5) {
    throw new Error('Describe qué incluye la limpieza y cuándo se prestará.');
  }
  const { error } = await supabase.from('property_cleaning_offers').upsert({
    property_id: input.propertyId, provider_id: input.providerId,
    scope: input.scope.trim(), timing: input.timing.trim(), updated_at: new Date().toISOString(),
  }, { onConflict: 'property_id' });
  if (error) throw error;
}
