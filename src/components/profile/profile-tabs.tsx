import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChartLine, ChevronRight, UserRound } from '@/components/ui/icons';
import type { IconComponent } from '@/components/ui/premium';
import { fontFamily, textSize } from '@/constants/theme';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

export type ProfileTab = 'profile' | 'activity' | 'contracts' | 'payments' | 'settings';

// Labels are shared by the section list and modal heading.
const tabCopy = defineCopy({
  es: { profile: 'Información personal', activity: 'Actividad reciente', contracts: 'Contratos', payments: 'Pagos', settings: 'Configuración', label: 'Secciones del perfil' },
  fr: { profile: 'Informations personnelles', activity: 'Activité récente', contracts: 'Contrats', payments: 'Paiements', settings: 'Paramètres', label: 'Sections du profil' },
  en: { profile: 'Personal information', activity: 'Recent activity', contracts: 'Contracts', payments: 'Payments', settings: 'Settings', label: 'Profile sections' },
});

const tabs: readonly { key: ProfileTab; icon: IconComponent }[] = [
  { key: 'profile', icon: UserRound },
  { key: 'activity', icon: ChartLine },
];

export function useProfileSectionLabel(tab: ProfileTab) {
  return useCopy(tabCopy)[tab];
}

/** Native section destinations open above the profile, rather than below it. */
export function ProfileTabs({ onChange }: { onChange: (tab: ProfileTab) => void }) {
  const { palette } = useAppTheme();
  const labels = useCopy(tabCopy);
  return (
    <View accessibilityLabel={labels.label} style={styles.list}>
      {tabs.filter(({ key }) => key !== 'profile').map(({ key, icon: Icon }) => (
        <Pressable key={key} accessibilityRole="button" accessibilityLabel={labels[key]} onPress={() => onChange(key)}
          style={({ pressed }) => [styles.row, { borderBottomColor: palette.border }, pressed && { opacity: 0.6 }]}>
          <Icon color={palette.text} size={24} strokeWidth={1.6} />
          <Text style={[styles.label, { color: palette.text }]}>{labels[key]}</Text>
          <ChevronRight color={palette.text} size={20} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  // Lista de ajustes de la referencia: filas a sangre con separador fino y flecha.
  list: {},
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { flex: 1, ...textSize.md, fontFamily: fontFamily.regular },
});
