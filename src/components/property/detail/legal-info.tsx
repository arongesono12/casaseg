import { StyleSheet, Text, View } from 'react-native';

import { SectionHeading } from '@/components/property/detail/listing-sections';
import { fontFamily, textSize, type AppPalette } from '@/constants/theme';
import { parseCancellationPolicy, parseLicenseStatus, parseRentalCategory } from '@/features/properties/listing-terms';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import type { Property } from '@/types';

// Textos de cancelación de la web (src/i18n/refundPolicyContent.ts, tiers): si cambian allí, cambian aquí.
const legalCopy = defineCopy({
  es: {
    title: 'Información legal y de reserva', license: 'Registro o licencia', noLicense: 'No indicada', authority: 'Autoridad', verification: 'Verificación de la licencia', category: 'Categoría', cancellation: 'Cancelación',
    status_not_required: 'No requerida', status_pending: 'En revisión', status_verified: 'Verificada', status_rejected: 'Rechazada', status_expired: 'Caducada', status_unknown: 'Sin confirmar',
    long_term: 'Largo plazo', short_term: 'Corta estancia', tourist: 'Uso turístico', sale: 'Venta',
    flexible: 'Flexible', flexible_body: 'Reembolso del 100 % de la renta si cancelas hasta 24 h antes de la fecha de entrada.',
    standard: 'Estándar', standard_body: 'Reembolso del 100 % de la renta si cancelas hasta 7 días antes de la entrada, y del 50 % si cancelas entre 7 días y 24 h antes.',
    strict: 'Estricta', strict_body: 'Reembolso del 50 % de la renta si cancelas hasta 14 días antes de la entrada. Después no se devuelve la renta.',
    custom: 'Personalizada', custom_body: 'Las condiciones están en las cláusulas del contrato. Nunca pueden ser peores que las garantías mínimas de esta política.',
  },
  fr: {
    title: 'Informations légales et de réservation', license: 'Enregistrement ou licence', noLicense: 'Non indiquée', authority: 'Autorité', verification: 'Vérification de la licence', category: 'Catégorie', cancellation: 'Annulation',
    status_not_required: 'Non requise', status_pending: 'En cours de vérification', status_verified: 'Vérifiée', status_rejected: 'Refusée', status_expired: 'Expirée', status_unknown: 'Non confirmée',
    long_term: 'Longue durée', short_term: 'Court séjour', tourist: 'Usage touristique', sale: 'Vente',
    flexible: 'Flexible', flexible_body: '100 % du loyer remboursé si vous annulez jusqu’à 24 h avant la date d’entrée.',
    standard: 'Standard', standard_body: '100 % du loyer remboursé si vous annulez jusqu’à 7 jours avant l’entrée, et 50 % entre 7 jours et 24 h avant.',
    strict: 'Stricte', strict_body: '50 % du loyer remboursé si vous annulez jusqu’à 14 jours avant l’entrée. Ensuite, le loyer n’est pas remboursé.',
    custom: 'Personnalisée', custom_body: 'Les conditions figurent dans les clauses du contrat. Elles ne peuvent jamais être moins favorables que les garanties minimales de cette politique.',
  },
  en: {
    title: 'Legal and booking information', license: 'Registration or license', noLicense: 'Not provided', authority: 'Authority', verification: 'License verification', category: 'Category', cancellation: 'Cancellation',
    status_not_required: 'Not required', status_pending: 'Under review', status_verified: 'Verified', status_rejected: 'Rejected', status_expired: 'Expired', status_unknown: 'Unconfirmed',
    long_term: 'Long term', short_term: 'Short stay', tourist: 'Tourist use', sale: 'Sale',
    flexible: 'Flexible', flexible_body: '100% of the rent back if you cancel up to 24 h before the move-in date.',
    standard: 'Standard', standard_body: '100% of the rent back if you cancel up to 7 days before move-in, and 50% if you cancel between 7 days and 24 h before.',
    strict: 'Strict', strict_body: '50% of the rent back if you cancel up to 14 days before move-in. After that, the rent is not refunded.',
    custom: 'Custom', custom_body: 'The conditions are in the contract clauses. They can never be worse than the minimum guarantees in this policy.',
  },
});

/** Licencia, categoría y cancelación de la vivienda, como «Información legal y de reserva» de la web. */
export function LegalInfo({ property, palette }: { property: Property; palette: AppPalette }) {
  const copy = useCopy(legalCopy);
  const status = parseLicenseStatus(property.touristLicenseStatus) ?? 'unknown';
  const category = property.priceType === 'sale' ? 'sale' : parseRentalCategory(property.rentalCategory);
  const policy = parseCancellationPolicy(property.cancellationPolicy);
  const license = property.touristLicenseNumber?.trim();
  const rows: { label: string; value: string; body?: string }[] = [
    { label: copy.license, value: license || (status === 'not_required' ? copy.status_not_required : copy.noLicense) },
    ...(license && property.touristLicenseAuthority ? [{ label: copy.authority, value: property.touristLicenseAuthority }] : []),
    { label: copy.verification, value: copy[`status_${status}`] },
    { label: copy.category, value: copy[category] },
    // El reembolso de la renta solo tiene sentido en un alquiler.
    ...(category === 'sale' ? [] : [{ label: copy.cancellation, value: copy[policy], body: copy[`${policy}_body`] }]),
  ];
  return (
    <View style={styles.block}>
      <SectionHeading title={copy.title} palette={palette} />
      <View>
        {rows.map((row, index) => (
          <View key={row.label} style={[styles.item, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }]}>
            <View style={styles.row}>
              <Text style={[styles.label, { color: palette.textSecondary }]}>{row.label}</Text>
              <Text selectable style={[styles.value, { color: palette.text }]}>{row.value}</Text>
            </View>
            {row.body ? <Text style={[styles.body, { color: palette.textSecondary }]}>{row.body}</Text> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  item: { paddingVertical: 12, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 },
  label: { flex: 1, minWidth: 0, ...textSize.base, fontFamily: fontFamily.regular },
  value: { flexShrink: 1, textAlign: 'right', ...textSize.base, fontFamily: fontFamily.semibold },
  body: { ...textSize.sm, fontFamily: fontFamily.regular },
});
