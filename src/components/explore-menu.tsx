import { usePathname, useRouter, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Building2, Calendar, CreditCard, FileText, HelpCircle, LogOut, Mail, Settings, X } from '@/components/ui/icons';
import type { IconComponent } from '@/components/ui/premium';
import { UserAvatar } from '@/components/user-avatar';
import { fontFamily, radius, textSize } from '@/constants/theme';
import { pressRipple } from '@/lib/press-feedback';
import { canAccessOwnerPanel } from '@/lib/access-control';
import { useAuth } from '@/providers/auth-context';
import { defineCopy, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

const menuCopy = defineCopy({
  es: { visits: 'Mis visitas', help: 'Ayuda', contact: 'Contacto', failed: 'No pudimos cerrar la sesión. Inténtalo de nuevo.' },
  fr: { visits: 'Mes visites', help: 'Aide', contact: 'Contact', failed: 'Impossible de vous déconnecter. Réessayez.' },
  en: { visits: 'My visits', help: 'Help', contact: 'Contact', failed: 'Could not sign out. Please try again.' },
});

type MenuItem = { label: string; path: Href; icon: IconComponent };
export function ExploreMenu({ onClose, visible }: { onClose: () => void; visible: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const { width } = useWindowDimensions();
  const { user, role, isAuthenticated, signOut } = useAuth();
  const { t } = useI18n();
  const labels = useCopy(menuCopy);
  const { palette } = useAppTheme();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const panelWidth = Math.min(width * 0.86, 360);
  const [slide] = useState(() => new Animated.Value(-panelWidth));
  useEffect(() => {
    if (!visible) return;
    slide.setValue(-panelWidth);
    const animation = Animated.timing(slide, { toValue: 0, duration: 220, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [visible, panelWidth, slide]);
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => gesture.dx < -15 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 2,
    onPanResponderMove: (_, gesture) => slide.setValue(Math.min(0, gesture.dx)),
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dx < -60 || gesture.vx < -0.7) onClose();
      else Animated.spring(slide, { toValue: 0, useNativeDriver: true }).start();
    },
    onPanResponderTerminate: () => Animated.spring(slide, { toValue: 0, useNativeDriver: true }).start(),
  });
  const navigate = (path: Href) => { onClose(); router.navigate(path); };
  const primary: MenuItem[] = isAuthenticated ? [
    ...(canAccessOwnerPanel(role) ? [{ label: t('ownerPanel'), path: '/owner' as Href, icon: Building2 }] : []),
    { label: labels.visits, path: '/visits', icon: Calendar },
    { label: t('contracts'), path: '/owner/contracts', icon: FileText },
    { label: t('payments'), path: '/owner/payments', icon: CreditCard },
  ] : [];
  const secondary: MenuItem[] = [
    { label: labels.help, path: '/legal/help', icon: HelpCircle },
    { label: labels.contact, path: '/contact', icon: Mail },
  ];
  const row = ({ label, path, icon: Icon }: MenuItem) => {
    const selected = pathname === String(path).replace('/(tabs)', '');
    return <Pressable key={String(path)} accessibilityRole="button" accessibilityState={{ selected }} android_ripple={pressRipple} onPress={() => navigate(path)} style={({ pressed }) => [styles.row, { backgroundColor: selected ? palette.brandSoft : pressed ? palette.subtle : 'transparent' }]}>
      <Icon color={selected ? palette.brandIcon : palette.textSecondary} size={19} />
      <Text style={[styles.rowLabel, { color: selected ? palette.brandText : palette.text }]}>{label}</Text>
    </Pressable>;
  };
  return <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
    <View style={styles.overlay}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={onClose} style={styles.backdrop} />
      <Animated.View {...pan.panHandlers} style={[styles.drawer, { width: panelWidth, backgroundColor: palette.background, transform: [{ translateX: slide }] }]}>
        <SafeAreaView edges={['top', 'bottom', 'left']} style={styles.safe} accessibilityViewIsModal>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={[styles.title, { color: palette.text }]}>{t('menu')}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={onClose} style={styles.close}><X color={palette.text} size={21} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content}>
            {user ? <View style={[styles.account, { borderBottomColor: palette.border }]}>
              <UserAvatar name={user.name} uri={user.avatar} size={40} />
              <View style={styles.accountCopy}>
                <Text numberOfLines={1} style={[styles.rowLabel, { color: palette.text }]}>{user.name}</Text>
                <Text numberOfLines={1} style={[styles.detail, { color: palette.textSecondary }]}>{user.email}</Text>
              </View>
            </View> : null}
            {primary.length ? <View>{primary.map(row)}</View> : null}
            {primary.length ? <View style={[styles.separator, { backgroundColor: palette.border }]} /> : null}
            {row({ label: t('settings'), path: '/settings', icon: Settings })}
            <View style={[styles.separator, { backgroundColor: palette.border }]} />
            <View>{secondary.map(row)}</View>
          </ScrollView>
          {isAuthenticated ? <View style={[styles.footer, { borderTopColor: palette.border }]}>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={() => { setBusy(true); setFailed(false); void signOut().then(onClose).catch(() => setFailed(true)).finally(() => setBusy(false)); }} style={styles.row}>
              <LogOut color={palette.errorText} size={19} /><Text style={[styles.rowLabel, { color: palette.errorText }]}>{t('signOut')}</Text>
            </Pressable>
            {failed ? <Text accessibilityRole="alert" style={[styles.detail, { color: palette.errorText }]}>{labels.failed}</Text> : null}
          </View> : null}
        </SafeAreaView>
      </Animated.View>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'flex-start' },
  backdrop: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.45)' },
  drawer: { height: '100%', boxShadow: '6px 0 24px rgba(0,0,0,0.15)' },
  safe: { flex: 1 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 20, paddingRight: 12, paddingVertical: 8 },
  title: { ...textSize.lg, fontFamily: fontFamily.bold },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 12, gap: 12, paddingBottom: 16 },
  separator: { height: StyleSheet.hairlineWidth, marginHorizontal: 12 },
  account: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingTop: 4, paddingBottom: 18, borderBottomWidth: StyleSheet.hairlineWidth },
  accountCopy: { flex: 1, minWidth: 0, gap: 3 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radius.md },
  rowLabel: { flexShrink: 1, ...textSize.sm, fontFamily: fontFamily.semibold },
  detail: { ...textSize.xs, fontFamily: fontFamily.regular },
  footer: { padding: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
