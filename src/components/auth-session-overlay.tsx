import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { CasasegLogo } from '@/components/ui/casaseg-logo';
import { radius, typography } from '@/constants/theme';
import { useAppTheme } from '@/providers/theme-context';

const FADE_IN_MS = 220;
const FADE_OUT_MS = 160;
const BREATH_MS = 1100;
const TRACK_WIDTH = 128;
const BAR_WIDTH = 44;
const SWEEP_MS = 1150;

type Props = {
  visible: boolean;
  title: string;
  detail: string;
};

/**
 * Capa de transición mientras Google o Apple abren la sesión.
 *
 * Tras elegir la cuenta, Clerk todavía crea la sesión y la activa: sin esta
 * capa la pantalla de acceso se quedaba quieta unos segundos y luego saltaba
 * a la app. Cubre la pantalla con el fondo del tema, el logo «respirando» y una
 * barra indeterminada con el color de marca; se desvanece si el acceso se
 * cancela. Con «Reducir movimiento» se muestra sin animaciones.
 */
export function AuthSessionOverlay({ visible, title, detail }: Props) {
  const { palette } = useAppTheme();
  const reduceMotion = useReducedMotion();
  // Sigue montada tras `visible = false` solo lo que dura el fundido de salida.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const shown = mounted && (visible || !reduceMotion);
  const opacity = useSharedValue(0);
  const breath = useSharedValue(0);
  const sweep = useSharedValue(0);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      opacity.value = reduceMotion ? 1 : withTiming(1, { duration: FADE_IN_MS, easing: Easing.out(Easing.cubic) });
    } else if (reduceMotion) {
      opacity.value = 0;
    } else {
      opacity.value = withTiming(0, { duration: FADE_OUT_MS, easing: Easing.in(Easing.quad) }, (finished) => {
        if (finished) runOnJS(setMounted)(false);
      });
    }
  }, [mounted, opacity, reduceMotion, visible]);

  useEffect(() => {
    if (!mounted || reduceMotion) return;
    const curve = Easing.inOut(Easing.sin);
    breath.value = withRepeat(withSequence(
      withTiming(1, { duration: BREATH_MS, easing: curve }),
      withTiming(0, { duration: BREATH_MS, easing: curve }),
    ), -1);
    sweep.value = withRepeat(withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.cubic) }), -1);
    return () => {
      cancelAnimation(breath);
      cancelAnimation(sweep);
      breath.value = 0;
      sweep.value = 0;
    };
  }, [breath, mounted, reduceMotion, sweep]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const logo = useAnimatedStyle(() => ({
    opacity: 0.82 + breath.value * 0.18,
    transform: [{ scale: 1 + breath.value * 0.05 }],
  }));
  const bar = useAnimatedStyle(() => ({
    transform: [{ translateX: -BAR_WIDTH + sweep.value * (TRACK_WIDTH + BAR_WIDTH) }],
  }));

  if (!shown) return null;

  return (
    <Animated.View
      accessibilityLabel={`${title}. ${detail}`}
      accessibilityLiveRegion="polite"
      accessibilityRole="progressbar"
      accessibilityState={{ busy: true }}
      accessibilityViewIsModal
      accessible
      pointerEvents={visible ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: palette.background }, fade]}
    >
      <View style={styles.content}>
        <Animated.View style={logo}>
          <CasasegLogo width={72} height={60} />
        </Animated.View>
        <View style={styles.copy}>
          <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
          <Text style={[styles.detail, { color: palette.textSecondary }]}>{detail}</Text>
        </View>
        <View style={[styles.track, { backgroundColor: palette.brandSoft }]}>
          <Animated.View
            style={[
              styles.bar,
              { backgroundColor: palette.brand },
              reduceMotion ? styles.barStatic : bar,
            ]}
          />
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { zIndex: 10, alignItems: 'center', justifyContent: 'center' },
  content: { alignItems: 'center', gap: 20, paddingHorizontal: 32 },
  copy: { alignItems: 'center', gap: 6 },
  title: { ...typography.heading, textAlign: 'center' },
  detail: { ...typography.body, textAlign: 'center' },
  track: { width: TRACK_WIDTH, height: 3, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { width: BAR_WIDTH, height: 3, borderRadius: radius.pill },
  barStatic: { width: TRACK_WIDTH * 0.5, marginLeft: TRACK_WIDTH * 0.25 },
});
