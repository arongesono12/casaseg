import MapView, { Marker, type Region } from 'react-native-maps';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontFamily, textSize } from "@/constants/theme";
import type { Property } from '@/types';

type Props = { properties: Property[]; onSelect?: (property: Property) => void; userLocation?: { latitude: number; longitude: number } | null };
export function PropertyMap({ properties, onSelect, userLocation }: Props) {
  const mapRef = useRef<MapView>(null);
  const [mapReady, setMapReady] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [region, setRegion] = useState<Region>({ latitude: 3.7504, longitude: 8.7371, latitudeDelta: 0.35, longitudeDelta: 0.35 });
  const groups = useMemo(() => {
    const byCity = new Map<string, Property[]>();
    for (const property of properties) {
      if (!property.coordinates) continue;
      const city = property.city || property.location;
      const group = byCity.get(city);
      if (group) group.push(property);
      else byCity.set(city, [property]);
    }
    return [...byCity.entries()];
  }, [properties]);
  const showClusters = region.latitudeDelta > 0.12;
  useEffect(() => {
    if (!mapReady) return;
    const coordinates = properties.flatMap((property) => property.coordinates ? [property.coordinates] : []);
    if (coordinates.length === 1) {
      mapRef.current?.animateToRegion({ ...coordinates[0], latitudeDelta: 0.08, longitudeDelta: 0.08 }, 250);
    } else if (coordinates.length > 1) {
      mapRef.current?.fitToCoordinates(coordinates, { edgePadding: { top: 100, right: 60, bottom: 180, left: 60 }, animated: true });
    }
  }, [mapReady, properties]);

  return <MapView ref={mapRef} style={styles.map} initialRegion={region} onMapReady={() => setMapReady(true)} onRegionChangeComplete={setRegion} showsUserLocation={Boolean(userLocation)}>{groups.flatMap(([city, items]) => {
    if (showClusters && items.length > 1) {
      const coordinates = {
        latitude: items.reduce((sum, item) => sum + item.coordinates!.latitude, 0) / items.length,
        longitude: items.reduce((sum, item) => sum + item.coordinates!.longitude, 0) / items.length,
      };
      return [<Marker key={`cluster-${city}`} coordinate={coordinates} onPress={() => mapRef.current?.animateToRegion({ ...coordinates, latitudeDelta: 0.08, longitudeDelta: 0.08 }, 250)}><View style={styles.cluster}><Text style={styles.clusterText}>{items.length}</Text></View></Marker>];
    }
    // Etiqueta de precio de la referencia: píldora blanca; la elegida, en negro.
    return items.map((property) => {
      const selected = property.id === selectedId;
      return <Marker key={property.id} coordinate={property.coordinates!} title={property.title} tracksViewChanges={false} onPress={() => { setSelectedId(property.id); onSelect?.(property); }}><View style={[styles.pricePin, selected && styles.pricePinSelected]}><Text style={[styles.pricePinText, selected && styles.pricePinTextSelected]}>{compactXaf(property.price)}</Text></View></Marker>;
    });
  })}</MapView>;
}
/** «95 k», «1,2 M»: la etiqueta del mapa tiene que caber en una píldora. */
function compactXaf(price: number) {
  if (price >= 1_000_000) return `${(price / 1_000_000).toFixed(price >= 10_000_000 ? 0 : 1).replace('.0', '')} M`;
  if (price >= 1_000) return `${Math.round(price / 1_000)} k`;
  return String(price);
}

const styles = StyleSheet.create({ map: { flex: 1 }, pricePin: { minHeight: 30, paddingHorizontal: 10, borderRadius: 15, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 6px rgba(0,0,0,0.22)' }, pricePinSelected: { backgroundColor: colors.brand }, pricePinText: { color: colors.ink, fontFamily: fontFamily.semibold, ...textSize.xs }, pricePinTextSelected: { color: 'white' }, cluster: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brand, borderWidth: 3, borderColor: 'white', alignItems: 'center', justifyContent: 'center' }, clusterText: { color: 'white', fontFamily: fontFamily.bold } });
