import { describe, expect, test } from 'bun:test';

import { buildPromoSlides, promotedSince, type PromoAudience } from '../../src/features/promotions/promo-slides';
import type { Property } from '../../src/types';

function property(id: string, overrides: Partial<Property> = {}): Property {
  return {
    id,
    ownerId: 'owner',
    title: id,
    description: '',
    location: 'Malabo',
    city: 'Malabo',
    imageUrls: ['https://example.com/photo.jpg'],
    bedrooms: 1,
    bathrooms: 1,
    area: 50,
    price: 100000,
    priceType: 'per_month',
    rating: 0,
    reviewCount: 0,
    category: 'Casas',
    amenities: [],
    ownerName: 'Propietario',
    legalStatus: 'verified',
    ...overrides,
  };
}

function ids(properties: Property[], audience: PromoAudience = 'member') {
  return buildPromoSlides(properties, audience).map((slide) => slide.id);
}

describe('promo slides', () => {
  test('shows only the app slides when no client has published anything', () => {
    expect(ids([])).toEqual(['publish', 'map', 'help']);
  });

  test('offers each audience the action it can actually use', () => {
    expect(ids([], 'guest')[0]).toBe('publish');
    expect(ids([], 'owner')[0]).toBe('feature');
    expect(ids([], 'admin')).toEqual(['map', 'help']);
  });

  test('mixes app slides between client slides so they stay reachable', () => {
    const properties = ['a', 'b', 'c', 'd', 'e'].map((id) => property(id));

    expect(ids(properties)).toEqual(['a', 'b', 'publish', 'c', 'd', 'map', 'e', 'help']);
  });

  test('labels a client slide by why it appears', () => {
    const slides = buildPromoSlides([property('paid', { isFeatured: true }), property('recent')], 'member');

    expect(slides.map((slide) => (slide.type === 'property' ? slide.badge : null)).slice(0, 2)).toEqual(['featured', 'new']);
  });

  test('leaves out listings without a photo and listings already rented', () => {
    const properties = [property('no-photo', { imageUrls: [] }), property('blank', { imageUrls: [' '] }), property('taken', { isOccupied: true }), property('ok')];

    expect(ids(properties)).toEqual(['ok', 'publish', 'map', 'help']);
  });

  test('keeps at most five client slides', () => {
    const slides = buildPromoSlides(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => property(id)), 'member');

    expect(slides.filter((slide) => slide.type === 'property').length).toBe(5);
  });

  test('does not call a listing new after sixty days', () => {
    expect(promotedSince(new Date('2026-11-05T12:00:00.000Z'))).toBe('2026-09-06T12:00:00.000Z');
  });
});
