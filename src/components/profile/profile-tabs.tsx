import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChartLine, UserRound } from '@/components/ui/icons';
import type { IconComponent } from '@/components/ui/premium';
import { fontFamily, radius, textSize } from '@/constants/theme';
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
    <View accessibilityLabel={labels.label} style={[styles.list, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      {tabs.filter(({ key }) => key !== 'profile').map(({ key, icon: Icon }, index) => (
        <Pressable key={key} accessibilityRole="button" accessibilityLabel={labels[key]} onPress={() => onChange(key)}
          style={({ pressed }) => [styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border }, pressed && { backgroundColor: palette.subtle }]}>
          <Icon color={palette.brandIcon} size={17} />
          <Text style={[styles.label, { color: palette.text }]}>{labels[key]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, overflow: 'hidden' },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  label: { flex: 1, ...textSize.md, fontFamily: fontFamily.semibold },
});
