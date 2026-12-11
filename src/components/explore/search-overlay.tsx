import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MapPin, Search, X } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { fontFamily, radius, textSize, touchTarget } from '@/constants/theme';
import { propertyCategoryLabel } from '@/features/properties/property-categories';
import type { PropertyFilters } from '@/features/properties/schemas/property-filters.schema';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatXaf } from '@/utils/formatters';
import { AppTextInput } from '@/components/ui/app-text-input';

/*
 * Búsqueda a pantalla completa de la referencia: tarjetas apiladas («¿Dónde?»,
 * «Tipo», «Precio», «Disponibilidad»); solo una está abierta a la vez y las
 * demás muestran su valor en una línea. «Borrar todo» y «Buscar» abajo.
 */

const copy = defineCopy({
  es: {
    title: 'Buscar vivienda', where: '¿Dónde?', whereShort: 'Dónde', searchPlaceholder: 'Busca una ciudad o un barrio', anywhere: 'Cualquier lugar',
    type: 'Tipo de vivienda', typeShort: 'Tipo', anyType: 'Cualquier tipo', price: 'Precio máximo', priceShort: 'Precio', anyPrice: 'Cualquier precio',
    pricePlaceholder: 'Importe en FCFA', availability: 'Disponibilidad', availabilityShort: 'Disponibilidad', all: 'Todas', available: 'Solo libres', occupied: 'Ocupadas',
    clear: 'Borrar todo', search: 'Buscar', close: 'Cerrar',
  },
  fr: {
    title: 'Rechercher un logement', where: 'Où ?', whereShort: 'Où', searchPlaceholder: 'Cherchez une ville ou un quartier', anywhere: 'N’importe où',
    type: 'Type de logement', typeShort: 'Type', anyType: 'Tout type', price: 'Prix maximum', priceShort: 'Prix', anyPrice: 'Tout prix',
    pricePlaceholder: 'Montant en FCFA', availability: 'Disponibilité', availabilityShort: 'Disponibilité', all: 'Tous', available: 'Libres uniquement', occupied: 'Occupés',
    clear: 'Tout effacer', search: 'Rechercher', close: 'Fermer',
  },
  en: {
    title: 'Search homes', where: 'Where to?', whereShort: 'Where', searchPlaceholder: 'Search a city or neighbourhood', anywhere: 'Anywhere',
    type: 'Home type', typeShort: 'Type', anyType: 'Any type', price: 'Maximum price', priceShort: 'Price', anyPrice: 'Any price',
    pricePlaceholder: 'Amount in FCFA', availability: 'Availability', availabilityShort: 'Availability', all: 'All', available: 'Available only', occupied: 'Occupied',
    clear: 'Clear all', search: 'Search', close: 'Close',
  },
});

/** Ciudades con más anuncios publicados en CasaSeg. */
export const SEARCH_DESTINATIONS = ['Malabo', 'Bata', 'Luba', 'Ebebiyín', 'Mongomo'] as const;
const PRICE_PRESETS = [100_000, 250_000, 500_000, 1_000_000];

type Panel = 'where' | 'type' | 'price' | 'availability';

