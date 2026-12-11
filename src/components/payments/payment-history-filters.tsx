import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, textSize, touchTarget, typography, withAlpha } from '@/constants/theme';
import { ALL_PAYMENTS, emptyPaymentHistoryFilters, hasPaymentHistoryFilters, paymentHistoryStatuses, type PaymentHistoryFilters as Filters } from '@/features/payments/payment-history-filter';
import { defineCopy, interpolate, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { AppTextInput } from '@/components/ui/app-text-input';

const filtersCopy = defineCopy({
  es: {
    search: 'Buscar pago', searchPlaceholder: 'Referencia o método', status: 'Estado', method: 'Método', allStatuses: 'Todos los estados', allMethods: 'Todos los métodos',
    completed: 'Completados', pending: 'Pendientes', processing: 'En proceso', awaiting_review: 'En revisión', failed: 'Fallidos', cancelled: 'Cancelados', expired: 'Caducados',
    results: 'Pagos visibles: {count}', clear: 'Limpiar filtros', empty: 'No hay pagos que coincidan con los filtros.',
  },
  fr: {
    search: 'Rechercher un paiement', searchPlaceholder: 'Référence ou moyen', status: 'Statut', method: 'Moyen', allStatuses: 'Tous les statuts', allMethods: 'Tous les moyens',
    completed: 'Terminés', pending: 'En attente', processing: 'En cours', awaiting_review: 'En vérification', failed: 'Échoués', cancelled: 'Annulés', expired: 'Expirés',
    results: 'Paiements visibles : {count}', clear: 'Effacer les filtres', empty: 'Aucun paiement ne correspond aux filtres.',
  },
  en: {
    search: 'Search payments', searchPlaceholder: 'Reference or method', status: 'Status', method: 'Method', allStatuses: 'All statuses', allMethods: 'All methods',
    completed: 'Completed', pending: 'Pending', processing: 'Processing', awaiting_review: 'Under review', failed: 'Failed', cancelled: 'Cancelled', expired: 'Expired',
    results: 'Visible payments: {count}', clear: 'Clear filters', empty: 'No payments match the filters.',
  },
});

type Option = { value: string; label: string };

function FilterChips({ label, options, selected, onSelect }: { label: string; options: Option[]; selected: string; onSelect: (value: string) => void }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {options.map((option) => {
          const isSelected = option.value === selected;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              onPress={() => onSelect(option.value)}
              style={[styles.chip, { borderColor: isSelected ? colors.brand : palette.border, backgroundColor: isSelected ? withAlpha(colors.brand, 0.12) : palette.surface }]}
            >
              <Text style={[styles.chipText, { color: isSelected ? palette.brandText : palette.textSecondary }]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

type PaymentHistoryFiltersProps = {
  filters: Filters;
  onChange: (filters: Filters) => void;
  methods: string[];
  methodLabel: (method: string) => string;
  resultCount: number;
};

/** Búsqueda, estado y método del historial, como RentalPaymentsPanel en la web. */
export function PaymentHistoryFilters({ filters, onChange, methods, methodLabel, resultCount }: PaymentHistoryFiltersProps) {
  const { palette } = useAppTheme();
  const copy = useCopy(filtersCopy);

  return (
    <View style={styles.panel}>
      <View style={styles.group}>
        <Text style={[styles.label, { color: palette.text }]}>{copy.search}</Text>
        <AppTextInput
          accessibilityLabel={copy.search}
          value={filters.search}
          onChangeText={(search) => onChange({ ...filters, search })}
          placeholder={copy.searchPlaceholder}
          placeholderTextColor={palette.muted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.input, { backgroundColor: palette.surface, borderColor: palette.border, color: palette.text }]}
        />
      </View>
      <FilterChips
        label={copy.status}
        selected={filters.status}
        onSelect={(status) => onChange({ ...filters, status })}
        options={[{ value: ALL_PAYMENTS, label: copy.allStatuses }, ...paymentHistoryStatuses.map((status) => ({ value: status, label: copy[status] }))]}
      />
      {methods.length > 1 ? (
        <FilterChips
          label={copy.method}
          selected={filters.method}
          onSelect={(method) => onChange({ ...filters, method })}
          options={[{ value: ALL_PAYMENTS, label: copy.allMethods }, ...methods.map((method) => ({ value: method, label: methodLabel(method) }))]}
        />
      ) : null}
      <View style={styles.footer}>
        <Text accessibilityLiveRegion="polite" style={[styles.results, { color: palette.textSecondary }]}>
          {resultCount === 0 ? copy.empty : interpolate(copy.results, { count: resultCount })}
        </Text>
        {hasPaymentHistoryFilters(filters) ? (
          <Pressable accessibilityRole="button" onPress={() => onChange(emptyPaymentHistoryFilters)} style={styles.clear}>
            <Text style={[styles.clearText, { color: palette.brandText }]}>{copy.clear}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 12 },
  group: { gap: 6 },
  label: { ...textSize.sm, fontFamily: fontFamily.semibold },
  input: { fontFamily: fontFamily.regular, minHeight: touchTarget, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: 12, fontSize: textSize.input.fontSize },
  chips: { gap: 8 },
  chip: { minHeight: touchTarget, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14, justifyContent: 'center' },
  chipText: { ...textSize.sm, fontFamily: fontFamily.semibold },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  results: { ...typography.body, flexShrink: 1 },
  clear: { maxWidth: '100%', minHeight: touchTarget, justifyContent: 'center' },
  clearText: { flexShrink: 1, ...textSize.sm, fontFamily: fontFamily.semibold },
});
