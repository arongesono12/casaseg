import { MapPinned } from '@/components/ui/icons';
import { StyleSheet, Text, View } from 'react-native';

import { useAppTheme } from '@/providers/theme-context';
import { useI18n } from '@/providers/i18n-context';
import type { Property } from '@/types';

import { fontFamily, textSize } from '@/constants/theme';
export function PropertyMap({ properties: _properties }: { properties: Property[] }) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  return <View style={[styles.empty, { backgroundColor: palette.subtle }]}><MapPinned color={palette.brandIcon} size={38} /><Text style={[styles.title, { color: palette.text }]}>{t('mapNativeOnly')}</Text><Text style={[styles.copy, { color: palette.textSecondary }]}>{t('mapWebHint')}</Text></View>;
}
const styles = StyleSheet.create({ empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 14, gap: 10 }, title: { ...textSize.xl, fontFamily: fontFamily.bold }, copy: { fontFamily: fontFamily.regular, ...textSize.sm, textAlign: 'center' } });
