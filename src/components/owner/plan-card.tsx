import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Check } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize, typography } from '@/constants/theme';
import type { OwnerPlan, OwnerPlanType } from '@/features/owner/owner-plan.api';
import { defineCopy, interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

/** Prioridad de búsqueda del plan más alto (owner_plans.capabilities.searchPriority). */
const TOP_SEARCH_PRIORITY = 40;

const planCopy = defineCopy({
  es: { popular: 'Popular', perMonth: 'FCFA/mes', perYear: 'FCFA/año', saving: 'Ahorras {amount} FCFA al año', select: 'Seleccionar plan', selected: 'Plan seleccionado', normal: 'Plan Normal', advanced: 'Plan Avanzado', premium: 'Plan Premium', quota: 'Hasta {count} viviendas', visibilityStandard: 'Visibilidad estándar', visibilityPriority: 'Visibilidad prioritaria', visibilityTop: 'Máxima visibilidad', featured: '{count} viviendas destacadas', email: 'Soporte por correo', priority: 'Soporte prioritario', vip: 'Soporte VIP' },
  fr: { popular: 'Populaire', perMonth: 'FCFA/mois', perYear: 'FCFA/an', saving: 'Vous économisez {amount} FCFA par an', select: 'Sélectionner ce plan', selected: 'Plan sélectionné', normal: 'Plan Normal', advanced: 'Plan Avancé', premium: 'Plan Premium', quota: 'Jusqu’à {count} logements', visibilityStandard: 'Visibilité standard', visibilityPriority: 'Visibilité prioritaire', visibilityTop: 'Visibilité maximale', featured: '{count} logements mis en avant', email: 'Assistance par e-mail', priority: 'Assistance prioritaire', vip: 'Assistance VIP' },
  en: { popular: 'Popular', perMonth: 'FCFA/month', perYear: 'FCFA/year', saving: 'You save {amount} FCFA a year', select: 'Select plan', selected: 'Selected plan', normal: 'Normal Plan', advanced: 'Advanced Plan', premium: 'Premium Plan', quota: 'Up to {count} homes', visibilityStandard: 'Standard visibility', visibilityPriority: 'Priority visibility', visibilityTop: 'Top visibility', featured: '{count} featured homes', email: 'Email support', priority: 'Priority support', vip: 'VIP support' },
});

type PlanCardProps = {
  plan: OwnerPlan;
  isYearly: boolean;
  selected: boolean;
  onSelect: (plan: OwnerPlanType) => void;
};

/** Misma tarjeta de precio que la web (src/components/subscription/PlanCard.tsx). */
export function PlanCard({ plan, isYearly, selected, onSelect }: PlanCardProps) {
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(planCopy);
  const formatPrice = (value: number) => new Intl.NumberFormat(locale).format(value);
  const yearlySaving = plan.priceMonthly * 12 - plan.priceYearly;
  const { searchPriority, featuredQuota, supportLevel } = plan.capabilities;
  const visibility = searchPriority >= TOP_SEARCH_PRIORITY
    ? copy.visibilityTop
    : searchPriority > 0 ? copy.visibilityPriority : copy.visibilityStandard;
  const benefits = [
    interpolate(copy.quota, { count: plan.maxProperties }),
    visibility,
    ...(featuredQuota > 0 ? [interpolate(copy.featured, { count: featuredQuota })] : []),
    copy[supportLevel],
  ];

  return (
    <Pressable
      accessible={false}
      onPress={() => onSelect(plan.type)}
      style={[styles.card, { backgroundColor: palette.surface, borderColor: selected ? colors.brand : palette.border }]}
    >
      <View style={styles.header}>
        <Text style={[styles.name, { color: palette.text }]}>{copy[plan.type]}</Text>
        {plan.type === 'advanced' ? (
          <View style={styles.badge}>
            <Text style={styles.badgeLabel}>{copy.popular}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.priceRow}>
        <Text style={[styles.price, { color: palette.text }]}>{formatPrice(isYearly ? plan.priceYearly : plan.priceMonthly)}</Text>
        <Text style={[styles.period, { color: palette.textSecondary }]}>{isYearly ? copy.perYear : copy.perMonth}</Text>
      </View>
      {isYearly && yearlySaving > 0 ? (
        <Text style={[styles.small, styles.saving]}>{interpolate(copy.saving, { amount: formatPrice(yearlySaving) })}</Text>
      ) : null}

      <View style={[styles.benefits, { borderTopColor: palette.border }]}>
        {benefits.map((benefit) => (
          <View key={benefit} style={styles.benefit}>
            <Check color={colors.brand} size={16} />
            <Text style={[styles.small, styles.benefitLabel, { color: palette.textSecondary }]}>{benefit}</Text>
          </View>
        ))}
      </View>

      <PremiumButton
        size="md"
        variant={selected ? 'primary' : 'secondary'}
        icon={selected ? Check : undefined}
        label={selected ? copy.selected : copy.select}
        onPress={() => onSelect(plan.type)}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: radius.lg, padding: 24 },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  name: { ...typography.heading, flex: 1 },
  badge: { backgroundColor: colors.brand, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  badgeLabel: { ...typography.caption, color: colors.onBrand },
  small: { ...typography.bodySmall },
  priceRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, marginTop: 20 },
  price: { fontFamily: fontFamily.extrabold, ...textSize.display, letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  period: { fontFamily: fontFamily.medium, ...textSize.sm },
  saving: { color: colors.success, marginTop: 4 },
  benefits: { borderTopWidth: 1, gap: 10, marginTop: 16, paddingTop: 16, marginBottom: 24 },
  benefit: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  benefitLabel: { flex: 1 },
});
