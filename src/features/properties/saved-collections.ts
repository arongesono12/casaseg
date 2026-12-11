import type { Property } from '@/types';

/** Zonas con nombre propio; el resto de favoritos va a «Otras zonas» (área vacía). */
const KNOWN_AREAS = ['Malabo', 'Bata', 'Luba', 'Ebebiyín', 'Mongomo', 'Riaba', 'Evinayong', 'Mbini', 'Cogo', 'Aconibe', 'Annobón'];

const plain = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export type SavedCollection = { area: string; cover?: string; items: Property[] };

export function savedArea(property: Pick<Property, 'city' | 'location'>): string {
  const haystack = plain(`${property.city ?? ''} ${property.location ?? ''}`);
  return KNOWN_AREAS.find((area) => haystack.includes(plain(area))) ?? '';
}

/**
 * Agrupa los favoritos por zona, como las listas de la referencia. Las zonas
 * con más viviendas van primero y «Otras zonas» siempre al final.
 */
export function groupSavedByArea(properties: Property[]): SavedCollection[] {
  const groups = new Map<string, Property[]>();
  for (const property of properties) {
    const area = savedArea(property);
    groups.set(area, [...(groups.get(area) ?? []), property]);
  }
  return [...groups.entries()]
    .map(([area, items]) => ({ area, items, cover: items.find((item) => item.imageUrls[0])?.imageUrls[0] }))
    .sort((a, b) => (a.area ? 0 : 1) - (b.area ? 0 : 1) || b.items.length - a.items.length || a.area.localeCompare(b.area));
}
