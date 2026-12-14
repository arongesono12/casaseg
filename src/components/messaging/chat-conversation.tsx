import { DaySeparator, MeetingEvent, MessageBubble, useChatColors } from '@/components/messaging/chat-timeline-items';
import { ChatHeader } from '@/components/messaging/chat-header';
import { MessageComposer } from '@/components/messaging/message-composer';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, FlatList, Pressable, StyleSheet, Text, View, type ListRenderItem, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AdaptiveKeyboardView } from '@/components/adaptive-keyboard-view';
import { AppErrorScreen } from '@/components/app-error-screen';
import { ChevronDown } from '@/components/ui/icons';
import { controlHeight, fontFamily, radius, textSize } from '@/constants/theme';
import { useCurrentProfile } from '@/features/auth/use-current-profile';
import { useProfileId } from '@/features/auth/use-profile-id';
import { buildChatTimeline, type TimelineItem } from '@/features/messaging/chat-timeline';
import { fetchConversations, fetchMessages, markConversationRead, propertyIdFromChatRoute, resolveChatId, sendMessage, type ChatMessage } from '@/features/messaging/messaging.api';
import { useDeleteChat } from '@/features/messaging/use-delete-chat';
import { useChatTyping } from '@/features/messaging/use-chat-typing';
import { conversationKeys, useActiveConversationRealtime } from '@/features/messaging/use-messaging-realtime';
import { haptics } from '@/lib/haptics';
import { iconRipple } from '@/lib/press-feedback';
import { useAuth } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { SkeletonBlock, SkeletonGroup } from '@/components/ui/skeleton';

const encounterButtonCopy = { es: 'Solicitar visita', fr: 'Demander une visite', en: 'Request a visit' } as const;
const manageVisitCopy = { es: 'Gestionar visita', fr: 'Gérer la visite', en: 'Manage visit' } as const;
const startConversationCopy = {
  es: 'Escribe al propietario para iniciar la conversación. Después podrás solicitar una visita.',
  fr: 'Écrivez au propriétaire pour commencer la conversation. Vous pourrez ensuite demander une visite.',
  en: 'Message the owner to start the conversation. You can request a visit afterwards.',
} as const;
const typingCopy = { es: 'Escribiendo…', fr: 'Écrit…', en: 'Typing…' } as const;

type ChatConversationProps = {
  /** Id del chat, o `property-<id>` cuando todavía no hay conversación. */
  route: string;
  title?: string;
  intent?: string;
  /** Junto a la lista (pantalla ancha) en lugar de ocupar toda la pantalla. */
  embedded?: boolean;
  onClose: () => void;
};

