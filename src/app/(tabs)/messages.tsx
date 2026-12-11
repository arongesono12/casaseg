import { MessageListHeader, type InboxTab } from '@/components/messaging/message-list-header';
import { NotificationFeed, useUnreadNotificationCount } from '@/components/notifications/notification-feed';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, ScrollView, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroStatusBar, useHeroScroll } from '@/components/hero-status-bar';
import { ConversationRow, type OpenSwipeRow } from '@/components/messaging/conversation-row';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { MessagesSquare, Sparkles } from '@/components/ui/icons';
import { PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { fontFamily, textSize } from '@/constants/theme';
import { partitionConversations } from '@/features/messaging/archived-chats';
import { fetchConversations, type Conversation } from '@/features/messaging/messaging.api';
import { useArchivedChats } from '@/features/messaging/use-archived-chats';
import { useDeleteChat } from '@/features/messaging/use-delete-chat';
import { conversationKeys } from '@/features/messaging/use-messaging-realtime';
import { useAuth } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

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
  const [tab, setTab] = useState<InboxTab>('messages');
  const notificationCount = useUnreadNotificationCount();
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

  const listHeader = <View onLayout={onHeroLayout}><MessageListHeader tab={tab} onTabChange={setTab} notificationCount={notificationCount} unreadCount={unreadTotal} archivedCount={archived.length} showingArchive={showingArchive} topInset={Platform.OS === 'ios' ? 0 : insets.top} onToggleArchive={() => { openSwipeRow.current?.close(); setArchiveRequested(!showingArchive); }} /></View>;

  if (!user) {
    return (
      <SafeAreaView edges={Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
        <HeroStatusBar pastHero={false} />
        <ScrollView contentContainerStyle={[styles.guestScroll, Platform.OS === 'android' && styles.androidScrollEnd]} showsVerticalScrollIndicator={false}>
          <MessageListHeader description={t('messagesSubtitle')} showSections={false} topInset={Platform.OS === 'ios' ? 0 : insets.top} />
          <View style={styles.guestContent}>
            <PremiumEmptyState icon={MessagesSquare} title={t('messagesGuestTitle')} description={t('messagesGuestBody')} actionLabel={t('signIn')} onAction={() => router.push('/(auth)/login')} />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
      <HeroStatusBar pastHero={pastHero} />
      {tab === 'notifications' ? (
        <NotificationFeed header={listHeader} onScroll={onScroll} contentStyle={[styles.list, Platform.OS === 'android' && styles.androidScrollEnd]} />
      ) : <FlatList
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
                : <PremiumEmptyState icon={MessagesSquare} title={t('noConversations')} description={t('conversationHint')} actionLabel={t('exploreProperties')} onAction={() => router.push('/(tabs)/explore')} />}
          </View>
        )}
        showsVerticalScrollIndicator={false}
      />}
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
  guestContent: { flexGrow: 1, width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 24, paddingTop: 12 },
  listEmpty: { paddingHorizontal: 24 },
  deleteError: { ...textSize.sm, fontFamily: fontFamily.medium, paddingHorizontal: 16, paddingBottom: 12 },
});
