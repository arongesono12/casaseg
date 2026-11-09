/**
 * Medidas de la interfaz móvil. Sustituyen a los tamaños heredados de la web
 * (text-[10px], text-xs, font-black, mayúsculas con tracking): cada texto, control
 * y tarjeta debe salir de aquí, no de un número escrito en la pantalla.
 */

/** Del metadato (xs) al título de pantalla (display). `hero` es solo para cifras decorativas. */
export const textSize = {
  xs: { fontSize: 12, lineHeight: 16 },
  sm: { fontSize: 14, lineHeight: 20 },
  md: { fontSize: 16, lineHeight: 24 },
  lg: { fontSize: 18, lineHeight: 24 },
  xl: { fontSize: 20, lineHeight: 26 },
  xxl: { fontSize: 24, lineHeight: 30 },
  display: { fontSize: 28, lineHeight: 34 },
  hero: { fontSize: 48, lineHeight: 56 },
} as const;

/** Altura de botones, campos y filas que se pueden tocar. */
export const controlHeight = { sm: 44, md: 52, lg: 56 } as const;

// Use one accessible interaction size across iOS and Android.
export const touchTarget = controlHeight.md;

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
export const screenGutter = { regular: 20, compact: 16 } as const;

/** Sombra corta de tarjeta: en móvil el borde ya la separa del fondo. */
export const cardShadow = '0 5px 16px rgba(17,59,94,0.10)';
