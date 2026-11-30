import { describe, expect, test } from 'bun:test';

import { InputError } from '../../supabase/functions/_shared/http';
import { parseCreatePropertyInput, parseUpdatePropertyInput } from '../../supabase/functions/_shared/property-input';

const validCreate = {
  title: 'Apartamento con vistas',
  description: 'Una propiedad amplia y luminosa en el centro.',
  location: 'Malabo',
  coordinates: { latitude: 3.7504, longitude: 8.7371 },
  price: 450000,
  price_type: 'per_month',
  bedrooms: 2,
  bathrooms: 1,
  amenities: ['Seguridad', 'Internet'],
  image_paths: ['owner-id/property-id/photo.jpg'],
};

describe('property Edge Function validation', () => {
  test('normalizes valid create input', () => {
    const result = parseCreatePropertyInput({ ...validCreate, service_fee_amount: 5000, cleaning_fee_amount: 2500, tax_amount: 1000, security_deposit_amount: 30000 });
    expect(result.priceType).toBe('per_month');
    expect(result.category).toBe('Apartamentos');
    expect(result.amenities.length).toBe(2);
    // Se guarda como { lat, lng }, la forma de public.properties que lee la web.
    expect(result.coordinates).toEqual({ lat: 3.7504, lng: 8.7371 });
    expect(result.fees).toEqual({ serviceFeeAmount: 5000, cleaningFeeAmount: 2500, taxAmount: 1000, securityDepositAmount: 30000, electricityFeeAmount: 0, waterFeeAmount: 0 });
  });

  test('los clientes anteriores siguen creando con cargos cero', () => {
    expect(parseCreatePropertyInput(validCreate).fees).toEqual({ serviceFeeAmount: 0, cleaningFeeAmount: 0, taxAmount: 0, securityDepositAmount: 0, electricityFeeAmount: 0, waterFeeAmount: 0 });
  });

  test('guarda el tipo elegido por el propietario y rechaza tipos desconocidos', () => {
    expect(parseCreatePropertyInput({ ...validCreate, category: 'Casas' }).category).toBe('Casas');
    expect(() => parseCreatePropertyInput({ ...validCreate, category: 'Hotel' })).toThrow('tipo de vivienda');
  });

  test('rechaza cargos negativos y fraccionarios', () => {
    expect(() => parseCreatePropertyInput({ ...validCreate, service_fee_amount: -1 })).toThrow();
    expect(() => parseCreatePropertyInput({ ...validCreate, cleaning_fee_amount: 1.5 })).toThrow('importe entero');
  });

  test('rejects unsupported price modes', () => {
    let error: unknown;
    try {
      parseCreatePropertyInput({ ...validCreate, price_type: 'weekly' });
    } catch (cause) {
      error = cause;
    }
    expect(error instanceof InputError).toBe(true);
  });

  test('rejects missing or out-of-range property coordinates', () => {
    expect(() => parseCreatePropertyInput({ ...validCreate, coordinates: null })).toThrow('Selecciona la ubicación');
    expect(() => parseCreatePropertyInput({ ...validCreate, coordinates: { latitude: 91, longitude: 8.7371 } })).toThrow('Las coordenadas');
  });

  test('acepta coordenadas ya en la forma { lat, lng }', () => {
    expect(parseCreatePropertyInput({ ...validCreate, coordinates: { lat: 1.83, lng: 9.81 } }).coordinates).toEqual({ lat: 1.83, lng: 9.81 });
  });

  test('rejects invalid update prices', () => {
    let error: unknown;
    try {
      parseUpdatePropertyInput({
        property_id: 'property-id',
        title: 'Título válido',
        description: 'Descripción suficientemente larga.',
        price: -1,
      });
    } catch (cause) {
      error = cause;
    }
    expect(error instanceof InputError).toBe(true);
  });

  test('conserva los campos omitidos y valida los cambios de clasificación y licencia', () => {
    const base = { title: validCreate.title, description: validCreate.description, price: validCreate.price, property_id: 'property-id' };
    expect(parseUpdatePropertyInput(base).details.tourist_license_number).toBeUndefined();
    expect(parseUpdatePropertyInput({ ...base, category: 'Casas', features: ['Internet'], tourist_license_number: ' ab-123 ' }).details)
      .toEqual({ category: 'Casas', features: ['Internet'], tourist_license_number: 'AB-123' });
    expect(parseUpdatePropertyInput({ ...base, features: [], tourist_license_number: ' ' }).details)
      .toEqual({ features: [], tourist_license_number: null });
    expect(() => parseUpdatePropertyInput({ ...base, category: 'Hotel' })).toThrow('tipo de vivienda');
    expect(() => parseUpdatePropertyInput({ ...base, features: [''] })).toThrow('Servicios');
    expect(parseCreatePropertyInput({ ...validCreate, tourist_license_number: ' ab-123 ' }).licenseNumber).toBe('AB-123');
  });

  test('la actualización antigua no borra cargos y la nueva acepta importes', () => {
    const base = { property_id: 'property-id', title: 'Título válido', description: 'Descripción suficientemente larga.', price: 450000 };
    expect(parseUpdatePropertyInput(base).fees).toEqual({});
    expect(parseUpdatePropertyInput({ ...base, security_deposit_amount: 30000 }).fees).toEqual({ securityDepositAmount: 30000 });
  });
});
