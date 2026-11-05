import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroStatusBar, useHeroScroll } from '@/components/hero-status-bar';
import { ConversationRow, type OpenSwipeRow } from '@/components/messaging/conversation-row';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { Archive, ArrowLeft, ArrowRight, ChevronRight, Lock, MessagesSquare, Sparkles } from '@/components/ui/icons';
import { PremiumButton, PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { fontFamily, textSize, typography, type AppPalette } from '@/constants/theme';
import { partitionConversations } from '@/features/messaging/archived-chats';
import { fetchConversations, type Conversation } from '@/features/messaging/messaging.api';
import { useArchivedChats } from '@/features/messaging/use-archived-chats';
import { useDeleteChat } from '@/features/messaging/use-delete-chat';
import { conversationKeys } from '@/features/messaging/use-messaging-realtime';
import { pressRipple, rippleClip, usesRipple } from '@/lib/press-feedback';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const inboxCopy = defineCopy({
  es: { recent: 'Recientes', archived: 'Archivados', backToRecent: 'Volver a recientes' },
  fr: { recent: 'Récentes', archived: 'Archivées', backToRecent: 'Retour aux récentes' },
  en: { recent: 'Recent', archived: 'Archived', backToRecent: 'Back to recent' },
});

function InboxEmpty({ title, description, actionLabel, onAction, palette }: { title: string; description: string; actionLabel: string; onAction: () => void; palette: AppPalette }) {
  return (
    <View style={[styles.empty, { borderColor: palette.border }]}>
      <View style={[styles.emptyIcon, { backgroundColor: palette.brandSoft }]}><MessagesSquare color={palette.brandIcon} size={28} /></View>
      <Text style={[styles.emptyTitle, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.emptyBody, { color: palette.textSecondary }]}>{description}</Text>
      <PremiumButton label={actionLabel} onPress={onAction} trailingIcon={ArrowRight} style={styles.emptyButton} />
    </View>
  );
}

function ArchiveLink({ label, count, isBack, onPress, palette }: { label: string; count?: number; isBack: boolean; onPress: () => void; palette: AppPalette }) {
  const LeadingIcon = isBack ? ArrowLeft : Archive;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count === undefined ? label : `${label}: ${count}`}
      android_ripple={pressRipple}
      onPress={onPress}
      style={({ pressed }) => [styles.archiveLink, rippleClip, pressed && !usesRipple && { backgroundColor: palette.subtle }]}
    >
      <View style={[styles.archiveLinkContent, { borderColor: palette.border }]}>
        <View style={[styles.archiveLinkIcon, { backgroundColor: palette.subtle }]}><LeadingIcon color={palette.textSecondary} size={22} /></View>
        <Text numberOfLines={1} style={[styles.archiveLinkLabel, { color: palette.text }]}>{label}</Text>
        {count === undefined ? null : <Text style={[styles.archiveLinkCount, { color: palette.textSecondary }]}>{count}</Text>}
        {isBack ? null : <ChevronRight color={palette.muted} size={18} />}
      </View>
    </Pressable>
  );
}

