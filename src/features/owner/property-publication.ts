import * as Network from 'expo-network';
import { functionErrorMessage } from '@/lib/function-error';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { usePropertyDraft } from '@/features/owner/property-draft.store';

type Draft = ReturnType<typeof usePropertyDraft.getState>;

/**
 * Importe escrito a mano («95.000», «95 000», «95,000 FCFA») como entero.
 * Number() devolvería NaN o 95, y la Edge Function rechazaría la publicación
 * después de haber subido ya las fotos.
 */
export function parseWholeAmount(value: string | undefined): number {
  const digits = (value ?? '').replace(/[\s.,'’]|fcfa|xaf/gi, '');
  return /^\d+$/.test(digits) ? Number(digits) : Number.NaN;
}

/**
 * Las mismas reglas que `parseCreatePropertyInput` en la Edge Function. Se
 * comprueban antes de subir las fotos para no dejar archivos huérfanos ni
 * mostrar un error genérico al final del asistente.
 */
export function propertyDraftProblem(draft: Pick<Draft, 'title' | 'description' | 'location' | 'price' | 'bedrooms' | 'bathrooms' | 'images' | 'serviceFeeAmount' | 'cleaningFeeAmount' | 'taxAmount' | 'securityDepositAmount' | 'electricityFeeAmount' | 'waterFeeAmount'>): string | null {
  const title = draft.title.trim();
  if (title.length < 3 || title.length > 140) return 'El título debe tener entre 3 y 140 caracteres.';
  const description = draft.description.trim();
  if (description.length < 10 || description.length > 5000) return 'La descripción debe tener entre 10 y 5000 caracteres.';
  const location = draft.location.trim();
  if (location.length < 2 || location.length > 240) return 'Escribe la ubicación de la vivienda (mínimo 2 caracteres).';
  const price = parseWholeAmount(draft.price);
  if (!Number.isFinite(price) || price < 1) return 'Escribe el precio como un número entero en FCFA, por ejemplo 95000.';
  for (const [value, label] of [[draft.bedrooms, 'Dormitorios'], [draft.bathrooms, 'Baños']] as const) {
    const count = parseWholeAmount(value);
    if (!Number.isFinite(count) || count > 50) return `${label} debe ser un número entre 0 y 50.`;
  }
  const fees = [draft.serviceFeeAmount, draft.cleaningFeeAmount, draft.taxAmount, draft.securityDepositAmount, draft.electricityFeeAmount, draft.waterFeeAmount];
  if (fees.some((fee) => !Number.isFinite(parseWholeAmount(fee || '0')))) return 'Introduce importes enteros de 0 FCFA o más.';
  if (draft.images.length > 10) return 'Puedes subir un máximo de 10 fotos.';
  return null;
}

export function createPropertyBody(draft: Draft, imagePaths: string[]) {
  const amount = (value: string | undefined) => parseWholeAmount(value || '0');
  return {
    title: draft.title.trim(),
    tourist_license_number: draft.touristLicenseNumber?.trim() || undefined,
    tourist_license_authority: draft.touristLicenseAuthority?.trim() || undefined,
    regulatory_jurisdiction: draft.licenseJurisdiction?.trim() || undefined,
    description: draft.description.trim(),
    category: draft.category,
    location: draft.location.trim(),
    coordinates: draft.coordinates,
    price: parseWholeAmount(draft.price),
    price_type: draft.priceType,
    service_fee_amount: amount(draft.serviceFeeAmount),
    cleaning_fee_amount: amount(draft.cleaningFeeAmount),
    tax_amount: amount(draft.taxAmount),
    security_deposit_amount: amount(draft.securityDepositAmount),
    electricity_fee_amount: amount(draft.electricityFeeAmount),
    water_fee_amount: amount(draft.waterFeeAmount),
    bedrooms: amount(draft.bedrooms),
    bathrooms: amount(draft.bathrooms),
    amenities: draft.amenities,
    image_paths: imagePaths,
  };
}

export async function publishProperty(draft: Draft, imagePaths: string[]) {
  const network = await Network.getNetworkStateAsync();
  if (!network.isConnected) throw new Error('La publicación final requiere conexión. El borrador sigue guardado.');
  if (!isSupabaseConfigured) return `draft-${Date.now()}`;
  const { data, error } = await supabase.functions.invoke('create-property', { body: createPropertyBody(draft, imagePaths) });
  if (error) throw new Error(await functionErrorMessage(error, 'No se pudo publicar la vivienda. Inténtalo de nuevo.'));
  return String(data.id);
}
