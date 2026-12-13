import { Platform } from 'react-native';

import { formatPickedAddress, type Coordinates } from '@/features/properties/picked-address';

const GEOCODE_URL = 'https://maps.googleapis.com/maps/api/geocode/json';
const TIMEOUT_MS = 8_000;
const APP_ID = 'com.casaseg.mobile';
// Huella pública del certificado que firma el APK (la misma de google-services.json):
// Google la exige porque la clave está limitada a esta app.
const ANDROID_CERT_SHA1 = 'DB9D0DE0BD639FB4ED850804AF75C69BCB2D2DEA';

const request: { key?: string; headers: Record<string, string> } = Platform.OS === 'ios'
  ? { key: process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY, headers: { 'X-Ios-Bundle-Identifier': APP_ID } }
  : { key: process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY, headers: { 'X-Android-Package': APP_ID, 'X-Android-Cert': ANDROID_CERT_SHA1 } };

/**
 * Dirección aproximada de un punto, con Google. No se usa el geocodificador de
 * Android porque exige permiso de ubicación solo para leer una dirección.
 * Devuelve null si ahí no hay ninguna dirección conocida.
 */
export async function reverseGeocode(point: Coordinates, locale: string): Promise<string | null> {
  const key = (request.key || process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY)?.trim();
  if (!key) throw new Error('reverse-geocode key');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const query = `latlng=${point.latitude},${point.longitude}&language=${locale}&key=${encodeURIComponent(key)}`;
    const response = await fetch(`${GEOCODE_URL}?${query}`, { signal: controller.signal, headers: request.headers });
    const body = (await response.json()) as { status?: string; results?: unknown[] };
    if (body.status !== 'OK' && body.status !== 'ZERO_RESULTS') throw new Error(`reverse-geocode ${body.status ?? response.status}`);
    return formatPickedAddress(body.results);
  } finally {
    clearTimeout(timeout);
  }
}
