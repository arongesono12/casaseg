import { LinearGradient } from 'expo-linear-gradient';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { CasasegLogo } from '@/components/ui/casaseg-logo';
import { ArrowLeft, ArrowRight, Clock, RefreshCw, type IconProps } from '@/components/ui/icons';
import { actionGradient, cardShadow, colors, controlHeight, fontFamily, radius, screenGutter, textSize, typography, uiDensity, withAlpha } from '@/constants/theme';
import { haptics } from '@/lib/haptics';
import { iconRipple, onBrandRipple, pressRipple, usesRipple } from '@/lib/press-feedback';
import { useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { SkeletonBlock, SkeletonGroup } from '@/components/ui/skeleton';

export type IconComponent = (props: IconProps) => ReactNode;

type HeroBleed = {
  /** Inset de la barra de estado: el degradado se extiende por detrás de ella. */
  topInset: number;
  /** Ancho máximo del texto, alineado con el contenido de la pantalla. */
  contentMaxWidth?: number;
  onBack?: () => void;
  backLabel?: string;
};

type HeroProps = {
  title: string;
  description: string;
  eyebrow?: string;
  icon?: IconComponent;
  accessory?: ReactNode;
  compact?: boolean;
  /** A sangre: ocupa todo el ancho desde el borde superior y solo se redondea abajo. */
  bleed?: HeroBleed;
};

/**
 * Cabecera de pantalla. En el rediseño B ya no es una banda con degradado: es
 * el título grande sobre el fondo del tema, con el botón circular de volver.
 * Se mantiene la API (eyebrow, icon, bleed…) para no tocar cada pantalla.
 */
export function PremiumHero({ title, description, accessory, bleed }: HeroProps) {
  const { palette } = useAppTheme();
  const back = bleed?.onBack
    ? <CircleButton label={bleed.backLabel ?? ''} onPress={bleed.onBack}><ArrowLeft color={palette.text} size={21} /></CircleButton>
    : undefined;
  const content = <LargeTitle title={title} description={description} leading={back} accessory={accessory} />;

  if (!bleed) return content;
  return (
    <View style={[styles.heroBleed, { paddingTop: bleed.topInset + 12 }]}>
      <View style={[styles.heroBleedContent, { maxWidth: bleed.contentMaxWidth }]}>{content}</View>
    </View>
  );
}

/** Contador o estado junto al título (accessory de PremiumHero). */
export function HeroBadge({ label, icon: Icon }: { label: string; icon?: IconComponent }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.heroBadge, { backgroundColor: palette.subtle }]}>
      {Icon ? <Icon color={palette.text} size={14} /> : null}
      <Text style={[styles.heroBadgeText, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

type ButtonProps = {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  icon?: IconComponent;
  trailingIcon?: IconComponent;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'brand' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
};

const buttonSizes = {
  sm: { minHeight: controlHeight.sm, paddingHorizontal: 12, text: textSize.sm },
  md: { minHeight: controlHeight.md, paddingHorizontal: 16, text: textSize.sm },
  lg: { minHeight: controlHeight.lg, paddingHorizontal: 16, text: textSize.md },
} as const;

export function PremiumButton({ label, accessibilityLabel, onPress, icon: Icon, trailingIcon: TrailingIcon, loading = false, disabled = false, variant = 'primary', size = 'md', style }: ButtonProps) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const inactive = disabled || loading;
  const metrics = buttonSizes[size];
  const lightText = variant === 'primary' || variant === 'brand' || variant === 'danger';
  const foreground = lightText ? colors.onBrand : variant === 'secondary' ? palette.brandText : palette.text;
  const content = (
    <>
      {loading ? <ActivityIndicator color={foreground} /> : Icon ? <Icon color={foreground} size={uiDensity.iconSize} /> : null}
      <Text style={[styles.buttonLabel, { color: foreground, ...metrics.text }]}>{label}</Text>
      {TrailingIcon ? <TrailingIcon color={foreground} size={uiDensity.iconSize} /> : null}
    </>
  );

  const press = () => {
    haptics.tap();
    onPress();
  };

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      android_ripple={lightText ? onBrandRipple : pressRipple}
      disabled={inactive}
      onBlur={() => setFocused(false)}
      onFocus={() => setFocused(true)}
      onPress={press}
      style={({ pressed }) => [
        styles.buttonShell,
        { minHeight: metrics.minHeight, opacity: inactive ? 0.5 : pressed && !usesRipple ? 0.9 : 1 },
        variant === 'secondary' && { backgroundColor: pressed ? palette.subtle : palette.surface, borderColor: palette.brandIcon, borderWidth: 1, boxShadow: 'none' },
        variant === 'ghost' && { backgroundColor: pressed ? palette.subtle : 'transparent', boxShadow: 'none' },
        variant === 'primary' && { backgroundColor: pressed ? colors.brandDark : colors.brand },
        variant === 'danger' && { backgroundColor: pressed ? colors.errorDark : colors.error },
        style,
        focused && styles.buttonFocused,
      ]}
    >
      {variant === 'brand' || variant === 'primary' ? (
        <LinearGradient colors={actionGradient} start={{ x: 0, y: 0 }} end={{ x: 0.85, y: 1 }} style={[styles.buttonContent, { minHeight: metrics.minHeight, paddingHorizontal: metrics.paddingHorizontal }]}>{content}</LinearGradient>
      ) : (
        <View style={[styles.buttonContent, { minHeight: metrics.minHeight, paddingHorizontal: metrics.paddingHorizontal }]}>{content}</View>
      )}
    </Pressable>
  );
}

