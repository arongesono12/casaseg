import { router, useSegments } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CasasegLogo } from '@/components/ui/casaseg-logo';
import { Calendar, Compass, Heart, MessageCircle, UserRound } from '@/components/ui/icons';
import { colors, fontFamily, radius, textSize } from '@/constants/theme';
import { SIDE_RAIL_WIDTH } from '@/lib/window-size';
import { useAuth } from '@/providers/auth-context';
import { useI18n } from '@/providers/i18n-context';
import { useNotifications } from '@/providers/notification-context';
import { useAppTheme } from '@/providers/theme-context';

const TAB_KEYS = ['explore', 'saved', 'visits', 'messages', 'profile'] as const;
type TabKey = (typeof TAB_KEYS)[number];

const isTabKey = (value: string | undefined): value is TabKey => TAB_KEYS.some((key) => key === value);

/** Menú lateral de pantallas anchas: sustituye a la barra inferior del teléfono. */
export function SideRail() {
  const { t } = useI18n();
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { messageUnreadCount } = useNotifications();
  const { isAuthenticated } = useAuth();
  const segments: string[] = useSegments();
  const current = segments[0] === '(tabs)' ? segments[1] : undefined;
  // Al abrir una pantalla encima, la ruta ya no es una pestaña: se conserva la última.
  const [active, setActive] = useState<TabKey>('explore');
  if (isTabKey(current) && current !== active) setActive(current);

  const badge = isAuthenticated && messageUnreadCount > 0 ? (messageUnreadCount > 99 ? '99+' : String(messageUnreadCount)) : null;
  const items = [
    { key: 'explore', href: '/(tabs)/explore', label: t('homeTab'), icon: Compass },
    { key: 'saved', href: '/(tabs)/saved', label: t('saved'), icon: Heart },
    { key: 'visits', href: '/(tabs)/visits', label: t('visitsTab'), icon: Calendar },
    { key: 'messages', href: '/(tabs)/messages', label: t('messages'), icon: MessageCircle },
    { key: 'profile', href: '/(tabs)/profile', label: isAuthenticated ? t('profile') : t('accessShort'), icon: UserRound },
  ] as const;

  return (
    <View style={[styles.rail, { width: SIDE_RAIL_WIDTH + insets.left, paddingLeft: insets.left, backgroundColor: palette.surface, borderColor: palette.border }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
        <CasasegLogo width={44} />
        <View accessibilityRole="tablist" style={styles.items}>
          {items.map(({ key, href, label, icon: Icon }) => {
            const selected = key === active;
            const unread = key === 'messages' ? badge : null;
            return (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={unread ? `${label}, ${unread}` : label}
                onPress={() => router.navigate(href)}
                style={({ pressed }) => [styles.item, pressed && styles.pressed]}
              >
                <View style={[styles.icon, selected && { backgroundColor: palette.brandSoft }]}>
                  <Icon color={selected ? palette.brandIcon : palette.textSecondary} size={23} />
                  {unread ? <Text style={styles.badge}>{unread}</Text> : null}
                </View>
                <Text numberOfLines={1} style={[styles.label, { color: selected ? palette.brandText : palette.textSecondary }, selected && styles.labelSelected]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { borderRightWidth: StyleSheet.hairlineWidth },
  content: { flexGrow: 1, alignItems: 'center', gap: 24 },
  items: { alignSelf: 'stretch', gap: 8 },
  item: { minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4 },
  icon: { width: 56, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  label: { maxWidth: '100%', ...textSize.xs, fontFamily: fontFamily.regular, textAlign: 'center' },
  labelSelected: { fontFamily: fontFamily.semibold },
  badge: { position: 'absolute', top: -2, right: 4, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, overflow: 'hidden', backgroundColor: colors.error, color: 'white', ...textSize.xs, lineHeight: 18, includeFontPadding: false, textAlign: 'center', fontFamily: fontFamily.semibold },
  pressed: { opacity: 0.6 },
});
