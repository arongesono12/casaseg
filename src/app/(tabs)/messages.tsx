import { MessageListHeader } from '@/components/messaging/message-list-header';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, ScrollView, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroStatusBar, useHeroScroll } from '@/components/hero-status-bar';
import { ConversationRow, type OpenSwipeRow } from '@/components/messaging/conversation-row';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { ArrowRight, MessagesSquare, Sparkles } from '@/components/ui/icons';
import { PremiumButton, PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { fontFamily, radius, textSize, typography, type AppPalette } from '@/constants/theme';
import { partitionConversations } from '@/features/messaging/archived-chats';
import { fetchConversations, type Conversation } from '@/features/messaging/messaging.api';
import { useArchivedChats } from '@/features/messaging/use-archived-chats';
import { useDeleteChat } from '@/features/messaging/use-delete-chat';
import { conversationKeys } from '@/features/messaging/use-messaging-realtime';
import { useAuth } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

function InboxEmpty({ title, description, actionLabel, onAction, palette }: { title: string; description: string; actionLabel: string; onAction: () => void; palette: AppPalette }) {
  return (
    <View style={[styles.empty, { borderColor: palette.border, backgroundColor: palette.surface }]}>
      <View style={styles.emptyHeading}><MessagesSquare color={palette.brandIcon} size={20} /><Text style={[styles.emptyTitle, { color: palette.text }]}>{title}</Text></View>
      <Text style={[styles.emptyBody, { color: palette.textSecondary }]}>{description}</Text>
      <PremiumButton label={actionLabel} onPress={onAction} trailingIcon={ArrowRight} style={styles.emptyButton} />
    </View>
  );
}

export default function MessagesScreen() {
  const { user } = useAuth();
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { pastHero, onHeroLayout, onScroll } = useHeroScroll();
  const { t } = useI18n();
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

  const listHeader = <View onLayout={onHeroLayout}><MessageListHeader unreadCount={unreadTotal} archivedCount={archived.length} showingArchive={showingArchive} topInset={Platform.OS === 'ios' ? 0 : insets.top} onToggleArchive={() => { openSwipeRow.current?.close(); setArchiveRequested(!showingArchive); }} /></View>;

  if (!user) {
    return (
      <SafeAreaView edges={Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
        <HeroStatusBar pastHero={false} />
        <ScrollView contentContainerStyle={[styles.guestScroll, Platform.OS === 'android' && styles.androidScrollEnd]} showsVerticalScrollIndicator={false}>
          <MessageListHeader description={t('messagesSubtitle')} showSections={false} topInset={Platform.OS === 'ios' ? 0 : insets.top} />
          <View style={styles.guestContent}>
            <InboxEmpty title={t('messagesGuestTitle')} description={t('messagesGuestBody')} actionLabel={t('signIn')} onAction={() => router.push('/(auth)/login')} palette={palette} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
      <HeroStatusBar pastHero={pastHero} />
      <FlatList
        data={conversations.isLoading || conversations.isError ? [] : showingArchive ? archived : inbox}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[styles.list, Platform.OS === 'android' && styles.androidScrollEnd]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onScrollBeginDrag={() => openSwipeRow.current?.close()}
        renderItem={renderConversation}
        ListHeaderComponent={<>{listHeader}{deleteFailed ? <Text accessibilityRole="alert" style={[styles.deleteError, { color: palette.errorText }]}>{t('deleteChatError')}</Text> : null}</>}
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
      {Platform.OS !== 'ios' && pastHero && <StatusBarScrim />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center', paddingBottom: 130 },
  guestScroll: { flexGrow: 1, paddingBottom: 100 },
  // NativeTabs ya reserva el área segura de la barra inferior en Android.
  androidScrollEnd: { paddingBottom: 24 },
  guestContent: { flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 12 },
  listEmpty: { paddingHorizontal: 16 },
  deleteError: { ...textSize.sm, fontFamily: fontFamily.medium, paddingHorizontal: 16, paddingBottom: 12 },
  empty: { marginTop: 12, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: 14, gap: 8, alignItems: 'flex-start' },
  emptyHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  emptyTitle: { flex: 1, minWidth: 0, ...textSize.lg, fontFamily: fontFamily.bold, letterSpacing: -0.3 },
  emptyBody: { maxWidth: 420, ...typography.bodySmall },
  emptyButton: { marginTop: 4, alignSelf: 'flex-start', maxWidth: '100%' },
});
