import { functionErrorMessage } from '@/lib/function-error';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

type PropertyPatch = {
  title: string;
  price: number;
  description: string;
  location?: string;
  coordinates?: { latitude: number; longitude: number };
  bedrooms?: number;
  bathrooms?: number;
  manuallyOccupied?: boolean;
  category?: string;
  amenities?: string[];
  touristLicenseNumber?: string;
  touristLicenseAuthority?: string;
  licenseJurisdiction?: string;
  serviceFeeAmount: number;
  cleaningFeeAmount: number;
  taxAmount: number;
  securityDepositAmount: number;
  electricityFeeAmount: number;
  waterFeeAmount: number;
};

export async function updateProperty(propertyId: string, patch: PropertyPatch) {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.functions.invoke('update-property', {
    body: {
      property_id: propertyId,
      title: patch.title,
      price: patch.price,
      description: patch.description,
      location: patch.location,
      coordinates: patch.coordinates,
      bedrooms: patch.bedrooms,
      bathrooms: patch.bathrooms,
      manually_occupied: patch.manuallyOccupied,
      category: patch.category,
      features: patch.amenities,
      tourist_license_number: patch.touristLicenseNumber,
      tourist_license_authority: patch.touristLicenseAuthority,
      regulatory_jurisdiction: patch.licenseJurisdiction,
      service_fee_amount: patch.serviceFeeAmount,
      cleaning_fee_amount: patch.cleaningFeeAmount,
      tax_amount: patch.taxAmount,
      security_deposit_amount: patch.securityDepositAmount,
      electricity_fee_amount: patch.electricityFeeAmount,
      water_fee_amount: patch.waterFeeAmount,
    },
  });
  if (error) throw new Error(await functionErrorMessage(error, 'No se pudieron guardar los cambios. Inténtalo de nuevo.'));
}
