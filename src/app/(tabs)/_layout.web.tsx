import { Tabs } from 'expo-router';

import { Compass, Heart, MessageCircle, UserRound } from '@/components/ui/icons';
import { colors, fontFamily, textSize } from '@/constants/theme';
import { useAuth } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';
import { useNotifications } from '@/providers/notification-context';
import { useAppTheme } from '@/providers/theme-context';

export default function WebTabsLayout() {
  const { t } = useI18n();
  const { palette } = useAppTheme();
  const { messageUnreadCount } = useNotifications();
  const { isAuthenticated } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: palette.textSecondary,
        tabBarLabelStyle: { ...textSize.xs, fontFamily: fontFamily.semibold },
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          height: 'auto',
          minHeight: 72,
          paddingTop: 9,
          paddingBottom: 9,
          backgroundColor: palette.surface,
          borderTopWidth: 1,
          borderColor: palette.border,
          boxShadow: '0 -7px 20px rgba(17,59,94,0.10)',
        },
        sceneStyle: { backgroundColor: palette.background },
      }}
    >
      <Tabs.Screen name="explore" options={{ title: t('homeTab'), tabBarIcon: ({ color }) => <Compass color={color} size={23} /> }} />
      <Tabs.Screen name="saved" options={{ title: t('saved'), tabBarIcon: ({ color, focused }) => <Heart color={color} fill={focused ? colors.brand : 'transparent'} size={23} /> }} />
      <Tabs.Screen name="messages" options={{ title: t('messages'), tabBarBadge: isAuthenticated && messageUnreadCount > 0 ? messageUnreadCount : undefined, tabBarBadgeStyle: { backgroundColor: colors.error, color: 'white' }, tabBarIcon: ({ color, focused }) => <MessageCircle color={color} fill={focused ? colors.brand : 'transparent'} size={23} /> }} />
      <Tabs.Screen name="profile" options={{ title: isAuthenticated ? t('profile') : t('accessShort'), tabBarIcon: ({ color, focused }) => <UserRound color={color} fill={focused ? colors.brand : 'transparent'} size={23} /> }} />
    </Tabs>
  );
}
