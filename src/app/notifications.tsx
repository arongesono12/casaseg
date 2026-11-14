import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { router, type Href } from 'expo-router';
import { memo, useCallback, useMemo } from 'react';
import { Platform, FlatList, Pressable, StyleSheet, Text, View, type ListRenderItem } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { HeroStatusBar, useHeroScroll } from '@/components/hero-status-bar';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { Bell, Calendar, CheckCircle2, FileText, Home, MessageCircle } from '@/components/ui/icons';
import { HeroBadge, PremiumHero } from '@/components/ui/premium';
import { brand, cardShadow, colors, fontFamily, premiumScreenGradient, radius, textSize, withAlpha, type AppPalette } from '@/constants/theme';
import { notificationRoute } from '@/features/notifications/notification-route';
import { fetchNotifications, markNotificationRead, markNotificationsRead, type AppNotification } from '@/features/notifications/notifications.api';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useNotifications } from '@/providers/notification-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatDate } from '@/utils/formatters';

const notificationsCopy = defineCopy({
  es: { subtitle: 'Mensajes, visitas y novedades de tu cuenta.' },
  fr: { subtitle: 'Messages, visites et nouveautés de votre compte.' },
  en: { subtitle: 'Messages, visits and updates on your account.' },
});

const NotificationRow = memo(function NotificationRow({ notification, palette }: { notification: AppNotification; palette: AppPalette }) {
  const kind = notification.type?.toLowerCase() ?? '';
  const Icon = kind.includes('contract') ? FileText : kind.includes('visit') ? Calendar : notification.conversationId ? MessageCircle : notification.propertyId ? Home : Bell;
  const tone = kind.includes('visit') ? colors.brand : notification.propertyId ? colors.success : colors.brand;
  const openTarget = () => {
    // Si falla, la notificación sigue sin leer en la lista y se puede reintentar: no debe bloquear la navegación.
    if (!notification.read) void markNotificationRead(notification.id).catch(() => undefined);
    const route = notificationRoute(notification);
    if (route) router.push(route as Href);
  };
  return <Pressable accessibilityRole="button" onPress={openTarget} style={[styles.item, { backgroundColor: palette.surface, borderColor: palette.border }]}><View style={[styles.iconTile, { backgroundColor: withAlpha(tone, 0.12) }]}><Icon color={tone} size={20} /></View><View style={styles.copy}><View style={styles.titleRow}><Text style={[styles.itemTitle, { color: palette.text }]}>{notification.title}</Text>{!notification.read ? <View style={styles.dot} /> : null}</View><Text style={[styles.body, { color: palette.textSecondary }]}>{notification.body}</Text>{notification.actorName ? <Text style={[styles.date, { color: palette.textSecondary }]}>Realizado por {notification.actorName} · {notification.actorRole ?? 'sistema'}</Text> : null}<Text style={[styles.date, { color: palette.textSecondary }]}>{formatDate(notification.createdAt)}</Text></View></Pressable>;
});

function NotificationSeparator() {
  return <View style={styles.separator} />;
}

export default function NotificationsScreen() {
  const { user, role } = useAuth();
  const { palette, resolvedMode } = useAppTheme();
  const { t } = useI18n();
  const client = useQueryClient();
  const { markAllRead, requestPushPermission, pushToken } = useNotifications();
  const copy = useCopy(notificationsCopy);
  const insets = useSafeAreaInsets();
  const { pastHero, onHeroLayout, onScroll } = useHeroScroll();
  const key = useMemo(() => ['notifications', user?.id ?? 'guest'] as const, [user?.id]);
  const notifications = useQuery({ queryKey: [...key, role], queryFn: () => fetchNotifications(user?.id, role), enabled: Boolean(user) });
  const read = useMutation({ mutationFn: () => markNotificationsRead(user?.id, role), onSuccess: () => { markAllRead(); void client.invalidateQueries({ queryKey: key }); } });
  const renderNotification = useCallback<ListRenderItem<AppNotification>>(
    ({ item }) => <NotificationRow notification={item} palette={palette} />,
    [palette],
  );

  const listHeader = (
    <View style={styles.headerBlock}>
      <View onLayout={onHeroLayout}>
        <PremiumHero
          title={t('notifications')}
          description={copy.subtitle}
          icon={Bell}
          bleed={{ topInset: Platform.OS === 'ios' ? 0 : insets.top, onBack: () => router.back(), backLabel: t('back') }}
          accessory={(
            <Pressable accessibilityRole="button" accessibilityLabel={t('markRead')} hitSlop={8} onPress={() => read.mutate()} style={{ maxWidth: '100%' }}>
              <HeroBadge label={t('markRead')} icon={CheckCircle2} />
            </Pressable>
          )}
        />
      </View>
      <Pressable accessibilityRole="button" onPress={() => void requestPushPermission()} style={[styles.push, { backgroundColor: palette.surface, borderColor: palette.border }]}><Bell color={palette.brandIcon} size={21} /><Text style={[styles.pushText, { color: palette.text }]}>{pushToken ? t('pushEnabled') : t('enablePush')}</Text><View style={[styles.pushSwitch, { backgroundColor: pushToken ? colors.brand : palette.subtle }]}><View style={[styles.pushThumb, pushToken && styles.pushThumbOn]} /></View></Pressable>
    </View>
  );

  return (
    <SafeAreaView edges={Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
      <LinearGradient colors={resolvedMode === 'dark' ? [brand.dark.background, brand.dark.surface] : premiumScreenGradient} locations={resolvedMode === 'dark' ? [0, 1] : [0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <HeroStatusBar pastHero={pastHero} />
      <FlatList data={notifications.data ?? []} keyExtractor={(item) => item.id} ListHeaderComponent={listHeader} contentContainerStyle={[styles.list, { paddingBottom: 16 + insets.bottom }]} renderItem={renderNotification} ItemSeparatorComponent={NotificationSeparator} onScroll={onScroll} scrollEventThrottle={16} />
      {Platform.OS !== 'ios' && pastHero && <StatusBarScrim />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  headerBlock: { marginHorizontal: -16, marginBottom: 16, gap: 16 },
  push: { marginHorizontal: 16, minHeight: 54, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10, boxShadow: cardShadow },
  pushText: { flex: 1, minWidth: 0, fontFamily: fontFamily.semibold, ...textSize.sm },
  pushSwitch: { width: 38, height: 22, borderRadius: 11, padding: 3, justifyContent: 'center' },
  pushThumb: { width: 16, height: 16, borderRadius: 8, backgroundColor: colors.surface, boxShadow: '0 1px 4px rgba(13,46,73,0.18)' },
  pushThumbOn: { alignSelf: 'flex-end' },
  list: { paddingHorizontal: 16 },
  separator: { height: 8 },
  item: { minHeight: 64, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 11, boxShadow: cardShadow },
  iconTile: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.brand, marginTop: 5 },
  copy: { flex: 1, minWidth: 0, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  itemTitle: { flex: 1, minWidth: 0, ...textSize.md, fontFamily: fontFamily.bold },
  body: { fontFamily: fontFamily.regular, ...textSize.sm },
  date: { fontFamily: fontFamily.regular, ...textSize.xs },
});
