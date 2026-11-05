import type { UserRole } from '@/types';

/**
 * Valoración por estrellas (1-5). Port de la web
 * (CasasEG-V1.5/src/utils/propertyRating.ts). Solo decide qué muestra la app:
 * la regla vinculante está en public.submit_property_rating.
 */

export const RATING_MAX = 5;
export const RATING_COMMENT_MAX_LENGTH = 2000;
export const RATING_LEVELS = [1, 2, 3, 4, 5] as const;

export type RatingLevel = (typeof RATING_LEVELS)[number];
export type RatingIneligibilityReason = 'not_authenticated' | 'not_client' | 'is_owner' | 'inactive_property';
export type RatingEligibility = { canRate: boolean; reason: RatingIneligibilityReason | null };
export type RatingVote = { id: string; reviewerId: string; rating: number; createdAt: string };
export type RatingSummary = { average: number; total: number; distribution: Record<RatingLevel, number> };

const deny = (reason: RatingIneligibilityReason): RatingEligibility => ({ canRate: false, reason });

/** Solo clientes que no sean dueños de la vivienda, y solo si está publicada. */
export function getRatingEligibility(
  viewer: { id: string; role?: UserRole } | null,
  property: { ownerId: string; status?: string },
): RatingEligibility {
  if (!viewer) return deny('not_authenticated');
  if (viewer.id === property.ownerId) return deny('is_owner');
  if (viewer.role !== 'client') return deny('not_client');
  if (property.status && property.status !== 'active') return deny('inactive_property');
  return { canRate: true, reason: null };
}

export function isRatingLevel(value: number): value is RatingLevel {
  return Number.isInteger(value) && value >= 1 && value <= RATING_MAX;
}

/** Porcentaje de la barra de progreso para `value` estrellas (0-100). */
export function ratingProgress(value: number): number {
  return Math.round((Math.min(RATING_MAX, Math.max(0, value)) / RATING_MAX) * 100);
}

/** Último voto de cada persona entre reseñas generales y verificadas, como private.derive_property_rating. */
export function summarizeRatings(votes: readonly RatingVote[]): RatingSummary {
  const latest = [...votes]
    .filter((vote) => isRatingLevel(vote.rating))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
    .filter((vote, index, sorted) => sorted.findIndex((other) => other.reviewerId === vote.reviewerId) === index);
  const distribution = Object.fromEntries(
    RATING_LEVELS.map((level) => [level, latest.filter((vote) => vote.rating === level).length]),
  ) as Record<RatingLevel, number>;
  const total = latest.length;
  const sum = latest.reduce((acc, vote) => acc + vote.rating, 0);
  return { average: total ? Math.round((sum / total) * 100) / 100 : 0, total, distribution };
}

/** «4.3» o null si aún no hay votos (no se muestran 5 estrellas por defecto). */
export function formatRatingAverage(average: number, total: number): string | null {
  return total > 0 ? average.toFixed(1) : null;
}
