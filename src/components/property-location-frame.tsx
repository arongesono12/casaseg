import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PropertyCoordinates } from '@/components/property-location-picker';
import { LocateFixed, MapPin } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { fontFamily, radius, textSize } from '@/constants/theme';
import type { LocationSelection } from '@/features/properties/hooks/use-location-selection';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const locationCopy = defineCopy({
  es: { selected: 'Ubicación seleccionada', empty: 'Toca el mapa para elegir el punto', loading: 'Buscando la dirección…', missing: 'Punto marcado. No encontramos la dirección: escríbela en «Ubicación».', chosen: 'Punto marcado en el mapa', apply: 'Usar esta dirección', denied: 'No tenemos permiso para ver tu ubicación. Marca el punto tocando el mapa.', error: 'No pudimos obtener tu ubicación. Marca el punto tocando el mapa.' },
  fr: { selected: 'Emplacement sélectionné', empty: 'Touchez la carte pour choisir le point', loading: 'Recherche de l’adresse…', missing: 'Point placé. Adresse introuvable : écrivez-la dans « Emplacement ».', chosen: 'Point placé sur la carte', apply: 'Utiliser cette adresse', denied: 'Nous n’avons pas l’autorisation de voir votre position. Placez le point en touchant la carte.', error: 'Impossible d’obtenir votre position. Placez le point en touchant la carte.' },
  en: { selected: 'Selected location', empty: 'Tap the map to choose the point', loading: 'Looking up the address…', missing: 'Point marked. We could not find the address: type it in “Location”.', chosen: 'Point marked on the map', apply: 'Use this address', denied: 'We do not have permission to see your location. Mark the point by tapping the map.', error: 'We could not get your location. Mark the point by tapping the map.' },
});

type Props = { value: PropertyCoordinates | null; selection: LocationSelection; disabled?: boolean; onLocate: () => void; children: ReactNode };

export function PropertyLocationFrame({ value, selection, disabled, onLocate, children }: Props) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const copy = useCopy(locationCopy);
  const { address, addressState, locateState } = selection;
  const summary = !value ? copy.empty
    : addressState === 'loading' ? copy.loading
      : addressState === 'missing' ? copy.missing
        : address ?? copy.chosen;
  return (
    <View style={styles.container}>
      <Text style={[styles.hint, { color: palette.textSecondary }]}>{t('pickLocationHint')}</Text>
      <View style={[styles.map, { borderColor: palette.border, backgroundColor: palette.subtle }]}>{children}</View>
      <PremiumButton variant="secondary" icon={LocateFixed} label={t('useMyLocation')} loading={locateState === 'loading'} disabled={disabled} onPress={onLocate} />
      {locateState === 'denied' || locateState === 'error' ? <Text accessibilityRole="alert" style={[styles.hint, { color: palette.errorText }]}>{copy[locateState]}</Text> : null}
      <View style={[styles.summary, { backgroundColor: palette.subtle }]}>
        <MapPin color={palette.brandIcon} size={22} />
        <View style={styles.summaryText}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{copy.selected}</Text>
          <Text accessibilityLiveRegion="polite" style={[styles.address, { color: palette.text }]}>{summary}</Text>
          {value ? <Text selectable style={[styles.label, { color: palette.textSecondary }]}>{value.latitude.toFixed(6)}, {value.longitude.toFixed(6)}</Text> : null}
          {address && selection.canApplyAddress && !disabled ? (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => selection.applyAddress(address)} style={styles.apply}>
              <Text style={[styles.address, { color: palette.brandText }]}>{copy.apply}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  hint: { fontFamily: fontFamily.regular, ...textSize.sm },
  // zIndex 0 encierra las capas del mapa.
  map: { width: '100%', height: 320, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', zIndex: 0 },
  summary: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.lg },
  summaryText: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontFamily: fontFamily.regular, ...textSize.xs },
  address: { fontFamily: fontFamily.semibold, ...textSize.base },
  apply: { minHeight: 36, justifyContent: 'center', alignSelf: 'flex-start' },
});
