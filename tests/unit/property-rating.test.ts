import { beforeEach, describe, expect, mock, test } from 'bun:test';

type Result = { data: unknown; error: unknown };
const rpcCalls: { fn: string; args: unknown }[] = [];
const tableResults: Record<string, Result> = {};
const filters: Record<string, [string, unknown][]> = {};

// Constructor de consultas encadenable: cada método devuelve el mismo objeto y
// al esperarlo resuelve el resultado preparado para la tabla.
function query(table: string) {
  filters[table] = [];
  const result = () => tableResults[table] ?? { data: [], error: null };
  const builder = {
    select: () => builder,
    eq: (column: string, value: unknown) => { filters[table].push([column, value]); return builder; },
    order: () => builder,
    limit: () => builder,
    abortSignal: () => builder,
    maybeSingle: async () => result(),
    then: (resolve: (value: Result) => unknown) => Promise.resolve(result()).then(resolve),
  };
  return builder;
}

mock.module('@/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: query,
    rpc: async (fn: string, args: unknown) => {
      rpcCalls.push({ fn, args });
      return { data: null, error: null };
    },
  },
}));

const {
  formatRatingAverage,
  getRatingEligibility,
  isRatingLevel,
  ratingProgress,
  summarizeRatings,
} = await import('../../src/features/properties/property-rating');
const { fetchOwnPropertyRating, fetchPropertyRatings, submitPropertyRating, toRatingVotes } = await import('../../src/features/properties/api/property-rating.api');
const { ineligibleLabel, levelLabel, ratingCopy } = await import('../../src/components/property/detail/rating-copy');

const property = { ownerId: 'owner-1', status: 'active' };

describe('valoración por estrellas', () => {
  test('solo un cliente que no es el dueño puede votar una vivienda publicada', () => {
    expect(getRatingEligibility({ id: 'client-1', role: 'client' }, property)).toEqual({ canRate: true, reason: null });
    expect(getRatingEligibility(null, property).reason).toBe('not_authenticated');
    expect(getRatingEligibility({ id: 'owner-1', role: 'client' }, property).reason).toBe('is_owner');
    expect(getRatingEligibility({ id: 'owner-2', role: 'owner' }, property).reason).toBe('not_client');
    expect(getRatingEligibility({ id: 'client-1', role: 'client' }, { ...property, status: 'pending' }).reason).toBe('inactive_property');
  });

  test('la barra de progreso avanza un 20% por estrella', () => {
    expect([0, 1, 3, 5, 9].map(ratingProgress)).toEqual([0, 20, 60, 100, 100]);
    expect([0, 1, 5, 6, 2.5].map(isRatingLevel)).toEqual([false, true, true, false, false]);
  });

  test('cuenta el último voto de cada persona y reparte por estrellas', () => {
    const summary = summarizeRatings([
      { id: 'a', reviewerId: 'u1', rating: 2, createdAt: '2026-10-01T00:00:00Z' },
      { id: 'b', reviewerId: 'u1', rating: 5, createdAt: '2026-10-20T00:00:00Z' },
      { id: 'c', reviewerId: 'u2', rating: 4, createdAt: '2026-10-10T00:00:00Z' },
      { id: 'd', reviewerId: 'u3', rating: 9, createdAt: '2026-10-11T00:00:00Z' },
    ]);
    expect(summary).toEqual({ average: 4.5, total: 2, distribution: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 } });
  });

  test('sin votos no muestra cinco estrellas inventadas', () => {
    expect(formatRatingAverage(0, 0)).toBeNull();
    expect(formatRatingAverage(4.25, 4)).toBe('4.3');
  });

  test('textos del nivel y de los motivos en cada idioma', () => {
    expect([1, 3, 5].map((level) => levelLabel(ratingCopy.es, level as 1 | 3 | 5))).toEqual(['Muy mala', 'Correcta', 'Excelente']);
    expect(ineligibleLabel(ratingCopy.en, 'is_owner')).toBe('You cannot rate your own home.');
    expect(Object.keys(ratingCopy.fr).sort()).toEqual(Object.keys(ratingCopy.es).sort());
  });
});

describe('API de valoraciones', () => {
  beforeEach(() => {
    rpcCalls.length = 0;
    for (const key of Object.keys(tableResults)) delete tableResults[key];
  });

  test('envía el voto al RPC con el comentario recortado o null', async () => {
    await submitPropertyRating({ propertyId: 'p1', rating: 4, comment: '  Muy limpia  ' });
    await submitPropertyRating({ propertyId: 'p1', rating: 5, comment: '   ' });
    expect(rpcCalls).toEqual([
      { fn: 'submit_property_rating', args: { p_property_id: 'p1', p_rating: 4, p_comment: 'Muy limpia' } },
      { fn: 'submit_property_rating', args: { p_property_id: 'p1', p_rating: 5, p_comment: null } },
    ]);
  });

  test('mezcla votos y reseñas verificadas publicadas, de la más nueva a la más vieja', async () => {
    tableResults.reviews = { data: [{ id: 'r1', user_id: 'u1', rating: '4', comment: ' Bien ', created_at: '2026-10-01T00:00:00Z' }], error: null };
    tableResults.property_reviews = { data: [{ id: 'v1', reviewer_id: 'u2', rating: 5, comment: null, created_at: '2026-10-05T00:00:00Z' }], error: null };
    const entries = await fetchPropertyRatings('p1');
    expect(entries).toEqual([
      { id: 'v1', reviewerId: 'u2', rating: 5, comment: undefined, createdAt: '2026-10-05T00:00:00Z', verified: true },
      { id: 'r1', reviewerId: 'u1', rating: 4, comment: 'Bien', createdAt: '2026-10-01T00:00:00Z', verified: false },
    ]);
    expect(filters.property_reviews.some(([column, value]) => column === 'status' && value === 'published')).toBe(true);
    expect(toRatingVotes(entries).map((vote) => vote.reviewerId)).toEqual(['u2', 'u1']);
  });

  test('propaga los errores de lectura', async () => {
    tableResults.reviews = { data: null, error: new Error('rls') };
    await expect(fetchPropertyRatings('p1')).rejects.toMatchObject({ message: 'rls' });
  });

  test('lee el voto propio para editarlo', async () => {
    tableResults.reviews = { data: { rating: 3, comment: null }, error: null };
    expect(await fetchOwnPropertyRating('p1', 'u1')).toEqual({ rating: 3, comment: '' });
    expect(filters.reviews).toEqual([['property_id', 'p1'], ['user_id', 'u1']]);
    tableResults.reviews = { data: null, error: null };
    expect(await fetchOwnPropertyRating('p1', 'u1')).toBeNull();
  });
});
