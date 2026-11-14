/**
 * Medidas de la interfaz móvil. Sustituyen a los tamaños heredados de la web
 * (text-[10px], text-xs, font-black, mayúsculas con tracking): cada texto, control
 * y tarjeta debe salir de aquí, no de un número escrito en la pantalla.
 */

/** Del metadato (xs) al título de pantalla (display). `hero` es solo para cifras decorativas. */
export const textSize = {
  xs: { fontSize: 12, lineHeight: 16 },
  sm: { fontSize: 13, lineHeight: 18 },
  md: { fontSize: 16, lineHeight: 22 },
  lg: { fontSize: 17, lineHeight: 23 },
  xl: { fontSize: 18, lineHeight: 24 },
  xxl: { fontSize: 22, lineHeight: 28 },
  display: { fontSize: 24, lineHeight: 30 },
  hero: { fontSize: 40, lineHeight: 48 },
  // Keep inputs at 16 to avoid focus zoom on mobile Safari.
  input: { fontSize: 16, lineHeight: 22 },
} as const;

/** Shared density rules; text remains scalable and cards grow with their content. */
export const uiDensity = { sectionGap: 16, contentGap: 12, cardPadding: 14, rowGap: 8, iconSize: 18 } as const;

/** Altura de botones, campos y filas que se pueden tocar. */
export const controlHeight = { sm: 44, md: 44, lg: 48 } as const;

// Use one accessible interaction size across iOS and Android.
export const touchTarget = controlHeight.sm;

export const radius = {
  sm: 8,
  md: 12,
  image: 16,
  lg: 18,
  xl: 20,
  hero: 24,
  pill: 999,
} as const;

/** Margen lateral de las pantallas; `compact` se usa en teléfonos estrechos. */
export const screenGutter = { regular: 16, compact: 16 } as const;

/** Sombra corta de tarjeta: en móvil el borde ya la separa del fondo. */
export const cardShadow = '0 2px 8px rgba(17,59,94,0.06)';
