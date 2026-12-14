import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { memo, useCallback, useMemo, type ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, type FlatListProps, type ListRenderItem, type StyleProp, type ViewStyle } from 'react-native';

import { Bell, Calendar, FileText, Home, MessageCircle } from '@/components/ui/icons';
import { colors, fontFamily, textSize, type AppPalette } from '@/constants/theme';
import { notificationRoute } from '@/features/notifications/notification-route';
import { fetchNotifications, markNotificationRead, markNotificationsRead, type AppNotification } from '@/features/notifications/notifications.api';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useNotifications } from '@/providers/notification-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatDate } from '@/utils/formatters';
import { LoadingSkeleton } from '@/components/ui/skeleton';

const feedCopy = defineCopy({
  es: { caughtUp: 'Estás al día', caughtUpBody: 'Aquí verás las visitas, contratos y novedades de tu cuenta.', markRead: 'Marcar todo como leído', loadError: 'No se pudieron cargar las notificaciones.' },
  fr: { caughtUp: 'Vous êtes à jour', caughtUpBody: 'Vous verrez ici les visites, contrats et nouveautés de votre compte.', markRead: 'Tout marquer comme lu', loadError: 'Impossible de charger les notifications.' },
  en: { caughtUp: 'You’re all caught up', caughtUpBody: 'Visits, contracts and account updates will show up here.', markRead: 'Mark all as read', loadError: 'Notifications could not be loaded.' },
});

/** Fila plana de la bandeja de la referencia: icono, texto y fecha, separada por una línea. */
export const NotificationFeedRow = memo(function NotificationFeedRow({ notification, palette }: { notification: AppNotification; palette: AppPalette }) {
  const { locale } = useI18n();
  const kind = notification.type?.toLowerCase() ?? '';
  const Icon = kind.includes('contract') ? FileText : kind.includes('visit') ? Calendar : notification.conversationId ? MessageCircle : notification.propertyId ? Home : Bell;
  const openTarget = () => {
    // Si falla, sigue sin leer y se puede reintentar: no debe bloquear la navegación.
    if (!notification.read) void markNotificationRead(notification.id).catch(() => undefined);
    const route = notificationRoute(notification);
    if (route) router.push(route as Href);
  };
  return (
    <Pressable accessibilityRole="button" onPress={openTarget} style={({ pressed }) => [styles.row, { borderBottomColor: palette.border }, pressed && styles.pressed]}>
      <View style={[styles.icon, { backgroundColor: palette.subtle }]}><Icon color={palette.text} size={22} /></View>
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: palette.text }, !notification.read && styles.unreadTitle]}>{notification.title}</Text>
          {!notification.read ? <View style={styles.dot} /> : null}
        </View>
        {notification.body ? <Text numberOfLines={3} style={[styles.body, { color: palette.textSecondary }]}>{notification.body}</Text> : null}
        <Text style={[styles.date, { color: palette.textSecondary }]}>{formatDate(notification.createdAt, locale)}</Text>
      </View>
    </Pressable>
  );
});

function useNotificationFeed() {
  const { user, role } = useAuth();
  const client = useQueryClient();
  const { markAllRead } = useNotifications();
  const key = useMemo(() => ['notifications', user?.id ?? 'guest'] as const, [user?.id]);
  const query = useQuery({ queryKey: [...key, role], queryFn: () => fetchNotifications(user?.id, role), enabled: Boolean(user) });
  const read = useMutation({ mutationFn: () => markNotificationsRead(user?.id, role), onSuccess: () => { markAllRead(); void client.invalidateQueries({ queryKey: key }); } });
  return { query, read };
}

/** Notificaciones sin leer según la lista del servidor (el contexto solo cuenta las que llegan en vivo). */
export function useUnreadNotificationCount() {
  const { query } = useNotificationFeed();
  return (query.data ?? []).filter((item) => !item.read).length;
}

/** Lista de notificaciones para la pestaña «Notificaciones» de la bandeja. */
export function NotificationFeed({ header, contentStyle, onScroll }: { header: ReactElement; contentStyle?: StyleProp<ViewStyle>; onScroll?: FlatListProps<AppNotification>['onScroll'] }) {
  const { palette } = useAppTheme();
  const copy = useCopy(feedCopy);
  const { t } = useI18n();
  const { query, read } = useNotificationFeed();
  const items = query.data ?? [];
  const hasUnread = items.some((item) => !item.read);
  const renderItem = useCallback<ListRenderItem<AppNotification>>(({ item }) => <NotificationFeedRow notification={item} palette={palette} />, [palette]);
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={contentStyle}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={(
        <>
          {header}
          {hasUnread ? (
            <Pressable accessibilityRole="button" onPress={() => read.mutate()} style={styles.markRead} hitSlop={8}>
              <Text style={[styles.markReadText, { color: palette.brandText }]}>{copy.markRead}</Text>
            </Pressable>
          ) : null}
        </>
      )}
      ListEmptyComponent={(
        <View style={styles.empty}>
          {query.isLoading ? <LoadingSkeleton variant="notification" label={t('loading')} /> : (
            <>
              <Text style={[styles.emptyTitle, { color: palette.textSecondary }]}>{query.isError ? copy.loadError : copy.caughtUp}</Text>
              {!query.isError ? <Text style={[styles.body, { color: palette.textSecondary }]}>{copy.caughtUpBody}</Text> : null}
            </>
          )}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.6 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 16, paddingVertical: 16, marginHorizontal: 24, borderBottomWidth: StyleSheet.hairlineWidth },
  icon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { flex: 1, minWidth: 0, ...textSize.md, fontFamily: fontFamily.regular },
  unreadTitle: { fontFamily: fontFamily.semibold },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand, marginTop: 6 },
  body: { ...textSize.sm, fontFamily: fontFamily.regular },
  date: { ...textSize.xs, fontFamily: fontFamily.regular },
  markRead: { alignSelf: 'flex-end', paddingHorizontal: 24, paddingVertical: 8 },
  markReadText: { ...textSize.sm, fontFamily: fontFamily.semibold },
  empty: { paddingHorizontal: 24, paddingTop: 24, gap: 6 },
  emptyTitle: { ...textSize.xl, fontFamily: fontFamily.regular },
});
