// Enlace de Google Maps para llegar a una vivienda. Como en la web, no lleva
// origen: Maps parte de la ubicación en directo y abre su navegación paso a paso.

export type TravelMode = 'driving' | 'walking';

export type DirectionsDestination = {
  coordinates?: { latitude: number; longitude: number };
  location?: string;
};

const GOOGLE_MAPS_DIRECTIONS_URL = 'https://www.google.com/maps/dir/';

export function buildDirectionsUrl(destination: DirectionsDestination, travelMode: TravelMode): string | null {
  const { coordinates, location } = destination;
  const point = coordinates ? `${coordinates.latitude},${coordinates.longitude}` : location?.trim();
  if (!point) return null;
  return `${GOOGLE_MAPS_DIRECTIONS_URL}?api=1&destination=${encodeURIComponent(point)}&travelmode=${travelMode}`;
}

export type DirectionsAccess = 'login' | 'allowed' | 'needs-encounter';

/**
 * Misma regla que la web (utils/agreementAccess.ts): hace falta sesión, y quien
 * no es el propietario necesita un encuentro confirmado por ambas partes.
 */
export async function resolveDirectionsAccess(input: {
  isAuthenticated: boolean;
  isOwner: boolean;
  hasConfirmedEncounter: () => Promise<boolean>;
}): Promise<DirectionsAccess> {
  if (!input.isAuthenticated) return 'login';
  if (input.isOwner) return 'allowed';
  return (await input.hasConfirmedEncounter()) ? 'allowed' : 'needs-encounter';
}
