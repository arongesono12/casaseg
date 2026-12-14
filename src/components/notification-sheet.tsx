import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ModalSafeArea } from '@/components/modal-safe-area';

import { Bell, CheckCircle2, Trash2, X } from '@/components/ui/icons';
import { colors, controlHeight, fontFamily, radius, textSize } from '@/constants/theme';
import { notificationRoute } from '@/features/notifications/notification-route';
import { deleteNotification, fetchNotifications, markNotificationRead, markNotificationsRead, type AppNotification } from '@/features/notifications/notifications.api';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useNotifications } from '@/providers/notification-context';
import { useAuth } from '@/providers/auth-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatDate } from '@/utils/formatters';
import { LoadingSkeleton } from '@/components/ui/skeleton';

const copy = defineCopy({
  es: { empty: 'No tienes notificaciones por ahora.', error: 'No pudimos cargar las notificaciones.', retry: 'Reintentar', close: 'Cerrar notificaciones', remove: 'Eliminar notificación', deleteError: 'No se pudo eliminar la notificación. Inténtalo de nuevo.' },
  fr: { empty: 'Aucune notification pour le moment.', error: 'Impossible de charger les notifications.', retry: 'Réessayer', close: 'Fermer les notifications', remove: 'Supprimer la notification', deleteError: 'Impossible de supprimer la notification. Réessayez.' },
  en: { empty: 'No notifications yet.', error: 'We could not load your notifications.', retry: 'Try again', close: 'Close notifications', remove: 'Delete notification', deleteError: 'Could not delete the notification. Try again.' },
});

type NotificationSheetProps = {
  userId: string;
  visible: boolean;
  onClose: () => void;
};

