import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CasasegLogo } from '@/components/ui/casaseg-logo';
import { brand, colors, spacing, typography, withAlpha } from '@/constants/theme';
import { defineCopy, useCopy } from '@/providers/i18n-context';

const homeImage = require('../../assets/images/promotions/publish-home.jpg');
const SHADE = [withAlpha(brand.blue[800], 0), withAlpha(brand.blue[800], 0.88)] as const;

const panelCopy = defineCopy({
  es: { slogan: 'Conectando hogares en Guinea Ecuatorial' },
  fr: { slogan: 'Des logements qui vous rapprochent en Guinée équatoriale' },
  en: { slogan: 'Connecting homes in Equatorial Guinea' },
});

/** Mitad ilustrada de las pantallas de acceso en ventanas anchas. */
export function AuthSidePanel() {
  const copy = useCopy(panelCopy);
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.panel, { backgroundColor: brand.blue[800] }]}>
      <Image source={homeImage} contentFit="cover" contentPosition="right" style={StyleSheet.absoluteFill} />
      <LinearGradient colors={SHADE} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
      <View style={[styles.copy, { paddingBottom: insets.bottom + spacing.xxl, paddingLeft: insets.left + spacing.xxl }]}>
        <View style={styles.mark}><CasasegLogo width={44} /></View>
        <Text style={[styles.slogan, { color: colors.onBrand }]}>{copy.slogan}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { flex: 1, minWidth: 0, justifyContent: 'flex-end', overflow: 'hidden' },
  copy: { gap: spacing.lg, paddingRight: spacing.xxl },
  mark: { width: 68, height: 68, borderRadius: 22, backgroundColor: 'white', alignItems: 'center', justifyContent: 'center' },
  slogan: { ...typography.display, maxWidth: 420 },
});
