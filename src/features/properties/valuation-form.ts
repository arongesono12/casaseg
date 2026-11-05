import type { Property } from '@/types';
import type {
  ValuationCondition,
  ValuationExtra,
  ValuationInput,
  ValuationOrientation,
} from '@/features/properties/valuation';

// Port de la web (CasasEG-V1.5/src/utils/valuationForm.ts) para el Property de
// la app: solo trae `amenities` y las coordenadas como { latitude, longitude }.

/** Campos del formulario de valoración tal y como se escriben (texto). */
export interface ValuationFormState {
  builtArea: string;
  usableArea: string;
  bedrooms: string;
  bathrooms: string;
  yearBuilt: string;
  extras: ValuationExtra[];
  orientation: ValuationOrientation;
  condition: ValuationCondition;
}

/** Palabras de las características del anuncio que delatan cada extra. */
const EXTRA_HINTS: Record<ValuationExtra, readonly string[]> = {
  elevator: ['ascensor', 'elevator', 'ascenseur'],
  garage: ['garaje', 'parking', 'aparcamiento', 'garage', 'cochera'],
  terrace: ['terraza', 'terrace', 'terrasse', 'balcon'],
  storage: ['trastero', 'storage', 'debarras'],
};

const COMBINING_MARKS = new RegExp(`[${String.fromCharCode(0x300)}-${String.fromCharCode(0x36f)}]`, 'g');

const normalize = (value: string) => value.normalize('NFD').replace(COMBINING_MARKS, '').toLowerCase();

export const detectExtras = (features: readonly string[]): ValuationExtra[] => {
  const text = normalize(features.join(' '));
  return (Object.keys(EXTRA_HINTS) as ValuationExtra[]).filter((extra) =>
    EXTRA_HINTS[extra].some((hint) => text.includes(hint)),
  );
};

export const valuationFormFromProperty = (
  property: Pick<Property, 'area' | 'bedrooms' | 'bathrooms' | 'amenities'>,
): ValuationFormState => ({
  builtArea: property.area > 0 ? String(property.area) : '',
  usableArea: '',
  bedrooms: String(property.bedrooms ?? 0),
  bathrooms: String(property.bathrooms ?? 0),
  yearBuilt: '',
  extras: detectExtras(property.amenities ?? []),
  orientation: 'exterior',
  condition: 'good',
});

const optionalNumber = (value: string): number | undefined => {
  const trimmed = value.trim().replace(',', '.');
  return trimmed ? Number(trimmed) : undefined;
};

export const toValuationInput = (
  form: ValuationFormState,
  property: Pick<Property, 'priceType' | 'location' | 'city' | 'coordinates'>,
): ValuationInput => ({
  priceType: property.priceType,
  location: property.location,
  city: property.city,
  coordinates: property.coordinates
    ? { lat: property.coordinates.latitude, lng: property.coordinates.longitude }
    : undefined,
  builtArea: optionalNumber(form.builtArea) ?? Number.NaN,
  usableArea: optionalNumber(form.usableArea),
  bedrooms: optionalNumber(form.bedrooms) ?? Number.NaN,
  bathrooms: optionalNumber(form.bathrooms) ?? Number.NaN,
  yearBuilt: optionalNumber(form.yearBuilt),
  extras: form.extras,
  orientation: form.orientation,
  condition: form.condition,
});