export function NotificationSheet({ userId, visible, onClose }: NotificationSheetProps) {
  const router = useRouter();
  const { palette } = useAppTheme();
  const { role } = useAuth();
  const { t, locale } = useI18n();
  const labels = useCopy(copy);
  const { markAllRead } = useNotifications();
  const client = useQueryClient();
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const queryKey = ['notifications', userId, role] as const;
  const notifications = useQuery({ queryKey, queryFn: () => fetchNotifications(userId, role), enabled: visible });
  const markAll = useMutation({
    mutationFn: () => markNotificationsRead(userId, role),
    onSuccess: () => {
      markAllRead();
      client.setQueryData<AppNotification[]>(queryKey, (items) => items?.map((item) => ({ ...item, read: true })));
    },
  });
  const markOne = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: (_, id) => {
      client.setQueryData<AppNotification[]>(queryKey, (items) => items?.map((item) => item.id === id ? { ...item, read: true } : item));
    },
  });
  const removeOne = useMutation({
    mutationFn: deleteNotification,
    onSuccess: (_, id) => {
      client.setQueryData<AppNotification[]>(queryKey, (items) => items?.filter((item) => item.id !== id));
    },
    onError: () => setDeleteError(labels.deleteError),
  });
  const items = notifications.data ?? [];
  const hasUnread = items.some((item) => !item.read);

  const openNotification = (notification: AppNotification) => {
    if (!notification.read) markOne.mutate(notification.id);
    const route = notificationRoute(notification);
    if (!route) return;
    onClose();
    router.push(route as Href);
  };

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} visible={visible}>
      <ModalSafeArea backgroundColor={palette.surface}>
          <View style={[styles.heading, { borderBottomColor: palette.border }]}>
            <View style={styles.titleRow}>
              <Bell color={palette.brandIcon} size={20} />
              <Text style={[styles.title, { color: palette.text }]}>{t('notifications')}</Text>
            </View>
            <Pressable accessibilityLabel={labels.close} accessibilityRole="button" hitSlop={8} onPress={onClose} style={styles.closeButton}>
              <X color={palette.textSecondary} size={20} />
            </Pressable>
          </View>
          {hasUnread ? <Pressable accessibilityRole="button" accessibilityLabel={t('markRead')} disabled={markAll.isPending} onPress={() => markAll.mutate()} style={[styles.markAll, { borderBottomColor: palette.border }]}>
            <CheckCircle2 color={palette.brandIcon} size={16} />
            <Text style={[styles.markAllText, { color: palette.brandText }]}>{t('markRead')}</Text>
          </Pressable> : null}
          {deleteError ? <Text accessibilityRole="alert" style={[styles.deleteError, { color: palette.text }]}>{deleteError}</Text> : null}
          {notifications.isPending ? <View style={styles.loading}><LoadingSkeleton variant="notification" label={t('loading')} count={4} /></View>
            : notifications.isError ? <View style={styles.state}>
              <Text style={[styles.stateText, { color: palette.textSecondary }]}>{labels.error}</Text>
              <Pressable accessibilityRole="button" onPress={() => void notifications.refetch()}><Text style={[styles.retry, { color: palette.brandText }]}>{labels.retry}</Text></Pressable>
            </View>
              : items.length === 0 ? <View style={styles.state}><Text style={[styles.stateText, { color: palette.textSecondary }]}>{labels.empty}</Text></View>
                : <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false} style={styles.scroll}>
                  {items.map((notification) => <View
                    key={notification.id}
                    style={[styles.item, { backgroundColor: !notification.read ? palette.subtle : palette.surface }]}
                  >
                    <Pressable accessibilityRole="button" onPress={() => openNotification(notification)} style={({ pressed }) => [styles.itemMain, pressed && styles.pressed]}>
                      <View style={[styles.dot, { backgroundColor: notification.read ? 'transparent' : colors.brand }]} />
                      <View style={styles.itemCopy}>
                        <Text numberOfLines={2} style={[styles.itemTitle, { color: palette.text }]}>{notification.title}</Text>
                        <Text numberOfLines={3} style={[styles.body, { color: palette.textSecondary }]}>{notification.body}</Text>
                        {notification.actorName ? <Text style={[styles.date, { color: palette.textSecondary }]}>Realizado por {notification.actorName} · {notification.actorRole ?? 'sistema'}</Text> : null}
                        <Text style={[styles.date, { color: palette.textSecondary }]}>{formatDate(notification.createdAt, locale)}</Text>
                      </View>
                    </Pressable>
                    <Pressable
                      accessibilityLabel={`${labels.remove}: ${notification.title}`}
                      accessibilityRole="button"
                      disabled={removeOne.isPending}
                      hitSlop={4}
                      onPress={() => { setDeleteError(null); removeOne.mutate(notification.id); }}
                      style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}
                    >
                      <Trash2 color={palette.textSecondary} size={17} />
                    </Pressable>
                  </View>)}
                </ScrollView>}
      </ModalSafeArea>
    </Modal>
  );
}

const styles = StyleSheet.create({
  loading: { paddingHorizontal: 20 },
  heading: { minHeight: 58, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  titleRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  title: { flexShrink: 1, fontFamily: fontFamily.bold, ...textSize.md },
  closeButton: { width: controlHeight.sm, height: controlHeight.sm, alignItems: 'center', justifyContent: 'center' },
  markAll: { minHeight: controlHeight.sm, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 7, borderBottomWidth: StyleSheet.hairlineWidth },
  markAllText: { fontFamily: fontFamily.semibold, ...textSize.sm },
  state: { flex: 1, minHeight: 128, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 14 },
  stateText: { fontFamily: fontFamily.regular, ...textSize.sm, textAlign: 'center' },
  retry: { fontFamily: fontFamily.semibold, ...textSize.sm },
  scroll: { flex: 1 },
  list: { padding: 8, gap: 4 },
  item: { minHeight: 64, borderRadius: radius.md, flexDirection: 'row', alignItems: 'flex-start' },
  itemMain: { flex: 1, minHeight: 64, padding: 12, flexDirection: 'row', gap: 8 },
  deleteButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  deleteError: { paddingHorizontal: 16, paddingVertical: 8, fontFamily: fontFamily.regular, ...textSize.sm },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  itemCopy: { flex: 1, gap: 4 },
  itemTitle: { fontFamily: fontFamily.semibold, ...textSize.sm },
  body: { fontFamily: fontFamily.regular, ...textSize.sm },
  date: { fontFamily: fontFamily.regular, ...textSize.xs },
  pressed: { opacity: 0.72 },
});
