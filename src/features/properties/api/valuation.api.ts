import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { ValuationComparableSource } from '@/features/properties/valuation';
import type { PriceType } from '@/types';

// Testigos para la valoración automática: anuncios activos del mismo tipo de
// precio, igual que la web (src/services/supabase/valuationService.ts).

const COMPARABLES_LIMIT = 500;
const COMPARABLE_COLUMNS = 'id,title,location,city,coordinates,price,price_type,area,bedrooms,bathrooms,created_at';

type Row = {
  id: string;
  title: string | null;
  location: string | null;
  city: string | null;
  coordinates: unknown;
  price: number | string | null;
  price_type: PriceType;
  area: number | string | null;
  bedrooms: number | string | null;
  bathrooms: number | string | null;
  created_at: string | null;
};

/** public.properties.coordinates llega como { lat, lng } (web) o { latitude, longitude }. */
export function parseValuationPoint(value: unknown): ValuationComparableSource['coordinates'] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const point = value as Record<string, unknown>;
  const lat = Number(point.lat ?? point.latitude);
  const lng = Number(point.lng ?? point.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  return { lat, lng };
}

export function mapComparable(row: Row): ValuationComparableSource {
  return {
    id: row.id,
    title: row.title ?? '',
    location: row.location ?? '',
    city: row.city ?? undefined,
    coordinates: parseValuationPoint(row.coordinates),
    priceType: row.price_type,
    price: Number(row.price) || 0,
    area: Number(row.area) || 0,
    bedrooms: Number(row.bedrooms) || 0,
    bathrooms: Number(row.bathrooms) || 0,
    createdAt: row.created_at ?? undefined,
  };
}

export async function fetchValuationComparables(priceType: PriceType, signal?: AbortSignal): Promise<ValuationComparableSource[]> {
  if (!isSupabaseConfigured) return [];
  const { data, error } = await supabase.from('properties').select(COMPARABLE_COLUMNS)
    .eq('status', 'active').eq('price_type', priceType).gt('price', 0).gt('area', 0)
    .order('created_at', { ascending: false }).limit(COMPARABLES_LIMIT)
    .abortSignal(signal ?? new AbortController().signal);
  if (error) throw error;
  return (data as Row[]).map(mapComparable);
}
