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
  bold: 'Inter_700Bold',
  // Alias heredado: mantiene los componentes existentes dentro del rango 400–700.
  extrabold: 'Inter_700Bold',
} as const;

// Escala tipográfica del rediseño B (docs/redesign-v2-plan.md §3, Fase 1): la
// jerarquía se apoya en tamaño y color; 800 queda para display y el cuerpo en 400.
export const typography = {
  display: { fontFamily: fontFamily.extrabold, ...textSize.display, letterSpacing: -0.5 },
  title: { fontFamily: fontFamily.bold, ...textSize.xxl, letterSpacing: -0.3 },
  heading: { fontFamily: fontFamily.bold, ...textSize.xl },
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
  ios: { sans: 'Inter_400Regular', serif: 'ui-serif', rounded: 'Inter_400Regular', mono: 'ui-monospace' },
  default: { sans: 'Inter_400Regular', serif: 'serif', rounded: 'Inter_400Regular', mono: 'monospace' },
  web: { sans: 'Inter_400Regular', serif: 'Georgia', rounded: 'Inter_400Regular', mono: 'monospace' },
})!;
export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 } as const;
export const MaxContentWidth = 800;
