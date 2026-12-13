import { useQuery } from '@tanstack/react-query';
import { StyleSheet, Text, View } from 'react-native';
import { fetchPropertyCleaningOffer } from '@/features/cleaning/cleaning.api';

import { fontFamily, radius, textSize, typography, type AppPalette } from '@/constants/theme';
import { propertyInitialTotal, propertyNextPaymentTotal } from '@/features/properties/pricing';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import type { Property } from '@/types';
import { formatXaf } from '@/utils/formatters';

// Mismos textos que la web (propertyDetails.*): fianza y limpieza solo se cobran con el primer pago.
const chargesCopy = defineCopy({
  es: { rent: 'Renta', oneTime: 'solo el primer pago', everyPayment: 'con cada pago', firstPayment: 'Total del primer pago', nextPayments: 'Pagos siguientes', cleaning: 'Limpieza opcional', serviceArea: 'Zona de servicio', cleaningNote: 'solo si la aceptas en el primer pago', frozen: 'Estos importes quedan fijados en el contrato que firmáis ambas partes.' },
  fr: { rent: 'Loyer', oneTime: 'premier paiement uniquement', everyPayment: 'à chaque paiement', firstPayment: 'Total du premier paiement', nextPayments: 'Paiements suivants', cleaning: 'Ménage en option', serviceArea: 'Zone de service', cleaningNote: 'uniquement si vous l’acceptez au premier paiement', frozen: 'Ces montants sont fixés dans le contrat signé par les deux parties.' },
  en: { rent: 'Rent', oneTime: 'first payment only', everyPayment: 'with every payment', firstPayment: 'First payment total', nextPayments: 'Following payments', cleaning: 'Optional cleaning', serviceArea: 'Service area', cleaningNote: 'only if you accept it with the first payment', frozen: 'These amounts are fixed in the contract both parties sign.' },
});

export function PriceBreakdown({ property, palette }: { property: Property; palette: AppPalette }) {
  const { locale, t } = useI18n();
  const copy = useCopy(chargesCopy);
  const isRental = property.priceType !== 'sale';
  const cleaningOffer = useQuery({ queryKey: ['property-cleaning-offer', property.id], queryFn: () => fetchPropertyCleaningOffer(property.id), enabled: isRental && Boolean(property.id) });
  const rows = [
    { key: 'rent', label: copy.rent, amount: property.price, oneTime: false, recurring: false },
    { key: 'service', label: t('serviceFee'), amount: property.serviceFeeAmount ?? 0, oneTime: false, recurring: false },
    { key: 'taxes', label: t('taxes'), amount: property.taxAmount ?? 0, oneTime: false, recurring: false },
    { key: 'deposit', label: t('securityDeposit'), amount: property.securityDepositAmount ?? 0, oneTime: isRental, recurring: false },
    // Luz y agua solo aparecen si el propietario las cobra con el alquiler.
    ...((property.electricityFeeAmount ?? 0) > 0 ? [{ key: 'electricity', label: t('electricityFee'), amount: property.electricityFeeAmount ?? 0, oneTime: false, recurring: isRental }] : []),
    ...((property.waterFeeAmount ?? 0) > 0 ? [{ key: 'water', label: t('waterFee'), amount: property.waterFeeAmount ?? 0, oneTime: false, recurring: isRental }] : []),
  ];
  const firstTotal = propertyInitialTotal({ ...property, cleaningFeeAmount: 0 });
  const nextTotal = propertyNextPaymentTotal(property);

  return (
    <View style={styles.container}>
      <View style={[styles.fees, { backgroundColor: palette.subtle }]}>
        {rows.map((row) => (
          <View key={row.key} style={styles.row}>
            <Text style={[styles.label, { color: palette.textSecondary }]}>
              {row.label}{row.oneTime && row.amount > 0 ? ` (${copy.oneTime})` : ''}{row.recurring ? ` (${copy.everyPayment})` : ''}
            </Text>
            <Text selectable style={[styles.amount, { color: palette.text }]}>{formatXaf(row.amount, undefined, locale)}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.total, { borderTopColor: palette.border }]}>
        <Text style={[styles.totalLabel, { color: palette.text }]}>{isRental ? copy.firstPayment : t('estimatedTotal')}</Text>
        <Text selectable style={[styles.totalAmount, { color: palette.text }]}>{formatXaf(firstTotal, undefined, locale)}</Text>
      </View>
      {isRental && nextTotal !== firstTotal ? (
        <View style={styles.row}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>{copy.nextPayments}</Text>
          <Text selectable style={[styles.amount, { color: palette.text }]}>{formatXaf(nextTotal, property.priceType, locale)}</Text>
        </View>
      ) : null}
      {isRental && cleaningOffer.data ? (
        <View style={[styles.fees, { backgroundColor: palette.subtle }]}>
          <Text style={[styles.totalLabel, { color: palette.text }]}>{copy.cleaning} · {cleaningOffer.data.providerName}</Text>
          {cleaningOffer.data.providerDescription ? <Text style={[styles.note, { color: palette.textSecondary }]}>{cleaningOffer.data.providerDescription}</Text> : null}
          {cleaningOffer.data.serviceArea ? <Text style={[styles.note, { color: palette.textSecondary }]}>{copy.serviceArea}: {cleaningOffer.data.serviceArea}</Text> : null}
          <Text style={[styles.note, { color: palette.textSecondary }]}>{cleaningOffer.data.scope}</Text>
          <Text style={[styles.note, { color: palette.textSecondary }]}>{cleaningOffer.data.timing}</Text>
          <Text style={[styles.label, styles.cleaningPrice, { color: palette.text }]}>+ {formatXaf(property.cleaningFeeAmount ?? 0, undefined, locale)} {copy.cleaningNote}</Text>
        </View>
      ) : null}
      <Text style={[styles.note, { color: palette.textSecondary }]}>{copy.frozen}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  fees: { padding: 16, borderRadius: radius.md, gap: 10 },
  row: { minHeight: 22, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  label: { flex: 1, minWidth: 0, ...textSize.base, fontFamily: fontFamily.regular },
  amount: { flexShrink: 0, ...textSize.base, fontFamily: fontFamily.medium, fontVariant: ['tabular-nums'], textAlign: 'right' },
  total: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  totalLabel: { flex: 1, minWidth: 0, ...typography.body, fontFamily: fontFamily.bold },
  totalAmount: { flexShrink: 0, ...textSize.md, fontFamily: fontFamily.bold, fontVariant: ['tabular-nums'], textAlign: 'right' },
  cleaningPrice: { flex: 0, fontFamily: fontFamily.medium },
  note: { ...typography.bodySmall },
});
