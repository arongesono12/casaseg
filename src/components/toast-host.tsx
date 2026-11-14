import { useEffect, useId, useLayoutEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, X } from '@/components/ui/icons';
import { colors, fontFamily, radius, textSize } from '@/constants/theme';
import { defineCopy, useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { useToastStore } from '@/stores/toast-store';

const toastCopy = defineCopy({ es: { close: 'Cerrar aviso' }, fr: { close: 'Fermer le message' }, en: { close: 'Dismiss message' } });

/** Only the uppermost host renders: native modals need their own overlay. */
export function ToastHost({ priority = 0 }: { priority?: number }) {
  const hostId = useId();
  const toast = useToastStore((state) => state.toast);
  const activeHostId = useToastStore((state) => state.activeHostId);
  const { palette } = useAppTheme();
  const copy = useCopy(toastCopy);
  const insets = useSafeAreaInsets();
  const [translateY] = useState(() => new Animated.Value(-120));
  const [opacity] = useState(() => new Animated.Value(0));
  const [reducedMotion, setReducedMotion] = useState(false);
  const active = activeHostId === hostId;

  useEffect(() => {
    const store = useToastStore.getState();
    store.registerHost(hostId, priority);
    return () => store.unregisterHost(hostId);
  }, [hostId, priority]);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (mounted) setReducedMotion(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => { mounted = false; subscription.remove(); };
  }, []);
  useLayoutEffect(() => {
    if (!toast || !active) return;
    const remaining = toast.expiresAt - Date.now();
    if (remaining <= 0) { useToastStore.getState().dismiss(toast.id); return; }
    const nativeDriver = Platform.OS !== 'web';
    translateY.setValue(reducedMotion ? 0 : -120);
    opacity.setValue(0);
    const entrance = Animated.parallel([
      Animated.timing(translateY, { toValue: 0, duration: reducedMotion ? 0 : 240, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }),
      Animated.timing(opacity, { toValue: 1, duration: reducedMotion ? 0 : 180, useNativeDriver: nativeDriver }),
    ]);
    entrance.start();
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(toast.message);
    const exit = Animated.parallel([
      Animated.timing(translateY, { toValue: reducedMotion ? 0 : -120, duration: reducedMotion ? 0 : 180, useNativeDriver: nativeDriver }),
      Animated.timing(opacity, { toValue: 0, duration: reducedMotion ? 0 : 180, useNativeDriver: nativeDriver }),
    ]);
    const timer = setTimeout(() => exit.start(({ finished }) => { if (finished) useToastStore.getState().dismiss(toast.id); }), remaining);
    return () => { clearTimeout(timer); entrance.stop(); exit.stop(); };
  }, [active, toast, opacity, translateY, reducedMotion]);

  if (!toast || !active) return null;
  return <View pointerEvents="box-none" style={[styles.overlay, { top: insets.top + 8, left: insets.left + 16, right: insets.right + 16 }]}>
    <Animated.View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.toast, { backgroundColor: palette.surface, borderColor: palette.border, opacity, transform: [{ translateY }] }]}>
      <CheckCircle2 color={colors.success} size={20} />
      <Text style={[styles.message, { color: palette.text }]}>{toast.message}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={copy.close} onPress={() => useToastStore.getState().dismiss(toast.id)} hitSlop={6} style={styles.close}><X color={palette.textSecondary} size={16} /></Pressable>
    </Animated.View>
  </View>;
}
const styles = StyleSheet.create({
  overlay: { position: 'absolute', zIndex: 1000, elevation: 1000, alignItems: 'center' },
  toast: { width: '100%', maxWidth: 480, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingLeft: 12, paddingRight: 6, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8, boxShadow: '0 4px 18px rgba(0,0,0,0.16)' },
  message: { flex: 1, minWidth: 0, ...textSize.sm, fontFamily: fontFamily.medium },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
