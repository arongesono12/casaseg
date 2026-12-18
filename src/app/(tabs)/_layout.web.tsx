import { Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SideRail } from '@/components/side-rail';
import { Calendar, Compass, Heart, MessageCircle, UserRound } from '@/components/ui/icons';
import { colors, fontFamily, textSize } from '@/constants/theme';
import { useTabsLayout } from '@/hooks/use-tabs-layout';
import { useAuth } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';
import { useNotifications } from '@/providers/notification-context';
import { useAppTheme } from '@/providers/theme-context';

export default function WebTabsLayout() {
  const { t } = useI18n();
  const { hasSideRail } = useTabsLayout();
  const { palette } = useAppTheme();
  const { messageUnreadCount } = useNotifications();
  const { isAuthenticated } = useAuth();

  return (
    // El navegador es siempre el mismo: al girar solo cambia el menú y no se pierde el estado.
    <View style={styles.row}>
      {hasSideRail ? <SideRail /> : null}
      <View style={styles.content}>
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: palette.textSecondary,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: { ...textSize.xs, fontFamily: fontFamily.medium },
        tabBarHideOnKeyboard: true,
        tabBarStyle: hasSideRail ? { display: 'none' } : {
          height: 'auto',
          minHeight: 60,
          paddingTop: 6,
          paddingBottom: 6,
          backgroundColor: palette.surface,
          borderTopWidth: 1,
          borderColor: palette.border,
          boxShadow: 'none',
        },
        sceneStyle: { backgroundColor: palette.background },
      }}
    >
      <Tabs.Screen name="explore" options={{ title: t('homeTab'), tabBarIcon: ({ color }) => <Compass color={color} size={23} /> }} />
      <Tabs.Screen name="saved" options={{ title: t('saved'), tabBarIcon: ({ color }) => <Heart color={color} size={23} /> }} />
      <Tabs.Screen name="visits" options={{ title: t('visitsTab'), tabBarIcon: ({ color }) => <Calendar color={color} size={23} /> }} />
      <Tabs.Screen name="messages" options={{ title: t('messages'), tabBarBadge: isAuthenticated && messageUnreadCount > 0 ? messageUnreadCount : undefined, tabBarBadgeStyle: { backgroundColor: colors.error, color: 'white' }, tabBarIcon: ({ color }) => <MessageCircle color={color} size={23} /> }} />
      <Tabs.Screen name="profile" options={{ title: isAuthenticated ? t('profile') : t('accessShort'), tabBarIcon: ({ color }) => <UserRound color={color} size={23} /> }} />
    </Tabs>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  content: { flex: 1, minWidth: 0 },
});
