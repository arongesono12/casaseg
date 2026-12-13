import { formatPickedAddress, type Coordinates } from '@/features/properties/picked-address';
import { loadGoogleMaps } from '@/lib/google-maps';

/** Dirección aproximada de un punto, con Google. Devuelve null si ahí no hay ninguna conocida. */
export async function reverseGeocode(point: Coordinates, locale: string): Promise<string | null> {
  const maps = await loadGoogleMaps();
  const { results } = await new maps.Geocoder().geocode({ location: { lat: point.latitude, lng: point.longitude }, language: locale });
  return formatPickedAddress(results);
}
