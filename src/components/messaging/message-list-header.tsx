import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Archive, ArrowLeft } from '@/components/ui/icons';
import { colors, fontFamily, radius, textSize, typography } from '@/constants/theme';
import { pressRipple, usesRipple } from '@/lib/press-feedback';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const inboxCopy = defineCopy({
  es: { recent: 'Recientes', archived: 'Archivados', back: 'Volver a recientes', inbox: 'Bandeja de entrada', notifications: 'Notificaciones' },
  fr: { recent: 'Récentes', archived: 'Archivées', back: 'Retour aux récentes', inbox: 'Boîte de réception', notifications: 'Notifications' },
  en: { recent: 'Recent', archived: 'Archived', back: 'Back to recent', inbox: 'Inbox', notifications: 'Notifications' },
});
export type InboxTab = 'messages' | 'notifications';
type MessageListHeaderProps = { tab?: InboxTab; onTabChange?: (tab: InboxTab) => void; notificationCount?: number; unreadCount?: number; archivedCount?: number; showingArchive?: boolean; onToggleArchive?: () => void; topInset?: number; description?: string; showSections?: boolean };
export function MessageListHeader({ tab = 'messages', onTabChange, notificationCount = 0, unreadCount = 0, archivedCount = 0, showingArchive = false, onToggleArchive, topInset = 0, description, showSections = true }: MessageListHeaderProps) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const copy = useCopy(inboxCopy);
  const Icon = showingArchive ? ArrowLeft : Archive;
  return <View style={[styles.header, { paddingTop: topInset + 24 }]}>
    <View style={styles.titleRow}><Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{onTabChange ? copy.inbox : t('messages')}</Text>{!onTabChange && unreadCount > 0 ? <Text style={[styles.count, { color: palette.brandText, backgroundColor: palette.brandSoft }]}>{unreadCount > 99 ? '99+' : unreadCount}</Text> : null}</View>
    {description ? <Text style={[styles.description, { color: palette.textSecondary }]}>{description}</Text> : null}
    {/* Pestañas «Mensajes | Notificaciones» de la bandeja de la referencia. */}
    {onTabChange ? <View accessibilityRole="tablist" style={[styles.tabs, { borderBottomColor: palette.border }]}>
      {([['messages', t('messages'), unreadCount], ['notifications', copy.notifications, notificationCount]] as const).map(([key, label, count]) => {
        const selected = tab === key;
        return <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => onTabChange(key)} style={[styles.tab, { borderBottomColor: selected ? palette.brandIcon : 'transparent' }]}>
          <Text style={[styles.tabLabel, { color: selected ? palette.text : palette.textSecondary }, selected && styles.tabLabelSelected]}>{label}</Text>
          {count > 0 ? <Text style={[styles.tabCount, { backgroundColor: colors.brand, color: colors.onBrand }]}>{count > 99 ? '99+' : count}</Text> : null}
        </Pressable>;
      })}
    </View> : null}
    {showSections && tab === 'messages' && (showingArchive || archivedCount > 0) ? <View style={styles.toolbar}>
      <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>{showingArchive ? copy.archived : copy.recent}</Text>
      {onToggleArchive && (showingArchive || archivedCount > 0) ? <Pressable accessibilityRole="button" accessibilityLabel={showingArchive ? copy.back : `${copy.archived}: ${archivedCount}`} android_ripple={pressRipple} onPress={onToggleArchive} style={({ pressed }) => [styles.archive, { backgroundColor: pressed && !usesRipple ? palette.subtle : palette.brandSoft }]}>
        <Icon color={palette.brandIcon} size={16} /><Text style={[styles.archiveLabel, { color: palette.brandText }]}>{showingArchive ? copy.back : copy.archived}</Text>{!showingArchive ? <Text style={[styles.archiveCount, { color: palette.brandText }]}>{archivedCount}</Text> : null}
      </Pressable> : null}
    </View> : null}
  </View>;
}
const styles = StyleSheet.create({
  header: { paddingHorizontal: 24, paddingBottom: 8, gap: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...typography.display },
  count: { minWidth: 22, minHeight: 22, borderRadius: 11, paddingHorizontal: 6, overflow: 'hidden', ...textSize.xs, lineHeight: 22, includeFontPadding: false, textAlign: 'center', fontFamily: fontFamily.semibold },
  description: { ...typography.bodySmall },
  tabs: { flexDirection: 'row', gap: 24, marginTop: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, borderBottomWidth: 2, marginBottom: -StyleSheet.hairlineWidth },
  tabLabel: { ...textSize.sm, fontFamily: fontFamily.regular },
  tabLabelSelected: { fontFamily: fontFamily.semibold },
  tabCount: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, overflow: 'hidden', ...textSize.xs, lineHeight: 20, textAlign: 'center', fontFamily: fontFamily.semibold },
  toolbar: { minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionLabel: { ...textSize.xs, fontFamily: fontFamily.semibold },
  archive: { minHeight: 44, maxWidth: '80%', borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 6, overflow: 'hidden' },
  archiveLabel: { flexShrink: 1, ...textSize.sm, fontFamily: fontFamily.semibold },
  archiveCount: { ...textSize.xs, fontFamily: fontFamily.semibold },
});
