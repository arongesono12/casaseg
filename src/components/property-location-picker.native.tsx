import { useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { PropertyLocationFrame } from '@/components/property-location-frame';
import { useLocationSelection } from '@/features/properties/hooks/use-location-selection';
import type { PropertyLocationPickerProps } from './property-location-picker';

const MALABO = { latitude: 3.7504, longitude: 8.7371 };
const CITY_ZOOM = { latitudeDelta: 0.09, longitudeDelta: 0.09 };
const STREET_ZOOM = { latitudeDelta: 0.008, longitudeDelta: 0.008 };

export function PropertyLocationPicker(props: PropertyLocationPickerProps) {
  const { value, disabled } = props;
  const mapRef = useRef<MapView>(null);
  const selection = useLocationSelection(props);
  const locate = async () => {
    const point = await selection.locate();
    if (point) mapRef.current?.animateToRegion({ ...point, ...STREET_ZOOM }, 300);
  };
  return (
    <PropertyLocationFrame value={value} selection={selection} disabled={disabled} onLocate={() => void locate()}>
      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={value ? { ...value, ...STREET_ZOOM } : { ...MALABO, ...CITY_ZOOM }}
        toolbarEnabled={false}
        onPress={(event) => void selection.select(event.nativeEvent.coordinate)}
        // Tocar el nombre de un comercio no lanza onPress.
        onPoiClick={(event) => void selection.select(event.nativeEvent.coordinate)}
      >
        {value ? <Marker coordinate={value} draggable={!disabled} onDragEnd={(event) => void selection.select(event.nativeEvent.coordinate)} /> : null}
      </MapView>
    </PropertyLocationFrame>
  );
}

const styles = StyleSheet.create({ map: { flex: 1 } });