export function ChatConversation({ route, title: titleParam, intent, embedded = false, onClose }: ChatConversationProps) {
  // La pestaña sigue montada al cambiar a otra: sin foco, el chat lateral no
  // debe marcar como leídos mensajes que nadie está viendo.
  const isFocused = useIsFocused();
  const isActive = !embedded || isFocused;
  const { user } = useAuth();
  const profile = useCurrentProfile();
  const { palette } = useAppTheme();
  const chat = useChatColors();
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const listRef = useRef<FlatList<TimelineItem>>(null);
  const [content, setContent] = useState('');
  const [showScrollDown, setShowScrollDown] = useState(false);
  // messages.sender_id guarda el uuid de public.users, no el id de Clerk.
  const profileId = useProfileId();
  const selfId = profileId ?? user?.id;
  const propertyId = propertyIdFromChatRoute(route);
  const chatIdQuery = useQuery({ queryKey: conversationKeys.chatId(route), queryFn: () => resolveChatId(route), enabled: Boolean(user) });
  const chatId = chatIdQuery.data ?? null;
  const hasConversation = Boolean(chatId && !propertyIdFromChatRoute(chatId));
  const { partnerTyping, onDraftChange, stopTyping } = useChatTyping(chatId, selfId);
  const messagesKey = conversationKeys.messages(chatId ?? route);
  useActiveConversationRealtime(isActive ? chatId ?? undefined : undefined, selfId);
  // refetchInterval: respaldo del tiempo real para los mensajes nuevos y para
  // que el doble check pase a azul cuando el otro lee (is_read).
  const messages = useQuery({ queryKey: messagesKey, queryFn: () => fetchMessages(chatId), enabled: chatIdQuery.isSuccess, refetchInterval: isActive ? CHAT_REFRESH_MS : false });
  // La bandeja trae el nombre, la vivienda y el id del interlocutor.
  const conversations = useQuery({ queryKey: conversationKeys.list(user?.id ?? 'guest'), queryFn: fetchConversations, enabled: Boolean(user) });
  const conversation = chatId ? conversations.data?.find((item) => item.id === chatId) : undefined;
  const contactName = conversation?.title || titleParam || 'CasasEG';
  const ownName = user?.name?.trim() || profile.data?.name || 'CasasEG';
  const ownAvatar = profile.data?.avatar ?? user?.avatar;
  const partnerId = conversation?.partnerId;
  const { requestDelete } = useDeleteChat();
  const deleteChat = async () => {
    if (chatId && (await requestDelete(chatId, contactName))) onClose();
  };

  // Propio = no lo envió el interlocutor. Con el id del otro no dependemos de
  // que el perfil propio haya cargado (antes, sin él, todo salía como ajeno).
  const isOwn = useCallback((message: ChatMessage) => {
    if (message.status === 'pending' || message.status === 'failed') return true;
    if (partnerId) return message.senderId !== partnerId;
    return Boolean(selfId) && message.senderId === selfId;
  }, [partnerId, selfId]);
  const timeline = useMemo(() => buildChatTimeline(messages.data ?? [], isOwn), [isOwn, messages.data]);

  // Mensajes del otro que aún no constan como leídos. Se marcan al abrir el
  // chat y también los que llegan con el chat abierto: así el remitente ve el
  // doble check azul y el contador de no leídos no los cuenta.
  const unreadIncoming = useMemo(
    () => (messages.data ?? []).filter((message) => !isOwn(message) && message.status !== 'read').length,
    [isOwn, messages.data],
  );

  useEffect(() => {
    if (!isActive || !user || !chatId || propertyIdFromChatRoute(chatId)) return;
    void markConversationRead(chatId)
      .then(() => queryClient.invalidateQueries({ queryKey: conversationKeys.list(user.id) }))
      .catch(() => undefined);
  }, [chatId, isActive, queryClient, unreadIncoming, user]);

  const send = useMutation({
    mutationFn: (text: string) => sendMessage({ chatId, propertyId }, text, selfId),
    // Envío optimista: el mensaje aparece al instante con el reloj y se
    // sustituye por el del servidor (o queda marcado para reintentar).
    onMutate: (text) => {
      const temp: ChatMessage = { id: `temp-${Date.now()}`, conversationId: chatId ?? route, senderId: selfId ?? 'self', content: text, createdAt: new Date().toISOString(), status: 'pending' };
      queryClient.setQueryData<ChatMessage[]>(messagesKey, (current = []) => [temp, ...current]);
      setContent('');
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
      return { tempId: temp.id, key: messagesKey };
    },
    onSuccess: (message, _text, context) => {
      haptics.success();
      queryClient.setQueryData<ChatMessage[]>(context.key, (current = []) => current.map((item) => (item.id === context.tempId ? message : item)));
      // El primer mensaje desde una vivienda crea el chat: a partir de aquí se usa su id real.
      if (!chatId) {
        queryClient.setQueryData<ChatMessage[]>(conversationKeys.messages(message.conversationId), (current = []) => [message, ...current.filter((item) => item.id !== message.id)]);
        queryClient.setQueryData(conversationKeys.chatId(route), message.conversationId);
      }
      if (user) void queryClient.invalidateQueries({ queryKey: conversationKeys.list(user.id) });
    },
    onError: (_error, _text, context) => {
      haptics.error();
      if (context) queryClient.setQueryData<ChatMessage[]>(context.key, (current = []) => current.map((item) => (item.id === context.tempId ? { ...item, status: 'failed' } : item)));
    },
  });

  const submit = () => {
    const text = content.trim();
    if (text && !send.isPending) { stopTyping(); send.mutate(text); }
  };

  const retry = useCallback((message: ChatMessage) => {
    queryClient.setQueryData<ChatMessage[]>(messagesKey, (current = []) => current.filter((item) => item.id !== message.id));
    send.mutate(message.content);
  }, [messagesKey, queryClient, send]);

  const renderItem = useCallback<ListRenderItem<TimelineItem>>(
    ({ item }) => (item.type === 'day'
      ? <DaySeparator date={item.date} chat={chat} palette={palette} />
      : item.message.kind === 'meeting'
        ? <MeetingEvent message={item.message} palette={palette} locale={locale} onOpen={() => router.push({ pathname: '/encounters/[conversationId]', params: { conversationId: route } })} />
        : <MessageBubble item={item} chat={chat} senderName={item.own ? ownName : contactName} senderAvatar={item.own ? ownAvatar : conversation?.avatar} onAvatarPress={item.own ? () => router.push('/(tabs)/profile') : partnerId ? () => router.push({ pathname: '/users/[id]', params: { id: partnerId } }) : undefined} onRetry={retry} />),
    [chat, contactName, conversation?.avatar, locale, ownAvatar, ownName, palette, partnerId, retry, route],
  );

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    // Lista invertida: el desplazamiento crece al subir hacia mensajes antiguos.
    const away = event.nativeEvent.contentOffset.y > 320;
    if (away !== showScrollDown) setShowScrollDown(away);
  };

  const subtitle = partnerTyping ? typingCopy[locale] : conversation?.propertyTitle ?? t('secureConversation');
  const encounterLabel = conversation?.isOwner ? manageVisitCopy[locale] : encounterButtonCopy[locale];
  const canSend = Boolean(content.trim());

  if (!route || (!propertyId && conversations.isSuccess && !conversation)) return <AppErrorScreen kind="conversation" />;
  if (chatIdQuery.isError || messages.isError) {
    return <AppErrorScreen kind="network" error={chatIdQuery.error ?? messages.error} onRetry={() => { void chatIdQuery.refetch(); void messages.refetch(); }} />;
  }

  return (
    <SafeAreaView edges={embedded ? ['top', 'right', 'bottom'] : ['top', 'left', 'right', 'bottom']} style={[styles.safe, { backgroundColor: palette.surface }]}>
      <AdaptiveKeyboardView style={styles.safe}>
        <ChatHeader
          name={contactName}
          avatar={conversation?.avatar}
          subtitle={subtitle}
          onBack={embedded ? undefined : onClose}
          onOpenProfile={partnerId ? () => router.push({ pathname: '/users/[id]', params: { id: partnerId } }) : undefined}
          onOpenProperty={conversation?.propertyId ? () => router.push({ pathname: '/property/[id]', params: { id: conversation.propertyId! } }) : undefined}
          onEncounter={hasConversation && (conversation?.propertyId || propertyId) ? () => router.push({ pathname: '/encounters/[conversationId]', params: { conversationId: route } }) : undefined}
          encounterLabel={encounterLabel}
          onDelete={chatId ? () => void deleteChat() : undefined}
        />

        <View style={[styles.flex, { backgroundColor: chat.wallpaper }]}>
          <FlatList
            ref={listRef}
            data={timeline}
            inverted
            keyExtractor={(item) => item.key}
            renderItem={renderItem}
            onScroll={onScroll}
            scrollEventThrottle={64}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.messages}
            ListEmptyComponent={chatIdQuery.isPending || messages.isPending ? <ChatSkeleton label={t('loading')} /> : (
              // Lista invertida: el vacío también se dibuja invertido.
              <View style={[styles.emptyWrap, styles.flipped]}>
                <View style={[styles.dayPill, { backgroundColor: chat.dayPill }]}>
                  <Text style={[styles.emptyText, { color: palette.textSecondary }]}>{propertyId && intent === 'visit' && !hasConversation ? startConversationCopy[locale] : t('firstMessage')}</Text>
                </View>
              </View>
            )}
          />
          {showScrollDown ? (
            <Pressable accessibilityLabel={t('scrollToLatest')} accessibilityRole="button" android_ripple={iconRipple(44)} onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })} style={[styles.scrollDown, { backgroundColor: palette.surface }]}>
              <ChevronDown color={palette.text} size={20} />
            </Pressable>
          ) : null}
        </View>

        <MessageComposer value={content} onChange={(value) => { setContent(value); onDraftChange(value); }} canSend={canSend} onSend={submit} backgroundColor={chat.wallpaper} />
      </AdaptiveKeyboardView>
    </SafeAreaView>
  );
}

