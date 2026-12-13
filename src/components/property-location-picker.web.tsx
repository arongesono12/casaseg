import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PropertyLocationFrame } from '@/components/property-location-frame';
import { AppTextInput } from '@/components/ui/app-text-input';
import { colors, controlHeight, fontFamily, radius, textSize } from '@/constants/theme';
import { useLocationSelection } from '@/features/properties/hooks/use-location-selection';
import { loadGoogleMaps, onGoogleMapsRejected, svgIcon, type GoogleMap, type GoogleMaps, type GoogleMarker, type LatLng } from '@/lib/google-maps';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import type { PropertyLocationPickerProps } from './property-location-picker';

const MALABO: LatLng = { lat: 3.7504, lng: 8.7371 };
const CITY_ZOOM = 13;
const STREET_ZOOM = 16;
const PIN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44"><path d="M18 43C18 43 34 27.5 34 17A16 16 0 1 0 2 17C2 27.5 18 43 18 43Z" fill="${colors.brand}" stroke="#FFFFFF" stroke-width="2"/><circle cx="18" cy="17" r="6" fill="#FFFFFF"/></svg>`;

export function PropertyLocationPicker(props: PropertyLocationPickerProps) {
  const { value, disabled } = props;
  const { t } = useI18n();
  const containerRef = useRef<HTMLElement | null>(null);
  const mapsRef = useRef<GoogleMaps | null>(null);
  const mapRef = useRef<GoogleMap | null>(null);
  const markerRef = useRef<GoogleMarker | null>(null);
  const [initialValue] = useState(value);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const selection = useLocationSelection(props);
  const selectRef = useRef(selection.select);
  useEffect(() => { selectRef.current = selection.select; });

  useEffect(() => {
    let cancelled = false;
    const stopListening = onGoogleMapsRejected(() => setFailed(true));
    loadGoogleMaps().then((maps) => {
      const element = containerRef.current;
      if (cancelled || !element) return;
      mapsRef.current = maps;
      const map = new maps.Map(element, {
        center: initialValue ? { lat: initialValue.latitude, lng: initialValue.longitude } : MALABO,
        zoom: initialValue ? STREET_ZOOM : CITY_ZOOM,
        disableDefaultUI: true,
        zoomControl: true,
        // Tocar un comercio marca el punto en vez de abrir su ficha.
        clickableIcons: false,
        gestureHandling: 'cooperative',
      });
      map.addListener('click', ({ latLng }) => { if (latLng) void selectRef.current({ latitude: latLng.lat(), longitude: latLng.lng() }); });
      mapRef.current = map;
      setReady(true);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; stopListening(); markerRef.current?.setMap(null); markerRef.current = null; mapRef.current = null; setReady(false); };
  }, [initialValue]);

  useEffect(() => {
    const maps = mapsRef.current; const map = mapRef.current;
    if (!ready || !maps || !map) return;
    if (!value) { markerRef.current?.setMap(null); markerRef.current = null; return; }
    const position = { lat: value.latitude, lng: value.longitude };
    if (markerRef.current) { markerRef.current.setPosition(position); markerRef.current.setDraggable(!disabled); return; }
    const marker = new maps.Marker({ map, position, draggable: !disabled, icon: { url: svgIcon(PIN_SVG), scaledSize: new maps.Size(36, 44), anchor: new maps.Point(18, 43) } });
    marker.addListener('dragend', () => {
      const point = marker.getPosition();
      if (point) void selectRef.current({ latitude: point.lat(), longitude: point.lng() });
    });
    markerRef.current = marker;
  }, [disabled, ready, value]);

  const locate = async () => {
    const point = await selection.locate();
    if (!point) return;
    mapRef.current?.setCenter({ lat: point.latitude, lng: point.longitude });
    mapRef.current?.setZoom(STREET_ZOOM);
  };

  // Sin mapa (sin red o bloqueado) se puede publicar escribiendo las coordenadas.
  if (failed) return <ManualCoordinates {...props} />;
  return (
    <PropertyLocationFrame value={value} selection={selection} disabled={disabled} onLocate={() => void locate()}>
      <View accessibilityLabel={t('pickLocationHint')} ref={(node) => { containerRef.current = node as unknown as HTMLElement | null; }} style={styles.map} />
    </PropertyLocationFrame>
  );
}

function ManualCoordinates({ value, onChange, disabled }: PropertyLocationPickerProps) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const [latitude, setLatitude] = useState(value?.latitude.toString() ?? '');
  const [longitude, setLongitude] = useState(value?.longitude.toString() ?? '');

  const update = (nextLatitude: string, nextLongitude: string) => {
    const lat = Number(nextLatitude);
    const lng = Number(nextLongitude);
    const valid = nextLatitude.trim() !== '' && nextLongitude.trim() !== ''
      && Number.isFinite(lat) && Number.isFinite(lng)
      && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    onChange(valid ? { latitude: lat, longitude: lng } : null);
  };
  const inputStyle = [styles.input, { borderColor: palette.border, color: palette.text, backgroundColor: palette.surface }];

  return (
    <View style={styles.container}>
      <Text style={[styles.hint, { color: palette.textSecondary }]}>{t('coordinatesHint')}</Text>
      <View style={styles.row}>
        <AppTextInput editable={!disabled} accessibilityLabel={t('latitudeLabel')} keyboardType="numbers-and-punctuation" placeholder={t('latitude')} placeholderTextColor={palette.muted} value={latitude} onChangeText={(text) => { setLatitude(text); update(text, longitude); }} style={inputStyle} />
        <AppTextInput editable={!disabled} accessibilityLabel={t('longitudeLabel')} keyboardType="numbers-and-punctuation" placeholder={t('longitude')} placeholderTextColor={palette.muted} value={longitude} onChangeText={(text) => { setLongitude(text); update(latitude, text); }} style={inputStyle} />
      </View>
      <Text style={[styles.status, { color: palette.brandText }]}>{value ? t('coordinatesValid') : t('coordinatesPending')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
  container: { gap: 8 },
  hint: { fontFamily: fontFamily.regular, ...textSize.sm },
  row: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, minWidth: 0, minHeight: controlHeight.lg, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12 },
  status: { ...textSize.sm, fontFamily: fontFamily.semibold },
});
