/**
 * Tamaños de ventana de toda la app. Se decide por el espacio disponible y no
 * por el dispositivo: así funciona igual con el giro, la pantalla dividida y la web.
 */
export type WindowSize = 'compact' | 'medium' | 'expanded';

const MEDIUM_MIN_WIDTH = 600;
const EXPANDED_MIN_WIDTH = 840;
/** Un teléfono girado es ancho pero muy bajo: conserva la disposición de móvil. */
const MIN_LARGE_HEIGHT = 480;
export const SIDE_RAIL_WIDTH = 88;
const CONVERSATION_LIST = { regular: 340, wide: 400, wideFrom: 1100 } as const;

export function windowSize(width: number, height: number): WindowSize {
  if (width < MEDIUM_MIN_WIDTH || height < MIN_LARGE_HEIGHT) return 'compact';
  return width < EXPANDED_MIN_WIDTH ? 'medium' : 'expanded';
}

/** Disposición de las pestañas principales: menú lateral, espacio restante y paneles. */
export function tabsLayout(width: number, height: number, fontScale: number) {
  const size = windowSize(width, height);
  const hasSideRail = size !== 'compact' && width > height;
  const contentWidth = hasSideRail ? width - SIDE_RAIL_WIDTH : width;
  return {
    size,
    hasSideRail,
    contentWidth,
    phoneGrid: width < MEDIUM_MIN_WIDTH,
    // Con letra muy grande dos columnas dejarían las líneas demasiado cortas.
    twoPanes: size === 'expanded' && fontScale <= 1.3,
    conversationListWidth: contentWidth >= CONVERSATION_LIST.wideFrom ? CONVERSATION_LIST.wide : CONVERSATION_LIST.regular,
  };
}

/** Columnas de tarjetas en listas de gestión (paneles, pagos, contratos). */
export function cardColumns(width: number, height: number, fontScale: number) {
  if (windowSize(width, height) !== 'expanded' || fontScale > 1.3) return 1;
  return width >= 1200 ? 3 : 2;
}
