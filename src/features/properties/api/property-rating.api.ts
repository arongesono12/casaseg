import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { RatingVote } from '@/features/properties/property-rating';

// Votos de 1-5 estrellas (public.reviews vía submit_property_rating) y reseñas
// de estancia verificada (public.property_reviews), igual que la web
// (src/services/supabase/propertyRatingService.ts).

export type PropertyRatingEntry = {
  id: string;
  reviewerId: string;
  rating: number;
  comment?: string;
  createdAt: string;
  verified: boolean;
};

export type OwnPropertyRating = { rating: number; comment: string };

type Row = { id: string; rating: number | string; comment: string | null; created_at: string };

const RATINGS_LIMIT = 200;

export const propertyRatingKeys = {
  list: (propertyId: string) => ['property-ratings', propertyId] as const,
  own: (propertyId: string, userId: string) => ['property-ratings', propertyId, 'own', userId] as const,
};

function toEntry(row: Row, reviewerId: string, verified: boolean): PropertyRatingEntry {
  return {
    id: row.id,
    reviewerId,
    rating: Number(row.rating) || 0,
    comment: row.comment?.trim() || undefined,
    createdAt: row.created_at,
    verified,
  };
}

export async function fetchPropertyRatings(propertyId: string, signal?: AbortSignal): Promise<PropertyRatingEntry[]> {
  if (!isSupabaseConfigured) return [];
  const abort = signal ?? new AbortController().signal;
  const [general, verified] = await Promise.all([
    supabase.from('reviews').select('id,user_id,rating,comment,created_at')
      .eq('property_id', propertyId).order('created_at', { ascending: false }).limit(RATINGS_LIMIT).abortSignal(abort),
    supabase.from('property_reviews').select('id,reviewer_id,rating,comment,created_at')
      .eq('property_id', propertyId).eq('status', 'published').order('created_at', { ascending: false }).limit(RATINGS_LIMIT).abortSignal(abort),
  ]);
  if (general.error) throw general.error;
  if (verified.error) throw verified.error;
  return [
    ...(general.data as (Row & { user_id: string })[]).map((row) => toEntry(row, row.user_id, false)),
    ...(verified.data as (Row & { reviewer_id: string })[]).map((row) => toEntry(row, row.reviewer_id, true)),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function toRatingVotes(entries: readonly PropertyRatingEntry[]): RatingVote[] {
  return entries.map(({ id, reviewerId, rating, createdAt }) => ({ id, reviewerId, rating, createdAt }));
}

export async function fetchOwnPropertyRating(propertyId: string, userId: string, signal?: AbortSignal): Promise<OwnPropertyRating | null> {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.from('reviews').select('rating,comment')
    .eq('property_id', propertyId).eq('user_id', userId).abortSignal(signal ?? new AbortController().signal).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { rating: Number(data.rating) || 0, comment: data.comment ?? '' };
}

/** Crea o cambia el voto del cliente. Las reglas las impone el RPC. */
export async function submitPropertyRating(input: { propertyId: string; rating: number; comment?: string }): Promise<void> {
  if (!isSupabaseConfigured) throw new Error('La valoración requiere conexión con el servidor de CasasEG.');
  const { error } = await supabase.rpc('submit_property_rating', {
    p_property_id: input.propertyId,
    p_rating: input.rating,
    p_comment: input.comment?.trim() || null,
  });
  if (error) throw error;
}
