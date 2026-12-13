import type { CancellationPolicy, RentalCategory, TouristLicenseStatus } from '@/types';

// Valores que admite public.properties (migración web 052_compliance_by_design).
// Lo que no se reconoce cae en el valor por defecto de la tabla, como en la web.
const rentalCategories: readonly RentalCategory[] = ['long_term', 'short_term', 'tourist', 'sale'];
const cancellationPolicies: readonly CancellationPolicy[] = ['flexible', 'standard', 'strict', 'custom'];
const licenseStatuses: readonly TouristLicenseStatus[] = ['not_required', 'pending', 'verified', 'rejected', 'expired'];

export function parseRentalCategory(value: unknown): RentalCategory {
  return rentalCategories.find((item) => item === value) ?? 'long_term';
}

export function parseCancellationPolicy(value: unknown): CancellationPolicy {
  return cancellationPolicies.find((item) => item === value) ?? 'standard';
}

/** undefined si el estado es desconocido: la ficha no debe darlo por «No requerida». */
export function parseLicenseStatus(value: unknown): TouristLicenseStatus | undefined {
  if (value === undefined || value === null || value === '') return 'not_required';
  return licenseStatuses.find((item) => item === value);
}