const CHAT_REFRESH_MS = 8_000;

const BUBBLES = [{ own: false, width: '62%', height: 44 }, { own: false, width: '44%', height: 44 }, { own: true, width: '56%', height: 64 }, { own: false, width: '70%', height: 64 }, { own: true, width: '38%', height: 44 }] as const;

/** Burbujas a ambos lados mientras llegan los mensajes; se voltea porque la lista está invertida. */
function ChatSkeleton({ label }: { label: string }) {
  return (
    <SkeletonGroup label={label} style={styles.flipped}>
      <View style={styles.bubbles}>
        {BUBBLES.map((bubble, index) => <SkeletonBlock key={index} width={bubble.width} height={bubble.height} round={18} style={{ alignSelf: bubble.own ? 'flex-end' : 'flex-start' }} />)}
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  bubbles: { gap: 10, paddingVertical: 12 },
  safe: { flex: 1 },
  flex: { flex: 1 },
  // Debe deshacer el mismo giro que aplica la lista: en Android es en los dos ejes y, si no, el texto sale en espejo.
  flipped: { transform: Platform.OS === 'android' ? [{ scale: -1 }] : [{ scaleY: -1 }] },
  messages: { paddingHorizontal: 12, paddingVertical: 10, flexGrow: 1 },
  dayPill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 16, paddingHorizontal: 16 },
  emptyText: { ...textSize.sm, fontFamily: fontFamily.regular, textAlign: 'center' },
  scrollDown: { position: 'absolute', right: 14, bottom: 12, width: controlHeight.sm, height: controlHeight.sm, borderRadius: radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(15,23,42,0.22)' },
});
