import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, Calendar, Trash2 } from '@/components/ui/icons';
import { UserAvatar } from '@/components/user-avatar';
import { fontFamily, radius, textSize } from '@/constants/theme';
import { iconRipple, pressRipple } from '@/lib/press-feedback';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

type ChatHeaderProps = {
  name: string;
  avatar?: string;
  subtitle: string;
  /** Sin él no hay flecha: el chat se ve junto a la lista. */
  onBack?: () => void;
  onOpenProfile?: () => void;
  onOpenProperty?: () => void;
  onEncounter?: () => void;
  encounterLabel?: string;
  onDelete?: () => void;
};

export function ChatHeader({ name, avatar, subtitle, onBack, onOpenProfile, onOpenProperty, onEncounter, encounterLabel, onDelete }: ChatHeaderProps) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  return <View style={[styles.header, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    {onBack ? <Pressable accessibilityRole="button" accessibilityLabel={t('back')} onPress={onBack} android_ripple={iconRipple(44)} style={styles.control}><ArrowLeft color={palette.text} size={20} /></Pressable> : null}
    <View style={[styles.contact, !onBack && styles.contactFirst]}>
      <UserAvatar name={name} uri={avatar} size={32} onPress={onOpenProfile} />
      <Pressable accessibilityRole={onOpenProperty ? 'link' : undefined} accessibilityHint={onOpenProperty ? t('viewPropertyLink') : undefined} disabled={!onOpenProperty} onPress={onOpenProperty} android_ripple={onOpenProperty ? pressRipple : undefined} style={styles.copy}>
        <Text numberOfLines={1} style={[styles.name, { color: palette.text }]}>{name}</Text>
        <Text numberOfLines={1} style={[styles.subtitle, { color: palette.textSecondary }]}>{subtitle}</Text>
      </Pressable>
    </View>
    {onEncounter ? <Pressable accessibilityRole="button" accessibilityLabel={encounterLabel} onPress={onEncounter} android_ripple={iconRipple(44)} style={styles.control}><Calendar color={palette.brandIcon} size={20} /></Pressable> : null}
    {onDelete ? <Pressable accessibilityRole="button" accessibilityLabel={t('deleteChat')} onPress={onDelete} android_ripple={iconRipple(44)} style={styles.control}><Trash2 color={palette.textSecondary} size={18} /></Pressable> : null}
  </View>;
}
const styles = StyleSheet.create({
  header: { minHeight: 52, paddingHorizontal: 4, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 2 },
  control: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, overflow: 'hidden' },
  contact: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  contactFirst: { paddingLeft: 12 },
  copy: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center', gap: 1 },
  name: { ...textSize.md, fontFamily: fontFamily.semibold },
  subtitle: { ...textSize.xs, fontFamily: fontFamily.regular },
});
