import { Image, type ImageProps } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { CardColumns } from '@/components/ui/adaptive-layout';
import { Home } from '@/components/ui/icons';
import { radius } from '@/constants/theme';
import { PROPERTY_GRID } from '@/lib/property-grid';
import { useAppTheme } from '@/providers/theme-context';

const PULSE_MS = 850;
const PULSE_MIN = 0.45;

/** Todo lo que hay dentro late a la vez: una sola animación por grupo, no una por bloque. */
function Pulse({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduceMotion) return;
    opacity.value = withRepeat(withTiming(PULSE_MIN, { duration: PULSE_MS, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => {
      cancelAnimation(opacity);
      opacity.value = 1;
    };
  }, [opacity, reduceMotion]);
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[style, animatedStyle]}>{children}</Animated.View>;
}

/** Conjunto de bloques de carga. El lector de pantalla anuncia solo la etiqueta. */
export function SkeletonGroup({ label, children, style }: { label: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{ busy: true }} style={style}>
      <Pulse>{children}</Pulse>
    </View>
  );
}

/** Bloque gris con la medida del elemento que va a ocupar su sitio. */
export function SkeletonBlock({ width = '100%', height, round, style }: { width?: DimensionValue; height?: number; round?: number; style?: StyleProp<ViewStyle> }) {
  const { palette } = useAppTheme();
  return <View style={[{ width, height, borderRadius: round ?? radius.sm, borderCurve: 'continuous', backgroundColor: palette.border }, style]} />;
}

function Circle({ size }: { size: number }) {
  return <SkeletonBlock width={size} height={size} round={size / 2} style={styles.fixed} />;
}

/** Cuadrícula de viviendas: mismas columnas, foto y líneas que `PropertyCard` sin borde. */
export function PropertyGridSkeleton({ label, columns, itemWidth, count = columns * 3 }: { label: string; columns: number; itemWidth: DimensionValue; count?: number }) {
  const compact = columns > 1;
  return (
    <SkeletonGroup label={label}>
      <View style={[styles.grid, typeof itemWidth === 'string' && styles.gridSpread]}>
        {Array.from({ length: count }, (_, index) => (
          <View key={index} style={{ width: itemWidth }}>
            <SkeletonBlock round={compact ? radius.lg : radius.md} style={{ aspectRatio: compact ? 1 : 1.05 }} />
            <View style={styles.propertyCopy}>
              <SkeletonBlock width="82%" height={14} />
              <SkeletonBlock width="56%" height={11} />
              <SkeletonBlock width="68%" height={14} style={styles.price} />
            </View>
          </View>
        ))}
      </View>
    </SkeletonGroup>
  );
}

type SkeletonVariant = 'card' | 'media' | 'visit' | 'row' | 'inbox' | 'notification' | 'collection' | 'metrics' | 'form' | 'toggles';

const DEFAULT_COUNT: Record<SkeletonVariant, number> = { card: 3, media: 4, visit: 2, row: 6, inbox: 6, notification: 5, collection: 4, metrics: 3, form: 4, toggles: 5 };
const IN_COLUMNS: SkeletonVariant[] = ['card', 'media', 'visit'];

/** Estado de carga de las pantallas de lista, gestión y formulario. */
export function LoadingSkeleton({ variant, label, count = DEFAULT_COUNT[variant] }: { variant: SkeletonVariant; label: string; count?: number }) {
  const items = Array.from({ length: count }, (_, index) => <SkeletonItem key={index} variant={variant} />);
  return (
    <SkeletonGroup label={label}>
      {IN_COLUMNS.includes(variant) ? <CardColumns>{items}</CardColumns> : <View style={variant === 'metrics' ? styles.metrics : LIST_STYLE[variant]}>{items}</View>}
    </SkeletonGroup>
  );
}

