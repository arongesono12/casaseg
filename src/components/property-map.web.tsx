import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { MapPinned } from '@/components/ui/icons';
import { colors, fontFamily, textSize } from '@/constants/theme';
import { loadGoogleMaps, onGoogleMapsRejected, svgIcon, type GoogleMap, type GoogleMaps, type GoogleMarker, type LatLng } from '@/lib/google-maps';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import type { Property } from '@/types';

// Mapa de la web con las etiquetas de precio de la referencia.

/** «95 k», «1,2 M»: la etiqueta del mapa tiene que caber en una píldora. */
function compactXaf(price: number) {
  if (price >= 1_000_000) return `${(price / 1_000_000).toFixed(price >= 10_000_000 ? 0 : 1).replace('.0', '')} M`;
  if (price >= 1_000) return `${Math.round(price / 1_000)} k`;
  return String(price);
}

const MALABO: LatLng = { lat: 3.7504, lng: 8.7371 };
const PIN_HEIGHT = 30;
const PIN_SHADOW = 4;

/** Píldora blanca con el precio; la elegida, en negro. */
function pricePin(maps: GoogleMaps, price: number, selected: boolean) {
  const text = `${compactXaf(price)} FCFA`;
  const width = Math.round(text.length * 7.6 + 22);
  const full = { width: width + PIN_SHADOW * 2, height: PIN_HEIGHT + PIN_SHADOW * 2 };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${full.width}" height="${full.height}"><rect x="${PIN_SHADOW}" y="${PIN_SHADOW + 2}" width="${width}" height="${PIN_HEIGHT}" rx="15" fill="#000000" fill-opacity="0.18"/><rect x="${PIN_SHADOW}" y="${PIN_SHADOW}" width="${width}" height="${PIN_HEIGHT}" rx="15" fill="${selected ? colors.brand : '#FFFFFF'}"/></svg>`;
  return {
    icon: { url: svgIcon(svg), scaledSize: new maps.Size(full.width, full.height), anchor: new maps.Point(full.width / 2, full.height / 2), labelOrigin: new maps.Point(full.width / 2, PIN_SHADOW + PIN_HEIGHT / 2) },
    label: { text, color: selected ? '#FFFFFF' : colors.ink, fontFamily: 'Inter_600SemiBold, Inter, system-ui, sans-serif', fontSize: '13px' },
  };
}

type Props = { properties: Property[]; onSelect?: (property: Property) => void; userLocation?: { latitude: number; longitude: number } | null };

export function PropertyMap({ properties, onSelect, userLocation }: Props) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const containerRef = useRef<HTMLElement | null>(null);
  const mapRef = useRef<GoogleMap | null>(null);
  const mapsRef = useRef<GoogleMaps | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);

  useEffect(() => {
    let cancelled = false;
    const stopListening = onGoogleMapsRejected(() => setFailed(true));
    loadGoogleMaps().then((maps) => {
      const element = containerRef.current;
      if (cancelled || !element) return;
      mapsRef.current = maps;
      mapRef.current = new maps.Map(element, { center: MALABO, zoom: 12, disableDefaultUI: true, clickableIcons: false, gestureHandling: 'greedy' });
      setReady(true);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; stopListening(); mapRef.current = null; setReady(false); };
  }, []);

  // Encuadre solo cuando cambia el conjunto de viviendas, no al elegir una.
  const fittedKey = useRef('');
  useEffect(() => {
    const maps = mapsRef.current; const map = mapRef.current;
    if (!ready || !maps || !map) return;
    const markers: GoogleMarker[] = [];
    const points: LatLng[] = [];
    for (const property of properties) {
      if (!property.coordinates) continue;
      const position = { lat: property.coordinates.latitude, lng: property.coordinates.longitude };
      points.push(position);
      const selected = property.id === selectedId;
      const marker = new maps.Marker({ map, position, title: property.title, zIndex: selected ? 1000 : undefined, ...pricePin(maps, property.price, selected) });
      marker.addListener('click', () => { setSelectedId(property.id); onSelectRef.current?.(property); });
      markers.push(marker);
    }
    if (userLocation) {
      markers.push(new maps.Marker({ map, position: { lat: userLocation.latitude, lng: userLocation.longitude }, clickable: false, icon: { path: maps.SymbolPath.CIRCLE, scale: 8, strokeColor: '#FFFFFF', strokeWeight: 3, fillColor: colors.brand, fillOpacity: 1 } }));
    }
    const key = properties.map((property) => property.id).join(',');
    if (key !== fittedKey.current) {
      fittedKey.current = key;
      if (points.length === 1) { map.setCenter(points[0]); map.setZoom(14); }
      else if (points.length > 1) {
        const bounds = new maps.LatLngBounds();
        points.forEach((point) => bounds.extend(point));
        map.fitBounds(bounds, 60);
      }
    }
    return () => markers.forEach((marker) => { maps.event.clearInstanceListeners(marker); marker.setMap(null); });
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
