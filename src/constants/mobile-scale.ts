/**
 * Medidas de la interfaz móvil. Sustituyen a los tamaños heredados de la web
 * (text-[10px], text-xs, font-black, mayúsculas con tracking): cada texto, control
 * y tarjeta debe salir de aquí, no de un número escrito en la pantalla.
 */

/**
 * Del metadato (xs) al título de pantalla (display). `hero` es solo para cifras decorativas.
 * Tamaños alineados con Apple HIG y Material 3 para teléfono: lectura en 15
 * (subheadline de iOS / entre body-medium y body-large de Material), mínimo 12
 * (caption) y títulos de pantalla en 26. El tamaño de letra del sistema se sigue
 * respetando: ningún texto desactiva allowFontScaling.
 */
export const textSize = {
  xs: { fontSize: 12, lineHeight: 16 },
  sm: { fontSize: 13, lineHeight: 18 },
  /** Títulos de tarjeta y buscador. */
  base: { fontSize: 14, lineHeight: 20 },
  md: { fontSize: 15, lineHeight: 21 },
  lg: { fontSize: 16, lineHeight: 22 },
  xl: { fontSize: 17, lineHeight: 23 },
  xxl: { fontSize: 20, lineHeight: 26 },
  /** Título de la ficha de vivienda. */
  headline: { fontSize: 22, lineHeight: 28 },
  display: { fontSize: 26, lineHeight: 32 },
  hero: { fontSize: 34, lineHeight: 41 },
  // Los campos se quedan en 16: con menos, Safari de iOS amplía la página al enfocarlos.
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
  image: 12,
  // Tarjetas de la referencia de Figma: esquinas de 12 y 16, sin sombra.
  lg: 12,
  xl: 16,
  hero: 16,
  pill: 999,
  // Campos de texto: píldora en una línea; las áreas de varias líneas no
  // pueden ser píldora sin recortar el texto, así que usan 20.
  input: 999,
  textArea: 20,
} as const;

/** Margen lateral de las pantallas; `compact` se usa en teléfonos estrechos. */
export const screenGutter = { regular: 16, compact: 16 } as const;

/** Sombra corta de tarjeta: en móvil el borde ya la separa del fondo. */
// La referencia separa con líneas finas, no con sombras.
export const cardShadow = 'none';
