import * as Network from 'expo-network';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { usePropertyDraft } from '@/features/owner/property-draft.store';

type Draft = ReturnType<typeof usePropertyDraft.getState>;
export async function publishProperty(draft: Draft, imagePaths: string[]) {
  const network = await Network.getNetworkStateAsync();
  if (!network.isConnected) throw new Error('La publicación final requiere conexión. El borrador sigue guardado.');
  if (!isSupabaseConfigured) return `draft-${Date.now()}`;
  const { data, error } = await supabase.functions.invoke('create-property', { body: { title: draft.title, tourist_license_number: draft.touristLicenseNumber?.trim() || undefined, tourist_license_authority: draft.touristLicenseAuthority?.trim() || undefined, regulatory_jurisdiction: draft.licenseJurisdiction?.trim() || undefined, description: draft.description, category: draft.category, location: draft.location, coordinates: draft.coordinates, price: Number(draft.price), price_type: draft.priceType, service_fee_amount: Number(draft.serviceFeeAmount ?? 0), cleaning_fee_amount: Number(draft.cleaningFeeAmount ?? 0), tax_amount: Number(draft.taxAmount ?? 0), security_deposit_amount: Number(draft.securityDepositAmount ?? 0), electricity_fee_amount: Number(draft.electricityFeeAmount ?? 0), water_fee_amount: Number(draft.waterFeeAmount ?? 0), bedrooms: Number(draft.bedrooms), bathrooms: Number(draft.bathrooms), amenities: draft.amenities, image_paths: imagePaths } });
  if (error) throw error;
  return String(data.id);
}
