import { Platform } from 'react-native';

import { brand, colors } from './brand';
import { textSize } from './mobile-scale';

// Colores, degradados y paletas viven en brand.ts (derivados del logo).
export { actionGradient, brand, brandGlow, brandGradient, colors, darkPalette, exploreGradient, heroGradient, lightPalette, premiumScreenGradient, withAlpha } from './brand';
export type { AppPalette } from './brand';

export { cardShadow, controlHeight, radius, screenGutter, textSize, touchTarget, uiDensity } from './mobile-scale';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;

/**
 * Inter, cargada con expo-font en src/app/_layout.tsx. Cada peso es una familia
 * propia: con fuentes personalizadas el peso se elige con la familia, no con
 * fontWeight (Android y web sintetizarían una negrita encima de la real).
 */
export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  // La referencia de Figma no pasa del 600: «bold» y «extrabold» quedan como
  // alias de SemiBold para que las pantallas antiguas sigan esa jerarquía.
  bold: 'Inter_600SemiBold',
  extrabold: 'Inter_600SemiBold',
} as const;

// Escala tipográfica del rediseño B (docs/redesign-v2-plan.md §3, Fase 1): la
// jerarquía se apoya en tamaño y color; el cuerpo usa el peso 400.
export const typography = {
  // Como en la referencia de Figma, los títulos van en peso medio: el tamaño marca la jerarquía.
  display: { fontFamily: fontFamily.semibold, ...textSize.display, letterSpacing: -0.4 },
  title: { fontFamily: fontFamily.semibold, ...textSize.xxl, letterSpacing: -0.2 },
  heading: { fontFamily: fontFamily.semibold, ...textSize.xl },
  subheading: { fontFamily: fontFamily.semibold, ...textSize.lg },
  body: { fontFamily: fontFamily.regular, ...textSize.md },
  bodySmall: { fontFamily: fontFamily.regular, ...textSize.sm },
  caption: { fontFamily: fontFamily.semibold, ...textSize.xs },
} as const;

// Compatibility exports for the remaining Expo starter helpers.
export const Colors = {
  light: { text: colors.text, background: colors.background, backgroundElement: colors.subtle, backgroundSelected: brand.neutral[200], textSecondary: colors.textSecondary },
  dark: { text: colors.darkText, background: colors.darkBackground, backgroundElement: colors.darkSurface, backgroundSelected: colors.darkElevated, textSecondary: colors.darkTextSecondary },
} as const;
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;
export const Fonts = Platform.select({
  ios: { sans: fontFamily.regular, serif: 'ui-serif', rounded: fontFamily.regular, mono: 'ui-monospace' },
  default: { sans: fontFamily.regular, serif: 'serif', rounded: fontFamily.regular, mono: 'monospace' },
  web: { sans: fontFamily.regular, serif: 'Georgia', rounded: fontFamily.regular, mono: 'monospace' },
})!;
export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 } as const;
export const MaxContentWidth = 800;
