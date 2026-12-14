import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ArrowLeft, Star } from '@/components/ui/icons';
import { CircleButton, LargeTitle, PremiumButton, PremiumEmptyState, PremiumErrorState } from '@/components/ui/premium';
import { UserAvatar } from '@/components/user-avatar';
import { colors, fontFamily, radius, typography } from '@/constants/theme';
import { regionName } from '@/features/auth/country-calling-codes';
import { useProfileId } from '@/features/auth/use-profile-id';
import { fetchPublicReviews, publicReviewsKey, useHasPublishedReview, type PublicReview } from '@/features/reviews/app-reviews.api';
import { reviewsCopy } from '@/features/reviews/app-reviews-copy';
import { useWindowSize } from '@/hooks/use-window-size';
import { useAuth } from '@/providers/auth-context';
import { interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { LoadingSkeleton } from '@/components/ui/skeleton';

export default function ReviewsScreen() {
  const copy = useCopy(reviewsCopy);
  const { t } = useI18n();
  const { palette } = useAppTheme();
  const { isAuthenticated, isLoading } = useAuth();
  const profileId = useProfileId();
  const { data: reviewed } = useHasPublishedReview(profileId);
  const { data, isPending, isFetching, isError, refetch } = useQuery({
    queryKey: publicReviewsKey,
    queryFn: ({ signal }) => fetchPublicReviews(signal),
  });
  const columns = Math.min(useWindowSize().columns, 2);
  useFocusEffect(useCallback(() => { void refetch({ cancelRefetch: false }); }, [refetch]));

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: palette.background }]}>
      <FlatList
        key={`reviews-${columns}`}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.columns : undefined}
        data={data}
        keyExtractor={(review, index) => `${review.updated_at}-${index}`}
        contentContainerStyle={[styles.content, columns > 1 && styles.contentWide]}
        refreshControl={<RefreshControl refreshing={isFetching && !isPending} onRefresh={() => void refetch()} tintColor={palette.brandIcon} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <LargeTitle
              title={copy.title}
              description={copy.subtitle}
              leading={<CircleButton label={t('back')} onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/explore')}><ArrowLeft color={palette.text} size={21} /></CircleButton>}
            />
            {!isLoading && (!isAuthenticated || reviewed === false) && (
              <PremiumButton label={isAuthenticated ? copy.write : copy.signIn} onPress={() => router.push('/reviews/write')} />
            )}
          </View>
        }
        ListEmptyComponent={isPending ? (
          <LoadingSkeleton variant="card" label={copy.loading} />
        ) : isError ? (
          <PremiumErrorState title={copy.loadError} description="" onRetry={() => void refetch()} />
        ) : (
          <PremiumEmptyState icon={Star} title={copy.empty} description={copy.first} />
        )}
        renderItem={({ item }) => <ReviewRow review={item} half={columns > 1} />}
      />
    </SafeAreaView>
  );
}

function ReviewRow({ review, half }: { review: PublicReview; half: boolean }) {
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(reviewsCopy);
  const place = review.review_place;
  return (
    <View style={[styles.card, half && styles.cardHalf, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.person}>
        <UserAvatar name={review.author_name ?? ''} uri={review.author_avatar ?? undefined} size={44} />
        <View style={styles.identity}>
          <Text style={[styles.name, { color: palette.text }]}>{review.author_name}</Text>
          {!!review.responsibility && <Text style={{ color: palette.textSecondary }}>{review.responsibility}</Text>}
          {place && <Text style={{ color: palette.textSecondary }}>{place.city}, {regionName(place.country, locale)}</Text>}
        </View>
      </View>
      <View style={styles.stars} accessible accessibilityRole="image" accessibilityLabel={interpolate(copy.stars, { rating: review.rating })}>
        {[1, 2, 3, 4, 5].map((n) => <Star key={n} color={n <= review.rating ? colors.warning : palette.border} fill={n <= review.rating ? colors.warning : 'transparent'} size={18} />)}
      </View>
      {!!review.comment && <Text selectable style={[typography.body, { color: palette.text }]}>{review.comment}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 18, paddingBottom: 20, gap: 12 },
  contentWide: { maxWidth: 1120 },
  columns: { gap: 12, alignItems: 'flex-start' },
  // Media fila menos la mitad del hueco; una última reseña suelta no se estira.
  cardHalf: { flexGrow: 0, flexShrink: 1, flexBasis: '49%' },
  header: { gap: 12, marginBottom: 4 },
  card: { padding: 16, gap: 10, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.xl, borderCurve: 'continuous' },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  identity: { flex: 1, gap: 2 },
  name: { ...typography.body, fontFamily: fontFamily.semibold },
  stars: { flexDirection: 'row', gap: 4 },
});
