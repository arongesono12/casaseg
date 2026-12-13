import { Send, Star } from '@/components/ui/icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, textSize, typography, type AppPalette } from '@/constants/theme';
import type { Property } from '@/types';

import type { DetailCopy } from './detail-copy';
import { PrimaryButton, SecondaryButton } from './detail-parts';
import { PriceBreakdown } from './price-breakdown';
import { useI18n } from '@/providers/i18n-context';

type ReservationCardProps = {
  palette: AppPalette;
  price: string;
  priceUnit: string;
  property: Property;
  showActions: boolean;
  actionLabel: string;
  contactLabel: string;
  /** Nota media ya formateada, o «Nuevo» si no tiene votos. */
  ratingLabel: string;
  ratingAccessibilityLabel: string;
  categoryLabel: string;
  copy: DetailCopy;
  onAction: () => void;
  onContact: () => void;
  onRate: () => void;
};

export function ReservationCard({ palette, price, priceUnit, property, showActions, actionLabel, contactLabel, ratingLabel, ratingAccessibilityLabel, categoryLabel, copy, onAction, onContact, onRate }: ReservationCardProps) {
  const { t } = useI18n();
  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text selectable style={[styles.price, { color: palette.text }]}>{price}</Text>
          <Text style={[styles.unit, { color: palette.textSecondary }]}>{priceUnit}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${ratingAccessibilityLabel}: ${ratingLabel}`} hitSlop={10} onPress={onRate} style={({ pressed }) => [styles.rating, pressed && styles.pressed]}>
          <Star color={colors.warning} fill={colors.warning} size={16} />
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{ratingLabel}</Text>
        </Pressable>
      </View>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.text }]}>{t('priceBreakdown')}</Text>
      <PriceBreakdown property={property} palette={palette} />
      <View style={[styles.facts, { borderColor: palette.border }]}>
        <View style={styles.fact}>
          <Text style={[styles.factLabel, { color: palette.textSecondary }]}>{copy.category}</Text>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{categoryLabel}</Text>
        </View>
        <View style={[styles.fact, styles.factDivided, { borderLeftColor: palette.border }]}>
          <Text style={[styles.factLabel, { color: palette.textSecondary }]}>{copy.availability}</Text>
          <Text style={[styles.sectionTitle, { color: palette.text }]}>{property.isOccupied ? t('occupied') : copy.immediate}</Text>
        </View>
      </View>
      {showActions && <PrimaryButton label={actionLabel} onPress={onAction} />}
      {showActions && property.isOccupied ? <Text style={[styles.noCharge, { color: palette.textSecondary }]}>{copy.occupiedHint}</Text> : null}
      {showActions && <SecondaryButton label={contactLabel} onPress={onContact} palette={palette} icon={<Send color={palette.text} size={19} />} />}
      <Text style={[styles.noCharge, { color: palette.textSecondary }]}>{copy.noCharge}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: 16,
    gap: 14,
    boxShadow: '0 14px 36px rgba(15,23,42,0.10)',
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  flex: { flex: 1, minWidth: 0 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 28 },
  pressed: { opacity: 0.72 },
  facts: { flexDirection: 'row', borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, borderCurve: 'continuous' },
  fact: { flex: 1, minWidth: 0, padding: 12, gap: 2 },
  factDivided: { borderLeftWidth: StyleSheet.hairlineWidth },
  factLabel: { ...textSize.xs, fontFamily: fontFamily.regular },
  price: { ...textSize.xxl, fontFamily: fontFamily.extrabold, fontVariant: ['tabular-nums'] },
  unit: { ...textSize.sm, fontFamily: fontFamily.semibold, marginTop: 2 },
  sectionTitle: { ...textSize.sm, fontFamily: fontFamily.semibold },
  noCharge: { ...typography.bodySmall, textAlign: 'center' },
});