export default function MessagesScreen() {
  const { user } = useAuth();
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { pastHero, onHeroLayout, onScroll } = useHeroScroll();
  const { t } = useI18n();
  const copy = useCopy(inboxCopy);
  const conversations = useQuery({ queryKey: conversationKeys.list(user?.id ?? 'guest'), queryFn: fetchConversations, enabled: Boolean(user) });
  const { requestDelete, isError: deleteFailed } = useDeleteChat();
  const { archivedChats, archiveConversation, unarchiveConversation } = useArchivedChats(user?.id ?? 'guest');
  const [archiveRequested, setArchiveRequested] = useState(false);
  const { inbox, archived } = useMemo(() => partitionConversations(conversations.data ?? [], archivedChats), [conversations.data, archivedChats]);
  // Al desarchivar la última conversación se vuelve a Recientes y se olvida la
  // petición: si no, el siguiente archivado saltaría a la vista de archivados.
  if (archiveRequested && archived.length === 0) setArchiveRequested(false);
  const showingArchive = archiveRequested && archived.length > 0;
  const unreadTotal = useMemo(() => inbox.reduce((total, item) => total + item.unreadCount, 0), [inbox]);
  const openSwipeRow = useRef<OpenSwipeRow | null>(null);
  // Solo una fila abierta a la vez, para no acumular acciones descubiertas.
  const handleSwipeOpen = useCallback((row: OpenSwipeRow) => {
    if (openSwipeRow.current?.id !== row.id) openSwipeRow.current?.close();
    openSwipeRow.current = row;
  }, []);
  const handleDelete = useCallback((conversation: Conversation) => void requestDelete(conversation.id, conversation.title), [requestDelete]);
  const renderConversation = useCallback<ListRenderItem<Conversation>>(
    ({ item }) => (
      <ConversationRow
        conversation={item}
        palette={palette}
        isArchived={showingArchive}
        onDelete={handleDelete}
        onToggleArchive={showingArchive ? unarchiveConversation : archiveConversation}
        onSwipeOpen={handleSwipeOpen}
      />
    ),
    [palette, showingArchive, handleDelete, unarchiveConversation, archiveConversation, handleSwipeOpen],
  );

  const listHeader = (
    <View style={[styles.header, { paddingTop: insets.top + 20 }]} onLayout={onHeroLayout}>
      <View style={styles.eyebrow}><Lock color={palette.brandIcon} size={13} /><Text style={[styles.eyebrowText, { color: palette.brandText }]}>{t('messagesEyebrow')}</Text></View>
      <View style={styles.titleLine}>
        <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{t('messages')}</Text>
        {unreadTotal > 0 ? <View style={[styles.count, { backgroundColor: palette.brandSoft }]}><Text style={[styles.countText, { color: palette.brandText }]}>{unreadTotal}</Text></View> : null}
      </View>
      <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{t('messagesSubtitle')}</Text>
      <View style={styles.sectionLine}><Text style={[styles.sectionLabel, { color: palette.muted }]}>{showingArchive ? copy.archived : copy.recent}</Text><View style={[styles.sectionRule, { backgroundColor: palette.border }]} /></View>
    </View>
  );
  const archiveLink = showingArchive
    ? <ArchiveLink label={copy.backToRecent} isBack onPress={() => setArchiveRequested(false)} palette={palette} />
    : archived.length > 0
      ? <ArchiveLink label={copy.archived} count={archived.length} isBack={false} onPress={() => setArchiveRequested(true)} palette={palette} />
      : null;

  if (!user) {
    return (
      <SafeAreaView edges={['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
        <HeroStatusBar pastHero={false} />
        <ScrollView contentContainerStyle={[styles.guestScroll, Platform.OS === 'android' && styles.androidScrollEnd]} showsVerticalScrollIndicator={false}>
          <View style={[styles.header, { paddingTop: insets.top + 20 }]}>
            <View style={styles.eyebrow}><Lock color={palette.brandIcon} size={13} /><Text style={[styles.eyebrowText, { color: palette.brandText }]}>{t('messagesEyebrow')}</Text></View>
            <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{t('messages')}</Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>{t('messagesSubtitle')}</Text>
          </View>
          <View style={styles.guestContent}>
            <InboxEmpty title={t('messagesGuestTitle')} description={t('messagesGuestBody')} actionLabel={t('signIn')} onAction={() => router.push('/(auth)/login')} palette={palette} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
      <HeroStatusBar pastHero={pastHero} />
      <FlatList
        data={conversations.isLoading || conversations.isError ? [] : showingArchive ? archived : inbox}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, Platform.OS === 'android' && styles.androidScrollEnd]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        renderItem={renderConversation}
        ListHeaderComponent={<>{listHeader}{deleteFailed ? <Text accessibilityRole="alert" style={[styles.deleteError, { color: palette.errorText }]}>{t('deleteChatError')}</Text> : null}{archiveLink}</>}
        ListEmptyComponent={(
          <View style={styles.listEmpty}>
            {conversations.isLoading
              ? <PremiumEmptyState icon={Sparkles} title={t('messagesLoadingTitle')} description={t('messagesLoadingBody')} loading />
              : conversations.isError
                ? <PremiumErrorState title={t('messagesErrorTitle')} description={t('connectionError')} onRetry={() => void conversations.refetch()} />
                : <InboxEmpty title={t('noConversations')} description={t('conversationHint')} actionLabel={t('exploreProperties')} onAction={() => router.push('/(tabs)/explore')} palette={palette} />}
          </View>
        )}
        showsVerticalScrollIndicator={false}
      />
      {pastHero && <StatusBarScrim />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center', paddingBottom: 130 },
  guestScroll: { flexGrow: 1, paddingBottom: 100 },
  // NativeTabs ya reserva el área segura de la barra inferior en Android.
  androidScrollEnd: { paddingBottom: 24 },
  guestContent: { flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12 },
  header: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 4, gap: 8 },
  listEmpty: { paddingHorizontal: 20 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  eyebrowText: { ...textSize.xs, fontFamily: fontFamily.semibold },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { ...typography.display },
  count: { minWidth: 25, height: 25, borderRadius: 13, paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  countText: { ...textSize.xs, fontFamily: fontFamily.semibold },
  subtitle: { maxWidth: 520, ...typography.body },
  sectionLine: { marginTop: 16, marginBottom: 2, flexDirection: 'row', alignItems: 'center', gap: 12 },
  sectionLabel: { ...textSize.xs, fontFamily: fontFamily.semibold },
  sectionRule: { flex: 1, height: StyleSheet.hairlineWidth },
  archiveLink: { paddingHorizontal: 20 },
  archiveLinkContent: { minHeight: 68, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  archiveLinkIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  archiveLinkLabel: { flex: 1, ...textSize.md, fontFamily: fontFamily.semibold },
  archiveLinkCount: { ...textSize.sm, fontFamily: fontFamily.semibold, fontVariant: ['tabular-nums'] },
  deleteError: { ...textSize.sm, fontFamily: fontFamily.medium, paddingHorizontal: 20, paddingBottom: 12 },
  empty: { marginTop: 20, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 28, alignItems: 'flex-start' },
  emptyIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  emptyTitle: { maxWidth: 420, ...textSize.xl, fontFamily: fontFamily.bold, letterSpacing: -0.3 },
  emptyBody: { maxWidth: 420, marginTop: 8, ...typography.body },
  emptyButton: { marginTop: 18, width: '100%', maxWidth: 320 },
});