type EmptyStateProps = {
  icon: IconComponent;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  loading?: boolean;
};

export function PremiumEmptyState({ icon: Icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.emptyCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.emptyIcon}>
        <Icon color={palette.brandIcon} size={32} strokeWidth={1.4} />
      </View>
      <Text style={[styles.emptyTitle, { color: palette.text }]}>{title}</Text>
      <Text style={[styles.emptyDescription, { color: palette.textSecondary }]}>{description}</Text>
      {actionLabel && onAction ? <PremiumButton label={actionLabel} onPress={onAction} trailingIcon={ArrowRight} style={styles.emptyAction} /> : null}
    </View>
  );
}

export function PremiumErrorState({ title, description, onRetry }: { title: string; description: string; onRetry: () => void }) {
  const { t } = useI18n();
  return <PremiumEmptyState icon={RefreshCw} title={title} description={description} actionLabel={t('retry')} onAction={onRetry} />;
}

export function SectionTitle({ title, detail, action }: { title: string; detail?: string; action?: ReactNode }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.sectionHeading}>
      <View style={styles.sectionCopy}>
        <Text style={[styles.sectionTitle, { color: palette.text }]}>{title}</Text>
        {detail ? <Text style={[styles.sectionDetail, { color: palette.textSecondary }]}>{detail}</Text> : null}
      </View>
      {action}
    </View>
  );
}

export function MetricCard({ label, value, icon: Icon, tone = colors.brand, loading = false }: { label: string; value: string | number; icon: IconComponent; tone?: string; /** Aún no hay cifra: un cero aquí sería falso. */ loading?: boolean }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.metric, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      {/* Icono, cifra y etiqueta apilados: en tres columnas de 375 px la etiqueta no cabe junto al icono. */}
      <Icon color={tone === colors.brand ? palette.brandIcon : tone} size={20} />
      {loading ? <SkeletonGroup label={label}><SkeletonBlock width="60%" height={textSize.xl.lineHeight} /></SkeletonGroup>
        : <Text selectable numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.metricValue, { color: palette.text }]}>{value}</Text>}
      <Text numberOfLines={2} style={[styles.metricLabel, { color: palette.textSecondary }]}>{label}</Text>
    </View>
  );
}

