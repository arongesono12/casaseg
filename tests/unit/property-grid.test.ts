import { describe, expect, test } from 'bun:test';
import { PROPERTY_GRID, propertyGridLayout } from '../../src/lib/property-grid';

describe('shared property grid', () => {
  test('phone cards keep the same two-column geometry in Explore and Saved', () => {
    expect(propertyGridLayout(320, 1)).toEqual({ columns: 2, itemWidth: 138 });
    expect(propertyGridLayout(390, 1)).toEqual({ columns: 2, itemWidth: 173 });
  });
  test('phone falls back to one column with very large text', () => {
    expect(propertyGridLayout(390, 1.5)).toEqual({ columns: 1, itemWidth: 358 });
  });
  test('tablet layouts stay inside the container at different font scales', () => {
    for (const width of [600, 768, 1024, 1440]) {
      for (const scale of [1, 1.5, 2]) {
        const { columns, itemWidth } = propertyGridLayout(width, scale);
        const occupied = itemWidth * columns + PROPERTY_GRID.gap * (columns - 1) + PROPERTY_GRID.gutter * 2;
        expect(columns).toBeGreaterThanOrEqual(2);
        expect(columns).toBeLessThanOrEqual(4);
        expect(occupied).toBeLessThanOrEqual(Math.min(width, PROPERTY_GRID.maxWidth));
        expect(itemWidth).toBeGreaterThan(0);
      }
    }
  });
});
