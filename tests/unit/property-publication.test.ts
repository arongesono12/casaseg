import { describe, expect, mock, test } from 'bun:test';

mock.module('expo-network', () => ({ getNetworkStateAsync: async () => ({ isConnected: true }) }));
mock.module('@/lib/supabase', () => ({ isSupabaseConfigured: false, supabase: {} }));

const { createPropertyBody, parseWholeAmount, propertyDraftProblem } = await import('../../src/features/owner/property-publication');

const draft = {
  step: 7, touristLicenseNumber: '', touristLicenseAuthority: '', licenseJurisdiction: '',
  title: 'Piso luminoso', description: 'Piso de dos dormitorios cerca del puerto.', category: 'Apartamentos' as const,
  location: 'Malabo', coordinates: { latitude: 3.75, longitude: 8.78 }, price: '95.000', priceType: 'per_month' as const,
  serviceFeeAmount: '0', cleaningFeeAmount: '', taxAmount: '0', securityDepositAmount: '50 000', electricityFeeAmount: '0', waterFeeAmount: '0',
  bedrooms: '2', bathrooms: '1', amenities: [], images: [], set: () => undefined, reset: () => undefined,
};

describe('publicación de vivienda', () => {
  test('acepta importes con separadores de miles', () => {
    expect(parseWholeAmount('95.000')).toBe(95000);
    expect(parseWholeAmount('95 000 FCFA')).toBe(95000);
    expect(parseWholeAmount('1,250,000')).toBe(1250000);
    expect(Number.isNaN(parseWholeAmount('abc'))).toBe(true);
    expect(Number.isNaN(parseWholeAmount(''))).toBe(true);
  });

  test('envía enteros a la Edge Function', () => {
    const body = createPropertyBody(draft, ['user/property/1.jpg']);
    expect(body.price).toBe(95000);
    expect(body.security_deposit_amount).toBe(50000);
    expect(body.cleaning_fee_amount).toBe(0);
    expect(body.bedrooms).toBe(2);
  });

  test('detecta antes de subir las fotos lo que el servidor rechazaría', () => {
    expect(propertyDraftProblem(draft)).toBeNull();
    expect(propertyDraftProblem({ ...draft, description: 'Corta' })).toContain('descripción');
    expect(propertyDraftProblem({ ...draft, price: 'consultar' })).toContain('precio');
    expect(propertyDraftProblem({ ...draft, title: 'A' })).toContain('título');
    expect(propertyDraftProblem({ ...draft, location: '' })).toContain('ubicación');
  });
});