export function StatusPill({ label, tone = colors.brand, icon: Icon }: { label: string; tone?: string; icon?: IconComponent }) {
  const { palette } = useAppTheme();
  return (
    <View style={[styles.status, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      {Icon ? <Icon color={tone} size={14} /> : <View style={[styles.statusDot, { backgroundColor: tone }]} />}
      <Text style={[styles.statusLabel, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

export function IconTile({ icon: Icon, tone = colors.brand, size = 32 }: { icon: IconComponent; tone?: string; size?: number }) {
  const { palette } = useAppTheme();
  return <View style={[styles.iconTile, { width: size, height: size, borderRadius: size / 2, backgroundColor: palette.brandSoft }]}><Icon color={tone === colors.brand ? palette.brandIcon : tone} size={Math.min(22, Math.round(size * 0.55))} /></View>;
}

/** Cabecera de pantalla del rediseño B: título grande sobre el fondo, sin banda de degradado. */
export function LargeTitle({ title, description, accessory, leading }: { title: string; description?: string; accessory?: ReactNode; leading?: ReactNode }) {
  const { palette } = useAppTheme();
  return (
    <View style={styles.pageStack}>
      {/* Como en la referencia: la flecha va sola en la barra y el título debajo. */}
      {leading ? <View style={styles.pageBar}>{leading}</View> : null}
      <View style={styles.pageHeading}>
        <View style={styles.headingCopy}>
          <Text accessibilityRole="header" style={[typography.display, { color: palette.text }]}>{title}</Text>
          {description ? <Text style={[typography.bodySmall, { color: palette.textSecondary }]}>{description}</Text> : null}
        </View>
        {accessory ? <View style={styles.headingAccessory}>{accessory}</View> : null}
      </View>
    </View>
  );
}

/** Botón circular flotante (volver, guardar, compartir) sobre fotos o cabeceras. */
export function CircleButton({ label, onPress, children, disabled }: { label: string; onPress: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" accessibilityState={{ disabled }} android_ripple={iconRipple(40)} disabled={disabled} hitSlop={4} onPress={onPress} style={({ pressed }) => [styles.circle, (disabled || (pressed && !usesRipple)) && styles.buttonPressed]}>
      {children}
    </Pressable>
  );
}

/** Píldora de estado legal que va sobre la foto de una propiedad. */
export function LegalPill({ status, labels }: { status: 'verified' | 'pending' | 'restricted'; labels: { verified: string; pending: string; restricted: string } }) {
  const verified = status === 'verified';
  return (
    <View style={[styles.legalPill, !verified && styles.legalPillMuted]}>
      {verified ? <CasasegLogo width={17} /> : <Clock color={status === 'restricted' ? colors.error : colors.textSecondary} size={14} />}
      <Text style={[styles.legalPillText, !verified && { color: colors.textSecondary }]}>{labels[status]}</Text>
    </View>
  );
}

export function SurfaceCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { palette } = useAppTheme();
  return <View style={[styles.surface, { backgroundColor: palette.surface, borderColor: palette.border }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  heroBleed: { width: '100%', paddingHorizontal: screenGutter.regular },
  heroBleedContent: { width: '100%', alignSelf: 'center' },
  heroBadge: { maxWidth: '100%', minHeight: 30, flexShrink: 1, borderRadius: radius.pill, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroBadgeText: { minWidth: 0, flexShrink: 1, ...textSize.xs, fontFamily: fontFamily.semibold, fontVariant: ['tabular-nums'] },
  buttonShell: { maxWidth: '100%', minHeight: controlHeight.lg, flexShrink: 1, borderRadius: radius.pill, borderCurve: 'continuous', overflow: 'hidden', boxShadow: 'none' },
  buttonContent: { minWidth: 0, minHeight: controlHeight.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonPressed: { opacity: 0.72, transform: [{ scale: 0.99 }] },
  buttonFocused: { boxShadow: `0 0 0 3px ${withAlpha(colors.primary, 0.38)}` },
  buttonLabel: { color: 'white', ...textSize.md, fontFamily: fontFamily.semibold, flexShrink: 1, textAlign: 'center' },
  emptyCard: { borderWidth: 0, paddingVertical: 24, alignItems: 'flex-start', justifyContent: 'center', gap: 8 },
  emptyIcon: { minWidth: 32, minHeight: 32, alignItems: 'flex-start', justifyContent: 'center', marginBottom: 6 },
  emptyTitle: { ...textSize.xl, fontFamily: fontFamily.semibold, textAlign: 'left' },
  emptyDescription: { fontFamily: fontFamily.regular, maxWidth: 480, ...textSize.sm, textAlign: 'left' },
  emptyAction: { alignSelf: 'flex-start', maxWidth: '100%', marginTop: 4 },
  sectionHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  sectionCopy: { flex: 1, gap: 3 },
  sectionTitle: { ...textSize.xxl, fontFamily: fontFamily.semibold, letterSpacing: -0.2 },
  sectionDetail: { fontFamily: fontFamily.regular, ...textSize.sm },
  metric: { flex: 1, minWidth: 96, minHeight: 88, borderWidth: 1, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14, gap: 6, justifyContent: 'flex-start', boxShadow: cardShadow },
  metricValue: { ...textSize.xxl, fontFamily: fontFamily.semibold, fontVariant: ['tabular-nums'] },
  metricLabel: { ...textSize.sm, fontFamily: fontFamily.regular },
  status: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: 28, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusLabel: { ...textSize.xs, fontFamily: fontFamily.semibold, flexShrink: 1 },
  iconTile: { alignItems: 'center', justifyContent: 'center' },
  pageStack: { gap: 8 },
  pageBar: { minHeight: 44, flexDirection: 'row', alignItems: 'center', marginLeft: -10 },
  pageHeading: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  headingCopy: { flex: 1, minWidth: 0, gap: 4 },
  headingAccessory: { maxWidth: '45%', flexShrink: 1, alignItems: 'flex-end' },
  circle: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  legalPill: { maxWidth: '100%', minHeight: 30, borderRadius: radius.pill, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, boxShadow: '0 2px 6px rgba(15,23,42,0.14)' },
  legalPillMuted: { backgroundColor: 'rgba(255,255,255,0.92)' },
  legalPillText: { color: colors.text, ...textSize.sm, fontFamily: fontFamily.semibold, flexShrink: 1 },
  surface: { borderWidth: 1, borderRadius: radius.lg, borderCurve: 'continuous', boxShadow: cardShadow },
});
