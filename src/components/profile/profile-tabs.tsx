import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ChartLine, CreditCard, FileText, Settings, UserRound } from '@/components/ui/icons';
import type { IconComponent } from '@/components/ui/premium';
import { actionGradient, colors, fontFamily, radius, textSize, touchTarget } from '@/constants/theme';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

export type ProfileTab = 'profile' | 'activity' | 'contracts' | 'payments' | 'settings';

// Mismo orden y mismos nombres que las pestañas del perfil en la web.
const tabCopy = defineCopy({
  es: { profile: 'Información personal', activity: 'Actividad reciente', contracts: 'Contratos', payments: 'Pagos', settings: 'Configuración', label: 'Secciones del perfil' },
  fr: { profile: 'Informations personnelles', activity: 'Activité récente', contracts: 'Contrats', payments: 'Paiements', settings: 'Paramètres', label: 'Sections du profil' },
  en: { profile: 'Personal information', activity: 'Recent activity', contracts: 'Contracts', payments: 'Payments', settings: 'Settings', label: 'Profile sections' },
});

const compactTabCopy = defineCopy({
  es: { profile: 'Datos', activity: 'Actividad', contracts: 'Contratos', payments: 'Pagos', settings: 'Ajustes' },
  fr: { profile: 'Infos', activity: 'Activité', contracts: 'Contrats', payments: 'Paiements', settings: 'Réglages' },
  en: { profile: 'Details', activity: 'Activity', contracts: 'Contracts', payments: 'Payments', settings: 'Settings' },
});

const tabs: readonly { key: ProfileTab; icon: IconComponent }[] = [
  { key: 'profile', icon: UserRound },
  { key: 'activity', icon: ChartLine },
  { key: 'contracts', icon: FileText },
  { key: 'payments', icon: CreditCard },
  { key: 'settings', icon: Settings },
];

export function ProfileTabs({ active, onChange }: { active: ProfileTab; onChange: (tab: ProfileTab) => void }) {
  const { palette } = useAppTheme();
  const labels = useCopy(tabCopy);
  const shortLabels = useCopy(compactTabCopy);
  const { width, fontScale } = useWindowDimensions();
  // Tres columnas permiten ver las cinco secciones en dos filas; a mayor escala
  // de texto se vuelve a dos columnas para preservar las etiquetas completas.
  const compact = width < 680 || fontScale > 1.25;
  const twoColumns = width < 360 || fontScale > 1.25;

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={labels.label}
      style={[styles.row, compact ? styles.rowCompact : styles.rowWide]}
    >
      {tabs.map(({ key, icon: Icon }) => {
        const selected = key === active;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={labels[key]}
            accessibilityState={{ selected }}
            onPress={() => onChange(key)}
            style={({ pressed }) => [
              styles.tab,
              compact ? styles.tabCompact : styles.tabWide,
              compact && twoColumns && styles.tabCompactTwoColumns,
              selected ? styles.tabSelected : { borderColor: palette.border, backgroundColor: palette.surface },
              pressed && !selected && { backgroundColor: palette.subtle },
            ]}
          >
            {selected ? <LinearGradient colors={actionGradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
            <Icon color={selected ? 'white' : palette.textSecondary} size={17} />
            <Text style={[styles.tabText, compact && styles.tabTextCompact, { color: selected ? 'white' : palette.textSecondary }]}>{compact ? shortLabels[key] : labels[key]}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8 },
  rowCompact: { flexDirection: 'row', flexWrap: 'wrap' },
  rowWide: { flexDirection: 'row' },
  tab: { minWidth: 0, minHeight: touchTarget, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, overflow: 'hidden' },
  tabCompact: { flexBasis: '31%', flexGrow: 1, minHeight: 52, flexDirection: 'column', gap: 4, paddingHorizontal: 6, paddingVertical: 6 },
  tabCompactTwoColumns: { flexBasis: '48%' },
  tabWide: { flex: 1, minWidth: 0 },
  tabSelected: { backgroundColor: colors.brand, borderColor: colors.brand, boxShadow: `0 8px 18px ${colors.brand}38` },
  tabText: { flexShrink: 1, ...textSize.sm, fontFamily: fontFamily.semibold, textAlign: 'center' },
  tabTextCompact: { textAlign: 'center' },
});
