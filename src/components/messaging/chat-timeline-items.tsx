import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, Calendar, CheckCircle2, CheckDouble, Clock, XCircle } from '@/components/ui/icons';
import { UserAvatar } from '@/components/user-avatar';
import { brand, colors, fontFamily, radius, textSize, type AppPalette } from '@/constants/theme';
import { dayLabel, type TimelineItem } from '@/features/messaging/chat-timeline';
import type { ChatMessage } from '@/features/messaging/messaging.api';
import { pressRipple, usesRipple } from '@/lib/press-feedback';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatTime } from '@/utils/formatters';

/**
 * Colores del chat, al estilo WhatsApp pero con la marca: fondo de "papel" para
 * que las burbujas blancas del otro se separen, y las propias en azul claro
 * (azul profundo en oscuro). Los tonos salen de brand.ts.
 */
export function useChatColors() {
  const { palette, resolvedMode } = useAppTheme();
  const dark = resolvedMode === 'dark';
  return {
    wallpaper: dark ? brand.dark.background : brand.neutral[100],
    other: palette.surface,
    otherText: palette.text,
    otherMeta: palette.textSecondary,
    error: palette.errorText,
    own: dark ? brand.blue[700] : brand.blue[200],
    ownText: dark ? '#FFFFFF' : palette.text,
    ownMeta: dark ? 'rgba(255,255,255,0.72)' : brand.neutral[500],
    // Doble check de "leído": azul legible sobre la burbuja propia.
    read: dark ? brand.blue[300] : brand.blue[500],
    dayPill: dark ? brand.dark.elevated : 'rgba(255,255,255,0.92)',
  };
}

type ChatColors = ReturnType<typeof useChatColors>;

function StatusIcon({ status, chat }: { status: ChatMessage['status']; chat: ChatColors }) {
  if (status === 'pending') return <Clock color={chat.ownMeta} size={13} />;
  if (status === 'failed') return <AlertCircle color={chat.error} size={14} />;
  return <CheckDouble color={status === 'read' ? chat.read : chat.ownMeta} size={17} />;
}

