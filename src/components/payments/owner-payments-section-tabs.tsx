import { Pressable, StyleSheet, Text, View } from 'react-native';

import { controlHeight, fontFamily, radius, textSize } from '@/constants/theme';
import { OWNER_PAYMENTS_SECTIONS, type OwnerPaymentsSection } from '@/features/payments/owner-payments-sections';
import { pressRipple } from '@/lib/press-feedback';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

// Mismos textos que ownerPaymentsSections.* de la web.
const sectionsCopy = defineCopy({
  es: { 'payout-methods': 'Métodos de cobro', 'rental-payments': 'Pagos de alquiler y transferencias', 'account-movements': 'Movimientos de la cuenta del propietario' },
  fr: { 'payout-methods': 'Moyens de réception', 'rental-payments': 'Paiements de loyer et virements', 'account-movements': 'Mouvements du compte propriétaire' },
  en: { 'payout-methods': 'Receiving methods', 'rental-payments': 'Rent payments and transfers', 'account-movements': 'Owner account activity' },
});

type OwnerPaymentsSectionTabsProps = {
  active: OwnerPaymentsSection;
  onChange: (section: OwnerPaymentsSection) => void;
};

/** Botones que separan los pagos del propietario en tres secciones en lugar de una lista larga. */
export function OwnerPaymentsSectionTabs({ active, onChange }: OwnerPaymentsSectionTabsProps) {
  const { palette } = useAppTheme();
  const copy = useCopy(sectionsCopy);
  return (
    <View accessibilityRole="tablist" style={styles.segments}>
      {OWNER_PAYMENTS_SECTIONS.map((section) => {
        const selected = section === active;
        return (
          <Pressable
            key={section}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            android_ripple={pressRipple}
            onPress={() => onChange(section)}
            style={({ pressed }) => [styles.segment, { borderColor: selected ? palette.brand : palette.border, backgroundColor: selected ? palette.brand : palette.surface }, pressed && styles.pressed]}
          >
            <Text style={[styles.segmentText, { color: selected ? 'white' : palette.text }]}>{copy[section]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segment: { maxWidth: '100%', minHeight: controlHeight.sm, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 16, paddingVertical: 8, justifyContent: 'center' },
  segmentText: { ...textSize.sm, fontFamily: fontFamily.semibold, flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.76 },
});