function SkeletonItem({ variant }: { variant: SkeletonVariant }) {
  const { palette } = useAppTheme();
  const frame = [styles.frame, { borderColor: palette.border }];
  const divider = { borderBottomColor: palette.border };

  switch (variant) {
    case 'media':
      return (
        <View style={[frame, styles.media]}>
          <SkeletonBlock width={72} height={72} round={radius.md} style={styles.fixed} />
          <View style={styles.copy}><SkeletonBlock width="74%" height={15} /><SkeletonBlock width="42%" height={20} round={radius.pill} /><SkeletonBlock width="58%" height={12} /></View>
        </View>
      );
    case 'visit':
      return (
        <View style={[frame, styles.clip]}>
          <SkeletonBlock round={0} style={styles.visitPhoto} />
          <View style={styles.visitBody}><SkeletonBlock width="70%" height={18} /><SkeletonBlock width="88%" height={13} /><SkeletonBlock width="46%" height={13} /></View>
        </View>
      );
    case 'inbox':
      return (
        <View style={[styles.inbox, divider]}>
          <Circle size={56} />
          <View style={styles.copy}><SkeletonBlock width="52%" height={15} /><SkeletonBlock width="84%" height={13} /></View>
        </View>
      );
    case 'notification':
      return <View style={[styles.notification, divider]}><SkeletonBlock width="60%" height={14} /><SkeletonBlock width="92%" height={12} /><SkeletonBlock width="30%" height={10} /></View>;
    case 'collection':
      return (
        <View style={styles.collection}>
          <SkeletonBlock width={72} height={72} round={radius.md} style={styles.fixed} />
          <View style={styles.copy}><SkeletonBlock width="50%" height={16} /><SkeletonBlock width="32%" height={12} /></View>
        </View>
      );
    case 'metrics':
      return <View style={[frame, styles.metric]}><SkeletonBlock width={20} height={20} /><SkeletonBlock width="46%" height={18} /><SkeletonBlock width="76%" height={11} /></View>;
    case 'form':
      return <View style={styles.field}><SkeletonBlock width="34%" height={13} /><SkeletonBlock height={48} round={radius.md} /></View>;
    case 'toggles':
      return <View style={styles.toggle}><SkeletonBlock width="58%" height={14} /><SkeletonBlock width={48} height={26} round={radius.pill} /></View>;
    case 'row':
      return <View style={[styles.row, divider]}><SkeletonBlock width="48%" height={15} /></View>;
    default:
      return (
        <View style={[frame, styles.card]}>
          <View style={styles.cardTop}><SkeletonBlock width="52%" height={17} /><SkeletonBlock width={76} height={22} round={radius.pill} /></View>
          <SkeletonBlock width="84%" height={13} />
          <SkeletonBlock width="60%" height={13} />
        </View>
      );
  }
}

/**
 * Foto remota: late mientras se descarga y, si falla, deja un icono. Nunca
 * enseña otra imagen en su lugar, para no hacerla pasar por la vivienda.
 */
export function RemoteImage({ uri, style, ...props }: Omit<ImageProps, 'source' | 'style' | 'onLoad' | 'onError' | 'placeholder'> & { uri: string; style?: StyleProp<ViewStyle> }) {
  const { palette } = useAppTheme();
  // Se guarda la dirección y no un sí/no: si la lista recicla la celda, la foto nueva vuelve a cargar.
  const [settled, setSettled] = useState<{ uri: string; failed: boolean }>();
  const done = settled?.uri === uri;
  return (
    <View style={[styles.photo, style]}>
      {!done ? <Pulse style={StyleSheet.absoluteFill}><SkeletonBlock round={0} style={styles.fill} /></Pulse> : null}
      {done && settled.failed ? <View style={[StyleSheet.absoluteFill, styles.failed, { backgroundColor: palette.subtle }]}><Home color={palette.textSecondary} size={28} /></View> : null}
      <Image
        contentFit="cover"
        cachePolicy="disk"
        transition={180}
        {...props}
        source={{ uri }}
        onLoad={() => setSettled({ uri, failed: false })}
        onError={() => setSettled({ uri, failed: true })}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fixed: { flexShrink: 0 },
  fill: { flex: 1 },
  clip: { overflow: 'hidden' },
  photo: { overflow: 'hidden' },
  failed: { alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: PROPERTY_GRID.gap, rowGap: 28 },
  gridSpread: { columnGap: 0, rowGap: 24, justifyContent: 'space-between' },
  propertyCopy: { paddingTop: 12, gap: 7 },
  price: { marginTop: 2 },
  frame: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous' },
  card: { padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  media: { padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1, minWidth: 0, gap: 9 },
  visitPhoto: { aspectRatio: 16 / 9 },
  visitBody: { padding: 20, gap: 12 },
  inbox: { minHeight: 88, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 16 },
  notification: { paddingVertical: 18, gap: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  collection: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 16 },
  collections: { gap: 16 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metric: { flex: 1, minWidth: 96, minHeight: 88, padding: 14, gap: 9 },
  field: { gap: 8 },
  fields: { gap: 18 },
  toggle: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  row: { minHeight: 52, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
});

const LIST_STYLE: Partial<Record<SkeletonVariant, ViewStyle>> = { collection: styles.collections, form: styles.fields };
