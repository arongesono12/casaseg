import { InputError } from './http.ts';
import { number, stringArray, text } from './validate.ts';

const priceTypes = new Set(['per_month', 'per_night', 'sale']);
const propertyCategories = new Set(['Apartamentos', 'Casas', 'Estudios']);

type FeeAmounts = {
  serviceFeeAmount: number;
  cleaningFeeAmount: number;
  taxAmount: number;
  securityDepositAmount: number;
  electricityFeeAmount: number;
  waterFeeAmount: number;
};

function feeAmount(value: unknown, label: string): number {
  const amount = number(value, label, 0, 10_000_000_000);
  if (!Number.isSafeInteger(amount)) throw new InputError(`${label} debe ser un importe entero en FCFA.`);
  return amount;
}

function propertyCategory(value: unknown): CreatePropertyInput['category'] {
  const category = text(value, 'Tipo de vivienda', 1, 60);
  if (!propertyCategories.has(category)) throw new InputError('El tipo de vivienda no es válido.');
  return category as CreatePropertyInput['category'];
}

function optionalLicenseNumber(value: unknown) {
  return text(value, 'Número de licencia', 0, 120).toUpperCase() || null;
}

export type CreatePropertyInput = {
  licenseNumber?: string | null;
  licenseAuthority?: string | null;
  licenseJurisdiction?: string | null;
  title: string;
  description: string;
  category: 'Apartamentos' | 'Casas' | 'Estudios';
  location: string;
  /** Forma de public.properties.coordinates, la misma que escribe y lee la web. */
  coordinates: { lat: number; lng: number };
  price: number;
  fees: FeeAmounts;
  priceType: 'per_month' | 'per_night' | 'sale';
  bedrooms: number;
  bathrooms: number;
  amenities: string[];
  imagePaths: string[];
};

export type UpdatePropertyInput = Pick<CreatePropertyInput, 'title' | 'description' | 'price'> & {
  propertyId: string;
  fees: Partial<FeeAmounts>;
  details: { location?: string; coordinates?: CreatePropertyInput['coordinates']; bedrooms?: number; bathrooms?: number; manually_occupied?: boolean; category?: CreatePropertyInput['category']; features?: string[]; tourist_license_number?: string | null; tourist_license_authority?: string | null; regulatory_jurisdiction?: string | null };
};

function propertyCoordinates(coordinates: unknown) {
  if (!coordinates || typeof coordinates !== 'object' || Array.isArray(coordinates)) {
    throw new InputError('Selecciona la ubicación de la vivienda en el mapa.');
  }
  // El selector de la app envía { latitude, longitude }; se acepta también
  // { lat, lng } y se guarda siempre así, porque es lo que lee la web.
  const point = coordinates as Record<string, unknown>;
  const lat = point.lat ?? point.latitude;
  const lng = point.lng ?? point.longitude;
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90
    || typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new InputError('Las coordenadas de la vivienda no son válidas.');
  }
  return { lat, lng };
}

