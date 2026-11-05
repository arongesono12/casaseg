import { Send } from '@/components/ui/icons';
import { StyleSheet, Text, View } from 'react-native';

import { fontFamily, radius, textSize, typography, type AppPalette } from '@/constants/theme';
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
  copy: DetailCopy;
  onAction: () => void;
  onContact: () => void;
};

export function ReservationCard({ palette, price, priceUnit, property, showActions, actionLabel, contactLabel, copy, onAction, onContact }: ReservationCardProps) {
  const { t } = useI18n();
  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View>
        <Text selectable style={[styles.price, { color: palette.text }]}>{price}</Text>
        <Text style={[styles.unit, { color: palette.textSecondary }]}>{priceUnit}</Text>
      </View>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: palette.text }]}>{t('priceBreakdown')}</Text>
      <PriceBreakdown property={property} palette={palette} />
      {showActions && <PrimaryButton label={actionLabel} onPress={onAction} />}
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
  price: { ...textSize.xxl, fontFamily: fontFamily.extrabold, fontVariant: ['tabular-nums'] },
  unit: { ...textSize.sm, fontFamily: fontFamily.semibold, marginTop: 2 },
  sectionTitle: { ...textSize.sm, fontFamily: fontFamily.semibold },
  noCharge: { ...typography.bodySmall, textAlign: 'center' },
});
