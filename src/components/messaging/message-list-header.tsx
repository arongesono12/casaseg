import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Archive, ArrowLeft } from '@/components/ui/icons';
import { fontFamily, radius, textSize, typography } from '@/constants/theme';
import { pressRipple, usesRipple } from '@/lib/press-feedback';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const inboxCopy = defineCopy({
  es: { recent: 'Recientes', archived: 'Archivados', back: 'Volver a recientes' },
  fr: { recent: 'Récentes', archived: 'Archivées', back: 'Retour aux récentes' },
  en: { recent: 'Recent', archived: 'Archived', back: 'Back to recent' },
});
type MessageListHeaderProps = { unreadCount?: number; archivedCount?: number; showingArchive?: boolean; onToggleArchive?: () => void; topInset?: number; description?: string; showSections?: boolean };
export function MessageListHeader({ unreadCount = 0, archivedCount = 0, showingArchive = false, onToggleArchive, topInset = 0, description, showSections = true }: MessageListHeaderProps) {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const copy = useCopy(inboxCopy);
  const Icon = showingArchive ? ArrowLeft : Archive;
  return <View style={[styles.header, { paddingTop: topInset + 12 }]}>
    <View style={styles.titleRow}><Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{t('messages')}</Text>{unreadCount > 0 ? <Text style={[styles.count, { color: palette.brandText, backgroundColor: palette.brandSoft }]}>{unreadCount > 99 ? '99+' : unreadCount}</Text> : null}</View>
    {description ? <Text style={[styles.description, { color: palette.textSecondary }]}>{description}</Text> : null}
    {showSections && (showingArchive || archivedCount > 0) ? <View style={styles.toolbar}>
      <Text style={[styles.sectionLabel, { color: palette.textSecondary }]}>{showingArchive ? copy.archived : copy.recent}</Text>
      {onToggleArchive && (showingArchive || archivedCount > 0) ? <Pressable accessibilityRole="button" accessibilityLabel={showingArchive ? copy.back : `${copy.archived}: ${archivedCount}`} android_ripple={pressRipple} onPress={onToggleArchive} style={({ pressed }) => [styles.archive, { backgroundColor: pressed && !usesRipple ? palette.subtle : palette.brandSoft }]}>
        <Icon color={palette.brandIcon} size={16} /><Text style={[styles.archiveLabel, { color: palette.brandText }]}>{showingArchive ? copy.back : copy.archived}</Text>{!showingArchive ? <Text style={[styles.archiveCount, { color: palette.brandText }]}>{archivedCount}</Text> : null}
      </Pressable> : null}
    </View> : null}
  </View>;
}
const styles = StyleSheet.create({
  header: { paddingHorizontal: 16, paddingBottom: 4, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { ...typography.display },
  count: { minWidth: 22, minHeight: 22, borderRadius: 11, paddingHorizontal: 6, ...textSize.xs, lineHeight: 22, includeFontPadding: false, textAlign: 'center', fontFamily: fontFamily.semibold },
  description: { ...typography.bodySmall },
  toolbar: { minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionLabel: { ...textSize.xs, fontFamily: fontFamily.semibold },
  archive: { minHeight: 44, maxWidth: '80%', borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 6, overflow: 'hidden' },
  archiveLabel: { flexShrink: 1, ...textSize.sm, fontFamily: fontFamily.semibold },
  archiveCount: { ...textSize.xs, fontFamily: fontFamily.semibold },
});
