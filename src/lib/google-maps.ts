/*
 * react-native-maps no funciona en el navegador: los mapas de la web usan Google Maps
 * JavaScript, cargado una sola vez. La clave web es distinta de las de Android e iOS,
 * que Google solo acepta desde esas apps.
 */

export type LatLng = { lat: number; lng: number };
type Listener = { remove: () => void };
export type GoogleMap = {
  setCenter: (point: LatLng) => void;
  setZoom: (zoom: number) => void;
  fitBounds: (bounds: unknown, padding?: number) => void;
  addListener: (event: 'click', handler: (event: { latLng: { lat: () => number; lng: () => number } | null; stop?: () => void }) => void) => Listener;
};
export type GoogleMarker = {
  setMap: (map: GoogleMap | null) => void;
  setPosition: (point: LatLng) => void;
  setDraggable: (draggable: boolean) => void;
  getPosition: () => { lat: () => number; lng: () => number } | null | undefined;
  addListener: (event: 'click' | 'dragend', handler: () => void) => Listener;
};
export type GoogleMaps = {
  Map: new (element: HTMLElement, options: Record<string, unknown>) => GoogleMap;
  Marker: new (options: Record<string, unknown>) => GoogleMarker;
  LatLngBounds: new () => { extend: (point: LatLng) => void };
  Size: new (width: number, height: number) => unknown;
  Point: new (x: number, y: number) => unknown;
  SymbolPath: { CIRCLE: unknown };
  Geocoder: new () => { geocode: (request: { location: LatLng; language?: string }) => Promise<{ results: unknown[] }> };
  event: { clearInstanceListeners: (target: unknown) => void };
};
type MapsWindow = Window & { google?: { maps?: GoogleMaps }; gm_authFailure?: () => void; casasegMapsReady?: () => void };

const API_KEY = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY || process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY)?.trim();
const LOAD_TIMEOUT_MS = 20_000;

let mapsPromise: Promise<GoogleMaps> | null = null;
let rejected = false;
const failureListeners = new Set<() => void>();

/** Google avisa de una clave rechazada después de crear el mapa, no al cargar. */
export function onGoogleMapsRejected(listener: () => void) {
  failureListeners.add(listener);
  return () => { failureListeners.delete(listener); };
}

export function loadGoogleMaps(): Promise<GoogleMaps> {
  if (rejected || !API_KEY) return Promise.reject(new Error('google-maps-key'));
  mapsPromise ??= new Promise<GoogleMaps>((resolve, reject) => {
    const host = window as MapsWindow;
    const script = document.createElement('script');
    const fail = () => {
      clearTimeout(timeout);
      script.remove();
      mapsPromise = null;
      reject(new Error('google-maps'));
    };
    const timeout = setTimeout(fail, LOAD_TIMEOUT_MS);
    host.gm_authFailure = () => {
      rejected = true;
      console.warn('[casaseg] Google Maps rechazó la clave web: revisa sus dominios y APIs permitidas en Google Cloud.');
      failureListeners.forEach((listener) => listener());
    };
    host.casasegMapsReady = () => {
      clearTimeout(timeout);
      if (host.google?.maps) resolve(host.google.maps);
      else fail();
    };
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(API_KEY)}&v=quarterly&loading=async&libraries=marker,geocoding&callback=casasegMapsReady`;
    script.async = true;
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return mapsPromise;
}

export const svgIcon = (svg: string) => `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