export function SearchOverlay({ visible, filters, categories, onClose, onApply }: {
  visible: boolean; filters: PropertyFilters; categories: string[]; onClose: () => void; onApply: (filters: PropertyFilters) => void;
}) {
  const { palette } = useAppTheme();
  const { t, locale } = useI18n();
  const labels = useCopy(copy);
  const [panel, setPanel] = useState<Panel>('where');
  const [whereFocused, setWhereFocused] = useState(false);
  const [draft, setDraft] = useState(filters);
  // Al abrir se parte de los filtros actuales, no del último borrador.
  const [openedWith, setOpenedWith] = useState<PropertyFilters | null>(null);
  if (visible && openedWith !== filters) { setOpenedWith(filters); setDraft(filters); setPanel('where'); }
  if (!visible && openedWith) setOpenedWith(null);

  const set = (patch: Partial<PropertyFilters>) => setDraft((current) => ({ ...current, ...patch }));
  const typeValue = draft.category === 'Todos' ? labels.anyType : propertyCategoryLabel(draft.category, t);
  const priceValue = draft.maxPrice ? formatXaf(Number(draft.maxPrice), undefined, locale) : labels.anyPrice;
  const availabilityValue = labels[draft.availability];

  const collapsed = (key: Panel, title: string, value: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}: ${value}`} onPress={() => setPanel(key)} style={[styles.collapsed, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <Text style={[styles.collapsedLabel, { color: palette.textSecondary }]}>{title}</Text>
      <Text numberOfLines={1} style={[styles.collapsedValue, { color: palette.text }]}>{value}</Text>
    </Pressable>
  );

  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={[styles.screen, { backgroundColor: palette.subtle }]}>
        <View style={styles.bar}>
          <Pressable accessibilityRole="button" accessibilityLabel={labels.close} onPress={onClose} style={({ pressed }) => [styles.close, { borderColor: palette.border, backgroundColor: palette.surface }, pressed && styles.pressed]}>
            <X color={palette.text} size={18} />
          </Pressable>
          <Text style={[styles.barTitle, { color: palette.text }]}>{labels.title}</Text>
          <View style={styles.barSpacer} />
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {panel === 'where' ? (
            <View style={[styles.card, { backgroundColor: palette.surface }]}>
              <Text accessibilityRole="header" style={[styles.cardTitle, { color: palette.text }]}>{labels.where}</Text>
              <View style={[styles.input, { borderColor: whereFocused ? palette.brandIcon : palette.border }]}>
                <Search color={palette.text} size={18} />
                <AppTextInput
                  value={draft.location}
                  onChangeText={(location) => set({ location })}
                  placeholder={labels.searchPlaceholder}
                  placeholderTextColor={palette.textSecondary}
                  accessibilityLabel={labels.searchPlaceholder}
                  onFocus={() => setWhereFocused(true)}
                  onBlur={() => setWhereFocused(false)}
                  returnKeyType="search"
                  onSubmitEditing={() => onApply({ ...draft, location: draft.location.trim() })}
                  style={[styles.inputText, { color: palette.text }]}
                />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.destinations}>
                {['', ...SEARCH_DESTINATIONS].map((city) => {
                  const selected = draft.location.trim().toLowerCase() === city.toLowerCase();
                  return (
                    <Pressable key={city || 'anywhere'} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => set({ location: city })} style={styles.destination}>
                      <View style={[styles.destinationTile, { backgroundColor: palette.subtle, borderColor: selected ? palette.brandIcon : palette.border, borderWidth: selected ? 2 : 1 }]}>
                        <MapPin color={palette.text} size={28} />
                      </View>
                      <Text numberOfLines={1} style={[styles.destinationLabel, { color: palette.text }]}>{city || labels.anywhere}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : collapsed('where', labels.whereShort, draft.location || labels.anywhere)}

          {panel === 'type' ? (
            <View style={[styles.card, { backgroundColor: palette.surface }]}>
              <Text accessibilityRole="header" style={[styles.cardTitle, { color: palette.text }]}>{labels.type}</Text>
              <View style={styles.chips}>
                {categories.map((category) => {
                  const selected = draft.category === category;
                  return (
                    <Pressable key={category} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => set({ category })} style={[styles.chip, { borderColor: selected ? palette.brandIcon : palette.border, borderWidth: selected ? 2 : 1 }]}>
                      <Text style={[styles.chipText, { color: palette.text }]}>{category === 'Todos' ? labels.anyType : propertyCategoryLabel(category, t)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : collapsed('type', labels.typeShort, typeValue)}

          {panel === 'price' ? (
            <View style={[styles.card, { backgroundColor: palette.surface }]}>
              <Text accessibilityRole="header" style={[styles.cardTitle, { color: palette.text }]}>{labels.price}</Text>
              <AppTextInput
                value={draft.maxPrice}
                onChangeText={(value) => set({ maxPrice: value.replace(/\D/g, '') })}
                placeholder={labels.pricePlaceholder}
                placeholderTextColor={palette.textSecondary}
                accessibilityLabel={labels.price}
                keyboardType="number-pad"
                style={[styles.input, styles.inputText, { color: palette.text, borderColor: palette.border }]}
              />
              <View style={styles.chips}>
                {PRICE_PRESETS.map((amount) => {
                  const selected = draft.maxPrice === String(amount);
                  return (
                    <Pressable key={amount} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => set({ maxPrice: selected ? '' : String(amount) })} style={[styles.chip, { borderColor: selected ? palette.brandIcon : palette.border, borderWidth: selected ? 2 : 1 }]}>
                      <Text style={[styles.chipText, { color: palette.text }]}>{formatXaf(amount, undefined, locale)}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : collapsed('price', labels.priceShort, priceValue)}

          {panel === 'availability' ? (
            <View style={[styles.card, { backgroundColor: palette.surface }]}>
              <Text accessibilityRole="header" style={[styles.cardTitle, { color: palette.text }]}>{labels.availability}</Text>
              {(['all', 'available', 'occupied'] as const).map((value) => {
                const selected = draft.availability === value;
                return (
                  <Pressable key={value} accessibilityRole="radio" accessibilityState={{ selected }} onPress={() => set({ availability: value })} style={[styles.radioRow, { borderBottomColor: palette.border }]}>
                    <Text style={[styles.radioText, { color: palette.text }]}>{labels[value]}</Text>
                    <View style={[styles.radio, { borderColor: selected ? palette.brandIcon : palette.border }]}>
                      {selected ? <View style={[styles.radioDot, { backgroundColor: palette.brandIcon }]} /> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : collapsed('availability', labels.availabilityShort, availabilityValue)}
        </ScrollView>

        <View style={[styles.footer, { backgroundColor: palette.surface, borderTopColor: palette.border }]}>
          <Pressable accessibilityRole="button" onPress={() => setDraft({ ...draft, location: '', category: 'Todos', maxPrice: '', availability: 'all' })} hitSlop={8}>
            <Text style={[styles.clear, { color: palette.brandText }]}>{labels.clear}</Text>
          </Pressable>
          <PremiumButton label={labels.search} icon={Search} size="lg" onPress={() => onApply({ ...draft, location: draft.location.trim() })} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pressed: { opacity: 0.6 },
  bar: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  close: { width: 36, height: 36, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  barSpacer: { width: 36, height: 36 },
  barTitle: { ...textSize.md, fontFamily: fontFamily.semibold },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: 12, paddingTop: 8, paddingBottom: 24, gap: 12 },
  card: { borderRadius: radius.lg, padding: 24, gap: 18, boxShadow: '0 4px 16px rgba(0,0,0,0.12)' },
  cardTitle: { ...textSize.headline, fontFamily: fontFamily.semibold },
  collapsed: { minHeight: 56, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, boxShadow: '0 2px 6px rgba(0,0,0,0.06)' },
  collapsedLabel: { ...textSize.sm, fontFamily: fontFamily.medium },
  collapsedValue: { flexShrink: 1, ...textSize.sm, fontFamily: fontFamily.semibold },
  input: { minHeight: 56, borderWidth: 1, borderRadius: radius.input, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 10 },
  inputText: { flex: 1, ...textSize.md, fontFamily: fontFamily.regular },
  destinations: { gap: 12 },
  destination: { width: 112, gap: 8 },
  destinationTile: { width: 112, height: 112, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  destinationLabel: { ...textSize.sm, fontFamily: fontFamily.regular },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { minHeight: 40, borderRadius: radius.pill, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  chipText: { ...textSize.sm, fontFamily: fontFamily.medium },
  radioRow: { minHeight: touchTarget + 8, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  radioText: { flex: 1, ...textSize.md, fontFamily: fontFamily.regular },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  footer: { minHeight: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingHorizontal: 24, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  clear: { ...textSize.md, fontFamily: fontFamily.semibold, textDecorationLine: 'underline' },
});
