import { Redirect } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { AppErrorScreen } from '@/components/app-error-screen';
import { AppReviewCard } from '@/components/settings/app-review-card';
import { RouteScreen } from '@/components/route-screen';
import { useProfileIdQuery } from '@/features/auth/use-profile-id';
import { useHasPublishedReview } from '@/features/reviews/app-reviews.api';
import { reviewsCopy } from '@/features/reviews/app-reviews-copy';
import { useAuth } from '@/providers/auth-context';
import { useCopy } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';

export default function WriteReviewScreen() {
  const copy = useCopy(reviewsCopy);
  const { isAuthenticated, isLoading } = useAuth();
  const profile = useProfileIdQuery();
  const profileId = profile.data ?? undefined;
  const review = useHasPublishedReview(profileId);
  const { palette } = useAppTheme();
  if (!isLoading && !isAuthenticated) return <AppErrorScreen kind="signIn" homeHref="/reviews" />;
  if (profile.isError) return <AppErrorScreen kind="network" error={profile.error} title={copy.loadError} homeHref="/reviews" onRetry={() => void profile.refetch()} />;
  if (review.data === true) return <Redirect href="/reviews" />;
  if (review.isLoadingError) return <AppErrorScreen kind="network" error={review.error} title={copy.loadError} homeHref="/reviews" onRetry={() => void review.refetch()} />;
  return (
    <RouteScreen title={copy.write} description="" keyboardDismissMode="on-drag" maxWidth={620}>
      {profileId && review.data === false
        ? <AppReviewCard key={profileId} profileId={profileId} />
        : <ActivityIndicator accessibilityLabel={copy.loading} color={palette.brandIcon} />}
    </RouteScreen>
  );
}