export const MessageBubble = memo(function MessageBubble({ item, chat, senderName, senderAvatar, onAvatarPress, onRetry }: { item: Extract<TimelineItem, { type: 'message' }>; chat: ChatColors; senderName: string; senderAvatar?: string; onAvatarPress?: () => void; onRetry: (message: ChatMessage) => void }) {
  const { locale, t } = useI18n();
  const { message, own, firstOfGroup } = item;
  const time = formatTime(message.createdAt, locale);
  const failed = message.status === 'failed';
  const statusLabel = own
    ? t(message.status === 'pending' ? 'messagePending' : message.status === 'failed' ? 'messageFailed' : message.status === 'read' ? 'messageRead' : message.status === 'delivered' ? 'messageDelivered' : 'messageSent')
    : '';
  const background = own ? chat.own : chat.other;

  const bubble = (
    <View
      accessible
      accessibilityLabel={[senderName, message.content, time, statusLabel].filter(Boolean).join('. ')}
      style={[
        styles.bubble,
        own ? styles.bubbleOwn : styles.bubbleOther,
        { backgroundColor: background },
        firstOfGroup && (own ? styles.bubbleOwnFirst : styles.bubbleOtherFirst),
      ]}
    >
      <Text selectable style={[styles.messageText, { color: own ? chat.ownText : chat.otherText }]}>
        {message.content}
      </Text>
      <View style={styles.meta} pointerEvents="none">
        <Text style={[styles.time, { color: own ? chat.ownMeta : chat.otherMeta }]}>{time}</Text>
        {own ? <StatusIcon status={message.status} chat={chat} /> : null}
      </View>
    </View>
  );

  return (
    <View style={[styles.row, own ? styles.rowOwn : styles.rowOther, firstOfGroup && styles.rowFirst]}>
      {!own ? <View style={styles.avatarSlot}>{firstOfGroup ? <UserAvatar name={senderName} uri={senderAvatar} size={28} onPress={onAvatarPress} /> : null}</View> : null}
      {failed ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('messageFailed')}. ${message.content}`} onPress={() => onRetry(message)} android_ripple={pressRipple} style={({ pressed }) => [styles.messageBody, styles.retryTarget, pressed && !usesRipple && styles.pressed]}>
          {bubble}
          <Text style={[styles.failedText, { color: chat.error }]}>{t('messageFailed')}</Text>
        </Pressable>
      ) : <View style={styles.messageBody}>{bubble}</View>}
      {own ? <View style={styles.avatarSlot}>{firstOfGroup ? <UserAvatar name={senderName} uri={senderAvatar} size={28} onPress={onAvatarPress} /> : null}</View> : null}
    </View>
  );
});

export function DaySeparator({ date, chat, palette }: { date: Date; chat: ChatColors; palette: AppPalette }) {
  const { locale, t } = useI18n();
  return (
    <View style={styles.dayRow}>
      <View style={[styles.dayPill, { backgroundColor: chat.dayPill }]}>
        <Text style={[styles.dayText, { color: palette.textSecondary }]}>{dayLabel(date, new Date(), locale, { today: t('today'), yesterday: t('yesterday') })}</Text>
      </View>
    </View>
  );
}

export function MeetingEvent({ message, palette, locale, onOpen }: { message: ChatMessage; palette: AppPalette; locale: 'es' | 'fr' | 'en'; onOpen: () => void }) {
  const event = message.metadata?.event;
  const copy = {
    es: { action: 'Ver visita', proposed: 'Visita propuesta', confirmed: 'Visita confirmada', rejected: 'Visita rechazada' },
    fr: { action: 'Voir la visite', proposed: 'Visite proposée', confirmed: 'Visite confirmée', rejected: 'Visite refusée' },
    en: { action: 'View visit', proposed: 'Visit proposed', confirmed: 'Visit confirmed', rejected: 'Visit declined' },
  }[locale];
  const status = event === 'rejected' ? copy.rejected : event === 'confirmed' ? copy.confirmed : copy.proposed;
  const tone = event === 'rejected' ? palette.errorText : event === 'confirmed' ? colors.success : palette.brandText;
  const Icon = event === 'rejected' ? XCircle : event === 'confirmed' ? CheckCircle2 : Calendar;
  return (
    <View style={styles.visitRow}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${status}. ${message.content}. ${copy.action}`} onPress={onOpen} android_ripple={pressRipple} style={({ pressed }) => [styles.visitCard, { borderColor: palette.border, backgroundColor: palette.surface }, pressed && !usesRipple && styles.pressed]}>
        <View style={styles.visitTitleRow}><Icon color={tone} size={16} /><Text style={[styles.visitTitle, { color: palette.text }]}>{status}</Text></View>
        <Text style={[styles.visitBody, { color: palette.text }]}>{message.content}</Text>
        <View style={styles.visitFooter}>
          <Text style={[styles.visitAction, { color: palette.brandText }]}>{copy.action}</Text>
          <Text style={[styles.time, { color: palette.textSecondary }]}>{formatTime(message.createdAt, locale)}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 2 },
  rowFirst: { marginTop: 6 },
  rowOwn: { justifyContent: 'flex-end', paddingLeft: 28 },
  rowOther: { justifyContent: 'flex-start', paddingRight: 28 },
  avatarSlot: { width: 28, flexShrink: 0 },
  messageBody: { maxWidth: '100%', flexShrink: 1 },
  retryTarget: { minHeight: 44 },
  bubble: { maxWidth: '100%', borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 6, flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  bubbleOwn: { alignSelf: 'flex-end' },
  bubbleOther: { alignSelf: 'flex-start' },
  bubbleOwnFirst: { borderTopRightRadius: 4 },
  bubbleOtherFirst: { borderTopLeftRadius: 4 },
  messageText: { flexShrink: 1, ...textSize.md, fontFamily: fontFamily.regular, includeFontPadding: false },
  meta: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 3, paddingBottom: 1 },
  time: { ...textSize.xs, fontFamily: fontFamily.regular, includeFontPadding: false, fontVariant: ['tabular-nums'] },
  failedText: { ...textSize.xs, fontFamily: fontFamily.medium, textAlign: 'right', marginTop: 3 },
  dayRow: { alignItems: 'center', marginVertical: 8 },
  dayPill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  dayText: { ...textSize.xs, fontFamily: fontFamily.medium, includeFontPadding: false },
  visitRow: { alignItems: 'center', marginVertical: 6 },
  visitCard: { width: '100%', maxWidth: 360, minHeight: 44, padding: 12, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, gap: 5, overflow: 'hidden' },
  visitTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  visitTitle: { flex: 1, ...textSize.sm, fontFamily: fontFamily.semibold, includeFontPadding: false },
  visitBody: { ...textSize.sm, fontFamily: fontFamily.regular, includeFontPadding: false },
  visitFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  visitAction: { ...textSize.xs, fontFamily: fontFamily.semibold, includeFontPadding: false },
  pressed: { opacity: 0.75 },
});
