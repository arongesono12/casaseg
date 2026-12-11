import { useCalendars } from 'expo-localization';
import { useMemo, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChevronDown, Search, X } from '@/components/ui/icons';
import { colors, controlHeight, fontFamily, radius, textSize, touchTarget } from '@/constants/theme';
import { callingCountryForTimeZone, countryCallingCodes, phoneWithCallingCode, splitPhoneNumber, type CountryCallingCode } from '@/features/auth/country-calling-codes';
import { defineCopy, useCopy, useI18n, type Locale } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { AppTextInput } from '@/components/ui/app-text-input';

const copy = defineCopy({
  es: { country: 'Prefijo de país', number: 'Número sin prefijo', search: 'Buscar país o prefijo', empty: 'No se encontró ningún país', close: 'Cerrar países' },
  fr: { country: 'Indicatif du pays', number: 'Numéro sans indicatif', search: 'Rechercher un pays ou un indicatif', empty: 'Aucun pays trouvé', close: 'Fermer la liste des pays' },
  en: { country: 'Country calling code', number: 'Number without calling code', search: 'Search country or calling code', empty: 'No country found', close: 'Close countries' },
});

function countryName(country: CountryCallingCode, locale: Locale): string {
  return country[locale === 'es' ? 2 : locale === 'fr' ? 3 : 4];
}

