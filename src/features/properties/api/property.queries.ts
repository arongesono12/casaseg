import { properties as fallbackProperties } from '@/data/properties';
import type { PropertyFilters } from '@/features/properties/schemas/property-filters.schema';
import { promotedSince } from '@/features/promotions/promo-slides';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { mapProperty, PROPERTY_LIST_COLUMNS, PROPERTY_MAP_COLUMNS, type PropertyRow } from '@/features/properties/api/property.mapper';
import type { Property } from '@/types';

export const PROPERTY_PAGE_SIZE = 12;
const MAP_PAGE_SIZE = 200;
/** Más que las que se muestran: algunas se descartan por no tener foto. */
const PROMOTED_CANDIDATES = 10;

export type PropertyPage = {
  items: Property[];
  nextPage?: number;
};

/** Categorías con al menos una vivienda activa, sin depender de la página visible. */
export async function fetchPropertyCategories(signal?: AbortSignal): Promise<string[]> {
  if (!isSupabaseConfigured) return [...new Set(fallbackProperties.map((property) => property.category))];

  const categories: string[] = [];
  let cursor: string | null = null;
  for (;;) {
    // Una fila por categoría evita que muchas viviendas de un mismo tipo
    // oculten otras categorías en una página limitada de PostgREST.
    let query = supabase.from('properties').select('category').eq('status', 'active').order('category', { ascending: true }).limit(1);
    if (cursor !== null) query = query.gt('category', cursor);
    const { data, error } = await query.abortSignal(signal ?? new AbortController().signal);
    if (error) throw error;
    const raw = data?.[0]?.category;
    if (typeof raw !== 'string' || raw === cursor) return categories;
    cursor = raw;
    const category = raw.trim();
    if (category && category !== 'Todos') categories.push(category);
  }
}

export function usesPublicCatalog(filters: PropertyFilters) {
  return !filters.location && !filters.name && filters.category === 'Todos'
    && !filters.maxPrice && filters.availability === 'all' && filters.sort === 'recommended';
}

function compareCatalogPriority(left: PropertyRow, right: PropertyRow) {
  if (Boolean(left.is_featured) !== Boolean(right.is_featured)) return left.is_featured ? -1 : 1;
  const priority = Number(right.search_priority ?? 0) - Number(left.search_priority ?? 0);
  if (priority) return priority;
  const featured = Date.parse(String(right.featured_at ?? '')) - Date.parse(String(left.featured_at ?? ''));
  if (Number.isFinite(featured) && featured) return featured;
  return Date.parse(String(right.created_at ?? '')) - Date.parse(String(left.created_at ?? ''));
}

async function fetchPublicCatalogPage(offset: number, limit: number): Promise<PropertyRow[]> {
  const { data, error } = await supabase.rpc('list_public_active_properties_page', {
    p_offset: offset,
    p_limit: limit,
  });
  if (error) throw error;
  return ((data ?? []) as { property: PropertyRow }[])
    .map((entry) => entry.property)
    .filter(Boolean);
}

export async function fetchProperties(filters: PropertyFilters, signal?: AbortSignal) {
  if (!isSupabaseConfigured) return filterFallback(filters);
  if (usesPublicCatalog(filters)) {
    const rows = await fetchPublicCatalogPage(0, 20);
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    return rows.sort(compareCatalogPriority).map((row) => mapProperty(row));
  }
  let query = supabase.from('properties').select(PROPERTY_LIST_COLUMNS).eq('status', 'active').range(0, 19);
  if (filters.location) query = query.ilike('location', `%${filters.location}%`);
  if (filters.name) query = query.ilike('title', `%${filters.name}%`);
  if (filters.category !== 'Todos') query = query.eq('category', filters.category);
  if (filters.maxPrice) query = query.lte('price', Number(filters.maxPrice));
  if (filters.availability !== 'all') query = query.eq('is_occupied', filters.availability === 'occupied');
  if (filters.sort === 'rating') query = query.order('rating', { ascending: false });
  if (filters.sort === 'price-asc') query = query.order('price', { ascending: true });
  if (filters.sort === 'price-desc') query = query.order('price', { ascending: false });
  if (filters.sort === 'newest') query = query.order('created_at', { ascending: false });
  const { data, error } = await query.abortSignal(signal ?? new AbortController().signal);
  if (error) throw error;
  return (data as PropertyRow[]).map((row) => mapProperty(row));
}

export async function fetchPropertiesPage(filters: PropertyFilters, page: number, signal?: AbortSignal, pageSize = PROPERTY_PAGE_SIZE): Promise<PropertyPage> {
  const safePageSize = Math.min(48, Math.max(1, Math.floor(pageSize)));
  const from = page * safePageSize;
  const to = from + safePageSize - 1;

  if (!isSupabaseConfigured) {
    const filtered = filterFallback(filters);
    const items = filtered.slice(from, to + 1);
    return { items, nextPage: from + items.length < filtered.length ? page + 1 : undefined };
  }

  if (usesPublicCatalog(filters)) {
    const rows = await fetchPublicCatalogPage(from, safePageSize + 1);
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    return {
      items: rows.slice(0, safePageSize).sort(compareCatalogPriority).map((row) => mapProperty(row)),
      nextPage: rows.length > safePageSize ? page + 1 : undefined,
    };
  }

  let query = supabase.from('properties').select(PROPERTY_LIST_COLUMNS).eq('status', 'active').range(from, to + 1);
  if (filters.location) query = query.ilike('location', `%${filters.location}%`);
  if (filters.name) query = query.ilike('title', `%${filters.name}%`);
  if (filters.category !== 'Todos') query = query.eq('category', filters.category);
  if (filters.maxPrice) query = query.lte('price', Number(filters.maxPrice));
  if (filters.availability !== 'all') query = query.eq('is_occupied', filters.availability === 'occupied');
  if (filters.sort === 'rating') query = query.order('rating', { ascending: false });
  else if (filters.sort === 'price-asc') query = query.order('price', { ascending: true });
  else if (filters.sort === 'price-desc') query = query.order('price', { ascending: false });
  else query = query.order('created_at', { ascending: false });
  query = query.order('id', { ascending: true });

  const { data, error } = await query.abortSignal(signal ?? new AbortController().signal);
  if (error) throw error;
  const items = (data as PropertyRow[]).slice(0, safePageSize).map((row) => mapProperty(row));
  return { items, nextPage: data.length > safePageSize ? page + 1 : undefined };
}

