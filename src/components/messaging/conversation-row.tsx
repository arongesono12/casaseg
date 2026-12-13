import { router } from 'expo-router';
import { memo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Archive, ArchiveRestore, Building2, Trash2, type AppIcon } from '@/components/ui/icons';
import { UserAvatar } from '@/components/user-avatar';
import { fontFamily, radius, textSize, withAlpha, type AppPalette } from '@/constants/theme';
import type { Conversation } from '@/features/messaging/messaging.api';
import { pressRipple, rippleClip, usesRipple } from '@/lib/press-feedback';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { formatTime } from '@/utils/formatters';

const ACTION_WIDTH = 48;
const REVEAL_THRESHOLD = 48;
const SWIPE_FRICTION = 1.5;

const rowCopy = defineCopy({
  es: { delete: 'Eliminar', archive: 'Archivar', unarchive: 'Desarchivar' },
  fr: { delete: 'Supprimer', archive: 'Archiver', unarchive: 'Désarchiver' },
  en: { delete: 'Delete', archive: 'Archive', unarchive: 'Unarchive' },
});

function formatConversationTime(value: string, locale: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toDateString() === new Date().toDateString() ? formatTime(date, locale) : new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', ...(date.getFullYear() !== new Date().getFullYear() ? { year: '2-digit' as const } : {}) }).format(date);
}

type SwipeActionProps = { icon: AppIcon; accessibilityLabel: string; color: string; progress: SharedValue<number>; isReachable: boolean; onPress: () => void };

function SwipeAction({ icon: Icon, accessibilityLabel, color, progress, isReachable, onPress }: SwipeActionProps) {
  // El icono acompaña al dedo: aparece a medida que se descubre la acción.
  const revealStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 1], [0.3, 1], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.8, 1], Extrapolation.CLAMP) }],
  }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      tabIndex={isReachable ? 0 : -1}
      android_ripple={pressRipple}
      onPress={onPress}
      style={({ pressed }) => [styles.action, rippleClip, { backgroundColor: withAlpha(color, 0.12) }, pressed && !usesRipple && styles.actionPressed]}
    >
      <Animated.View style={[styles.actionContent, revealStyle]}>
        <Icon color={color} size={18} />
      </Animated.View>
    </Pressable>
  );
}

/** `close` no hace nada si la fila ya se desmontó: la referencia al gesto queda en null. */
export type OpenSwipeRow = { id: string; close: () => void };

type ConversationRowProps = {
  conversation: Conversation;
  palette: AppPalette;
  isArchived: boolean;
  onDelete: (conversation: Conversation) => void;
  onToggleArchive: (conversation: Conversation) => void;
  onSwipeOpen: (row: OpenSwipeRow) => void;
  /** En dos paneles abre el chat al lado; sin él se navega a su pantalla. */
  onOpen?: (conversation: Conversation) => void;
  isSelected?: boolean;
};