function searchable(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** País según la zona horaria del dispositivo; Guinea Ecuatorial si no la identifica. */
export function useDetectedCallingCountry(): CountryCallingCode {
  const calendars = useCalendars();
  // La zona horaria indica dónde está la persona; el idioma del móvil no (p. ej. es-ES en Malabo).
  return callingCountryForTimeZone(calendars[0]?.timeZone);
}

type PhoneNumberFieldProps = {
  label: string;
  error?: string;
  /** Número ya guardado ("+240222123456"); se reparte entre el desplegable y el campo. */
  initialValue?: string;
  onChange: (phone: string) => void;
  onBlur: () => void;
};

export function PhoneNumberField({ label, error, initialValue = '', onChange, onBlur }: PhoneNumberFieldProps) {
  const { locale } = useI18n();
  const labels = useCopy(copy);
  const { palette } = useAppTheme();
  const detectedCountry = useDetectedCallingCountry();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [initial] = useState(() => splitPhoneNumber(initialValue, detectedCountry));
  const [country, setCountry] = useState<CountryCallingCode>(initial.country);
  const [nationalNumber, setNationalNumber] = useState(initial.nationalNumber);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState('');
  const countries = useMemo(() => {
    const query = searchable(search.trim());
    return countryCallingCodes
      .filter((entry) => !query || searchable(`${entry[0]} ${entry[1]} ${countryName(entry, locale)}`).includes(query))
      .sort((a, b) => countryName(a, locale).localeCompare(countryName(b, locale), locale));
  }, [locale, search]);

  const selectCountry = (selected: CountryCallingCode) => {
    setCountry(selected);
    onChange(phoneWithCallingCode(selected, nationalNumber));
    setVisible(false);
    Keyboard.dismiss();
  };

  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
      <View style={[styles.inputRow, { backgroundColor: palette.surface, borderColor: error ? colors.error : focused ? palette.brandIcon : palette.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${labels.country}: ${countryName(country, locale)}, ${country[1]}`}
          accessibilityState={{ expanded: visible }}
          onPress={() => { setSearch(''); setVisible(true); }}
          style={[styles.countryButton, { borderRightColor: palette.border }]}
        >
          <Text style={[styles.callingCode, { color: palette.text }]}>{country[1]}</Text>
          <ChevronDown color={palette.textSecondary} size={16} />
        </Pressable>
        <AppTextInput
          accessibilityLabel={labels.number}
          autoComplete="tel-national"
          keyboardType="phone-pad"
          onBlur={() => { setFocused(false); onBlur(); }}
          onFocus={() => setFocused(true)}
          onChangeText={(value) => {
            const next = value.startsWith(country[1]) ? value.slice(country[1].length).trimStart() : value;
            setNationalNumber(next);
            onChange(phoneWithCallingCode(country, next));
          }}
          placeholder={labels.number}
          placeholderTextColor={palette.muted}
          returnKeyType="next"
          style={[styles.numberInput, { color: palette.text }]}
          value={nationalNumber}
        />
      </View>
      {error ? <Text accessibilityRole="alert" style={[styles.error, { color: palette.errorText }]}>{error}</Text> : null}

      <Modal animationType="fade" onRequestClose={() => setVisible(false)} statusBarTranslucent transparent visible={visible}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalLayout}>
          <Pressable accessibilityLabel={labels.close} accessibilityRole="button" onPress={() => setVisible(false)} style={StyleSheet.absoluteFill} />
          <View style={[styles.panel, { backgroundColor: palette.surface, maxHeight: Math.max(0, height - insets.top - insets.bottom - 48) }]}>
            <View style={styles.panelHeader}>
              <Text style={[styles.panelTitle, { color: palette.text }]}>{labels.country}</Text>
              <Pressable accessibilityLabel={labels.close} accessibilityRole="button" onPress={() => setVisible(false)} style={styles.closeButton}>
                <X color={palette.textSecondary} size={20} />
              </Pressable>
            </View>
            <View style={[styles.searchRow, { borderColor: palette.border, backgroundColor: palette.background }]}>
              <Search color={palette.textSecondary} size={18} />
              <AppTextInput
                accessibilityLabel={labels.search}
                autoCapitalize="none"
                onChangeText={setSearch}
                placeholder={labels.search}
                placeholderTextColor={palette.muted}
                style={[styles.searchInput, { color: palette.text }]}
                value={search}
              />
            </View>
            <FlatList
              data={countries}
              keyboardShouldPersistTaps="handled"
              keyExtractor={(item) => item[0]}
              ListEmptyComponent={<Text style={[styles.empty, { color: palette.textSecondary }]}>{labels.empty}</Text>}
              renderItem={({ item }) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${countryName(item, locale)}, ${item[1]}`}
                  onPress={() => selectCountry(item)}
                  style={({ pressed }) => [styles.countryRow, { backgroundColor: item[0] === country[0] ? palette.subtle : palette.surface }, pressed && styles.pressed]}
                >
                  <Text numberOfLines={1} style={[styles.countryName, { color: palette.text }]}>{countryName(item, locale)}</Text>
                  <Text style={[styles.rowCode, { color: palette.textSecondary }]}>{item[1]}</Text>
                </Pressable>
              )}
              style={styles.list}
            />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 5 },
  label: { ...textSize.sm, fontFamily: fontFamily.semibold },
  inputRow: { minHeight: controlHeight.md, borderWidth: 1, borderRadius: radius.input, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  countryButton: { minHeight: controlHeight.md, minWidth: 92, paddingLeft: 16, paddingRight: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRightWidth: 1 },
  callingCode: { fontFamily: fontFamily.semibold, ...textSize.md },
  numberInput: { flex: 1, minWidth: 0, minHeight: controlHeight.md, paddingHorizontal: 12, fontFamily: fontFamily.regular, fontSize: textSize.input.fontSize },
  error: { fontFamily: fontFamily.regular, ...textSize.sm },
  modalLayout: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.42)' },
  panel: { width: '92%', maxWidth: 440, borderRadius: radius.lg, overflow: 'hidden', paddingBottom: 8 },
  panelHeader: { minHeight: 58, paddingLeft: 20, paddingRight: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  panelTitle: { minWidth: 0, flexShrink: 1, fontFamily: fontFamily.bold, ...textSize.lg },
  closeButton: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  searchRow: { minHeight: 48, marginHorizontal: 14, marginBottom: 8, paddingHorizontal: 12, borderWidth: 1, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', gap: 9 },
  searchInput: { flex: 1, minWidth: 0, minHeight: controlHeight.md, fontFamily: fontFamily.regular, fontSize: textSize.input.fontSize },
  list: { flexGrow: 0 },
  countryRow: { minHeight: touchTarget, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
  countryName: { flex: 1, fontFamily: fontFamily.regular, ...textSize.sm },
  rowCode: { fontFamily: fontFamily.semibold, ...textSize.sm },
  empty: { padding: 14, textAlign: 'center', fontFamily: fontFamily.regular, ...textSize.sm },
  pressed: { opacity: 0.72 },
});
