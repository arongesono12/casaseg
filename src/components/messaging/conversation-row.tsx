import { router } from 'expo-router';
import { memo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedSwipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Archive, ArchiveRestore, Building2, Trash2, type AppIcon } from '@/components/ui/icons';
import { StatusPill } from '@/components/ui/premium';
import { UserAvatar } from '@/components/user-avatar';
import { colors, fontFamily, radius, textSize, typography, type AppPalette } from '@/constants/theme';
import type { Conversation } from '@/features/messaging/messaging.api';
import { onBrandRipple, pressRipple, rippleClip, usesRipple } from '@/lib/press-feedback';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { formatDate, formatTime } from '@/utils/formatters';

const ACTION_WIDTH = 80;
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
  return date.toDateString() === new Date().toDateString() ? formatTime(date, locale) : formatDate(date, locale);
}

type SwipeActionProps = { icon: AppIcon; label: string; accessibilityLabel: string; color: string; progress: SharedValue<number>; isReachable: boolean; onPress: () => void };

function SwipeAction({ icon: Icon, label, accessibilityLabel, color, progress, isReachable, onPress }: SwipeActionProps) {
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
      android_ripple={onBrandRipple}
      onPress={onPress}
      style={({ pressed }) => [styles.action, rippleClip, { backgroundColor: color }, pressed && !usesRipple && styles.actionPressed]}
    >
      <Animated.View style={[styles.actionContent, revealStyle]}>
        <Icon color={colors.onBrand} size={24} />
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={styles.actionLabel}>{label}</Text>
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
};

export const ConversationRow = memo(function ConversationRow({ conversation, palette, isArchived, onDelete, onToggleArchive, onSwipeOpen }: ConversationRowProps) {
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
  const openConversation = () => router.push({ pathname: '/chat/[conversationId]', params: { conversationId: conversation.id, title: conversation.title } });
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
          <SwipeAction icon={isArchived ? ArchiveRestore : Archive} label={archiveLabel} accessibilityLabel={archiveLabel} color={colors.brand} progress={progress} isReachable={actionsOpen} onPress={toggleArchive} />
          <SwipeAction icon={Trash2} label={copy.delete} accessibilityLabel={t('deleteChat')} color={colors.errorDark} progress={progress} isReachable={actionsOpen} onPress={requestDelete} />
        </View>
      )}
    >
      <Pressable
        accessibilityRole="button"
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
        style={({ pressed }) => [styles.row, rippleClip, { backgroundColor: pressed && !usesRipple ? palette.subtle : palette.background }]}
      >
        <View style={[styles.rowContent, { borderColor: palette.border }]}>
          <UserAvatar
            name={conversation.title}
            uri={conversation.avatar}
            size={48}
            onPress={partnerId ? () => router.push({ pathname: '/users/[id]', params: { id: partnerId } }) : undefined}
          />
          <View style={styles.copy}>
            <View style={styles.nameRow}>
              <Text numberOfLines={1} style={[styles.name, { color: palette.text }]}>{conversation.title}</Text>
              {time ? <Text style={[styles.time, { color: unread ? palette.brandText : palette.muted }]}>{time}</Text> : null}
            </View>
            {conversation.propertyTitle ? (
              <View style={styles.propertyRow}>
                <Building2 color={palette.muted} size={13} />
                <Text numberOfLines={1} style={[styles.property, { color: palette.textSecondary }]}>{conversation.propertyTitle}</Text>
              </View>
            ) : null}
            <View style={styles.previewRow}>
              <Text numberOfLines={1} style={[styles.preview, { color: unread ? palette.text : palette.textSecondary }, unread && styles.previewUnread]}>{conversation.lastMessage || t('firstMessage')}</Text>
              {unread ? <StatusPill label={String(conversation.unreadCount)} tone={colors.brand} /> : null}
            </View>
          </View>
        </View>
      </Pressable>
    </ReanimatedSwipeable>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 20 },
  rowContent: { minHeight: 78, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1, minWidth: 0, gap: 5 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, ...textSize.md, fontFamily: fontFamily.bold },
  time: { ...textSize.xs, fontFamily: fontFamily.semibold, fontVariant: ['tabular-nums'] },
  propertyRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  property: { flex: 1, ...textSize.xs, fontFamily: fontFamily.semibold },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  preview: { fontFamily: fontFamily.regular, flex: 1, ...textSize.sm },
  previewUnread: { fontFamily: fontFamily.bold },
  actions: { flexDirection: 'row', alignItems: 'stretch', gap: 6, paddingVertical: 8, paddingLeft: 6, paddingRight: 12 },
  action: { width: ACTION_WIDTH, borderRadius: radius.md, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
  actionPressed: { opacity: 0.8 },
  actionContent: { alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  actionLabel: { ...typography.caption, color: colors.onBrand, textAlign: 'center' },
});
