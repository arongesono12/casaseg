import type { Property } from '@/types';

const MAX_CLIENT_SLIDES = 5;
const CLIENT_SLIDES_BETWEEN_APP_SLIDES = 2;
const NEW_LISTING_WINDOW_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

export type PromoAudience = 'guest' | 'member' | 'owner' | 'admin';
export type AppSlideId = 'publish' | 'feature' | 'map' | 'help';

export type PromoSlide =
  | { type: 'property'; id: string; property: Property; badge: 'featured' | 'new' }
  | { type: 'app'; id: AppSlideId };

/** Fecha desde la que una vivienda publicada todavía cuenta como novedad. */
export function promotedSince(now: Date): string {
  return new Date(now.getTime() - NEW_LISTING_WINDOW_DAYS * DAY_MS).toISOString();
}

function appSlidesFor(audience: PromoAudience): AppSlideId[] {
  if (audience === 'admin') return ['map', 'help'];
  return [audience === 'owner' ? 'feature' : 'publish', 'map', 'help'];
}

function canBePromoted(property: Property) {
  return !property.isOccupied && property.imageUrls.some((uri) => uri.trim());
}

/**
 * Viviendas de los clientes intercaladas con avisos de la app. Los avisos no se
 * dejan al final para que sigan a la vista cuando hay muchas viviendas.
 */
export function buildPromoSlides(properties: readonly Property[], audience: PromoAudience): PromoSlide[] {
  const clientSlides = properties.filter(canBePromoted).slice(0, MAX_CLIENT_SLIDES).map((property): PromoSlide => ({
    type: 'property',
    id: property.id,
    property,
    badge: property.isFeatured ? 'featured' : 'new',
  }));
  const appSlides = appSlidesFor(audience).map((id): PromoSlide => ({ type: 'app', id }));

  const groupCount = Math.max(appSlides.length, Math.ceil(clientSlides.length / CLIENT_SLIDES_BETWEEN_APP_SLIDES));
  return Array.from({ length: groupCount }).flatMap((_, group) => [
    ...clientSlides.slice(group * CLIENT_SLIDES_BETWEEN_APP_SLIDES, (group + 1) * CLIENT_SLIDES_BETWEEN_APP_SLIDES),
    ...appSlides.slice(group, group + 1),
  ]);
}
