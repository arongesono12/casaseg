import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { radius } from '@/constants/theme';

/** `ecobank` es la cuenta bancaria de cobro; `ecobank_pay` es la pasarela de pago, con su propio logo. */
export type PaymentProviderWithLogo = 'fondoseg' | 'ecobank' | 'ecobank_pay' | 'muni_dinero';

// Logos oficiales, los mismos que usa la web (public/logo).
const LOGOS = {
  fondoseg: require('../../../assets/images/payments/fondoseg.png'),
  ecobank: require('../../../assets/images/payments/ecobank.png'),
  ecobank_pay: require('../../../assets/images/payments/ecobank-pay.png'),
  muni_dinero: require('../../../assets/images/payments/muni-dinero.jpg'),
} as const;

/**
 * Logo del proveedor sobre una placa blanca para que se lea igual en modo claro
 * y oscuro. Decorativo: el nombre del proveedor ya aparece en el título.
 */
export function PaymentProviderLogo({ provider, size = 40 }: { provider: PaymentProviderWithLogo; size?: number }) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.plate, { width: size, height: size, padding: Math.round(size * 0.1) }]}
    >
      <Image source={LOGOS[provider]} contentFit="contain" style={styles.image} />
    </View>
  );
}

const styles = StyleSheet.create({
  plate: { backgroundColor: 'white', borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(0,0,0,0.12)', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
