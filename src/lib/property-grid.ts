import { responsiveGridColumns } from './responsive-grid';

export const PROPERTY_GRID = { maxWidth: 1180, gutter: 16, gap: 12, minCardWidth: 150, maxColumns: 4 } as const;
export function propertyGridLayout(width: number, fontScale: number) {
  const columns = width < 600 ? 1 : Math.max(2, responsiveGridColumns(width, PROPERTY_GRID.maxWidth, PROPERTY_GRID.gutter, PROPERTY_GRID.gap, fontScale, PROPERTY_GRID.maxColumns, PROPERTY_GRID.minCardWidth));
  const itemWidth = Math.floor((Math.min(width, PROPERTY_GRID.maxWidth) - PROPERTY_GRID.gutter * 2 - PROPERTY_GRID.gap * (columns - 1)) / columns);
  return { columns, itemWidth };
}
