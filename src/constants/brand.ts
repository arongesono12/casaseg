// Fuente única de los colores de CasasEG. El logo conserva sus tonos originales;
// la interfaz usa la paleta premium definida para iOS y Android.
//
// El logo usa cuatro azules en degradado. `logo` preserva esos activos;
// `ui` fija las superficies y el azul de acción de la aplicación.
//
// tests/unit/brand-palette.test.ts comprueba el contraste de cada combinación.

export const brand = {
  logo: {
    deep: '#1D66A3',
    mid: '#2898D1',
    sky: '#36A9E1',
    cyan: '#009FE3',
    graphite: '#3C3F3F',
  },
  ui: {
    primary: '#1769AA',
    dark: '#102D4A',
    background: '#FFFFFF',
    surface: '#FFFFFF',
  },
  /** Escala de azules de la interfaz, de más claro a más oscuro. */
  blue: {
    50: '#F3F9FD',
    100: '#EBF6FC',
    200: '#CFE8F6',
    300: '#8FCBEE',
    400: '#5CB8EA',
    500: '#2382BC',
    600: '#1769AA',
    700: '#164D7A',
    800: '#113B5E',
    900: '#102D4A',
  },
  /** Neutros con el matiz del gris del logo. */
  /**
   * Neutros puros del sistema de la referencia de Figma (Neutral/10…100):
   * la página es blanca, el texto casi negro y el azul queda para la acción.
   */
  neutral: {
    0: '#FFFFFF',
    50: '#F7F7F7',
    100: '#F2F2F2',
    200: '#EBEBEB',
    300: '#D8DCE0',
    400: '#717375',
    500: '#5D5F61',
    700: '#3C3F3F',
    900: '#0A0A0A',
  },
  dark: {
    background: '#0B131B',
    surface: '#121C26',
    elevated: '#1A2733',
    text: '#F2F6F9',
    textSecondary: '#B6C3CE',
    muted: '#7F8D99',
  },
} as const;

/** El mismo color con transparencia: `withAlpha(colors.brand, 0.12)`. */
export function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((start) => parseInt(value.slice(start, start + 2), 16));
  return `rgba(${r},${g},${b},${alpha})`;
}

export const colors = {
  brand: brand.ui.primary,
  brandDark: brand.ui.dark,
  primary: brand.ui.primary,
  brandSoft: brand.blue[100],
  // El turquesa desapareció con el logo nuevo. `accent*` se mantiene como alias
  // para los elementos de confianza (verificado, disponible), ahora en azul.
  accent: brand.logo.mid,
  accentDark: brand.ui.primary,
  accentSoft: brand.blue[100],
  /** Texto e iconos sobre superficies de marca (botones, cabeceras). */
  onBrand: '#FFFFFF',
  onBrandMuted: brand.blue[100],
  background: brand.ui.background,
  surface: brand.neutral[0],
  subtle: brand.neutral[100],
  text: brand.neutral[900],
  textSecondary: brand.neutral[500],
  muted: brand.neutral[400],
  /** Separadores y contornos finos (Neutral/40). */
  border: brand.neutral[300],
  /** Casi negro de la referencia: botón flotante del mapa y contornos de botón secundario. */
  ink: brand.neutral[900],
  darkBackground: brand.dark.background,
  darkSurface: brand.dark.surface,
  darkElevated: brand.dark.elevated,
  darkText: brand.dark.text,
  darkTextSecondary: brand.dark.textSecondary,
  darkBorder: 'rgba(255,255,255,0.12)',
  success: '#059669',
  warning: '#F59E0B',
  error: '#EF4444',
  errorDark: '#DC2626',
  favorite: '#F43F5E',
} as const;

// Relleno plano, como los botones de la referencia de Figma. Se conserva la forma de
// degradado (dos paradas iguales) para no tocar cada LinearGradient de las pantallas.
export const actionGradient = [brand.ui.primary, brand.ui.primary] as const;
export const brandGradient = actionGradient;
export const exploreGradient = actionGradient;
/** Fondo de página: blanco liso, como en la referencia de Figma. */
export const premiumScreenGradient = [brand.neutral[0], brand.neutral[0], brand.neutral[0]] as const;
/** Cabeceras grandes: del azul más profundo al de acción. */
export const heroGradient = [brand.ui.dark, brand.blue[800], brand.ui.primary] as const;
/** Brillos decorativos sobre superficies de marca (no llevan texto). */
export const brandGlow = 'rgba(54,169,225,0.22)';

export type AppPalette = {
  background: string;
  surface: string;
  elevated: string;
  subtle: string;
  text: string;
  textSecondary: string;
  muted: string;
  border: string;
  brand: string;
  primary: string;
  /** Texto de marca (enlaces, etiquetas seleccionadas) legible en este tema. */
  brandText: string;
  /** Iconos de marca legibles en este tema. */
  brandIcon: string;
  /** Fondo suave de selección en este tema. */
  brandSoft: string;
  /** Error text, contrasted for the current surface. */
  errorText: string;
};

export const lightPalette: AppPalette = {
  background: colors.background,
  surface: colors.surface,
  elevated: colors.surface,
  subtle: colors.subtle,
  text: colors.text,
  textSecondary: colors.textSecondary,
  muted: colors.muted,
  border: colors.border,
  brand: colors.brand,
  primary: colors.primary,
  brandText: colors.brand,
  brandIcon: colors.brand,
  brandSoft: colors.brandSoft,
  errorText: '#B91C1C',
};

export const darkPalette: AppPalette = {
  background: colors.darkBackground,
  surface: colors.darkSurface,
  elevated: colors.darkElevated,
  subtle: colors.darkElevated,
  text: colors.darkText,
  textSecondary: colors.darkTextSecondary,
  muted: brand.dark.muted,
  border: colors.darkBorder,
  brand: colors.brand,
  primary: brand.blue[400],
  // En oscuro el azul de acción no se lee como texto (3:1); se aclara.
  brandText: brand.blue[400],
  brandIcon: brand.blue[400],
  brandSoft: 'rgba(54,169,225,0.16)',
  errorText: '#FCA5A5',
};

// Subscription identity accents; Premium is intentionally purple.
export const subscriptionBadgeColors = { free: brand.neutral[500], normal: brand.ui.primary, advanced: '#99620A', premium: '#7B3FC6' } as const;
