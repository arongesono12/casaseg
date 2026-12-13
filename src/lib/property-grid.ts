import { responsiveGridColumns } from './responsive-grid';

export const PROPERTY_GRID = { maxWidth: 1320, gutter: 16, gap: 12, minCardWidth: 220, maxColumns: 4 } as const;
/** En teléfono, dos viviendas por fila; con letra muy grande, una, para que el precio no se corte. */
export function propertyGridLayout(width: number, fontScale: number, phone = width < 600) {
  const columns = phone ? (fontScale > 1.3 ? 1 : 2) : Math.max(2, responsiveGridColumns(width, PROPERTY_GRID.maxWidth, PROPERTY_GRID.gutter, PROPERTY_GRID.gap, fontScale, PROPERTY_GRID.maxColumns, PROPERTY_GRID.minCardWidth));
  const itemWidth = Math.floor((Math.min(width, PROPERTY_GRID.maxWidth) - PROPERTY_GRID.gutter * 2 - PROPERTY_GRID.gap * (columns - 1)) / columns);
  return { columns, itemWidth };
}