export const ConversationRow = memo(function ConversationRow({ conversation, palette, isArchived, onDelete, onToggleArchive, onSwipeOpen, onOpen, isSelected = false }: ConversationRowProps) {
  const { locale, t } = useI18n();
  const copy = useCopy(rowCopy);
  const swipeRef = useRef<SwipeableMethods>(null);
  // En web el gesto no cancela la pulsación: al soltar tras deslizar se abriría el chat.
  // Mientras la fila se arrastra o sigue abierta, un toque solo sirve para cerrarla.
  const rowEngaged = useRef(false);
  const engageRow = () => { rowEngaged.current = true; };
  // Con la fila cerrada las acciones siguen montadas detrás: no deben alcanzarse con
  // el teclado ni el lector de pantalla, que ya tienen las acciones de accesibilidad de la fila.
  const [actionsOpen, setActionsOpen] = useState(false);
  const requestDelete = () => {
    swipeRef.current?.close();
    onDelete(conversation);
  };
  // La fila desaparece de la lista: cerrarla antes animaría un gesto ya desmontado.
  const toggleArchive = () => onToggleArchive(conversation);
  const rowBackground = isSelected ? palette.subtle : palette.background;
  const openConversation = () => onOpen ? onOpen(conversation) : router.push({ pathname: '/chat/[conversationId]', params: { conversationId: conversation.id, title: conversation.title } });
  const archiveLabel = isArchived ? copy.unarchive : copy.archive;
  const unread = conversation.unreadCount > 0;
  const time = formatConversationTime(conversation.updatedAt, locale);
  const partnerId = conversation.partnerId;
  return (
    // Deslizar a la izquierda descubre Archivar y Eliminar; mantener pulsado también elimina.
    <ReanimatedSwipeable
      ref={swipeRef}
      friction={SWIPE_FRICTION}
      rightThreshold={REVEAL_THRESHOLD}
      overshootRight={false}
      onSwipeableOpenStartDrag={engageRow}
      onSwipeableCloseStartDrag={engageRow}
      onSwipeableWillOpen={() => {
        setActionsOpen(true);
        onSwipeOpen({ id: conversation.id, close: () => swipeRef.current?.close() });
      }}
      onSwipeableClose={() => {
        rowEngaged.current = false;
        setActionsOpen(false);
      }}
      renderRightActions={(progress) => (
        <View aria-hidden={!actionsOpen} style={styles.actions}>
          <SwipeAction icon={isArchived ? ArchiveRestore : Archive} accessibilityLabel={archiveLabel} color={palette.brandIcon} progress={progress} isReachable={actionsOpen} onPress={toggleArchive} />
          <SwipeAction icon={Trash2} accessibilityLabel={t('deleteChat')} color={palette.errorText} progress={progress} isReachable={actionsOpen} onPress={requestDelete} />
        </View>
      )}
    >
      <View style={[styles.row, { backgroundColor: rowBackground }]}>
        <View style={[styles.rowContent, { borderColor: palette.border }]}>
          <UserAvatar
            name={conversation.title}
            uri={conversation.avatar}
            size={56}
            onPress={partnerId ? () => router.push({ pathname: '/users/[id]', params: { id: partnerId } }) : undefined}
          />
      <Pressable
        accessibilityRole="button"
        accessibilityState={onOpen ? { selected: isSelected } : undefined}
        accessibilityLabel={t('openConversationWith', { title: conversation.title })}
        accessibilityHint={t('deleteChatHint')}
        accessibilityActions={[{ name: 'archive', label: archiveLabel }, { name: 'delete', label: t('deleteChat') }]}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'delete') requestDelete();
          if (event.nativeEvent.actionName === 'archive') toggleArchive();
        }}
        android_ripple={pressRipple}
        delayLongPress={350}
        onLongPress={() => { if (!rowEngaged.current) requestDelete(); }}
        onPress={() => { if (!rowEngaged.current) openConversation(); }}
        style={({ pressed }) => [styles.copy, rippleClip, { backgroundColor: pressed && !usesRipple ? palette.subtle : rowBackground }]}
      >
            <View style={styles.nameRow}>
              <Text numberOfLines={1} style={[styles.name, { color: palette.text }, unread && styles.nameUnread]}>{conversation.title}</Text>
              {time ? <Text style={[styles.time, { color: unread ? palette.brandText : palette.muted }]}>{time}</Text> : null}
            </View>
            <View style={styles.previewRow}>
              <Text numberOfLines={1} style={[styles.preview, { color: unread ? palette.text : palette.textSecondary }, unread && styles.previewUnread]}>{conversation.lastMessage || t('firstMessage')}</Text>
              {unread ? <Text accessibilityLabel={String(conversation.unreadCount)} style={[styles.unreadCount, { backgroundColor: palette.brandIcon, color: palette.surface }]}>{conversation.unreadCount > 99 ? '99+' : conversation.unreadCount}</Text> : null}
            </View>
            {conversation.propertyTitle ? (
              <View style={styles.propertyRow}>
                <Building2 color={palette.muted} size={13} />
                <Text numberOfLines={1} style={[styles.property, { color: palette.textSecondary }]}>{conversation.propertyTitle}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>
    </ReanimatedSwipeable>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 24 },
  rowContent: { minHeight: 88, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 16 },
  copy: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center', gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, minWidth: 0, ...textSize.md, fontFamily: fontFamily.medium },
  nameUnread: { fontFamily: fontFamily.semibold },
  unreadCount: { minWidth: 20, minHeight: 20, paddingHorizontal: 5, borderRadius: 10, textAlign: 'center', ...textSize.xs, lineHeight: 20, includeFontPadding: false, fontFamily: fontFamily.semibold },
  time: { maxWidth: '40%', ...textSize.xs, fontFamily: fontFamily.semibold, fontVariant: ['tabular-nums'] },
  propertyRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  property: { flex: 1, ...textSize.xs, fontFamily: fontFamily.semibold },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  preview: { fontFamily: fontFamily.regular, flex: 1, ...textSize.md },
  previewUnread: { fontFamily: fontFamily.semibold },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingLeft: 6, paddingRight: 12 },
  action: { width: ACTION_WIDTH, height: 44, borderRadius: radius.pill, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  actionPressed: { opacity: 0.8 },
  actionContent: { alignItems: 'center', gap: 6, paddingHorizontal: 4 },
});
