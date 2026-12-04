import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

export type ReviewPlace = { city: string; country: string; lat: number; lng: number };
export type ReviewDraft = { rating: number; comment: string; responsibility: string; place: ReviewPlace | null };
export type PublicReview = {
  rating: number;
  comment: string;
  responsibility: string | null;
  review_place: ReviewPlace | null;
  author_name: string | null;
  author_avatar: string | null;
  updated_at: string;
};

export const publicReviewsKey = ['public-app-reviews'] as const;
export const personalReviewKey = (id: string) => ['app-review', id] as const;

export async function fetchPublicReviews(signal: AbortSignal) {
  const { data, error } = await supabase
    .from('public_app_reviews')
    .select('rating, comment, responsibility, review_place, author_name, author_avatar, updated_at')
    .order('updated_at', { ascending: false })
    .abortSignal(signal)
    .returns<PublicReview[]>();
  if (error) throw error;
  return (data ?? []).filter((review) => review.author_name && review.review_place);
}

export function useHasPublishedReview(profileId?: string) {
  return useQuery({
    queryKey: personalReviewKey(profileId ?? ''),
    enabled: Boolean(profileId),
    queryFn: async ({ signal }) => {
      if (!profileId) return false;
      const { data, error } = await supabase
        .from('app_reviews')
        .select('rating')
        .eq('user_id', profileId)
        .abortSignal(signal)
        .maybeSingle();
      if (error) throw error;
      return data !== null;
    },
  });
}

export async function publishReview(value: ReviewDraft & { place: ReviewPlace }) {
  const { error } = await supabase.rpc('publish_app_review', {
    p_rating: value.rating,
    p_comment: value.comment.trim(),
    p_place: value.place,
    p_responsibility: value.responsibility.trim() || null,
  });
  if (error && error.code !== '23505') throw error;
}
