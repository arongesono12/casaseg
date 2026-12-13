import { NativeTabs } from 'expo-router/native-tabs';
import { StyleSheet, View } from 'react-native';

import { SideRail } from '@/components/side-rail';
import { colors, fontFamily, textSize } from '@/constants/theme';
import { useTabsLayout } from '@/hooks/use-tabs-layout';
import { useAuth } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';
import { useNotifications } from '@/providers/notification-context';
import { useAppTheme } from '@/providers/theme-context';

export default function TabsLayout() {
  const { t } = useI18n();
  const { hasSideRail } = useTabsLayout();
  const { palette, resolvedMode } = useAppTheme();
  const { messageUnreadCount } = useNotifications();
  const { isAuthenticated } = useAuth();
  const messageBadge = isAuthenticated && messageUnreadCount > 0
    ? (messageUnreadCount > 99 ? '99+' : String(messageUnreadCount))
    : null;

  return (
    // El navegador es siempre el mismo: al girar solo cambia el menú y no se pierde el estado.
    <View style={styles.row}>
      {hasSideRail ? <SideRail /> : null}
      <View style={styles.content}>
    <NativeTabs
      hidden={hasSideRail}
      backBehavior="history"
      backgroundColor={process.env.EXPO_OS === 'ios' ? undefined : palette.surface}
      badgeBackgroundColor={colors.error}
      badgeTextColor="white"
      blurEffect={resolvedMode === 'dark' ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'}
      disableTransparentOnScrollEdge={false}
      iconColor={{ default: palette.muted, selected: palette.brandIcon }}
      // Sin píldora de selección: como en la referencia, la pestaña activa solo cambia de color.
      indicatorColor="transparent"
      labelStyle={{
        default: { color: palette.textSecondary, fontSize: textSize.xs.fontSize, fontFamily: fontFamily.regular },
        // Como en las apps del sistema, la pestaña activa se distingue por color, no por grosor.
        selected: { color: palette.brandText, fontSize: textSize.xs.fontSize, fontFamily: fontFamily.medium },
      }}
      labelVisibilityMode="labeled"
      minimizeBehavior="never"
      rippleColor={`${colors.brand}20`}
      shadowColor={palette.border}
      tintColor={palette.brandIcon}
    >
      <NativeTabs.Trigger name="explore">
        <NativeTabs.Trigger.Icon
          src={{ default: require('../../../assets/icons/hugeicons/explore.png'), selected: require('../../../assets/icons/hugeicons/explore-selected.png') }}
          renderingMode="template"
        />
        <NativeTabs.Trigger.Label>{t('homeTab')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="saved">
        <NativeTabs.Trigger.Icon
          src={{ default: require('../../../assets/icons/hugeicons/saved.png'), selected: require('../../../assets/icons/hugeicons/saved-selected.png') }}
          renderingMode="template"
        />
        <NativeTabs.Trigger.Label>{t('saved')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="visits">
        <NativeTabs.Trigger.Icon
          src={{ default: require('../../../assets/icons/hugeicons/visits.png'), selected: require('../../../assets/icons/hugeicons/visits-selected.png') }}
          renderingMode="template"
        />
        <NativeTabs.Trigger.Label>{t('visitsTab')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="messages">
        <NativeTabs.Trigger.Icon
          src={{ default: require('../../../assets/icons/hugeicons/messages.png'), selected: require('../../../assets/icons/hugeicons/messages-selected.png') }}
          renderingMode="template"
        />
        <NativeTabs.Trigger.Label>{t('messages')}</NativeTabs.Trigger.Label>
        {messageBadge ? <NativeTabs.Trigger.Badge>{messageBadge}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Icon
          src={{ default: require('../../../assets/icons/hugeicons/profile.png'), selected: require('../../../assets/icons/hugeicons/profile-selected.png') }}
          renderingMode="template"
        />
        <NativeTabs.Trigger.Label>{isAuthenticated ? t('profile') : t('accessShort')}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  content: { flex: 1, minWidth: 0 },
});
