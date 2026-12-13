import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { AppIcon } from '@/components/ui/icons';
import { useAppTheme } from '@/providers/theme-context';

export type ErrorIllustrationVariant = 'connection' | 'payment' | 'transaction' | 'general';

type Props = { variant: ErrorIllustrationVariant; icon?: AppIcon; width?: number };

const VIEW_W = 280;
const VIEW_H = 160;

/**
 * Misma ilustración que las pantallas de error de la web (Vite): suelo, chispas
 * y un motivo que flota. Solo se anima si el sistema no pide reducir el
 * movimiento, y el dibujo sale de la paleta para funcionar en modo oscuro.
 */
export function ErrorIllustration({ variant, icon: Icon, width = 280 }: Props) {
  const { palette } = useAppTheme();
  const reduceMotion = useReducedMotion();
  const float = useSharedValue(0);
  const pulse = useSharedValue(0.55);

  useEffect(() => {
    if (reduceMotion) return;
    const ease = Easing.inOut(Easing.sin);
    float.value = withRepeat(withTiming(-5, { duration: 2000, easing: ease }), -1, true);
    pulse.value = withRepeat(withTiming(1, { duration: 2000, easing: ease }), -1, true);
  }, [float, pulse, reduceMotion]);

  const floatStyle = useAnimatedStyle(() => ({ transform: [{ translateY: float.value }] }));
  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  const height = (width * VIEW_H) / VIEW_W;
  const ink = palette.brandIcon;
  const card = palette.surface;
  const svgProps = { width, height, viewBox: `0 0 ${VIEW_W} ${VIEW_H}`, fill: 'none' as const, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ width, height }}>
      <Svg {...svgProps} style={StyleSheet.absoluteFill}>
        <Path d="M62 137h156m-128 9h100" stroke={palette.muted} strokeOpacity={0.45} strokeWidth={2} />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, pulseStyle]}>
        <Svg {...svgProps}>
          <Path d="M60 70h12m-6-6v12M205 89h10m-5-5v10" stroke={ink} strokeWidth={2} />
          <Circle cx={190} cy={34} r={3} fill={ink} />
          <Circle cx={87} cy={108} r={2} fill={ink} />
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, floatStyle]}>
        <Svg {...svgProps}>
          <G stroke={ink} strokeWidth={4}>
            {variant === 'connection' ? (
              <>
                <Path d="M91 62a76 76 0 0 1 98 0m-83 16a52 52 0 0 1 68 0m-53 16a28 28 0 0 1 38 0" />
                <Circle cx={140} cy={111} r={4} fill={ink} stroke="none" />
                <Path d="m116 43 52 68" stroke={palette.background} strokeWidth={10} />
                <Path d="m116 43 52 68" />
              </>
            ) : null}
            {variant === 'payment' ? (
              <>
                <Rect x={94} y={47} width={92} height={62} rx={10} fill={card} />
                <Path d="M95 65h90m-76 25h22m-22 8h13" />
              </>
            ) : null}
            {variant === 'transaction' ? (
              <>
                <Path d="M109 39h62v80l-10-6-10 6-11-6-11 6-10-6-10 6z" fill={card} />
                <Path d="M124 57h32m-32 13h32m-32 13h17" />
              </>
            ) : null}
            {variant === 'payment' || variant === 'transaction' ? (
              <G>
                <Circle cx={180} cy={103} r={17} fill={card} />
                <Path d="m175 98 10 10m0-10-10 10" strokeWidth={3} />
              </G>
            ) : null}
            {variant === 'general' ? <Circle cx={140} cy={77} r={47} strokeWidth={2} strokeDasharray="5 7" strokeOpacity={0.55} /> : null}
          </G>
        </Svg>
        {variant === 'general' && Icon ? (
          <View pointerEvents="none" style={[styles.iconSlot, { top: (height * 77) / VIEW_H - 24 }]}>
            <Icon color={ink} size={48} strokeWidth={1.7} />
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  iconSlot: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
});
