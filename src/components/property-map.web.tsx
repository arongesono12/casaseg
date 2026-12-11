import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MapPinned } from '@/components/ui/icons';
import { colors, fontFamily, textSize } from '@/constants/theme';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import type { Property } from '@/types';

/*
 * Mapa de la web con las etiquetas de precio de la referencia. react-native-maps
 * no funciona en el navegador, así que se usa Leaflet (cargado una sola vez
 * desde unpkg) con los mapas de OpenStreetMap.
 */

type LeafletMap = { remove: () => void; fitBounds: (bounds: unknown, options?: unknown) => void; setView: (center: [number, number], zoom: number) => void };
type LeafletLayer = { addTo: (map: unknown) => LeafletLayer; clearLayers: () => void; addLayer: (layer: unknown) => void };
type Leaflet = {
  map: (element: HTMLElement, options?: unknown) => LeafletMap;
  tileLayer: (url: string, options?: unknown) => LeafletLayer;
  layerGroup: () => LeafletLayer;
  marker: (point: [number, number], options?: unknown) => { on: (event: string, handler: () => void) => unknown };
  circleMarker: (point: [number, number], options?: unknown) => unknown;
  divIcon: (options: unknown) => unknown;
  latLngBounds: (points: [number, number][]) => unknown;
};

const LEAFLET_VERSION = '1.9.4';
let leafletPromise: Promise<Leaflet> | null = null;

function loadLeaflet(): Promise<Leaflet> {
  const existing = (window as unknown as { L?: Leaflet }).L;
  if (existing) return Promise.resolve(existing);
  leafletPromise ??= new Promise<Leaflet>((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`;
    document.head.appendChild(css);
    const script = document.createElement('script');
    script.src = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`;
    script.async = true;
    script.onload = () => resolve((window as unknown as { L: Leaflet }).L);
    script.onerror = () => { leafletPromise = null; reject(new Error('leaflet')); };
    document.head.appendChild(script);
  });
  return leafletPromise;
}

/** «95 k», «1,2 M»: la etiqueta del mapa tiene que caber en una píldora. */
function compactXaf(price: number) {
  if (price >= 1_000_000) return `${(price / 1_000_000).toFixed(price >= 10_000_000 ? 0 : 1).replace('.0', '')} M`;
  if (price >= 1_000) return `${Math.round(price / 1_000)} k`;
  return String(price);
}

function pinHtml(price: number, selected: boolean) {
  const background = selected ? colors.brand : '#FFFFFF';
  const color = selected ? '#FFFFFF' : colors.ink;
  return `<div style="transform:translate(-50%,-50%);display:inline-block;white-space:nowrap;padding:6px 10px;border-radius:999px;background:${background};color:${color};font:600 13px/16px Inter_600SemiBold,Inter,system-ui,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,0.25);cursor:pointer">${compactXaf(price)} FCFA</div>`;
}

type Props = { properties: Property[]; onSelect?: (property: Property) => void; userLocation?: { latitude: number; longitude: number } | null };

export function PropertyMap({ properties, onSelect, userLocation }: Props) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const containerRef = useRef<HTMLElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LeafletLayer | null>(null);
  const leafletRef = useRef<Leaflet | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);

  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then((L) => {
      const element = containerRef.current;
      if (cancelled || !element) return;
      leafletRef.current = L;
      const map = L.map(element, { zoomControl: false, attributionControl: true });
      map.setView([3.7504, 8.7371], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      layerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;
      setReady(true);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; mapRef.current?.remove(); mapRef.current = null; };
  }, []);

  // Encuadre solo cuando cambia el conjunto de viviendas, no al elegir una.
  const fittedKey = useRef('');
  useEffect(() => {
    const L = leafletRef.current; const map = mapRef.current; const layer = layerRef.current;
    if (!ready || !L || !map || !layer) return;
    layer.clearLayers();
    const points: [number, number][] = [];
    for (const property of properties) {
      if (!property.coordinates) continue;
      const point: [number, number] = [property.coordinates.latitude, property.coordinates.longitude];
      points.push(point);
      const marker = L.marker(point, { icon: L.divIcon({ className: '', html: pinHtml(property.price, property.id === selectedId), iconSize: [0, 0] }), title: property.title, keyboard: true });
      marker.on('click', () => { setSelectedId(property.id); onSelectRef.current?.(property); });
      layer.addLayer(marker);
    }
    if (userLocation) layer.addLayer(L.circleMarker([userLocation.latitude, userLocation.longitude], { radius: 8, color: '#FFFFFF', weight: 3, fillColor: colors.brand, fillOpacity: 1 }));
    const key = properties.map((property) => property.id).join(',');
    if (key !== fittedKey.current) {
      fittedKey.current = key;
      if (points.length === 1) map.setView(points[0], 14);
      else if (points.length > 1) map.fitBounds(L.latLngBounds(points), { padding: [60, 60] });
    }
  }, [properties, ready, selectedId, userLocation]);

  if (failed) {
    return (
      <View style={[styles.empty, { backgroundColor: palette.subtle }]}>
        <MapPinned color={palette.text} size={38} />
        <Text style={[styles.title, { color: palette.text }]}>{t('mapNativeOnly')}</Text>
        <Text style={[styles.copy, { color: palette.textSecondary }]}>{t('mapWebHint')}</Text>
      </View>
    );
  }
  // En react-native-web el ref de View es el propio nodo del DOM.
  return <View ref={(node) => { containerRef.current = node as unknown as HTMLElement | null; }} style={[styles.map, { backgroundColor: palette.subtle }]} />;
}

const styles = StyleSheet.create({
  map: { flex: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14, gap: 10 },
  title: { ...textSize.xl, fontFamily: fontFamily.semibold },
  copy: { fontFamily: fontFamily.regular, ...textSize.sm, textAlign: 'center' },
});