/** Viviendas del carrusel de Explorar: las destacadas por su propietario y las publicadas hace poco. */
export async function fetchPromotedProperties(signal?: AbortSignal): Promise<Property[]> {
  if (!isSupabaseConfigured) return fallbackProperties.slice(0, PROMOTED_CANDIDATES);
  const { data, error } = await supabase.from('properties')
    .select(PROPERTY_LIST_COLUMNS)
    .eq('status', 'active')
    .eq('is_occupied', false)
    .or(`is_featured.eq.true,created_at.gte."${promotedSince(new Date())}"`)
    .order('is_featured', { ascending: false })
    .order('featured_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(PROMOTED_CANDIDATES)
    .abortSignal(signal ?? new AbortController().signal);
  if (error) throw error;
  return (data as PropertyRow[]).map((row) => mapProperty(row));
}

export async function fetchMapProperties(filters: PropertyFilters, signal?: AbortSignal): Promise<Property[]> {
  if (!isSupabaseConfigured) return filterFallback(filters);

  const result: Property[] = [];
  for (let page = 0; ; page += 1) {
    const from = page * MAP_PAGE_SIZE;
    let query = supabase.from('properties')
      .select(PROPERTY_MAP_COLUMNS)
      .eq('status', 'active')
      .range(from, from + MAP_PAGE_SIZE - 1);
    if (filters.location) query = query.ilike('location', `%${filters.location}%`);
    if (filters.name) query = query.ilike('title', `%${filters.name}%`);
    if (filters.category !== 'Todos') query = query.eq('category', filters.category);
    if (filters.maxPrice) query = query.lte('price', Number(filters.maxPrice));
    if (filters.availability !== 'all') query = query.eq('is_occupied', filters.availability === 'occupied');
    if (filters.sort === 'rating') query = query.order('rating', { ascending: false });
    else if (filters.sort === 'price-asc') query = query.order('price', { ascending: true });
    else if (filters.sort === 'price-desc') query = query.order('price', { ascending: false });
    else query = query.order('created_at', { ascending: false });
    query = query.order('id', { ascending: true });

    const { data, error } = await query.abortSignal(signal ?? new AbortController().signal);
    if (error) throw error;
    result.push(...(data as PropertyRow[]).map((row) => mapProperty(row)));
    if (data.length < MAP_PAGE_SIZE) return result;
  }
}

export async function fetchPropertyCount(filters: PropertyFilters, signal?: AbortSignal): Promise<number> {
  if (!isSupabaseConfigured) return filterFallback(filters).length;
  let query = supabase.from('properties').select('id', { count: 'exact', head: true }).eq('status', 'active');
  if (filters.location) query = query.ilike('location', `%${filters.location}%`);
  if (filters.name) query = query.ilike('title', `%${filters.name}%`);
  if (filters.category !== 'Todos') query = query.eq('category', filters.category);
  if (filters.maxPrice) query = query.lte('price', Number(filters.maxPrice));
  if (filters.availability !== 'all') query = query.eq('is_occupied', filters.availability === 'occupied');
  const { count, error } = await query.abortSignal(signal ?? new AbortController().signal);
  if (error) throw error;
  return count ?? 0;
}

export async function fetchProperty(id: string, signal?: AbortSignal) {
  if (!isSupabaseConfigured) return fallbackProperties.find((property) => property.id === id) ?? null;
  const { data, error } = await supabase.from('properties').select('*').eq('id', id).abortSignal(signal ?? new AbortController().signal).maybeSingle();
  if (error?.code === '22P02') return null;
  if (error) throw error;
  return data ? mapProperty(data as PropertyRow) : null;
}

export async function fetchFavorites(userId: string) {
  if (!isSupabaseConfigured) return [] as string[];
  const { data, error } = await supabase.from('favorites').select('property_id').eq('user_id', userId);
  if (error) throw error;
  return data.map((favorite) => String(favorite.property_id));
}

export async function fetchOwnerProperties(userId: string) {
  if (!isSupabaseConfigured) return fallbackProperties.filter((property) => property.ownerId === userId);
  const { data, error } = await supabase.from('properties').select('*').eq('owner_id', userId).order('updated_at', { ascending: false });
  if (error) throw error;
  return (data as PropertyRow[]).map((row) => mapProperty(row));
}

function filterFallback(filters: PropertyFilters) {
  const result = fallbackProperties.filter((property) => {
    const text = `${property.title} ${property.location}`.toLowerCase();
    return (filters.category === 'Todos' || property.category === filters.category)
      && (!filters.location || property.location.toLowerCase().includes(filters.location.toLowerCase()))
      && (!filters.name || text.includes(filters.name.toLowerCase()))
      && (!filters.maxPrice || property.price <= Number(filters.maxPrice))
      && (filters.availability === 'all' || property.isOccupied === (filters.availability === 'occupied'));
  });
  return [...result].sort((a, b) => filters.sort === 'price-asc' ? a.price - b.price : filters.sort === 'price-desc' ? b.price - a.price : filters.sort === 'rating' ? b.rating - a.rating : 0);
}
