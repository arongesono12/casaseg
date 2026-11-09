import { describe, expect, test } from 'bun:test';
import { defaultPropertyFilters, propertyFiltersSchema } from '../../src/features/properties/schemas/property-filters.schema';
import { visibleCategoryFilters } from '../../src/features/properties/property-categories';

describe('property filters', () => {
  test('accepts the default serializable filters', () => expect(propertyFiltersSchema.safeParse(defaultPropertyFilters).success).toBe(true));
  test('rejects negative maximum prices', () => expect(propertyFiltersSchema.safeParse({ ...defaultPropertyFilters, maxPrice: '-10' }).success).toBe(false));
  test('accepts a new published category', () => expect(propertyFiltersSchema.safeParse({ ...defaultPropertyFilters, category: 'Villas' }).success).toBe(true));
  test('rejects empty or excessively long categories', () => {
    expect(propertyFiltersSchema.safeParse({ ...defaultPropertyFilters, category: ' ' }).success).toBe(false);
    expect(propertyFiltersSchema.safeParse({ ...defaultPropertyFilters, category: 'a'.repeat(61) }).success).toBe(false);
  });
});

test('category tabs include only published types and preserve the current selection while loading', () => {
  expect(visibleCategoryFilters(['Casas', 'Villas', 'Casas'])).toEqual(['Todos', 'Casas', 'Villas']);
  expect(visibleCategoryFilters(undefined, 'Estudios')).toEqual(['Todos', 'Estudios']);
});
