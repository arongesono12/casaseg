import { isExpoGo } from '@/lib/execution-environment';
import { type Href, router } from 'expo-router';
import { notificationRoute } from '@/features/notifications/notification-route';
import { type PropsWithChildren, useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { registerPushDevice } from '@/features/notifications/push-notifications';
import { useQuery } from '@tanstack/react-query';
import { fetchConversations } from '@/features/messaging/messaging.api';
import { conversationKeys, useConversationSummaryRealtime } from '@/features/messaging/use-messaging-realtime';
import { usePresenceHeartbeat } from '@/features/messaging/presence';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useProfileId } from '@/features/auth/use-profile-id';
import { useAuth } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';
import { NotificationContext } from '@/providers/notification-context';

function canLoadNativeNotifications() {
  return Platform.OS !== 'web' && !isExpoGo;
}

const UNREAD_REFRESH_MS = 20_000;

export function NotificationProvider({ children }: PropsWithChildren) {
  const { user, isAuthenticated } = useAuth();
  const { t } = useI18n();
  const [unreadCount, setUnreadCount] = useState(0);
  const [pushToken, setPushToken] = useState<string>();
  const conversations = useQuery({
    queryKey: conversationKeys.list(user?.id ?? 'anonymous'),
    queryFn: fetchConversations,
    enabled: isAuthenticated && Boolean(user),
    // Respaldo del tiempo real: si el socket se cae (el token de Clerk caduca
    // cada minuto), el contador de no leídos se sigue actualizando.
    refetchInterval: UNREAD_REFRESH_MS,
  });
  const profileId = useProfileId();
  useConversationSummaryRealtime(user?.id, profileId);
  // Misma señal de presencia que la web: el servidor la usa para avisar por correo a quien no está conectado.
  usePresenceHeartbeat(isAuthenticated && isSupabaseConfigured && Boolean(profileId));
  const messageUnreadCount = isAuthenticated
    ? (conversations.data ?? []).reduce((total, conversation) => total + conversation.unreadCount, 0)
    : 0;

  // Al cerrar sesión se descarta el estado de la cuenta anterior. Se ajusta
  // durante el render (patrón recomendado por React) en lugar de en un efecto,
  // que pintaba primero el contador viejo y luego forzaba un segundo render.
  const [wasAuthenticated, setWasAuthenticated] = useState(isAuthenticated);
  if (wasAuthenticated !== isAuthenticated) {
    setWasAuthenticated(isAuthenticated);
    if (!isAuthenticated) {
      setUnreadCount(0);
      setPushToken(undefined);
    }
  }
  useEffect(() => {
    if (!canLoadNativeNotifications()) return;
    let subscription: { remove: () => void } | undefined;
    let active = true;

    void import('expo-notifications').then((Notifications) => {
      if (!active) return;
      Notifications.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: true }) });
      subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        // Misma resolución que la bandeja de notificaciones: chat, vivienda o el
        // `link` de los avisos de pago que envía send-push-notification.
        const data = response.notification.request.content.data ?? {};
        const texto = (valor: unknown) => (typeof valor === 'string' ? valor : undefined);
        const route = notificationRoute({ conversationId: texto(data.conversationId), propertyId: texto(data.propertyId), link: texto(data.link) });
        if (route) router.push(route as Href);
      });
    });

    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);
  const requestPushPermission = useCallback(async () => {
    try {
      setPushToken(await registerPushDevice());
    } catch (error) {
      Alert.alert(
        t('pushEnableFailed'),
        error instanceof Error ? error.message : t('pushEnableRetry'),
      );
    }
  }, [t]);
  const value = useMemo(() => ({ unreadCount, messageUnreadCount, pushToken, requestPushPermission, markAllRead: () => setUnreadCount(0), incrementUnread: () => { if (isAuthenticated) setUnreadCount((count) => count + 1); } }), [isAuthenticated, messageUnreadCount, pushToken, requestPushPermission, unreadCount]);
  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}