export function parseCreatePropertyInput(body: Record<string, unknown>): CreatePropertyInput {
  const priceType = text(body.price_type, 'Modalidad de precio', 1, 30);
  if (!priceTypes.has(priceType)) throw new InputError('La modalidad de precio no es válida.');
  // Los clientes anteriores no envían categoría; mantienen el valor histórico.
  const category = propertyCategory(body.category ?? 'Apartamentos');
  const coordinates = propertyCoordinates(body.coordinates);

  return {
    title: text(body.title, 'Título', 3, 140),
    description: text(body.description, 'Descripción', 10, 5000),
    category,
    ...(body.tourist_license_number !== undefined && { licenseNumber: optionalLicenseNumber(body.tourist_license_number) }),
    ...(body.tourist_license_authority !== undefined && { licenseAuthority: text(body.tourist_license_authority, 'Autoridad emisora', 0, 160) || null }),
    ...(body.regulatory_jurisdiction !== undefined && { licenseJurisdiction: text(body.regulatory_jurisdiction, 'Jurisdicción', 0, 160) || null }),
    location: text(body.location, 'Ubicación', 2, 240),
    coordinates,
    price: number(body.price, 'Precio', 1, 10_000_000_000),
    fees: {
      serviceFeeAmount: feeAmount(body.service_fee_amount ?? 0, 'Servicio'),
      cleaningFeeAmount: feeAmount(body.cleaning_fee_amount ?? 0, 'Limpieza'),
      taxAmount: feeAmount(body.tax_amount ?? 0, 'Impuestos'),
      securityDepositAmount: feeAmount(body.security_deposit_amount ?? 0, 'Depósito/fianza'),
      electricityFeeAmount: feeAmount(body.electricity_fee_amount ?? 0, 'Luz'),
      waterFeeAmount: feeAmount(body.water_fee_amount ?? 0, 'Agua'),
    },
    priceType: priceType as CreatePropertyInput['priceType'],
    bedrooms: number(body.bedrooms, 'Dormitorios', 0, 50),
    bathrooms: number(body.bathrooms, 'Baños', 0, 50),
    amenities: stringArray(body.amenities ?? [], 'Servicios', 50, 80),
    imagePaths: stringArray(body.image_paths ?? [], 'Imágenes', 10, 500),
  };
}

function propertyCount(value: unknown, field: string) {
  if (typeof value !== 'number' || !Number.isInteger(value)) throw new InputError(`${field} debe ser un número entero.`);
  return number(value, field, 0, 50);
}

export function parseUpdatePropertyInput(body: Record<string, unknown>): UpdatePropertyInput {
  const occupied = body.manually_occupied;
  if (occupied !== undefined && typeof occupied !== 'boolean') throw new InputError('El estado de ocupación no es válido.');
  return {
    details: {
      ...(body.category !== undefined && { category: propertyCategory(body.category) }),
      ...(body.features !== undefined && { features: stringArray(body.features, 'Servicios', 50, 80) }),
      ...(body.tourist_license_number !== undefined && { tourist_license_number: optionalLicenseNumber(body.tourist_license_number) }),
      ...(body.tourist_license_authority !== undefined && { tourist_license_authority: text(body.tourist_license_authority, 'Autoridad emisora', 0, 160) || null }),
      ...(body.regulatory_jurisdiction !== undefined && { regulatory_jurisdiction: text(body.regulatory_jurisdiction, 'Jurisdicción', 0, 160) || null }),
      ...(body.location !== undefined && { location: text(body.location, 'Ubicación', 2, 240) }),
      ...(body.coordinates !== undefined && { coordinates: propertyCoordinates(body.coordinates) }),
      ...(body.bedrooms !== undefined && { bedrooms: propertyCount(body.bedrooms, 'Dormitorios') }),
      ...(body.bathrooms !== undefined && { bathrooms: propertyCount(body.bathrooms, 'Baños') }),
      ...(occupied !== undefined && { manually_occupied: occupied }),
    },
    propertyId: text(body.property_id, 'Identificador de propiedad', 1, 100),
    title: text(body.title, 'Título', 3, 140),
    description: text(body.description, 'Descripción', 10, 5000),
    price: number(body.price, 'Precio', 1, 10_000_000_000),
    fees: {
      ...(body.service_fee_amount !== undefined && { serviceFeeAmount: feeAmount(body.service_fee_amount, 'Servicio') }),
      ...(body.cleaning_fee_amount !== undefined && { cleaningFeeAmount: feeAmount(body.cleaning_fee_amount, 'Limpieza') }),
      ...(body.tax_amount !== undefined && { taxAmount: feeAmount(body.tax_amount, 'Impuestos') }),
      ...(body.security_deposit_amount !== undefined && { securityDepositAmount: feeAmount(body.security_deposit_amount, 'Depósito/fianza') }),
      ...(body.electricity_fee_amount !== undefined && { electricityFeeAmount: feeAmount(body.electricity_fee_amount, 'Luz') }),
      ...(body.water_fee_amount !== undefined && { waterFeeAmount: feeAmount(body.water_fee_amount, 'Agua') }),
    },
  };
}
