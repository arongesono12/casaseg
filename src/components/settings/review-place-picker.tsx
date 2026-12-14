import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormField } from '@/components/form-field';
import { PremiumButton, PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { ChevronRight, Search } from '@/components/ui/icons';
import { fontFamily, typography } from '@/constants/theme';
import { regionName } from '@/features/auth/country-calling-codes';
import { type ReviewPlace } from '@/features/reviews/app-reviews.api';
import { reviewsCopy } from '@/features/reviews/app-reviews-copy';
import { useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { LoadingSkeleton } from '@/components/ui/skeleton';

type Cities = Record<string, [name: string, latitude: number, longitude: number][]>;

async function loadCities(signal: AbortSignal): Promise<Cities> {
  const response = await fetch('https://casaseg.com/review-cities.json', { signal });
  if (!response.ok) throw new Error('City catalog unavailable');
  return response.json();
}

// Rango de marcas diacríticas combinadas: no depende de \p{...}, que no todos
// los motores JS móviles soportan.
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export function ReviewPlacePicker({ value, onSelect, onClose }: { value: ReviewPlace | null; onSelect: (place: ReviewPlace) => void; onClose: () => void }) {
  const copy = useCopy(reviewsCopy);
  const { locale } = useI18n();
  const { palette } = useAppTheme();
  const [country, setCountry] = useState<string>();
  const [search, setSearch] = useState('');
  const catalog = useQuery({ queryKey: ['review-city-catalog'], queryFn: ({ signal }) => loadCities(signal), staleTime: Infinity });
  const query = normalize(search);

  const rows = useMemo<{ id: string; label: string; place: ReviewPlace | null }[]>(() => {
    if (!catalog.data) return [];
    if (!country) {
      return Object.keys(catalog.data).map((code) => ({ id: code, label: regionName(code, locale), place: null }))
        .filter((row) => normalize(row.label).includes(query))
        .sort((a, b) => a.label.localeCompare(b.label, locale));
    }
    return (catalog.data[country] ?? [])
      .filter(([city]) => normalize(city).includes(query))
      .map(([city, lat, lng]) => ({ id: city, label: city, place: { city, country, lat, lng } }));
  }, [catalog.data, country, locale, query]);

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" allowSwipeDismissal onRequestClose={onClose}>
      <SafeAreaView style={[styles.sheet, { backgroundColor: palette.background }]}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[typography.title, { color: palette.text }]}>{country ? regionName(country, locale) : copy.chooseCountry}</Text>
          {country && <PremiumButton label={copy.chooseCountry} variant="secondary" onPress={() => { setCountry(undefined); setSearch(''); }} />}
          <PremiumButton label={copy.cancel} variant="secondary" onPress={onClose} />
        </View>
        {catalog.isPending ? <LoadingSkeleton variant="row" label={copy.loading} /> : catalog.isError ? (
          <PremiumErrorState title={copy.catalogError} description="" onRetry={() => void catalog.refetch()} />
        ) : (
          <>
            <FormField label={country ? copy.searchCity : copy.searchCountry} value={search} onChangeText={setSearch} autoCorrect={false} />
            <FlatList
              data={rows}
              keyExtractor={(row) => row.id}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={<PremiumEmptyState icon={Search} title={copy.noMatches} description="" />}
              renderItem={({ item }) => {
                const selected = item.place && value?.country === item.place.country && value?.city === item.place.city;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: Boolean(selected) }}
                    style={({ pressed }) => [styles.row, { opacity: pressed ? 0.65 : 1, borderColor: palette.border }]}
                    onPress={() => {
                      if (item.place) onSelect(item.place);
                      else { setCountry(item.id); setSearch(''); }
                    }}
                  >
                    <Text style={[styles.label, { color: palette.text }]}>{item.label}</Text>
                    {!country && <ChevronRight color={palette.textSecondary} size={20} />}
                  </Pressable>
                );
              }}
            />
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, gap: 14, paddingHorizontal: 20, paddingTop: 10 },
  header: { gap: 8 },
  row: { minHeight: 48, paddingVertical: 10, gap: 12, alignItems: 'center', flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  label: { ...typography.body, fontFamily: fontFamily.medium, flex: 1 },
});
