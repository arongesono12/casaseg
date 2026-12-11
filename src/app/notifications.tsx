import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { HeroStatusBar, useHeroScroll } from '@/components/hero-status-bar';
import { NotificationFeed } from '@/components/notifications/notification-feed';
import { StatusBarScrim } from '@/components/status-bar-scrim';
import { ArrowLeft, Bell } from '@/components/ui/icons';
import { LargeTitle } from '@/components/ui/premium';
import { colors, fontFamily, textSize } from '@/constants/theme';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useNotifications } from '@/providers/notification-context';
import { useAppTheme } from '@/providers/theme-context';

const notificationsCopy = defineCopy({
  es: { subtitle: 'Mensajes, visitas y novedades de tu cuenta.' },
  fr: { subtitle: 'Messages, visites et nouveautés de votre compte.' },
  en: { subtitle: 'Messages, visits and updates on your account.' },
});

/** Misma lista plana que la pestaña «Notificaciones» de la bandeja, con el aviso push encima. */
export default function NotificationsScreen() {
  const { palette } = useAppTheme();
  const { t } = useI18n();
  const { requestPushPermission, pushToken } = useNotifications();
  const copy = useCopy(notificationsCopy);
  const insets = useSafeAreaInsets();
  const { pastHero, onHeroLayout, onScroll } = useHeroScroll();

  const header = (
    <View style={[styles.header, { paddingTop: (Platform.OS === 'ios' ? 0 : insets.top) + 8 }]} onLayout={onHeroLayout}>
      <LargeTitle
        title={t('notifications')}
        description={copy.subtitle}
        leading={(
          <Pressable accessibilityRole="button" accessibilityLabel={t('back')} hitSlop={8} onPress={() => router.back()} style={styles.back}>
            <ArrowLeft color={palette.text} size={22} />
          </Pressable>
        )}
      />
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: Boolean(pushToken) }}
        onPress={() => void requestPushPermission()}
        style={[styles.push, { borderBottomColor: palette.border }]}
      >
        <Bell color={palette.text} size={24} strokeWidth={1.6} />
        <Text style={[styles.pushText, { color: palette.text }]}>{pushToken ? t('pushEnabled') : t('enablePush')}</Text>
        <View style={[styles.pushSwitch, { backgroundColor: pushToken ? palette.brandIcon : palette.subtle }]}>
          <View style={[styles.pushThumb, pushToken && styles.pushThumbOn]} />
        </View>
      </Pressable>
    </View>
  );

  return (
    <SafeAreaView edges={Platform.OS === 'ios' ? ['top', 'left', 'right'] : ['left', 'right']} style={[styles.safe, { backgroundColor: palette.background }]}>
      <HeroStatusBar pastHero={pastHero} />
      <NotificationFeed header={header} onScroll={onScroll} contentStyle={[styles.list, { paddingBottom: 16 + insets.bottom }]} />
      {Platform.OS !== 'ios' && pastHero && <StatusBarScrim />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  header: { paddingHorizontal: 24, gap: 8 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  push: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  pushText: { flex: 1, minWidth: 0, fontFamily: fontFamily.regular, ...textSize.md },
  pushSwitch: { width: 44, height: 26, borderRadius: 13, padding: 3, justifyContent: 'center' },
  pushThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.surface, boxShadow: '0 1px 4px rgba(0,0,0,0.2)' },
  pushThumbOn: { alignSelf: 'flex-end' },
});
