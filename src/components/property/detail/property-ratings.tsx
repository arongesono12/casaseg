import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { StarRow } from '@/components/property/detail/property-rating-sheet';
import { ratingCopy } from '@/components/property/detail/rating-copy';
import { ShieldCheck, Star } from '@/components/ui/icons';
import { PremiumButton } from '@/components/ui/premium';
import { colors, fontFamily, radius, textSize, typography } from '@/constants/theme';
import { fetchPropertyRatings, propertyRatingKeys, toRatingVotes } from '@/features/properties/api/property-rating.api';
import { formatRatingAverage, RATING_LEVELS, summarizeRatings } from '@/features/properties/property-rating';
import { interpolate, useCopy, useI18n } from '@/providers/i18n-context';
import { useAppTheme } from '@/providers/theme-context';
import { formatDate } from '@/utils/formatters';

const MAX_COMMENTS = 10;

/**
 * Media, reparto 5→1 y comentarios de la vivienda: votos de clientes
 * (public.reviews) y reseñas de estancia verificada (property_reviews), como
 * PropertyRatingSummary de la web. «Valorar» abre el formulario de estrellas.
 */
export function PropertyRatings({ propertyId, onRate }: { propertyId: string; onRate: () => void }) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width < 360 || fontScale >= 1.5;
  const { palette } = useAppTheme();
  const { locale } = useI18n();
  const copy = useCopy(ratingCopy);
  const ratings = useQuery({
    queryKey: propertyRatingKeys.list(propertyId),
    queryFn: ({ signal }) => fetchPropertyRatings(propertyId, signal),
  });
  const summary = summarizeRatings(toRatingVotes(ratings.data ?? []));
  const average = formatRatingAverage(summary.average, summary.total);
  const commented = (ratings.data ?? []).filter((entry) => entry.comment).slice(0, MAX_COMMENTS);
  const countLabel = summary.total === 1 ? copy.ratingsCountOne : interpolate(copy.ratingsCount, { count: summary.total });

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={[styles.titleRow, stacked && styles.titleRowStacked]}>
        <Text accessibilityRole="header" style={[typography.title, styles.flex, stacked && styles.headingStacked, { color: palette.text }]}>{copy.sectionTitle}</Text>
        <PremiumButton label={copy.rateAction} icon={Star} onPress={onRate} variant="secondary" size="sm" />
      </View>

      {ratings.isPending ? <ActivityIndicator color={palette.brandIcon} /> : null}
      {ratings.isError ? (
        <View style={styles.gap}>
          <Text style={{ color: palette.errorText }}>{copy.loadRatingsError}</Text>
          <PremiumButton label={copy.retry} variant="ghost" size="sm" onPress={() => void ratings.refetch()} />
        </View>
      ) : null}

      {ratings.isSuccess ? (
        <View style={[styles.summary, stacked && styles.summaryStacked]}>
          <View style={[styles.average, stacked && styles.averageStacked]}>
            <Text style={[styles.averageValue, { color: palette.text }]}>{average ?? copy.newListing}</Text>
            <StarRow value={summary.average} palette={palette} />
            <Text style={[typography.caption, styles.averageCaption, { color: palette.textSecondary }]}>{summary.total ? countLabel : copy.noRatings}</Text>
          </View>
          <View style={[styles.flex, styles.bars]}>
            {[...RATING_LEVELS].reverse().map((level) => {
              const count = summary.distribution[level];
              const share = summary.total ? (count / summary.total) * 100 : 0;
              return (
                <View key={level} style={styles.barRow} accessibilityLabel={`${level}/5: ${count}`}>
                  <Text style={[typography.caption, styles.barLabel, { color: palette.textSecondary }]}>{level}</Text>
                  <View style={[styles.track, { backgroundColor: palette.subtle }]}>
                    <View style={[styles.fill, { width: `${share}%` }]} />
                  </View>
                  <Text style={[typography.caption, styles.barCount, { color: palette.textSecondary }]}>{count}</Text>
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {commented.map((entry) => (
        <View key={`${entry.verified ? 'v' : 'r'}-${entry.id}`} style={[styles.review, { borderColor: palette.border }]}>
          <View style={styles.reviewHeader}>
            <StarRow value={entry.rating} palette={palette} />
            <Text style={[typography.caption, { color: palette.textSecondary }]}>{formatDate(entry.createdAt, locale)}</Text>
          </View>
          <Text selectable style={[typography.body, { color: palette.text }]}>{entry.comment}</Text>
          {entry.verified ? (
            <View style={styles.badge}>
              <ShieldCheck size={14} color={palette.textSecondary} />
              <Text style={[typography.caption, { color: palette.textSecondary }]}>{copy.verifiedStay}</Text>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 14, borderWidth: 1, borderRadius: radius.xl },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleRowStacked: { flexDirection: 'column', alignItems: 'stretch' },
  headingStacked: { flex: 0, ...textSize.xl },
  flex: { flex: 1, minWidth: 0 },
  gap: { gap: 8 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  summaryStacked: { flexDirection: 'column', alignItems: 'stretch' },
  // Ancho fijo: un texto largo aquí dejaba las barras sin espacio en un teléfono.
  average: { alignItems: 'center', gap: 4, width: 120 },
  averageStacked: { width: '100%' },
  averageCaption: { textAlign: 'center' },
  averageValue: { ...textSize.display, fontFamily: fontFamily.bold },
  bars: { gap: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 10, textAlign: 'right' },
  barCount: { width: 22 },
  track: { flex: 1, height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.warning },
  review: { gap: 6, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
